"""RMDU Mobiles API.

A single FastAPI service in front of the live Supabase database (PostgREST +
GoTrue). Read endpoints are public; user endpoints require a Supabase access
token; the admin surface requires a per-operator `X-Admin-Token` (minted by
`POST /admin/session`) or the shared `X-Admin-Key` as break-glass.
"""

from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.openapi.docs import get_swagger_ui_html, get_swagger_ui_oauth2_redirect_html
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from core.cache import cache
from core.config import settings
from core.db import db
from core.errors import register_error_handlers
from core.middleware import IdempotencyMiddleware, RequestContextMiddleware
from core.security import (
    BodySizeLimitMiddleware,
    OriginGuardMiddleware,
    SecurityHeadersMiddleware,
)
from core.utils import as_float
from routers import (
    admin,
    admin_content,
    admin_session,
    admin_site,
    admin_tools,
    ai,
    brands,
    categories,
    compare,
    devices,
    me,
    recommendations,
    retail,
    site,
)
from schemas.common import HealthOut, MetaOut
from services.catalog_service import categories_with_counts
from services.recommendation_engine import load_rules

APP_VERSION = "1.0.0"
OPENAPI_TAGS = [
    {
        "name": "system",
        "description": "Liveness, readiness, feature-flag snapshot and catalog metadata.",
    },
    {
        "name": "devices",
        "description": "Catalog search and filters, typeahead, full detail, reviews and USSD codes.",
    },
    {
        "name": "site",
        "description": "Public storefront composition: home tiles, category pages, featured devices and site copy.",
    },
    {
        "name": "categories",
        "description": "The RMDU categories with dense, admin-ordered ranks and an auto-ranking view.",
    },
    {
        "name": "brands",
        "description": "Brand directory and the catalog filtered by brand.",
    },
    {
        "name": "compare",
        "description": "Side-by-side spec matrix, weighted scoreboard and re-openable saved sessions.",
    },
    {
        "name": "recommendations",
        "description": "Weighted recommendation engine: guest, quick-pick and personal modes.",
    },
    {
        "name": "me",
        "description": "Signed-in profile, phone history, price alerts, cards, reviews and activity feed.",
    },
    {
        "name": "retail",
        "description": "Shareable shopkeeper cards addressed by short code; public lookup counts views.",
    },
    {
        "name": "ai",
        "description": "Grounded semantic search, RAG answers and chat sessions.",
    },
    {
        "name": "admin",
        "description": (
            "Admin credential (`POST /admin/session` for a per-operator token, or "
            "the shared key) gated reads and writes for the catalog console; "
            "every mutation is audited with the operator that issued it."
        ),
    },
]
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("rmdu.api")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Fail here, where the operator can see it, instead of answering every
    # request against a half-configured data plane.
    settings.require_data_plane()
    # Budgets that are counted per process multiply by the worker count. One
    # worker is fine on memory counters; anything else needs migration 12's
    # shared store, and production says so at startup instead of quietly
    # granting N times every allowance.
    topology_warning = settings.check_rate_limit_topology()
    if topology_warning:
        logger.warning(topology_warning)
    # Weak or published admin secrets, or the SQLite fallback, stop production
    # here; in development every start prints them until they are fixed.
    for problem in settings.check_secrets():
        logger.warning("SECURITY: %s", problem)
    if settings.is_production and "*" in settings.allowed_hosts_list:
        logger.warning("SECURITY: ALLOWED_HOSTS is '*'; list the real domains in production")
    if settings.local_fallback_enabled:
        logger.warning("Local SQLite fallback is ON (development only; LOCAL_FALLBACK=false to disable)")
    logger.info(
        "Starting RMDU API v%s env=%s db=%s ai=%s admin=%s operators=%d",
        APP_VERSION,
        settings.app_env,
        settings.supabase_url,
        settings.ai_enabled,
        settings.admin_enabled,
        len(settings.admin_operator_secrets),
    )
    yield
    await cache.close()
    await db.close()
    logger.info("RMDU API shut down cleanly.")


SWAGGER_STATIC_DIR = Path(__file__).resolve().parent / "static" / "swagger-ui"

app = FastAPI(
    title="RMDU Mobiles API",
    description=(
        "Dynamic backend for the RMDU Mobiles smartphone recommendation platform. "
        "All catalog data is read live from Supabase; recommendation weights, "
        "category ranks and scores are database-driven and admin-editable."
    ),
    version=APP_VERSION,
    # The interactive docs are served with locally bundled Swagger UI assets
    # so they render perfectly with full CSS in all environments and behind CSP.
    docs_url=None,
    redoc_url="/redoc" if settings.docs_enabled else None,
    openapi_url="/openapi.json" if settings.docs_enabled else None,
    openapi_tags=OPENAPI_TAGS,
    lifespan=lifespan,
)

if SWAGGER_STATIC_DIR.exists():
    app.mount("/static/swagger-ui", StaticFiles(directory=str(SWAGGER_STATIC_DIR)), name="swagger-ui-static")

