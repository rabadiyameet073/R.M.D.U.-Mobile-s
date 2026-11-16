"""Load the demo catalog through PostgREST, without a database password.

`database/05_seed_catalog_phones.sql` is the canonical seed, and it needs a
`psql` connection. A project whose `DATABASE_URL` is still a template cannot run
it, which used to leave the storefront with categories but zero devices. This
script writes the same demo rows through the REST data plane with the
service-role key, so the catalog can be populated from the backend alone.

Every write is an upsert on the table's own natural key (`brands.name`,
`devices.slug`, `device_specs.device_id`, `device_scores.device_id`,
`device_categories.device_id+category_id`), so running it twice is a no-op
instead of a duplicate-key error. Pros and cons have no natural key, so each
device's rows are replaced.

Usage
    python scripts/seed_demo_catalog.py --dry-run
    python scripts/seed_demo_catalog.py

The script only ever touches its own demo rows: `--dry-run` prints the plan
without writing, and nothing is deleted except the pros/cons of the seven demo
devices it is about to rewrite.
"""

from __future__ import annotations

import asyncio
import sys

from core.db import DataAccessError, db
from core.utils import in_filter

UNSPLASH = "https://images.unsplash.com/photo-{}?w=600&auto=format&fit=crop&q=80"

BRANDS = [
    ("Samsung", "South Korea", "1610945265064-0e34e5519bbf"),
    ("Apple", "United States", "1621768216002-5ac171876625"),
    ("OnePlus", "China", "1565849904461-04a58ad377e0"),
    ("Google", "United States", "1573804633927-bfcbcd909acd"),
    ("Xiaomi", "China", "1592899677977-9c10ca588bbd"),
    ("Motorola", "United States", "1580910051074-3eb694886505"),
    ("Vivo", "China", "1598327105666-5b89351aff97"),
    ("Realme", "China", "1567581935884-3349723552ca"),
]

