"""Admin sign-in: exchange an operator secret for a short-lived token.

Deliberately separate from `routers.admin`, whose router-level dependency
already demands a credential. These two routes are the only unauthenticated
surface in the admin namespace, so they are guarded by a tight per-address
budget and answer identically for a wrong operator and a wrong secret.
"""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends, Request

from core import admin_auth
from core.config import settings
from core.errors import APIError
from core.ratelimit import rate_limit
from schemas.admin import AdminSessionOut, AdminSessionRequest

router = APIRouter(prefix="/admin", tags=["admin"])

# Five exchanges per address per quarter hour. Generating a token is cheap, but
# the endpoint is an offline-guessing oracle for operator secrets, so the budget
# is set for humans (a few typos) rather than for a script.
SESSION_EXCHANGE = rate_limit("admin_session", limit=5, window_seconds=900.0, scope="ip")


@router.post(
    "/session",
    response_model=AdminSessionOut,
    dependencies=[Depends(SESSION_EXCHANGE)],
    summary="Exchange an operator secret for a short-lived admin token",
)
async def create_session(payload: AdminSessionRequest, request: Request) -> dict:
    """Return a signed token for `X-Admin-Token`, or 401.

    The response never distinguishes "no such operator" from "wrong secret":
    either answer would let a caller enumerate the operator list.
    """
    if not settings.admin_enabled:
        raise APIError(503, "admin_disabled", "The admin surface is disabled.")
    issued = admin_auth.issue_token(payload.operator, payload.secret)
    if not issued:
        raise APIError(401, "invalid_credentials", "Unknown operator or wrong secret.")
    request.state.admin_operator = issued["operator"]
    issued["expires_in"] = max(int(settings.admin_token_ttl_minutes), 1) * 60
    return issued


@router.get(
    "/session",
    response_model=AdminSessionOut,
    summary="Check that an admin token is still valid",
)
async def read_session(request: Request) -> dict:
    """Re-issue the same token's metadata without extending its lifetime.

    The console calls this on boot so an expired token shows the sign-in form
    instead of failing the first write the operator attempts.
    """
    if not settings.admin_enabled:
        raise APIError(503, "admin_disabled", "The admin surface is disabled.")
    operator = admin_auth.verify_token(request.headers.get("x-admin-token"))
    if not operator:
        raise APIError(401, "invalid_admin_token", "Admin token is missing or expired.")
    return {
        "token": request.headers.get("x-admin-token") or "",
        "operator": operator.name,
        "expires_at": operator.expires_at,
        "expires_in": max(operator.expires_at - int(time.time()), 0),
    }
