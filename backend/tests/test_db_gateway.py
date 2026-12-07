"""PostgREST gateway: retries, error mapping, pooling and token caching.

Audit findings P3 (a new client per authenticated call) and P4 (a transient
upstream blip surfaced as a generic 500).
"""

from __future__ import annotations

import httpx
import pytest

from core.config import settings
from core.db import DataAccessError, QueryResult, SupabaseGateway


@pytest.fixture
def gateway(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(settings, "supabase_secret_key", "service-role")
    monkeypatch.setattr(settings, "supabase_publishable_key", "anon-key")
    monkeypatch.setattr(settings, "upstream_retries", 2)
    monkeypatch.setattr(settings, "request_timeout", 5.0)
    monkeypatch.setattr(settings, "db_read_only", False)
    return SupabaseGateway()


def _install(gateway: SupabaseGateway, handler) -> None:
    transport = httpx.MockTransport(handler)
    gateway._client = httpx.AsyncClient(
        transport=transport,
        base_url="https://test.supabase.co/rest/v1",
        headers={"apikey": "service-role"},
    )
    gateway._auth_client = httpx.AsyncClient(
        transport=transport,
        base_url="https://test.supabase.co/auth/v1",
        headers={"apikey": "anon-key"},
    )


async def test_a_read_is_retried_after_a_transient_5xx(gateway):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(503, json={"message": "restarting"})
        return httpx.Response(200, json=[{"id": "abc"}])

    _install(gateway, handler)
    result = await gateway.select("devices", columns="id")

    assert isinstance(result, QueryResult)
    assert result.rows == [{"id": "abc"}]
    assert calls["n"] == 2


async def test_a_write_is_not_retried_after_a_5xx(gateway):
    """A 5xx after the statement landed is ambiguous; replaying it would duplicate."""
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(500, json={"message": "boom"})

    _install(gateway, handler)
    with pytest.raises(DataAccessError) as excinfo:
        await gateway.insert("devices", {"name": "x"})

    assert excinfo.value.status_code == 500
    assert calls["n"] == 1


async def test_connect_failures_become_a_502(gateway, monkeypatch):
    monkeypatch.setattr(settings, "upstream_retries", 1)

    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route to host")

    _install(gateway, handler)
    with pytest.raises(DataAccessError) as excinfo:
        await gateway.select("devices")

    assert excinfo.value.status_code == 502


async def test_a_write_is_retried_when_the_connection_never_opened(gateway):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] == 1:
            raise httpx.ConnectTimeout("connect timeout")
        return httpx.Response(201, json=[{"id": "new"}])

    _install(gateway, handler)
    rows = await gateway.insert("devices", {"name": "x"})

    assert rows == [{"id": "new"}]
    assert calls["n"] == 2


async def test_error_payload_is_preserved(gateway):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            409, json={"message": "duplicate key", "code": "23505", "details": "slug"}
        )

    _install(gateway, handler)
    with pytest.raises(DataAccessError) as excinfo:
        await gateway.insert("devices", {"slug": "dup"})

    assert excinfo.value.status_code == 409
    assert excinfo.value.payload.get("code") == "23505"


async def test_read_only_mode_refuses_writes_before_any_request(gateway, monkeypatch):
    monkeypatch.setattr(settings, "db_read_only", True)
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:  # pragma: no cover
        calls["n"] += 1
        return httpx.Response(200, json=[])

    _install(gateway, handler)
    with pytest.raises(DataAccessError) as excinfo:
        await gateway.update("devices", {"id": "eq.1"}, {"name": "x"})

    assert excinfo.value.payload.get("code") == "25006"
    assert calls["n"] == 0
    # Reads still work while the lock is on.
    assert (await gateway.select("devices")).rows == []


async def test_count_header_is_parsed(gateway):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200, json=[{"id": "a"}], headers={"content-range": "0-0/42"}
        )

    _install(gateway, handler)
    result = await gateway.select("devices", columns="id", count=True)
    assert result.total == 42


async def test_auth_user_is_validated_once_per_token(gateway):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        assert request.url.path.endswith("/user")
        return httpx.Response(200, json={"id": "user-1", "email": "a@b.c"})

    _install(gateway, handler)
    first = await gateway.get_auth_user("access-token")
    second = await gateway.get_auth_user("access-token")

    assert first == second
    assert calls["n"] == 1


async def test_auth_failures_are_not_cached(gateway):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(401, json={"message": "invalid token"})

    _install(gateway, handler)
    for _ in range(2):
        with pytest.raises(DataAccessError):
            await gateway.get_auth_user("bad-token")

    assert calls["n"] == 2


async def test_close_releases_both_clients(gateway):
    _install(gateway, lambda request: httpx.Response(200, json=[]))
    await gateway.select("devices")
    await gateway.close()

    assert gateway._client is None
    assert gateway._auth_client is None
    assert gateway._token_cache == {}


async def test_void_rpc_204_returns_none(gateway):
    _install(gateway, lambda request: httpx.Response(204))
    assert await gateway.rpc("fn_rate_limit_clear", {"p_bucket": "admin_auth|127.0.0.1"}) is None
