"""Tests for multi-tier Redis cache (Upstash REST + Standard Redis + L1),
O(1) tag-epoch invalidation, Redis rate limiter, ETag 304, and GZip middleware.
"""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest
from starlette.testclient import TestClient

from core import admin_auth
from core import cache as cache_module
from core.cache import (
    CacheManager,
    StandardRedisBackend,
    UpstashRestBackend,
    cache,
)
from core.config import Settings, settings
from core.db import DataAccessError, db
from core.ratelimit import RedisLimiter, SharedLimiter, WindowLimiter, build_limiter
from core.sqlite_db import sqlite_storage
from main import app

API = settings.api_prefix


class _InMemoryRedisEngine:
    """Deterministic in-process simulation of Redis commands used in production."""

    def __init__(self, *, fail: bool = False) -> None:
        self.fail = fail
        self.store: dict[str, str] = {}
        self.ttls: dict[str, int] = {}
        self.commands: list[list] = []

    def exec_cmd(self, cmd: list):
        self.commands.append(cmd)
        if self.fail:
            raise RuntimeError("simulated redis outage")
        op = str(cmd[0]).upper()
        if op == "PING":
            return "PONG"
        if op == "GET":
            return self.store.get(str(cmd[1]))
        if op == "TTL":
            return self.ttls.get(str(cmd[1]), -1)
        if op == "MGET":
            return [self.store.get(str(k)) for k in cmd[1:]]
        if op == "SETEX":
            key, ttl, val = str(cmd[1]), int(cmd[2]), str(cmd[3])
            self.store[key] = val
            self.ttls[key] = ttl
            return "OK"
        if op == "INCR":
            key = str(cmd[1])
            nxt = int(self.store.get(key) or 0) + 1
            self.store[key] = str(nxt)
            return nxt
        if op == "EXPIRE":
            key, ttl = str(cmd[1]), int(cmd[2])
            self.ttls[key] = ttl
            return 1
        if op == "DEL":
            removed = 0
            for k in cmd[1:]:
                if str(k) in self.store:
                    self.store.pop(str(k), None)
                    self.ttls.pop(str(k), None)
                    removed += 1
            return removed
        if op == "EVAL":
            # Matches _RATE_LIMIT_LUA: KEYS[1]=cmd[3], ARGV[1]=cmd[4]
            key = str(cmd[3])
            window = int(cmd[4])
            nxt = int(self.store.get(key) or 0) + 1
            self.store[key] = str(nxt)
            ttl = self.ttls.get(key, -1)
            if nxt == 1 or ttl < 0:
                ttl = window
                self.ttls[key] = ttl
            return [nxt, ttl]
        raise AssertionError(f"Unsupported simulated Redis command: {cmd}")


class _FakeAsyncRedisClient:
    """Minimal subset of `redis.asyncio.Redis` backed by `_InMemoryRedisEngine`."""

    def __init__(self, engine: _InMemoryRedisEngine) -> None:
        self.engine = engine

    async def mget(self, keys):
        return self.engine.exec_cmd(["MGET", *keys])

    async def setex(self, key, ttl, value):
        return self.engine.exec_cmd(["SETEX", key, ttl, value])

    async def eval(self, script, numkeys, key, window):
        return self.engine.exec_cmd(["EVAL", script, numkeys, key, window])

    async def get(self, key):
        return self.engine.exec_cmd(["GET", key])

    async def delete(self, key):
        return self.engine.exec_cmd(["DEL", key])

    async def ping(self):
        return self.engine.exec_cmd(["PING"]) == "PONG"

    def pipeline(self, transaction: bool = False):
        engine = self.engine

        class _Pipe:
            def __init__(self) -> None:
                self.cmds: list[list] = []

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_):
                return False

            def incr(self, key):
                self.cmds.append(["INCR", key])

            def expire(self, key, ttl):
                self.cmds.append(["EXPIRE", key, ttl])

            def get(self, key):
                self.cmds.append(["GET", key])

            def ttl(self, key):
                self.cmds.append(["TTL", key])

            async def execute(self):
                return [engine.exec_cmd(cmd) for cmd in self.cmds]

        return _Pipe()

    async def aclose(self):
        return None


def _upstash_backend(engine: _InMemoryRedisEngine) -> UpstashRestBackend:
    def handler(request: httpx.Request) -> httpx.Response:
        if engine.fail:
            return httpx.Response(503, json={"error": "redis unavailable"})
        assert request.headers.get("authorization") == "Bearer test-upstash-token"
        assert request.url.path == "/pipeline"
        commands = json.loads(request.content.decode("utf-8"))
        return httpx.Response(200, json=[{"result": engine.exec_cmd(cmd)} for cmd in commands])

    client = httpx.AsyncClient(
        base_url="https://fake-upstash.example.com",
        headers={"Authorization": "Bearer test-upstash-token"},
        transport=httpx.MockTransport(handler),
    )
    return UpstashRestBackend("https://fake-upstash.example.com", "test-upstash-token", client=client)


