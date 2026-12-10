"""Multi-tier distributed cache (L1 in-memory LRU + L2 Upstash REST / Redis).

Architecture:
* **L1 (Process-local LRU + TTL)**: Absorbs hot bursts in microseconds with zero
  network overhead. When L2 Redis is configured, L1 TTL is capped tightly (default
  8s) so writes made on another serverless worker converge rapidly while hot reads
  stay sub-millisecond. When no Redis backend is configured, L1 operates standalone.
* **L2 (Distributed Redis)**: Supports both:
  1. Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or
     `KV_REST_API_URL` + `KV_REST_API_TOKEN`) over persistent HTTP keep-alive
     pipelines — ideal for serverless deployments (Vercel) without TCP pool churn.
  2. Standard Redis (`REDIS_URL`, `redis://` or `rediss://`) via `redis.asyncio`.
* **O(1) Tag-Epoch Invalidation**: Every entry records the tag epoch integers read
  *before* its loader ran, and every `get_or_set` batches `[data_key, tv:tag1, ...]`
  in a single Redis round-trip (`MGET`). Calling `invalidate(*tags)` clears matching
  L1 keys synchronously and sends a single pipeline incrementing `tv:{tag}` in Redis,
  invalidating every dynamic query permutation (`page`, `sort`, filters) atomically
  without `KEYS` or `SCAN`.
* **Circuit-Safe Fallback**: Transient Redis errors put L2 into a brief cooldown and
  never fail storefront requests.
* **Last good copy**: An entry outlives its TTL by `CACHE_STALE_IF_ERROR_SECONDS`. The
  extra time is only used when the database itself fails, so a short outage shows the
  last known catalog instead of an error. Invalidated entries are never served this way.
* **TTL jitter**: Shared entries expire up to 10% early, at random, so keys written
  together do not all miss together.
"""

from __future__ import annotations

import asyncio
import contextvars
import hashlib
import json
import logging
import random
import sys
import time
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Dict, Iterable, List, Optional, Protocol, Sequence, Tuple, TypeVar

import httpx

from core.config import settings
from core.db import DataAccessError

logger = logging.getLogger("rmdu.cache")

T = TypeVar("T")

_TAG_EPOCH_TTL_SECONDS = 7 * 24 * 3600
_INFLIGHT_MAX_LOCKS = 2048
_CIRCUIT_COOLDOWN_SECONDS = 10.0
# While the database is failing, one caller per this many seconds re-tries it;
# everyone else gets the last good copy straight away.
_STALE_RETRY_SECONDS = 5.0

_RATE_LIMIT_LUA = """
local current = redis.call('INCR', KEYS[1])
local ttl = redis.call('TTL', KEYS[1])
if current == 1 or ttl < 0 then
    redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
    ttl = tonumber(ARGV[1])
end
return {current, ttl}
"""


def backend_errors() -> Tuple[type, ...]:
    """Everything a Redis outage may raise.

    The `redis` package is imported on first use only (it costs about 0.3 s of
    cold start and Upstash REST never needs it), so its error type is looked up
    here instead of at the top of the module.
    """
    loaded = sys.modules.get("redis.exceptions")
    extra = (loaded.RedisError,) if loaded is not None else ()
    return (httpx.HTTPError, OSError, TimeoutError, RuntimeError, *extra)


_cache_trace_var: contextvars.ContextVar[Optional[List[str]]] = contextvars.ContextVar(
    "rmdu_cache_outcomes", default=None
)


def begin_request_cache_trace() -> contextvars.Token:
    """Start per-request cache outcome tracking for `X-Cache` diagnostics."""
    return _cache_trace_var.set([])


def end_request_cache_trace(token: contextvars.Token) -> None:
    """Reset the per-request cache outcome ContextVar cleanly."""
    _cache_trace_var.reset(token)


def record_cache_outcome(outcome: str) -> None:
    bucket = _cache_trace_var.get()
    if bucket is not None:
        bucket.append(outcome)


