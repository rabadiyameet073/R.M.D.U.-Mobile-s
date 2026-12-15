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
    reopened_body = reopened.json()
    assert [item["id"] for item in reopened_body["devices"]] == [d1["id"], d2["id"]]
    price_row = next(row for row in reopened_body["rows"] if row["key"] == "price")
    assert price_row["has_diff"] is True
    assert price_row["winner_device_ids"] == [d1["id"]]
    price_cells = {c["device_id"]: c for c in price_row["values"]}
    assert price_cells[d1["id"]]["status"] == "leading"
    assert price_cells[d2["id"]]["status"] == "trailing"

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


def test_brands_and_devices_filter_by_category_and_brand(client, admin_headers):
    """Category brand list returns only brands inside that category with logos & counts."""
    _category(client, admin_headers, "Gaming Guru", "gaming-guru", 1)
    _category(client, admin_headers, "Camera Champ", "camera-champ", 2)

    apple = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "Apple", "logo_url": "https://cdn.example/apple.png"},
    ).json()
    realme = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "Realme", "logo_url": "https://cdn.example/realme.png"},
    ).json()
    other = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "Nokia", "logo_url": "https://cdn.example/nokia.png"},
    ).json()

    d_apple = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "iPhone Pro Gaming",
            "brand_id": apple["id"],
            "price": 85000,
            "is_active": True,
            "categories": [{"category_slug": "gaming-guru", "rank": 1}],
        },
    ).json()
    d_realme = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Realme GT Neo",
            "brand_id": realme["id"],
            "price": 28000,
            "is_active": True,
            "categories": [{"category_slug": "gaming-guru", "rank": 2}],
        },
    ).json()
    client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Nokia Camera Only",
            "brand_id": other["id"],
            "price": 24000,
            "is_active": True,
            "categories": [{"category_slug": "camera-champ", "rank": 1}],
        },
    )

    scoped = client.get(f"{API}/brands?category=gaming-guru")
    assert scoped.status_code == 200, scoped.text
    rows = scoped.json()
    assert [(r["name"], r["logo_url"], r["device_count"]) for r in rows] == [
        ("Apple", "https://cdn.example/apple.png", 1),
        ("Realme", "https://cdn.example/realme.png", 1),
    ]

    filtered = client.get(
        f"{API}/devices?category=gaming-guru&brand={realme['id']}&min_price=20001&max_price=30000"
    )
    assert filtered.status_code == 200, filtered.text
    items = filtered.json()["items"]
    assert [item["id"] for item in items] == [d_realme["id"]]

    assert client.get(f"{API}/brands?category=no-such-category").status_code == 404
    assert d_apple["id"] != d_realme["id"]