async def test_upstash_rest_cache_roundtrip_and_tag_epoch_invalidation():
    engine = _InMemoryRedisEngine()
    mgr = CacheManager(backend=_upstash_backend(engine))

    calls = 0

    async def loader():
        nonlocal calls
        calls += 1
        return {"count": calls, "devices": [{"name": "iQOO 15"}]}

    # 1) Cold miss loads from DB and writes envelope to Upstash REST
    v1 = await mgr.get_or_set("site:home", loader, ttl=120, tags=("home", "devices"))
    assert v1["count"] == 1
    assert calls == 1

    # 2) Same worker hits L1 with zero network calls
    cmd_count_before = len(engine.commands)
    v2 = await mgr.get_or_set("site:home", loader, ttl=120, tags=("home", "devices"))
    assert v2["count"] == 1
    assert len(engine.commands) == cmd_count_before

    # 3) Cold second worker (empty L1) hits Redis L2 in one MGET pipeline without calling loader
    mgr.clear_local()
    v3 = await mgr.get_or_set("site:home", loader, ttl=120, tags=("home", "devices"))
    assert v3["count"] == 1
    assert calls == 1
    assert engine.commands[-1][0] == "MGET"

    # 4) Invalidate one tag -> clears L1 + bumps Redis epoch -> next read on either worker reloads
    await mgr.invalidate("devices")
    mgr.clear_local()  # simulate another serverless worker whose L1 expired
    v4 = await mgr.get_or_set("site:home", loader, ttl=120, tags=("home", "devices"))
    assert v4["count"] == 2
    assert calls == 2

    await mgr.close()


async def test_standard_redis_backend_supports_cache_and_atomic_rate_limit(monkeypatch):
    engine = _InMemoryRedisEngine()
    backend = StandardRedisBackend("redis://localhost:6379/0", client=_FakeAsyncRedisClient(engine))
    mgr = CacheManager(backend=backend)

    assert await backend.ping() is True
    loads = 0

    async def loader():
        nonlocal loads
        loads += 1
        return {"ok": loads}

    assert await mgr.get_or_set("k:1", loader, ttl=60, tags=("brands",)) == {"ok": 1}
    mgr.clear_local()
    assert await mgr.get_or_set("k:1", loader, ttl=60, tags=("brands",)) == {"ok": 1}
    assert loads == 1
    await mgr.invalidate("brands")
    assert await mgr.get_or_set("k:1", loader, ttl=60, tags=("brands",)) == {"ok": 2}

    # Test RedisLimiter wired via global `cache` backend
    cache.set_backend_for_tests(backend)
    shared = SharedLimiter(shared=RedisLimiter(), fallback=WindowLimiter())
    assert await shared.hit("review|ip:1.1.1.1", 2, 60.0) == (True, 0)
    assert await shared.hit("review|ip:1.1.1.1", 2, 60.0) == (True, 0)
    allowed, retry = await shared.hit("review|ip:1.1.1.1", 2, 60.0)
    assert allowed is False
    assert retry > 0
    assert shared.shared is True
    assert await shared.blocked_for("review|ip:1.1.1.1", 2) > 0
    await shared.clear("review|ip:1.1.1.1")
    assert await shared.hit("review|ip:1.1.1.1", 2, 60.0) == (True, 0)

    await mgr.close()


async def test_single_flight_lock_collapses_concurrent_misses():
    engine = _InMemoryRedisEngine()
    mgr = CacheManager(backend=_upstash_backend(engine))
    loads = 0

    async def slow_loader():
        nonlocal loads
        loads += 1
        await asyncio.sleep(0.03)
        return {"loaded": loads}

    results = await asyncio.gather(
        *(mgr.get_or_set("site:cat:gaming", slow_loader, ttl=60, tags=("categories",)) for _ in range(8))
    )
    assert loads == 1
    assert all(item == {"loaded": 1} for item in results)
    await mgr.close()


async def test_invalidation_during_inflight_load_prevents_stale_commit():
    engine = _InMemoryRedisEngine()
    mgr = CacheManager(backend=_upstash_backend(engine))

    entered = asyncio.Event()
    release = asyncio.Event()
    version = {"n": 1}

    async def slow_loader():
        entered.set()
        await release.wait()
        return {"version": version["n"]}

    task = asyncio.create_task(
        mgr.get_or_set("device:test", slow_loader, ttl=120, tags=("devices",))
    )
    await entered.wait()
    version["n"] = 2
    await mgr.invalidate("devices")
    release.set()

    # The in-flight load returns its own snapshot, and the next read reloads fresh v2
    # cleanly instead of serving stale v1 from L1 or L2.
    await task
    fresh = await mgr.get_or_set("device:test", lambda: asyncio.sleep(0, result={"version": 2}), ttl=120, tags=("devices",))
    assert fresh == {"version": 2}
    await mgr.close()


