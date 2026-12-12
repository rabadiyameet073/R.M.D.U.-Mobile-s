"""Phase 4 security fixes (report_v1.md SEC-1 to SEC-4)."""

from __future__ import annotations

import httpx
import pytest

from core.config import KNOWN_WEAK_SECRETS, Settings, settings
from core.db import DataAccessError, SupabaseGateway

STRONG = "x" * 8 + "Q7v2mK9pL4"  # 18 chars, not a known value


def _settings(**overrides) -> Settings:
    base = {
        "APP_ENV": "development",
        "ADMIN_API_KEY": "",
        "ADMIN_SIGNING_KEY": "",
        "ADMIN_OPERATORS": "",
        "LOCAL_FALLBACK": None,
    }
    base.update(overrides)
    return Settings(**{key: value for key, value in base.items() if value is not None})


# ── SEC-2: no default operators, weak secrets refused in production ──────────
def test_there_are_no_default_admin_operators():
    assert Settings.model_fields["admin_operators"].default == ""


def test_published_secret_is_refused_in_production():
    with pytest.raises(RuntimeError) as excinfo:
        _settings(APP_ENV="production", ADMIN_API_KEY="rmdu-admin-secret-2026").check_secrets()
    assert "ADMIN_API_KEY" in str(excinfo.value)
    # The message names the problem, never the value.
    assert "rmdu-admin-secret-2026" not in str(excinfo.value)


@pytest.mark.parametrize("operators", ["admin:rmdu2026", "rmdu:rmdu", "meet:short"])
def test_weak_operator_secret_is_refused_in_production(operators):
    with pytest.raises(RuntimeError):
        _settings(APP_ENV="production", ADMIN_OPERATORS=operators).check_secrets()


def test_development_only_warns():
    problems = _settings(ADMIN_API_KEY="short", ADMIN_OPERATORS="meet:meet2026").check_secrets()
    assert len(problems) == 2


def test_strong_secrets_pass_in_production():
    assert (
        _settings(
            APP_ENV="production",
            ADMIN_API_KEY=STRONG,
            ADMIN_SIGNING_KEY=STRONG + "s",
            ADMIN_OPERATORS=f"meet:{STRONG}o",
        ).check_secrets()
        == []
    )


def test_known_weak_list_contains_the_published_key():
    assert "rmdu-admin-secret-2026" in KNOWN_WEAK_SECRETS


# ── SEC-1: SQLite fallback off in production, never a made-up user ──────────
def test_local_fallback_defaults_by_environment():
    assert _settings(APP_ENV="development").local_fallback_enabled is True
    assert _settings(APP_ENV="production").local_fallback_enabled is False
    assert _settings(APP_ENV="development", LOCAL_FALLBACK=False).local_fallback_enabled is False


def test_production_refuses_a_forced_fallback():
    with pytest.raises(RuntimeError) as excinfo:
        _settings(APP_ENV="production", LOCAL_FALLBACK=True).check_secrets()
    assert "LOCAL_FALLBACK" in str(excinfo.value)


