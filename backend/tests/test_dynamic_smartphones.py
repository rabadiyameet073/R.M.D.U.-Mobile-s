"""The V1 flow, end to end through the API: admin writes → public reads.

Every test runs against its own empty, temporary SQLite database (the gateway's
offline store), and creates the rows it asserts on through the admin API. The
suite therefore no longer depends on whatever a developer's local database
happens to contain, and it runs the same way in CI.
"""

from __future__ import annotations

import pytest
from starlette.testclient import TestClient

from core import admin_auth
from core.config import settings
from core.db import db
from core.sqlite_db import sqlite_storage
from main import app

API = settings.api_prefix


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    """Route every query to a fresh SQLite file for the duration of one test."""
    monkeypatch.setattr(sqlite_storage, "db_path", tmp_path / "rmdu_test.db")
    monkeypatch.setattr(sqlite_storage, "_initialized", False)
    # Treat the data plane as offline for the whole test, so nothing is sent to
    # the network (the suite's SUPABASE_URL is a placeholder anyway).
    monkeypatch.setattr(db, "_offline_until", float("inf"))
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def admin_headers(monkeypatch):
    monkeypatch.setattr(settings, "admin_operators", "admin:supersecret")
    monkeypatch.setattr(settings, "admin_signing_key", "signing-key-for-tests")
    token_obj = admin_auth.issue_token("admin", "supersecret")
    assert token_obj is not None, "Failed to issue admin token for test"
    return {"X-Admin-Token": token_obj["token"]}


def _category(client, headers, name, slug, order):
    res = client.post(
        f"{API}/admin/categories",
        json={"name": name, "slug": slug, "icon": "gamepad", "color_hex": "#8B5CF6", "display_order": order},
        headers=headers,
    )
    assert res.status_code == 201, res.text
    return res.json()


