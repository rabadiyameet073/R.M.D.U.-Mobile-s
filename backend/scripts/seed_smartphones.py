"""Ingestion and seeder script for RMDU Mobiles.

Parses:
- best-smartphones-india-105.md (105 recommendation placements across 5 categories & 6 budget tiers)
- rmdu-105-smartphones-full-details.md (66 unique device technical profiles)

Populates:
- brands
- categories
- devices
- device_specs
- device_scores
- device_categories (with manual_rank, auto_rank, justification, tier)
- device_pros_cons
"""

from __future__ import annotations

import json
from pathlib import Path
import re
import sqlite3

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = BASE_DIR / "backend" / "data" / "rmdu_local.db"
REC_FILE = BASE_DIR / "best-smartphones-india-105.md"
DETAILS_FILE = BASE_DIR / "rmdu-105-smartphones-full-details.md"

BRAND_METADATA = {
    "Samsung": {
        "country": "South Korea",
        "logo_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=800&auto=format&fit=crop&q=80",
    },
    "Apple": {
        "country": "United States",
        "logo_url": "https://images.unsplash.com/photo-1621768216002-5ac171876625?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800&auto=format&fit=crop&q=80",
    },
    "OnePlus": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=800&auto=format&fit=crop&q=80",
    },
    "Google": {
        "country": "United States",
        "logo_url": "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    },
    "Xiaomi": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    },
    "Redmi": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    },
    "Motorola": {
        "country": "United States",
        "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    },
    "Vivo": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    },
    "Realme": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    },
    "POCO": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=800&auto=format&fit=crop&q=80",
    },
    "iQOO": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=80",
    },
    "Nothing": {
        "country": "United Kingdom",
        "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    },
    "CMF": {
        "country": "United Kingdom",
        "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    },
    "OPPO": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    },
    "Tecno": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    },
    "Infinix": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=800&auto=format&fit=crop&q=80",
    },
    "Lava": {
        "country": "India",
        "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    },
    "Itel": {
        "country": "China",
        "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    },
    "AI+": {
        "country": "India",
        "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
        "default_img": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    },
}

FALLBACK_PRICES = {
    "Redmi 13C 5G": 9499.0,
    "realme 13+ 5G": 17999.0,
    "realme GT 7": 36999.0,
    "Samsung Galaxy M17 5G": 14999.0,
    "vivo V60": 34999.0,
    "OPPO Find X9 Ultra": 79999.0,
    "Lava Bold N1 Pro": 89999.0 if False else 8999.0,
}

FEATURED_SLUGS = {
    "samsung-galaxy-s26-ultra",
    "apple-iphone-18-pro-max",
    "oneplus-15",
    "iqoo-15",
    "vivo-x300-ultra",
    "motorola-signature",
    "cmf-phone-2-pro",
    "poco-x8-pro-max",
    "nothing-phone-4a-pro",
    "motorola-edge-70-fusion",
    "xiaomi-17-ultra",
    "oppo-find-x10-pro-max",
}

DEVICE_IMAGE_MAP = {
    "moto-g67-power-5g": "https://i.gadgets360cdn.com/large/moto_g67_power_1_1735301516716.jpg",
    "realme-p4x-5g": "https://static1.pocketlintimages.com/wordpress/wp-content/uploads/wm/2024/03/realme-p-series-5g-promo.jpg",
    "realme-p4-power-5g": "https://m.media-amazon.com/images/I/71Rbz8CqUgL._SX679_.jpg",
    "realme-p4s-5g": "https://m.media-amazon.com/images/I/71Rbz8CqUgL._SX679_.jpg",
    "vivo-v60e": "https://m.media-amazon.com/images/I/81iogWYVvBL._SX679_.jpg",
    "vivo-v60": "https://m.media-amazon.com/images/I/81iogWYVvBL._SX679_.jpg",
    "xiaomi-17-ultra": "https://i02.appmifile.com/mi-com-product/fly-birds/xiaomi-15-ultra/pc/gallery-1.png",
    "xiaomi-17": "https://i02.appmifile.com/mi-com-product/fly-birds/xiaomi-15-ultra/pc/gallery-1.png",
    "iqoo-15": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "iqoo-15r": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "iqoo-z10r-5g": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "iqoo-z11x-5g": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "oneplus-15": "https://image01.oneplus.net/ebp/202501/09/1-m00-65-b3-cpgm72beibsaiuygaao2laxszfs752.png",
    "oneplus-15r": "https://image01.oneplus.net/ebp/202501/09/1-m00-65-b3-cpgm72beibsaiuygaao2laxszfs752.png",
    "oneplus-nord-6": "https://image01.oneplus.net/ebp/202409/26/1-m00-5e-58-cpgm7mcuylqat2gqaawpd06okjw515.png",
    "oneplus-nord-5-5g": "https://image01.oneplus.net/ebp/202409/26/1-m00-5e-58-cpgm7mcuylqat2gqaawpd06okjw515.png",
    "poco-x7-5g": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "poco-x8-5g": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "poco-x8-pro-max": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "poco-f7-5g": "https://m.media-amazon.com/images/I/71RxOp16SQL._SX679_.jpg",
    "poco-x8-power-5g": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "infinix-gt-50-pro": "https://m.media-amazon.com/images/I/71b6TqVOdML._SX679_.jpg",
    "apple-iphone-18-pro-max": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800&auto=format&fit=crop&q=80",
    "samsung-galaxy-s26-ultra": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=800&auto=format&fit=crop&q=80",
    "samsung-galaxy-m17-5g": "https://m.media-amazon.com/images/I/81f43KRVFNL._SX679_.jpg",
    "cmf-phone-2-pro": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "nothing-phone-3a-lite": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "nothing-phone-4a-pro": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
}


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^\w\s-]", "", text.lower())
    slug = re.sub(r"[\s_]+", "-", cleaned).strip("-")
    return slug or "device"


