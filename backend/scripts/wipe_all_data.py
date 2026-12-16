"""DANGER: delete every row in the local SQLite store AND in live Supabase.

Usage (from backend/): python scripts/wipe_all_data.py --confirm <project-ref>
Without the matching project id, or with APP_ENV=production, it exits
without changing anything (see scripts/_danger.py).
"""

import sqlite3
import shutil
import os
import sys
import httpx
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _danger import confirm_destructive  # noqa: E402

confirm_destructive("delete ALL rows from every table")

DB_PATH = ROOT_DIR / "backend" / "data" / "rmdu_local.db"
BAK_PATH = ROOT_DIR / "backend" / "data" / "rmdu_local.db.bak"

print("=" * 60)
print("RMDU MOBILES — DATABASE WIPE & RESET ENGINE")
print("=" * 60)

# Step 1: Backup local database
if DB_PATH.exists():
    shutil.copy2(DB_PATH, BAK_PATH)
    print(f"[*] Backup created: {BAK_PATH}")

# Step 2: Local SQLite Tables Wipe
conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# Get all user tables
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
sqlite_tables = [r[0] for r in cursor.fetchall() if not r[0].startswith('sqlite_')]

print(f"[*] Found {len(sqlite_tables)} tables in local SQLite.")
cursor.execute("PRAGMA foreign_keys = OFF;")
for table in sqlite_tables:
    cursor.execute(f'DELETE FROM "{table}";')
conn.commit()

cursor.execute("VACUUM;")
cursor.execute("PRAGMA foreign_keys = ON;")

sqlite_results = {}
for table in sqlite_tables:
    cursor.execute(f'SELECT COUNT(*) FROM "{table}";')
    cnt = cursor.fetchone()[0]
    sqlite_results[table] = cnt
conn.close()

print("[+] Local SQLite wipe completed. Verified counts:")
for t, c in sqlite_results.items():
    print(f"    - {t}: {c} rows")

# Step 3: Remote Supabase Tables Wipe
supabase_url = os.environ.get("SUPABASE_URL")
service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

supabase_results = {}
if not supabase_url or not service_key:
    print("[!] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured. Skipping Supabase.")
else:
    print(f"[*] Connecting to Supabase at: {supabase_url}")
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }

    client = httpx.Client(timeout=25.0)

    # Dependency order: children first, parents last
    DELETE_ORDER = [
        "device_embeddings",
        "user_query_embeddings",
        "rag_knowledge_chunks",
        "device_features",
        "device_ussd_codes",
        "device_pros_cons",
        "device_scores",
        "device_specs",
        "device_categories",
        "reviews",
        "price_alerts",
        "shopkeeper_cards",
        "recommendations",
        "comparison_sessions",
        "ai_chat_messages",
        "ai_chat_sessions",
        "audit_log",
        "user_phone_history",
        "user_profiles",
        "users",
        "resource_holds",
        "idempotency_requests",
        "devices",
        "recommendation_rules",
        "brands",
        "categories",
    ]

    for table in DELETE_ORDER:
        url = f"{supabase_url}/rest/v1/{table}?id=not.is.null"
        try:
            r = client.delete(url, headers=headers)
            if r.status_code == 200 or r.status_code == 204:
                del_count = len(r.json()) if r.status_code == 200 and r.text else 0
                print(f"    [OK] Deleted from Supabase table '{table}': {del_count} rows removed.")
            elif r.status_code == 404:
                # Table not exposed or doesn't exist
                pass
            else:
                # Try deleting without id filter or check error
                print(f"    [WARN] Supabase table '{table}' delete returned {r.status_code}: {r.text[:150]}")
        except Exception as e:
            print(f"    [ERROR] Failed to delete from Supabase table '{table}': {e}")

    # Verify all tables in Supabase
    print("[*] Verifying row counts in Supabase:")
    verify_headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Accept": "application/json",
        "Prefer": "count=exact",
        "Range-Unit": "items",
        "Range": "0-0"
    }

    for table in DELETE_ORDER:
        try:
            r = client.get(f"{supabase_url}/rest/v1/{table}?limit=1", headers=verify_headers)
            if r.status_code == 404:
                continue
            content_range = r.headers.get("content-range")
            if content_range and "/" in content_range:
                tot = content_range.split("/")[1]
                cnt = int(tot) if tot != "*" else len(r.json())
            else:
                cnt = len(r.json())
            supabase_results[table] = cnt
            print(f"    - {table}: {cnt} rows")
        except Exception as e:
            supabase_results[table] = str(e)

    client.close()

print("=" * 60)
print("[+] WIPE COMPLETE ACROSS LOCAL SQLITE AND REMOTE SUPABASE!")
print("=" * 60)