def summarize_request_cache_trace() -> Optional[str]:
    """Summarize cache lookups observed during the current request."""
    bucket = _cache_trace_var.get()
    if not bucket:
        return None
    unique = set(bucket)
    if "STALE" in unique:
        return "STALE"
    if unique == {"HIT-L1"}:
        return "HIT-L1"
    if unique == {"HIT-REDIS"}:
        return "HIT-REDIS"
    if unique == {"MISS"}:
        return "MISS"
    if unique <= {"HIT-L1", "HIT-REDIS"}:
        return "HIT-REDIS"
    if "MISS" in unique and (unique & {"HIT-L1", "HIT-REDIS"}):
        return "PARTIAL"
    return bucket[-1]


class RedisBackend(Protocol):
    """Minimal async Redis contract implemented by Upstash REST & standard Redis."""

    driver_name: str

    async def mget(self, keys: Sequence[str]) -> List[Optional[str]]: ...

    async def setex(self, key: str, ttl: int, value: str) -> None: ...

    async def bump_tags(self, tag_keys: Sequence[str], ttl: int) -> None: ...

    async def incr_window(self, key: str, window_seconds: int) -> Tuple[int, int]: ...

    async def peek_window(self, key: str) -> Tuple[int, int]: ...

    async def get_int(self, key: str) -> int: ...

    async def delete(self, key: str) -> None: ...

    async def ping(self) -> bool: ...

    async def close(self) -> None: ...


class UpstashRestBackend:
    """Serverless-native Redis over Upstash REST HTTP `/pipeline` calls."""

    driver_name = "upstash-rest"

    def __init__(self, url: str, token: str, *, client: Optional[httpx.AsyncClient] = None) -> None:
        self.url = url.rstrip("/")
        self.token = token
        self._client = client

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=self.url,
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=httpx.Timeout(1.5, connect=0.8),
            )
        return self._client

    async def _pipeline(self, commands: Sequence[Sequence[Any]]) -> List[Any]:
        if not commands:
            return []
        response = await self._get_client().post("/pipeline", json=[list(cmd) for cmd in commands])
        response.raise_for_status()
        body = response.json()
        if not isinstance(body, list):
            raise RuntimeError(f"Unexpected Upstash pipeline response: {type(body).__name__}")
        results: List[Any] = []
        for item in body:
            if isinstance(item, dict):
                if item.get("error"):
                    raise RuntimeError(f"Upstash Redis error: {item['error']}")
                results.append(item.get("result"))
            else:
                results.append(item)
        return results

    async def mget(self, keys: Sequence[str]) -> List[Optional[str]]:
        if not keys:
            return []
        results = await self._pipeline([["MGET", *keys]])
        values = results[0] if results else []
        if not isinstance(values, list):
            return [None] * len(keys)
        return [None if item is None else str(item) for item in values]

    async def setex(self, key: str, ttl: int, value: str) -> None:
        await self._pipeline([["SETEX", key, max(1, int(ttl)), value]])

    async def bump_tags(self, tag_keys: Sequence[str], ttl: int) -> None:
        commands: List[List[Any]] = []
        ttl_s = max(60, int(ttl))
        for tag_key in tag_keys:
            commands.append(["INCR", tag_key])
            commands.append(["EXPIRE", tag_key, ttl_s])
        if commands:
            await self._pipeline(commands)

    async def incr_window(self, key: str, window_seconds: int) -> Tuple[int, int]:
        window = max(1, int(window_seconds))
        results = await self._pipeline([["EVAL", _RATE_LIMIT_LUA, 1, key, window]])
        pair = results[0] if results else [1, window]
        if isinstance(pair, list) and len(pair) >= 2:
            count = int(pair[0] or 1)
            ttl = int(pair[1] if pair[1] is not None else window)
            return count, max(1, ttl)
        return 1, window

    async def peek_window(self, key: str) -> Tuple[int, int]:
        results = await self._pipeline([["GET", key], ["TTL", key]])
        raw = results[0] if len(results) > 0 else None
        ttl_raw = results[1] if len(results) > 1 else None
        try:
            count = int(raw) if raw is not None else 0
        except (TypeError, ValueError):
            count = 0
        try:
            ttl = int(ttl_raw) if ttl_raw is not None else -1
        except (TypeError, ValueError):
            ttl = -1
        return count, ttl

    async def get_int(self, key: str) -> int:
        results = await self._pipeline([["GET", key]])
        raw = results[0] if results else None
        try:
            return int(raw) if raw is not None else 0
        except (TypeError, ValueError):
            return 0

    async def delete(self, key: str) -> None:
        await self._pipeline([["DEL", key]])

    async def ping(self) -> bool:
        results = await self._pipeline([["PING"]])
        return bool(results and str(results[0]).upper() == "PONG")

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
            self._client = None


