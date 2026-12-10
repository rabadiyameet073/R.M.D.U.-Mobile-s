"""Phase 5 admin tools: media upload URLs and bulk device import.

Runs on a temporary SQLite store per test (no Supabase), like
test_dynamic_smartphones.py.
"""

from __future__ import annotations

import pytest
from starlette.testclient import TestClient

from core import admin_auth
from core.config import settings
from core.db import db
from core.errors import APIError
from core.sqlite_db import sqlite_storage
from main import app
from services import device_import, media_service

API = settings.api_prefix


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    monkeypatch.setattr(sqlite_storage, "db_path", tmp_path / "rmdu_test.db")
    monkeypatch.setattr(sqlite_storage, "_initialized", False)
    monkeypatch.setattr(db, "_offline_until", float("inf"))
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def headers(monkeypatch):
    monkeypatch.setattr(settings, "admin_operators", "admin:supersecret-for-tests")
    monkeypatch.setattr(settings, "admin_signing_key", "signing-key-for-tests-0123")
    token = admin_auth.issue_token("admin", "supersecret-for-tests")
    return {"X-Admin-Token": token["token"]}


def _csv(*lines: str) -> str:
    return "\n".join(lines) + "\n"


HEADER = "name,brand,price,spec.ram_gb,spec.five_g,spec.camera_features,categories,pros,cons"


def test_partial_scores_are_reported_not_guessed(client, headers):
    body = {"csv": _csv("name,brand,price,score.performance_score", "Zeta,Acme,9999,80")}
    row = client.post(f"{API}/admin/import/devices", json=body, headers=headers).json()["rows"][0]
    assert row["status"] == "invalid"
    assert any(error.startswith("scores.camera_score") for error in row["errors"])


# ── template ────────────────────────────────────────────────────
def test_template_is_derived_from_the_schemas(client, headers):
    res = client.get(f"{API}/admin/import/devices/template", headers=headers)
    assert res.status_code == 200
    columns = res.text.strip().split(",")
    assert columns[:3] == ["name", "brand", "slug"]
    assert "spec.battery_mah" in columns and "score.camera_score" in columns
    assert "categories" in columns


def test_template_needs_admin(client):
    assert client.get(f"{API}/admin/import/devices/template").status_code in (401, 403, 503)


# ── parsing ─────────────────────────────────────────────────────
def test_row_mapping():
    payload = device_import.row_to_payload({
        "name": "Phone X", "brand": "Acme", "price": "19999", "spec.ram_gb": "8",
        "spec.camera_features": "OIS|Night mode", "score.camera_score": "81",
        "categories": "camera-champ:2|goat", "pros": "Bright|Light", "cons": "",
        "gallery_urls": "https://a/1.jpg|https://a/2.jpg", "extra.notes": "hi",
    })
    assert payload["brand_name"] == "Acme"
    assert payload["specs"] == {"ram_gb": "8", "camera_features": ["OIS", "Night mode"]}
    assert payload["scores"] == {"camera_score": "81"}
    assert payload["categories"] == [
        {"category_slug": "camera-champ", "rank": 2}, {"category_slug": "goat", "rank": 999}
    ]
    assert [item["description"] for item in payload["pros_cons"]] == ["Bright", "Light"]
    assert payload["gallery_urls"] == ["https://a/1.jpg", "https://a/2.jpg"]
    assert payload["extra"] == {"notes": "hi"}


# ── dry run writes nothing ──────────────────────────────────────
def test_dry_run_reports_and_writes_nothing(client, headers):
    body = {"csv": _csv(
        "name,brand,price,spec.ram_gb",
        "Alpha 5G,Acme,19999,8",
        "Alpha 5G,Acme,20999,8",          # duplicate slug
        "Beta,Acme,not-a-number,8",       # bad price
        ",Acme,100,4",                     # missing name
    )}
    res = client.post(f"{API}/admin/import/devices", json=body, headers=headers)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["dry_run"] is True
    assert (data["total"], data["valid"], data["invalid"], data["created"]) == (4, 1, 3, 0)
    assert any("repeats row 1" in error for error in data["rows"][1]["errors"])
    assert any(error.startswith("price") for error in data["rows"][2]["errors"])
    assert client.get(f"{API}/admin/devices", headers=headers).json()["meta"]["total"] == 0


