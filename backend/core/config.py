"""Central configuration for the RMDU Mobiles FastAPI service.

Values are read from environment variables or a .env file (backend/.env,
then the monorepo root .env as a fallback).
"""

from functools import lru_cache
from typing import Dict, List, Optional

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Shortest admin secret accepted (roughly 96 bits when random).
MIN_SECRET_LENGTH = 16
# Values that were published in earlier versions of this repository (docs,
# .env.example, OpenAPI text). They are refused whatever their length.
KNOWN_WEAK_SECRETS = frozenset(
    {"rmdu-admin-secret-2026", "rmdu", "rmdu2026", "meet2026", "admin", "password", "changeme"}
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        populate_by_name=True,
    )

    # ── Application ─────────────────────────────────────────────
    app_env: str = Field("development", validation_alias="APP_ENV")
    app_host: str = Field("127.0.0.1", validation_alias="APP_HOST")
    app_port: int = Field(8000, validation_alias="APP_PORT")
    api_prefix: str = "/api/v1"
    cors_origins: str = Field(
        "http://localhost:5100,http://127.0.0.1:5100,http://localhost:5173,http://127.0.0.1:5173",
        validation_alias="CORS_ORIGINS",
    )

    # ── Supabase (service tier: server-side only) ───────────────
    # Deliberately empty: a deployment that forgets SUPABASE_URL must fail at
    # startup rather than silently talk to whatever project was hardcoded here
    # last. `require_data_plane()` is the gate (see main.lifespan).
    supabase_url: str = Field(
        "",
        validation_alias="SUPABASE_URL",
    )
    supabase_secret_key: str = Field(
        "",
        validation_alias=AliasChoices("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
    )
    supabase_publishable_key: str = Field(
        "",
        validation_alias=AliasChoices("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"),
    )

    # New Supabase secret keys are rejected when the User-Agent looks like a
    # browser, so every server call must present a non-browser identity.
    server_user_agent: str = "rmdu-backend/1.0"

    # ── Data-plane write lock ───────────────────────────────────
    # One switch that stops every write the backend can issue without touching
    # the database: reads keep working, and each INSERT/UPDATE/DELETE/RPC is
    # refused before the request leaves the process. Set it while the database
    # is under maintenance or review.
    db_read_only: bool = Field(False, validation_alias="DB_READ_ONLY")

    # ── Security ────────────────────────────────────────────────
    admin_api_key: str = Field("", validation_alias="ADMIN_API_KEY")
    # Optional second gate: comma-separated IPs/CIDRs allowed to reach /admin.
    # Empty means "any caller that holds the key" (behind a proxy this is only
    # as good as the proxy, so production should set it).
    admin_ip_allowlist: str = Field("", validation_alias="ADMIN_IP_ALLOWLIST")
    # Brute-force brake for the admin key: after this many failures from one
    # caller inside the window, further attempts answer 429 until it expires.
    admin_max_failed_attempts: int = Field(10, validation_alias="ADMIN_MAX_FAILED_ATTEMPTS")
    admin_lockout_seconds: int = Field(900, validation_alias="ADMIN_LOCKOUT_SECONDS")
    # Per-operator credentials, `name:secret` pairs separated by commas. An
    # operator exchanges their pair for a short-lived signed token at
    # POST /admin/session, and every audit row they write carries their name.
    # The shared ADMIN_API_KEY keeps working as a break-glass credential.
    # No default: an operator only exists when the environment names one.
    admin_operators: str = Field("", validation_alias="ADMIN_OPERATORS")
    admin_token_ttl_minutes: int = Field(480, validation_alias="ADMIN_TOKEN_TTL_MINUTES")
    # HMAC key for the operator tokens. Falls back to ADMIN_API_KEY so a single
    # configured secret is enough to get started; rotating it revokes every
    # outstanding operator token at once.
    admin_signing_key: str = Field("", validation_alias="ADMIN_SIGNING_KEY")
    # The local SQLite store (backend/data/rmdu_local.db) that answers when
    # Supabase is unreachable. Development convenience only: in production a
    # Supabase outage must fail loudly, not serve and accept writes into a file
    # on one server. `None` = on in development, off in production; production
    # refuses to start if it is forced on.
    local_fallback: Optional[bool] = Field(default=None, validation_alias="LOCAL_FALLBACK")
    # Shorter than the website's own 12 s limit, so a hung database turns into
    # the last good copy (or a clear error) while the visitor is still there.
    request_timeout: float = Field(8.0, validation_alias="REQUEST_TIMEOUT")
    # Supabase Storage bucket for admin uploads (created by migration 13).
    media_bucket: str = Field("media", validation_alias="MEDIA_BUCKET")
    # Extra attempts for a transient upstream failure. Reads are retried on any
    # transport/5xx error; writes only when the connection never opened.
    upstream_retries: int = Field(2, validation_alias="UPSTREAM_RETRIES")
    # How long a schema/capability probe (migration 09 columns, migration 11
    # RPCs, ...) is trusted before the process asks the database again. A short
    # TTL is what makes a running deployment pick up a newly applied migration
    # without a restart, and it is also what lets a transient probe failure heal.
    capability_probe_ttl: float = Field(60.0, validation_alias="CAPABILITY_PROBE_TTL_SECONDS")
    # A "yes" is trusted for longer: an applied migration does not disappear, and
    # asking every minute put an extra round trip in front of real page reads.
    capability_probe_ok_ttl: float = Field(900.0, validation_alias="CAPABILITY_PROBE_OK_TTL_SECONDS")
    max_page_size: int = Field(100, validation_alias="MAX_PAGE_SIZE")

    # ── HTTP hardening ──────────────────────────────────────────
    # Host allowlist for the ASGI server (Host-header / DNS-rebinding guard).
    # "*" disables the check; production should list real domains.
    allowed_hosts: str = Field("*", validation_alias="ALLOWED_HOSTS")
    # Only honour X-Forwarded-For when the immediate peer is listed here.
    trusted_proxies: str = Field("", validation_alias="TRUSTED_PROXIES")
    # Hard cap on a request body; larger payloads are refused with 413 before
    # the router or the database ever sees them.
    max_request_bytes: int = Field(1_000_000, validation_alias="MAX_REQUEST_BYTES")
    # `None` means "on outside production"; set explicitly to force either way.
    enable_docs: Optional[bool] = Field(default=None, validation_alias="ENABLE_DOCS")
    security_headers: bool = Field(True, validation_alias="SECURITY_HEADERS")
    hsts_max_age: int = Field(31536000, validation_alias="HSTS_MAX_AGE")

    # ── Request hardening (Module 11 §11-§13, Module 12 §6.2) ────
    # Where request budgets are counted. `memory` keeps one dict per process,
    # which is only correct for a single worker; `postgres` shares the counters
    # through migration 12 (public.rate_limit_counters) so N workers enforce one
    # budget. The API probes for the table and falls back to memory when the
    # migration has not been applied, so `postgres` is safe to set in advance.
    rate_limit_store: str = Field("memory", validation_alias="RATE_LIMIT_STORE")
    # ── Distributed Cache & Redis (Upstash REST / TCP Redis) ────
    cache_enabled: bool = Field(True, validation_alias="CACHE_ENABLED")
    redis_url: str = Field("", validation_alias="REDIS_URL")
    upstash_redis_rest_url: str = Field(
        "",
        validation_alias=AliasChoices("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"),
    )
    upstash_redis_rest_token: str = Field(
        "",
        validation_alias=AliasChoices("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN"),
    )
    cache_namespace: str = Field("rmdu:v1", validation_alias="CACHE_NAMESPACE")
    cache_l1_max_entries: int = Field(512, validation_alias="CACHE_L1_MAX_ENTRIES")
    cache_l1_ttl_seconds: int = Field(8, validation_alias="CACHE_L1_TTL_SECONDS")
    cache_memory_fallback_ttl_seconds: int = Field(
        60, validation_alias="CACHE_MEMORY_FALLBACK_TTL_SECONDS"
    )
    cache_ttl_site_seconds: int = Field(300, validation_alias="CACHE_TTL_SITE_SECONDS")
    cache_ttl_catalog_seconds: int = Field(180, validation_alias="CACHE_TTL_CATALOG_SECONDS")
    cache_ttl_device_seconds: int = Field(300, validation_alias="CACHE_TTL_DEVICE_SECONDS")
    # How long past its TTL an entry may still be shown, only while the database
    # is failing (Module 11 §11.1: stale-on-error up to 5 minutes).
    cache_stale_if_error_seconds: int = Field(300, validation_alias="CACHE_STALE_IF_ERROR_SECONDS")
    # How many API workers this deployment runs. Nothing in the process can
    # discover it, and it is the one number that decides whether per-process
    # budgets are acceptable, so it has to be declared. uvicorn reads the same
    # WEB_CONCURRENCY variable, which is why both names are accepted.
    app_workers: int = Field(
        1, validation_alias=AliasChoices("APP_WORKERS", "WEB_CONCURRENCY")
    )
    rate_limit_enabled: bool = Field(True, validation_alias="RATE_LIMIT_ENABLED")
    # Comma-separated "<METHOD> <path prefix>" entries that must carry an
    # Idempotency-Key. Empty keeps the header optional but honoured everywhere.
    idempotency_required: str = Field("", validation_alias="IDEMPOTENCY_REQUIRED_PATHS")
    # Kill switches: one per dependency, each with documented degraded behavior.
    feature_ai: bool = Field(True, validation_alias="FEATURE_AI")
    feature_reviews: bool = Field(True, validation_alias="FEATURE_REVIEWS")
    feature_shopkeeper_cards: bool = Field(True, validation_alias="FEATURE_SHOPKEEPER_CARDS")
    feature_price_alerts: bool = Field(True, validation_alias="FEATURE_PRICE_ALERTS")
    feature_admin_writes: bool = Field(True, validation_alias="FEATURE_ADMIN_WRITES")

    # ── AI / RAG ────────────────────────────────────────────────
    openai_api_key: str = Field("", validation_alias="OPENAI_API_KEY")
    embedding_model: str = Field(
        "text-embedding-3-small", validation_alias="EMBEDDING_MODEL"
    )
    embedding_dimensions: int = Field(1536, validation_alias="EMBEDDING_DIMENSIONS")

    # ── RMDU Assistant / Advisor ────────────────────────────────
    advisor_enabled: bool = Field(True, validation_alias="ADVISOR_ENABLED")
    advisor_max_candidates: int = Field(5, validation_alias="ADVISOR_MAX_CANDIDATES")
    advisor_stretch_pct: int = Field(10, validation_alias="ADVISOR_STRETCH_PCT")
    advisor_price_fresh_days: int = Field(30, validation_alias="ADVISOR_PRICE_FRESH_DAYS")
    advisor_history_turns: int = Field(6, validation_alias="ADVISOR_HISTORY_TURNS")
    advisor_intent_temperature: float = Field(0.0, validation_alias="ADVISOR_INTENT_TEMPERATURE")
    advisor_answer_temperature: float = Field(0.2, validation_alias="ADVISOR_ANSWER_TEMPERATURE")
    advisor_llm_timeout_seconds: float = Field(8.0, validation_alias="ADVISOR_LLM_TIMEOUT_SECONDS")
    advisor_rate_per_minute: int = Field(20, validation_alias="ADVISOR_RATE_PER_MINUTE")
    advisor_rate_per_day: int = Field(200, validation_alias="ADVISOR_RATE_PER_DAY")

    # ── Derived helpers ─────────────────────────────────────────
    @model_validator(mode="after")
    def _refuse_wildcard_cors(self) -> "Settings":
        """Fail at startup instead of shipping a browser-open API.

        CORS runs with `allow_credentials=True`, so an origin of `*` is either
        rejected by the browser (and the app appears broken) or, on a proxy that
        rewrites the header, an invitation for any site to call the API with a
        signed-in visitor's cookies. An explicit list is the only supported
        configuration.
        """
        if any(origin == "*" for origin in self.cors_origins_list):
            raise ValueError(
                "CORS_ORIGINS must list explicit origins (e.g. https://rmdu.in); "
                "'*' is not allowed alongside credentialed requests."
            )
        return self

    @property
    def redis_configured(self) -> bool:
        return bool(
            (self.upstash_redis_rest_url.strip() and self.upstash_redis_rest_token.strip())
            or self.redis_url.strip()
        )

    @property
    def rate_limit_shared(self) -> bool:
        # `auto` is Redis when it is configured and Postgres otherwise: both shared.
        return self.rate_limit_store.strip().lower() in ("postgres", "shared", "db", "redis", "auto")

    def check_rate_limit_topology(self) -> Optional[str]:
        """Refuse a multi-worker deployment on per-process budgets.

        A process cannot count its siblings, so `APP_WORKERS`/`WEB_CONCURRENCY`
        is declared and checked here rather than guessed. One worker on memory
        counters is fine and stays the default; more than one multiplies every
        budget (and the admin lockout) by the worker count, which is the exact
        shape of audit finding S4. Production refuses to start; elsewhere the
        caller logs the warning and carries on.

        Returns the warning text, or raises in production.
        """
        if self.rate_limit_shared or self.app_workers <= 1 or not self.rate_limit_enabled:
            return None
        message = (
            f"{self.app_workers} workers share no rate-limit state: "
            "set RATE_LIMIT_STORE=postgres (migration 12) or run a single worker"
        )
        if self.is_production:
            raise RuntimeError(message)
        return message

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() in ("production", "prod", "live")

    def require_data_plane(self) -> None:
        """Refuse to start without the two values every request depends on.

        Both used to have production fallbacks, which meant a misconfigured
        deploy quietly pointed at the live project instead of failing where the
        operator could see it.
        """
        missing = [
            name
            for name, value in (
                ("SUPABASE_URL", self.supabase_url),
                ("SUPABASE_SECRET_KEY", self.supabase_secret_key),
            )
            if not value.strip()
        ]
        if missing:
            raise RuntimeError(
                "Missing required configuration: "
                + ", ".join(missing)
                + ". Set them in backend/.env (see backend/.env.example)."
            )

    @property
    def local_fallback_enabled(self) -> bool:
        if self.local_fallback is None:
            return not self.is_production
        return bool(self.local_fallback)

    def check_secrets(self) -> List[str]:
        """Audit the admin credentials and production-only switches.

        Returns the problems found. In production any problem stops the
        process, because each one is a way into the admin surface; elsewhere
        the caller logs them so a developer sees them on every start.
        No secret value is ever part of a message.
        """
        problems: List[str] = []

        def weak(secret: str) -> bool:
            return len(secret) < MIN_SECRET_LENGTH or secret.lower() in KNOWN_WEAK_SECRETS

        if self.admin_api_key.strip() and weak(self.admin_api_key.strip()):
            problems.append(
                f"ADMIN_API_KEY is weak or publicly known; use at least {MIN_SECRET_LENGTH} random characters"
            )
        if self.admin_signing_key.strip() and weak(self.admin_signing_key.strip()):
            problems.append(
                f"ADMIN_SIGNING_KEY is weak or publicly known; use at least {MIN_SECRET_LENGTH} random characters"
            )
        for name, secret in self.admin_operator_secrets.items():
            if weak(secret) or secret.lower() == name.lower():
                problems.append(
                    f"ADMIN_OPERATORS: the secret for '{name}' is weak or publicly known; "
                    f"use at least {MIN_SECRET_LENGTH} random characters"
                )
        if self.is_production and self.local_fallback_enabled:
            problems.append("LOCAL_FALLBACK must be off in production")

        if problems and self.is_production:
            raise RuntimeError("Refusing to start: " + "; ".join(problems))
        return problems

    @property
    def admin_operator_secrets(self) -> Dict[str, str]:
        """Parse `ADMIN_OPERATORS` (`name:secret,name:secret`) into a mapping."""
        pairs: Dict[str, str] = {}
        for entry in self.admin_operators.split(","):
            name, separator, secret = entry.partition(":")
            name, secret = name.strip(), secret.strip()
            if separator and name and secret:
                pairs[name] = secret
        return pairs

    @property
    def admin_signing_secret(self) -> str:
        return self.admin_signing_key.strip() or self.admin_api_key.strip()

    @property
    def docs_enabled(self) -> bool:
        """Interactive docs and the OpenAPI document are opt-in in production."""
        if self.enable_docs is None:
            return not self.is_production
        return bool(self.enable_docs)

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def allowed_hosts_list(self) -> List[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]

    @property
    def trusted_proxies_list(self) -> List[str]:
        return [proxy.strip() for proxy in self.trusted_proxies.split(",") if proxy.strip()]

    @property
    def admin_ip_allowlist_entries(self) -> List[str]:
        return [item.strip() for item in self.admin_ip_allowlist.split(",") if item.strip()]

    @property
    def rest_url(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/rest/v1"

    @property
    def storage_url(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/storage/v1"

    @property
    def auth_url(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/auth/v1"

    @property
    def ai_enabled(self) -> bool:
        key = self.openai_api_key.strip()
        return key.startswith("sk-") and "your-openai" not in key

    @property
    def admin_enabled(self) -> bool:
        """True when at least one credential can reach the admin surface.

        A deployment that configures only per-operator secrets (no shared
        `ADMIN_API_KEY`) is a supported shape: the operators sign in at
        `POST /admin/session`. It needs a signing key, which falls back to the
        shared key, so both are required in that case.
        """
        if self.admin_api_key.strip():
            return True
        return bool(self.admin_operator_secrets) and bool(self.admin_signing_secret)

    @property
    def idempotency_required_rules(self) -> List[tuple]:
        """Parse `IDEMPOTENCY_REQUIRED_PATHS` into (method, path-prefix) pairs."""
        rules: List[tuple] = []
        for entry in self.idempotency_required.split(","):
            entry = entry.strip()
            if not entry:
                continue
            method, _, prefix = entry.partition(" ")
            if not prefix:
                method, prefix = "POST", method
            rules.append((method.strip().upper(), prefix.strip()))
        return rules


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
