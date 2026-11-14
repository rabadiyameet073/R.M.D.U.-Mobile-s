"""Aggregate helpers and their migration-11 fallbacks (audit findings P1 and P2).

The contract being guarded: a deployment without migration 11 must still answer,
just more expensively. Every helper therefore returns an empty mapping (or
`None`) when the capability probe says the view/RPC is absent, and the caller
falls back to the pre-migration query shape. A probe that errored mid-read is
downgraded rather than allowed to raise to the client.
"""

from __future__ import annotations

import pytest

from core.db import DataAccessError, QueryResult
import services.catalog_service as catalog
from core.probes import invalidate_all


class FakeGateway:
    """Records every read and answers from a table -> rows mapping."""

    def __init__(self, rows=None, *, fail_on=None, totals=None):
        self.rows = rows or {}
        self.fail_on = fail_on or set()
        self.totals = totals or {}
        self.selects = []
        self.rpcs = []

    async def select(self, table, **kwargs):
        self.selects.append((table, kwargs))
        if table in self.fail_on:
            raise DataAccessError(404, f'relation "public.{table}" does not exist')
        total = self.totals.get(table) if kwargs.get("count") else None
        return QueryResult(list(self.rows.get(table, [])), total)

    async def rpc(self, function, payload=None):
        self.rpcs.append((function, payload))
        if function in self.fail_on:
            raise DataAccessError(404, f'function "public.{function}" does not exist')
        return self.rows.get(function, [])


@pytest.fixture(autouse=True)
def fresh_probes():
    """Keep probe answers from leaking between tests."""
    invalidate_all()
    yield
    invalidate_all()


@pytest.fixture
def gateway(monkeypatch):
    def install(**kwargs):
        fake = FakeGateway(**kwargs)
        monkeypatch.setattr(catalog, "db", fake)
        return fake

    return install


async def test_category_counts_come_from_one_grouped_read(gateway):
    fake = gateway(
        rows={
            "vw_category_device_counts": [
                {"category_id": "c1", "device_count": 4},
                {"category_id": "c2", "device_count": 0},
            ]
        }
    )

    counts = await catalog.category_device_counts(["c1", "c2"])

    assert counts == {"c1": 4, "c2": 0}
    # The probe read plus the real read: never one query per category.
    assert [table for table, _ in fake.selects] == [
        "vw_category_device_counts",
        "vw_category_device_counts",
    ]


async def test_category_counts_are_empty_without_the_view(gateway):
    fake = gateway(fail_on={"vw_category_device_counts"})

    assert await catalog.category_device_counts(["c1"]) == {}
    # Only the probe ran; the caller does the fan-out instead.
    assert len(fake.selects) == 1


async def test_category_counts_degrade_when_the_view_breaks_mid_read(gateway, monkeypatch):
    fake = gateway(rows={"vw_category_device_counts": [{"category_id": "c1", "device_count": 2}]})
    calls = {"n": 0}
    original = fake.select

    async def flaky(table, **kwargs):
        calls["n"] += 1
        if calls["n"] == 1:  # the probe succeeds, the real read then fails
            return await original(table, **kwargs)
        raise DataAccessError(503, "upstream unavailable")

    monkeypatch.setattr(fake, "select", flaky)

    assert await catalog.category_device_counts(["c1"]) == {}
    assert catalog._counts_view.last_known() is False


async def test_brand_counts_come_from_one_grouped_read(gateway):
    fake = gateway(
        rows={
            "vw_brand_device_counts": [
                {"brand_id": "b1", "device_count": 7},
                {"brand_id": "b2", "device_count": 1},
            ]
        }
    )

    counts = await catalog.brand_device_counts(["b1", "b2"])

    assert counts == {"b1": 7, "b2": 1}
    assert [table for table, _ in fake.selects] == [
        "vw_brand_device_counts",
        "vw_brand_device_counts",
    ]


async def test_brand_counts_are_empty_without_the_view(gateway):
    fake = gateway(fail_on={"vw_brand_device_counts"})

    assert await catalog.brand_device_counts(["b1"]) == {}
    assert len(fake.selects) == 1


async def test_empty_input_short_circuits_before_any_query(gateway):
    fake = gateway()

    assert await catalog.brand_device_counts([]) == {}
    assert await catalog.category_device_counts(row for row in [None, ""]) == {}
    assert fake.selects == []


async def test_complete_counts_do_not_fan_out_when_the_view_answers(gateway):
    fake = gateway(
        rows={
            "vw_category_device_counts": [
                {"category_id": "c1", "device_count": 4},
                {"category_id": "c2", "device_count": 0},
            ]
        }
    )

    counts = await catalog.category_device_counts_complete(["c1", "c2"])

    assert counts == {"c1": 4, "c2": 0}
    # "0 phones" and "the view said nothing" are different answers: only the
    # second one is allowed to cost a count query.
    assert [table for table, _ in fake.selects] == [
        "vw_category_device_counts",
        "vw_category_device_counts",
    ]


async def test_complete_counts_fan_out_for_the_ids_the_view_missed(gateway):
    fake = gateway(
        rows={"vw_category_device_counts": [{"category_id": "c1", "device_count": 4}]},
        totals={"device_categories": 3},
    )

    counts = await catalog.category_device_counts_complete(["c1", "c2"])

    assert counts == {"c1": 4, "c2": 3}
    assert [table for table, _ in fake.selects].count("device_categories") == 1


async def test_complete_counts_fan_out_without_the_view(gateway):
    fake = gateway(fail_on={"vw_category_device_counts"}, totals={"device_categories": 3})

    assert await catalog.category_device_counts_complete(["c1", "c2"]) == {"c1": 3, "c2": 3}
    assert [table for table, _ in fake.selects].count("device_categories") == 2


async def test_reviews_summary_uses_the_rpc_when_it_exists(gateway):
    payload = {"count": 3, "average_rating": 4.5, "distribution": {"5": 2, "4": 1}}
    fake = gateway(rows={"fn_reviews_summary": payload})

    summary = await catalog.reviews_summary("d1")

    assert summary.count == 3
    assert summary.average_rating == 4.5
    assert summary.distribution["5"] == 2
    assert summary.distribution["1"] == 0  # filled in, not omitted
    # Probe call (nil uuid) then the real call.
    assert [function for function, _ in fake.rpcs] == ["fn_reviews_summary", "fn_reviews_summary"]
    assert fake.rpcs[0][1] == {"p_device_id": catalog.NIL_UUID}


async def test_reviews_summary_falls_back_to_the_row_scan(gateway):
    fake = gateway(
        rows={
            "reviews": [
                {"rating": 5},
                {"rating": 4},
                {"rating": 5},
            ]
        },
        fail_on={"fn_reviews_summary"},
    )

    summary = await catalog.reviews_summary("d1")

    assert summary.count == 3
    assert summary.average_rating == round(14 / 3, 2)
    # The fallback read the review rows, as it did before migration 11.
    assert any(table == "reviews" for table, _ in fake.selects)