class StandardRedisBackend:
    """Async Redis client over `REDIS_URL` (`redis://` or `rediss://`)."""

    driver_name = "redis"

    def __init__(self, url: str, *, client: Optional[Any] = None) -> None:
        self.url = url
        self._client = client

    def _get_client(self) -> Any:
        if self._client is None:
            try:
                import redis.asyncio as aioredis
            except ImportError as exc:  # pragma: no cover - listed in requirements.txt
                raise RuntimeError("`redis` package is not installed; install redis>=5.2.0.") from exc
            self._client = aioredis.from_url(
                self.url,
                encoding="utf-8",
                decode_responses=True,
                socket_timeout=1.5,
                socket_connect_timeout=0.8,
                health_check_interval=30,
            )
        return self._client

    async def mget(self, keys: Sequence[str]) -> List[Optional[str]]:
        if not keys:
            return []
        values = await self._get_client().mget(list(keys))
        return [None if item is None else str(item) for item in values]

    async def setex(self, key: str, ttl: int, value: str) -> None:
        await self._get_client().setex(key, max(1, int(ttl)), value)

    async def bump_tags(self, tag_keys: Sequence[str], ttl: int) -> None:
        if not tag_keys:
            return
        ttl_s = max(60, int(ttl))
        async with self._get_client().pipeline(transaction=False) as pipe:
            for tag_key in tag_keys:
                pipe.incr(tag_key)
                pipe.expire(tag_key, ttl_s)
            await pipe.execute()

    async def incr_window(self, key: str, window_seconds: int) -> Tuple[int, int]:
        window = max(1, int(window_seconds))
        pair = await self._get_client().eval(_RATE_LIMIT_LUA, 1, key, window)
        if isinstance(pair, (list, tuple)) and len(pair) >= 2:
            count = int(pair[0] or 1)
            ttl = int(pair[1] if pair[1] is not None else window)
            return count, max(1, ttl)
        return 1, window

    async def peek_window(self, key: str) -> Tuple[int, int]:
        async with self._get_client().pipeline(transaction=False) as pipe:
            pipe.get(key)
            pipe.ttl(key)
            raw, ttl_raw = await pipe.execute()
        try:
            count = int(raw) if raw is not None else 0
        except (TypeError, ValueError):
            count = 0
        try:
            ttl = int(ttl_raw) if ttl_raw is not None else -1
        except (TypeError, ValueError):
            ttl = -1
        return count, ttl

    async def get_int(self, key: str) -> int:
        raw = await self._get_client().get(key)
        try:
            return int(raw) if raw is not None else 0
        except (TypeError, ValueError):
            return 0

    async def delete(self, key: str) -> None:
        await self._get_client().delete(key)

    async def ping(self) -> bool:
        return bool(await self._get_client().ping())

    async def close(self) -> None:
        if self._client is not None:
            close_fn = getattr(self._client, "aclose", None) or getattr(self._client, "close", None)
            if close_fn is not None:
                res = close_fn()
                if asyncio.iscoroutine(res):
                    await res
            self._client = None