async def test_transient_redis_outage_degrades_gracefully():
    engine = _InMemoryRedisEngine(fail=True)
    mgr = CacheManager(backend=_upstash_backend(engine))

    async def loader():
        return {"live": True}

    assert await mgr.get_or_set("site:settings", loader, ttl=60, tags=("site",)) == {"live": True}
    assert mgr.degraded is True
    # Subsequent reads serve L1 without waiting on Redis cooldown
    assert await mgr.get_or_set("site:settings", loader, ttl=60, tags=("site",)) == {"live": True}
    await mgr.close()


def test_rate_limit_topology_accepts_redis_store():
    assert Settings(APP_ENV="production", APP_WORKERS=4, RATE_LIMIT_STORE="redis").check_rate_limit_topology() is None
    assert Settings(RATE_LIMIT_STORE="redis").rate_limit_shared is True


def test_build_limiter_selects_redis_when_configured(monkeypatch):
    monkeypatch.setattr("core.ratelimit.settings", Settings(RATE_LIMIT_STORE="redis"))
    built = build_limiter()
    assert isinstance(built, SharedLimiter)
    assert isinstance(built._shared, RedisLimiter)


@pytest.fixture
def isolated_sqlite(tmp_path, monkeypatch):
    monkeypatch.setattr(sqlite_storage, "db_path", tmp_path / "rmdu_cache_test.db")
    monkeypatch.setattr(sqlite_storage, "_initialized", False)
    monkeypatch.setattr(db, "_offline_until", float("inf"))
    yield


def test_http_cache_etag_gzip_x_cache_and_invalidation_end_to_end(isolated_sqlite, monkeypatch):
    engine = _InMemoryRedisEngine()
    cache.set_backend_for_tests(_upstash_backend(engine))
    monkeypatch.setattr(settings, "admin_operators", "admin:supersecret")
    monkeypatch.setattr(settings, "admin_signing_key", "signing-key-for-tests")
    token = admin_auth.issue_token("admin", "supersecret")["token"]
    headers = {"X-Admin-Token": token}

    client = TestClient(app)

    # 1) First GET /site/home -> MISS, ETag, Cache-Control, GZip
    r1 = client.get(f"{API}/site/home", headers={"Accept-Encoding": "gzip"})
    assert r1.status_code == 200
    assert r1.headers.get("x-cache") == "MISS"
    etag = r1.headers.get("etag")
    assert etag and etag.startswith('W/"')
    assert "max-age=" in (r1.headers.get("cache-control") or "")
    assert r1.headers.get("content-encoding") == "gzip"
    assert "Accept-Encoding" in (r1.headers.get("vary") or "")

    # 2) Repeat GET -> HIT-L1 + conditional If-None-Match -> 304 Not Modified
    r2 = client.get(f"{API}/site/home")
    assert r2.status_code == 200
    assert r2.headers.get("x-cache") == "HIT-L1"

    r3 = client.get(f"{API}/site/home", headers={"If-None-Match": etag})
    assert r3.status_code == 304
    assert r3.content == b""
    assert r3.headers.get("etag") == etag

    # 3) Simulate another serverless worker (clear L1) -> hits Upstash Redis L2!
    cache.clear_local()
    r4 = client.get(f"{API}/site/home")
    assert r4.status_code == 200
    assert r4.headers.get("x-cache") == "HIT-REDIS"

    # 4) Admin write invalidates home + categories immediately on L1 & L2
    created = client.post(
        f"{API}/admin/categories",
        json={"name": "Cache Test Tier", "slug": "cache-test-tier", "display_order": 9},
        headers=headers,
    )
    assert created.status_code == 201

    r5 = client.get(f"{API}/site/home")
    assert r5.status_code == 200
    assert r5.headers.get("x-cache") == "MISS"
    assert any(cat["slug"] == "cache-test-tier" for cat in r5.json()["categories"])
    assert r5.headers.get("etag") != etag

    # 5) Private/auth routes remain strictly uncached even with cache active
    auth_res = client.get(f"{API}/devices", headers={"Authorization": "Bearer fake-token"})
    assert auth_res.headers.get("cache-control") == "private, no-store"
    assert "etag" not in auth_res.headers

    health = client.get("/health")
    assert health.status_code == 200
    assert health.headers.get("cache-control") == "no-store"
    assert health.json()["cache"] == "upstash-rest"


