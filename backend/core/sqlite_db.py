"""Persistent local SQLite engine and fallback gateway for RMDU Mobiles.

Provides complete local persistence and query capabilities when Supabase cloud
is dormant or offline, ensuring that the storefront, admin console, and database
are 100% dynamic, editable, and synchronized.
"""

from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path
import re
import sqlite3
from typing import Any, Dict, List, Optional, Tuple
import uuid

logger = logging.getLogger("rmdu.sqlite")

DB_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DB_DIR / "rmdu_local.db"

# ── Seed data definitions ──────────────────────────────────────────────────
SEED_BRANDS = [
    ("samsung-uuid-0001", "Samsung", "South Korea", "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80"),
    ("apple-uuid-0002", "Apple", "United States", "https://images.unsplash.com/photo-1621768216002-5ac171876625?w=600&auto=format&fit=crop&q=80"),
    ("oneplus-uuid-0003", "OnePlus", "China", "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=80"),
    ("google-uuid-0004", "Google", "United States", "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=600&auto=format&fit=crop&q=80"),
    ("xiaomi-uuid-0005", "Xiaomi", "China", "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&auto=format&fit=crop&q=80"),
    ("motorola-uuid-0006", "Motorola", "United States", "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80"),
    ("vivo-uuid-0007", "Vivo", "China", "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80"),
    ("realme-uuid-0008", "Realme", "China", "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=600&auto=format&fit=crop&q=80"),
]

SEED_CATEGORIES = [
    (
        "cat-budget-killer",
        "Budget Killer",
        "budget-killer",
        "Best value picks under tight budgets with balanced real-world performance.",
        "Best value picks under tight budgets with balanced real-world performance.",
        "Best value picks under tight budgets with balanced real-world performance.",
        "banknote",
        "#22C55E",
        1,
        '["Performance per rupee","Display quality in budget tier","Thermals under sustained load","Software and update policy"]',
        "/media/budgetkiller.mp4",
        "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&auto=format&fit=crop&q=80",
    ),
    (
        "cat-gaming-guru",
        "Gaming Guru",
        "gaming-guru",
        "High FPS, thermal control, and low-latency touch for competitive play.",
        "High FPS, thermal control, and low-latency touch for competitive play.",
        "High FPS consistency, thermal control, and low-latency touch for competitive play.",
        "gamepad",
        "#8B5CF6",
        2,
        '["Sustained FPS stability","Vapor chamber and cooling efficiency","Touch sampling and response rate","Battery drain during extended gaming"]',
        "/media/gaming guru.mp4",
        "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=80",
    ),
    (
        "cat-camera-champ",
        "Camera Champ",
        "camera-champ",
        "Balanced photography systems with true-to-life color and dynamic range.",
        "Balanced photography systems with true-to-life color and dynamic range.",
        "Balanced photography systems with true-to-life color, dynamic range, and detail.",
        "camera",
        "#EC4899",
        3,
        '["Main sensor consistency","Low-light and night capture","Portrait edge detection","Video stabilization and audio"]',
        "/media/camera.mp4",
        "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80",
    ),
    (
        "cat-battery-boss",
        "Battery Boss",
        "battery-boss",
        "Endurance-focused devices made for heavy users and all-day confidence.",
        "Endurance-focused devices made for heavy users and all-day confidence.",
        "Endurance-focused devices made for heavy users and all-day confidence.",
        "battery",
        "#F59E0B",
        4,
        '["Screen-on time under mixed use","Standby drain efficiency","Charging speed consistency","Battery health management"]',
        "/media/battry.mp4",
        "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80",
    ),
    (
        "cat-goat",
        "GOAT",
        "goat",
        "Flagship-grade excellence with no compromise across performance, camera, and build.",
        "Flagship-grade excellence with no compromise across performance, camera, and build.",
        "Flagship-grade excellence with no compromise across performance, camera, and build.",
        "crown",
        "#EF4444",
        5,
        '["Flagship chip and sustained speed","Best-in-class imaging","Display and haptics quality","Long-term software support"]',
        "/media/goat.mp4",
        "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80",
    ),
]

SEED_SETTINGS = [
    (
        "setting-site",
        "site",
        json.dumps({"name": "RMDU Mobiles", "tagline": "Find the right phone, not the newest one."}),
        "Site name and tagline used in header and metadata.",
        1,
    ),
    (
        "setting-hero",
        "hero",
        json.dumps({
            "eyebrow": "Don't Just Upgrade Your Phone",
            "title": "Upgrade Your\nStatement",
            "subtitle": "Honest guidance. Full transparency. Zero bias.",
            "primary_cta": {"label": "Discover More", "href": "#problem"},
        }),
        "Home hero copy and primary call to action.",
        1,
    ),
    (
        "setting-nav",
        "nav",
        json.dumps([]),
        "Navigation menu configuration.",
        1,
    ),
    (
        "setting-footer",
        "footer",
        json.dumps({"note": "Prices and availability are updated from the live catalog."}),
        "Footer copy and disclaimer.",
        1,
    ),
]

SEED_RULES = [
    ("rule-1", "Budget Performance", "cat-budget-killer", "budget", 0.35, 0.20, 0.25, 0.10, 0.10, 0.0, 0.0, "value_hunter", 1),
    ("rule-2", "Gaming Enthusiast", "cat-gaming-guru", "gaming", 0.40, 0.10, 0.25, 0.15, 0.10, 0.0, 0.0, "gamer", 1),
    ("rule-3", "Photography Pro", "cat-camera-champ", "camera", 0.15, 0.45, 0.15, 0.15, 0.10, 0.0, 0.0, "photographer", 1),
    ("rule-4", "Battery Endurance", "cat-battery-boss", "battery", 0.15, 0.15, 0.50, 0.10, 0.10, 0.0, 0.0, "heavy_user", 1),
    ("rule-5", "Flagship Benchmark", "cat-goat", "flagship", 0.25, 0.25, 0.20, 0.15, 0.15, 0.0, 0.0, "power_user", 1),
    ("rule-6", "Value Champion", "cat-budget-killer", "value", 0.35, 0.20, 0.25, 0.10, 0.10, 0.0, 0.0, "value_hunter", 1),
    ("rule-7", "All-Rounder Daily", "cat-goat", "all-rounder", 0.25, 0.25, 0.20, 0.15, 0.15, 0.0, 0.0, "power_user", 1),
]

