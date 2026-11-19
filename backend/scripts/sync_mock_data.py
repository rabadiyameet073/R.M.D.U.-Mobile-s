"""Sync live SQLite devices and categories to frontend/src/lib/mockData.js.
Ensures zero-mismatch between backend SQLite and offline mock fallback.
"""

import json
from pathlib import Path
import sqlite3

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = BASE_DIR / "backend" / "data" / "rmdu_local.db"
MOCK_FILE = BASE_DIR / "frontend" / "src" / "lib" / "mockData.js"

conn = sqlite3.connect(str(DB_PATH))
conn.row_factory = sqlite3.Row

# Load brands
brands_rows = conn.execute("SELECT id, name, country, logo_url FROM brands WHERE is_active = 1").fetchall()
brand_map = {b["id"]: {"id": b["id"], "name": b["name"], "country": b["country"], "logo_url": b["logo_url"]} for b in brands_rows}

# Load categories
cat_rows = conn.execute("SELECT id, name, slug, tagline, description, subtitle, icon, color_hex, hero_video_url, cover_image_url FROM categories WHERE is_active = 1").fetchall()

# Load all devices with specs and scores
devices_query = """
SELECT 
    d.id, d.brand_id, d.name, d.slug, d.model_number, d.price, d.currency,
    d.image_url, d.is_featured, d.overall_score, d.extra,
    ds.processor_name, ds.ram_gb, ds.storage_gb, ds.battery_mah, ds.charging_watt,
    ds.display_size_inch, ds.display_type, ds.refresh_rate_hz, ds.camera_primary_mp,
    ds.five_g, ds.os, ds.ip_rating,
    sc.performance_score, sc.camera_score, sc.battery_score, sc.display_score,
    sc.value_score, sc.build_score, sc.software_score
FROM devices d
LEFT JOIN device_specs ds ON d.id = ds.device_id
LEFT JOIN device_scores sc ON d.id = sc.device_id
WHERE d.is_active = 1
ORDER BY d.overall_score DESC
"""
dev_rows = conn.execute(devices_query).fetchall()

# Placements
dev_cats = {}
for r in conn.execute("SELECT device_id, category_id, manual_rank FROM device_categories").fetchall():
    dev_cats.setdefault(r["device_id"], []).append({
        "category_id": r["category_id"],
        "category_slug": r["category_id"].replace("cat-", ""),
        "rank": r["manual_rank"]
    })

devices_list = []
for r in dev_rows:
    b_info = brand_map.get(r["brand_id"], {"id": r["brand_id"], "name": "Brand", "country": "India"})
    extra_json = json.loads(r["extra"]) if r["extra"] else {}
    placements = dev_cats.get(r["id"], [])
    cat_slugs = [p["category_slug"] for p in placements] or extra_json.get("category_slugs", [])

    key_specs = {
        "processor_name": r["processor_name"],
        "ram_gb": r["ram_gb"],
        "storage_gb": r["storage_gb"],
        "battery_mah": r["battery_mah"],
        "charging_watt": r["charging_watt"],
        "display_size_inch": r["display_size_inch"],
        "refresh_rate_hz": r["refresh_rate_hz"],
        "camera_primary_mp": r["camera_primary_mp"],
        "five_g": bool(r["five_g"]),
        "os": r["os"],
        "ip_rating": r["ip_rating"],
    }

    scores = {
        "performance_score": r["performance_score"] or 75.0,
        "camera_score": r["camera_score"] or 75.0,
        "battery_score": r["battery_score"] or 75.0,
        "display_score": r["display_score"] or 75.0,
        "value_score": r["value_score"] or 80.0,
        "build_score": r["build_score"] or 75.0,
        "software_score": r["software_score"] or 75.0,
        "overall_score": r["overall_score"] or 78.0,
    }

    dev_dict = {
        "id": r["id"],
        "brand_id": r["brand_id"],
        "name": r["name"],
        "slug": r["slug"],
        "brand": b_info,
        "price": r["price"],
        "currency": r["currency"] or "INR",
        "image_url": r["image_url"],
        "is_featured": bool(r["is_featured"]),
        "overall_score": r["overall_score"],
        "key_specs": key_specs,
        "scores": scores,
        "categories": cat_slugs,
        "extra": extra_json,
    }
    devices_list.append(dev_dict)

conn.close()

# Format categories
cat_list = []
for c in cat_rows:
    count = sum(1 for d in devices_list if c["slug"] in d["categories"])
    cat_list.append({
        "id": c["id"],
        "name": c["name"],
        "slug": c["slug"],
        "description": c["description"],
        "subtitle": c["subtitle"],
        "icon": c["icon"],
        "color_hex": c["color_hex"],
        "hero_video_url": c["hero_video_url"],
        "cover_image_url": c["cover_image_url"],
        "device_count": count,
    })

# Format brands
brand_list = []
for b in brands_rows:
    count = sum(1 for d in devices_list if d["brand_id"] == b["id"])
    brand_list.append({
        "id": b["id"],
        "name": b["name"],
        "country": b["country"],
        "logo_url": b["logo_url"],
        "device_count": count,
    })

content = f"""/**
 * High-fidelity fallback catalog and mock state for RMDU Mobiles.
 * Auto-synchronized from SQLite 105 recommendations database.
 */

export const CATEGORIES = {json.dumps(cat_list, indent=2)};

export const BRANDS = {json.dumps(brand_list, indent=2)};

export const DEVICES = {json.dumps(devices_list, indent=2)};

export const MOCK_HOME_PAYLOAD = {{
  settings: {{
    site: {{
      name: 'RMDU Mobiles',
      tagline: 'Find the right phone, not the newest one.',
    }},
    hero: {{
      eyebrow: "Don't Just Upgrade Your Phone",
      title: 'Upgrade Your\\nStatement',
      subtitle:
        'Score-driven smartphone recommendations for the Indian market. Real benchmarks, zero brand deals, and one honest answer to which phone you should actually buy.',
    }},
  }},
  stats: {{
    devices: DEVICES.length,
    brands: BRANDS.length,
    categories: CATEGORIES.length,
  }},
  categories: CATEGORIES,
  featured: DEVICES.filter(d => d.is_featured).slice(0, 8),
}};

export function getMockDevice(slugOrId) {{
  return DEVICES.find((d) => d.slug === slugOrId || d.id === slugOrId) || null;
}}

export function getMockCategory(slug) {{
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return null;
  const members = DEVICES.filter((d) => (d.categories || []).includes(slug)).map((d, i) => ({{
    rank: i + 1,
    category_score: d.overall_score,
    device: d,
  }}));
  return {{
    ...cat,
    devices: members,
    meta: {{
      page: 1,
      page_size: 12,
      total_items: members.length,
      total_pages: Math.ceil(members.length / 12) || 1,
    }},
  }};
}}

export function getMockSearchResults(query = '', sort = 'relevance') {{
  let list = [...DEVICES];
  if (query && query.trim()) {{
    const q = query.toLowerCase();
    list = list.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.brand?.name || '').toLowerCase().includes(q) ||
        (d.key_specs?.processor_name || '').toLowerCase().includes(q)
    );
  }}
  if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
  if (sort === 'score_desc' || sort === 'score') list.sort((a, b) => (b.overall_score || 0) - (a.overall_score || 0));

  return {{
    items: list,
    meta: {{
      page: 1,
      page_size: 100,
      total_items: list.length,
      total_pages: 1,
    }},
  }};
}}
"""

MOCK_FILE.write_text(content, encoding="utf-8")
print(f"Successfully synced {len(devices_list)} devices to {MOCK_FILE}")