@pytest.fixture
def offline_gateway(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(settings, "supabase_publishable_key", "anon-key")
    gateway = SupabaseGateway(fallback=True)
    gateway._offline_until = float("inf")
    return gateway


async def test_offline_gateway_never_invents_a_user(offline_gateway):
    with pytest.raises(DataAccessError) as excinfo:
        await offline_gateway.get_auth_user("any-string-at-all")
    assert excinfo.value.status_code == 503


async def test_missing_anon_key_is_an_error_even_with_fallback(monkeypatch):
    monkeypatch.setattr(settings, "supabase_publishable_key", "")
    with pytest.raises(DataAccessError):
        await SupabaseGateway(fallback=True).get_auth_user("token")


async def test_auth_service_outage_is_503_not_a_user(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(settings, "supabase_publishable_key", "anon-key")
    monkeypatch.setattr(settings, "upstream_retries", 0)
    gateway = SupabaseGateway(fallback=True)
    transport = httpx.MockTransport(lambda request: httpx.Response(503, json={}))
    gateway._auth_client = httpx.AsyncClient(transport=transport, base_url="https://test.supabase.co/auth/v1")
    with pytest.raises(DataAccessError) as excinfo:
        await gateway.get_auth_user("token")
    assert excinfo.value.status_code == 503


# ── SEC-3: no credential in the published API description ────────────────────
def test_openapi_does_not_publish_a_key():
    from main import app

    app.openapi_schema = None
    text = str(app.openapi())
    for value in ("rmdu-admin-secret-2026", "rmdu2026", "meet2026"):
        assert value not in text


# ── SEC-4: destructive scripts need an explicit, project-specific confirm ─────
def test_destructive_guard(monkeypatch):
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
    from _danger import confirm_destructive, project_ref

    monkeypatch.setenv("SUPABASE_URL", "https://abcdref.supabase.co")
    monkeypatch.setenv("APP_ENV", "development")
    assert project_ref("https://abcdref.supabase.co") == "abcdref"

    with pytest.raises(SystemExit):
        confirm_destructive("wipe", [])
    with pytest.raises(SystemExit):
        confirm_destructive("wipe", ["--confirm", "otherref"])
    confirm_destructive("wipe", ["--confirm", "abcdref"])  # proceeds

    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(SystemExit):
        confirm_destructive("wipe", ["--confirm", "abcdref"])


# ── Phase 7: Vercel proxy IP resolution & serverless entrypoint ────────────────
def test_client_ip_respects_trusted_proxies_and_vercel_headers(monkeypatch):
    from core.security import client_ip

    scope = {
        "client": ("10.0.0.5", 443),
        "headers": [
            (b"x-forwarded-for", b"198.51.100.7, 10.0.0.2"),
            (b"x-real-ip", b"198.51.100.9"),
        ],
    }

    # Untrusted peer: ignore forwarding headers to prevent spoofing.
    monkeypatch.setattr(settings, "trusted_proxies", "")
    assert client_ip(scope) == "10.0.0.5"

    # Explicit CIDR list: walk right-to-left skipping trusted hops.
    monkeypatch.setattr(settings, "trusted_proxies", "10.0.0.0/8")
    assert client_ip(scope) == "198.51.100.7"

    # Wildcard proxy trust (e.g. Vercel dynamic edge IPs, even when peer is None).
    monkeypatch.setattr(settings, "trusted_proxies", "*")
    assert client_ip({"headers": [(b"x-vercel-forwarded-for", b"203.0.113.44")]}) == "203.0.113.44"
    assert client_ip({"headers": [(b"x-real-ip", b"203.0.113.55")]}) == "203.0.113.55"


def test_vercel_entrypoint_exports_fastapi_app():
    from api.index import app as vercel_app
    from main import app as main_app

    assert vercel_app is main_app


async def test_origin_guard_allows_same_origin_and_blocks_cross_origin(monkeypatch):
    from core.security import OriginGuardMiddleware

    called = []

    async def ok_app(scope, receive, send):
        called.append(scope["path"])
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    monkeypatch.setattr(settings, "cors_origins", "https://rmdu-mobiles.vercel.app")
    guard = OriginGuardMiddleware(ok_app)

    async def run(headers):
        sent = []

        async def send(msg):
            sent.append(msg)

        scope = {"type": "http", "method": "POST", "path": "/api/v1/recommendations", "scheme": "https", "headers": headers}
        await guard(scope, lambda: None, send)
        return sent

    # Same-origin request on a Vercel preview domain passes without CORS list match.
    preview_sent = await run([
        (b"host", b"rmdu-mobiles-git-feature.vercel.app"),
        (b"x-forwarded-proto", b"https"),
        (b"origin", b"https://rmdu-mobiles-git-feature.vercel.app"),
    ])
    assert preview_sent[0]["status"] == 200

    # Cross-origin request from an untrusted site is rejected with 403.
    blocked_sent = await run([
        (b"host", b"rmdu-mobiles.vercel.app"),
        (b"x-forwarded-proto", b"https"),
        (b"origin", b"https://evil.example.com"),
    ])
    assert blocked_sent[0]["status"] == 403
