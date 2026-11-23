"""Contract and integration tests for POST /api/v1/ai/advisor/chat."""

from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from core.config import settings
from main import app
from schemas.ai import AdvisorChatResponse, AdvisorFilters

client = TestClient(app, raise_server_exceptions=False)


def test_advisor_chat_rejects_message_over_500_chars():
    # 501 characters
    long_msg = "x" * 501
    res = client.post("/api/v1/ai/advisor/chat", json={"message": long_msg})
    assert res.status_code == 422
    body = res.json()
    assert "error" in body
    # Standard project envelope
    assert body["error"]["code"] in ("validation_error", "message_too_long")


def test_advisor_disabled_returns_503(monkeypatch):
    monkeypatch.setattr(settings, "advisor_enabled", False)
    res = client.post("/api/v1/ai/advisor/chat", json={"message": "budget phone"})
    assert res.status_code == 503
    body = res.json()
    assert body["error"]["code"] == "advisor_disabled"


def test_advisor_chat_no_idempotency_required():
    mock_resp = AdvisorChatResponse(
        session_token="test-session-token",
        reply="Test reply",
        filters=AdvisorFilters(budget_max=20000, category="budget"),
        picks=[],
        needs="category",
        chips=[],
        no_match=False,
        degraded=False,
    )

    with patch("routers.ai.chat_advisor", AsyncMock(return_value=mock_resp)):
        # POST without any Idempotency-Key header must succeed
        res = client.post("/api/v1/ai/advisor/chat", json={"message": "suggest a phone under 20k"})
        assert res.status_code == 200
        data = res.json()
        assert data["session_token"] == "test-session-token"
        assert data["reply"] == "Test reply"


def test_advisor_chat_rate_limit(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    mock_resp = AdvisorChatResponse(
        session_token="test-session-token",
        reply="Test reply",
        filters=AdvisorFilters(),
        picks=[],
        needs="category",
        chips=[],
        no_match=False,
        degraded=False,
    )

    from core.ratelimit import ADVISOR_CHAT, rate_limit

    test_limiter = rate_limit("test_advisor", limit=2, window_seconds=60.0, scope="ip")
    app.dependency_overrides[ADVISOR_CHAT] = test_limiter
    try:
        with patch("routers.ai.chat_advisor", AsyncMock(return_value=mock_resp)):
            r1 = client.post("/api/v1/ai/advisor/chat", json={"message": "turn 1"})
            assert r1.status_code == 200
            r2 = client.post("/api/v1/ai/advisor/chat", json={"message": "turn 2"})
            assert r2.status_code == 200
            r3 = client.post("/api/v1/ai/advisor/chat", json={"message": "turn 3"})
            assert r3.status_code == 429
            assert "Retry-After" in r3.headers
            assert r3.json()["error"]["code"] == "rate_limited"
    finally:
        app.dependency_overrides.pop(ADVISOR_CHAT, None)