SEED_DEVICES = [
    {
        "id": "dev-s24-ultra",
        "brand": "Samsung",
        "name": "Samsung Galaxy S24 Ultra",
        "slug": "samsung-galaxy-s24-ultra",
        "model_number": "SM-S928B/DS",
        "price": 129999.00,
        "launch_date": "2024-01-24",
        "image_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80",
        "colors": ["Titanium Gray", "Titanium Black", "Titanium Violet", "Titanium Yellow"],
        "is_featured": 1,
        "overall_score": 93.4,
        "scores": {
            "performance_score": 96.0,
            "camera_score": 95.0,
            "battery_score": 88.0,
            "display_score": 97.0,
            "value_score": 78.0,
            "build_score": 98.0,
            "software_score": 94.0,
            "overall_score": 93.4,
        },
        "specs": {
            "processor_name": "Snapdragon 8 Gen 3 for Galaxy",
            "processor_brand": "Qualcomm",
            "process_node": "4nm",
            "cpu_cores": 8,
            "gpu_name": "Adreno 750",
            "antutu_score": 1850000,
            "geekbench_single": 2230,
            "geekbench_multi": 6980,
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
            "five_g": 1,
            "nfc": 1,
            "os": "Android 14",
            "ui_layer": "One UI 6.1",
            "guaranteed_updates": 7,
            "weight_grams": 232,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "Industry-best flat anti-reflective Gorilla Armor display", 4, 1),
            ("pro", "7 years of guaranteed OS and security upgrades", 5, 2),
            ("con", "Large 232g titanium chassis feels hefty in single-hand use", 3, 3),
            ("con", "45W charging remains slower than Chinese flagship competitors", 4, 4),
        ],
        "ranks": [
            ("cat-goat", 1, "Unrivaled productivity with S-Pen, 7yr OS commitment, and anti-glare display."),
            ("cat-camera-champ", 2, "200MP primary and dual telephoto provide unmatched optical zoom range."),
            ("cat-gaming-guru", 2, "Peak ray-tracing fidelity and high brightness outdoor visibility."),
        ],
    },
    {
        "id": "dev-iphone-15-pro-max",
        "brand": "Apple",
        "name": "Apple iPhone 15 Pro Max",
        "slug": "apple-iphone-15-pro-max",
        "model_number": "A3106",
        "price": 159900.00,
        "launch_date": "2023-09-22",
        "image_url": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&auto=format&fit=crop&q=80",
        "colors": ["Natural Titanium", "Blue Titanium", "White Titanium", "Black Titanium"],
        "is_featured": 1,
        "overall_score": 94.2,
        "scores": {
            "performance_score": 97.0,
            "camera_score": 96.0,
            "battery_score": 86.0,
            "display_score": 96.0,
            "value_score": 72.0,
            "build_score": 98.0,
            "software_score": 95.0,
            "overall_score": 94.2,
        },
        "specs": {
            "processor_name": "Apple A17 Pro",
            "processor_brand": "Apple",
            "process_node": "3nm",
            "cpu_cores": 6,
            "gpu_name": "Apple GPU 6-core",
            "antutu_score": 1550000,
            "geekbench_single": 2920,
            "geekbench_multi": 7250,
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
            "five_g": 1,
            "nfc": 1,
            "os": "iOS 17",
            "ui_layer": "iOS",
            "guaranteed_updates": 5,
            "weight_grams": 221,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "A17 Pro keeps the highest sustained gaming frame rate", 5, 1),
            ("pro", "Titanium frame shaves 19g off the previous generation", 3, 2),
            ("con", "27W wired charging is the slowest in this price band", 4, 3),
        ],
        "ranks": [
            ("cat-goat", 2, "Exceptional A17 Pro gaming graphics, 4K60 ProRes video, and premium titanium fit."),
        ],
    },
    {
        "id": "dev-oneplus-12r",
        "brand": "OnePlus",
        "name": "OnePlus 12R",
        "slug": "oneplus-12r",
        "model_number": "CPH2585",
        "price": 39999.00,
        "launch_date": "2024-02-06",
        "image_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=80",
        "colors": ["Cool Blue", "Iron Gray"],
        "is_featured": 1,
        "overall_score": 89.8,
        "scores": {
            "performance_score": 91.0,
            "camera_score": 76.0,
            "battery_score": 94.0,
            "display_score": 93.0,
            "value_score": 95.0,
            "build_score": 88.0,
            "software_score": 86.0,
            "overall_score": 89.8,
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
            "five_g": 1,
            "nfc": 1,
            "os": "Android 14",
            "ui_layer": "OxygenOS 14",
            "guaranteed_updates": 4,
            "weight_grams": 207,
            "ip_rating": "IP64",
        },
        "pros_cons": [
            ("pro", "Massive 5500 mAh battery with blistering 100W fast charging", 5, 1),
            ("pro", "Top-tier Snapdragon 8 Gen 2 gaming performance under 40000", 5, 2),
            ("con", "Secondary ultra-wide and macro cameras are mediocre", 3, 3),
        ],
        "ranks": [
            ("cat-gaming-guru", 1, "Cryo-Velocity vapor cooling paired with Snapdragon 8 Gen 2 yields steady 90 FPS."),
            ("cat-battery-boss", 1, "5500 mAh capacity combined with 100W SUPERVOOC recharges 1-100% in 26 minutes."),
        ],
    },
    {
        "id": "dev-vivo-x100-pro",
        "brand": "Vivo",
        "name": "Vivo X100 Pro 5G",
        "slug": "vivo-x100-pro-5g",
        "model_number": "V2324A",
        "price": 89999.00,
        "launch_date": "2024-01-04",
        "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80",
        "colors": ["Asteroid Black", "Sunset Orange"],
        "is_featured": 1,
        "overall_score": 92.5,
        "scores": {
            "performance_score": 95.0,
            "camera_score": 98.0,
            "battery_score": 90.0,
            "display_score": 94.0,
            "value_score": 82.0,
            "build_score": 91.0,
            "software_score": 84.0,
            "overall_score": 92.5,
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
            "five_g": 1,
            "nfc": 1,
            "os": "Android 14",
            "ui_layer": "Funtouch OS 14",
            "guaranteed_updates": 3,
            "weight_grams": 225,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "1-inch main sensor with Zeiss coating leads the class in low light", 5, 1),
            ("pro", "Dimensity 9300 trades blows with flagship Snapdragon chips", 4, 2),
            ("con", "Funtouch OS ships with visible pre-installed promotions", 3, 3),
        ],
        "ranks": [
            ("cat-camera-champ", 1, "1-inch Sony sensor with Zeiss APO telephoto produces breathtaking portrait optics."),
        ],
    },
    {
        "id": "dev-redmi-note-13-pro-plus",
        "brand": "Xiaomi",
        "name": "Redmi Note 13 Pro+ 5G",
        "slug": "redmi-note-13-pro-plus-5g",
        "model_number": "23090RA98G",
        "price": 29999.00,
        "launch_date": "2024-01-10",
        "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&auto=format&fit=crop&q=80",
        "colors": ["Fusion Black", "Fusion White", "Fusion Purple"],
        "is_featured": 1,
        "overall_score": 86.4,
        "scores": {
            "performance_score": 78.0,
            "camera_score": 84.0,
            "battery_score": 86.0,
            "display_score": 89.0,
            "value_score": 92.0,
            "build_score": 87.0,
            "software_score": 80.0,
            "overall_score": 86.4,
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
            "five_g": 1,
            "nfc": 1,
            "os": "Android 13",
            "ui_layer": "MIUI 14",
            "guaranteed_updates": 3,
            "weight_grams": 204,
            "ip_rating": "IP68",
        },
        "pros_cons": [
            ("pro", "Premium IP68 curved glass design under 30000", 4, 1),
            ("pro", "Ultra-sharp 200MP Samsung ISOCELL HP3 camera with OIS", 5, 2),
            ("con", "Pre-installed bloatware requires initial clean-up", 2, 3),
        ],
        "ranks": [
            ("cat-budget-killer", 1, "IP68 water resistance, 120W charging, and curved 1.5K screen redefined the 30K segment."),
        ],
    },
    {
        "id": "dev-moto-g84",
        "brand": "Motorola",
        "name": "Motorola Moto G84 5G",
        "slug": "motorola-moto-g84-5g",
        "model_number": "XT2347-2",
        "price": 17999.00,
        "launch_date": "2023-09-08",
        "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80",
        "colors": ["Viva Magenta", "Marshmallow Blue", "Midnight Blue"],
        "is_featured": 0,
        "overall_score": 83.0,
        "scores": {
            "performance_score": 68.0,
            "camera_score": 72.0,
            "battery_score": 89.0,
            "display_score": 85.0,
            "value_score": 96.0,
            "build_score": 82.0,
            "software_score": 88.0,
            "overall_score": 83.0,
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
            "five_g": 1,
            "nfc": 1,
            "os": "Android 13",
            "ui_layer": "MyUX",
            "guaranteed_updates": 2,
            "weight_grams": 168,
            "ip_rating": "IP54",
        },
        "pros_cons": [
            ("pro", "Clean bloat-free near-stock Android software experience", 4, 1),
            ("pro", "Ultra-lightweight 168g body with vegan leather back", 3, 2),
            ("con", "Only 1 guaranteed major Android OS version upgrade", 5, 3),
        ],
        "ranks": [
            ("cat-battery-boss", 2, "Power-efficient 6nm architecture delivers nearly 2 days of mixed lightweight usage."),
            ("cat-budget-killer", 2, "12GB RAM, 256GB storage, and vibrant 120Hz pOLED at an unbeatable sub-18K price point."),
        ],
    },
    {
        "id": "dev-realme-narzo-70-pro",
        "brand": "Realme",
        "name": "Realme Narzo 70 Pro 5G",
        "slug": "realme-narzo-70-pro-5g",
        "model_number": "RMX3868",
        "price": 19999.00,
        "launch_date": "2024-03-19",
        "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=600&auto=format&fit=crop&q=80",
        "colors": ["Glass Green", "Glass Gold"],
        "is_featured": 0,
        "overall_score": 85.1,
        "scores": {
            "performance_score": 74.0,
            "camera_score": 81.0,
            "battery_score": 87.0,
            "display_score": 86.0,
            "value_score": 94.0,
            "build_score": 83.0,
            "software_score": 82.0,
            "overall_score": 85.1,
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
            "five_g": 1,
            "nfc": 0,
            "os": "Android 14",
            "ui_layer": "Realme UI 5.0",
            "guaranteed_updates": 3,
            "weight_grams": 195,
            "ip_rating": "IP54",
        },
        "pros_cons": [
            ("pro", "Sony IMX890 main sensor at a sub-20000 price", 5, 1),
            ("pro", "67W charging refills the 5000 mAh cell in 45 minutes", 4, 2),
            ("con", "No NFC, which rules out tap-to-pay", 3, 3),
        ],
        "ranks": [
            ("cat-budget-killer", 3, "Sony IMX890 flagship sensor brings flagship-grade low light shots under 20000."),
        ],
    },
]