def resolve_brand(name: str) -> str:
    lower = name.lower()
    if lower.startswith("moto") or "motorola" in lower:
        return "Motorola"
    if lower.startswith("redmi"):
        return "Redmi"
    if lower.startswith("realme"):
        return "Realme"
    if lower.startswith("poco"):
        return "POCO"
    if lower.startswith("iqoo"):
        return "iQOO"
    if lower.startswith("vivo"):
        return "Vivo"
    if lower.startswith("oppo"):
        return "OPPO"
    if lower.startswith("oneplus"):
        return "OnePlus"
    if lower.startswith("samsung") or "galaxy" in lower:
        return "Samsung"
    if lower.startswith("apple") or "iphone" in lower:
        return "Apple"
    if lower.startswith("google") or "pixel" in lower:
        return "Google"
    if lower.startswith("nothing"):
        return "Nothing"
    if lower.startswith("cmf"):
        return "CMF"
    if lower.startswith("tecno") or "pova" in lower:
        return "Tecno"
    if lower.startswith("infinix"):
        return "Infinix"
    if lower.startswith("lava"):
        return "Lava"
    if lower.startswith("itel"):
        return "Itel"
    if lower.startswith("ai+"):
        return "AI+"
    if lower.startswith("xiaomi"):
        return "Xiaomi"
    first = name.split()[0]
    return first.capitalize()


def parse_price(price_str: str, name: str) -> float:
    # Check for "k" notation like ₹30K, ₹20k, 30K
    k_match = re.search(r"₹?\s*([\d,]+)\s*[kK]", price_str)
    if k_match:
        val = float(k_match.group(1).replace(",", ""))
        return val * 1000.0 if val < 1000 else val

    nums = re.findall(r"₹([\d,]+)", price_str)
    if nums:
        val = float(nums[0].replace(",", ""))
        if val <= 100:
            return val * 1000.0
        return val
    if name in FALLBACK_PRICES:
        return FALLBACK_PRICES[name]
    # Check for budget references in text
    if "10,000" in price_str or "10K" in price_str:
        return 9999.0
    if "20,000" in price_str or "20K" in price_str:
        return 19999.0
    if "30,000" in price_str or "30K" in price_str:
        return 29999.0
    if "40,000" in price_str or "40K" in price_str:
        return 39999.0
    if "50,000" in price_str or "50K" in price_str:
        return 49999.0
    return 24999.0