def test_device_facets_and_multi_ecommerce_filters(client, admin_headers):
    """Search filter facets reflect real DB rows and multi-criteria queries filter cleanly."""
    _category(client, admin_headers, "Gaming Guru", "gaming-guru", 1)
    _category(client, admin_headers, "Camera Champ", "camera-champ", 2)

    apple = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "Apple", "logo_url": "https://cdn.example/apple.png"},
    ).json()
    oneplus = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "OnePlus", "logo_url": "https://cdn.example/oneplus.png"},
    ).json()
    vivo = client.post(
        f"{API}/admin/brands",
        headers=admin_headers,
        json={"name": "Vivo", "logo_url": "https://cdn.example/vivo.png"},
    ).json()

    d1 = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "iPhone Pro Flagship",
            "brand_id": apple["id"],
            "price": 119900,
            "is_active": True,
            "is_featured": True,
            "specs": {
                "processor_name": "Apple A18 Pro",
                "processor_brand": "Apple",
                "ram_gb": 8,
                "storage_gb": 256,
                "battery_mah": 4685,
                "charging_watt": 30,
                "refresh_rate_hz": 120,
                "camera_primary_mp": 48,
                "five_g": True,
                "nfc": True,
                "os": "iOS 18",
            },
            "scores": {
                "performance_score": 95,
                "camera_score": 92,
                "battery_score": 84,
                "display_score": 94,
                "value_score": 78,
                "build_score": 96,
                "software_score": 95,
            },
            "categories": [{"category_slug": "camera-champ", "rank": 1}],
        },
    ).json()
    d2 = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "OnePlus Turbo Gaming",
            "brand_id": oneplus["id"],
            "price": 44999,
            "is_active": True,
            "is_featured": False,
            "specs": {
                "processor_name": "Snapdragon 8 Elite",
                "processor_brand": "Qualcomm",
                "ram_gb": 16,
                "storage_gb": 512,
                "battery_mah": 6000,
                "charging_watt": 100,
                "refresh_rate_hz": 144,
                "camera_primary_mp": 50,
                "five_g": True,
                "nfc": True,
                "os": "Android 15",
            },
            "scores": {
                "performance_score": 94,
                "camera_score": 80,
                "battery_score": 95,
                "display_score": 90,
                "value_score": 92,
                "build_score": 86,
                "software_score": 88,
            },
            "categories": [{"category_slug": "gaming-guru", "rank": 1}],
        },
    ).json()
    d3 = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Vivo Value 5G",
            "brand_id": vivo["id"],
            "price": 19999,
            "is_active": True,
            "specs": {
                "processor_name": "Dimensity 7200",
                "processor_brand": "MediaTek",
                "ram_gb": 8,
                "storage_gb": 128,
                "battery_mah": 5000,
                "charging_watt": 45,
                "refresh_rate_hz": 120,
                "camera_primary_mp": 50,
                "five_g": True,
                "nfc": False,
                "os": "Android 14",
            },
            "scores": {
                "performance_score": 74,
                "camera_score": 72,
                "battery_score": 78,
                "display_score": 76,
                "value_score": 82,
                "build_score": 70,
                "software_score": 72,
            },
            "categories": [],
        },
    ).json()

    facets_res = client.get(f"{API}/devices/facets")
    assert facets_res.status_code == 200, facets_res.text
    facets = facets_res.json()
    assert facets["total"] == 3
    assert facets["price_range"] == {"min": 19999.0, "max": 119900.0}
    assert facets["features"] == {"five_g": 3, "nfc": 2, "featured": 1}
    assert {item["value"] for item in facets["os_families"]} == {"Android", "iOS"}
    assert {item["value"] for item in facets["processor_brands"]} == {"Apple", "Qualcomm", "MediaTek"}
    assert any(item["value"] == 16 and item["count"] == 1 for item in facets["ram"])
    assert any(item["value"] == 100 and item["count"] == 1 for item in facets["charging"])

    multi_brand = client.get(f"{API}/devices?brand={apple['id']},{oneplus['id']}&nfc=true")
    assert multi_brand.status_code == 200, multi_brand.text
    assert {item["id"] for item in multi_brand.json()["items"]} == {d1["id"], d2["id"]}

    multi_cat = client.get(f"{API}/devices?category=gaming-guru,camera-champ")
    assert multi_cat.status_code == 200, multi_cat.text
    assert {item["id"] for item in multi_cat.json()["items"]} == {d1["id"], d2["id"]}

    spec_filtered = client.get(
        f"{API}/devices?min_ram_gb=12&min_storage_gb=512&min_charging_watt=80&min_score=85&os_family=Android&processor_brand=Qualcomm"
    )
    assert spec_filtered.status_code == 200, spec_filtered.text
    assert [item["id"] for item in spec_filtered.json()["items"]] == [d2["id"]]

    # Lowercase multi-value processor_brand works cleanly without cache poisoning.
    proc_ci = client.get(f"{API}/devices?processor_brand=qualcomm,apple")
    assert proc_ci.status_code == 200, proc_ci.text
    assert {item["id"] for item in proc_ci.json()["items"]} == {d1["id"], d2["id"]}

    # Dedicated customer-friendly processor family facets & multi-select filter (e.g. Snapdragon).
    assert any(opt["value"] == "Snapdragon" and opt["count"] == 1 for opt in facets["processor_families"])
    assert any(opt["value"] == "Dimensity" and opt["count"] == 1 for opt in facets["processor_families"])
    snap_only = client.get(f"{API}/devices?processor=Snapdragon")
    assert snap_only.status_code == 200, snap_only.text
    assert [item["id"] for item in snap_only.json()["items"]] == [d2["id"]]

    multi_proc = client.get(f"{API}/devices?processor=Dimensity,Apple")
    assert multi_proc.status_code == 200, multi_proc.text
    assert {item["id"] for item in multi_proc.json()["items"]} == {d1["id"], d3["id"]}

    empty_proc = client.get(f"{API}/devices?processor=,")
    assert empty_proc.status_code == 200, empty_proc.text
    assert empty_proc.json()["items"] == []

    # Full-catalog search (`?q=`) matches processor name, multi-word spec combos, and combined filters.
    q_snap = client.get(f"{API}/devices?q=Snapdragon")
    assert q_snap.status_code == 200, q_snap.text
    assert [item["id"] for item in q_snap.json()["items"]] == [d2["id"]]

    q_combo = client.get(f"{API}/devices?q=OnePlus 16GB Snapdragon 100W")
    assert q_combo.status_code == 200, q_combo.text
    assert [item["id"] for item in q_combo.json()["items"]] == [d2["id"]]

    q_intersect = client.get(f"{API}/devices?q=5G&category=gaming-guru,camera-champ&processor=Snapdragon")
    assert q_intersect.status_code == 200, q_intersect.text
    assert [item["id"] for item in q_intersect.json()["items"]] == [d2["id"]]

    sugg_proc = client.get(f"{API}/devices/suggest?q=Dimensity")
    assert sugg_proc.status_code == 200, sugg_proc.text
    assert [(item["slug"], item["brand_name"]) for item in sugg_proc.json()] == [
        ("vivo-value-5g", "Vivo")
    ]

    # Unscored phones still survive sort=featured and sort=score_desc queries.
    d_unscored = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={"name": "Unscored Entry Phone", "brand_id": vivo["id"], "price": 12999, "is_active": True},
    ).json()
    feat_list = client.get(f"{API}/devices?sort=featured&page_size=20")
    assert feat_list.status_code == 200, feat_list.text
    assert d_unscored["id"] in {item["id"] for item in feat_list.json()["items"]}


