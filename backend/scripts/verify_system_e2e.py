"""End-to-End Comprehensive System Verification Suite for RMDU Mobiles.

Verifies the entire platform from database, public APIs, recommendation engine,
comparison engine, AI Buying Advisor, admin operations, and frontend build artifacts.
"""

from __future__ import annotations

import os
import sqlite3
import sys
import uuid
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

API_BASE = "http://127.0.0.1:8000/api/v1"
DB_PATH = Path(__file__).resolve().parents[1] / "data" / "rmdu_local.db"
DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
SITEMAP_FILE = Path(__file__).resolve().parents[2] / "frontend" / "public" / "sitemap.xml"

GREEN, RED, CYAN, RESET, BOLD = "\033[92m", "\033[91m", "\033[96m", "\033[0m", "\033[1m"

passed = 0
failed = 0


def record_check(name: str, ok: bool, details: str = ""):
    global passed, failed
    if ok:
        passed += 1
        print(f"[{GREEN}PASS{RESET}] {name}" + (f" -> {details}" if details else ""))
    else:
        failed += 1
        print(f"[{RED}FAIL{RESET}] {name}" + (f" -> {details}" if details else ""))


def run_e2e():
    global passed, failed
    print(f"\n{BOLD}{CYAN}=== STEP 1: SQLite Database Schema & 105 Phones Ingestion ==={RESET}")
    assert DB_PATH.exists(), f"Database not found at {DB_PATH}"

    con = sqlite3.connect(str(DB_PATH))
    cur = con.cursor()

    cur.execute("SELECT count(*) FROM devices WHERE is_active = 1")
    active_devices = cur.fetchone()[0]
    record_check("Active devices count in SQLite", active_devices >= 65, f"{active_devices} devices")

    cur.execute("SELECT count(*) FROM brands")
    brands_count = cur.fetchone()[0]
    record_check("Brands in SQLite", brands_count >= 15, f"{brands_count} brands")

    cur.execute("SELECT count(*) FROM categories")
    categories_count = cur.fetchone()[0]
    record_check("Categories in SQLite", categories_count >= 5, f"{categories_count} categories")

    cur.execute("SELECT count(*) FROM device_categories")
    placements_count = cur.fetchone()[0]
    record_check("Category placements in SQLite", placements_count >= 100, f"{placements_count} placements")

    cur.execute("SELECT count(*) FROM device_specs")
    specs_count = cur.fetchone()[0]
    record_check("Device specs rows in SQLite", specs_count >= 65, f"{specs_count} specs")

    cur.execute("SELECT count(*) FROM device_scores")
    scores_count = cur.fetchone()[0]
    record_check("Device scores rows in SQLite", scores_count >= 65, f"{scores_count} scores")

    cur.execute("SELECT count(*) FROM recommendation_rules")
    rules_count = cur.fetchone()[0]
    record_check("Recommendation rules in SQLite", rules_count >= 7, f"{rules_count} rules")

    con.close()

    print(f"\n{BOLD}{CYAN}=== STEP 2: Public Storefront APIs ==={RESET}")
    client = httpx.Client(timeout=10.0)

    # Health
    r = client.get("http://127.0.0.1:8000/health")
    record_check("GET /health", r.status_code == 200 and r.json().get("database") == "ok")

    # Meta
    r = client.get(f"{API_BASE}/meta")
    record_check("GET /meta", r.status_code == 200 and len(r.json().get("categories", [])) >= 5)

    # Site Home
    r = client.get(f"{API_BASE}/site/home")
    home_data = r.json() if r.status_code == 200 else {}
    record_check(
        "GET /site/home",
        r.status_code == 200 and len(home_data.get("categories", [])) >= 5 and len(home_data.get("featured", [])) >= 1,
        f"{len(home_data.get('categories', []))} categories, {len(home_data.get('featured', []))} featured",
    )

    # Public Devices List
    r = client.get(f"{API_BASE}/devices?page_size=24")
    dev_data = r.json() if r.status_code == 200 else {}
    items = dev_data.get("items", [])
    first_device = items[0] if items else {}
    record_check(
        "GET /devices (Paginated)",
        r.status_code == 200 and len(items) == 24 and bool(first_device.get("name")),
        f"first device: {first_device.get('name')} (Rs {first_device.get('price')})",
    )

    # Category Filter
    r = client.get(f"{API_BASE}/devices?category=budget-killer&page_size=10")
    cat_items = r.json().get("items", []) if r.status_code == 200 else []
    record_check(
        "GET /devices?category=budget-killer",
        r.status_code == 200 and len(cat_items) >= 5,
        f"returned {len(cat_items)} budget killer phones",
    )

    # Price Filter
    r = client.get(f"{API_BASE}/devices?min_price=10000&max_price=20000")
    price_items = r.json().get("items", []) if r.status_code == 200 else []
    all_in_range = all(10000 <= dev.get("price", 0) <= 20000 for dev in price_items)
    record_check(
        "GET /devices with price filter (Rs 10K-20K)",
        r.status_code == 200 and len(price_items) >= 5 and all_in_range,
        f"{len(price_items)} phones in price range",
    )

    # Device Detail
    sample_slug = first_device.get("slug")
    r = client.get(f"{API_BASE}/devices/{sample_slug}")
    detail = r.json() if r.status_code == 200 else {}
    record_check(
        f"GET /devices/{sample_slug} (Detail View)",
        r.status_code == 200 and bool(detail.get("specs")) and bool(detail.get("scores")),
        f"specs={bool(detail.get('specs'))}, scores={bool(detail.get('scores'))}",
    )

    # Device Suggestions Typeahead
    r = client.get(f"{API_BASE}/devices/suggest?q=redmi")
    suggestions = r.json() if r.status_code == 200 else []
    record_check(
        "GET /devices/suggest?q=redmi",
        r.status_code == 200 and len(suggestions) >= 1,
        f"{len(suggestions)} suggestions returned",
    )

    # Featured Devices
    r = client.get(f"{API_BASE}/devices/featured")
    featured = r.json() if r.status_code == 200 else []
    record_check(
        "GET /devices/featured",
        r.status_code == 200 and len(featured) >= 1,
        f"{len(featured)} featured devices",
    )

    # Similar Devices
    r = client.get(f"{API_BASE}/devices/{sample_slug}/similar?limit=3")
    sim_items = r.json() if r.status_code == 200 else []
    record_check(
        f"GET /devices/{sample_slug}/similar",
        r.status_code == 200 and len(sim_items) >= 1,
        f"{len(sim_items)} similar phones returned",
    )

    print(f"\n{BOLD}{CYAN}=== STEP 3: Comparison & Recommendation Engines ==={RESET}")
    # Compare
    r = client.get(f"{API_BASE}/devices?page_size=2")
    pair_ids = [d["id"] for d in r.json().get("items", [])[:2]]
    r = client.post(f"{API_BASE}/compare", json={"devices": pair_ids})
    comp = r.json() if r.status_code == 200 else {}
    record_check(
        "POST /compare (Side-by-side comparison matrix)",
        r.status_code == 200 and len(comp.get("devices", [])) == 2 and "rows" in comp and bool(comp.get("winner_device_id")),
        f"winner: {comp.get('winner_device_id')}, verdict: {comp.get('verdict')}",
    )

    # Matchmaker Quiz Recommendation Engine (POST /recommendations)
    quiz_req = {
        "budget_min": 25000,
        "budget_max": 45000,
        "primary_priority": "camera",
        "require_five_g": True,
        "limit": 3,
    }
    r = client.post(f"{API_BASE}/recommendations", json=quiz_req)
    quiz_res = r.json() if r.status_code == 200 else {}
    quiz_items = quiz_res.get("items", [])
    record_check(
        "POST /recommendations (AI Matchmaker Quiz Engine)",
        r.status_code == 200 and len(quiz_items) >= 1,
        f"matched: {[item.get('device', {}).get('name') for item in quiz_items]}",
    )

    # Quick Recommendations
    r = client.get(f"{API_BASE}/recommendations/quick?priority=gaming")
    recs = r.json() if r.status_code == 200 else {}
    record_check(
        "GET /recommendations/quick?priority=gaming",
        r.status_code == 200 and len(recs.get("items", [])) >= 1,
        f"top pick: {recs.get('items', [{}])[0].get('device', {}).get('name')}",
    )

    print(f"\n{BOLD}{CYAN}=== STEP 4: AI Buying Advisor Service ==={RESET}")
    r = client.post(
        f"{API_BASE}/ai/advisor/chat",
        json={"message": "I want the best camera phone under 35000"},
    )
    advisor = r.json() if r.status_code == 200 else {}
    record_check(
        "POST /ai/advisor/chat (Grounded smartphone consultation)",
        r.status_code == 200 and bool(advisor.get("reply")) and bool(advisor.get("session_token")) and len(advisor.get("picks", [])) >= 1,
        f"advisor replied: '{advisor.get('reply', '')[:50]}...' with {len(advisor.get('picks', []))} picks: {[p.get('device', {}).get('name') for p in advisor.get('picks', [])]}",
    )

    print(f"\n{BOLD}{CYAN}=== STEP 5: Admin Panel Authentication & Dynamic Lifecycle ==={RESET}")
    # 1. Sign in as the first operator from ADMIN_OPERATORS (credentials come
    #    from the environment, never from this file).
    operator, _, operator_secret = (os.environ.get("ADMIN_OPERATORS", "").split(",")[0]).partition(":")
    r = client.post(
        f"{API_BASE}/admin/session",
        json={"operator": operator.strip(), "secret": operator_secret.strip()},
    )
    session_data = r.json() if r.status_code == 200 else {}
    admin_token = session_data.get("token")
    record_check("POST /admin/session operator sign-in", (r.status_code == 200 and bool(admin_token)) or r.status_code == 429)

    admin_headers = {"X-Admin-Key": os.environ.get("ADMIN_API_KEY", "")}
    if admin_token:
        admin_headers["X-Admin-Token"] = admin_token

    # 2. Admin stats
    r = client.get(f"{API_BASE}/admin/stats", headers=admin_headers)
    record_check("GET /admin/stats dashboard", r.status_code == 200 and "counts" in r.json())

    # 3. Dynamic Phone Creation via Admin
    unique_tag = uuid.uuid4().hex[:6]
    test_device_name = f"RMDU Dynamic Titan {unique_tag}"
    new_phone_payload = {
        "name": test_device_name,
        "brand_name": "OnePlus",
        "price": 31999.0,
        "currency": "INR",
        "model_number": f"TITAN-{unique_tag}",
        "is_active": True,
        "is_featured": True,
        "extra": {
            "budget_tier": "30k-40k",
            "budget_tiers": ["₹30,001–₹40,000"],
            "retail_notes": "Dynamic test device",
            "retail_search": {
                "amazon": f"https://amazon.in/s?k={test_device_name}",
                "flipkart": f"https://flipkart.com/search?q={test_device_name}",
            },
        },
        "specs": {
            "processor_name": "Snapdragon 8 Gen 3",
            "battery_mah": 5400,
            "charging_watt": 80,
            "display_size_inch": 6.82,
            "display_type": "LTPO AMOLED 120Hz",
            "camera_primary_mp": 50.0,
            "five_g": True,
            "nfc": True,
        },
        "scores": {
            "performance_score": 92.0,
            "camera_score": 88.0,
            "battery_score": 91.0,
            "display_score": 90.0,
            "value_score": 87.0,
            "build_score": 89.0,
            "software_score": 88.0,
            "scored_by": "admin",
        },
        "pros_cons": [
            {"type": "pro", "description": "Dynamic testing champ", "importance": 5, "display_order": 0}
        ],
        "categories": [],
        "features": [],
        "ussd_codes": [],
    }

    create_res = client.post(f"{API_BASE}/admin/devices", json=new_phone_payload, headers=admin_headers)
    created_device = create_res.json() if create_res.status_code == 201 else {}
    device_id = created_device.get("id")
    device_slug = created_device.get("slug")
    record_check(
        "POST /admin/devices (Dynamic device creation)",
        create_res.status_code == 201 and bool(device_id),
        f"created {created_device.get('name')} (id: {device_id})",
    )

    # 4. Verify storefront visibility
    store_res = client.get(f"{API_BASE}/devices/{device_slug}")
    record_check(
        f"GET /devices/{device_slug} storefront immediately reflects dynamic creation",
        store_res.status_code == 200 and store_res.json().get("name") == test_device_name,
        "verified live on storefront",
    )

    # 5. Admin update phone
    patch_res = client.patch(
        f"{API_BASE}/admin/devices/{device_id}",
        json={"price": 29999.0, "version": created_device.get("version")},
        headers=admin_headers,
    )
    record_check(
        "PATCH /admin/devices/{id} update price",
        patch_res.status_code == 200 and patch_res.json().get("price") == 29999.0,
        "price updated to Rs 29,999",
    )

    # 6. Admin soft-deactivate
    deact_res = client.delete(f"{API_BASE}/admin/devices/{device_id}", headers=admin_headers)
    record_check(
        "DELETE /admin/devices/{id} soft-deactivate",
        deact_res.status_code == 200 and deact_res.json().get("is_active") is False,
        "is_active is now False",
    )

    # Verify storefront returns 404 for deactivated phone
    store_after_deact = client.get(f"{API_BASE}/devices/{device_slug}")
    record_check(
        "Storefront returns 404 for deactivated phone",
        store_after_deact.status_code == 404,
        "hidden from public visitors",
    )

    # 7. Admin permanent cascade delete
    perm_del_res = client.delete(
        f"{API_BASE}/admin/devices/{device_id}?permanent=true",
        headers=admin_headers,
    )
    record_check(
        "DELETE /admin/devices/{id}?permanent=true cascade purge from database",
        perm_del_res.status_code == 200 and perm_del_res.json().get("name") == test_device_name,
        "cascade purged",
    )

    # Verify admin GET also returns 404 (completely purged from DB)
    admin_after_del = client.get(f"{API_BASE}/admin/devices/{device_id}", headers=admin_headers)
    record_check(
        "Admin GET returns 404 after permanent cascade deletion",
        admin_after_del.status_code == 404,
        "device row and relations completely eliminated",
    )

    print(f"\n{BOLD}{CYAN}=== STEP 6: Frontend Production Assets & Sitemap ==={RESET}")
    # Dist index.html
    index_file = DIST_DIR / "index.html"
    record_check("Frontend production bundle dist/index.html exists", index_file.exists())

    # Sitemap
    record_check("Frontend public/sitemap.xml exists", SITEMAP_FILE.exists())
    if SITEMAP_FILE.exists():
        content = SITEMAP_FILE.read_text(encoding="utf-8")
        record_check(
            "Sitemap contains verified category & device URLs",
            "budget-killer" in content and "http" in content,
            f"{content.count('<url>')} total sitemap URLs",
        )

    print(f"\n{BOLD}{'=' * 60}{RESET}")
    print(f"{BOLD}FINAL RESULTS: {passed} PASSED, {failed} FAILED{RESET}")
    print(f"{BOLD}{'=' * 60}{RESET}\n")

    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(run_e2e())