def _phone(client, headers, name, price, *, categories=(), score=80.0):
    payload = {
        "name": name,
        "brand_name": "TestBrand",
        "price": price,
        "currency": "INR",
        "is_active": True,
        "specs": {"processor_name": "Test SoC", "battery_mah": 5000, "five_g": True},
        "scores": {
            "performance_score": score,
            "camera_score": score,
            "battery_score": score,
            "display_score": score,
            "value_score": score,
            "build_score": score,
            "software_score": score,
        },
        "categories": [{"category_slug": slug, "rank": rank} for slug, rank in categories],
    }
    res = client.post(f"{API}/admin/devices", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def test_admin_created_phones_are_listed_publicly(client, admin_headers):
    """Phones saved in the console are what `GET /devices` returns, nothing else."""
    assert client.get(f"{API}/devices").json()["meta"]["total"] == 0

    for index in range(3):
        _phone(client, admin_headers, f"V1 Phone {index}", 15000 + index * 1000)

    response = client.get(f"{API}/devices?page_size=20")
    assert response.status_code == 200
    data = response.json()
    assert data["meta"]["total"] == 3
    first = data["items"][0]
    for field in ("name", "price", "overall_score", "key_specs", "brand"):
        assert field in first
    assert first["brand"]["name"] == "TestBrand"


def test_category_tab_and_page_use_admin_assignment_and_rank(client, admin_headers):
    """A phone assigned in the console appears under that category, in admin order."""
    _category(client, admin_headers, "Gaming Guru", "gaming-guru", 1)
    low = _phone(client, admin_headers, "Ranked Second", 20000, categories=[("gaming-guru", 1)], score=95)
    top = _phone(client, admin_headers, "Ranked First", 25000, categories=[("gaming-guru", 1)], score=60)
    _phone(client, admin_headers, "Not In Category", 22000)

    # The catalogue filter used by the category tabs.
    filtered = client.get(f"{API}/devices?category=gaming-guru&page_size=20").json()
    assert {item["name"] for item in filtered["items"]} == {"Ranked First", "Ranked Second"}

    # The ranked page: the later placement at rank 1 pushed the other to rank 2,
    # regardless of score.
    page = client.get(f"{API}/site/categories/gaming-guru").json()
    order = [row["device"]["id"] for row in page["devices"]]
    assert order == [top["id"], low["id"]]

    categories = client.get(f"{API}/categories").json()
    assert [row["slug"] for row in categories] == ["gaming-guru"]


def test_admin_dynamic_phone_lifecycle(client, admin_headers):
    """Add phone -> visible publicly -> deactivate -> hidden -> permanent delete."""
    device_payload = {
        "name": "RMDU Apex Test Edition 5G",
        "brand_name": "OnePlus",
        "price": 28999.0,
        "currency": "INR",
        "model_number": "RMDU-APEX-01",
        "is_active": True,
        "is_featured": False,
        "extra": {"retail_notes": "Special test edition unit"},
        "specs": {
            "processor_name": "Snapdragon 8s Gen 3",
            "battery_mah": 5500,
            "charging_watt": 100,
            "display_size_inch": 6.78,
            "display_type": "AMOLED 120Hz",
            "camera_primary_mp": 50.0,
            "five_g": True,
            "nfc": True,
        },
        "scores": {
            "performance_score": 88.0,
            "camera_score": 84.0,
            "battery_score": 90.0,
            "display_score": 87.0,
            "value_score": 89.0,
            "build_score": 85.0,
            "software_score": 86.0,
            "scored_by": "admin",
        },
        "categories": [],
        "pros_cons": [
            {"type": "pro", "description": "Blazing fast charging", "importance": 5, "display_order": 0},
            {"type": "con", "description": "No 3.5mm jack", "importance": 2, "display_order": 1},
        ],
        "features": [],
        "ussd_codes": [],
    }

    create_res = client.post(f"{API}/admin/devices", json=device_payload, headers=admin_headers)
    assert create_res.status_code == 201, f"Failed create: {create_res.text}"
    created = create_res.json()
    device_id = created["id"]
    assert created["name"] == "RMDU Apex Test Edition 5G"

    pub_res = client.get(f"{API}/devices/{created['slug']}")
    assert pub_res.status_code == 200
    assert pub_res.json()["extra"]["retail_notes"] == "Special test edition unit"

    deact_res = client.delete(f"{API}/admin/devices/{device_id}", headers=admin_headers)
    assert deact_res.status_code == 200
    assert deact_res.json()["is_active"] is False
    assert client.get(f"{API}/devices/{created['slug']}").status_code == 404

    perm_res = client.delete(f"{API}/admin/devices/{device_id}?permanent=true", headers=admin_headers)
    assert perm_res.status_code == 200
    assert perm_res.json()["name"] == "RMDU Apex Test Edition 5G"

    admin_after = client.get(f"{API}/admin/devices/{device_id}", headers=admin_headers)
    assert admin_after.status_code == 404


def test_rules_compare_session_and_retail_card_roundtrip(client, admin_headers):
    # 1. Upsert a scoring rule (verifies SQLite unique constraint on priority + rule_name default).
    rule = client.put(
        f"{API}/admin/rules",
        headers=admin_headers,
        json={
            "priority": "all-rounder",
            "weight_perf": 0.25,
            "weight_camera": 0.20,
            "weight_battery": 0.20,
            "weight_display": 0.15,
            "weight_value": 0.10,
            "weight_build": 0.05,
            "weight_software": 0.05,
        },
    )
    assert rule.status_code == 200, rule.text

    # 2. Create two active devices and run POST /compare -> GET /compare/{session_id}.
    d1 = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={"name": "Compare Alpha", "brand_name": "Alpha", "price": 25000, "is_active": True},
    ).json()
    d2 = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={"name": "Compare Beta", "brand_name": "Beta", "price": 30000, "is_active": True},
    ).json()

    cmp_res = client.post(
        f"{API}/compare",
        json={"devices": [d1["id"], d2["id"]], "priority": "all-rounder", "save_session": True},
    )
    assert cmp_res.status_code == 200, cmp_res.text
    session_id = cmp_res.json()["session_id"]
    assert session_id

    reopened = client.get(f"{API}/compare/{session_id}")
    assert reopened.status_code == 200, reopened.text
    assert [item["id"] for item in reopened.json()["devices"]] == [d1["id"], d2["id"]]

    # 3. Retail card lookup increments view_count and returns the hydrated device.
    import asyncio

    asyncio.run(
        db.insert(
            "shopkeeper_cards",
            {
                "device_id": d1["id"],
                "short_code": "CARD99",
                "reason_summary": "Best under 25k",
                "view_count": 2,
            },
        )
    )
    card_res = client.get(f"{API}/retail/cards/CARD99")
    assert card_res.status_code == 200, card_res.text
    card = card_res.json()
    assert card["view_count"] == 3
    assert card["device"]["id"] == d1["id"]