def test_compare_tied_winners_booleans_and_mixed_currency(client, admin_headers):
    """Comparison rows mark ties properly, rank booleans, and guard mixed-currency prices."""
    client.put(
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
    a = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Tie Phone A",
            "brand_name": "Alpha",
            "price": 10999,
            "currency": "INR",
            "is_active": True,
            "specs": {"five_g": True, "battery_mah": 5000},
            "scores": {
                "performance_score": 50,
                "camera_score": 56,
                "battery_score": 60,
                "display_score": 55,
                "value_score": 70,
                "build_score": 50,
                "software_score": 50,
            },
        },
    ).json()
    b = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Legacy Phone B",
            "brand_name": "Beta",
            "price": 499,
            "currency": "USD",
            "is_active": True,
            "specs": {"five_g": False, "battery_mah": 3000},
            "scores": {
                "performance_score": 38,
                "camera_score": 47,
                "battery_score": 45,
                "display_score": 45,
                "value_score": 40,
                "build_score": 50,
                "software_score": 50,
            },
        },
    ).json()
    c = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Tie Phone C",
            "brand_name": "Gamma",
            "price": 12999,
            "currency": "INR",
            "is_active": True,
            "specs": {"five_g": True, "battery_mah": 6000},
            "scores": {
                "performance_score": 62,
                "camera_score": 56,
                "battery_score": 67,
                "display_score": 60,
                "value_score": 70,
                "build_score": 50,
                "software_score": 50,
            },
        },
    ).json()

    res = client.post(
        f"{API}/compare",
        json={"devices": [a["id"], b["id"], c["id"]], "priority": "all-rounder", "save_session": False},
    )
    assert res.status_code == 200, res.text
    rows = {row["key"]: row for row in res.json()["rows"]}

    # Mixed currencies must NOT crown $499 as numerically cheaper than ₹10,999.
    price_row = rows["price"]
    assert price_row["has_diff"] is True
    assert price_row["winner_device_ids"] == []
    assert all(cell["status"] == "neutral" for cell in price_row["values"])
    assert any(cell["device_id"] == b["id"] and cell["display"] == "$499" for cell in price_row["values"])

    # Camera tied at 56 between A and C -> both tied (#1), B trailing at 47.
    cam_cells = {cell["device_id"]: cell for cell in rows["camera_score"]["values"]}
    assert set(rows["camera_score"]["winner_device_ids"]) == {a["id"], c["id"]}
    assert cam_cells[a["id"]]["status"] == "tied"
    assert cam_cells[c["id"]]["status"] == "tied"
    assert cam_cells[b["id"]]["status"] == "trailing"

    # Battery led uniquely by C (6000 mAh vs 5000 vs 3000) -> delta "+1,000 mAh", gap "-3,000 mAh".
    bat_cells = {cell["device_id"]: cell for cell in rows["battery_mah"]["values"]}
    assert bat_cells[c["id"]]["status"] == "leading"
    assert bat_cells[c["id"]]["delta_display"] == "+1,000 mAh"
    assert bat_cells[a["id"]]["status"] == "neutral"
    assert bat_cells[b["id"]]["status"] == "trailing"
    assert bat_cells[b["id"]]["delta_display"] == "-3,000 mAh"

    # Public query-parameter GET /compare returns deterministic matrix using slugs without storing UUID session.
    query_res = client.get(
        f"{API}/compare?devices={a['slug']},{b['slug']},{c['slug']}&priority=all-rounder"
    )
    assert query_res.status_code == 200, query_res.text
    query_body = query_res.json()
    assert query_body["session_id"] is None
    assert [item["slug"] for item in query_body["devices"]] == [a["slug"], b["slug"], c["slug"]]

    # Invalid query-parameter count returns 422 cleanly.
    assert client.get(f"{API}/compare?devices={a['slug']}").status_code == 422

    # 5G boolean ties A & C cleanly above B ("No").
    fg_cells = {cell["device_id"]: cell for cell in rows["five_g"]["values"]}
    assert fg_cells[a["id"]]["status"] == "tied"
    assert fg_cells[c["id"]]["status"] == "tied"
    assert fg_cells[b["id"]]["status"] == "trailing"

    # Equal build_score across all 3 rows marks has_diff=False cleanly.
    assert rows["build_score"]["has_diff"] is False
    assert all(cell["status"] == "equal" for cell in rows["build_score"]["values"])