def parse_specs(specs_text: str, name: str, brand: str) -> dict:
    specs = {
        "processor_name": None,
        "processor_brand": None,
        "process_node": "4nm",
        "cpu_cores": 8,
        "gpu_name": None,
        "antutu_score": 1000000,
        "geekbench_single": 1500,
        "geekbench_multi": 4500,
        "ram_gb": 8,
        "storage_gb": 256,
        "storage_type": "UFS 3.1",
        "display_size_inch": 6.7,
        "display_resolution": "2400x1080",
        "display_type": "AMOLED",
        "refresh_rate_hz": 120,
        "peak_brightness_nit": 2000,
        "protection": "Corning Gorilla Glass",
        "camera_primary_mp": 50.0,
        "camera_ultra_mp": 8.0,
        "camera_tele_mp": None,
        "camera_front_mp": 16.0,
        "camera_features": ["OIS", "Night Mode", "Portrait Mode", "4K Video"],
        "video_max_res": "4K@60fps",
        "battery_mah": 5000,
        "charging_watt": 67,
        "wireless_watt": 0,
        "five_g": 1,
        "nfc": 1,
        "os": "Android 15",
        "ui_layer": None,
        "guaranteed_updates": 3,
        "weight_grams": 195,
        "ip_rating": "IP68",
    }

    # 1. Processor
    parts = [p.strip() for p in specs_text.split(";") if p.strip()]
    if parts:
        specs["processor_name"] = parts[0]
        p_lower = parts[0].lower()
        if "snapdragon" in p_lower:
            specs["processor_brand"] = "Qualcomm"
            if "8 gen" in p_lower or "8 elite" in p_lower:
                specs["antutu_score"] = 2800000
                specs["geekbench_single"] = 3100
                specs["geekbench_multi"] = 9500
                specs["storage_type"] = "UFS 4.0"
            elif "7" in p_lower:
                specs["antutu_score"] = 850000
                specs["geekbench_single"] = 1100
                specs["geekbench_multi"] = 3300
            else:
                specs["antutu_score"] = 550000
        elif "dimensity" in p_lower:
            specs["processor_brand"] = "MediaTek"
            if "9" in p_lower:
                specs["antutu_score"] = 2700000
                specs["geekbench_single"] = 2900
                specs["geekbench_multi"] = 9200
                specs["storage_type"] = "UFS 4.0"
            elif "8" in p_lower or "7" in p_lower:
                specs["antutu_score"] = 900000
            else:
                specs["antutu_score"] = 500000
        elif "apple" in p_lower or "a1" in p_lower or "a2" in p_lower:
            specs["processor_brand"] = "Apple"
            specs["antutu_score"] = 2600000
            specs["storage_type"] = "NVMe"
            specs["os"] = "iOS 18"
            specs["cpu_cores"] = 6
        elif "tensor" in p_lower:
            specs["processor_brand"] = "Google"
            specs["antutu_score"] = 1400000
        elif "unisoc" in p_lower:
            specs["processor_brand"] = "Unisoc"
            specs["antutu_score"] = 380000
            specs["cpu_cores"] = 8
            specs["storage_type"] = "eMMC 5.1"
        else:
            specs["processor_brand"] = brand

    # 2. Display
    disp_m = re.search(r"([\d.]+)-inch\s+([^;,]+)", specs_text, re.I)
    if disp_m:
        specs["display_size_inch"] = float(disp_m.group(1))
        dtype = disp_m.group(2).strip()
        specs["display_type"] = dtype
        if "1.5K" in dtype:
            specs["display_resolution"] = "2712x1220"
        elif "2K" in dtype or "QHD" in dtype or "Super HD" in dtype:
            specs["display_resolution"] = "3120x1440"
        elif "HD+" in dtype and "FHD" not in dtype:
            specs["display_resolution"] = "1612x720"
        else:
            specs["display_resolution"] = "2400x1080"

    hz_m = re.search(r"(\d+)\s*Hz", specs_text, re.I)
    if hz_m:
        specs["refresh_rate_hz"] = int(hz_m.group(1))

    # 3. Battery & Charging
    bat_m = re.search(r"([\d,]+)\s*mAh", specs_text, re.I)
    if bat_m:
        specs["battery_mah"] = int(bat_m.group(1).replace(",", ""))

    charge_m = re.search(r"(\d+)\s*W", specs_text, re.I)
    if charge_m:
        specs["charging_watt"] = int(charge_m.group(1))

    # 4. IP Rating
    ip_m = re.search(r"\b(IP\d{2}(?:/IP\d{2})?)\b", specs_text)
    if ip_m:
        specs["ip_rating"] = ip_m.group(1)

    # 5. OS
    os_m = re.search(r"(Android\s+\d+|iOS\s+\d+|Nothing OS[^;,]*|OxygenOS[^;,]*|One UI[^;,]*)", specs_text, re.I)
    if os_m:
        specs["os"] = os_m.group(1).strip()

    # 6. Cameras
    rear_m = re.search(r"(\d+)MP(?:\s*\+\s*(\d+)MP)?(?:\s*\+\s*(\d+)MP)?(?:\s*\+\s*(\d+)MP)?\s*rear", specs_text, re.I)
    if rear_m:
        specs["camera_primary_mp"] = float(rear_m.group(1))
        if rear_m.group(2):
            specs["camera_ultra_mp"] = float(rear_m.group(2))
        if rear_m.group(3):
            specs["camera_tele_mp"] = float(rear_m.group(3))
    else:
        # single primary or main
        p_cam = re.search(r"(\d+)MP\s*(?:main|primary)", specs_text, re.I)
        if p_cam:
            specs["camera_primary_mp"] = float(p_cam.group(1))

    front_m = re.search(r"(\d+)MP\s*(?:front|selfie)", specs_text, re.I)
    if front_m:
        specs["camera_front_mp"] = float(front_m.group(1))

    # 7. RAM & Storage
    ram_m = re.search(r"(\d+)/(\d+)GB", specs_text)
    if ram_m:
        specs["ram_gb"] = int(ram_m.group(1))
        specs["storage_gb"] = int(ram_m.group(2))
    elif "12GB" in specs_text or "12/512GB" in specs_text:
        specs["ram_gb"] = 12
        specs["storage_gb"] = 256
    elif "16GB" in specs_text or "16/512GB" in specs_text:
        specs["ram_gb"] = 16
        specs["storage_gb"] = 512

    # 5G
    specs["five_g"] = 0 if "4G" in name else 1

    return specs


