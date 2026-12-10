"""Async data-access gateway to Supabase PostgREST.

The backend uses the service-role credential server-side only. Every request
is parameterized (PostgREST query params), no SQL string concatenation ever
happens here, and all calls present a non-browser User-Agent because new
Supabase secret keys are refused when the client looks like a browser.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import logging
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

from core.config import settings
from core.sqlite_db import sqlite_storage

logger = logging.getLogger("rmdu.db")


class DataAccessError(Exception):
    """Raised when PostgREST/Auth responds with an error status."""

    def __init__(self, status_code: int, message: str, payload: Optional[dict] = None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.payload = payload or {}


#: SQLSTATE codes that mean the database refuses writes rather than the request
#: being wrong: `25006` read-only transaction, `42501` revoked grant / RLS denial.
WRITE_REJECTED_CODES = {"25006", "42501"}

_WRITE_REJECTED_MARKERS = (
    "read-only transaction",
    "read only transaction",
    "permission denied for table",
    "insufficient privilege",
)


def is_write_rejected(exc: DataAccessError) -> bool:
    """True when the data plane refused a write because it is locked.

    A read-only or permission-locked database answers every INSERT/UPDATE/
    DELETE with one of these. The caller did nothing wrong and the write never
    landed, so the API must say "nothing was saved" instead of reporting a bad
    request the client could never fix.
    """
    code = str((exc.payload or {}).get("code") or "")
    if code in WRITE_REJECTED_CODES:
        return True
    message = (exc.message or "").lower()
    return any(marker in message for marker in _WRITE_REJECTED_MARKERS)


class QueryResult:
    def __init__(self, rows: List[dict], total: Optional[int] = None):
        self.rows = rows
        self.total = total


class SupabaseGateway:
    """Thin, typed wrapper over PostgREST + GoTrue."""

    #: How long a validated access token is trusted before GoTrue is asked
    #: again. Clamped to the token's own `exp`; a revoked token can outlive this
    #: window, which is the same trade every JWT cache makes.
    AUTH_CACHE_MAX_SECONDS = 300.0

    def __init__(self, fallback: bool = False) -> None:
        self.fallback = fallback
        self._client: Optional[httpx.AsyncClient] = None
        self._auth_client: Optional[httpx.AsyncClient] = None
        self._token_cache: Dict[str, Tuple[dict, float]] = {}
        self._offline_until: float = 0.0
        self._offline_cooldown: float = 60.0

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None:
            if not settings.supabase_secret_key:
                raise DataAccessError(
                    500,
                    "SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY is not configured",
                )
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(settings.request_timeout, connect=3.0),
                # One pooled client for the process: a fresh client per request
                # paid a TLS handshake for every authenticated call.
                limits=httpx.Limits(max_connections=100, max_keepalive_connections=20),
                headers={
                    "apikey": settings.supabase_secret_key,
                    "Authorization": f"Bearer {settings.supabase_secret_key}",
                    "User-Agent": settings.server_user_agent,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
            )
        return self._client

    @property
    def auth_client(self) -> httpx.AsyncClient:
        """Pooled client for GoTrue token validation (same pool, own identity)."""
        if self._auth_client is None:
            self._auth_client = httpx.AsyncClient(
                timeout=settings.request_timeout,
                limits=httpx.Limits(max_connections=50, max_keepalive_connections=10),
                headers={"User-Agent": settings.server_user_agent},
            )
        return self._auth_client

    async def close(self) -> None:
        for client in (self._client, self._auth_client):
            if client is not None:
                await client.aclose()
        self._client = None
        self._auth_client = None
        self._token_cache.clear()

    # ── internals ───────────────────────────────────────────────
    @staticmethod
    def _parse_error(response: httpx.Response) -> DataAccessError:
        try:
            payload = response.json()
        except ValueError:
            payload = {"message": response.text}
        if isinstance(payload, list) and payload:
            payload = payload[0]
        message = (payload or {}).get("message") or response.reason_phrase
        return DataAccessError(response.status_code, str(message), payload if isinstance(payload, dict) else {})

    @staticmethod
    def _parse_count(response: httpx.Response) -> Optional[int]:
        content_range = response.headers.get("content-range", "")
        if "/" in content_range:
            total = content_range.rsplit("/", 1)[-1]
            return int(total) if total.isdigit() else None
        return None

    async def _request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[dict] = None,
        json: Any = None,
        prefer: Optional[str] = None,
        count: bool = False,
    ) -> httpx.Response:
        if settings.db_read_only and method != "GET":
            # Deliberate lock. Refusing here means no statement is prepared and
            # no transaction opens, so nothing can land even if a route forgets
            # a guard. The payload carries the read-only SQLSTATE so the error
            # handler reports it as `database_locked`, not as a bad request.
            raise DataAccessError(
                403,
                f"database is read-only (DB_READ_ONLY=true): {method} {path} refused",
                {"code": "25006"},
            )
        headers: Dict[str, str] = {}
        if prefer:
            headers["Prefer"] = prefer
        if count:
            headers["Prefer"] = f"{headers.get('Prefer', '') + ',' if headers.get('Prefer') else ''}count=exact"

        response = await self._send(
            method,
            f"{settings.rest_url}{path}",
            params=params,
            json=json,
            headers=headers,
        )
        if response.status_code >= 400:
            raise self._parse_error(response)
        return response

    async def _send(
        self,
        method: str,
        url: str,
        *,
        params: Optional[dict] = None,
        json: Any = None,
        headers: Optional[dict] = None,
        client: Optional[httpx.AsyncClient] = None,
    ) -> httpx.Response:
        """One request, retried on transient failures.

        A GoTrue or PostgREST blip used to surface as a generic 500. Reads and
        connect failures are retried; a *write* is only retried when the
        connection was never established, because a 5xx after the statement
        landed is ambiguous and duplicating it would be worse than reporting it.
        The final failure is a `DataAccessError(502)`, which the error contract
        answers as `upstream_unavailable` with a `Retry-After`.
        """
        sender = client or self.client
        attempts = max(int(settings.upstream_retries), 0) + 1
        read_only = method.upper() == "GET"
        last_error: Optional[BaseException] = None
        for attempt in range(attempts):
            try:
                response = await sender.request(
                    method, url, params=params, json=json, headers=headers
                )
            except httpx.HTTPError as exc:
                last_error = exc
                # A write whose connection was never opened cannot have landed.
                retryable = read_only or isinstance(
                    exc, (httpx.ConnectError, httpx.ConnectTimeout)
                )
            else:
                if response.status_code < 500 or attempt == attempts - 1 or not read_only:
                    return response
                last_error = DataAccessError(
                    response.status_code, response.reason_phrase or "upstream failure"
                )
                retryable = True
            if not retryable or attempt == attempts - 1:
                break
            await asyncio.sleep(0.1 * (2**attempt))
        if isinstance(last_error, DataAccessError):
            raise last_error
        raise DataAccessError(
            502, f"upstream data service unreachable ({type(last_error).__name__})"
        ) from last_error

    def _is_offline(self) -> bool:
        return self.fallback and time.monotonic() < self._offline_until

    def _mark_offline(self) -> None:
        if self.fallback:
            self._offline_until = time.monotonic() + self._offline_cooldown

    # ── queries ─────────────────────────────────────────────────
    async def select(
        self,
        table: str,
        *,
        columns: str = "*",
        filters: Optional[Dict[str, str]] = None,
        order: Optional[str] = None,
        limit: Optional[int] = None,
        offset: Optional[int] = None,
        count: bool = False,
    ) -> QueryResult:
        if self._is_offline():
            res = await sqlite_storage.select(
                table,
                columns=columns,
                filters=filters,
                order=order,
                limit=limit,
                offset=offset,
                count=count,
            )
            return QueryResult(res.rows, res.total)

        params: Dict[str, Any] = {"select": columns}
        params.update(filters or {})
        if order:
            params["order"] = order
        if limit is not None:
            params["limit"] = limit
        if offset:
            params["offset"] = offset

        try:
            response = await self._request("GET", f"/{table}", params=params, count=count)
            return QueryResult(response.json(), self._parse_count(response) if count else None)
        except DataAccessError as exc:
            if self.fallback and (exc.status_code in (502, 503) or "unreachable" in exc.message.lower()):
                self._mark_offline()
                res = await sqlite_storage.select(
                    table,
                    columns=columns,
                    filters=filters,
                    order=order,
                    limit=limit,
                    offset=offset,
                    count=count,
                )
                return QueryResult(res.rows, res.total)
            raise

    async def select_one(self, table: str, **kwargs: Any) -> Optional[dict]:
        kwargs["limit"] = 1
        result = await self.select(table, **kwargs)
        return result.rows[0] if result.rows else None

    async def insert(
        self,
        table: str,
        rows: Any,
        *,
        columns: str = "*",
        upsert: bool = False,
        on_conflict: Optional[str] = None,
    ) -> List[dict]:
        if self._is_offline():
            return await sqlite_storage.insert(
                table, rows, columns=columns, upsert=upsert, on_conflict=on_conflict
            )

        params = {"select": columns}
        if on_conflict:
            params["on_conflict"] = on_conflict
        prefer = "return=representation,resolution=merge-duplicates" if upsert else "return=representation"
        try:
            response = await self._request("POST", f"/{table}", params=params, json=rows, prefer=prefer)
            return response.json()
        except DataAccessError as exc:
            if self.fallback and (exc.status_code in (502, 503) or "unreachable" in exc.message.lower()):
                self._mark_offline()
                return await sqlite_storage.insert(
                    table, rows, columns=columns, upsert=upsert, on_conflict=on_conflict
                )
            raise

    async def update(
        self,
        table: str,
        filters: Dict[str, str],
        values: dict,
        *,
        columns: str = "*",
    ) -> List[dict]:
        if self._is_offline():
            return await sqlite_storage.update(table, filters, values, columns=columns)

        params = {"select": columns, **filters}
        try:
            response = await self._request(
                "PATCH", f"/{table}", params=params, json=values, prefer="return=representation"
            )
            return response.json()
        except DataAccessError as exc:
            if self.fallback and (exc.status_code in (502, 503) or "unreachable" in exc.message.lower()):
                self._mark_offline()
                return await sqlite_storage.update(table, filters, values, columns=columns)
            raise

    async def delete(self, table: str, filters: Dict[str, str]) -> List[dict]:
        if self._is_offline():
            return await sqlite_storage.delete(table, filters)

        params = {"select": "id", **filters}
        try:
            response = await self._request(
                "DELETE", f"/{table}", params=params, prefer="return=representation"
            )
            return response.json()
        except DataAccessError as exc:
            if self.fallback and (exc.status_code in (502, 503) or "unreachable" in exc.message.lower()):
                self._mark_offline()
                return await sqlite_storage.delete(table, filters)
            raise

    async def rpc(self, function: str, payload: Optional[dict] = None) -> Any:
        if self._is_offline():
            return await sqlite_storage.rpc(function, payload or {})

        try:
            response = await self._request("POST", f"/rpc/{function}", json=payload or {})
            return response.json() if response.content else None
        except DataAccessError as exc:
            if self.fallback and (exc.status_code in (502, 503) or "unreachable" in exc.message.lower()):
                self._mark_offline()
                return await sqlite_storage.rpc(function, payload or {})
            raise

    # ── storage ─────────────────────────────────────────────────
    async def storage(self, method: str, path: str, *, json: Any = None) -> Any:
        """One Supabase Storage API call with the service role (`/storage/v1{path}`).

        Used to mint signed upload URLs; file bytes never pass through the API.
        Honours DB_READ_ONLY like every other write. There is no SQLite
        fallback: without Storage there is nowhere to put a file.
        """
        if settings.db_read_only and method.upper() != "GET":
            raise DataAccessError(
                403, f"database is read-only (DB_READ_ONLY=true): storage {method} refused", {"code": "25006"}
            )
        response = await self._send(method, f"{settings.storage_url}{path}", json=json)
        if response.status_code >= 400:
            raise self._parse_error(response)
        return response.json() if response.content else None

    # ── auth ────────────────────────────────────────────────────
    def _cached_user(self, key: str) -> Optional[dict]:
        entry = self._token_cache.get(key)
        if entry is None:
            return None
        payload, expires_at = entry
        if expires_at <= time.monotonic():
            self._token_cache.pop(key, None)
            return None
        return payload

    @staticmethod
    def _token_lifetime(token: str) -> float:
        """Clamp the cache window to the token's own expiry, when it has one."""
        clamp = SupabaseGateway.AUTH_CACHE_MAX_SECONDS
        try:
            claims = token.split(".")[1]
            claims += "=" * (-len(claims) % 4)
            payload = json.loads(base64.urlsafe_b64decode(claims))
            remaining = float(payload.get("exp", 0)) - time.time()
            if remaining > 0:
                return min(clamp, max(remaining, 30.0))
        except (IndexError, ValueError, TypeError):
            pass
        return clamp

    async def get_auth_user(self, access_token: str) -> dict:
        """Validate a user access token against GoTrue (works with any JWT alg).

        The answer is cached for a few minutes keyed by a hash of the token, so
        a signed-in visitor is not paying a GoTrue round trip — and a TLS
        handshake — on every single request of a session.

        A token is only ever accepted when GoTrue confirms it. When GoTrue
        cannot be asked (offline, misconfigured) the answer is an error, never
        a stand-in identity: an earlier version returned a made-up admin user
        here, so any string became a valid sign-in during an outage.
        """
        if self._is_offline():
            raise DataAccessError(503, "Sign-in is temporarily unavailable")

        if not settings.supabase_publishable_key:
            raise DataAccessError(500, "SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY is not configured")
        key = hashlib.sha256(access_token.encode("utf-8")).hexdigest()[:40]
        cached = self._cached_user(key)
        if cached is not None:
            return cached

        response = await self._send(
            "GET",
            f"{settings.auth_url}/user",
            headers={
                "apikey": settings.supabase_publishable_key,
                "Authorization": f"Bearer {access_token}",
                "User-Agent": settings.server_user_agent,
            },
            client=self.auth_client,
        )
        if response.status_code >= 500:
            raise DataAccessError(503, "Sign-in is temporarily unavailable")
        if response.status_code != 200:
            raise DataAccessError(401, "Invalid or expired access token")
        payload = response.json()
        self._token_cache[key] = (payload, time.monotonic() + self._token_lifetime(access_token))
        if len(self._token_cache) > 2000:
            now = time.monotonic()
            self._token_cache = {
                item: value for item, value in self._token_cache.items() if value[1] > now
            }
        return payload


# The SQLite fallback is development-only (LOCAL_FALLBACK, off in production).
db = SupabaseGateway(fallback=settings.local_fallback_enabled)