def test_category_auto_rank_tiebreak_filtering_and_inr_price_bounds(client, admin_headers):
    """Category auto-ranking breaks ties by overall_score, keeps category scores when filtered, and normalizes USD->INR."""
    _category(client, admin_headers, "Gaming Guru", "gaming-guru", 1)

    alpha = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Alpha Tie Perf Low Overall",
            "brand_name": "AlphaBrand",
            "price": 75000,
            "currency": "INR",
            "is_active": True,
            "scores": {
                "performance_score": 98.0,
                "camera_score": 60.0,
                "battery_score": 60.0,
                "display_score": 60.0,
                "value_score": 60.0,
                "build_score": 60.0,
                "software_score": 60.0,
            },
            "categories": [{"category_slug": "gaming-guru", "rank": 2}],
        },
    ).json()
    beta = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "Zulu Tie Perf High Overall",
            "brand_name": "BetaBrand",
            "price": 85000,
            "currency": "INR",
            "is_active": True,
            "scores": {
                "performance_score": 98.0,
                "camera_score": 95.0,
                "battery_score": 95.0,
                "display_score": 95.0,
                "value_score": 95.0,
                "build_score": 95.0,
                "software_score": 95.0,
            },
            "categories": [{"category_slug": "gaming-guru", "rank": 1}],
        },
    ).json()
    usd_flagship = client.post(
        f"{API}/admin/devices",
        headers=admin_headers,
        json={
            "name": "USD Gaming Beast",
            "brand_name": "GammaBrand",
            "price": 699,
            "currency": "USD",
            "is_active": True,
            "scores": {
                "performance_score": 95.0,
                "camera_score": 78.0,
                "battery_score": 86.0,
                "display_score": 88.0,
                "value_score": 88.0,
                "build_score": 84.0,
                "software_score": 84.0,
            },
            "categories": [{"category_slug": "gaming-guru", "rank": 3}],
        },
    ).json()

    # Auto ranking breaks 98.0 tie by overall_score DESC (Beta > Alpha > USD Beast) with sequential ranks 1, 2, 3.
    auto_page = client.get(f"{API}/site/categories/gaming-guru?ranking=auto").json()
    assert [row["device"]["id"] for row in auto_page["devices"]] == [beta["id"], alpha["id"], usd_flagship["id"]]
    assert [row["rank"] for row in auto_page["devices"]] == [1, 2, 3]

    # Home payload uses matching auto lead phone (#1 Beta).
    home_cats = client.get(f"{API}/site/home").json()["categories"]
    assert home_cats[0]["devices"][0]["device"]["id"] == beta["id"]

    # $699 USD (~₹59k) must NOT leak into max_price=10000 on either /devices or /site/categories.
    under_10k_devices = client.get(f"{API}/devices?max_price=10000&sort=score_desc").json()["items"]
    assert under_10k_devices == []
    under_10k_cat = client.get(f"{API}/site/categories/gaming-guru?ranking=auto&max_price=10000").json()["devices"]
    assert under_10k_cat == []

    # Filtering category above ₹50,000 keeps $699 USD (~₹59k) and preserves auto performance ranking.
    above_50k_cat = client.get(
        f"{API}/site/categories/gaming-guru?ranking=auto&min_price=50000"
    ).json()["devices"]
    assert [row["device"]["id"] for row in above_50k_cat] == [beta["id"], alpha["id"], usd_flagship["id"]]

    # Filtering category by Brand preserves auto ranking and returns rank 1 within slice.
    brand_filtered = client.get(
        f"{API}/site/categories/gaming-guru?ranking=auto&brand=AlphaBrand"
    ).json()["devices"]
    assert len(brand_filtered) == 1
    assert brand_filtered[0]["device"]["id"] == alpha["id"]
    assert brand_filtered[0]["rank"] == 1
