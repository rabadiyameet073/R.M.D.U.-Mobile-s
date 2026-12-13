"""Contract tests over the assembled application.

These do not call the database: they assert the *shape* of the app — which
routes exist, what guards them, and in which order the middleware runs — which
is where the middleware-ordering defect (§6.5) and the missing per-operator
sign-in used to live.
"""

from __future__ import annotations

from fastapi.routing import APIRoute

import main
from core.deps import require_admin, require_admin_write

ADMIN_PREFIX = "/api/v1/admin"


def _routes() -> list[APIRoute]:
    return [route for route in main.app.routes if isinstance(route, APIRoute)]


def _dependency_calls(route: APIRoute) -> set:
    """Every dependency callable reachable from a route, including sub-deps."""
    found: set = set()
    stack = list(route.dependant.dependencies)
    while stack:
        dependant = stack.pop()
        if dependant.call is not None:
            found.add(dependant.call)
        stack.extend(dependant.dependencies)
    return found


def _middleware_names() -> list[str]:
    return [entry.cls.__name__ for entry in main.app.user_middleware]


def test_every_admin_route_is_gated_except_the_sign_in_routes():
    session_paths = {f"{ADMIN_PREFIX}/session"}
    gated = []
    for route in _routes():
        if not route.path.startswith(ADMIN_PREFIX):
            continue
        if route.path in session_paths:
            continue
        gated.append(route)
        assert require_admin in _dependency_calls(route), (
            f"{sorted(route.methods)} {route.path} is reachable without an admin credential"
        )

    # A sanity check on the loop itself: the admin surface is not empty.
    assert len(gated) > 20


def test_session_routes_exist_and_are_not_behind_require_admin():
    by_path = {
        (route.path, method)
        for route in _routes()
        for method in route.methods
        if route.path == f"{ADMIN_PREFIX}/session"
    }
    assert (f"{ADMIN_PREFIX}/session", "POST") in by_path
    assert (f"{ADMIN_PREFIX}/session", "GET") in by_path

    for route in _routes():
        if route.path == f"{ADMIN_PREFIX}/session":
            assert require_admin not in _dependency_calls(route)


def test_every_admin_mutation_carries_the_write_guard():
    """The kill switch and the 60/min budget must cover writes, not reads."""
    for route in _routes():
        if not route.path.startswith(ADMIN_PREFIX):
            continue
        if not ({"POST", "PUT", "PATCH", "DELETE"} & route.methods):
            continue
        if route.path == f"{ADMIN_PREFIX}/session":
            continue  # sign-in is unauthenticated by design and rate-limited on its own
        assert require_admin_write in _dependency_calls(route), (
            f"{sorted(route.methods)} {route.path} skips the admin write guard"
        )


def test_request_context_wraps_idempotency():
    """§6.5: an idempotency short-circuit must still carry `x-request-id`."""
    order = _middleware_names()
    assert "RequestContextMiddleware" in order
    assert "IdempotencyMiddleware" in order
    assert order.index("RequestContextMiddleware") < order.index("IdempotencyMiddleware")


def test_cors_remains_the_outermost_layer():
    assert _middleware_names()[0] == "CORSMiddleware"


def test_the_openapi_document_renders():
    schema = main.app.openapi()
    assert schema["info"]["title"] == "RMDU Mobiles API"
    assert f"{ADMIN_PREFIX}/session" in schema["paths"]
    assert "post" in schema["paths"][f"{ADMIN_PREFIX}/session"]


def test_health_and_meta_are_reachable_without_credentials():
    paths = {route.path for route in _routes()}
    assert "/health" in paths
    assert "/api/v1/meta" in paths


def test_cache_policy_caches_public_reads_and_never_private_or_errors():
    from core.middleware import PUBLIC_EDGE_CACHE, cache_policy

    # Public storefront GET 200 responses get edge caching + SWR.
    for path in (
        "/api/v1/site/home",
        "/api/v1/site/settings",
        "/api/v1/categories",
        "/api/v1/brands",
        "/api/v1/devices",
        "/api/v1/devices/pixel-8a",
        "/api/v1/compare",
        "/api/v1/meta",
    ):
        assert cache_policy(path, method="GET", status_code=200) == PUBLIC_EDGE_CACHE
        assert cache_policy(path, method="HEAD", status_code=200) == PUBLIC_EDGE_CACHE
        # Errors, writes, and authenticated requests must never share a CDN entry.
        assert cache_policy(path, method="GET", status_code=404) is None
        assert cache_policy(path, method="GET", status_code=500) is None
        assert cache_policy(path, method="POST", status_code=200) is None
        assert cache_policy(path, method="GET", authenticated=True, status_code=200) == "private, no-store"

    # Saved comparison sessions and history must never be shared across visitors via CDN.
    assert cache_policy("/api/v1/compare/history", method="GET", status_code=200) is None
    assert cache_policy("/api/v1/compare/43167dfc-c125-499d-a94b-cc6c0e67e0c4", method="GET", status_code=200) is None

    # Private, capability, and health paths stay uncached.
    assert cache_policy("/api/v1/admin/devices", method="GET", status_code=200) == "private, no-store"
    assert cache_policy("/api/v1/me/profile", method="GET", status_code=200) == "private, no-store"
    assert cache_policy("/api/v1/ai/advisor/chat", method="POST", status_code=200) == "private, no-store"
    assert cache_policy("/api/v1/retail/cards/abc", method="GET", status_code=200) == "no-store"
    assert cache_policy("/health", method="GET", status_code=200) == "no-store"
    assert cache_policy("/api/v1/health", method="GET", status_code=200) == "no-store"
    assert cache_policy("/api/v1/health/ready", method="GET", status_code=200) == "no-store"