@dataclass
class _L1Entry:
    value: Any
    expires_at: float
    stale_until: float
    tags: Tuple[str, ...]
    tag_epochs: Dict[str, int]


class _L1Store:
    """Bounded in-process LRU+TTL store with O(1) tag invalidation."""

    def __init__(self, max_entries: int = 512) -> None:
        self.max_entries = max(16, int(max_entries))
        self._entries: "OrderedDict[str, _L1Entry]" = OrderedDict()
        self._tag_index: Dict[str, set[str]] = {}
        self._epochs: Dict[str, int] = {}

    def epoch(self, tag: str) -> int:
        return self._epochs.get(tag, 0)

    def epoch_snapshot(self, tags: Sequence[str]) -> Dict[str, int]:
        return {tag: self._epochs.get(tag, 0) for tag in tags}

    def _live_entry(self, key: str, current: float) -> Optional[_L1Entry]:
        """The entry while it is usable at all (fresh or last good), else None."""
        entry = self._entries.get(key)
        if entry is None:
            return None
        if current >= entry.stale_until or any(
            self._epochs.get(tag, 0) != expected for tag, expected in entry.tag_epochs.items()
        ):
            self._remove_key(key)
            return None
        return entry

    def get(self, key: str, *, now: Optional[float] = None) -> Tuple[bool, Any]:
        current = time.monotonic() if now is None else now
        entry = self._live_entry(key, current)
        if entry is None or current >= entry.expires_at:
            return False, None
        self._entries.move_to_end(key)
        return True, entry.value

    def get_last_good(self, key: str, *, now: Optional[float] = None) -> Optional[Tuple[Any, float]]:
        """`(value, seconds it may still be served)` for an expired entry."""
        current = time.monotonic() if now is None else now
        entry = self._live_entry(key, current)
        return (entry.value, entry.stale_until - current) if entry is not None else None

    def set(
        self,
        key: str,
        value: Any,
        ttl: float,
        *,
        tags: Sequence[str] = (),
        tag_epochs: Optional[Dict[str, int]] = None,
        stale_for: float = 0.0,
        now: Optional[float] = None,
    ) -> None:
        if ttl <= 0:
            return
        current = time.monotonic() if now is None else now
        norm_tags = tuple(dict.fromkeys(str(t) for t in tags if t))
        snapshot = dict(tag_epochs) if tag_epochs is not None else self.epoch_snapshot(norm_tags)
        # Never commit an entry that is already behind the local epoch.
        for tag in norm_tags:
            if snapshot.get(tag, 0) != self._epochs.get(tag, 0):
                return

        if key in self._entries:
            self._remove_key(key)
        while len(self._entries) >= self.max_entries:
            self._remove_key(next(iter(self._entries)))

        self._entries[key] = _L1Entry(
            value=value,
            expires_at=current + ttl,
            stale_until=current + ttl + max(0.0, stale_for),
            tags=norm_tags,
            tag_epochs=snapshot,
        )
        for tag in norm_tags:
            self._tag_index.setdefault(tag, set()).add(key)

    def invalidate_tags(self, tags: Sequence[str]) -> int:
        removed = 0
        for tag in tags:
            if not tag:
                continue
            self._epochs[tag] = self._epochs.get(tag, 0) + 1
            keys = self._tag_index.pop(tag, set())
            for key in list(keys):
                if key in self._entries:
                    self._remove_key(key)
                    removed += 1
        return removed

    def clear(self) -> None:
        self._entries.clear()
        self._tag_index.clear()
        self._epochs.clear()

    def _remove_key(self, key: str) -> None:
        entry = self._entries.pop(key, None)
        if entry:
            for tag in entry.tags:
                bucket = self._tag_index.get(tag)
                if bucket is not None:
                    bucket.discard(key)
                    if not bucket:
                        self._tag_index.pop(tag, None)

    def __len__(self) -> int:
        return len(self._entries)