if settings.docs_enabled:
    @app.get("/docs", include_in_schema=False)
    async def swagger_ui_html():
        return get_swagger_ui_html(
            openapi_url="/openapi.json",
            title=f"{app.title} - Swagger UI",
            oauth2_redirect_url="/docs/oauth2-redirect",
            swagger_js_url="/static/swagger-ui/swagger-ui-bundle.js",
            swagger_css_url="/static/swagger-ui/swagger-ui.css",
            swagger_favicon_url="/static/swagger-ui/favicon.png",
            swagger_ui_parameters={"persistAuthorization": True},
        )

    @app.get("/docs/oauth2-redirect", include_in_schema=False)
    async def swagger_ui_redirect():
        return get_swagger_ui_oauth2_redirect_html()

# Order matters: each `add_middleware` call wraps everything registered before
# it, so the last one added is the outermost layer. Requests therefore pass
# through, outermost first: CORS -> host allowlist -> headers -> origin guard ->
# body cap -> request context -> idempotency -> application.
#
# Registration order is the reverse of that list: idempotency is added before
# the request context so the context wraps it. When they were the other way
# round an idempotency short-circuit (428/409/422) was returned *above* the
# request context, so those responses carried no `x-request-id` and no cache
# policy — exactly the responses a support ticket needs to trace.
app.add_middleware(IdempotencyMiddleware)
app.add_middleware(RequestContextMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(OriginGuardMiddleware)
if settings.security_headers:
    app.add_middleware(SecurityHeadersMiddleware)
if settings.allowed_hosts_list != ["*"]:
    # A forged Host header can poison absolute URLs built by the app and, on
    # some proxies, the routing of the request itself.
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=settings.allowed_hosts_list,
        www_redirect=False,
    )
# CORS is added last so it stays outermost: preflight answers never depend on
# the layers below, and the response headers they add survive the wrapper.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "Accept",
        "Idempotency-Key",
        "If-Match",
        "X-Admin-Key",
        "X-Admin-Token",
        "X-Request-ID",
    ],
    expose_headers=[
        "ETag",
        "X-Cache",
        "X-Request-ID",
        "X-Response-Time-Ms",
        "Retry-After",
        "Idempotent-Replayed",
    ],
)
register_error_handlers(app)


async def health_check() -> dict:
    started = time.perf_counter()
    database = "ok"
    detail = None
    try:
        await db.select("categories", columns="id", limit=1)
    except Exception as exc:  # noqa: BLE001 - health must never raise
        database = "down"
        # The exception text can contain the data-plane URL; only surface it
        # where the caller is the operator.
        detail = None if settings.is_production else str(exc)
    latency_ms = round((time.perf_counter() - started) * 1000, 2)
    return {
        "status": "ok" if database == "ok" else "degraded",
        "version": APP_VERSION,
        "environment": settings.app_env,
        "database": database,
        "cache": cache.mode,
        "latency_ms": latency_ms,
        "detail": detail,
    }


def feature_flags() -> dict:
    """Kill switches as the frontend sees them (Module 11 §13)."""
    return {
        "ai": settings.feature_ai and settings.ai_enabled,
        "reviews": settings.feature_reviews,
        "shopkeeper_cards": settings.feature_shopkeeper_cards,
        "price_alerts": settings.feature_price_alerts,
        "admin_writes": settings.feature_admin_writes and not settings.db_read_only,
        "rate_limit": settings.rate_limit_enabled,
        "idempotency_required": bool(settings.idempotency_required.strip()),
        # Read-only mode: the SPA can disable save buttons instead of letting
        # each one fail with a 503.
        "db_read_only": settings.db_read_only,
    }


async def _meta_catalog() -> dict:
    rules = await load_rules()
    categories = await categories_with_counts()
    brands = await db.select(
        "brands",
        columns="id,name,logo_url,country",
        filters={"is_active": "is.true"},
        order="name.asc",
        limit=200,
    )
    return {
        "categories": categories,
        "brands": brands.rows,
        "priorities": [
            {
                "priority": row["priority"],
                "weights": {
                    "performance": as_float(row.get("weight_perf")) or 0,
                    "camera": as_float(row.get("weight_camera")) or 0,
                    "battery": as_float(row.get("weight_battery")) or 0,
                    "display": as_float(row.get("weight_display")) or 0,
                    "value": as_float(row.get("weight_value")) or 0,
                    "build": as_float(row.get("weight_build")) or 0,
                    "software": as_float(row.get("weight_software")) or 0,
                },
            }
            for row in rules.values()
        ],
    }


async def meta() -> dict:
    catalog = await cache.get_or_set(
        "site:meta:catalog",
        _meta_catalog,
        ttl=settings.cache_ttl_site_seconds,
        tags=("site", "categories", "brands", "devices", "rules"),
    )
    return {
        "version": APP_VERSION,
        "environment": settings.app_env,
        "api_prefix": settings.api_prefix,
        "categories": catalog["categories"],
        "brands": catalog["brands"],
        "priorities": catalog["priorities"],
        "sort_options": [
            "relevance",
            "newest",
            "price_asc",
            "price_desc",
            "name_asc",
            "name_desc",
            "score_desc",
            "featured",
        ],
        "ai_enabled": settings.ai_enabled,
        "admin_enabled": settings.admin_enabled,
        "features": feature_flags(),
    }