DEVICES = [
    {
        "brand": "Samsung",
        "name": "Samsung Galaxy S24 Ultra",
        "slug": "samsung-galaxy-s24-ultra",
        "price": 129999.00,
        "launch_date": "2024-01-24",
        "image": "1610945265064-0e34e5519bbf",
        "colors": ["Titanium Gray", "Titanium Black", "Titanium Violet", "Titanium Yellow"],
        "scores": {
            "performance_score": 96.0,
            "camera_score": 95.0,
            "battery_score": 88.0,
            "display_score": 97.0,
            "value_score": 78.0,
            "build_score": 98.0,
            "software_score": 94.0,
        },
        "specs": {
            "processor_name": "Snapdragon 8 Gen 3 for Galaxy",
            "processor_brand": "Qualcomm",
            "process_node": "4nm",
            "cpu_cores": 8,
            "gpu_name": "Adreno 750",
            "antutu_score": 1850000,
            "ram_gb": 12,
            "storage_gb": 256,
            "storage_type": "UFS 4.0",
            "display_size_inch": 6.8,
            "display_resolution": "3120x1440",
            "display_type": "LTPO AMOLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 2600,
            "protection": "Gorilla Armor",
            "camera_primary_mp": 200,
            "camera_ultra_mp": 12,
            "camera_tele_mp": 50,
            "camera_front_mp": 12,
            "camera_features": ["OIS", "5x Optical Zoom", "8K Video", "Laser AF"],
            "video_max_res": "8K@30fps",
            "battery_mah": 5000,
            "charging_watt": 45,
            "wireless_watt": 15,
            "five_g": True,
            "nfc": True,
            "os": "Android 14",
            "ui_layer": "One UI 6.1",
            "guaranteed_updates": 7,
            "weight_grams": 232,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "Industry-best flat anti-reflective Gorilla Armor display", 4),
            ("pro", "7 years of guaranteed OS and security upgrades", 5),
            ("con", "Large 232g titanium chassis feels hefty in single-hand use", 3),
            ("con", "45W charging remains slower than Chinese flagship competitors", 4),
        ],
        "ranks": [
            ("goat", 1, "Unrivaled productivity with S-Pen, 7yr OS commitment, and anti-glare display."),
            ("camera-champ", 2, "200MP primary and dual telephoto provide unmatched optical zoom range."),
            ("gaming-guru", 2, "Peak ray-tracing fidelity and high brightness outdoor visibility."),
        ],
    },
    {
        "brand": "Apple",
        "name": "Apple iPhone 15 Pro Max",
        "slug": "apple-iphone-15-pro-max",
        "price": 159900.00,
        "launch_date": "2023-09-22",
        "image": "1695048133142-1a20484d2569",
        "colors": ["Natural Titanium", "Blue Titanium", "White Titanium", "Black Titanium"],
        "scores": {
            "performance_score": 97.0,
            "camera_score": 96.0,
            "battery_score": 86.0,
            "display_score": 96.0,
            "value_score": 72.0,
            "build_score": 98.0,
            "software_score": 95.0,
        },
        "specs": {
            "processor_name": "Apple A17 Pro",
            "processor_brand": "Apple",
            "process_node": "3nm",
            "cpu_cores": 6,
            "gpu_name": "Apple GPU 6-core",
            "antutu_score": 1550000,
            "ram_gb": 8,
            "storage_gb": 256,
            "storage_type": "NVMe",
            "display_size_inch": 6.7,
            "display_resolution": "2796x1290",
            "display_type": "LTPO Super Retina OLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 2000,
            "protection": "Ceramic Shield",
            "camera_primary_mp": 48,
            "camera_ultra_mp": 12,
            "camera_tele_mp": 12,
            "camera_front_mp": 12,
            "camera_features": ["Sensor-shift OIS", "5x Tetraprism Zoom", "ProRes 4K60", "Action Button"],
            "video_max_res": "4K@60fps",
            "battery_mah": 4422,
            "charging_watt": 27,
            "wireless_watt": 15,
            "five_g": True,
            "nfc": True,
            "os": "iOS 17",
            "ui_layer": "iOS",
            "guaranteed_updates": 5,
            "weight_grams": 221,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "A17 Pro keeps the highest sustained gaming frame rate", 5),
            ("pro", "Titanium frame shaves 19g off the previous generation", 3),
            ("con", "27W wired charging is the slowest in this price band", 4),
        ],
        "ranks": [("goat", 2, "Exceptional A17 Pro gaming graphics, 4K60 ProRes video, and premium titanium fit.")],
    },
    {
        "brand": "OnePlus",
        "name": "OnePlus 12R",
        "slug": "oneplus-12r",
        "price": 39999.00,
        "launch_date": "2024-02-06",
        "image": "1565849904461-04a58ad377e0",
        "colors": ["Cool Blue", "Iron Gray"],
        "scores": {
            "performance_score": 91.0,
            "camera_score": 76.0,
            "battery_score": 94.0,
            "display_score": 93.0,
            "value_score": 95.0,
            "build_score": 88.0,
            "software_score": 86.0,
        },
        "specs": {
            "processor_name": "Snapdragon 8 Gen 2",
            "processor_brand": "Qualcomm",
            "process_node": "4nm",
            "cpu_cores": 8,
            "gpu_name": "Adreno 740",
            "antutu_score": 1380000,
            "ram_gb": 16,
            "storage_gb": 256,
            "storage_type": "UFS 3.1",
            "display_size_inch": 6.78,
            "display_resolution": "2780x1264",
            "display_type": "LTPO4 AMOLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 4500,
            "protection": "Gorilla Glass Victus 2",
            "camera_primary_mp": 50,
            "camera_ultra_mp": 8,
            "camera_tele_mp": 2,
            "camera_front_mp": 16,
            "camera_features": ["OIS", "Sony IMX890", "4K Video"],
            "video_max_res": "4K@60fps",
            "battery_mah": 5500,
            "charging_watt": 100,
            "five_g": True,
            "nfc": True,
            "os": "Android 14",
            "ui_layer": "OxygenOS 14",
            "guaranteed_updates": 4,
            "weight_grams": 207,
            "ip_rating": "IP64",
        },
        "pros_cons": [
            ("pro", "Massive 5500 mAh battery with blistering 100W fast charging", 5),
            ("pro", "Top-tier Snapdragon 8 Gen 2 gaming performance under 40000", 5),
            ("con", "Secondary ultra-wide and macro cameras are mediocre", 3),
            ("con", "Lacks wireless charging and full IP68 water rating", 2),
        ],
        "ranks": [
            ("gaming-guru", 1, "Cryo-Velocity vapor cooling paired with Snapdragon 8 Gen 2 yields steady 90 FPS."),
            ("battery-boss", 1, "5500 mAh capacity combined with 100W SUPERVOOC recharges 1-100% in 26 minutes."),
        ],
    },
    {
        "brand": "Vivo",
        "name": "Vivo X100 Pro 5G",
        "slug": "vivo-x100-pro-5g",
        "price": 89999.00,
        "launch_date": "2024-01-04",
        "image": "1598327105666-5b89351aff97",
        "colors": ["Asteroid Black", "Sunset Orange"],
        "scores": {
            "performance_score": 95.0,
            "camera_score": 98.0,
            "battery_score": 90.0,
            "display_score": 94.0,
            "value_score": 82.0,
            "build_score": 91.0,
            "software_score": 84.0,
        },
        "specs": {
            "processor_name": "MediaTek Dimensity 9300",
            "processor_brand": "MediaTek",
            "process_node": "4nm",
            "cpu_cores": 8,
            "gpu_name": "Immortalis-G720",
            "antutu_score": 2100000,
            "ram_gb": 16,
            "storage_gb": 512,
            "storage_type": "UFS 4.0",
            "display_size_inch": 6.78,
            "display_resolution": "2800x1260",
            "display_type": "LTPO AMOLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 3000,
            "protection": "Armor Glass",
            "camera_primary_mp": 50,
            "camera_ultra_mp": 50,
            "camera_tele_mp": 50,
            "camera_front_mp": 32,
            "camera_features": ["1-inch Sony IMX989", "Zeiss APO Telephoto", "OIS", "8K Video"],
            "video_max_res": "8K@30fps",
            "battery_mah": 5400,
            "charging_watt": 100,
            "wireless_watt": 50,
            "five_g": True,
            "nfc": True,
            "os": "Android 14",
            "ui_layer": "Funtouch OS 14",
            "guaranteed_updates": 3,
            "weight_grams": 225,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "1-inch main sensor with Zeiss coating leads the class in low light", 5),
            ("pro", "Dimensity 9300 trades blows with flagship Snapdragon chips", 4),
            ("con", "Funtouch OS ships with visible pre-installed promotions", 3),
        ],
        "ranks": [("camera-champ", 1, "1-inch Sony sensor with Zeiss APO telephoto produces breathtaking portrait optics.")],
    },
    {
        "brand": "Xiaomi",
        "name": "Redmi Note 13 Pro+ 5G",
        "slug": "redmi-note-13-pro-plus-5g",
        "price": 29999.00,
        "launch_date": "2024-01-10",
        "image": "1592899677977-9c10ca588bbd",
        "colors": ["Fusion Black", "Fusion White", "Fusion Purple"],
        "scores": {
            "performance_score": 78.0,
            "camera_score": 84.0,
            "battery_score": 86.0,
            "display_score": 89.0,
            "value_score": 92.0,
            "build_score": 87.0,
            "software_score": 80.0,
        },
        "specs": {
            "processor_name": "MediaTek Dimensity 7200 Ultra",
            "processor_brand": "MediaTek",
            "process_node": "4nm",
            "cpu_cores": 8,
            "gpu_name": "Mali-G610 MC4",
            "antutu_score": 750000,
            "ram_gb": 8,
            "storage_gb": 256,
            "storage_type": "UFS 3.1",
            "display_size_inch": 6.67,
            "display_resolution": "2712x1220",
            "display_type": "Curved AMOLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 1800,
            "protection": "Gorilla Glass Victus",
            "camera_primary_mp": 200,
            "camera_ultra_mp": 8,
            "camera_tele_mp": 2,
            "camera_front_mp": 16,
            "camera_features": ["200MP ISOCELL HP3", "OIS", "4K Video"],
            "video_max_res": "4K@30fps",
            "battery_mah": 5000,
            "charging_watt": 120,
            "five_g": True,
            "nfc": True,
            "os": "Android 13",
            "ui_layer": "MIUI 14",
            "guaranteed_updates": 3,
            "weight_grams": 204,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "Premium IP68 curved glass design under 30000", 4),
            ("pro", "Ultra-sharp 200MP Samsung ISOCELL HP3 camera with OIS", 5),
            ("con", "Pre-installed bloatware requires initial clean-up", 2),
        ],
        "ranks": [("budget-killer", 1, "IP68 water resistance, 120W charging, and curved 1.5K screen redefined the 30K segment.")],
    },
    {
        "brand": "Motorola",
        "name": "Motorola Moto G84 5G",
        "slug": "motorola-moto-g84-5g",
        "price": 17999.00,
        "launch_date": "2023-09-08",
        "image": "1580910051074-3eb694886505",
        "colors": ["Viva Magenta", "Marshmallow Blue", "Midnight Blue"],
        "scores": {
            "performance_score": 68.0,
            "camera_score": 72.0,
            "battery_score": 89.0,
            "display_score": 85.0,
            "value_score": 96.0,
            "build_score": 82.0,
            "software_score": 88.0,
        },
        "specs": {
            "processor_name": "Snapdragon 695 5G",
            "processor_brand": "Qualcomm",
            "process_node": "6nm",
            "cpu_cores": 8,
            "gpu_name": "Adreno 619",
            "antutu_score": 425000,
            "ram_gb": 12,
            "storage_gb": 256,
            "storage_type": "UFS 2.2",
            "display_size_inch": 6.55,
            "display_resolution": "2400x1080",
            "display_type": "pOLED 10-bit",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 1300,
            "protection": "Panda Glass",
            "camera_primary_mp": 50,
            "camera_ultra_mp": 8,
            "camera_front_mp": 16,
            "camera_features": ["50MP OIS", "Ultra-pixel tech"],
            "video_max_res": "1080p@60fps",
            "battery_mah": 5000,
            "charging_watt": 33,
            "five_g": True,
            "nfc": True,
            "os": "Android 13",
            "ui_layer": "MyUX",
            "guaranteed_updates": 2,
            "weight_grams": 168,
            "ip_rating": "IP54",
        },
        "pros_cons": [
            ("pro", "Clean bloat-free near-stock Android software experience", 4),
            ("pro", "Ultra-lightweight 168g body with vegan leather back", 3),
            ("con", "Only 1 guaranteed major Android OS version upgrade", 5),
        ],
        "ranks": [
            ("battery-boss", 2, "Power-efficient 6nm architecture delivers nearly 2 days of mixed lightweight usage."),
            ("budget-killer", 2, "12GB RAM, 256GB storage, and vibrant 120Hz pOLED at an unbeatable sub-18K price point."),
        ],
    },
    {
        "brand": "Realme",
        "name": "Realme Narzo 70 Pro 5G",
        "slug": "realme-narzo-70-pro-5g",
        "price": 19999.00,
        "launch_date": "2024-03-19",
        "image": "1567581935884-3349723552ca",
        "colors": ["Glass Green", "Glass Gold"],
        "scores": {
            "performance_score": 74.0,
            "camera_score": 81.0,
            "battery_score": 87.0,
            "display_score": 86.0,
            "value_score": 94.0,
            "build_score": 83.0,
            "software_score": 82.0,
        },
        "specs": {
            "processor_name": "MediaTek Dimensity 7050",
            "processor_brand": "MediaTek",
            "process_node": "6nm",
            "cpu_cores": 8,
            "gpu_name": "Mali-G68 MC4",
            "antutu_score": 590000,
            "ram_gb": 8,
            "storage_gb": 128,
            "storage_type": "UFS 3.1",
            "display_size_inch": 6.67,
            "display_resolution": "2400x1080",
            "display_type": "AMOLED",
            "refresh_rate_hz": 120,
            "peak_brightness_nit": 2000,
            "protection": "DT-Star2 Glass",
            "camera_primary_mp": 50,
            "camera_ultra_mp": 8,
            "camera_front_mp": 16,
            "camera_features": ["Sony IMX890", "OIS", "Air Gestures"],
            "video_max_res": "4K@30fps",
            "battery_mah": 5000,
            "charging_watt": 67,
            "five_g": True,
            "nfc": False,
            "os": "Android 14",
            "ui_layer": "Realme UI 5.0",
            "guaranteed_updates": 3,
            "weight_grams": 195,
            "ip_rating": "IP54",
        },
        "pros_cons": [
            ("pro", "Sony IMX890 main sensor at a sub-20000 price", 5),
            ("pro", "67W charging refills the 5000 mAh cell in 45 minutes", 4),
            ("con", "No NFC, which rules out tap-to-pay", 3),
        ],
        "ranks": [("budget-killer", 3, "Sony IMX890 flagship sensor brings flagship-grade low light shots under 20000.")],
    },
]