class CacheManager:
    """Two-tier L1/L2 cache manager with stampede lock and O(1) tag epochs."""

    def __init__(self, backend: Optional[RedisBackend] = None) -> None:
        self._custom_backend = backend is not None
        self._backend: Optional[RedisBackend] = backend
        self._l1 = _L1Store(max_entries=settings.cache_l1_max_entries)
        self._inflight: "OrderedDict[str, asyncio.Lock]" = OrderedDict()
        self._degraded_until: float = 0.0
        self._metrics: Dict[str, int] = {
            "hits_l1": 0,
            "hits_redis": 0,
            "stale_served": 0,
            "misses": 0,
            "invalidations": 0,
            "errors": 0,
        }

    @property
    def enabled(self) -> bool:
        return bool(settings.cache_enabled)

    def backend(self) -> Optional[RedisBackend]:
        """Resolve configured Redis backend dynamically from settings when unset."""
        if self._custom_backend:
            return self._backend
        upstash_url = settings.upstash_redis_rest_url.strip()
        upstash_token = settings.upstash_redis_rest_token.strip()
        if upstash_url and upstash_token:
            if not isinstance(self._backend, UpstashRestBackend) or self._backend.url != upstash_url.rstrip("/"):
                self._backend = UpstashRestBackend(upstash_url, upstash_token)
            return self._backend
        redis_url = settings.redis_url.strip()
        if redis_url:
            if not isinstance(self._backend, StandardRedisBackend) or self._backend.url != redis_url:
                self._backend = StandardRedisBackend(redis_url)
            return self._backend
        self._backend = None
        return None

    @property
    def has_redis(self) -> bool:
        return self.backend() is not None

    @property
    def mode(self) -> str:
        if not self.enabled:
            return "disabled"
        b = self.backend()
        if b is not None:
            return b.driver_name
        return "memory"

    @property
    def degraded(self) -> bool:
        return time.monotonic() < self._degraded_until

    def _l2_usable(self) -> Optional[RedisBackend]:
        if not self.enabled:
            return None
        b = self.backend()
        if b is None or time.monotonic() < self._degraded_until:
            return None
        return b

    def _note_l2_failure(self, op: str, exc: Exception) -> None:
        self._metrics["errors"] += 1
        was_healthy = time.monotonic() >= self._degraded_until
        self._degraded_until = time.monotonic() + _CIRCUIT_COOLDOWN_SECONDS
        if was_healthy:
            logger.warning(
                "Redis L2 failed during %s (%s); falling back to L1/DB for %.0fs.",
                op,
                exc,
                _CIRCUIT_COOLDOWN_SECONDS,
            )

    def _ns(self) -> str:
        return settings.cache_namespace.strip() or "rmdu:v1"

    def data_key(self, key: str) -> str:
        return f"{self._ns()}:d:{key}"

    def tag_key(self, tag: str) -> str:
        return f"{self._ns()}:tv:{tag}"

    @staticmethod
    def build_key(prefix: str, params: Optional[Dict[str, Any]] = None) -> str:
        if not params:
            return prefix
        cleaned = {
            str(k): params[k]
            for k in sorted(params.keys())
            if params[k] is not None and params[k] != ""
        }
        if not cleaned:
            return prefix
        digest = hashlib.sha256(
            json.dumps(cleaned, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
        ).hexdigest()[:16]
        return f"{prefix}:{digest}"

    def _lock_for(self, key: str) -> asyncio.Lock:
        lock = self._inflight.get(key)
        if lock is not None:
            self._inflight.move_to_end(key)
            return lock
        while len(self._inflight) >= _INFLIGHT_MAX_LOCKS:
            oldest, candidate = next(iter(self._inflight.items()))
            if not candidate.locked():
                self._inflight.pop(oldest, None)
            else:
                self._inflight.move_to_end(oldest)
                break
        lock = asyncio.Lock()
        self._inflight[key] = lock
        return lock

    def _l1_ttl(self, ttl: int, has_l2: bool) -> float:
        if has_l2:
            return float(max(0, min(int(ttl), int(settings.cache_l1_ttl_seconds))))
        return float(max(0, min(int(ttl), int(settings.cache_memory_fallback_ttl_seconds))))

    @staticmethod
    def _stale_window() -> float:
        return float(max(0, int(settings.cache_stale_if_error_seconds)))

    @staticmethod
    def _parse_epochs(raw_tags: Sequence[Optional[str]], tags: Tuple[str, ...]) -> Dict[str, int]:
        epochs: Dict[str, int] = {}
        for tag, raw in zip(tags, raw_tags):
            try:
                epochs[tag] = int(raw) if raw is not None else 0
            except (TypeError, ValueError):
                epochs[tag] = 0
        return epochs

    async def _read_l2(
        self, backend: RedisBackend, key: str, tags: Tuple[str, ...]
    ) -> Tuple[Optional[Tuple[Any, float]], Dict[str, int]]:
        """`((value, seconds of freshness left) or None, current tag epochs)`.

        Freshness left is zero or negative for an entry that is past its TTL and
        only kept as the last good copy.
        """
        keys = [self.data_key(key), *(self.tag_key(t) for t in tags)]
        values = await backend.mget(keys)
        raw_entry = values[0] if values else None
        current_epochs = self._parse_epochs(values[1:] if values else (), tags)
        if not raw_entry:
            return None, current_epochs
        try:
            envelope = json.loads(raw_entry)
        except (ValueError, TypeError):
            return None, current_epochs
        if not isinstance(envelope, dict) or "p" not in envelope:
            return None, current_epochs
        stored_epochs = envelope.get("tv") or {}
        for tag in tags:
            if int(stored_epochs.get(tag, 0)) != current_epochs.get(tag, 0):
                return None, current_epochs
        # Entries written before the last-good window existed carry no expiry of
        # their own: Redis dropped them at their TTL, so present means fresh.
        fresh_left = float(envelope["x"]) - time.time() if "x" in envelope else 1.0
        return (envelope["p"], fresh_left), current_epochs

    async def get_or_set(
        self,
        key: str,
        loader: Callable[[], Awaitable[T]],
        *,
        ttl: int = 120,
        tags: Iterable[str] = (),
        skip: bool = False,
    ) -> T:
        """Return cached value for `key`, or load once under single-flight lock."""
        if not self.enabled or skip or ttl <= 0:
            record_cache_outcome("BYPASS")
            return await loader()

        norm_tags = tuple(dict.fromkeys(str(t) for t in tags if t))
        l2_present = self.has_redis

        # 1) Fast L1 path (zero locks, microseconds)
        hit, value = self._l1.get(key)
        if hit:
            self._metrics["hits_l1"] += 1
            record_cache_outcome("HIT-L1")
            return value

        # 2) Single-flight collapse so concurrent cold requests hit DB once per worker
        lock = self._lock_for(key)
        async with lock:
            hit, value = self._l1.get(key)
            if hit:
                self._metrics["hits_l1"] += 1
                record_cache_outcome("HIT-L1")
                return value

            pre_l1_epochs = self._l1.epoch_snapshot(norm_tags)
            pre_l2_epochs: Dict[str, int] = {}
            stale_window = self._stale_window()
            last_good = self._l1.get_last_good(key)
            backend = self._l2_usable()

            if backend is not None:
                try:
                    found, pre_l2_epochs = await self._read_l2(backend, key, norm_tags)
                    if found is not None and found[1] > 0:
                        l2_val = found[0]
                        self._metrics["hits_redis"] += 1
                        record_cache_outcome("HIT-REDIS")
                        self._l1.set(
                            key,
                            l2_val,
                            self._l1_ttl(ttl, True),
                            tags=norm_tags,
                            tag_epochs=pre_l1_epochs,
                            stale_for=stale_window,
                        )
                        return l2_val
                    if found is not None:
                        last_good = (found[0], stale_window + found[1])
                    else:
                        # Redis is reachable and has no such entry: another worker
                        # may have invalidated it, so this worker's old copy is
                        # not trustworthy either.
                        last_good = None
                except backend_errors() as exc:
                    self._note_l2_failure("mget", exc)
                    backend = None

            # 3) Cold miss -> run DB/service loader
            self._metrics["misses"] += 1
            record_cache_outcome("MISS")
            try:
                fresh = await loader()
            except DataAccessError as exc:
                # Only an outage earns the last good copy. A rejected query (4xx)
                # is a real answer and must surface.
                if exc.status_code < 500 or last_good is None or last_good[1] <= 0:
                    raise
                value, seconds_left = last_good
                logger.warning("Database unavailable for %s (%s); serving the last good copy.", key, exc)
                self._metrics["stale_served"] += 1
                record_cache_outcome("STALE")
                pause = min(_STALE_RETRY_SECONDS, seconds_left)
                self._l1.set(
                    key,
                    value,
                    pause,
                    tags=norm_tags,
                    tag_epochs=pre_l1_epochs,
                    stale_for=seconds_left - pause,
                )
                return value

            # Write L1 & L2 with the pre-load tag epoch snapshot to prevent storing
            # stale pre-mutation values under a post-mutation epoch.
            self._l1.set(
                key,
                fresh,
                self._l1_ttl(ttl, l2_present),
                tags=norm_tags,
                tag_epochs=pre_l1_epochs,
                stale_for=stale_window,
            )
            if backend is not None:
                try:
                    lifetime = max(1.0, ttl * random.uniform(0.9, 1.0))
                    envelope = json.dumps(
                        {"v": 2, "x": time.time() + lifetime, "tv": pre_l2_epochs, "p": fresh},
                        separators=(",", ":"),
                        default=str,
                    )
                    await backend.setex(self.data_key(key), int(lifetime + stale_window), envelope)
                except backend_errors() as exc:
                    self._note_l2_failure("setex", exc)
            return fresh

    async def invalidate(self, *tags: str) -> None:
        """Invalidate L1 immediately and bump L2 tag epochs across workers."""
        norm_tags = tuple(dict.fromkeys(str(t) for t in tags if t))
        if not norm_tags:
            return
        self._metrics["invalidations"] += 1
        self._l1.invalidate_tags(norm_tags)
        backend = self._l2_usable()
        if backend is None:
            return
        tag_keys = [self.tag_key(tag) for tag in norm_tags]
        try:
            await backend.bump_tags(tag_keys, _TAG_EPOCH_TTL_SECONDS)
        except backend_errors() as exc:
            self._note_l2_failure("invalidate", exc)

    def clear_local(self) -> None:
        """Clear local L1 state and circuit-breaker window (used by tests & resets)."""
        self._l1.clear()
        self._degraded_until = 0.0

    def reset_for_tests(self) -> None:
        """Full in-process cache reset for pytest test isolation."""
        self.clear_local()
        self._inflight.clear()
        for metric in self._metrics:
            self._metrics[metric] = 0

    def set_backend_for_tests(self, backend: Optional[RedisBackend]) -> None:
        """Swap custom backend in tests; pass `None` to restore env-driven discovery."""
        if backend is None:
            self._custom_backend = False
            self._backend = None
        else:
            self._custom_backend = True
            self._backend = backend
        self.clear_local()

    async def close(self) -> None:
        if self._backend is not None:
            try:
                await self._backend.close()
            except Exception as exc:  # pragma: no cover - shutdown cleanup
                logger.debug("Ignoring cache backend close error: %s", exc)

    def stats(self) -> Dict[str, Any]:
        return {
            "enabled": self.enabled,
            "mode": self.mode,
            "degraded": self.degraded,
            "l1_entries": len(self._l1),
            **self._metrics,
        }


cache = CacheManager()


async def invalidate_tags(*tags: str) -> None:
    """Convenience helper to invalidate one or more cache tags cleanly."""
    await cache.invalidate(*tags)
