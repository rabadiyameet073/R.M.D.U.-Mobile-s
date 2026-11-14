"""Per-operator admin credentials.

The console used to authenticate the whole write surface with one shared
`ADMIN_API_KEY`: any XSS, any shared browser profile or any screenshot of the
devtools network tab granted full catalog write access, and `audit_log` could
not say *who* wrote a row because every admin action was recorded with
`user_id = NULL`.

This module issues a short-lived, HMAC-signed token per named operator:

    POST /admin/session  {"operator": "meet", "secret": "..."}
    -> {"token": "<payload>.<signature>", "expires_at": 1730000000}

Operators are configured as `ADMIN_OPERATORS="meet:<secret>,ops:<secret>"`. The
token is signed with `ADMIN_SIGNING_KEY` (falling back to `ADMIN_API_KEY`) and
is sent as `X-Admin-Token`. Because the operator name travels inside the signed
payload, every mutation can be attributed, and rotating the signing key revokes
every outstanding token at once.

The shared key still works as a break-glass credential (and for CI scripts) under
the name `shared-key`; it is one long string and is never written to a log.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import logging
import secrets
import time
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Optional

from core.config import settings

logger = logging.getLogger("rmdu.admin_auth")

#: Name recorded for the legacy shared key, so an audit row never says "admin".
SHARED_KEY_ACTOR = "shared-key"


@dataclass(frozen=True, slots=True)
class Operator:
    """A proven caller of the admin surface."""

    name: str
    expires_at: int = 0

    @property
    def is_shared_key(self) -> bool:
        return self.name == SHARED_KEY_ACTOR


#: Who is acting on the current request. Set by `require_admin`, read by the
#: audit helper. A contextvar keeps it request-scoped without threading an
#: argument through 45 route signatures.
_current: ContextVar[Optional[Operator]] = ContextVar("rmdu_admin_actor", default=None)


def set_current(operator: Optional[Operator]) -> None:
    _current.set(operator)


def current_operator() -> Optional[Operator]:
    return _current.get()


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def _sign(payload: str) -> str:
    key = settings.admin_signing_secret
    if not key:
        return ""
    return hmac.new(key.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()


def issue_token(operator: str, secret: str) -> Optional[dict]:
    """Exchange an operator name + secret for a signed token, or None."""
    name = (operator or "").strip()
    configured = settings.admin_operator_secrets.get(name)
    if not configured or not secret:
        return None
    if not secrets.compare_digest(secret, configured):
        return None
    if not settings.admin_signing_secret:
        logger.error("cannot issue admin tokens: ADMIN_SIGNING_KEY / ADMIN_API_KEY is empty")
        return None
    expires_at = int(time.time()) + max(int(settings.admin_token_ttl_minutes), 1) * 60
    payload = _b64encode(json.dumps({"op": name, "exp": expires_at}, separators=(",", ":")).encode())
    return {"token": f"{payload}.{_sign(payload)}", "operator": name, "expires_at": expires_at}


def verify_token(token: Optional[str]) -> Optional[Operator]:
    """Return the operator behind a valid, unexpired token, else None."""
    if not token:
        return None
    payload, separator, signature = token.partition(".")
    if not separator or not payload or not signature:
        return None
    expected = _sign(payload)
    if not expected or not hmac.compare_digest(signature, expected):
        return None
    try:
        data = json.loads(_b64decode(payload))
    except (ValueError, binascii.Error):
        return None
    name = str(data.get("op") or "")
    try:
        expires_at = int(data.get("exp") or 0)
    except (TypeError, ValueError):
        return None
    if expires_at <= int(time.time()):
        return None
    # A removed operator is revoked immediately, even with a live signature.
    if name not in settings.admin_operator_secrets:
        return None
    return Operator(name=name, expires_at=expires_at)


def shared_key_operator() -> Operator:
    return Operator(name=SHARED_KEY_ACTOR)
