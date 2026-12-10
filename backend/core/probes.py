"""Time-boxed capability probes for an optionally-migrated database.

The API ships ahead of some migrations on purpose (`degrade, never fail`): a
deployment that has not applied migration 09 still serves the storefront, only
without the admin-authored copy. That requires the process to know *which*
schema shape it is talking to.

The previous design cached that answer for the lifetime of the process in one
direction only, which produced two failures:

* applying a migration to a running deployment changed nothing until a restart
  no error message mentioned, and
* a single transient PostgREST error during the probe permanently downgraded the
  process — the copy and the settings table simply vanished for every request
  until the next restart, with no signal.

A probe here keeps a "no" for `CAPABILITY_PROBE_TTL_SECONDS`, then asks again. A
cached `False` is never permanent, so a transient failure heals on its own and a
freshly applied migration is picked up within one TTL. A "yes" is kept longer
(`CAPABILITY_PROBE_OK_TTL_SECONDS`): it changes only when someone rolls a
migration back, and re-asking costs a round trip on a real page read.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Awaitable, Callable, Dict, Optional

from core.config import settings
from core.db import DataAccessError

logger = logging.getLogger("rmdu.probes")

#: Signature of the callable that proves a capability (raises when absent).
ProbeCallable = Callable[[], Awaitable[object]]


class CapabilityProbe:
    """One yes/no deployment question, cached for a bounded time."""

    def __init__(self, name: str, ttl: Optional[float] = None) -> None:
        self.name = name
        self._ttl = ttl
        self._state: Optional[bool] = None
        self._checked_at = 0.0
        self._lock = asyncio.Lock()

    @property
    def ttl(self) -> float:
        if self._ttl is not None:
            return self._ttl
        chosen = settings.capability_probe_ok_ttl if self._state else settings.capability_probe_ttl
        return max(float(chosen), 0.0)

    def peek(self) -> Optional[bool]:
        """The last answer without asking the database, if it is still fresh."""
        if self._state is None:
            return None
        if time.monotonic() - self._checked_at > self.ttl:
            return None
        return self._state

    def last_known(self) -> Optional[bool]:
        """The last answer regardless of age (for synchronous projections)."""
        return self._state

    def mark(self, available: bool) -> None:
        self._state = available
        self._checked_at = time.monotonic()

    def invalidate(self) -> None:
        self._state = None
        self._checked_at = 0.0

    def mark_missing(self) -> None:
        """Record "absent" without spending a round trip (a read just proved it)."""
        self.mark(False)

    async def available(self, probe: ProbeCallable) -> bool:
        """Ask `probe` once per TTL whether this deployment has the capability."""
        cached = self.peek()
        if cached is not None:
            return cached
        async with self._lock:
            cached = self.peek()
            if cached is not None:
                return cached
            try:
                await probe()
            except DataAccessError as exc:
                # Absent column/table/function, or a transient upstream failure:
                # both answer "not now", and both are re-asked after one TTL.
                logger.info("capability %s unavailable (%s); will re-probe", self.name, exc.message)
                self.mark(False)
            except Exception as exc:  # noqa: BLE001 - a probe must never break a read
                logger.warning("capability %s probe failed: %s", self.name, exc)
                self.mark(False)
            else:
                self.mark(True)
            return bool(self._state)


#: Registry so tests (and an operator-triggered reload) can forget every answer.
_REGISTRY: Dict[str, CapabilityProbe] = {}


def probe(name: str, ttl: Optional[float] = None) -> CapabilityProbe:
    """Return the process-wide probe named `name`, creating it on first use."""
    existing = _REGISTRY.get(name)
    if existing is None:
        existing = CapabilityProbe(name, ttl)
        _REGISTRY[name] = existing
    return existing


def invalidate_all() -> None:
    for entry in _REGISTRY.values():
        entry.invalidate()
