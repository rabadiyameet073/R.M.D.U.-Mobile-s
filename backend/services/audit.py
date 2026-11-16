"""Admin audit trail helper."""

from __future__ import annotations

import logging
from typing import Optional

from core.admin_auth import current_operator
from core.db import DataAccessError, db
from core.probes import probe

logger = logging.getLogger("rmdu.audit")

#: `audit_log.actor_label` arrives with migration 11. Until it is applied, admin
#: rows still record `user_id = NULL`; the token's operator name is only written
#: once the column exists, and the answer is re-checked after one probe TTL.
_actor_column = probe("audit.actor_label")


async def supports_actor_label() -> bool:
    """True when this deployment has `audit_log.actor_label` (migration 11)."""
    return await _actor_column.available(
        lambda: db.select("audit_log", columns="actor_label", limit=1)
    )


async def log_action(
    action: str,
    *,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    old_value: Optional[dict] = None,
    new_value: Optional[dict] = None,
    ip_address: Optional[str] = None,
    actor_id: Optional[str] = None,
) -> None:
    """Best-effort immutable audit entry; never fails the caller's request."""
    values = {
        "user_id": actor_id,
        "action": action[:60],
        "target_type": target_type,
        "target_id": target_id,
        "old_value": old_value,
        "new_value": new_value,
        "ip_address": ip_address,
    }
    operator = current_operator()
    record_actor = bool(operator) and _actor_column.last_known() is not False
    if record_actor:
        values["actor_label"] = operator.name
    try:
        await db.insert("audit_log", values)
    except DataAccessError as exc:
        if not record_actor:
            logger.warning("audit log write failed for %s: %s", action, exc.message)
            return
        # The column is missing on this deployment: drop it and write the row
        # anyway. Losing who did it is bad; losing the audit row is worse.
        _actor_column.mark_missing()
        values.pop("actor_label", None)
        try:
            await db.insert("audit_log", values)
        except DataAccessError as retry_exc:
            logger.warning("audit log write failed for %s: %s", action, retry_exc.message)
    else:
        if record_actor:
            _actor_column.mark(True)