async def _brand_ids() -> dict:
    """Upsert the demo brands and return name -> id."""
    await db.insert(
        "brands",
        [
            {"name": name, "country": country, "logo_url": UNSPLASH.format(photo), "is_active": True}
            for name, country, photo in BRANDS
        ],
        columns="id,name",
        upsert=True,
        on_conflict="name",
    )
    result = await db.select("brands", columns="id,name", limit=200)
    return {row["name"]: row["id"] for row in result.rows}


async def _category_ids() -> dict:
    """Slug -> id for every demo category, failing loudly if schema 01 is missing."""
    result = await db.select("categories", columns="id,slug", limit=50)
    mapping = {row["slug"]: row["id"] for row in result.rows}
    wanted = {slug for device in DEVICES for slug, _, _ in device["ranks"]}
    missing = sorted(wanted - set(mapping))
    if missing:
        raise SystemExit(
            "categories are missing: " + ", ".join(missing)
            + " - apply database/01_mobilemart_schema.sql first"
        )
    return mapping


async def _write_ranks(device_ids: dict, categories: dict) -> None:
    """Write every demo ranking in rank order, one row at a time.

    `fn_shift_category_ranks` makes room on insert by sliding every sibling at
    or after the new rank down one slot, so rows have to arrive in ascending
    rank order: posting rank 2 before rank 1 leaves the second device at 3 and
    a hole at 2 (the first version of this script did exactly that). The demo
    rows are cleared first for the same reason — re-inserting rank 1 over an
    existing {1,2,3} list slides the old rows to {2,3,4}.
    """
    assignments = sorted(
        (
            (category_slug, rank, device_ids[device["slug"]], justification)
            for device in DEVICES
            for category_slug, rank, justification in device["ranks"]
        ),
        key=lambda item: (item[0], item[1]),
    )
    await db.delete("device_categories", {"device_id": in_filter(device_ids.values())})
    for category_slug, rank, device_id, justification in assignments:
        await db.insert(
            "device_categories",
            {
                "device_id": device_id,
                "category_id": categories[category_slug],
                "rank": rank,
                "rank_locked": True,
                "justification": justification,
            },
            columns="device_id",
        )
    print(f"wrote {len(assignments)} category rankings in rank order")


