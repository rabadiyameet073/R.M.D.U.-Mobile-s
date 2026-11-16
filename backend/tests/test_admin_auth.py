"""Per-operator admin tokens (audit finding S2)."""

from __future__ import annotations

import base64
import json
import time

import pytest

from core import admin_auth
from core.config import settings


@pytest.fixture(autouse=True)
def _operators(monkeypatch):
    monkeypatch.setattr(settings, "admin_operators", "meet:secret-one,ops:secret-two")
    monkeypatch.setattr(settings, "admin_signing_key", "signing-key-for-tests")
    monkeypatch.setattr(settings, "admin_api_key", "")
    monkeypatch.setattr(settings, "admin_token_ttl_minutes", 30)
    yield
    admin_auth.set_current(None)


def _forged(operator: str, expires_at: int, key: str = "signing-key-for-tests") -> str:
    """Build a signature-shaped token for the negative cases."""
    import hashlib
    import hmac

    payload = base64.urlsafe_b64encode(
        json.dumps({"op": operator, "exp": expires_at}, separators=(",", ":")).encode()
    ).rstrip(b"=").decode()
    signature = hmac.new(key.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{signature}"


def test_issue_and_verify_round_trip():
    issued = admin_auth.issue_token("meet", "secret-one")
    assert issued is not None
    assert issued["operator"] == "meet"

    operator = admin_auth.verify_token(issued["token"])
    assert operator is not None
    assert operator.name == "meet"
    assert not operator.is_shared_key


def test_wrong_secret_is_refused():
    assert admin_auth.issue_token("meet", "not-the-secret") is None


def test_unknown_operator_is_refused():
    assert admin_auth.issue_token("nobody", "secret-one") is None


def test_token_is_not_issued_without_a_signing_key(monkeypatch):
    monkeypatch.setattr(settings, "admin_signing_key", "")
    monkeypatch.setattr(settings, "admin_api_key", "")
    assert admin_auth.issue_token("meet", "secret-one") is None


def test_signing_key_falls_back_to_the_shared_admin_key(monkeypatch):
    monkeypatch.setattr(settings, "admin_signing_key", "")
    monkeypatch.setattr(settings, "admin_api_key", "shared-key-value")
    issued = admin_auth.issue_token("meet", "secret-one")
    assert issued is not None
    assert admin_auth.verify_token(issued["token"]) is not None


def test_tampered_signature_is_refused():
    issued = admin_auth.issue_token("meet", "secret-one")
    payload, _, _signature = issued["token"].partition(".")
    assert admin_auth.verify_token(f"{payload}.{'0' * 64}") is None
    assert admin_auth.verify_token(issued["token"] + "x") is None


def test_expired_token_is_refused():
    expired = _forged("meet", int(time.time()) - 10)
    assert admin_auth.verify_token(expired) is None


def test_removed_operator_is_revoked_immediately(monkeypatch):
    issued = admin_auth.issue_token("ops", "secret-two")
    assert admin_auth.verify_token(issued["token"]) is not None

    monkeypatch.setattr(settings, "admin_operators", "meet:secret-one")
    assert admin_auth.verify_token(issued["token"]) is None


def test_malformed_tokens_are_refused():
    for value in (None, "", "no-separator", ".", "payload.", ".signature", "a.b.c"):
        assert admin_auth.verify_token(value) is None


def test_shared_key_operator_label():
    operator = admin_auth.shared_key_operator()
    assert operator.is_shared_key


def test_actor_context_is_request_scoped():
    assert admin_auth.current_operator() is None
    admin_auth.set_current(admin_auth.Operator(name="meet"))
    assert admin_auth.current_operator().name == "meet"
    admin_auth.set_current(None)
    assert admin_auth.current_operator() is None
