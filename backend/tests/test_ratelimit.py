"""Shared rate-limit store (audit finding S4).

The defect being guarded: budgets — and the admin brute-force lockout — used to
be counted in a per-process dict, so a deployment running N workers granted
roughly N times every allowance. Migration 12 adds a Postgres table and three
functions that do the read and the increment in one statement; `SharedLimiter`
uses them when they are present and falls back to the in-process counters when
the migration has not been applied or the data plane is read-only.
"""

from __future__ import annotations

import pytest

from core.config import Settings
from core.db import DataAccessError, QueryResult
from core.probes import invalidate_all
from core.ratelimit import (
    PostgresLimiter,
    SharedLimiter,
    WindowLimiter,
    build_limiter,
    limiter,
)


class FakeGateway:
    """Stands in for `core.db.db`: a table read plus the three RPCs."""

    def __init__(
        self,
        *,
        select_error: Exception | None = None,
        rpc_error: Exception | None = None,
        allowed: bool = True,
        retry_after: int = 0,
        peek: int = 0,
    ) -> None:
        self.select_error = select_error
        self.rpc_error = rpc_error
        self.allowed = allowed
        self.retry_after = retry_after
        self.peek = peek
        self.selects: list[str] = []
        self.calls: list[tuple[str, dict]] = []

    async def select(self, table: str, **kwargs) -> QueryResult:
        self.selects.append(table)
        if self.select_error:
            raise self.select_error
        return QueryResult([], None)

    async def rpc(self, function: str, payload: dict | None = None) -> object:
        self.calls.append((function, payload or {}))
        if self.rpc_error:
            raise self.rpc_error
        if function == "fn_rate_limit_hit":
            return [{"allowed": self.allowed, "retry_after": self.retry_after, "hits": 1}]
        if function == "fn_rate_limit_peek":
            return self.peek
        return None


@pytest.fixture(autouse=True)
def fresh_probe():
    """The capability probe is process-wide; do not let one test answer another."""
    invalidate_all()
    yield
    invalidate_all()


def install(monkeypatch, gateway: FakeGateway) -> FakeGateway:
    monkeypatch.setattr("core.ratelimit.db", gateway)
    return gateway


async def test_hit_uses_the_shared_store_when_it_is_present(monkeypatch):
    gateway = install(monkeypatch, FakeGateway(allowed=True, retry_after=0))
    shared = PostgresLimiter()
    assert await shared.available() is True

    allowed, retry_after = await shared.hit("review_write|cred:abc", 3, 3600.0)

    assert (allowed, retry_after) == (True, 0)
    function, payload = gateway.calls[-1]
    assert function == "fn_rate_limit_hit"
    # The window is an interval in SQL, so the float budget is converted once.
    assert payload == {
        "p_bucket": "review_write|cred:abc",
        "p_limit": 3,
        "p_window_seconds": 3600,
    }


async def test_a_spent_budget_comes_back_with_a_retry_after(monkeypatch):
    install(monkeypatch, FakeGateway(allowed=False, retry_after=42))
    allowed, retry_after = await PostgresLimiter().hit("ai_query|ip:1.2.3.4", 10, 60.0)
    assert allowed is False
    assert retry_after == 42


async def test_blocked_for_peeks_without_incrementing(monkeypatch):
    gateway = install(monkeypatch, FakeGateway(peek=17))
    assert await PostgresLimiter().blocked_for("admin_auth|ip:1.2.3.4", 10) == 17
    # A peek is a read: no hit RPC may be issued for it.
    assert [name for name, _ in gateway.calls] == ["fn_rate_limit_peek"]


async def test_clear_deletes_the_bucket(monkeypatch):
    gateway = install(monkeypatch, FakeGateway())
    await PostgresLimiter().clear("admin_auth|ip:1.2.3.4")
    assert gateway.calls[-1] == ("fn_rate_limit_clear", {"p_bucket": "admin_auth|ip:1.2.3.4"})


