"""Tests for dynamic smartphone catalogue ingestion and admin CRUD."""

from __future__ import annotations

import pytest
from starlette.testclient import TestClient

from main import app
from core import admin_auth
from core.config import settings
from core.db import db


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


@pytest.mark.asyncio
async def test_catalogue_contains_seeded_smartphones():
    """Verify that database gateway reads the ingested recommendations."""
    devices = await db.select("devices", filters={"is_active": "is.true"}, limit=100, count=True)
    assert devices.total >= 60, f"Expected at least 60 active devices, got {devices.total}"

    categories = await db.select("categories", filters={"is_active": "is.true"})
    assert len(categories.rows) >= 5

    rankings = await db.select("device_categories", limit=200, count=True)
    assert rankings.total >= 100, f"Expected at least 100 category rankings, got {rankings.total}"


def test_public_devices_endpoint_returns_dynamic_catalogue(client):
    """Verify GET /api/v1/devices returns the rich list of smartphones."""
    response = client.get(f"{settings.api_prefix}/devices?page_size=20")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "meta" in data
    assert data["meta"]["total"] >= 60
    assert len(data["items"]) == 20

    first = data["items"][0]
    assert "name" in first
    assert "price" in first
    assert "overall_score" in first
    assert "key_specs" in first
    assert "brand" in first


def test_admin_dynamic_phone_lifecycle(client, admin_headers):
    """Verify end-to-end admin lifecycle: Add phone -> Query frontend -> Deactivate -> Permanent delete."""
    device_payload = {
        "name": "RMDU Apex Test Edition 5G",
        "brand_name": "OnePlus",
        "price": 28999.0,
        "currency": "INR",
        "model_number": "RMDU-APEX-01",
        "is_active": True,
        "is_featured": False,
        "extra": {
            "budget_tier": "20k-30k",
            "budget_tiers": ["₹20,001–₹30,000"],
            "retail_notes": "Special test edition unit",
            "retail_search": {
                "amazon": "https://amazon.in/s?k=oneplus",
                "flipkart": "https://flipkart.com/search?q=oneplus",
            },
        },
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

    # 1. Create phone via Admin API
    create_res = client.post(
        f"{settings.api_prefix}/admin/devices",
        json=device_payload,
        headers=admin_headers,
    )
    assert create_res.status_code == 201, f"Failed create: {create_res.text}"
    created = create_res.json()
    device_id = created["id"]
    assert created["name"] == "RMDU Apex Test Edition 5G"
    assert created["extra"]["budget_tier"] == "20k-30k"

    # 2. Verify it is visible in public storefront
    pub_res = client.get(f"{settings.api_prefix}/devices/{created['slug']}")
    assert pub_res.status_code == 200
    pub_data = pub_res.json()
    assert pub_data["name"] == "RMDU Apex Test Edition 5G"
    assert pub_data["extra"]["budget_tier"] == "20k-30k"

    # 3. Soft-deactivate via admin
    deact_res = client.delete(
        f"{settings.api_prefix}/admin/devices/{device_id}",
        headers=admin_headers,
    )
    assert deact_res.status_code == 200
    assert deact_res.json()["is_active"] is False

    # 4. Public storefront should now return 404 for inactive device
    pub_after = client.get(f"{settings.api_prefix}/devices/{created['slug']}")
    assert pub_after.status_code == 404

    # 5. Permanently remove from database via ?permanent=true
    perm_res = client.delete(
        f"{settings.api_prefix}/admin/devices/{device_id}?permanent=true",
        headers=admin_headers,
    )
    assert perm_res.status_code == 200
    assert perm_res.json()["name"] == "RMDU Apex Test Edition 5G"

    # 6. Admin GET should now also return 404 (completely purged from DB)
    admin_after = client.get(
        f"{settings.api_prefix}/admin/devices/{device_id}",
        headers=admin_headers,
    )
    assert admin_after.status_code == 404