async def readiness_check() -> JSONResponse:
    """Readiness probe: the shell may serve, but writes need the database.

    Unlike `/health`, which is liveness and always answers, readiness returns
    503 while the data plane is unreachable so a load balancer stops routing
    mutations at it instead of letting them fail one by one.
    """
    database = "ok"
    detail = None
    try:
        await db.select("categories", columns="id", limit=1)
    except Exception as exc:  # noqa: BLE001 - readiness must never raise
        database = "down"
        detail = None if settings.is_production else str(exc)[:300]
    payload = {
        "status": "ready" if database == "ok" else "not_ready",
        "version": APP_VERSION,
        "environment": settings.app_env,
        "database": database,
        "features": feature_flags(),
        "detail": detail,
    }
    return JSONResponse(
        status_code=200 if database == "ok" else 503,
        content=payload,
        headers={"Cache-Control": "no-store"},
    )


app.add_api_route("/health", health_check, methods=["GET"], response_model=HealthOut, tags=["system"])
app.add_api_route(
    f"{settings.api_prefix}/health",
    health_check,
    methods=["GET"],
    response_model=HealthOut,
    tags=["system"],
)
app.add_api_route(f"{settings.api_prefix}/meta", meta, methods=["GET"], response_model=MetaOut, tags=["system"])
app.add_api_route("/health/ready", readiness_check, methods=["GET"], tags=["system"])
app.add_api_route(f"{settings.api_prefix}/health/ready", readiness_check, methods=["GET"], tags=["system"])

for module in (
    site,
    brands,
    devices,
    categories,
    compare,
    recommendations,
    retail,
    ai,
    me,
    admin,
    admin_session,
    admin_content,
    admin_site,
    admin_tools,
):
    app.include_router(module.router, prefix=settings.api_prefix)


@app.get("/", tags=["system"], include_in_schema=False)
async def root(request: Request):
    # If a browser requests the API root URL while docs are enabled, open Swagger UI.
    if settings.docs_enabled and "text/html" in request.headers.get("accept", ""):
        return RedirectResponse(url="/docs")
    payload = {
        "service": "RMDU Mobiles API",
        "version": APP_VERSION,
        "health": "/health",
        "api": settings.api_prefix,
    }
    if settings.docs_enabled:
        payload["docs"] = "/docs"
    return payload


if settings.docs_enabled:
    @app.get("/api", include_in_schema=False)
    @app.get("/api/", include_in_schema=False)
    @app.get("/api/v1", include_in_schema=False)
    @app.get("/api/v1/", include_in_schema=False)
    @app.get(f"{settings.api_prefix}/docs", include_in_schema=False)
    async def api_docs_redirect():
        """Ensure accessing API root or prefix URLs opens the FastAPI Swagger UI doc template."""
        return RedirectResponse(url="/docs")

    @app.get(f"{settings.api_prefix}/openapi.json", include_in_schema=False)
    async def openapi_prefix_endpoint():
        """Ensure /api/v1/openapi.json returns the exact OpenAPI JSON document for admin console parity."""
        return JSONResponse(content=app.openapi())

    @app.get(f"{settings.api_prefix}/redoc", include_in_schema=False)
    async def redoc_prefix_alias():
        """Ensure accessing /api/v1/redoc redirects to the ReDoc page."""
        return RedirectResponse(url="/redoc")


def custom_openapi():
    """Generate OpenAPI schema with explicit security schemes and authorization scopes."""
    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
        tags=app.openapi_tags,
    )

    components = schema.setdefault("components", {})
    components["securitySchemes"] = {
        "AdminKeyAuth": {
            "type": "apiKey",
            "in": "header",
            "name": "X-Admin-Key",
            "description": "Break-glass shared admin key (the ADMIN_API_KEY value). Unlocks all admin endpoints.",
        },
        "AdminTokenAuth": {
            "type": "apiKey",
            "in": "header",
            "name": "X-Admin-Token",
            "description": "Per-operator session token from `POST /api/v1/admin/session`.",
        },
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "Supabase JWT access token for authenticated user actions.",
        },
    }

    # Annotate protected operations so Swagger UI shows the unlock/lock icon and injects headers
    paths = schema.get("paths", {})
    for path, operations in paths.items():
        for method, operation in operations.items():
            if method.lower() in {"get", "post", "put", "patch", "delete"}:
                if "/admin" in path:
                    operation.setdefault(
                        "security",
                        [{"AdminKeyAuth": []}, {"AdminTokenAuth": []}],
                    )
                elif "/me" in path or (path.endswith("/reviews") and method.lower() == "post"):
                    operation.setdefault("security", [{"BearerAuth": []}])

    app.openapi_schema = schema
    return app.openapi_schema


app.openapi = custom_openapi