async def test_missing_migration_falls_back_to_memory(monkeypatch):
    """The table is absent, so the deployment must behave exactly as before."""
    gateway = install(
        monkeypatch,
        FakeGateway(select_error=DataAccessError(404, 'relation "rate_limit_counters" does not exist')),
    )
    shared = SharedLimiter()

    assert await shared.hit("surface|cred:abc", 1, 60.0) == (True, 0)
    allowed, retry_after = await shared.hit("surface|cred:abc", 1, 60.0)

    assert allowed is False
    assert retry_after >= 1
    # The fallback did the counting; no RPC was attempted.
    assert gateway.calls == []
    assert shared.shared is False


async def test_a_refused_rpc_falls_back_without_failing_the_request(monkeypatch):
    """`DB_READ_ONLY=true` refuses the write inside the RPC, not the request."""
    install(monkeypatch, FakeGateway(rpc_error=DataAccessError(403, "database is read-only")))
    shared = SharedLimiter()

    allowed, _ = await shared.hit("surface|cred:abc", 5, 60.0)

    assert allowed is True
    assert shared.shared is False


async def test_the_shared_store_is_remembered_across_calls(monkeypatch):
    gateway = install(monkeypatch, FakeGateway())
    shared = SharedLimiter()

    await shared.hit("surface|cred:abc", 5, 60.0)
    await shared.hit("surface|cred:abc", 5, 60.0)

    assert shared.shared is True
    # One availability probe, then one hit per call.
    assert len(gateway.selects) == 1
    assert [name for name, _ in gateway.calls] == ["fn_rate_limit_hit", "fn_rate_limit_hit"]


async def test_cleanup_still_reaches_the_fallback(monkeypatch):
    """A login that succeeds must clear the local counter even when shared."""
    gateway = install(monkeypatch, FakeGateway())
    fallback = WindowLimiter()
    shared = SharedLimiter(fallback=fallback)

    await fallback.hit("admin_auth|ip:1.2.3.4", 1, 900.0)
    assert await fallback.blocked_for("admin_auth|ip:1.2.3.4", 1) >= 1

    await shared.clear("admin_auth|ip:1.2.3.4")

    assert await fallback.blocked_for("admin_auth|ip:1.2.3.4", 1) == 0
    assert ("fn_rate_limit_clear", {"p_bucket": "admin_auth|ip:1.2.3.4"}) in gateway.calls


def test_the_default_limiter_is_the_in_process_one(monkeypatch):
    # conftest sets no RATE_LIMIT_STORE, so `memory` is the shipped default.
    assert isinstance(limiter, WindowLimiter)
    monkeypatch.setattr("core.ratelimit.settings", Settings(RATE_LIMIT_STORE="postgres"))
    assert isinstance(build_limiter(), SharedLimiter)


def test_memory_store_is_documented_as_the_default():
    assert Settings.model_fields["rate_limit_store"].default == "memory"
    assert Settings.model_fields["app_workers"].default == 1
    assert Settings(RATE_LIMIT_STORE="postgres").rate_limit_shared is True
    assert Settings(RATE_LIMIT_STORE="memory").rate_limit_shared is False


def test_one_worker_on_memory_counters_is_allowed():
    assert Settings(APP_WORKERS=1, RATE_LIMIT_STORE="memory").check_rate_limit_topology() is None


def test_several_workers_without_a_shared_store_warn_outside_production():
    # Enumeration is on by default in the model; the suite turns it off globally.
    warning = Settings(
        APP_ENV="development", APP_WORKERS=4, RATE_LIMIT_ENABLED=True
    ).check_rate_limit_topology()
    assert warning is not None
    assert "RATE_LIMIT_STORE=postgres" in warning


def test_production_refuses_several_workers_without_a_shared_store():
    with pytest.raises(RuntimeError) as excinfo:
        Settings(
            APP_ENV="production", APP_WORKERS=4, RATE_LIMIT_ENABLED=True
        ).check_rate_limit_topology()
    assert "rate-limit state" in str(excinfo.value)


def test_several_workers_are_fine_with_the_shared_store():
    shared = Settings(
        APP_ENV="production", APP_WORKERS=4, RATE_LIMIT_STORE="postgres", RATE_LIMIT_ENABLED=True
    )
    assert shared.check_rate_limit_topology() is None


def test_a_disabled_limiter_needs_no_store():
    assert (
        Settings(APP_ENV="production", APP_WORKERS=4, RATE_LIMIT_ENABLED=False)
        .check_rate_limit_topology()
        is None
    )
