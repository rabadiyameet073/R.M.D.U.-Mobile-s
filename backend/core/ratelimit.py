"""Request budgets — the fast, non-authoritative half of abuse control.

Module 11 §11.3 lists a starting budget per surface. Those budgets are counted
either in process memory (`RATE_LIMIT_STORE=memory`, the default) or in
`public.rate_limit_counters` through migration 12 (`RATE_LIMIT_STORE=postgres`),
which is what makes them mean the same thing when more than one worker runs.

A limiter is never the thing that protects correctness: one review per
user-device is a UNIQUE constraint, one holder per slot is a partial unique
index, one claim per idempotency key is a unique row. This module only stops a
single caller from burning the catalog, the AI budget or the admin audit log.

Identity is derived from the presented credential (bearer token or admin key),
never from a body/query field, and only a hash of it is kept so the bucket table
cannot leak secrets. Anonymous callers fall back to the socket peer address.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import math
import time
from typing import Dict, Optional, Protocol, Tuple

import httpx
from fastapi import Request

from core.cache import cache
from core.config import settings
from core.db import DataAccessError, db
from core.errors import APIError
from core.probes import probe
from core.security import client_ip_from_request

try:
    from redis.exceptions import RedisError
except ImportError:  # pragma: no cover - optional when only using Upstash REST
    RedisError = Exception  # type: ignore[misc,assignment]

logger = logging.getLogger("rmdu.ratelimit")


def request_identity(request: Request, *, scope: str = "credential") -> str:
    """Stable, non-reversible per-caller key."""
    if scope != "ip":
        credential = request.headers.get("authorization") or request.headers.get("x-admin-key")
        if credential:
            digest = hashlib.sha256(credential.encode("utf-8")).hexdigest()[:32]
            return f"cred:{digest}"
    host = client_ip_from_request(request) or "unknown"
    return f"ip:{host}"


class _Window:
    __slots__ = ("reset_at", "count")

    def __init__(self, reset_at: float, count: int) -> None:
        self.reset_at = reset_at
        self.count = count


class WindowLimiter:
    """Fixed-window counters with opportunistic pruning, in process memory."""

    PRUNE_EVERY_S = 120.0

    def __init__(self) -> None:
        self._windows: Dict[str, _Window] = {}
        self._lock = asyncio.Lock()
        self._last_prune = 0.0

    async def hit(self, key: str, limit: int, window_seconds: float) -> Tuple[bool, int]:
        """Return (allowed, retry_after_seconds)."""
        now = time.monotonic()
        async with self._lock:
            current = self._windows.get(key)
            if current is None or current.reset_at <= now:
                self._windows[key] = _Window(now + window_seconds, 1)
                allowed, retry_after = True, 0
            elif current.count >= limit:
                allowed = False
                retry_after = max(1, math.ceil(current.reset_at - now))
            else:
                current.count += 1
                allowed, retry_after = True, 0

            if now - self._last_prune > self.PRUNE_EVERY_S:
                self._last_prune = now
                for stale in [k for k, w in self._windows.items() if w.reset_at <= now]:
                    self._windows.pop(stale, None)
        return allowed, retry_after

    def reset(self) -> None:
        self._windows.clear()

    async def blocked_for(self, key: str, limit: int) -> int:
        """Seconds to wait when `key` has already spent `limit`, else 0.

        Unlike `hit()` this never increments, so a gate can be re-checked as
        often as a request arrives without shortening the window.
        """
        now = time.monotonic()
        async with self._lock:
            current = self._windows.get(key)
            if current is None or current.reset_at <= now:
                return 0
            if current.count >= limit:
                return max(1, math.ceil(current.reset_at - now))
            return 0

    async def clear(self, key: str) -> None:
        """Forget one counter (a successful proof of identity resets it)."""
        async with self._lock:
            self._windows.pop(key, None)


class PostgresLimiter:
    """Fixed-window counters in `public.rate_limit_counters` (migration 12).

    Each call is one RPC, and the function does the read and the increment in a
    single statement, so two workers cannot both observe `hits = limit - 1` and
    both decide the caller is still inside the budget.
    """

    TABLE = "rate_limit_counters"

    async def _present(self) -> None:
        """Probe body: the table exists and the service role may read it."""
        await db.select(self.TABLE, columns="bucket", limit=1)

    async def available(self) -> bool:
        return await probe("rate_limit_store").available(self._present)

    @staticmethod
    def _row(result: object) -> dict:
        """PostgREST answers a `RETURNS TABLE` function with a one-row list."""
        if isinstance(result, list):
            return result[0] if result else {}
        return result if isinstance(result, dict) else {}

    async def hit(self, key: str, limit: int, window_seconds: float) -> Tuple[bool, int]:
        row = self._row(
            await db.rpc(
                "fn_rate_limit_hit",
                {
                    "p_bucket": key,
                    "p_limit": int(limit),
                    "p_window_seconds": max(1, int(round(window_seconds))),
                },
            )
        )
        return bool(row.get("allowed")), int(row.get("retry_after") or 0)

    async def blocked_for(self, key: str, limit: int) -> int:
        wait = await db.rpc(
            "fn_rate_limit_peek", {"p_bucket": key, "p_limit": int(limit)}
        )
        return int(wait or 0)

    async def clear(self, key: str) -> None:
        await db.rpc("fn_rate_limit_clear", {"p_bucket": key})


class SharedStore(Protocol):
    async def available(self) -> bool: ...
    async def hit(self, key: str, limit: int, window_seconds: float) -> Tuple[bool, int]: ...
    async def blocked_for(self, key: str, limit: int) -> int: ...
    async def clear(self, key: str) -> None: ...


class RedisLimiter:
    """Shared fixed-window limiter backed by Upstash REST or Redis TCP."""

    @staticmethod
    def _bucket_key(key: str) -> str:
        ns = settings.cache_namespace.strip() or "rmdu:v1"
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:32]
        return f"{ns}:rl:{digest}"

    async def available(self) -> bool:
        return cache.backend() is not None and not cache.degraded

    async def hit(self, key: str, limit: int, window_seconds: float) -> Tuple[bool, int]:
        backend = cache.backend()
        if backend is None:
            raise RuntimeError("Redis rate-limit store is not configured")
        window = max(1, int(round(window_seconds)))
        count, ttl = await backend.incr_window(self._bucket_key(key), window)
        if count > limit:
            return False, max(1, ttl)
        return True, 0

    async def blocked_for(self, key: str, limit: int) -> int:
        backend = cache.backend()
        if backend is None:
            raise RuntimeError("Redis rate-limit store is not configured")
        count, ttl = await backend.peek_window(self._bucket_key(key))
        if count >= limit and ttl > 0:
            return ttl
        return 0

    async def clear(self, key: str) -> None:
        backend = cache.backend()
        if backend is None:
            return
        await backend.delete(self._bucket_key(key))


class SharedLimiter:
    """Shared counters first, this process's counters when the store is absent.

    A deployment that has not applied migration 12, or that is running with
    `DB_READ_ONLY=true`, still has to answer requests, so the fallback is the
    same fixed-window limiter the single-worker default uses. Degrading is
    logged once per process rather than once per request.
    """

    def __init__(
        self, shared: Optional[SharedStore] = None, fallback: Optional[WindowLimiter] = None
    ) -> None:
        self._shared: SharedStore = shared or PostgresLimiter()
        self._fallback = fallback or WindowLimiter()
        self._warned = False
        self._used_shared = False

    @property
    def shared(self) -> bool:
        """True once a call has actually used the shared store."""
        return self._used_shared

    def _degrade(self, action: str, exc: BaseException) -> None:
        if not self._warned:
            self._warned = True
            detail = getattr(exc, "message", None) or str(exc)
            logger.warning(
                "shared rate-limit store unavailable (%s on %s); counting per process instead",
                detail,
                action,
            )

    async def hit(self, key: str, limit: int, window_seconds: float) -> Tuple[bool, int]:
        if await self._shared.available():
            try:
                allowed, retry_after = await self._shared.hit(key, limit, window_seconds)
            except (DataAccessError, httpx.HTTPError, RedisError, OSError, TimeoutError, RuntimeError) as exc:
                self._degrade("hit", exc)
            else:
                self._used_shared = True
                return allowed, retry_after
        return await self._fallback.hit(key, limit, window_seconds)

    async def blocked_for(self, key: str, limit: int) -> int:
        if await self._shared.available():
            try:
                return await self._shared.blocked_for(key, limit)
            except (DataAccessError, httpx.HTTPError, RedisError, OSError, TimeoutError, RuntimeError) as exc:
                self._degrade("blocked_for", exc)
        return await self._fallback.blocked_for(key, limit)

    async def clear(self, key: str) -> None:
        if await self._shared.available():
            try:
                await self._shared.clear(key)
            except (DataAccessError, httpx.HTTPError, RedisError, OSError, TimeoutError, RuntimeError) as exc:
                self._degrade("clear", exc)
        await self._fallback.clear(key)


def build_limiter() -> "WindowLimiter | SharedLimiter":
    """The limiter this deployment asked for, built once per process."""
    mode = settings.rate_limit_store.strip().lower()
    if mode == "redis":
        return SharedLimiter(shared=RedisLimiter())
    if mode == "auto":
        return SharedLimiter(shared=RedisLimiter() if settings.redis_configured else PostgresLimiter())
    if settings.rate_limit_shared:
        return SharedLimiter(shared=PostgresLimiter())
    return WindowLimiter()


limiter = build_limiter()


def rate_limit(
    surface: str,
    *,
    limit: int,
    window_seconds: float = 60.0,
    scope: str = "credential",
):
    """Build a FastAPI dependency that enforces one budget for one surface."""

    async def dependency(request: Request) -> None:
        if not settings.rate_limit_enabled or limit <= 0:
            return
        identity = request_identity(request, scope=scope)
        allowed, retry_after = await limiter.hit(
            f"{surface}|{identity}", limit, window_seconds
        )
        if not allowed:
            raise APIError(
                429,
                "rate_limited",
                f"Too many requests on '{surface}'. Retry in {retry_after}s.",
                {"surface": surface, "limit": limit, "window_seconds": window_seconds},
                headers={"Retry-After": str(retry_after)},
            )

    return dependency


# Budgets from Module 11 §11.3, named once so routes cannot drift apart.
CARD_LOOKUP = rate_limit("card_lookup", limit=30, window_seconds=60.0, scope="ip")
CARD_CREATE = rate_limit("card_create", limit=10, window_seconds=3600.0)
REVIEW_WRITE = rate_limit("review_write", limit=3, window_seconds=3600.0)
AI_QUERY = rate_limit("ai_query", limit=10, window_seconds=60.0)
ADMIN_MUTATION = rate_limit("admin_mutation", limit=60, window_seconds=60.0)
CLAIM = rate_limit("claim", limit=5, window_seconds=60.0)

# Signed-in writes: history, alerts, profile edits, card deletion. 60/min is far
# above anything a person does by hand and still caps a script that would
# otherwise grow one user's rows without bound.
USER_MUTATION = rate_limit("user_mutation", limit=60, window_seconds=60.0)

# Scoring engines walk the whole candidate set on every call, so anonymous
# callers get a tighter budget than the plain catalog reads they sit next to.
RECOMMEND_QUERY = rate_limit("recommend_query", limit=20, window_seconds=60.0)
COMPARE_QUERY = rate_limit("compare_query", limit=30, window_seconds=60.0)

# Chat sessions are guest-writable, and each one inserts rows that later turns
# append to. One chat per six minutes per caller is plenty.
CHAT_SESSION = rate_limit("chat_session", limit=10, window_seconds=3600.0)

# Advisor chat budget: default 20/min and 200/day per IP
ADVISOR_MINUTE = rate_limit(
    "advisor_chat_min",
    limit=settings.advisor_rate_per_minute,
    window_seconds=60.0,
    scope="ip",
)
ADVISOR_DAY = rate_limit(
    "advisor_chat_day",
    limit=settings.advisor_rate_per_day,
    window_seconds=86400.0,
    scope="ip",
)


async def ADVISOR_CHAT(request: Request) -> None:
    await ADVISOR_MINUTE(request)
    await ADVISOR_DAY(request)



def retry_after_header(seconds: int) -> dict:
    return {"Retry-After": str(max(int(seconds), 1))}


def identity_summary(request: Request) -> Optional[str]:
    """Human-safe identity label for audit rows (never the secret)."""
    credential = request.headers.get("authorization") or request.headers.get("x-admin-key")
    if credential:
        return request_identity(request)
    return client_ip_from_request(request)