class _Database:
    """A loader that can be switched to fail like a real outage or a real rejection."""

    def __init__(self) -> None:
        self.version = 1
        self.calls = 0
        self.fail_with: int | None = None

    async def __call__(self):
        self.calls += 1
        if self.fail_with is not None:
            raise DataAccessError(self.fail_with, "simulated")
        return {"version": self.version}


class _Clock:
    """Moves `time.monotonic` and `time.time` in `core.cache` together."""

    def __init__(self, monkeypatch) -> None:
        self.offset = 0.0
        real_monotonic, real_time = cache_module.time.monotonic, cache_module.time.time

        class _Time:
            monotonic = staticmethod(lambda: real_monotonic() + self.offset)
            time = staticmethod(lambda: real_time() + self.offset)

        monkeypatch.setattr(cache_module, "time", _Time)

    def advance(self, seconds: float) -> None:
        self.offset += seconds


@pytest.mark.parametrize("with_redis", [False, True])
async def test_last_good_copy_is_served_while_the_database_is_down(monkeypatch, with_redis):
    clock = _Clock(monkeypatch)
    engine = _InMemoryRedisEngine()
    mgr = CacheManager(backend=_upstash_backend(engine) if with_redis else None)
    if not with_redis:
        monkeypatch.setattr(mgr, "_l2_usable", lambda: None)
    source = _Database()

    async def read():
        return await mgr.get_or_set("site:home", source, ttl=60, tags=("home",))

    assert await read() == {"version": 1}

    # Past its TTL and the database is down: the last good copy, not an error.
    clock.advance(90)
    source.fail_with = 503
    assert await read() == {"version": 1}
    calls = source.calls

    # The outage is not hammered: the next visitors do not re-try straight away.
    assert await read() == {"version": 1}
    assert source.calls == calls

    # Recovery is picked up within seconds.
    source.fail_with = None
    source.version = 2
    clock.advance(6)
    assert await read() == {"version": 2}

    # A copy older than the window is never shown.
    source.fail_with = 503
    clock.advance(60 + settings.cache_stale_if_error_seconds + 30)
    with pytest.raises(DataAccessError):
        await read()
    await mgr.close()


async def test_last_good_copy_survives_a_worker_restart_through_redis(monkeypatch):
    clock = _Clock(monkeypatch)
    engine = _InMemoryRedisEngine()
    source = _Database()
    first = CacheManager(backend=_upstash_backend(engine))
    await first.get_or_set("site:home", source, ttl=60, tags=("home",))

    clock.advance(120)
    source.fail_with = 503
    second = CacheManager(backend=_upstash_backend(engine))
    assert await second.get_or_set("site:home", source, ttl=60, tags=("home",)) == {"version": 1}
    await first.close()
    await second.close()


async def test_an_invalidated_or_rejected_read_never_uses_the_last_good_copy(monkeypatch):
    clock = _Clock(monkeypatch)
    mgr = CacheManager(backend=_upstash_backend(_InMemoryRedisEngine()))
    source = _Database()

    async def read():
        return await mgr.get_or_set("device:x", source, ttl=60, tags=("devices",))

    await read()
    clock.advance(90)
    source.fail_with = 400  # a rejected query is an answer, not an outage
    with pytest.raises(DataAccessError):
        await read()

    source.fail_with = None
    await read()
    await mgr.invalidate("devices")  # an admin just changed it: the old copy is wrong
    source.fail_with = 503
    with pytest.raises(DataAccessError):
        await read()
    await mgr.close()


async def test_shared_entries_do_not_all_expire_at_the_same_moment():
    engine = _InMemoryRedisEngine()
    mgr = CacheManager(backend=_upstash_backend(engine))
    source = _Database()
    for index in range(40):
        await mgr.get_or_set(f"k:{index}", source, ttl=1000, tags=("devices",))

    window = settings.cache_stale_if_error_seconds
    lifetimes = [ttl - window for key, ttl in engine.ttls.items() if ":k:" in key]
    assert len(lifetimes) == 40
    assert all(899 <= value <= 1000 for value in lifetimes)
    assert len(set(lifetimes)) > 5
    await mgr.close()


def test_the_cdn_gets_its_own_rule_and_only_for_public_reads():
    client = TestClient(app)
    public = client.get(f"{API}/site/settings")
    assert public.headers["cache-control"] == "public, max-age=30"
    cdn = public.headers["vercel-cdn-cache-control"]
    assert "max-age=15" in cdn and "stale-while-revalidate=" in cdn

    signed_in = client.get(f"{API}/site/settings", headers={"Authorization": "Bearer x"})
    missing = client.get(f"{API}/devices/there-is-no-such-phone")
    health = client.get(f"{API}/health")
    for response in (signed_in, missing, health):
        assert "vercel-cdn-cache-control" not in response.headers
