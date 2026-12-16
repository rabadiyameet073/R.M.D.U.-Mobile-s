"""DANGER: delete every row of `comparison_sessions` in live Supabase.

A one-off check that the service role can delete. Not a pytest test (pytest
only collects backend/tests). Usage (from backend/):
    python scripts/test_supabase_delete.py --confirm <project-ref>
"""

import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _danger import confirm_destructive  # noqa: E402


def main() -> None:
    confirm_destructive("delete all rows from comparison_sessions")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    with httpx.Client(timeout=15.0) as client:
        r = client.delete(f"{url}/rest/v1/comparison_sessions?id=not.is.null", headers=headers)
        print(f"DELETE comparison_sessions -> status {r.status_code}")
        if r.status_code >= 400:
            print(r.text)
        else:
            print(f"Deleted {len(r.json())} comparison sessions.")


if __name__ == "__main__":
    main()