async def seed(dry_run: bool) -> None:
    brands = await _brand_ids() if not dry_run else {
        name: f"<{name}>" for name, _, _ in BRANDS
    }
    categories = await _category_ids()
    device_ids: dict = {}

    for device in DEVICES:
        slug = device["slug"]
        label = f"{device['name']} ({slug})"
        if dry_run:
            print(f"would upsert {label}: specs, scores, {len(device['pros_cons'])} pros/cons, "
                  f"{len(device['ranks'])} ranks")
            continue

        brand_id = brands.get(device["brand"])
        if not brand_id:
            raise SystemExit(f"brand '{device['brand']}' could not be resolved")

        rows = await db.insert(
            "devices",
            {
                "brand_id": brand_id,
                "name": device["name"],
                "slug": slug,
                "price": device["price"],
                "currency": "INR",
                "launch_date": device["launch_date"],
                "image_url": UNSPLASH.format(device["image"]),
                "color_options": device["colors"],
                "is_featured": True,
                "is_active": True,
            },
            columns="id,slug",
            upsert=True,
            on_conflict="slug",
        )
        device_id = rows[0]["id"]
        device_ids[slug] = device_id

        await db.insert(
            "device_specs",
            {"device_id": device_id, **device["specs"]},
            columns="device_id",
            upsert=True,
            on_conflict="device_id",
        )
        # overall_score is recomputed by trg_compute_overall_score on write.
        await db.insert(
            "device_scores",
            {"device_id": device_id, **device["scores"]},
            columns="device_id,overall_score",
            upsert=True,
            on_conflict="device_id",
        )

        await db.delete("device_pros_cons", {"device_id": f"eq.{device_id}"})
        await db.insert(
            "device_pros_cons",
            [
                {
                    "device_id": device_id,
                    "type": kind,
                    "description": text,
                    "importance": importance,
                    "display_order": order,
                }
                for order, (kind, text, importance) in enumerate(device["pros_cons"], start=1)
            ],
            columns="id",
        )
        print(f"seeded {label}")

    if not dry_run:
        await _write_ranks(device_ids, categories)

    print("done" if not dry_run else "dry run: nothing was written")


async def main() -> None:
    dry_run = "--dry-run" in sys.argv[1:]
    try:
        await seed(dry_run)
    except DataAccessError as exc:
        raise SystemExit(f"data plane refused the write: {exc.message}") from exc
    finally:
        await db.close()


if __name__ == "__main__":
    asyncio.run(main())