def compute_scores(name: str, brand: str, price: float, specs: dict, category_names: list[str]) -> dict:
    # Base baseline scores
    perf = 70.0
    cam = 70.0
    bat = 75.0
    disp = 72.0
    val = 80.0
    bld = 75.0
    soft = 78.0

    # Adjust based on price
    if price >= 80000:
        perf = 95.0
        cam = 96.0
        disp = 96.0
        bld = 96.0
        val = 74.0
    elif price >= 50000:
        perf = 92.0
        cam = 92.0
        disp = 93.0
        bld = 92.0
        val = 82.0
    elif price >= 30000:
        perf = 86.0
        cam = 86.0
        disp = 88.0
        bld = 85.0
        val = 88.0
    elif price >= 20000:
        perf = 80.0
        cam = 81.0
        disp = 84.0
        bld = 82.0
        val = 90.0
    elif price >= 10000:
        perf = 74.0
        cam = 75.0
        disp = 78.0
        bld = 78.0
        val = 92.0
    else:
        perf = 68.0
        cam = 68.0
        disp = 72.0
        bld = 72.0
        val = 94.0

    # Boost based on categories phone was selected for
    for cat in category_names:
        c_low = cat.lower()
        if "gaming" in c_low:
            perf = min(99.0, perf + 5.0)
            disp = min(99.0, disp + 3.0)
        if "camera" in c_low:
            cam = min(99.0, cam + 6.0)
        if "battery" in c_low:
            bat = min(99.0, bat + 8.0)
        if "budget" in c_low:
            val = min(99.0, val + 4.0)
        if "goat" in c_low:
            perf = min(99.0, perf + 3.0)
            cam = min(99.0, cam + 3.0)
            bld = min(99.0, bld + 4.0)

    # Battery boost from specs
    if specs.get("battery_mah", 5000) >= 7000:
        bat = min(99.0, bat + 6.0)
    elif specs.get("battery_mah", 5000) >= 6000:
        bat = min(99.0, bat + 3.0)

    if specs.get("charging_watt", 33) >= 80:
        bat = min(99.0, bat + 2.0)

    # Brand software polish
    if brand in ("Apple", "Google", "Samsung"):
        soft = min(98.0, soft + 10.0)
    elif brand in ("Nothing", "OnePlus", "Motorola"):
        soft = min(96.0, soft + 6.0)

    overall = round((perf * 0.22 + cam * 0.22 + bat * 0.18 + disp * 0.14 + val * 0.10 + bld * 0.08 + soft * 0.06), 1)

    return {
        "performance_score": round(perf, 1),
        "camera_score": round(cam, 1),
        "battery_score": round(bat, 1),
        "display_score": round(disp, 1),
        "value_score": round(val, 1),
        "build_score": round(bld, 1),
        "software_score": round(soft, 1),
        "overall_score": overall,
    }


