"""Error contract (audit findings P4 and the middleware ordering bug in §6.5).

Every failure leaves the API in one envelope with the right status code, and an
unreachable data plane is a retryable 503 rather than a 500.
"""

from __future__ import annotations

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.requests import Request

from core.config import settings
from core.db import DataAccessError
from core.errors import APIError, register_error_handlers


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "test")
    app = FastAPI()

    @app.get("/api-error")
    async def api_error():
        raise APIError(409, "version_conflict", "reload and retry", {"v": 2})

    @app.get("/upstream-503")
    async def upstream_503():
        raise DataAccessError(503, "upstream restarting")

    @app.get("/connect-error")
    async def connect_error():
        raise httpx.ConnectError("no route")

    @app.post("/locked")
    async def locked():
        raise DataAccessError(403, "permission denied for table devices", {"code": "42501"})

    @app.get("/not-found")
    async def not_found():
        raise DataAccessError(404, "no rows")

    @app.get("/boom")
    async def boom():
        raise RuntimeError("unexpected")

    register_error_handlers(app)
    return TestClient(app, raise_server_exceptions=False)


def test_domain_errors_keep_their_status_and_details(client):
    response = client.get("/api-error")
    assert response.status_code == 409
    body = response.json()
    assert body["error"]["code"] == "version_conflict"
    assert body["error"]["details"] == {"v": 2}


def test_an_unreachable_data_plane_is_a_retryable_503(client):
    response = client.get("/upstream-503")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "upstream_unavailable"
    assert response.headers["Retry-After"] == "30"


def test_an_httpx_transport_error_is_mapped_to_the_same_503(client):
    response = client.get("/connect-error")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "upstream_unavailable"


def test_a_read_only_database_reports_nothing_was_saved(client):
    response = client.post("/locked", json={})
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_locked"
    assert "not saved" in response.json()["error"]["message"]
    assert response.headers["Retry-After"] == "120"


def test_a_missing_row_is_a_404_not_a_500(client):
    response = client.get("/not-found")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_unhandled_errors_never_leak_details(client):
    response = client.get("/boom")
    assert response.status_code == 500
    body = response.json()
    assert body["error"]["code"] == "internal_error"
    # The traceback and the exception text stay in the server log.
    assert "RuntimeError" not in body["error"]["message"]
    assert "Traceback" not in str(body)


def test_upstream_messages_are_hidden_in_production(client, monkeypatch):
    monkeypatch.setattr(settings, "app_env", "production")
    response = client.get("/not-found")
    assert response.status_code == 404
    assert response.json()["error"]["message"] == "The requested resource does not exist."


async def test_upstream_message_is_echoed_outside_production(monkeypatch):
    from core.errors import data_access_error_handler

    monkeypatch.setattr(settings, "app_env", "development")
    request = Request({"type": "http", "method": "GET", "path": "/x", "headers": []})
    response = await data_access_error_handler(request, DataAccessError(404, "no rows"))
    assert b"no rows" in response.body
