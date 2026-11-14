"""Startup validation and credential parsing (audit finding S3).

Every field carries an environment-variable alias, and environment variables
outrank the `.env` file, so the cases below address fields by alias. That is
also how the service receives them.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from core.config import Settings, settings


def test_require_data_plane_names_what_is_missing():
    empty = Settings(SUPABASE_URL="", SUPABASE_SECRET_KEY="")
    with pytest.raises(RuntimeError) as excinfo:
        empty.require_data_plane()
    message = str(excinfo.value)
    assert "SUPABASE_URL" in message
    assert "SUPABASE_SECRET_KEY" in message


def test_require_data_plane_passes_when_both_are_set():
    Settings(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SECRET_KEY="service-role",
    ).require_data_plane()


def test_cors_wildcard_is_refused_at_startup():
    # `allow_credentials=True` plus `*` is either a broken CORS config or an
    # open door; the settings object refuses to be built that way.
    with pytest.raises(ValidationError):
        Settings(CORS_ORIGINS="*")


def test_docs_are_off_in_production_unless_asked_for():
    assert Settings(APP_ENV="production").docs_enabled is False
    assert Settings(APP_ENV="production", ENABLE_DOCS=True).docs_enabled is True
    assert Settings(APP_ENV="development").docs_enabled is True
    assert Settings(APP_ENV="production").is_production is True
    assert Settings(APP_ENV="production").is_production is True


def test_operator_secrets_are_parsed():
    parsed = Settings(ADMIN_OPERATORS="meet:one, ops:two ,broken,:no-name,name:")
    assert parsed.admin_operator_secrets == {"meet": "one", "ops": "two"}


def test_admin_enabled_needs_a_usable_credential():
    assert Settings(ADMIN_API_KEY="").admin_enabled is False
    assert Settings(ADMIN_API_KEY="shared").admin_enabled is True
    # Operators alone are enough, provided there is a signing key (which falls
    # back to the shared key).
    assert Settings(ADMIN_OPERATORS="meet:one", ADMIN_SIGNING_KEY="sign").admin_enabled is True
    assert Settings(ADMIN_OPERATORS="meet:one", ADMIN_SIGNING_KEY="").admin_enabled is False


def test_ai_is_disabled_without_a_real_key():
    assert Settings(OPENAI_API_KEY="").ai_enabled is False
    assert Settings(OPENAI_API_KEY="your-openai-key").ai_enabled is False
    assert Settings(OPENAI_API_KEY="sk-test").ai_enabled is True


def test_idempotency_rules_parse_both_shapes():
    rules = Settings(
        IDEMPOTENCY_REQUIRED_PATHS="POST /api/v1/me, /api/v1/compare"
    ).idempotency_required_rules
    assert ("POST", "/api/v1/me") in rules
    assert ("POST", "/api/v1/compare") in rules


def test_rest_and_auth_urls_are_derived():
    configured = Settings(SUPABASE_URL="https://example.supabase.co/")
    assert configured.rest_url == "https://example.supabase.co/rest/v1"
    assert configured.auth_url == "https://example.supabase.co/auth/v1"


def test_safe_defaults_are_documented_by_the_model():
    # Field defaults, not the ambient environment: this is the contract a new
    # deployment inherits when it sets nothing.
    assert Settings.model_fields["rate_limit_enabled"].default is True
    assert Settings.model_fields["capability_probe_ttl"].default == 60.0
    assert Settings.model_fields["upstream_retries"].default == 2
    assert Settings.model_fields["db_read_only"].default is False
    assert Settings.model_fields["admin_token_ttl_minutes"].default == 480
    # No hardcoded data-plane URL may come back.
    assert Settings.model_fields["supabase_url"].default == ""


def test_the_running_settings_object_has_a_data_plane():
    assert settings.supabase_url