def parse_pros_cons(specs_text: str, val_note: str, name: str) -> list[tuple[str, str, int, int]]:
    pros_cons = []
    order = 1

    # Extract pros from specs
    if "144Hz" in specs_text or "120Hz" in specs_text:
        pros_cons.append(("pro", f"Fluid {specs_text.split('Hz')[0].split()[-1]}Hz display for ultra-smooth gaming and scrolling", 4, order))
        order += 1

    bat_m = re.search(r"([\d,]+)\s*mAh", specs_text)
    if bat_m:
        mah = int(bat_m.group(1).replace(",", ""))
        if mah >= 6000:
            pros_cons.append(("pro", f"Massive {mah}mAh battery provides multi-day endurance under demanding workflows", 5, order))
            order += 1

    charge_m = re.search(r"(\d+)\s*W", specs_text)
    if charge_m and int(charge_m.group(1)) >= 60:
        pros_cons.append(("pro", f"Rapid {charge_m.group(1)}W charging minimizes downtime with swift refills", 4, order))
        order += 1

    if "IP68" in specs_text or "IP69" in specs_text:
        pros_cons.append(("pro", "Top-tier IP68/IP69 dust and water resistance for all-weather durability", 4, order))
        order += 1

    # Add con from validation note or spec limitations
    if val_note and val_note != "None":
        clean_note = val_note.strip()
        if "MISMATCH" in clean_note:
            pros_cons.append(("con", clean_note, 3, order))
            order += 1
        elif "Check" in clean_note or "verify" in clean_note:
            pros_cons.append(("con", clean_note, 3, order))
            order += 1
        else:
            pros_cons.append(("con", clean_note, 3, order))
            order += 1
    else:
        pros_cons.append(("con", "Market listing prices fluctuate across bank offers and seasonal sales", 3, order))

    return pros_cons