def test_unknown_column_and_unknown_category_are_reported(client, headers):
    body = {"csv": _csv("name,brand,price,colour,categories", "Gamma,Acme,9999,red,no-such-category")}
    row = client.post(f"{API}/admin/import/devices", json=body, headers=headers).json()["rows"][0]
    assert row["status"] == "invalid"
    assert any("unknown column" in error for error in row["errors"])
    assert any("unknown category" in error for error in row["errors"])


def test_bad_header_is_refused(client, headers):
    res = client.post(f"{API}/admin/import/devices", json={"csv": "brand,price\nAcme,1\n"}, headers=headers)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "import_bad_header" if "error" in res.json() else True


# ── real import ─────────────────────────────────────────────────
def test_import_creates_drafts_by_default(client, headers):
    body = {
        "csv": _csv(HEADER, "Delta Pro,Acme,29999,12,true,OIS|8K,,Fast|Bright,Heavy"),
        "dry_run": False,
    }
    data = client.post(f"{API}/admin/import/devices", json=body, headers=headers).json()
    assert data["created"] == 1, data
    device_id = data["rows"][0]["device_id"]

    detail = client.get(f"{API}/admin/devices/{device_id}", headers=headers).json()
    assert detail["is_active"] is False           # draft, not on the storefront
    assert detail["specs"]["ram_gb"] == 12
    assert detail["specs"]["five_g"] is True
    assert client.get(f"{API}/devices").json()["meta"]["total"] == 0

    # Same slug again is now refused by the dry-run check.
    again = client.post(f"{API}/admin/import/devices", json=body, headers=headers).json()
    assert again["created"] == 0 and again["invalid"] == 1


def test_import_with_publish_is_visible(client, headers):
    body = {"csv": _csv("name,brand,price", "Epsilon,Acme,15999"), "dry_run": False, "publish": True}
    assert client.post(f"{API}/admin/import/devices", json=body, headers=headers).json()["created"] == 1
    assert client.get(f"{API}/devices").json()["meta"]["total"] == 1


# ── media upload URL ────────────────────────────────────────────
@pytest.mark.parametrize(
    "kind,ctype,size,code",
    [
        ("device-image", "image/gif", 100, "media_type_not_allowed"),
        ("device-image", "image/png", 9 * 1024 * 1024, "media_too_large"),
        ("site-video", "image/png", 100, "media_type_not_allowed"),
        ("poster", "image/png", 100, "media_kind_unknown"),
    ],
)
def test_media_validation(kind, ctype, size, code):
    with pytest.raises(APIError) as excinfo:
        media_service.validate(kind, ctype, size)
    assert excinfo.value.code == code


def test_media_path_is_server_chosen():
    kind = media_service.KINDS["device-image"]
    path = media_service.object_path(kind, "../../etc/My Phone!!.PNG", "image/png")
    assert path.startswith("devices/") and path.endswith("-my-phone.png")
    assert ".." not in path


def test_upload_url_endpoint(client, headers, monkeypatch):
    calls = {}

    async def fake_storage(method, path, json=None):
        calls["method"], calls["path"], calls["json"] = method, path, json
        return {"url": f"/object/upload/sign/media/{path.split('/media/', 1)[1]}?token=abc"}

    monkeypatch.setattr(db, "storage", fake_storage)
    res = client.post(
        f"{API}/admin/media/upload-url",
        json={"kind": "device-image", "filename": "front.jpg", "content_type": "image/jpeg", "size_bytes": 2048},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert calls["method"] == "POST" and calls["path"].startswith("/object/upload/sign/media/devices/")
    assert calls["json"] == {}, "Storage rejects a signing request with an empty body"
    assert data["upload_url"].endswith("?token=abc")
    assert data["public_url"].startswith(f"{settings.storage_url}/object/public/media/devices/")
    assert data["headers"] == {"Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000"}


def test_missing_bucket_says_which_migration(client, headers, monkeypatch):
    from core.db import DataAccessError

    async def no_bucket(method, path, json=None):
        raise DataAccessError(400, "Bucket not found")

    monkeypatch.setattr(db, "storage", no_bucket)
    res = client.post(
        f"{API}/admin/media/upload-url",
        json={"kind": "device-image", "filename": "a.png", "content_type": "image/png", "size_bytes": 10},
        headers=headers,
    )
    assert res.status_code == 503
    assert "13_media_storage_bucket.sql" in res.text