class LocalQueryResult:
    def __init__(self, rows: List[dict], total: Optional[int] = None):
        self.rows = rows
        self.total = total if total is not None else len(rows)


class SqliteStorage:
    """Thread-safe SQLite storage that mirrors PostgREST queries and mutations."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        self._lock = asyncio.Lock()
        self._initialized = False

    def _get_connection(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        return conn

    async def ensure_initialized(self) -> None:
        if self._initialized:
            return
        async with self._lock:
            if self._initialized:
                return
            await asyncio.to_thread(self._init_db_sync)
            self._initialized = True

    def _init_db_sync(self) -> None:
        conn = self._get_connection()
        try:
            with conn:
                # ── Core Tables ───────────────────────────────────────────
                conn.execute("""
                CREATE TABLE IF NOT EXISTS brands (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL UNIQUE,
                    country TEXT,
                    logo_url TEXT,
                    website_url TEXT,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS categories (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    slug TEXT NOT NULL UNIQUE,
                    tagline TEXT,
                    description TEXT,
                    subtitle TEXT,
                    icon TEXT,
                    color_hex TEXT,
                    display_order INTEGER NOT NULL DEFAULT 0,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    highlights TEXT NOT NULL DEFAULT '[]',
                    hero_video_url TEXT,
                    cover_image_url TEXT,
                    version INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS devices (
                    id TEXT PRIMARY KEY,
                    brand_id TEXT REFERENCES brands(id) ON DELETE RESTRICT,
                    name TEXT NOT NULL,
                    slug TEXT NOT NULL UNIQUE,
                    model_number TEXT,
                    launch_date TEXT,
                    price REAL NOT NULL,
                    currency TEXT NOT NULL DEFAULT 'INR',
                    image_url TEXT,
                    gallery_urls TEXT NOT NULL DEFAULT '[]',
                    color_options TEXT NOT NULL DEFAULT '[]',
                    is_featured INTEGER NOT NULL DEFAULT 0,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    overall_score REAL DEFAULT 0,
                    extra TEXT NOT NULL DEFAULT '{}',
                    version INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_specs (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL UNIQUE REFERENCES devices(id) ON DELETE CASCADE,
                    processor_name TEXT,
                    processor_brand TEXT,
                    process_node TEXT,
                    cpu_cores INTEGER,
                    gpu_name TEXT,
                    antutu_score INTEGER,
                    geekbench_single INTEGER,
                    geekbench_multi INTEGER,
                    ram_gb INTEGER,
                    storage_gb INTEGER,
                    storage_type TEXT,
                    display_size_inch REAL,
                    display_resolution TEXT,
                    display_type TEXT,
                    refresh_rate_hz INTEGER,
                    peak_brightness_nit INTEGER,
                    protection TEXT,
                    camera_primary_mp INTEGER,
                    camera_ultra_mp INTEGER,
                    camera_tele_mp INTEGER,
                    camera_front_mp INTEGER,
                    camera_features TEXT NOT NULL DEFAULT '[]',
                    video_max_res TEXT,
                    battery_mah INTEGER,
                    charging_watt INTEGER,
                    wireless_watt INTEGER,
                    reverse_charging INTEGER DEFAULT 0,
                    five_g INTEGER NOT NULL DEFAULT 1,
                    five_g_bands_count INTEGER DEFAULT 0,
                    nfc INTEGER NOT NULL DEFAULT 1,
                    headphone_jack INTEGER DEFAULT 0,
                    os TEXT,
                    ui_layer TEXT,
                    guaranteed_updates INTEGER,
                    weight_grams REAL,
                    thickness_mm REAL,
                    ip_rating TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_scores (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL UNIQUE REFERENCES devices(id) ON DELETE CASCADE,
                    performance_score REAL DEFAULT 0,
                    camera_score REAL DEFAULT 0,
                    battery_score REAL DEFAULT 0,
                    display_score REAL DEFAULT 0,
                    value_score REAL DEFAULT 0,
                    build_score REAL DEFAULT 0,
                    software_score REAL DEFAULT 0,
                    overall_score REAL DEFAULT 0,
                    scored_by TEXT,
                    version INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_categories (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
                    manual_rank INTEGER,
                    auto_rank INTEGER,
                    rank_locked INTEGER NOT NULL DEFAULT 0,
                    justification TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                    UNIQUE(device_id, category_id)
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_pros_cons (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    type TEXT NOT NULL CHECK (type IN ('pro', 'con')),
                    description TEXT NOT NULL,
                    importance INTEGER NOT NULL DEFAULT 3,
                    display_order INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_features (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    feature_name TEXT NOT NULL,
                    feature_value TEXT NOT NULL,
                    icon TEXT,
                    display_order INTEGER NOT NULL DEFAULT 0
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_ussd_codes (
                    id TEXT PRIMARY KEY,
                    device_id TEXT REFERENCES devices(id) ON DELETE CASCADE,
                    code TEXT NOT NULL,
                    description TEXT,
                    category TEXT,
                    is_universal INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS site_settings (
                    id TEXT PRIMARY KEY,
                    key TEXT NOT NULL UNIQUE,
                    value TEXT NOT NULL DEFAULT '{}',
                    description TEXT,
                    is_public INTEGER NOT NULL DEFAULT 1,
                    version INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS recommendation_rules (
                    id TEXT PRIMARY KEY,
                    rule_name TEXT NOT NULL,
                    category_id TEXT REFERENCES categories(id),
                    priority TEXT,
                    weight_perf REAL DEFAULT 0.2,
                    weight_camera REAL DEFAULT 0.2,
                    weight_battery REAL DEFAULT 0.2,
                    weight_display REAL DEFAULT 0.2,
                    weight_value REAL DEFAULT 0.2,
                    weight_build REAL DEFAULT 0.0,
                    weight_software REAL DEFAULT 0.0,
                    persona TEXT,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT,
                    email TEXT UNIQUE,
                    avatar_url TEXT,
                    role TEXT NOT NULL DEFAULT 'customer',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    is_verified INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    last_login_at TEXT
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS reviews (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    user_id TEXT,
                    rating INTEGER NOT NULL,
                    title TEXT,
                    review_text TEXT,
                    verified_owner INTEGER NOT NULL DEFAULT 1,
                    helpful_votes INTEGER NOT NULL DEFAULT 0,
                    is_approved INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS audit_log (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    actor_label TEXT,
                    action TEXT NOT NULL,
                    target_type TEXT,
                    target_id TEXT,
                    old_value TEXT,
                    new_value TEXT,
                    ip_address TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS price_alerts (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    user_id TEXT,
                    target_price REAL NOT NULL,
                    is_triggered INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS rate_limit_counters (
                    key TEXT PRIMARY KEY,
                    count INTEGER NOT NULL DEFAULT 0,
                    window_start REAL NOT NULL
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS shopkeeper_cards (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    short_code TEXT NOT NULL UNIQUE,
                    reason_summary TEXT,
                    avoid_summary TEXT,
                    budget_note TEXT,
                    view_count INTEGER NOT NULL DEFAULT 0,
                    expires_at TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS ai_chat_sessions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    session_token TEXT NOT NULL UNIQUE,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
                    is_active INTEGER NOT NULL DEFAULT 1
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS ai_chat_messages (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL REFERENCES ai_chat_sessions(id) ON DELETE CASCADE,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    referenced_device_ids TEXT,
                    tokens_used INTEGER,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS device_embeddings (
                    id TEXT PRIMARY KEY,
                    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
                    embedding TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS rag_knowledge_chunks (
                    id TEXT PRIMARY KEY,
                    source_type TEXT,
                    source_id TEXT,
                    chunk_text TEXT NOT NULL,
                    metadata TEXT,
                    embedding TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS user_profiles (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL UNIQUE,
                    current_device_id TEXT,
                    budget_min REAL NOT NULL DEFAULT 0,
                    budget_max REAL NOT NULL DEFAULT 999999,
                    primary_priority TEXT NOT NULL DEFAULT 'all-rounder',
                    secondary_priority TEXT,
                    preferred_os TEXT DEFAULT 'any',
                    preferred_brands TEXT,
                    onboarding_done INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS user_phone_history (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    device_id TEXT NOT NULL,
                    usage_years REAL,
                    review TEXT,
                    added_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS recommendations (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    device_id TEXT NOT NULL,
                    match_score REAL NOT NULL,
                    reason TEXT NOT NULL,
                    rank INTEGER NOT NULL,
                    engine_version TEXT NOT NULL DEFAULT 'v1',
                    is_ai_generated INTEGER NOT NULL DEFAULT 0,
                    expires_at TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    UNIQUE (user_id, device_id)
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS comparison_sessions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    device_ids TEXT NOT NULL,
                    winner_device_id TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                conn.execute("""
                CREATE TABLE IF NOT EXISTS user_query_embeddings (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    query_text TEXT NOT NULL,
                    embedding TEXT NOT NULL,
                    model_used TEXT NOT NULL DEFAULT 'text-embedding-3-small',
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """)

                # ── Triggers ─────────────────────────────────────────────
                conn.execute("""
                CREATE TRIGGER IF NOT EXISTS trg_device_scores_ai
                AFTER INSERT ON device_scores
                FOR EACH ROW
                BEGIN
                    UPDATE device_scores
                    SET overall_score = ROUND(
                        NEW.performance_score * 0.25 +
                        NEW.camera_score      * 0.20 +
                        NEW.battery_score     * 0.20 +
                        NEW.display_score     * 0.15 +
                        NEW.value_score       * 0.10 +
                        NEW.build_score       * 0.05 +
                        NEW.software_score    * 0.05,
                    2)
                    WHERE id = NEW.id;

                    UPDATE devices
                    SET overall_score = ROUND(
                        NEW.performance_score * 0.25 +
                        NEW.camera_score      * 0.20 +
                        NEW.battery_score     * 0.20 +
                        NEW.display_score     * 0.15 +
                        NEW.value_score       * 0.10 +
                        NEW.build_score       * 0.05 +
                        NEW.software_score    * 0.05,
                    2)
                    WHERE id = NEW.device_id;
                END;
                """)

                conn.execute("""
                CREATE TRIGGER IF NOT EXISTS trg_device_scores_au
                AFTER UPDATE OF performance_score, camera_score, battery_score, display_score, value_score, build_score, software_score ON device_scores
                FOR EACH ROW
                BEGIN
                    UPDATE device_scores
                    SET overall_score = ROUND(
                        NEW.performance_score * 0.25 +
                        NEW.camera_score      * 0.20 +
                        NEW.battery_score     * 0.20 +
                        NEW.display_score     * 0.15 +
                        NEW.value_score       * 0.10 +
                        NEW.build_score       * 0.05 +
                        NEW.software_score    * 0.05,
                    2)
                    WHERE id = NEW.id;

                    UPDATE devices
                    SET overall_score = ROUND(
                        NEW.performance_score * 0.25 +
                        NEW.camera_score      * 0.20 +
                        NEW.battery_score     * 0.20 +
                        NEW.display_score     * 0.15 +
                        NEW.value_score       * 0.10 +
                        NEW.build_score       * 0.05 +
                        NEW.software_score    * 0.05,
                    2)
                    WHERE id = NEW.device_id;
                END;
                """)

                # ── Views ────────────────────────────────────────────────
                conn.execute("DROP VIEW IF EXISTS vw_category_device_ranks;")
                conn.execute("""
                CREATE VIEW vw_category_device_ranks AS
                SELECT
                    dc.category_id,
                    c.name          AS category_name,
                    c.slug          AS category_slug,
                    dc.device_id,
                    d.name          AS device_name,
                    d.slug          AS device_slug,
                    d.price,
                    b.name          AS brand_name,
                    COALESCE(dc.manual_rank, 1) AS manual_rank,
                    dc.rank_locked,
                    COALESCE(
                        dc.auto_rank,
                        DENSE_RANK() OVER (
                            PARTITION BY dc.category_id
                            ORDER BY
                                CASE c.slug
                                    WHEN 'budget-killer'  THEN ds.value_score
                                    WHEN 'gaming-guru'    THEN ds.performance_score
                                    WHEN 'camera-champ'   THEN ds.camera_score
                                    WHEN 'battery-boss'   THEN ds.battery_score
                                    WHEN 'goat'           THEN ds.overall_score
                                    ELSE                       ds.overall_score
                                END DESC
                        )
                    ) AS auto_rank,
                    CASE c.slug
                        WHEN 'budget-killer'  THEN ds.value_score
                        WHEN 'gaming-guru'    THEN ds.performance_score
                        WHEN 'camera-champ'   THEN ds.camera_score
                        WHEN 'battery-boss'   THEN ds.battery_score
                        WHEN 'goat'           THEN ds.overall_score
                        ELSE                       ds.overall_score
                    END AS category_score,
                    ds.overall_score
                FROM device_categories dc
                JOIN categories c ON c.id = dc.category_id
                JOIN devices d ON d.id = dc.device_id
                LEFT JOIN brands b ON b.id = d.brand_id
                LEFT JOIN device_scores ds ON ds.device_id = dc.device_id
                WHERE d.is_active = 1;
                """)

                conn.execute("DROP VIEW IF EXISTS vw_category_device_counts;")
                conn.execute("""
                CREATE VIEW vw_category_device_counts AS
                SELECT
                    c.id AS category_id,
                    c.name,
                    c.slug,
                    COUNT(d.id) AS device_count
                FROM categories c
                LEFT JOIN device_categories dc ON c.id = dc.category_id
                LEFT JOIN devices d ON dc.device_id = d.id AND d.is_active = 1
                WHERE c.is_active = 1
                GROUP BY c.id;
                """)

                conn.execute("DROP VIEW IF EXISTS vw_brand_device_counts;")
                conn.execute("""
                CREATE VIEW vw_brand_device_counts AS
                SELECT
                    b.id AS brand_id,
                    b.name,
                    COUNT(d.id) AS device_count
                FROM brands b
                LEFT JOIN devices d ON b.id = d.brand_id AND d.is_active = 1
                WHERE b.is_active = 1
                GROUP BY b.id;
                """)

                # ── Seed Check & Population ───────────────────────────────
                brand_count = conn.execute("SELECT COUNT(*) FROM brands").fetchone()[0]
                if brand_count == 0:
                    logger.info("Local SQLite is empty; seeding initial demo catalog...")
                    self._seed_data(conn)
        finally:
            conn.close()

    def _seed_data(self, conn: sqlite3.Connection) -> None:
        # 1. Brands
        brand_map: Dict[str, str] = {}
        for b_id, name, country, logo in SEED_BRANDS:
            conn.execute(
                "INSERT INTO brands (id, name, country, logo_url, is_active) VALUES (?, ?, ?, ?, 1)",
                (b_id, name, country, logo),
            )
            brand_map[name] = b_id

        # 2. Categories
        for cat in SEED_CATEGORIES:
            conn.execute(
                """
                INSERT INTO categories (
                    id, name, slug, tagline, description, subtitle, icon, color_hex,
                    display_order, highlights, hero_video_url, cover_image_url, is_active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                cat,
            )

        # 3. Site Settings
        for setting in SEED_SETTINGS:
            conn.execute(
                "INSERT INTO site_settings (id, key, value, description, is_public) VALUES (?, ?, ?, ?, ?)",
                setting,
            )

        # 4. Rules
        for rule in SEED_RULES:
            conn.execute(
                """
                INSERT INTO recommendation_rules (
                    id, rule_name, category_id, priority, weight_perf, weight_camera,
                    weight_battery, weight_display, weight_value, weight_build, weight_software,
                    persona, is_active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rule,
            )

        # 5. Devices & Relations
        for dev in SEED_DEVICES:
            dev_id = dev["id"]
            brand_id = brand_map[dev["brand"]]
            colors_json = json.dumps(dev["colors"])
            gallery_json = json.dumps([dev["image_url"]])

            conn.execute(
                """
                INSERT INTO devices (
                    id, brand_id, name, slug, model_number, launch_date, price,
                    currency, image_url, gallery_urls, color_options, is_featured,
                    is_active, overall_score, version
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, 1, ?, 1)
                """,
                (
                    dev_id,
                    brand_id,
                    dev["name"],
                    dev["slug"],
                    dev["model_number"],
                    dev["launch_date"],
                    dev["price"],
                    dev["image_url"],
                    gallery_json,
                    colors_json,
                    dev["is_featured"],
                    dev["overall_score"],
                ),
            )

            # Specs
            sp = dev["specs"]
            cam_feats = json.dumps(sp.get("camera_features", []))
            conn.execute(
                """
                INSERT INTO device_specs (
                    id, device_id, processor_name, processor_brand, process_node, cpu_cores,
                    gpu_name, antutu_score, geekbench_single, geekbench_multi, ram_gb, storage_gb,
                    storage_type, display_size_inch, display_resolution, display_type,
                    refresh_rate_hz, peak_brightness_nit, protection, camera_primary_mp,
                    camera_ultra_mp, camera_tele_mp, camera_front_mp, camera_features,
                    video_max_res, battery_mah, charging_watt, wireless_watt, five_g, nfc,
                    os, ui_layer, guaranteed_updates, weight_grams, ip_rating
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                (
                    f"spec-{dev_id}",
                    dev_id,
                    sp.get("processor_name"),
                    sp.get("processor_brand"),
                    sp.get("process_node"),
                    sp.get("cpu_cores"),
                    sp.get("gpu_name"),
                    sp.get("antutu_score"),
                    sp.get("geekbench_single", 0),
                    sp.get("geekbench_multi", 0),
                    sp.get("ram_gb"),
                    sp.get("storage_gb"),
                    sp.get("storage_type"),
                    sp.get("display_size_inch"),
                    sp.get("display_resolution"),
                    sp.get("display_type"),
                    sp.get("refresh_rate_hz"),
                    sp.get("peak_brightness_nit"),
                    sp.get("protection"),
                    sp.get("camera_primary_mp"),
                    sp.get("camera_ultra_mp"),
                    sp.get("camera_tele_mp"),
                    sp.get("camera_front_mp"),
                    cam_feats,
                    sp.get("video_max_res"),
                    sp.get("battery_mah"),
                    sp.get("charging_watt"),
                    sp.get("wireless_watt", 0),
                    sp.get("five_g", 1),
                    sp.get("nfc", 1),
                    sp.get("os"),
                    sp.get("ui_layer"),
                    sp.get("guaranteed_updates"),
                    sp.get("weight_grams"),
                    sp.get("ip_rating"),
                ),
            )

            # Scores
            sc = dev["scores"]
            conn.execute(
                """
                INSERT INTO device_scores (
                    id, device_id, performance_score, camera_score, battery_score,
                    display_score, value_score, build_score, software_score, overall_score
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"score-{dev_id}",
                    dev_id,
                    sc.get("performance_score"),
                    sc.get("camera_score"),
                    sc.get("battery_score"),
                    sc.get("display_score"),
                    sc.get("value_score"),
                    sc.get("build_score"),
                    sc.get("software_score"),
                    sc.get("overall_score"),
                ),
            )

            # Pros and Cons
            for p_type, p_desc, p_imp, p_ord in dev.get("pros_cons", []):
                conn.execute(
                    """
                    INSERT INTO device_pros_cons (
                        id, device_id, type, description, importance, display_order
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (str(uuid.uuid4()), dev_id, p_type, p_desc, p_imp, p_ord),
                )

            # Ranks
            for cat_id, rank_num, just in dev.get("ranks", []):
                conn.execute(
                    """
                    INSERT INTO device_categories (
                        id, device_id, category_id, manual_rank, auto_rank, rank_locked, justification
                    ) VALUES (?, ?, ?, ?, ?, 1, ?)
                    """,
                    (str(uuid.uuid4()), dev_id, cat_id, rank_num, rank_num, just),
                )

        logger.info("Local SQLite seed populated successfully.")

        try:
            device_count = conn.execute("SELECT COUNT(*) FROM devices").fetchone()[0]
            if device_count < 20:
                scripts_dir = Path(__file__).resolve().parent.parent / "scripts"
                seeder_file = scripts_dir / "seed_smartphones.py"
                if seeder_file.exists():
                    import importlib.util
                    spec = importlib.util.spec_from_file_location("seed_smartphones", seeder_file)
                    if spec and spec.loader:
                        mod = importlib.util.module_from_spec(spec)
                        spec.loader.exec_module(mod)
                        if hasattr(mod, "run_seeder"):
                            mod.run_seeder()
        except Exception as exc:
            logger.debug("Automatic catalogue expansion deferred: %s", exc)

    # ── CRUD Operations ───────────────────────────────────────────────────────

    async def select(
        self,
        table: str,
        *,
        columns: str = "*",
        filters: Optional[Dict[str, str]] = None,
        order: Optional[str] = None,
        limit: Optional[int] = None,
        offset: Optional[int] = None,
        count: bool = False,
    ) -> LocalQueryResult:
        await self.ensure_initialized()
        return await asyncio.to_thread(
            self._select_sync,
            table,
            columns=columns,
            filters=filters,
            order=order,
            limit=limit,
            offset=offset,
            count=count,
        )

    async def select_one(self, table: str, **kwargs: Any) -> Optional[dict]:
        kwargs["limit"] = 1
        result = await self.select(table, **kwargs)
        return result.rows[0] if result.rows else None

    async def insert(
        self,
        table: str,
        rows: Any,
        *,
        columns: str = "*",
        upsert: bool = False,
        on_conflict: Optional[str] = None,
    ) -> List[dict]:
        await self.ensure_initialized()
        return await asyncio.to_thread(
            self._insert_sync,
            table,
            rows,
            columns=columns,
            upsert=upsert,
            on_conflict=on_conflict,
        )

    async def update(
        self,
        table: str,
        filters: Dict[str, str],
        values: dict,
        *,
        columns: str = "*",
    ) -> List[dict]:
        await self.ensure_initialized()
        return await asyncio.to_thread(
            self._update_sync,
            table,
            filters,
            values,
            columns=columns,
        )

    async def delete(self, table: str, filters: Dict[str, str]) -> List[dict]:
        await self.ensure_initialized()
        return await asyncio.to_thread(
            self._delete_sync,
            table,
            filters,
        )

    async def rpc(self, function: str, payload: Optional[dict] = None) -> Any:
        await self.ensure_initialized()
        return await asyncio.to_thread(
            self._rpc_sync,
            function,
            payload or {},
        )

    # ── Synchronous Query Implementations ────────────────────────────────────

    def _parse_filter(self, key: str, value: Any) -> Tuple[str, List[Any]]:
        # Skip PostgREST sub-resource modifier parameters like relation.order or relation.limit
        if key.endswith((".order", ".limit", ".offset", ".select")):
            return "1=1", []

        if isinstance(value, list):
            clauses = []
            all_params = []
            for item in value:
                c, p = self._parse_filter(key, str(item))
                clauses.append(c)
                all_params.extend(p)
            return " AND ".join(clauses) if clauses else "1=1", all_params

        params: List[Any] = []
        # Support "or=(...)"
        if key == "or":
            inner = value.strip("()")
            clauses = []
            for part in inner.split(","):
                part = part.strip()
                if ".ilike." in part:
                    f_name, term = part.split(".ilike.")
                    clean = term.replace("*", "%")
                    clauses.append(f"LOWER({f_name}) LIKE ?")
                    params.append(clean.lower())
                elif ".eq." in part:
                    f_name, val = part.split(".eq.")
                    clauses.append(f"{f_name} = ?")
                    params.append(val)
            if clauses:
                return f"({' OR '.join(clauses)})", params
            return "1=1", []

        col = key
        # Handle relation prefix e.g. "brands.id" or "brands.name"
        if "." in col:
            col_rel, col_field = col.split(".", 1)
            if col_rel == "brands":
                if value.startswith("eq."):
                    val = value[3:]
                    return "brand_id = ?", [val]
                if value.startswith("ilike."):
                    term = value[6:].replace("*", "%")
                    return "brand_id IN (SELECT id FROM brands WHERE LOWER(name) LIKE ?)", [term.lower()]
            if col_rel == "device_specs":
                sub_clause, sub_params = self._parse_filter(col_field, value)
                return f"devices.id IN (SELECT device_id FROM device_specs WHERE {sub_clause})", sub_params
            if col_rel == "device_scores":
                sub_clause, sub_params = self._parse_filter(col_field, value)
                return f"devices.id IN (SELECT device_id FROM device_scores WHERE {sub_clause})", sub_params

        if value.startswith("eq."):
            val = value[3:]
            if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                val = val[1:-1]
            return f"{col} = ?", [val]
        if value.startswith("neq."):
            val = value[4:]
            if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                val = val[1:-1]
            return f"{col} != ?", [val]
        if value in ("is.true", "eq.true"):
            return f"{col} = 1", []
        if value in ("is.false", "eq.false"):
            return f"{col} = 0", []
        if value.startswith("is."):
            target = value[3:]
            if target == "null":
                return f"{col} IS NULL", []
            if target == "not.null":
                return f"{col} IS NOT NULL", []
        if value.startswith("in.("):
            raw = value[4:-1]
            items = [item.strip().strip('"').strip("'") for item in raw.split(",") if item.strip()]
            if not items:
                return "1=0", []
            placeholders = ",".join("?" for _ in items)
            return f"{col} IN ({placeholders})", items
        if value.startswith("ilike."):
            term = value[6:].replace("*", "%")
            return f"LOWER({col}) LIKE ?", [term.lower()]
        if value.startswith("gte."):
            return f"{col} >= ?", [float(value[4:]) if "." in value[4:] else int(value[4:])]
        if value.startswith("gt."):
            return f"{col} > ?", [float(value[3:]) if "." in value[3:] else int(value[3:])]
        if value.startswith("lte."):
            return f"{col} <= ?", [float(value[4:]) if "." in value[4:] else int(value[4:])]
        if value.startswith("lt."):
            return f"{col} < ?", [float(value[3:]) if "." in value[3:] else int(value[3:])]

        return f"{col} = ?", [value]

    def _select_sync(
        self,
        table: str,
        *,
        columns: str = "*",
        filters: Optional[Dict[str, str]] = None,
        order: Optional[str] = None,
        limit: Optional[int] = None,
        offset: Optional[int] = None,
        count: bool = False,
    ) -> LocalQueryResult:
        conn = self._get_connection()
        try:
            where_clauses: List[str] = []
            where_params: List[Any] = []

            if filters:
                for k, v in filters.items():
                    clause, params = self._parse_filter(k, v)
                    where_clauses.append(clause)
                    where_params.extend(params)

            where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

            # Check total count if requested
            total_count: Optional[int] = None
            if count:
                count_sql = f"SELECT COUNT(*) FROM {table} {where_sql}"
                cur = conn.execute(count_sql, where_params)
                total_count = cur.fetchone()[0]

            # Parse order
            order_sql = ""
            if order:
                order_parts = []
                for o in order.split(","):
                    o = o.strip()
                    if o.endswith(".desc.nullslast"):
                        col = o[:-14]
                        order_parts.append(f"{col} DESC")
                    elif o.endswith(".desc"):
                        col = o[:-5]
                        order_parts.append(f"{col} DESC")
                    elif o.endswith(".asc"):
                        col = o[:-4]
                        order_parts.append(f"{col} ASC")
                    else:
                        order_parts.append(o)
                if order_parts:
                    # Clean up nested syntax like device_scores(overall_score)
                    cleaned_orders = []
                    for op in order_parts:
                        if "(" in op:
                            match = re.search(r"\((.*?)\)", op)
                            direction = "DESC" if "DESC" in op.upper() else "ASC"
                            if match:
                                cleaned_orders.append(f"{match.group(1)} {direction}")
                        else:
                            cleaned_orders.append(op)
                    order_sql = "ORDER BY " + ", ".join(cleaned_orders)

            limit_sql = ""
            if limit is not None:
                limit_sql = f"LIMIT {limit}"
                if offset:
                    limit_sql += f" OFFSET {offset}"

            # Simple query directly if no nested embeds in columns
            has_embeds = "(" in columns and table in ("devices", "device_categories", "reviews")

            base_cols = "*"
            if not has_embeds and columns != "*":
                # Clean simple projections
                simple_cols = [c.strip() for c in columns.split(",") if "(" not in c and ":" not in c]
                if simple_cols:
                    base_cols = ", ".join(simple_cols)

            query_sql = f"SELECT {base_cols} FROM {table} {where_sql} {order_sql} {limit_sql}"
            cursor = conn.execute(query_sql, where_params)
            raw_rows = [dict(row) for row in cursor.fetchall()]

            # Post-process rows: JSON decoding & nested relation hydration
            processed_rows: List[dict] = []
            for row in raw_rows:
                row = self._decode_json_fields(row)
                if has_embeds:
                    row = self._hydrate_relations(conn, table, row, columns)
                processed_rows.append(row)

            return LocalQueryResult(processed_rows, total=total_count)
        finally:
            conn.close()

    def _decode_json_fields(self, row: dict) -> dict:
        for json_key in (
            "gallery_urls",
            "color_options",
            "highlights",
            "camera_features",
            "extra",
            "value",
            "old_value",
            "new_value",
            "referenced_device_ids",
            "metadata",
        ):
            if json_key in row and isinstance(row[json_key], str):
                try:
                    row[json_key] = json.loads(row[json_key])
                except (ValueError, TypeError):
                    pass
        for bool_key in ("is_active", "is_featured", "is_public", "rank_locked", "five_g", "nfc", "headphone_jack"):
            if bool_key in row and isinstance(row[bool_key], (int, bool)):
                row[bool_key] = bool(row[bool_key])
        return row

    def _hydrate_relations(self, conn: sqlite3.Connection, table: str, row: dict, columns_spec: str) -> dict:
        """Attach related resource records if requested in columns."""
        if table == "devices":
            dev_id = row.get("id")

            # Brands relation
            if "brands" in columns_spec:
                brand_id = row.get("brand_id")
                if brand_id:
                    b_cur = conn.execute("SELECT id, name, logo_url, country, website_url FROM brands WHERE id = ?", (brand_id,))
                    b_row = b_cur.fetchone()
                    row["brands"] = dict(b_row) if b_row else None
                else:
                    row["brands"] = None

            # Device Specs
            if "device_specs" in columns_spec:
                s_cur = conn.execute("SELECT * FROM device_specs WHERE device_id = ?", (dev_id,))
                s_row = s_cur.fetchone()
                if s_row:
                    s_dict = dict(s_row)
                    row["device_specs"] = self._decode_json_fields(s_dict)
                else:
                    row["device_specs"] = None

            # Device Scores
            if "device_scores" in columns_spec:
                sc_cur = conn.execute("SELECT * FROM device_scores WHERE device_id = ?", (dev_id,))
                sc_row = sc_cur.fetchone()
                row["device_scores"] = dict(sc_row) if sc_row else None

            # Device Pros and Cons
            if "device_pros_cons" in columns_spec:
                pc_cur = conn.execute(
                    "SELECT id, type, description, importance, display_order FROM device_pros_cons WHERE device_id = ? ORDER BY display_order ASC",
                    (dev_id,),
                )
                row["device_pros_cons"] = [dict(r) for r in pc_cur.fetchall()]

            # Device Features
            if "device_features" in columns_spec:
                f_cur = conn.execute(
                    "SELECT id, feature_name, feature_value, icon, display_order FROM device_features WHERE device_id = ? ORDER BY display_order ASC",
                    (dev_id,),
                )
                row["device_features"] = [dict(r) for r in f_cur.fetchall()]

            # Device Categories
            if "device_categories" in columns_spec:
                dc_cur = conn.execute(
                    """
                    SELECT dc.id, dc.category_id, dc.manual_rank AS rank, dc.auto_rank, dc.rank_locked, dc.justification,
                           c.id AS c_id, c.name AS c_name, c.slug AS c_slug, c.icon AS c_icon, c.color_hex AS c_color_hex
                    FROM device_categories dc
                    JOIN categories c ON dc.category_id = c.id
                    WHERE dc.device_id = ?
                    ORDER BY dc.manual_rank ASC
                    """,
                    (dev_id,),
                )
                cat_list = []
                for dr in dc_cur.fetchall():
                    item = {
                        "id": dr["id"],
                        "category_id": dr["category_id"],
                        "rank": dr["rank"],
                        "auto_rank": dr["auto_rank"],
                        "rank_locked": bool(dr["rank_locked"]),
                        "justification": dr["justification"],
                        "category": {
                            "id": dr["c_id"],
                            "name": dr["c_name"],
                            "slug": dr["c_slug"],
                            "icon": dr["c_icon"],
                            "color_hex": dr["c_color_hex"],
                        },
                    }
                    cat_list.append(item)
                row["device_categories"] = cat_list

        elif table == "device_categories":
            if "categories" in columns_spec or "category:" in columns_spec:
                cat_id = row.get("category_id")
                c_cur = conn.execute("SELECT id, name, slug, icon, color_hex FROM categories WHERE id = ?", (cat_id,))
                c_row = c_cur.fetchone()
                row["category"] = dict(c_row) if c_row else None

        elif table == "reviews":
            if "author:users" in columns_spec or "users" in columns_spec:
                user_id = row.get("user_id")
                if user_id:
                    u_cur = conn.execute("SELECT id, name, avatar_url FROM users WHERE id = ?", (user_id,))
                    u_row = u_cur.fetchone()
                    row["author"] = dict(u_row) if u_row else {"id": user_id, "name": "Verified Buyer", "avatar_url": None}
                else:
                    row["author"] = {"id": "anonymous", "name": "Verified Buyer", "avatar_url": None}

        return row

    def _insert_sync(
        self,
        table: str,
        rows: Any,
        *,
        columns: str = "*",
        upsert: bool = False,
        on_conflict: Optional[str] = None,
    ) -> List[dict]:
        conn = self._get_connection()
        try:
            items = rows if isinstance(rows, list) else [rows]
            inserted_ids: List[str] = []

            table_info = conn.execute(f"PRAGMA table_info({table})").fetchall()
            valid_cols = {col["name"] for col in table_info}
            not_null_with_default = {
                col["name"] for col in table_info if col["notnull"] and col["dflt_value"] is not None
            }

            with conn:
                for item in items:
                    data = dict(item)
                    if "id" not in data or not data["id"]:
                        data["id"] = str(uuid.uuid4())
                    if table == "ai_chat_sessions" and ("session_token" not in data or not data["session_token"]):
                        data["session_token"] = uuid.uuid4().hex

                    filtered_data = {
                        k: v for k, v in data.items()
                        if k in valid_cols and not (v is None and k in not_null_with_default)
                    }
                    for k, v in list(filtered_data.items()):
                        if isinstance(v, (list, dict)):
                            filtered_data[k] = json.dumps(v)
                        elif isinstance(v, bool):
                            filtered_data[k] = 1 if v else 0

                    cols = list(filtered_data.keys())
                    placeholders = ", ".join("?" for _ in cols)
                    col_names = ", ".join(cols)
                    values = [filtered_data[c] for c in cols]

                    if upsert:
                        conflict_col = on_conflict or "id"
                        updates = ", ".join(f"{c} = excluded.{c}" for c in cols if c != conflict_col)
                        sql = f"""
                        INSERT INTO {table} ({col_names}) VALUES ({placeholders})
                        ON CONFLICT({conflict_col}) DO UPDATE SET {updates}
                        """
                    else:
                        sql = f"INSERT INTO {table} ({col_names}) VALUES ({placeholders})"

                    try:
                        conn.execute(sql, values)
                    except sqlite3.IntegrityError as e:
                        from core.db import DataAccessError
                        raise DataAccessError(409, f"unique_violation: {e}") from e
                    inserted_ids.append(data["id"])

            # Read back inserted rows
            if not inserted_ids:
                return []
            id_placeholders = ",".join("?" for _ in inserted_ids)
            cur = conn.execute(f"SELECT * FROM {table} WHERE id IN ({id_placeholders})", inserted_ids)
            return [self._decode_json_fields(dict(r)) for r in cur.fetchall()]
        finally:
            conn.close()

    def _update_sync(
        self,
        table: str,
        filters: Dict[str, str],
        values: dict,
        *,
        columns: str = "*",
    ) -> List[dict]:
        conn = self._get_connection()
        try:
            where_clauses: List[str] = []
            where_params: List[Any] = []
            for k, v in filters.items():
                clause, params = self._parse_filter(k, v)
                where_clauses.append(clause)
                where_params.extend(params)

            where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

            # Fetch matching IDs first to return representations
            cur = conn.execute(f"SELECT id FROM {table} {where_sql}", where_params)
            target_ids = [r["id"] for r in cur.fetchall()]
            if not target_ids:
                return []

            table_info = conn.execute(f"PRAGMA table_info({table})").fetchall()
            valid_cols = {col["name"] for col in table_info}

            updates: List[str] = []
            update_params: List[Any] = []
            clean_values = dict(values)

            # Auto-increment version if table has version
            if "version" in valid_cols:
                updates.append("version = version + 1")
            if "updated_at" in valid_cols:
                updates.append("updated_at = datetime('now')")

            for k, v in clean_values.items():
                if k not in valid_cols or k in ("id", "version", "updated_at", "created_at"):
                    continue
                if isinstance(v, (list, dict)):
                    v = json.dumps(v)
                elif isinstance(v, bool):
                    v = 1 if v else 0
                updates.append(f"{k} = ?")
                update_params.append(v)

            if not updates:
                # Nothing to update, return current representation
                id_placeholders = ",".join("?" for _ in target_ids)
                res_cur = conn.execute(f"SELECT * FROM {table} WHERE id IN ({id_placeholders})", target_ids)
                return [self._decode_json_fields(dict(r)) for r in res_cur.fetchall()]

            set_sql = ", ".join(updates)
            sql = f"UPDATE {table} SET {set_sql} {where_sql}"
            with conn:
                conn.execute(sql, update_params + where_params)

            # Return updated representations
            id_placeholders = ",".join("?" for _ in target_ids)
            res_cur = conn.execute(f"SELECT * FROM {table} WHERE id IN ({id_placeholders})", target_ids)
            return [self._decode_json_fields(dict(r)) for r in res_cur.fetchall()]
        finally:
            conn.close()

    def _delete_sync(self, table: str, filters: Dict[str, str]) -> List[dict]:
        conn = self._get_connection()
        try:
            where_clauses: List[str] = []
            where_params: List[Any] = []
            for k, v in filters.items():
                clause, params = self._parse_filter(k, v)
                where_clauses.append(clause)
                where_params.extend(params)

            where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

            cur = conn.execute(f"SELECT id FROM {table} {where_sql}", where_params)
            deleted_ids = [r["id"] for r in cur.fetchall()]
            if not deleted_ids:
                return []

            with conn:
                conn.execute(f"DELETE FROM {table} {where_sql}", where_params)

            return [{"id": d_id} for d_id in deleted_ids]
        finally:
            conn.close()

    def _rpc_sync(self, function: str, payload: dict) -> Any:
        conn = self._get_connection()
        try:
            if function == "fn_admin_stats":
                tables = [
                    "brands", "devices", "device_specs", "device_scores", "device_pros_cons",
                    "device_features", "device_ussd_codes", "categories", "device_categories",
                    "users", "reviews", "recommendation_rules", "price_alerts", "audit_log",
                ]
                counts: Dict[str, int] = {}
                for t in tables:
                    try:
                        cur = conn.execute(f"SELECT COUNT(*) FROM {t}")
                        counts[t] = cur.fetchone()[0]
                    except sqlite3.OperationalError:
                        counts[t] = 0
                return counts

            elif function == "fn_rerank_device":
                device_id = payload.get("p_device_id")
                category_id = payload.get("p_category_id")
                rank = payload.get("p_rank")
                justification = payload.get("p_justification")
                locked = 1 if payload.get("p_rank_locked") else 0

                with conn:
                    conn.execute(
                        """
                        INSERT INTO device_categories (id, device_id, category_id, manual_rank, auto_rank, rank_locked, justification)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(device_id, category_id) DO UPDATE SET
                            manual_rank = excluded.manual_rank,
                            auto_rank = excluded.auto_rank,
                            rank_locked = excluded.rank_locked,
                            justification = excluded.justification,
                            updated_at = datetime('now')
                        """,
                        (str(uuid.uuid4()), device_id, category_id, rank, rank, locked, justification),
                    )
                return {"status": "ok", "rank": rank}

            elif function == "fn_rerank_category_batch":
                category_id = payload.get("p_category_id")
                assignments = payload.get("p_assignments", [])
                with conn:
                    for item in assignments:
                        d_id = item.get("device_id")
                        r_num = item.get("rank")
                        conn.execute(
                            """
                            UPDATE device_categories
                            SET manual_rank = ?, auto_rank = ?, updated_at = datetime('now')
                            WHERE category_id = ? AND device_id = ?
                            """,
                            (r_num, r_num, category_id, d_id),
                        )
                return {"status": "ok", "count": len(assignments)}

            elif function == "fn_remove_category_member":
                category_id = payload.get("p_category_id")
                device_id = payload.get("p_device_id")
                with conn:
                    conn.execute(
                        "DELETE FROM device_categories WHERE category_id = ? AND device_id = ?",
                        (category_id, device_id),
                    )
                return {"status": "ok"}

            elif function == "fn_reviews_summary":
                device_id = payload.get("p_device_id")
                cur = conn.execute(
                    "SELECT COUNT(*) as count, AVG(rating) as average FROM reviews WHERE device_id = ? AND is_approved = 1",
                    (device_id,),
                )
                row = cur.fetchone()
                return {
                    "count": row["count"] if row else 0,
                    "average": round(float(row["average"]), 1) if row and row["average"] else 0.0,
                }

            elif function == "fn_vote_review_helpful":
                review_id = payload.get("p_review_id")
                with conn:
                    conn.execute("UPDATE reviews SET helpful_votes = helpful_votes + 1 WHERE id = ?", (review_id,))
                return {"status": "ok"}

            elif function == "fn_increment_card_view":
                return {"status": "ok", "views": 1}

            logger.warning("Unrecognized RPC function: %s", function)
            return {"status": "ok"}
        finally:
            conn.close()


sqlite_storage = SqliteStorage()