def run_seeder():
    print(f"Connecting to {DB_PATH}...")
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("PRAGMA foreign_keys = OFF;")

    rec_content = REC_FILE.read_text(encoding="utf-8")
    details_content = DETAILS_FILE.read_text(encoding="utf-8")

    # 1. Parse categories and placements
    cat_slug_map = {
        "Budget Killer": "budget-killer",
        "Gaming Guru": "gaming-guru",
        "Camera Champ": "camera-champ",
        "Battery Boss": "battery-boss",
        "G.O.A.T": "goat",
    }
    cat_id_map = {name: f"cat-{slug}" for name, slug in cat_slug_map.items()}

    cat_blocks = re.split(r"^##\s+Category\s+\d+:\s+", rec_content, flags=re.M)[1:]
    placements: dict[str, list[dict]] = {}

    for cat_block in cat_blocks:
        cat_name = cat_block.split("\n")[0].strip()
        cat_id = cat_id_map.get(cat_name, f"cat-{slugify(cat_name)}")
        tiers = re.split(r"^###\s+", cat_block, flags=re.M)[1:]
        overall_rank = 1
        for tier_block in tiers:
            lines = tier_block.strip().split("\n")
            tier_name = lines[0].strip()
            for line in lines[1:]:
                m = re.match(r"^(\d+)\.\s+(.+)$", line.strip())
                if m:
                    tier_rank = int(m.group(1))
                    dev_name = m.group(2).strip()
                    placements.setdefault(dev_name, []).append({
                        "category_id": cat_id,
                        "category_name": cat_name,
                        "tier": tier_name,
                        "tier_rank": tier_rank,
                        "overall_rank": overall_rank,
                    })
                    overall_rank += 1

    print(f"Parsed {len(placements)} placement phones from {REC_FILE.name}")

    # 2. Parse 66 device details
    detail_sections = re.split(r"\n## (\d+)\.\s+", details_content)
    parsed_devices = []

    for i in range(1, len(detail_sections), 2):
        num = int(detail_sections[i])
        body = detail_sections[i + 1]
        name = body.split("\n")[0].strip()

        appears_m = re.search(r"\*\*Appears in:\*\*\s*(.+)", body)
        appears_in = appears_m.group(1).strip() if appears_m else ""

        price_m = re.search(r"\*\*India price snapshot:\*\*\s*(.+)", body)
        price_str = price_m.group(1).strip() if price_m else ""

        avail_m = re.search(r"\*\*Availability snapshot:\*\*\s*(.+)", body)
        avail_str = avail_m.group(1).strip() if avail_m else ""

        specs_m = re.search(r"\*\*Key specifications\*\*\s*\n\n([^\n]+)", body)
        specs_str = specs_m.group(1).strip() if specs_m else ""

        val_m = re.search(r"\*\*Validation note:\*\*\s*(.+)", body)
        val_str = val_m.group(1).strip() if val_m else ""

        amazon_m = re.search(r"\[Amazon India search\]\(([^)]+)\)", body)
        amazon_url = amazon_m.group(1) if amazon_m else None

        flipkart_m = re.search(r"\[Flipkart search\]\(([^)]+)\)", body)
        flipkart_url = flipkart_m.group(1) if flipkart_m else None

        spec_m = re.search(r"\[Specification / source page\]\(([^)]+)\)", body)
        spec_url = spec_m.group(1) if spec_m else None

        img_m = re.search(r"\[Image gallery / image search\]\(([^)]+)\)", body)
        img_url = img_m.group(1) if img_m else None

        brand = resolve_brand(name)
        price = parse_price(price_str, name)
        slug = slugify(name)
        dev_id = f"dev-{slug}"

        # If phone was not in best-smartphones-india-105.md placements (e.g. Infinix GT 50 Pro)
        # add from appears_in
        if name not in placements and appears_in:
            for piece in appears_in.split(";"):
                piece = piece.strip()
                if "—" in piece:
                    cname, tname = [p.strip() for p in piece.split("—", 1)]
                    cid = cat_id_map.get(cname, f"cat-{slugify(cname)}")
                    placements.setdefault(name, []).append({
                        "category_id": cid,
                        "category_name": cname,
                        "tier": tname,
                        "tier_rank": 7,
                        "overall_rank": 22,
                    })

        dev_placements = placements.get(name, [])
        cat_names = [p["category_name"] for p in dev_placements]
        specs = parse_specs(specs_str, name, brand)
        scores = compute_scores(name, brand, price, specs, cat_names)
        pros_cons = parse_pros_cons(specs_str, val_str, name)

        b_meta = BRAND_METADATA.get(brand, BRAND_METADATA["Samsung"])
        image_url = DEVICE_IMAGE_MAP.get(slug, b_meta["default_img"])

        extra = {
            "source_number": num,
            "india_price_snapshot": price_str,
            "availability_snapshot": avail_str,
            "validation_note": val_str,
            "amazon_search_url": amazon_url,
            "flipkart_search_url": flipkart_url,
            "official_spec_url": spec_url,
            "image_gallery_search_url": img_url,
            "categories": [p["category_id"] for p in dev_placements],
            "category_slugs": [p["category_id"].replace("cat-", "") for p in dev_placements],
            "category_names": cat_names,
            "budget_tiers": [p["tier"] for p in dev_placements],
            "placements": dev_placements,
            "recommendation_count": len(dev_placements),
        }

        is_featured = 1 if (slug in FEATURED_SLUGS or scores["overall_score"] >= 93.0 or num in (1, 4, 7, 10, 16, 26, 31, 35, 41, 46, 50, 56, 61, 66)) else 0

        parsed_devices.append({
            "id": dev_id,
            "name": name,
            "slug": slug,
            "brand": brand,
            "price": price,
            "image_url": image_url,
            "is_featured": is_featured,
            "overall_score": scores["overall_score"],
            "extra": json.dumps(extra),
            "specs": specs,
            "scores": scores,
            "pros_cons": pros_cons,
            "placements": dev_placements,
        })

    print(f"Parsed {len(parsed_devices)} devices from {DETAILS_FILE.name}")

    with conn:
        # 3. Ensure Brands exist
        print("Ensuring brands...")
        for b_name, b_info in BRAND_METADATA.items():
            b_id = f"brand-{slugify(b_name)}"
            conn.execute(
                """
                INSERT INTO brands (id, name, country, logo_url, is_active)
                VALUES (?, ?, ?, ?, 1)
                ON CONFLICT(name) DO UPDATE SET
                    country = excluded.country,
                    logo_url = excluded.logo_url
                """,
                (b_id, b_name, b_info["country"], b_info["logo_url"]),
            )

        # Get brand id lookup
        brand_rows = conn.execute("SELECT id, name FROM brands").fetchall()
        brand_id_by_name = {r[1]: r[0] for r in brand_rows}

        # 4. Insert / Update Devices
        print(f"Upserting {len(parsed_devices)} devices...")
        for d in parsed_devices:
            b_id = brand_id_by_name.get(d["brand"])
            if not b_id:
                b_id = f"brand-{slugify(d['brand'])}"
                conn.execute(
                    "INSERT OR IGNORE INTO brands (id, name, is_active) VALUES (?, ?, 1)",
                    (b_id, d["brand"]),
                )
                brand_id_by_name[d["brand"]] = b_id

            conn.execute(
                """
                INSERT INTO devices (
                    id, brand_id, name, slug, price, currency,
                    image_url, gallery_urls, color_options,
                    is_featured, is_active, overall_score, extra, version
                ) VALUES (?, ?, ?, ?, ?, 'INR', ?, '[]', '[]', ?, 1, ?, ?, 1)
                ON CONFLICT(id) DO UPDATE SET
                    brand_id = excluded.brand_id,
                    name = excluded.name,
                    slug = excluded.slug,
                    price = excluded.price,
                    image_url = excluded.image_url,
                    is_featured = excluded.is_featured,
                    is_active = 1,
                    overall_score = excluded.overall_score,
                    extra = excluded.extra,
                    updated_at = datetime('now')
                """,
                (
                    d["id"],
                    b_id,
                    d["name"],
                    d["slug"],
                    d["price"],
                    d["image_url"],
                    d["is_featured"],
                    d["overall_score"],
                    d["extra"],
                ),
            )

            # Specs
            sp = d["specs"]
            conn.execute(
                """
                INSERT INTO device_specs (
                    id, device_id, processor_name, processor_brand, process_node,
                    cpu_cores, gpu_name, antutu_score, geekbench_single, geekbench_multi,
                    ram_gb, storage_gb, storage_type, display_size_inch, display_resolution,
                    display_type, refresh_rate_hz, peak_brightness_nit, protection,
                    camera_primary_mp, camera_ultra_mp, camera_tele_mp, camera_front_mp,
                    camera_features, video_max_res, battery_mah, charging_watt,
                    five_g, nfc, os, ip_rating
                ) VALUES (
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?,
                    ?, ?, ?, ?,
                    ?, ?, ?, ?,
                    ?, ?, ?, ?
                )
                ON CONFLICT(device_id) DO UPDATE SET
                    processor_name = excluded.processor_name,
                    processor_brand = excluded.processor_brand,
                    antutu_score = excluded.antutu_score,
                    ram_gb = excluded.ram_gb,
                    storage_gb = excluded.storage_gb,
                    display_size_inch = excluded.display_size_inch,
                    display_type = excluded.display_type,
                    refresh_rate_hz = excluded.refresh_rate_hz,
                    camera_primary_mp = excluded.camera_primary_mp,
                    camera_front_mp = excluded.camera_front_mp,
                    battery_mah = excluded.battery_mah,
                    charging_watt = excluded.charging_watt,
                    five_g = excluded.five_g,
                    os = excluded.os,
                    ip_rating = excluded.ip_rating,
                    updated_at = datetime('now')
                """,
                (
                    f"spec-{d['id']}",
                    d["id"],
                    sp["processor_name"],
                    sp["processor_brand"],
                    sp["process_node"],
                    sp["cpu_cores"],
                    sp["gpu_name"],
                    sp["antutu_score"],
                    sp["geekbench_single"],
                    sp["geekbench_multi"],
                    sp["ram_gb"],
                    sp["storage_gb"],
                    sp["storage_type"],
                    sp["display_size_inch"],
                    sp["display_resolution"],
                    sp["display_type"],
                    sp["refresh_rate_hz"],
                    sp["peak_brightness_nit"],
                    sp["protection"],
                    sp["camera_primary_mp"],
                    sp["camera_ultra_mp"],
                    sp["camera_tele_mp"],
                    sp["camera_front_mp"],
                    json.dumps(sp["camera_features"]),
                    sp["video_max_res"],
                    sp["battery_mah"],
                    sp["charging_watt"],
                    sp["five_g"],
                    sp["nfc"],
                    sp["os"],
                    sp["ip_rating"],
                ),
            )

            # Scores
            sc = d["scores"]
            conn.execute(
                """
                INSERT INTO device_scores (
                    id, device_id, performance_score, camera_score, battery_score,
                    display_score, value_score, build_score, software_score,
                    overall_score, scored_by, version
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RMDU Editor Benchmarks', 1)
                ON CONFLICT(device_id) DO UPDATE SET
                    performance_score = excluded.performance_score,
                    camera_score = excluded.camera_score,
                    battery_score = excluded.battery_score,
                    display_score = excluded.display_score,
                    value_score = excluded.value_score,
                    build_score = excluded.build_score,
                    software_score = excluded.software_score,
                    overall_score = excluded.overall_score,
                    updated_at = datetime('now')
                """,
                (
                    f"score-{d['id']}",
                    d["id"],
                    sc["performance_score"],
                    sc["camera_score"],
                    sc["battery_score"],
                    sc["display_score"],
                    sc["value_score"],
                    sc["build_score"],
                    sc["software_score"],
                    sc["overall_score"],
                ),
            )

            # Pros & Cons
            conn.execute("DELETE FROM device_pros_cons WHERE device_id = ?", (d["id"],))
            for item_type, desc, imp, ord_val in d["pros_cons"]:
                conn.execute(
                    """
                    INSERT INTO device_pros_cons (id, device_id, type, description, importance, display_order)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (f"pc-{d['id']}-{ord_val}", d["id"], item_type, desc, imp, ord_val),
                )

            # Category memberships / ranks
            for pl in d["placements"]:
                justification = f"{pl['tier']} — Rank #{pl['tier_rank']} in {pl['category_name']}."
                conn.execute(
                    """
                    INSERT INTO device_categories (
                        id, device_id, category_id, manual_rank, auto_rank, rank_locked, justification
                    ) VALUES (?, ?, ?, ?, ?, 1, ?)
                    ON CONFLICT(device_id, category_id) DO UPDATE SET
                        manual_rank = excluded.manual_rank,
                        auto_rank = excluded.auto_rank,
                        justification = excluded.justification,
                        updated_at = datetime('now')
                    """,
                    (
                        f"dc-{d['id']}-{pl['category_id']}",
                        d["id"],
                        pl["category_id"],
                        pl["overall_rank"],
                        pl["overall_rank"],
                        justification,
                    ),
                )

    conn.execute("PRAGMA foreign_keys = ON;")
    conn.close()

    # Verify counts
    conn = sqlite3.connect(str(DB_PATH))
    total_devs = conn.execute("SELECT COUNT(*) FROM devices").fetchone()[0]
    total_ranks = conn.execute("SELECT COUNT(*) FROM device_categories").fetchone()[0]
    total_brands = conn.execute("SELECT COUNT(*) FROM brands").fetchone()[0]
    total_specs = conn.execute("SELECT COUNT(*) FROM device_specs").fetchone()[0]
    print("✅ Seeding Complete!")
    print(f"Total devices in DB: {total_devs}")
    print(f"Total category placements in DB: {total_ranks}")
    print(f"Total brands in DB: {total_brands}")
    print(f"Total specs rows in DB: {total_specs}")


if __name__ == "__main__":
    run_seeder()
