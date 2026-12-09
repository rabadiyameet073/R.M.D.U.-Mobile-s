"""Shared fixtures for the backend test suite.

Nothing here talks to Supabase. The suite covers the parts that are pure logic
or can be driven through `httpx.MockTransport`, so it runs offline in CI and
never needs a service-role key.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# The service is run as `uvicorn main:app` from `backend/`, so `core`, `routers`
# and `services` are top-level imports. Make that shape available to pytest too.
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

# `core.config.settings` is built at import time. Placeholder values keep the
# suite independent of a developer's local .env while still exercising the real
# Settings object.
os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault("ADMIN_API_KEY", "")
os.environ.setdefault("ADMIN_OPERATORS", "")
os.environ.setdefault("ADMIN_SIGNING_KEY", "")

import pytest  # noqa: E402

from core.cache import cache  # noqa: E402


@pytest.fixture(autouse=True)
def _isolate_cache_state():
    """Keep L1 cache entries from leaking between tests."""
    cache.set_backend_for_tests(None)
    cache.reset_for_tests()
    yield
    cache.set_backend_for_tests(None)
    cache.reset_for_tests()
