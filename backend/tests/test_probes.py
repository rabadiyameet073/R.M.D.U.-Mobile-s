"""TTL capability probes (audit finding C2).

The defect being guarded: a cached "this migration is missing" answer used to be
permanent, so applying a migration to a running deployment changed nothing until
a restart, and one transient error downgraded the process forever.
"""

from __future__ import annotations

import pytest

from core.db import DataAccessError
from core.probes import CapabilityProbe, invalidate_all, probe


class Clock:
    """Controllable monotonic clock, patched into `core.probes`."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


@pytest.fixture
def clock(monkeypatch):
    ticker = Clock()
    monkeypatch.setattr("core.probes.time.monotonic", ticker)
    return ticker


async def test_available_probes_once_within_the_ttl(clock):
    calls = []

    async def capability() -> None:
        calls.append(1)

    cap = CapabilityProbe("test.once", ttl=60.0)
    assert await cap.available(capability) is True
    assert await cap.available(capability) is True
    assert len(calls) == 1

    clock.advance(61)
    assert await cap.available(capability) is True
    assert len(calls) == 2


async def test_a_missing_capability_is_re_asked_after_the_ttl(clock):
    attempts = {"count": 0}

    async def appears_after_migration() -> None:
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise DataAccessError(404, 'function "fn_x" does not exist')

    cap = CapabilityProbe("test.migration", ttl=60.0)
    assert await cap.available(appears_after_migration) is False
    assert cap.peek() is False

    clock.advance(61)
    # The migration has been applied in the meantime: the next probe sees it
    # without a restart.
    assert await cap.available(appears_after_migration) is True
    assert attempts["count"] == 2


async def test_a_transient_failure_heals(clock):
    state = {"fail": True}

    async def flaky() -> None:
        if state["fail"]:
            raise DataAccessError(503, "upstream restarting")

    cap = CapabilityProbe("test.transient", ttl=30.0)
    assert await cap.available(flaky) is False

    state["fail"] = False
    clock.advance(31)
    assert await cap.available(flaky) is True


async def test_an_unexpected_error_never_breaks_the_caller(clock):
    async def boom() -> None:
        raise RuntimeError("unexpected")

    cap = CapabilityProbe("test.boom", ttl=60.0)
    assert await cap.available(boom) is False


def test_peek_expires_but_last_known_does_not(clock):
    cap = CapabilityProbe("test.peek", ttl=10.0)
    assert cap.peek() is None
    cap.mark(True)
    assert cap.peek() is True
    clock.advance(11)
    assert cap.peek() is None
    assert cap.last_known() is True


def test_mark_missing_and_invalidate(clock):
    cap = CapabilityProbe("test.reset", ttl=10.0)
    cap.mark(True)
    cap.mark_missing()
    assert cap.last_known() is False
    cap.invalidate()
    assert cap.last_known() is None


def test_registry_returns_one_probe_per_name():
    first = probe("registry.example")
    second = probe("registry.example")
    assert first is second


def test_invalidate_all_forgets_every_answer():
    cap = probe("registry.invalidate")
    cap.mark(True)
    invalidate_all()
    assert cap.last_known() is None
