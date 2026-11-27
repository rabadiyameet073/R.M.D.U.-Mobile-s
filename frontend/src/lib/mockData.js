/**
 * High-fidelity fallback catalog and mock state for RMDU Mobiles.
 * Auto-synchronized from SQLite 105 recommendations database.
 */

export const CATEGORIES = [
  {
    "id": "cat-budget-killer",
    "name": "Budget Killer",
    "slug": "budget-killer",
    "description": "Best value picks under tight budgets with balanced real-world performance.",
    "subtitle": "Best value picks under tight budgets with balanced real-world performance.",
    "icon": "\ud83d\udcb8",
    "color_hex": "#22C55E",
    "hero_video_url": "/media/budgetkiller.mp4",
    "cover_image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&auto=format&fit=crop&q=80",
    "device_count": 24
  },
  {
    "id": "cat-gaming-guru",
    "name": "Gaming Guru",
    "slug": "gaming-guru",
    "description": "High FPS, thermal control, and low-latency touch for competitive play.",
    "subtitle": "High FPS consistency, thermal control, and low-latency touch for competitive play.",
    "icon": "\ud83c\udfae",
    "color_hex": "#8B5CF6",
    "hero_video_url": "/media/gaming guru.mp4",
    "cover_image_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=80",
    "device_count": 24
  },
  {
    "id": "cat-camera-champ",
    "name": "Camera Champ",
    "slug": "camera-champ",
    "description": "Balanced photography systems with true-to-life color and dynamic range.",
    "subtitle": "Balanced photography systems with true-to-life color, dynamic range, and detail.",
    "icon": "\ud83d\udcf8",
    "color_hex": "#EC4899",
    "hero_video_url": "/media/camera.mp4",
    "cover_image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80",
    "device_count": 24
  },
  {
    "id": "cat-battery-boss",
    "name": "Battery Boss",
    "slug": "battery-boss",
    "description": "Endurance-focused devices made for heavy users and all-day confidence.",
    "subtitle": "Endurance-focused devices made for heavy users and all-day confidence.",
    "icon": "\ud83d\udd0b",
    "color_hex": "#F59E0B",
    "hero_video_url": "/media/battry.mp4",
    "cover_image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80",
    "device_count": 23
  },
  {
    "id": "cat-goat",
    "name": "GOAT",
    "slug": "goat",
    "description": "Flagship-grade excellence with no compromise across performance, camera, and build.",
    "subtitle": "Flagship-grade excellence with no compromise across performance, camera, and build.",
    "icon": "\ud83d\udc10",
    "color_hex": "#EF4444",
    "hero_video_url": "/media/goat.mp4",
    "cover_image_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80",
    "device_count": 23
  }
];

export const BRANDS = [
  {
    "id": "samsung-uuid-0001",
    "name": "Samsung",
    "country": "South Korea",
    "logo_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80",
    "device_count": 3
  },
  {
    "id": "apple-uuid-0002",
    "name": "Apple",
    "country": "United States",
    "logo_url": "https://images.unsplash.com/photo-1621768216002-5ac171876625?w=400&auto=format&fit=crop&q=80",
    "device_count": 2
  },
  {
    "id": "oneplus-uuid-0003",
    "name": "OnePlus",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80",
    "device_count": 5
  },
  {
    "id": "google-uuid-0004",
    "name": "Google",
    "country": "United States",
    "logo_url": "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=400&auto=format&fit=crop&q=80",
    "device_count": 2
  },
  {
    "id": "xiaomi-uuid-0005",
    "name": "Xiaomi",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
    "device_count": 4
  },
  {
    "id": "motorola-uuid-0006",
    "name": "Motorola",
    "country": "United States",
    "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80",
    "device_count": 11
  },
  {
    "id": "vivo-uuid-0007",
    "name": "Vivo",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80",
    "device_count": 7
  },
  {
    "id": "realme-uuid-0008",
    "name": "Realme",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80",
    "device_count": 10
  },
  {
    "id": "brand-redmi",
    "name": "Redmi",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
    "device_count": 3
  },
  {
    "id": "brand-poco",
    "name": "POCO",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80",
    "device_count": 5
  },
  {
    "id": "brand-iqoo",
    "name": "iQOO",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80",
    "device_count": 4
  },
  {
    "id": "brand-nothing",
    "name": "Nothing",
    "country": "United Kingdom",
    "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
    "device_count": 2
  },
  {
    "id": "brand-cmf",
    "name": "CMF",
    "country": "United Kingdom",
    "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
    "device_count": 1
  },
  {
    "id": "brand-oppo",
    "name": "OPPO",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80",
    "device_count": 5
  },
  {
    "id": "brand-tecno",
    "name": "Tecno",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80",
    "device_count": 3
  },
  {
    "id": "brand-infinix",
    "name": "Infinix",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80",
    "device_count": 1
  },
  {
    "id": "brand-lava",
    "name": "Lava",
    "country": "India",
    "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80",
    "device_count": 2
  },
  {
    "id": "brand-itel",
    "name": "Itel",
    "country": "China",
    "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80",
    "device_count": 2
  },
  {
    "id": "brand-ai",
    "name": "AI+",
    "country": "India",
    "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80",
    "device_count": 1
  }
];

export const DEVICES = [
  {
    "id": "dev-iphone-15-pro-max",
    "brand_id": "apple-uuid-0002",
    "name": "Apple iPhone 15 Pro Max",
    "slug": "apple-iphone-15-pro-max",
    "brand": {
      "id": "apple-uuid-0002",
      "name": "Apple",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1621768216002-5ac171876625?w=400&auto=format&fit=crop&q=80"
    },
    "price": 159900.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 94.2,
    "key_specs": {
      "processor_name": "Apple A17 Pro",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 4422,
      "charging_watt": 27,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 48,
      "five_g": true,
      "os": "iOS 17",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 97.0,
      "camera_score": 96.0,
      "battery_score": 86.0,
      "display_score": 96.0,
      "value_score": 72.0,
      "build_score": 98.0,
      "software_score": 95.0,
      "overall_score": 94.2
    },
    "categories": [
      "goat"
    ],
    "extra": {}
  },
  {
    "id": "dev-s24-ultra",
    "brand_id": "samsung-uuid-0001",
    "name": "Samsung Galaxy S24 Ultra",
    "slug": "samsung-galaxy-s24-ultra",
    "brand": {
      "id": "samsung-uuid-0001",
      "name": "Samsung",
      "country": "South Korea",
      "logo_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80"
    },
    "price": 129999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 93.4,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 3 for Galaxy",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 45,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 96.0,
      "camera_score": 95.0,
      "battery_score": 88.0,
      "display_score": 97.0,
      "value_score": 78.0,
      "build_score": 98.0,
      "software_score": 94.0,
      "overall_score": 93.4
    },
    "categories": [
      "goat",
      "camera-champ",
      "gaming-guru"
    ],
    "extra": {}
  },
  {
    "id": "dev-oneplus-15",
    "brand_id": "oneplus-uuid-0003",
    "name": "OnePlus 15",
    "slug": "oneplus-15",
    "brand": {
      "id": "oneplus-uuid-0003",
      "name": "OnePlus",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 85999.0,
    "currency": "INR",
    "image_url": "https://image01.oneplus.net/ebp/202501/09/1-m00-65-b3-cpgm72beibsaiuygaao2laxszfs752.png",
    "is_featured": true,
    "overall_score": 93.0,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 7300,
      "charging_watt": 67,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 165,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "OxygenOS 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 99.0,
      "camera_score": 96.0,
      "battery_score": 89.0,
      "display_score": 99.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 84.0,
      "overall_score": 93.0
    },
    "categories": [
      "gaming-guru",
      "battery-boss"
    ],
    "extra": {
      "source_number": 35,
      "india_price_snapshot": "\u20b985,999 reference price",
      "availability_snapshot": "Released; OnePlus India product page available",
      "validation_note": "Verify exact charging and India warranty variant.",
      "amazon_search_url": "https://www.amazon.in/s?k=OnePlus%2015",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OnePlus%2015",
      "official_spec_url": "https://www.oneplus.in/15",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OnePlus%2015%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "gaming-guru",
        "battery-boss"
      ],
      "category_names": [
        "Gaming Guru",
        "Battery Boss"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 2,
          "overall_rank": 17
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 2,
          "overall_rank": 17
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "9a049334-0021-4077-8330-6386fdcabd03",
    "brand_id": "google-uuid-0004",
    "name": "Google Pixel 9 Pro",
    "slug": "google-pixel-9-pro",
    "brand": {
      "id": "google-uuid-0004",
      "name": "Google",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 99999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 92.75,
    "key_specs": {
      "processor_name": "Google Tensor G4",
      "ram_gb": 16,
      "storage_gb": 256,
      "battery_mah": 4700,
      "charging_watt": 27,
      "display_size_inch": 6.3,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 98.5,
      "battery_score": 88.0,
      "display_score": 97.0,
      "value_score": 82.0,
      "build_score": 95.0,
      "software_score": 99.0,
      "overall_score": 92.75
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {}
  },
  {
    "id": "dev-motorola-edge-70-max",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Edge 70 Max",
    "slug": "motorola-edge-70-max",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 54999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 92.65,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 5",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 7100,
      "charging_watt": 90,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP66/IP68"
    },
    "scores": {
      "performance_score": 97.0,
      "camera_score": 92.0,
      "battery_score": 91.0,
      "display_score": 96.0,
      "value_score": 86.0,
      "build_score": 92.0,
      "software_score": 84.0,
      "overall_score": 92.65
    },
    "categories": [
      "budget-killer",
      "gaming-guru",
      "battery-boss"
    ],
    "extra": {
      "source_number": 19,
      "india_price_snapshot": "\u20b954,999 official Motorola India price",
      "availability_snapshot": "Available for purchase on Motorola India when checked",
      "validation_note": "Camera system should be verified on detailed spec tab before populating database.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Edge%2070%20Max",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Edge%2070%20Max",
      "official_spec_url": "https://www.motorola.in/smartphones-motorola-edge-70-max/p",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Edge%2070%20Max%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru",
        "battery-boss"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru",
        "Battery Boss"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 4,
          "overall_rank": 19
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 3,
          "overall_rank": 18
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 6,
          "overall_rank": 21
        }
      ],
      "recommendation_count": 3
    }
  },
  {
    "id": "dev-vivo-x100-pro",
    "brand_id": "vivo-uuid-0007",
    "name": "Vivo X100 Pro 5G",
    "slug": "vivo-x100-pro-5g",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 89999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 92.5,
    "key_specs": {
      "processor_name": "MediaTek Dimensity 9300",
      "ram_gb": 16,
      "storage_gb": 512,
      "battery_mah": 5400,
      "charging_watt": 100,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 98.0,
      "battery_score": 90.0,
      "display_score": 94.0,
      "value_score": 82.0,
      "build_score": 91.0,
      "software_score": 84.0,
      "overall_score": 92.5
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {}
  },
  {
    "id": "dev-oppo-find-x10-pro-max",
    "brand_id": "brand-oppo",
    "name": "OPPO Find X10 Pro Max",
    "slug": "oppo-find-x10-pro-max",
    "brand": {
      "id": "brand-oppo",
      "name": "OPPO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 199999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 92.25,
    "key_specs": {
      "processor_name": "Dimensity 9600 Pro",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 8000,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 99.0,
      "battery_score": 91.0,
      "display_score": 96.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 92.25
    },
    "categories": [
      "camera-champ",
      "battery-boss",
      "goat"
    ],
    "extra": {
      "source_number": 49,
      "india_price_snapshot": "\u20b91,99,999 official India price (12/512GB)",
      "availability_snapshot": "Official OPPO India store listing",
      "validation_note": "Official product page states \u20b91,99,999 as of 22 Oct 2026.",
      "amazon_search_url": "https://www.amazon.in/s?k=OPPO%20Find%20X10%20Pro%20Max",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OPPO%20Find%20X10%20Pro%20Max",
      "official_spec_url": "https://www.oppo.com/in/articles/find-x10-series/find-x10-pro-max-details/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OPPO%20Find%20X10%20Pro%20Max%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-battery-boss",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "battery-boss",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "Battery Boss",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 2,
          "overall_rank": 17
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 1,
          "overall_rank": 16
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 6,
          "overall_rank": 21
        }
      ],
      "recommendation_count": 3
    }
  },
  {
    "id": "dev-vivo-x300-ultra",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo X300 Ultra",
    "slug": "vivo-x300-ultra",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 159999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 91.65,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 16,
      "storage_gb": 512,
      "battery_mah": 6600,
      "charging_watt": 100,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 99.0,
      "battery_score": 88.0,
      "display_score": 96.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 91.65
    },
    "categories": [
      "camera-champ",
      "battery-boss",
      "goat"
    ],
    "extra": {
      "source_number": 48,
      "india_price_snapshot": "\u20b91,59,999 launch price (16/512GB)",
      "availability_snapshot": "Launched in India; sale from May 14, 2026",
      "validation_note": "Special photography kit costs extra; normal phone variant \u20b91,59,999 at launch.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20X300%20Ultra",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20X300%20Ultra",
      "official_spec_url": "https://vivonewsroom.in/press-release/vivo-x300-ultra-debuts-in-india-redefining-precision-imaging-with-zeiss-and-flagship-performance-with-snapdragon-8-gen-5/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20X300%20Ultra%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-battery-boss",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "battery-boss",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "Battery Boss",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 1,
          "overall_rank": 16
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 5,
          "overall_rank": 20
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 3,
          "overall_rank": 18
        }
      ],
      "recommendation_count": 3
    }
  },
  {
    "id": "dev-oppo-find-x9-pro",
    "brand_id": "brand-oppo",
    "name": "OPPO Find X9 Pro",
    "slug": "oppo-find-x9-pro",
    "brand": {
      "id": "brand-oppo",
      "name": "OPPO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 109999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 91.65,
    "key_specs": {
      "processor_name": "Dimensity 9500",
      "ram_gb": 16,
      "storage_gb": 512,
      "battery_mah": 7500,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 96.0,
      "battery_score": 91.0,
      "display_score": 96.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 91.65
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 64,
      "india_price_snapshot": "\u20b91,09,999 launch price for 16/512GB",
      "availability_snapshot": "Official OPPO India page available",
      "validation_note": "Flagship price is far above \u20b950K; current discounts vary.",
      "amazon_search_url": "https://www.amazon.in/s?k=OPPO%20Find%20X9%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OPPO%20Find%20X9%20Pro",
      "official_spec_url": "https://www.oppo.com/in/smartphones/series-find-x/find-x9-pro/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OPPO%20Find%20X9%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 4,
          "overall_rank": 19
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-iqoo-15",
    "brand_id": "brand-iqoo",
    "name": "iQOO 15",
    "slug": "iqoo-15",
    "brand": {
      "id": "brand-iqoo",
      "name": "iQOO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80"
    },
    "price": 85999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "is_featured": true,
    "overall_score": 91.5,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 7000,
      "charging_watt": 100,
      "display_size_inch": 6.85,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 99.0,
      "camera_score": 96.0,
      "battery_score": 83.0,
      "display_score": 99.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 91.5
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 34,
      "india_price_snapshot": "\u20b985,999 reference price",
      "availability_snapshot": "Released; current retail availability reported",
      "validation_note": "Check refresh rate/IP rating on full parameter tab.",
      "amazon_search_url": "https://www.amazon.in/s?k=iQOO%2015",
      "flipkart_search_url": "https://www.flipkart.com/search?q=iQOO%2015",
      "official_spec_url": "https://www.iqoo.com/in/products/param/iqoo15",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=iQOO%2015%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 1,
          "overall_rank": 16
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-samsung-galaxy-s26-ultra",
    "brand_id": "samsung-uuid-0001",
    "name": "Samsung Galaxy S26 Ultra",
    "slug": "samsung-galaxy-s26-ultra",
    "brand": {
      "id": "samsung-uuid-0001",
      "name": "Samsung",
      "country": "South Korea",
      "logo_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80"
    },
    "price": 154999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 91.0,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5-class flagship platform",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 45,
      "display_size_inch": 6.9,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "One UI support.",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 99.0,
      "camera_score": 99.0,
      "battery_score": 75.0,
      "display_score": 99.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 88.0,
      "overall_score": 91.0
    },
    "categories": [
      "gaming-guru",
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 37,
      "india_price_snapshot": "\u20b9154,999 starting reference (256GB)",
      "availability_snapshot": "Official Samsung India store; multiple storage options",
      "validation_note": "Check exact camera lens combination and update commitment on Samsung spec page.",
      "amazon_search_url": "https://www.amazon.in/s?k=Samsung%20Galaxy%20S26%20Ultra",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Samsung%20Galaxy%20S26%20Ultra",
      "official_spec_url": "https://www.samsung.com/in/smartphones/galaxy-s26-ultra/buy/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Samsung%20Galaxy%20S26%20Ultra%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "gaming-guru",
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Gaming Guru",
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 5,
          "overall_rank": 20
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 4,
          "overall_rank": 19
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 1,
          "overall_rank": 16
        }
      ],
      "recommendation_count": 3
    }
  },
  {
    "id": "dev-xiaomi-17",
    "brand_id": "xiaomi-uuid-0005",
    "name": "Xiaomi 17",
    "slug": "xiaomi-17",
    "brand": {
      "id": "xiaomi-uuid-0005",
      "name": "Xiaomi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 89999.0,
    "currency": "INR",
    "image_url": "https://i02.appmifile.com/mi-com-product/fly-birds/xiaomi-15-ultra/pc/gallery-1.png",
    "is_featured": false,
    "overall_score": 90.9,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 6330,
      "charging_watt": 67,
      "display_size_inch": 6.3,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 99.0,
      "camera_score": 96.0,
      "battery_score": 78.0,
      "display_score": 99.0,
      "value_score": 78.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 90.9
    },
    "categories": [
      "budget-killer",
      "gaming-guru"
    ],
    "extra": {
      "source_number": 20,
      "india_price_snapshot": "\u20b989,999 launch/reference price (12/256GB)",
      "availability_snapshot": "Official Xiaomi India spec page available",
      "validation_note": "Check current price and charging details on Xiaomi India before publishing.",
      "amazon_search_url": "https://www.amazon.in/s?k=Xiaomi%2017",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Xiaomi%2017",
      "official_spec_url": "https://www.mi.com/in/product/xiaomi-17/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Xiaomi%2017%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 5,
          "overall_rank": 20
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 6,
          "overall_rank": 21
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-iqoo-15r",
    "brand_id": "brand-iqoo",
    "name": "iQOO 15R",
    "slug": "iqoo-15r",
    "brand": {
      "id": "brand-iqoo",
      "name": "iQOO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80"
    },
    "price": 54999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 90.65,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 5",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 7600,
      "charging_watt": 100,
      "display_size_inch": 6.59,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 92.0,
      "battery_score": 91.0,
      "display_score": 93.0,
      "value_score": 86.0,
      "build_score": 92.0,
      "software_score": 78.0,
      "overall_score": 90.65
    },
    "categories": [
      "budget-killer",
      "battery-boss"
    ],
    "extra": {
      "source_number": 17,
      "india_price_snapshot": "\u20b954,999 starting price observed",
      "availability_snapshot": "Official iQOO India specification page available",
      "validation_note": "Exact live price varies by configuration.",
      "amazon_search_url": "https://www.amazon.in/s?k=iQOO%2015R",
      "flipkart_search_url": "https://www.flipkart.com/search?q=iQOO%2015R",
      "official_spec_url": "https://www.iqoo.com/in/product/productSpecification?id=70",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=iQOO%2015R%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "budget-killer",
        "battery-boss"
      ],
      "category_names": [
        "Budget Killer",
        "Battery Boss"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 2,
          "overall_rank": 17
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Above \u20b950,000",
          "tier_rank": 3,
          "overall_rank": 18
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-16-pro",
    "brand_id": "realme-uuid-0008",
    "name": "realme 16 Pro+",
    "slug": "realme-16-pro",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 50499.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 89.85,
    "key_specs": {
      "processor_name": "Snapdragon 7 Gen 4",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 80,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 98.0,
      "battery_score": 83.0,
      "display_score": 93.0,
      "value_score": 82.0,
      "build_score": 92.0,
      "software_score": 78.0,
      "overall_score": 89.85
    },
    "categories": [
      "budget-killer",
      "battery-boss",
      "camera-champ"
    ],
    "extra": {
      "source_number": 45,
      "india_price_snapshot": "\u20b950,499 reference starting price",
      "availability_snapshot": "Released; listed",
      "validation_note": "PRICE-BAND MISMATCH: base listing is already above \u20b950,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%2016%20Pro%2B",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%2016%20Pro%2B",
      "official_spec_url": "https://www.realme.com/in/realme-16-pro-plus-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%2016%20Pro%2B%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 1,
          "overall_rank": 13
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-oppo-find-x9-ultra",
    "brand_id": "brand-oppo",
    "name": "OPPO Find X9 Ultra",
    "slug": "oppo-find-x9-ultra",
    "brand": {
      "id": "brand-oppo",
      "name": "OPPO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 79999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 89.85,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 12,
      "storage_gb": 512,
      "battery_mah": 7050,
      "charging_watt": 100,
      "display_size_inch": 6.82,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP66/IP68"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 98.0,
      "battery_score": 83.0,
      "display_score": 93.0,
      "value_score": 82.0,
      "build_score": 92.0,
      "software_score": 78.0,
      "overall_score": 89.85
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 52,
      "india_price_snapshot": "Current India street price not freshly captured",
      "availability_snapshot": "OPPO India specs and May 2026 India launch announcement found",
      "validation_note": "Price is not inferred from the series starting price; verify exact Ultra price and stock.",
      "amazon_search_url": "https://www.amazon.in/s?k=OPPO%20Find%20X9%20Ultra",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OPPO%20Find%20X9%20Ultra",
      "official_spec_url": "https://www.oppo.com/in/smartphones/series-find-x/find-x9-ultra/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OPPO%20Find%20X9%20Ultra%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 6,
          "overall_rank": 21
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-oneplus-12r",
    "brand_id": "oneplus-uuid-0003",
    "name": "OnePlus 12R",
    "slug": "oneplus-12r",
    "brand": {
      "id": "oneplus-uuid-0003",
      "name": "OnePlus",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 39999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 89.8,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 2",
      "ram_gb": 16,
      "storage_gb": 256,
      "battery_mah": 5500,
      "charging_watt": 100,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP64"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 76.0,
      "battery_score": 94.0,
      "display_score": 93.0,
      "value_score": 95.0,
      "build_score": 88.0,
      "software_score": 86.0,
      "overall_score": 89.8
    },
    "categories": [
      "gaming-guru",
      "battery-boss"
    ],
    "extra": {}
  },
  {
    "id": "dev-apple-iphone-18-pro-max",
    "brand_id": "apple-uuid-0002",
    "name": "Apple iPhone 18 Pro Max",
    "slug": "apple-iphone-18-pro-max",
    "brand": {
      "id": "apple-uuid-0002",
      "name": "Apple",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1621768216002-5ac171876625?w=400&auto=format&fit=crop&q=80"
    },
    "price": 179900.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 89.55,
    "key_specs": {
      "processor_name": "Apple A20 Pro",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 5567,
      "charging_watt": 60,
      "display_size_inch": 6.9,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 48,
      "five_g": true,
      "os": "iOS 27",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 99.0,
      "battery_score": 75.0,
      "display_score": 96.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 88.0,
      "overall_score": 89.55
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 51,
      "india_price_snapshot": "\u20b91,79,900 (256GB) reference price",
      "availability_snapshot": "In stock listing reported; multiple capacities",
      "validation_note": "Check Apple official technical specifications for battery measurement/charging details; tracker figures may be estimates.",
      "amazon_search_url": "https://www.amazon.in/s?k=Apple%20iPhone%2018%20Pro%20Max",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Apple%20iPhone%2018%20Pro%20Max",
      "official_spec_url": "https://www.91mobiles.com/apple-iphone-18-pro-max-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Apple%20iPhone%2018%20Pro%20Max%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 5,
          "overall_rank": 20
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 2,
          "overall_rank": 17
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-infinix-gt-50-pro",
    "brand_id": "brand-infinix",
    "name": "Infinix GT 50 Pro",
    "slug": "infinix-gt-50-pro",
    "brand": {
      "id": "brand-infinix",
      "name": "Infinix",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 69999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71b6TqVOdML._SX679_.jpg",
    "is_featured": false,
    "overall_score": 89.35,
    "key_specs": {
      "processor_name": "Dimensity 8400 Ultimate",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 67,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 97.0,
      "camera_score": 92.0,
      "battery_score": 78.0,
      "display_score": 96.0,
      "value_score": 82.0,
      "build_score": 92.0,
      "software_score": 78.0,
      "overall_score": 89.35
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 36,
      "india_price_snapshot": "\u20b969,999 official Infinix listing",
      "availability_snapshot": "Official Infinix India store page; stock/notify state varies",
      "validation_note": "Key for Gaming Guru; verify current sale stock and exact wired/wireless charge rate.",
      "amazon_search_url": "https://www.amazon.in/s?k=Infinix%20GT%2050%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Infinix%20GT%2050%20Pro",
      "official_spec_url": "https://infinixmobiles.in/products/gt-50-pro",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Infinix%20GT%2050%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 7,
          "overall_rank": 22
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-xiaomi-17-ultra",
    "brand_id": "xiaomi-uuid-0005",
    "name": "Xiaomi 17 Ultra",
    "slug": "xiaomi-17-ultra",
    "brand": {
      "id": "xiaomi-uuid-0005",
      "name": "Xiaomi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 127997.0,
    "currency": "INR",
    "image_url": "https://i02.appmifile.com/mi-com-product/fly-birds/xiaomi-15-ultra/pc/gallery-1.png",
    "is_featured": true,
    "overall_score": 89.05,
    "key_specs": {
      "processor_name": "Snapdragon 8 Elite Gen 5",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 67,
      "display_size_inch": 6.9,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 95.0,
      "camera_score": 99.0,
      "battery_score": 75.0,
      "display_score": 96.0,
      "value_score": 74.0,
      "build_score": 96.0,
      "software_score": 78.0,
      "overall_score": 89.05
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 50,
      "india_price_snapshot": "\u20b91,27,997 reference listing; confirm current official price",
      "availability_snapshot": "Official Xiaomi India specification page available",
      "validation_note": "Use Xiaomi official store for current India SKU and battery/camera detail.",
      "amazon_search_url": "https://www.amazon.in/s?k=Xiaomi%2017%20Ultra",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Xiaomi%2017%20Ultra",
      "official_spec_url": "https://www.mi.com/in/product/xiaomi-17-ultra/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Xiaomi%2017%20Ultra%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Above \u20b950,000",
          "tier_rank": 3,
          "overall_rank": 18
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 5,
          "overall_rank": 20
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-poco-x8-pro-max",
    "brand_id": "brand-poco",
    "name": "POCO X8 Pro Max",
    "slug": "poco-x8-pro-max",
    "brand": {
      "id": "brand-poco",
      "name": "POCO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80"
    },
    "price": 48999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "is_featured": true,
    "overall_score": 88.75,
    "key_specs": {
      "processor_name": "Dimensity 9500s",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 9000,
      "charging_watt": 100,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 91.0,
      "display_score": 91.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 88.75
    },
    "categories": [
      "gaming-guru",
      "battery-boss"
    ],
    "extra": {
      "source_number": 32,
      "india_price_snapshot": "\u20b948,999 reference price",
      "availability_snapshot": "In-stock listing reported",
      "validation_note": "Price is a single captured seller reference; verify current offers.",
      "amazon_search_url": "https://www.amazon.in/s?k=POCO%20X8%20Pro%20Max",
      "flipkart_search_url": "https://www.flipkart.com/search?q=POCO%20X8%20Pro%20Max",
      "official_spec_url": "https://www.91mobiles.com/poco-x8-pro-max-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=POCO%20X8%20Pro%20Max%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "gaming-guru",
        "battery-boss"
      ],
      "category_names": [
        "Gaming Guru",
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000",
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 1,
          "overall_rank": 13
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 1,
          "overall_rank": 13
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-vivo-x200t",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo X200T",
    "slug": "vivo-x200t",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 59999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 88.45,
    "key_specs": {
      "processor_name": "Dimensity 9400+",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 6200,
      "charging_watt": 90,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 92.0,
      "battery_score": 80.0,
      "display_score": 93.0,
      "value_score": 86.0,
      "build_score": 92.0,
      "software_score": 78.0,
      "overall_score": 88.45
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 18,
      "india_price_snapshot": "\u20b959,999 (12/256GB) observed",
      "availability_snapshot": "Available on vivo India store",
      "validation_note": "Official listing shows \u20b959,999 for 12/256GB at captured time.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20X200T",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20X200T",
      "official_spec_url": "https://www.vivo.com/in/products/param/x200t?tab=specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20X200T%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 3,
          "overall_rank": 18
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-motorola-signature",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Signature",
    "slug": "motorola-signature",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 64999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 88.15,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 5",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 5200,
      "charging_watt": 90,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 92.0,
      "battery_score": 77.0,
      "display_score": 93.0,
      "value_score": 86.0,
      "build_score": 92.0,
      "software_score": 84.0,
      "overall_score": 88.15
    },
    "categories": [
      "budget-killer",
      "goat"
    ],
    "extra": {
      "source_number": 16,
      "india_price_snapshot": "\u20b964,999 official-store price observed; some variants out of stock",
      "availability_snapshot": "Official Motorola India listing; check chosen configuration",
      "validation_note": "Price and stock vary by SKU; a separate 12/256GB page showed out-of-stock.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Signature",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Signature",
      "official_spec_url": "https://www.motorola.in/smartphones-motorola-signature/p?skuId=613",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Signature%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-goat"
      ],
      "category_slugs": [
        "budget-killer",
        "goat"
      ],
      "category_names": [
        "Budget Killer",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 1,
          "overall_rank": 16
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Above \u20b950,000",
          "tier_rank": 4,
          "overall_rank": 19
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-oneplus-nord-6",
    "brand_id": "oneplus-uuid-0003",
    "name": "OnePlus Nord 6",
    "slug": "oneplus-nord-6",
    "brand": {
      "id": "oneplus-uuid-0003",
      "name": "OnePlus",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 44999.0,
    "currency": "INR",
    "image_url": "https://image01.oneplus.net/ebp/202409/26/1-m00-5e-58-cpgm7mcuylqat2gqaawpd06okjw515.png",
    "is_featured": false,
    "overall_score": 87.85,
    "key_specs": {
      "processor_name": "Snapdragon 8s Gen 4",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 9000,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 165,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "OxygenOS 16 / Android 16",
      "ip_rating": "IP66/IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 83.0,
      "display_score": 91.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 87.85
    },
    "categories": [
      "budget-killer",
      "gaming-guru"
    ],
    "extra": {
      "source_number": 13,
      "india_price_snapshot": "\u20b944,999 (8/256GB); \u20b950,999 (12/256GB) reference offer",
      "availability_snapshot": "Available on OnePlus India",
      "validation_note": "12GB configuration exceeds \u20b950K at observed official price.",
      "amazon_search_url": "https://www.amazon.in/s?k=OnePlus%20Nord%206",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OnePlus%20Nord%206",
      "official_spec_url": "https://www.oneplus.in/oneplus-nord-6",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OnePlus%20Nord%206%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000",
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 1,
          "overall_rank": 13
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 2,
          "overall_rank": 14
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-google-pixel-10a",
    "brand_id": "google-uuid-0004",
    "name": "Google Pixel 10a",
    "slug": "google-pixel-10a",
    "brand": {
      "id": "google-uuid-0004",
      "name": "Google",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 55999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 87.55,
    "key_specs": {
      "processor_name": "Google Tensor G4",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5100,
      "charging_watt": 67,
      "display_size_inch": 6.3,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 92.0,
      "camera_score": 92.0,
      "battery_score": 75.0,
      "display_score": 93.0,
      "value_score": 82.0,
      "build_score": 92.0,
      "software_score": 88.0,
      "overall_score": 87.55
    },
    "categories": [
      "goat"
    ],
    "extra": {
      "source_number": 66,
      "india_price_snapshot": "\u20b955,999 official Google Store price",
      "availability_snapshot": "Available on Google Store India",
      "validation_note": "PRICE-BAND MISMATCH: official base price exceeds \u20b950,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=Google%20Pixel%2010a",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Google%20Pixel%2010a",
      "official_spec_url": "https://store.google.com/in/product/pixel_10a_specs?hl=en-IN",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Google%20Pixel%2010a%20smartphone%20official%20product%20images",
      "categories": [
        "cat-goat"
      ],
      "category_slugs": [
        "goat"
      ],
      "category_names": [
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 2,
          "overall_rank": 14
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-realme-p4s-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme P4s 5G",
    "slug": "realme-p4s-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 32990.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71Rbz8CqUgL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 87.45,
    "key_specs": {
      "processor_name": "Dimensity 7400 Ultra",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 8000,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP66/IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 91.0,
      "display_score": 88.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 87.45
    },
    "categories": [
      "budget-killer",
      "battery-boss"
    ],
    "extra": {
      "source_number": 11,
      "india_price_snapshot": "\u20b932,990 reference listing",
      "availability_snapshot": "Listed",
      "validation_note": "Price by variant must be rechecked.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20P4s%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20P4s%205G",
      "official_spec_url": "https://www.realme.com/in/realme-p4s-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20P4s%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "budget-killer",
        "battery-boss"
      ],
      "category_names": [
        "Budget Killer",
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000",
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 2,
          "overall_rank": 11
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 3,
          "overall_rank": 12
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-oneplus-15r",
    "brand_id": "oneplus-uuid-0003",
    "name": "OnePlus 15R",
    "slug": "oneplus-15r",
    "brand": {
      "id": "oneplus-uuid-0003",
      "name": "OnePlus",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 44006.0,
    "currency": "INR",
    "image_url": "https://image01.oneplus.net/ebp/202501/09/1-m00-65-b3-cpgm72beibsaiuygaao2laxszfs752.png",
    "is_featured": false,
    "overall_score": 87.45,
    "key_specs": {
      "processor_name": "Snapdragon 8 Gen 5",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 7400,
      "charging_watt": 67,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 165,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "OxygenOS 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 81.0,
      "display_score": 91.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 87.45
    },
    "categories": [
      "budget-killer",
      "gaming-guru"
    ],
    "extra": {
      "source_number": 21,
      "india_price_snapshot": "\u20b944,006 approximate market price reference",
      "availability_snapshot": "Official OnePlus India product page available",
      "validation_note": "PRICE-BAND MISMATCH: base phone is below \u20b950K in current price trackers; some higher variants may differ.",
      "amazon_search_url": "https://www.amazon.in/s?k=OnePlus%2015R",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OnePlus%2015R",
      "official_spec_url": "https://www.oneplus.in/15r",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OnePlus%2015R%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru"
      ],
      "budget_tiers": [
        "Above \u20b950,000",
        "Above \u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Above \u20b950,000",
          "tier_rank": 6,
          "overall_rank": 21
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Above \u20b950,000",
          "tier_rank": 4,
          "overall_rank": 19
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-xiaomi-redmi-turbo-5",
    "brand_id": "xiaomi-uuid-0005",
    "name": "Xiaomi Redmi Turbo 5",
    "slug": "xiaomi-redmi-turbo-5",
    "brand": {
      "id": "xiaomi-uuid-0005",
      "name": "Xiaomi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 42287.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 87.15,
    "key_specs": {
      "processor_name": "Dimensity 8500-Ultra",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 7540,
      "charging_watt": 100,
      "display_size_inch": 6.59,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 83.0,
      "display_score": 91.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 87.15
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 29,
      "india_price_snapshot": "\u20b942,287 reference price",
      "availability_snapshot": "India model page found; price above category ceiling",
      "validation_note": "PRICE-BAND MISMATCH: current listing is above \u20b940,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=Xiaomi%20Redmi%20Turbo%205",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Xiaomi%20Redmi%20Turbo%205",
      "official_spec_url": "https://www.mi.com/in/product/redmi-turbo-5/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Xiaomi%20Redmi%20Turbo%205%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 1,
          "overall_rank": 10
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-realme-gt-7",
    "brand_id": "realme-uuid-0008",
    "name": "realme GT 7",
    "slug": "realme-gt-7",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 36999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 87.15,
    "key_specs": {
      "processor_name": "Dimensity 9400e",
      "ram_gb": 12,
      "storage_gb": 512,
      "battery_mah": 7000,
      "charging_watt": 120,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 83.0,
      "display_score": 91.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 87.15
    },
    "categories": [
      "gaming-guru",
      "goat"
    ],
    "extra": {
      "source_number": 31,
      "india_price_snapshot": "Current live price not captured; check seller",
      "availability_snapshot": "Official realme spec page available",
      "validation_note": "Check current India price and stock.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20GT%207",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20GT%207",
      "official_spec_url": "https://www.realme.com/in/realme-gt-7-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20GT%207%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-goat"
      ],
      "category_slugs": [
        "gaming-guru",
        "goat"
      ],
      "category_names": [
        "Gaming Guru",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000",
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 3,
          "overall_rank": 12
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 3,
          "overall_rank": 12
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-oppo-f35-pro-5g",
    "brand_id": "brand-oppo",
    "name": "OPPO F35 Pro 5G",
    "slug": "oppo-f35-pro-5g",
    "brand": {
      "id": "brand-oppo",
      "name": "OPPO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 45999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 87.05,
    "key_specs": {
      "processor_name": "Dimensity 7360 MAX",
      "ram_gb": 6,
      "storage_gb": 128,
      "battery_mah": 8000,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 91.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 87.05
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 63,
      "india_price_snapshot": "\u20b945,999 current reference listing",
      "availability_snapshot": "Released; official OPPO specifications page available",
      "validation_note": "Price is near \u20b950K; verify storage and camera details against exact India SKU.",
      "amazon_search_url": "https://www.amazon.in/s?k=OPPO%20F35%20Pro%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OPPO%20F35%20Pro%205G",
      "official_spec_url": "https://www.oppo.com/in/smartphones/series-f/f35-pro-5g/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OPPO%20F35%20Pro%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 2,
          "overall_rank": 14
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-poco-f7-5g",
    "brand_id": "brand-poco",
    "name": "POCO F7 5G",
    "slug": "poco-f7-5g",
    "brand": {
      "id": "brand-poco",
      "name": "POCO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80"
    },
    "price": 35999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71RxOp16SQL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 86.75,
    "key_specs": {
      "processor_name": "Snapdragon 8s Gen 4",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 7550,
      "charging_watt": 67,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 81.0,
      "display_score": 91.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 86.75
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 30,
      "india_price_snapshot": "\u20b935,999 observed price for 12/256GB",
      "availability_snapshot": "Price tracker showed currently unavailable",
      "validation_note": "AVAILABILITY CAUTION: listed as currently unavailable on source snapshot.",
      "amazon_search_url": "https://www.amazon.in/s?k=POCO%20F7%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=POCO%20F7%205G",
      "official_spec_url": "https://www.gadgets360.com/poco-f7-5g-price-in-india-133286",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=POCO%20F7%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 2,
          "overall_rank": 11
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-vivo-v70-fe",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo V70 FE",
    "slug": "vivo-v70-fe",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 39829.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 86.65,
    "key_specs": {
      "processor_name": "Dimensity 7360-Turbo",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 90,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 92.0,
      "battery_score": 83.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 86.65
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 46,
      "india_price_snapshot": "\u20b939,829 (8/128GB); \u20b939,999 (8/256GB) reference",
      "availability_snapshot": "In stock reported",
      "validation_note": "12/256GB listing was about \u20b946,999.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20V70%20FE",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20V70%20FE",
      "official_spec_url": "https://www.vivo.com/in/products/param/v70-fe",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20V70%20FE%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 2,
          "overall_rank": 14
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-poco-x8-power-5g",
    "brand_id": "brand-poco",
    "name": "POCO X8 Power 5G",
    "slug": "poco-x8-power-5g",
    "brand": {
      "id": "brand-poco",
      "name": "POCO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80"
    },
    "price": 33899.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 86.65,
    "key_specs": {
      "processor_name": "10,000mAh-class battery",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 10000,
      "charging_watt": 67,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 89.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 86.65
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 62,
      "india_price_snapshot": "\u20b933,899 (8/128GB) / \u20b936,999 (8/256GB) reference",
      "availability_snapshot": "Amazon and Flipkart listings reported",
      "validation_note": "Only partial specifications extracted in this pass; verify before database import.",
      "amazon_search_url": "https://www.amazon.in/s?k=POCO%20X8%20Power%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=POCO%20X8%20Power%205G",
      "official_spec_url": "https://www.91mobiles.com/poco-x8-power-5g-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=POCO%20X8%20Power%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 2,
          "overall_rank": 11
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-redmi-note-13-pro-plus",
    "brand_id": "xiaomi-uuid-0005",
    "name": "Redmi Note 13 Pro+ 5G",
    "slug": "redmi-note-13-pro-plus-5g",
    "brand": {
      "id": "xiaomi-uuid-0005",
      "name": "Xiaomi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 29999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 86.4,
    "key_specs": {
      "processor_name": "MediaTek Dimensity 7200 Ultra",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 120,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 200,
      "five_g": true,
      "os": "Android 13",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 78.0,
      "camera_score": 84.0,
      "battery_score": 86.0,
      "display_score": 89.0,
      "value_score": 92.0,
      "build_score": 87.0,
      "software_score": 80.0,
      "overall_score": 86.4
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {}
  },
  {
    "id": "dev-motorola-edge-70-pro-5g",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Edge 70 Pro 5G",
    "slug": "motorola-edge-70-pro-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 38640.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 86.35,
    "key_specs": {
      "processor_name": "Dimensity 8500 Extreme",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 90,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 92.0,
      "battery_score": 80.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 86.35
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 44,
      "india_price_snapshot": "\u20b938,640 reference price for 8/256GB; higher RAM variant may exceed \u20b940K",
      "availability_snapshot": "In-stock listing reported",
      "validation_note": "Check actual listing: 12GB variant observed above \u20b940K.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Edge%2070%20Pro%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Edge%2070%20Pro%205G",
      "official_spec_url": "https://www.91mobiles.com/motorola-edge-70-pro-5g-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Edge%2070%20Pro%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000",
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 3,
          "overall_rank": 12
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 1,
          "overall_rank": 10
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-tecno-pova-8-pro-5g",
    "brand_id": "brand-tecno",
    "name": "Tecno Pova 8 Pro 5G",
    "slug": "tecno-pova-8-pro-5g",
    "brand": {
      "id": "brand-tecno",
      "name": "Tecno",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 49999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 86.15,
    "key_specs": {
      "processor_name": "Dimensity 7400 Ultimate",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 45,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 91.0,
      "camera_score": 86.0,
      "battery_score": 78.0,
      "display_score": 91.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 86.15
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 33,
      "india_price_snapshot": "\u20b949,999 reference price",
      "availability_snapshot": "In-stock listing reported",
      "validation_note": "Check exact software support and IP rating on official page.",
      "amazon_search_url": "https://www.amazon.in/s?k=Tecno%20Pova%208%20Pro%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Tecno%20Pova%208%20Pro%205G",
      "official_spec_url": "https://www.91mobiles.com/tecno-pova-8-pro-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Tecno%20Pova%208%20Pro%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 3,
          "overall_rank": 15
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-vivo-v60",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo V60",
    "slug": "vivo-v60",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 34999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/81iogWYVvBL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 86.05,
    "key_specs": {
      "processor_name": "Snapdragon 7 Gen 4",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 90,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 92.0,
      "battery_score": 80.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 86.05
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 43,
      "india_price_snapshot": "Current price not freshly confirmed",
      "availability_snapshot": "Model released; seller stock not checked",
      "validation_note": "Use official/retailer search to validate current variant and price.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20V60",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20V60",
      "official_spec_url": "https://www.google.com/search?q=vivo+V60+India+official+specifications+price",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20V60%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 2,
          "overall_rank": 11
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-motorola-edge-70-pro",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Edge 70 Pro+",
    "slug": "motorola-edge-70-pro",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 47999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 85.95,
    "key_specs": {
      "processor_name": "Dimensity 8500 Extreme",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 67,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 92.0,
      "battery_score": 78.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 85.95
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 47,
      "india_price_snapshot": "\u20b947,999 official Motorola India price",
      "availability_snapshot": "Available for purchase on Motorola India",
      "validation_note": "Official page reports \u20b947,999 at capture; check charger wattage and sale price.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Edge%2070%20Pro%2B",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Edge%2070%20Pro%2B",
      "official_spec_url": "https://www.motorola.com/in/blogs/press-news/moto-edge-70-pro-plus",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Edge%2070%20Pro%2B%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000",
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 3,
          "overall_rank": 15
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 1,
          "overall_rank": 13
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-tecno-camon-50-ultra",
    "brand_id": "brand-tecno",
    "name": "Tecno Camon 50 Ultra",
    "slug": "tecno-camon-50-ultra",
    "brand": {
      "id": "brand-tecno",
      "name": "Tecno",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 39999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 85.65,
    "key_specs": {
      "processor_name": "Dimensity 7400 Ultimate",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6500,
      "charging_watt": 45,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 92.0,
      "battery_score": 78.0,
      "display_score": 88.0,
      "value_score": 88.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 85.65
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 42,
      "india_price_snapshot": "\u20b939,999 reference price",
      "availability_snapshot": "Released; Amazon price listing reported",
      "validation_note": "Check RAM/storage variant and current price.",
      "amazon_search_url": "https://www.amazon.in/s?k=Tecno%20Camon%2050%20Ultra",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Tecno%20Camon%2050%20Ultra",
      "official_spec_url": "https://www.gadgets360.com/tecno-camon-50-ultra-5g-price-in-india-137036",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Tecno%20Camon%2050%20Ultra%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 1,
          "overall_rank": 10
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-oppo-k14-plus-5g",
    "brand_id": "brand-oppo",
    "name": "OPPO K14 Plus 5G",
    "slug": "oppo-k14-plus-5g",
    "brand": {
      "id": "brand-oppo",
      "name": "OPPO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 32999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 85.45,
    "key_specs": {
      "processor_name": "Dimensity 7360 MAX",
      "ram_gb": 6,
      "storage_gb": 128,
      "battery_mah": 8000,
      "charging_watt": 45,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 2,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 81.0,
      "display_score": 88.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 78.0,
      "overall_score": 85.45
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 12,
      "india_price_snapshot": "\u20b932,999 reference listing",
      "availability_snapshot": "Released; official product page available",
      "validation_note": "Check official page for variant-specific network and IP details.",
      "amazon_search_url": "https://www.amazon.in/s?k=OPPO%20K14%20Plus%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OPPO%20K14%20Plus%205G",
      "official_spec_url": "https://www.oppo.com/in/smartphones/series-k/k14-plus-5g/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OPPO%20K14%20Plus%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 3,
          "overall_rank": 12
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-poco-x8-5g",
    "brand_id": "brand-poco",
    "name": "POCO X8 5G",
    "slug": "poco-x8-5g",
    "brand": {
      "id": "brand-poco",
      "name": "POCO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80"
    },
    "price": 27799.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 85.3,
    "key_specs": {
      "processor_name": "Snapdragon 6s Gen 4",
      "ram_gb": 6,
      "storage_gb": 128,
      "battery_mah": 9000,
      "charging_watt": 67,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 85.0,
      "camera_score": 81.0,
      "battery_score": 89.0,
      "display_score": 87.0,
      "value_score": 90.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 85.3
    },
    "categories": [
      "gaming-guru",
      "battery-boss"
    ],
    "extra": {
      "source_number": 27,
      "india_price_snapshot": "\u20b927,799 (6/128GB) observed; higher storage costs more",
      "availability_snapshot": "Amazon and Flipkart listings surfaced",
      "validation_note": "Check resolution/IP details on the complete specification sheet; aggregator values can contain listing errors.",
      "amazon_search_url": "https://www.amazon.in/s?k=POCO%20X8%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=POCO%20X8%205G",
      "official_spec_url": "https://www.91mobiles.com/poco-x8-5g-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=POCO%20X8%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-battery-boss"
      ],
      "category_slugs": [
        "gaming-guru",
        "battery-boss"
      ],
      "category_names": [
        "Gaming Guru",
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000",
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 2,
          "overall_rank": 8
        },
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 3,
          "overall_rank": 9
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-narzo-70-pro",
    "brand_id": "realme-uuid-0008",
    "name": "Realme Narzo 70 Pro 5G",
    "slug": "realme-narzo-70-pro-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 19999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=600&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 85.1,
    "key_specs": {
      "processor_name": "MediaTek Dimensity 7050",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5000,
      "charging_watt": 67,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP54"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 81.0,
      "battery_score": 87.0,
      "display_score": 86.0,
      "value_score": 94.0,
      "build_score": 83.0,
      "software_score": 82.0,
      "overall_score": 85.1
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {}
  },
  {
    "id": "dev-motorola-edge-70",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Edge 70",
    "slug": "motorola-edge-70",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 31740.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 84.55,
    "key_specs": {
      "processor_name": "Snapdragon 7 Gen 4",
      "ram_gb": 12,
      "storage_gb": 512,
      "battery_mah": 5000,
      "charging_watt": 68,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP69"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 75.0,
      "display_score": 88.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 84.55
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 10,
      "india_price_snapshot": "Around \u20b931,740 reference price",
      "availability_snapshot": "India retail launch/official availability needs confirmation",
      "validation_note": "AVAILABILITY CAUTION: one market tracker previously labelled India launch status as not launched; verify a genuine India SKU/warranty.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Edge%2070",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Edge%2070",
      "official_spec_url": "https://motorola-mobility-en-in--tst1.custhelp.com/app/answers/detail/a_id/193059",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Edge%2070%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 1,
          "overall_rank": 10
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-nothing-phone-4a-pro",
    "brand_id": "brand-nothing",
    "name": "Nothing Phone (4a) Pro",
    "slug": "nothing-phone-4a-pro",
    "brand": {
      "id": "brand-nothing",
      "name": "Nothing",
      "country": "United Kingdom",
      "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80"
    },
    "price": 44780.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 84.55,
    "key_specs": {
      "processor_name": "Snapdragon 7 Gen 4",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5400,
      "charging_watt": 67,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 86.0,
      "camera_score": 86.0,
      "battery_score": 75.0,
      "display_score": 88.0,
      "value_score": 92.0,
      "build_score": 85.0,
      "software_score": 84.0,
      "overall_score": 84.55
    },
    "categories": [
      "budget-killer",
      "goat"
    ],
    "extra": {
      "source_number": 14,
      "india_price_snapshot": "\u20b944,780 reference listing",
      "availability_snapshot": "Released; current stock varies",
      "validation_note": "Confirm refresh rate, charging wattage, protection and current variant on the full specification sheet.",
      "amazon_search_url": "https://www.amazon.in/s?k=Nothing%20Phone%20%284a%29%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Nothing%20Phone%20%284a%29%20Pro",
      "official_spec_url": "https://www.gadgets360.com/nothing-phone-4a-pro-price-in-india-135856",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Nothing%20Phone%20%284a%29%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-goat"
      ],
      "category_slugs": [
        "budget-killer",
        "goat"
      ],
      "category_names": [
        "Budget Killer",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b940,001\u2013\u20b950,000",
        "\u20b940,001\u2013\u20b950,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 2,
          "overall_rank": 14
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b940,001\u2013\u20b950,000",
          "tier_rank": 3,
          "overall_rank": 15
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-p4-power-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme P4 Power 5G",
    "slug": "realme-p4-power-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 29905.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71Rbz8CqUgL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 84.0,
    "key_specs": {
      "processor_name": "Dimensity 7400 Ultra",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 10001,
      "charging_watt": 80,
      "display_size_inch": 6.78,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 81.0,
      "battery_score": 91.0,
      "display_score": 84.0,
      "value_score": 90.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 84.0
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 59,
      "india_price_snapshot": "\u20b929,905\u2013\u20b930,999 observed base listing",
      "availability_snapshot": "Official realme store listing available",
      "validation_note": "Upper variants exceed \u20b930K; confirm exact base price.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20P4%20Power%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20P4%20Power%205G",
      "official_spec_url": "https://www.realme.com/in/realme-p4-power-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20P4%20Power%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 1,
          "overall_rank": 7
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-realme-p4r-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme P4R 5G",
    "slug": "realme-p4r-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 20999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 83.6,
    "key_specs": {
      "processor_name": "Dimensity 6300",
      "ram_gb": 4,
      "storage_gb": 128,
      "battery_mah": 8000,
      "charging_watt": 45,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 81.0,
      "battery_score": 89.0,
      "display_score": 84.0,
      "value_score": 90.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 83.6
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 58,
      "india_price_snapshot": "\u20b920,999 official-store reference",
      "availability_snapshot": "Official realme India page and store listing available",
      "validation_note": "PRICE-BAND MISMATCH: entry price is over \u20b920,000, not \u20b910,001\u2013\u20b920,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20P4R%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20P4R%205G",
      "official_spec_url": "https://www.realme.com/in/realme-p4r-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20P4R%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 3,
          "overall_rank": 6
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-moto-g84",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Moto G84 5G",
    "slug": "motorola-moto-g84-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 17999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 83.0,
    "key_specs": {
      "processor_name": "Snapdragon 695 5G",
      "ram_gb": 12,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 33,
      "display_size_inch": 6.55,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 13",
      "ip_rating": "IP54"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 72.0,
      "battery_score": 89.0,
      "display_score": 85.0,
      "value_score": 96.0,
      "build_score": 82.0,
      "software_score": 88.0,
      "overall_score": 83.0
    },
    "categories": [
      "battery-boss",
      "budget-killer"
    ],
    "extra": {}
  },
  {
    "id": "dev-vivo-v60e",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo V60e",
    "slug": "vivo-v60e",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 29999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/81iogWYVvBL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 83.0,
    "key_specs": {
      "processor_name": "Dimensity 7360-Turbo",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 6500,
      "charging_watt": 90,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 87.0,
      "battery_score": 80.0,
      "display_score": 84.0,
      "value_score": 90.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 83.0
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 40,
      "india_price_snapshot": "\u20b929,999 reference price",
      "availability_snapshot": "Listed; vivo India specification page available",
      "validation_note": "Check current software update promise and IP rating on full specs page.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20V60e",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20V60e",
      "official_spec_url": "https://www.vivo.com/in/products/param/v60e",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20V60e%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 1,
          "overall_rank": 7
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-moto-g67-power-5g",
    "brand_id": "motorola-uuid-0006",
    "name": "Moto G67 Power 5G",
    "slug": "moto-g67-power-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 22999.0,
    "currency": "INR",
    "image_url": "https://i.gadgets360cdn.com/large/moto_g67_power_1_1735301516716.jpg",
    "is_featured": false,
    "overall_score": 82.7,
    "key_specs": {
      "processor_name": "Snapdragon 7s Gen 2",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 30,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 81.0,
      "battery_score": 81.0,
      "display_score": 84.0,
      "value_score": 94.0,
      "build_score": 82.0,
      "software_score": 84.0,
      "overall_score": 82.7
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 6,
      "india_price_snapshot": "\u20b922,999 reference listing",
      "availability_snapshot": "Listed; current seller availability may vary",
      "validation_note": "PRICE-BAND MISMATCH: base listing is above \u20b920,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=Moto%20G67%20Power%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Moto%20G67%20Power%205G",
      "official_spec_url": "https://en-in.support.motorola.com/app/answers/detail/a_id/189598",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Moto%20G67%20Power%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 3,
          "overall_rank": 6
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-motorola-edge-70-fusion",
    "brand_id": "motorola-uuid-0006",
    "name": "Motorola Edge 70 Fusion",
    "slug": "motorola-edge-70-fusion",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 28940.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 82.7,
    "key_specs": {
      "processor_name": "Snapdragon 7s Gen 4",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 68,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 81.0,
      "battery_score": 81.0,
      "display_score": 84.0,
      "value_score": 94.0,
      "build_score": 82.0,
      "software_score": 84.0,
      "overall_score": 82.7
    },
    "categories": [
      "budget-killer",
      "goat"
    ],
    "extra": {
      "source_number": 7,
      "india_price_snapshot": "\u20b928,940\u2013\u20b929,499 observed",
      "availability_snapshot": "Listed on Motorola India; multiple memory options",
      "validation_note": "Price depends on RAM/storage and bank offers.",
      "amazon_search_url": "https://www.amazon.in/s?k=Motorola%20Edge%2070%20Fusion",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Motorola%20Edge%2070%20Fusion",
      "official_spec_url": "https://en-in.support.motorola.com/app/answers/detail/a_id/192848",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Motorola%20Edge%2070%20Fusion%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-goat"
      ],
      "category_slugs": [
        "budget-killer",
        "goat"
      ],
      "category_names": [
        "Budget Killer",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000",
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 1,
          "overall_rank": 7
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 1,
          "overall_rank": 7
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-cmf-phone-2-pro",
    "brand_id": "brand-cmf",
    "name": "CMF Phone 2 Pro",
    "slug": "cmf-phone-2-pro",
    "brand": {
      "id": "brand-cmf",
      "name": "CMF",
      "country": "United Kingdom",
      "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80"
    },
    "price": 22999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 82.4,
    "key_specs": {
      "processor_name": "Dimensity 7300 Pro",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5000,
      "charging_watt": 33,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Nothing OS/Android 15 at launch",
      "ip_rating": "IP54"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 87.0,
      "battery_score": 75.0,
      "display_score": 84.0,
      "value_score": 94.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 82.4
    },
    "categories": [
      "budget-killer",
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 4,
      "india_price_snapshot": "\u20b922,999 reference listing; offers may differ",
      "availability_snapshot": "Released; current seller price varies",
      "validation_note": "PRICE-BAND MISMATCH against \u20b910,001\u2013\u20b920,000 at the observed reference price.",
      "amazon_search_url": "https://www.amazon.in/s?k=CMF%20Phone%202%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=CMF%20Phone%202%20Pro",
      "official_spec_url": "https://in.nothing.tech/products/cmf-phone-2-pro",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=CMF%20Phone%202%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "budget-killer",
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Budget Killer",
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000",
        "\u20b910,001\u2013\u20b920,000",
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 1,
          "overall_rank": 4
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 2,
          "overall_rank": 5
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 1,
          "overall_rank": 4
        }
      ],
      "recommendation_count": 3
    }
  },
  {
    "id": "dev-redmi-note-15-5g",
    "brand_id": "brand-redmi",
    "name": "Redmi Note 15 5G",
    "slug": "redmi-note-15-5g",
    "brand": {
      "id": "brand-redmi",
      "name": "Redmi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 22775.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 82.4,
    "key_specs": {
      "processor_name": "Snapdragon 6 Gen 3",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5520,
      "charging_watt": 45,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 108,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 80.0,
      "camera_score": 87.0,
      "battery_score": 75.0,
      "display_score": 84.0,
      "value_score": 94.0,
      "build_score": 82.0,
      "software_score": 78.0,
      "overall_score": 82.4
    },
    "categories": [
      "budget-killer",
      "camera-champ"
    ],
    "extra": {
      "source_number": 9,
      "india_price_snapshot": "\u20b922,775 observed reference price",
      "availability_snapshot": "Listed; current price varies by variant",
      "validation_note": "Use current retailer price, not launch price.",
      "amazon_search_url": "https://www.amazon.in/s?k=Redmi%20Note%2015%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Redmi%20Note%2015%205G",
      "official_spec_url": "https://www.mi.com/in/product/redmi-note-15-5g/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Redmi%20Note%2015%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-camera-champ"
      ],
      "category_slugs": [
        "budget-killer",
        "camera-champ"
      ],
      "category_names": [
        "Budget Killer",
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000",
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 3,
          "overall_rank": 9
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 3,
          "overall_rank": 9
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-moto-g35-5g",
    "brand_id": "motorola-uuid-0006",
    "name": "Moto G35 5G",
    "slug": "moto-g35-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 12499.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 80.8,
    "key_specs": {
      "processor_name": "Unisoc T760",
      "ram_gb": 4,
      "storage_gb": 128,
      "battery_mah": 5000,
      "charging_watt": 18,
      "display_size_inch": 6.72,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP52"
    },
    "scores": {
      "performance_score": 79.0,
      "camera_score": 81.0,
      "battery_score": 75.0,
      "display_score": 81.0,
      "value_score": 96.0,
      "build_score": 78.0,
      "software_score": 84.0,
      "overall_score": 80.8
    },
    "categories": [
      "budget-killer",
      "gaming-guru",
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 1,
      "india_price_snapshot": "\u20b912,499\u2013\u20b913,999",
      "availability_snapshot": "Listed; base variant priced above the file\u2019s \u20b910K cap",
      "validation_note": "PRICE-BAND MISMATCH: current base listing exceeds \u20b910,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=Moto%20G35%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Moto%20G35%205G",
      "official_spec_url": "https://en-in.support.motorola.com/app/answers/detail/a_id/187376",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Moto%20G35%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru",
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru",
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru",
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Up to \u20b910,000",
        "Up to \u20b910,000",
        "Up to \u20b910,000",
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Up to \u20b910,000",
          "tier_rank": 1,
          "overall_rank": 1
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Up to \u20b910,000",
          "tier_rank": 1,
          "overall_rank": 1
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Up to \u20b910,000",
          "tier_rank": 1,
          "overall_rank": 1
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Up to \u20b910,000",
          "tier_rank": 1,
          "overall_rank": 1
        }
      ],
      "recommendation_count": 4
    }
  },
  {
    "id": "dev-moto-g37-power-5g",
    "brand_id": "motorola-uuid-0006",
    "name": "Moto G37 Power 5G",
    "slug": "moto-g37-power-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 16948.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 80.3,
    "key_specs": {
      "processor_name": "Dimensity 6400",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 7000,
      "charging_watt": 30,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 89.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 84.0,
      "overall_score": 80.3
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 57,
      "india_price_snapshot": "\u20b916,948 reference price",
      "availability_snapshot": "In-stock price listing reported",
      "validation_note": "Check IP rating and exact storage variant on full listing.",
      "amazon_search_url": "https://www.amazon.in/s?k=Moto%20G37%20Power%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Moto%20G37%20Power%205G",
      "official_spec_url": "https://www.91mobiles.com/moto-g37-power-5g-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Moto%20G37%20Power%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 2,
          "overall_rank": 5
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-moto-g77-power-5g",
    "brand_id": "motorola-uuid-0006",
    "name": "Moto G77 Power 5G",
    "slug": "moto-g77-power-5g",
    "brand": {
      "id": "motorola-uuid-0006",
      "name": "Motorola",
      "country": "United States",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 18999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 80.3,
    "key_specs": {
      "processor_name": "Dimensity 6400",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 30,
      "display_size_inch": 6.72,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP64"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 89.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 84.0,
      "overall_score": 80.3
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 60,
      "india_price_snapshot": "\u20b918,999 official Motorola store price",
      "availability_snapshot": "Motorola page showed currently out of stock",
      "validation_note": "OUT OF STOCK on official page at capture; also below the \u20b920K lower edge of its source tier.",
      "amazon_search_url": "https://www.amazon.in/s?k=Moto%20G77%20Power%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Moto%20G77%20Power%205G",
      "official_spec_url": "https://www.motorola.in/smartphones-moto-g77-power/p?skuId=689",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Moto%20G77%20Power%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 2,
          "overall_rank": 8
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-iqoo-z11x-5g",
    "brand_id": "brand-iqoo",
    "name": "iQOO Z11x 5G",
    "slug": "iqoo-z11x-5g",
    "brand": {
      "id": "brand-iqoo",
      "name": "iQOO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80"
    },
    "price": 18999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 80.1,
    "key_specs": {
      "processor_name": "Dimensity 7400-Turbo",
      "ram_gb": 6,
      "storage_gb": 128,
      "battery_mah": 7200,
      "charging_watt": 44,
      "display_size_inch": 6.76,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 79.0,
      "camera_score": 75.0,
      "battery_score": 81.0,
      "display_score": 81.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 80.1
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 28,
      "india_price_snapshot": "\u20b918,999 launch starting price; seller listings vary",
      "availability_snapshot": "Official iQOO India listing available",
      "validation_note": "Check live price; a store page displayed a substantially higher MRP/list price.",
      "amazon_search_url": "https://www.amazon.in/s?k=iQOO%20Z11x%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=iQOO%20Z11x%205G",
      "official_spec_url": "https://www.iqoo.com/in/products/param/z11x",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=iQOO%20Z11x%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 3,
          "overall_rank": 9
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-realme-c83-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme C83 5G",
    "slug": "realme-c83-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 17499.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 80.0,
    "key_specs": {
      "processor_name": "Dimensity 6300",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 7000,
      "charging_watt": 15,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 13,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 89.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 80.0
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 56,
      "india_price_snapshot": "\u20b917,499 (tracker) / \u20b919,999 official store snapshot for base",
      "availability_snapshot": "Listed; variant price varies substantially by seller",
      "validation_note": "Check current official price: realme store and tracker prices differed.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20C83%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20C83%205G",
      "official_spec_url": "https://www.realme.com/in/realme-c83/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20C83%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 1,
          "overall_rank": 4
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-samsung-galaxy-m17-5g",
    "brand_id": "samsung-uuid-0001",
    "name": "Samsung Galaxy M17 5G",
    "slug": "samsung-galaxy-m17-5g",
    "brand": {
      "id": "samsung-uuid-0001",
      "name": "Samsung",
      "country": "South Korea",
      "logo_url": "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80"
    },
    "price": 14999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/81f43KRVFNL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 79.5,
    "key_specs": {
      "processor_name": "No confirmed spec record for the exact name \u201cGalaxy M17 5G\u201d. The separately documented India model is Galaxy M17e 5G: Dimensity 6300, 6.7-inch HD+ 120Hz LCD, 50MP + 2MP rear, 8MP front, 6,000mAh, 25W, Android 16.",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6000,
      "charging_watt": 25,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 81.0,
      "battery_score": 78.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 88.0,
      "overall_score": 79.5
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 39,
      "india_price_snapshot": "No verified India listing under this exact model name",
      "availability_snapshot": "Exact name mismatch; a Galaxy M17e 5G is listed in India",
      "validation_note": "MODEL-NAME MISMATCH: do not import M17e specs into a database record named M17 without correcting/confirming the model.",
      "amazon_search_url": "https://www.amazon.in/s?k=Samsung%20Galaxy%20M17%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Samsung%20Galaxy%20M17%205G",
      "official_spec_url": "https://news.samsung.com/in/samsung-launches-galaxy-m17e-5g-redefining-the-smartphone-experience-for-indias-young-on-the-go-generation",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Samsung%20Galaxy%20M17%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000",
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 1,
          "overall_rank": 4
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 3,
          "overall_rank": 6
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-13-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme 13+ 5G",
    "slug": "realme-13-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 17999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 79.3,
    "key_specs": {
      "processor_name": "Dimensity 7300 Energy",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5000,
      "charging_watt": 80,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 79.0,
      "camera_score": 75.0,
      "battery_score": 77.0,
      "display_score": 81.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 79.3
    },
    "categories": [
      "gaming-guru"
    ],
    "extra": {
      "source_number": 23,
      "india_price_snapshot": "Price not freshly confirmed; typically mid-\u20b9teens",
      "availability_snapshot": "Older model; verify current stock",
      "validation_note": "Check current update policy and stock.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%2013%2B%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%2013%2B%205G",
      "official_spec_url": "https://www.realme.com/in/realme-13-plus-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%2013%2B%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "gaming-guru"
      ],
      "category_names": [
        "Gaming Guru"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 1,
          "overall_rank": 4
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-ai-pulse-2",
    "brand_id": "brand-ai",
    "name": "AI+ Pulse 2",
    "slug": "ai-pulse-2",
    "brand": {
      "id": "brand-ai",
      "name": "AI+",
      "country": "India",
      "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80"
    },
    "price": 10497.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 79.0,
    "key_specs": {
      "processor_name": "Unisoc T7250",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 6000,
      "charging_watt": 67,
      "display_size_inch": 6.75,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP64"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 81.0,
      "battery_score": 78.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 79.0
    },
    "categories": [
      "camera-champ"
    ],
    "extra": {
      "source_number": 38,
      "india_price_snapshot": "\u20b910,497 starting reference",
      "availability_snapshot": "Retail listing available; variant prices vary",
      "validation_note": "PRICE-BAND MISMATCH: observed base price is above \u20b910,000.",
      "amazon_search_url": "https://www.amazon.in/s?k=AI%2B%20Pulse%202",
      "flipkart_search_url": "https://www.flipkart.com/search?q=AI%2B%20Pulse%202",
      "official_spec_url": "https://www.gadgets360.com/ai-plus-pulse-2-price-in-india-135808",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=AI%2B%20Pulse%202%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ"
      ],
      "category_slugs": [
        "camera-champ"
      ],
      "category_names": [
        "Camera Champ"
      ],
      "budget_tiers": [
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Up to \u20b910,000",
          "tier_rank": 3,
          "overall_rank": 3
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-poco-x7-5g",
    "brand_id": "brand-poco",
    "name": "POCO X7 5G",
    "slug": "poco-x7-5g",
    "brand": {
      "id": "brand-poco",
      "name": "POCO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1556656793-08538906a9f8?w=400&auto=format&fit=crop&q=80"
    },
    "price": 17999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/61VbL42BqXL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 78.9,
    "key_specs": {
      "processor_name": "Dimensity 7300 Ultra",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5500,
      "charging_watt": 67,
      "display_size_inch": 6.67,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP66/IP68"
    },
    "scores": {
      "performance_score": 79.0,
      "camera_score": 75.0,
      "battery_score": 75.0,
      "display_score": 81.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 78.9
    },
    "categories": [
      "gaming-guru",
      "goat"
    ],
    "extra": {
      "source_number": 24,
      "india_price_snapshot": "\u20b917,999 reference price",
      "availability_snapshot": "Listed in price trackers",
      "validation_note": "Check exact charger wattage and current stock on retailer listing.",
      "amazon_search_url": "https://www.amazon.in/s?k=POCO%20X7%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=POCO%20X7%205G",
      "official_spec_url": "https://www.gadgets360.com/poco-x7-5g-price-in-india-130411",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=POCO%20X7%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-goat"
      ],
      "category_slugs": [
        "gaming-guru",
        "goat"
      ],
      "category_names": [
        "Gaming Guru",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000",
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 2,
          "overall_rank": 5
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 2,
          "overall_rank": 5
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-p4x-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme P4x 5G",
    "slug": "realme-p4x-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 18999.0,
    "currency": "INR",
    "image_url": "https://static1.pocketlintimages.com/wordpress/wp-content/uploads/wm/2024/03/realme-p-series-5g-promo.jpg",
    "is_featured": false,
    "overall_score": 78.8,
    "key_specs": {
      "processor_name": "Dimensity 7400 Ultra",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 7000,
      "charging_watt": 45,
      "display_size_inch": 6.72,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 81.0,
      "display_score": 78.0,
      "value_score": 96.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 78.8
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 5,
      "india_price_snapshot": "\u20b918,999 approximate base listing",
      "availability_snapshot": "Current model page available",
      "validation_note": "Check variant and current offer price.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%20P4x%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%20P4x%205G",
      "official_spec_url": "https://www.realme.com/in/realme-p4x-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%20P4x%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 2,
          "overall_rank": 5
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-tecno-spark-go-3",
    "brand_id": "brand-tecno",
    "name": "Tecno Spark Go 3",
    "slug": "tecno-spark-go-3",
    "brand": {
      "id": "brand-tecno",
      "name": "Tecno",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=400&auto=format&fit=crop&q=80"
    },
    "price": 11698.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 78.8,
    "key_specs": {
      "processor_name": "Unisoc T7250",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 5000,
      "charging_watt": 15,
      "display_size_inch": 6.745,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 13,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 83.0,
      "display_score": 78.0,
      "value_score": 92.0,
      "build_score": 78.0,
      "software_score": 78.0,
      "overall_score": 78.8
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 55,
      "india_price_snapshot": "\u20b911,698\u2013\u20b911,699 reference price",
      "availability_snapshot": "Amazon/Croma/Flipkart listings reported",
      "validation_note": "PRICE-BAND MISMATCH: current listing above \u20b910,000; not a 5G phone.",
      "amazon_search_url": "https://www.amazon.in/s?k=Tecno%20Spark%20Go%203",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Tecno%20Spark%20Go%203",
      "official_spec_url": "https://www.91mobiles.com/tecno-spark-go-3-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Tecno%20Spark%20Go%203%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Up to \u20b910,000",
          "tier_rank": 3,
          "overall_rank": 3
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-nothing-phone-3a-lite",
    "brand_id": "brand-nothing",
    "name": "Nothing Phone (3a) Lite",
    "slug": "nothing-phone-3a-lite",
    "brand": {
      "id": "brand-nothing",
      "name": "Nothing",
      "country": "United Kingdom",
      "logo_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=400&auto=format&fit=crop&q=80"
    },
    "price": 19999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1616469829941-c7200edec809?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 77.9,
    "key_specs": {
      "processor_name": "Dimensity 7300 Pro",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5000,
      "charging_watt": 33,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Nothing OS 3.5 / Android 15 at launch",
      "ip_rating": "IP54"
    },
    "scores": {
      "performance_score": 74.0,
      "camera_score": 75.0,
      "battery_score": 75.0,
      "display_score": 78.0,
      "value_score": 96.0,
      "build_score": 78.0,
      "software_score": 84.0,
      "overall_score": 77.9
    },
    "categories": [
      "budget-killer"
    ],
    "extra": {
      "source_number": 8,
      "india_price_snapshot": "\u20b919,999 launch price (8/128GB); third-party listings vary",
      "availability_snapshot": "India launch reported; verify current seller stock",
      "validation_note": "PRICE/AVAILABILITY CONFLICT: aggregator quotes differ from India launch price; verify seller before listing.",
      "amazon_search_url": "https://www.amazon.in/s?k=Nothing%20Phone%20%283a%29%20Lite",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Nothing%20Phone%20%283a%29%20Lite",
      "official_spec_url": "https://nothing.community/en/d/47798-phone-3a-lite-india-launch",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Nothing%20Phone%20%283a%29%20Lite%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer"
      ],
      "category_slugs": [
        "budget-killer"
      ],
      "category_names": [
        "Budget Killer"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 2,
          "overall_rank": 8
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-vivo-t5-pro",
    "brand_id": "vivo-uuid-0007",
    "name": "vivo T5 Pro",
    "slug": "vivo-t5-pro",
    "brand": {
      "id": "vivo-uuid-0007",
      "name": "Vivo",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80"
    },
    "price": 32999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 76.5,
    "key_specs": {
      "processor_name": "Snapdragon 7s Gen 4",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 9020,
      "charging_watt": 90,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 16",
      "ip_rating": "IP68/IP69"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 68.0,
      "battery_score": 91.0,
      "display_score": 72.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 76.5
    },
    "categories": [
      "battery-boss",
      "goat"
    ],
    "extra": {
      "source_number": 61,
      "india_price_snapshot": "Current base price not freshly captured; commonly around \u20b930K class",
      "availability_snapshot": "Official vivo India spec page available",
      "validation_note": "Verify display refresh rate, cameras and current price on the linked spec/store page.",
      "amazon_search_url": "https://www.amazon.in/s?k=vivo%20T5%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=vivo%20T5%20Pro",
      "official_spec_url": "https://www.vivo.com/in/product/productSpecification?id=829",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=vivo%20T5%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss",
        "cat-goat"
      ],
      "category_slugs": [
        "battery-boss",
        "goat"
      ],
      "category_names": [
        "Battery Boss",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b930,001\u2013\u20b940,000",
        "\u20b930,001\u2013\u20b940,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 1,
          "overall_rank": 10
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b930,001\u2013\u20b940,000",
          "tier_rank": 2,
          "overall_rank": 11
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-iqoo-z10r-5g",
    "brand_id": "brand-iqoo",
    "name": "iQOO Z10R 5G",
    "slug": "iqoo-z10r-5g",
    "brand": {
      "id": "brand-iqoo",
      "name": "iQOO",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80"
    },
    "price": 19999.0,
    "currency": "INR",
    "image_url": "https://m.media-amazon.com/images/I/71RMv+bfJnL._SX679_.jpg",
    "is_featured": false,
    "overall_score": 76.2,
    "key_specs": {
      "processor_name": "Dimensity 7400",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 5700,
      "charging_watt": 44,
      "display_size_inch": 6.77,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 73.0,
      "camera_score": 74.0,
      "battery_score": 75.0,
      "display_score": 75.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 76.2
    },
    "categories": [
      "gaming-guru",
      "camera-champ"
    ],
    "extra": {
      "source_number": 25,
      "india_price_snapshot": "Price not freshly confirmed; launch segment around \u20b920K",
      "availability_snapshot": "Official iQOO spec page available",
      "validation_note": "Current variant price and IP rating need retailer/official confirmation.",
      "amazon_search_url": "https://www.amazon.in/s?k=iQOO%20Z10R%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=iQOO%20Z10R%205G",
      "official_spec_url": "https://www.iqoo.com/in/products/param/z10r-5g",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=iQOO%20Z10R%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-camera-champ"
      ],
      "category_slugs": [
        "gaming-guru",
        "camera-champ"
      ],
      "category_names": [
        "Gaming Guru",
        "Camera Champ"
      ],
      "budget_tiers": [
        "\u20b910,001\u2013\u20b920,000",
        "\u20b910,001\u2013\u20b920,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 3,
          "overall_rank": 6
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b910,001\u2013\u20b920,000",
          "tier_rank": 3,
          "overall_rank": 6
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-realme-15-pro-5g",
    "brand_id": "realme-uuid-0008",
    "name": "realme 15 Pro 5G",
    "slug": "realme-15-pro-5g",
    "brand": {
      "id": "realme-uuid-0008",
      "name": "Realme",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 29999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": true,
    "overall_score": 76.1,
    "key_specs": {
      "processor_name": "Snapdragon 7 Gen 4",
      "ram_gb": 8,
      "storage_gb": 128,
      "battery_mah": 7000,
      "charging_watt": 80,
      "display_size_inch": 6.8,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 74.0,
      "battery_score": 83.0,
      "display_score": 72.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 76.1
    },
    "categories": [
      "camera-champ",
      "goat"
    ],
    "extra": {
      "source_number": 41,
      "india_price_snapshot": "Price not freshly captured; mid-\u20b930K range",
      "availability_snapshot": "Listed; official realme India page available",
      "validation_note": "Check current price/stock; exact band can vary by variant.",
      "amazon_search_url": "https://www.amazon.in/s?k=realme%2015%20Pro%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=realme%2015%20Pro%205G",
      "official_spec_url": "https://www.realme.com/in/realme-15-pro-5g/specs",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=realme%2015%20Pro%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-camera-champ",
        "cat-goat"
      ],
      "category_slugs": [
        "camera-champ",
        "goat"
      ],
      "category_names": [
        "Camera Champ",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000",
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 2,
          "overall_rank": 8
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 3,
          "overall_rank": 9
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-itel-zeno-300-4g",
    "brand_id": "brand-itel",
    "name": "Itel Zeno 300 4G",
    "slug": "itel-zeno-300-4g",
    "brand": {
      "id": "brand-itel",
      "name": "Itel",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 9199.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 75.5,
    "key_specs": {
      "processor_name": "The India sources conflict: Gadgets360 lists Unisoc T7100, Android 16 Go, 6,000mAh and 8MP rear",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 6000,
      "charging_watt": 67,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 8,
      "five_g": false,
      "os": "Android 16",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 68.0,
      "battery_score": 86.0,
      "display_score": 72.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 75.5
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 53,
      "india_price_snapshot": "\u20b99,199 (Gadgets360) / \u20b99,649 (91mobiles) snapshots",
      "availability_snapshot": "Listed; price trackers disagree on details",
      "validation_note": "SPECIFICATION CONFLICT across reputable trackers. Treat as provisional and check the physical product SKU.",
      "amazon_search_url": "https://www.amazon.in/s?k=Itel%20Zeno%20300%204G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Itel%20Zeno%20300%204G",
      "official_spec_url": "https://www.gadgets360.com/itel-zeno-300-price-in-india-137621",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Itel%20Zeno%20300%204G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Up to \u20b910,000",
          "tier_rank": 1,
          "overall_rank": 1
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-lava-bold-n1-5g",
    "brand_id": "brand-lava",
    "name": "Lava Bold N1 5G",
    "slug": "lava-bold-n1-5g",
    "brand": {
      "id": "brand-lava",
      "name": "Lava",
      "country": "India",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 9999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 75.4,
    "key_specs": {
      "processor_name": "Unisoc T765",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 5000,
      "charging_watt": 18,
      "display_size_inch": 6.75,
      "refresh_rate_hz": 90,
      "camera_primary_mp": 13,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP54"
    },
    "scores": {
      "performance_score": 73.0,
      "camera_score": 68.0,
      "battery_score": 75.0,
      "display_score": 75.0,
      "value_score": 98.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 75.4
    },
    "categories": [
      "budget-killer",
      "gaming-guru"
    ],
    "extra": {
      "source_number": 3,
      "india_price_snapshot": "\u20b99,999 observed for 4/64GB; higher variants vary",
      "availability_snapshot": "Some listings show out-of-stock or higher seller prices",
      "validation_note": "Check exact variant: only the base 4/64GB price is within \u20b910K.",
      "amazon_search_url": "https://www.amazon.in/s?k=Lava%20Bold%20N1%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Lava%20Bold%20N1%205G",
      "official_spec_url": "https://www.91mobiles.com/lava-bold-n1-5g-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Lava%20Bold%20N1%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-gaming-guru"
      ],
      "category_slugs": [
        "budget-killer",
        "gaming-guru"
      ],
      "category_names": [
        "Budget Killer",
        "Gaming Guru"
      ],
      "budget_tiers": [
        "Up to \u20b910,000",
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Up to \u20b910,000",
          "tier_rank": 3,
          "overall_rank": 3
        },
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Up to \u20b910,000",
          "tier_rank": 2,
          "overall_rank": 2
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-oneplus-nord-5-5g",
    "brand_id": "oneplus-uuid-0003",
    "name": "OnePlus Nord 5 5G",
    "slug": "oneplus-nord-5-5g",
    "brand": {
      "id": "oneplus-uuid-0003",
      "name": "OnePlus",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=400&auto=format&fit=crop&q=80"
    },
    "price": 29999.0,
    "currency": "INR",
    "image_url": "https://image01.oneplus.net/ebp/202409/26/1-m00-5e-58-cpgm7mcuylqat2gqaawpd06okjw515.png",
    "is_featured": true,
    "overall_score": 75.3,
    "key_specs": {
      "processor_name": "Snapdragon 8s Gen 3",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 67,
      "display_size_inch": 6.83,
      "refresh_rate_hz": 144,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 73.0,
      "camera_score": 68.0,
      "battery_score": 75.0,
      "display_score": 75.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 84.0,
      "overall_score": 75.3
    },
    "categories": [
      "gaming-guru",
      "goat"
    ],
    "extra": {
      "source_number": 26,
      "india_price_snapshot": "Price not freshly confirmed; around \u20b930K class",
      "availability_snapshot": "Released; verify current availability",
      "validation_note": "Use linked official/spec search; exact live India price not captured.",
      "amazon_search_url": "https://www.amazon.in/s?k=OnePlus%20Nord%205%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=OnePlus%20Nord%205%205G",
      "official_spec_url": "https://www.google.com/search?q=OnePlus+Nord+5+India+official+specifications+price",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=OnePlus%20Nord%205%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-goat"
      ],
      "category_slugs": [
        "gaming-guru",
        "goat"
      ],
      "category_names": [
        "Gaming Guru",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "\u20b920,001\u2013\u20b930,000",
        "\u20b920,001\u2013\u20b930,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 1,
          "overall_rank": 7
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "\u20b920,001\u2013\u20b930,000",
          "tier_rank": 2,
          "overall_rank": 8
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-redmi-a4-5g",
    "brand_id": "brand-redmi",
    "name": "Redmi A4 5G",
    "slug": "redmi-a4-5g",
    "brand": {
      "id": "brand-redmi",
      "name": "Redmi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 8499.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 75.0,
    "key_specs": {
      "processor_name": "Snapdragon 4s Gen 2",
      "ram_gb": 4,
      "storage_gb": 64,
      "battery_mah": 5160,
      "charging_watt": 18,
      "display_size_inch": 6.88,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP52"
    },
    "scores": {
      "performance_score": 73.0,
      "camera_score": 68.0,
      "battery_score": 75.0,
      "display_score": 75.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 75.0
    },
    "categories": [
      "gaming-guru",
      "goat"
    ],
    "extra": {
      "source_number": 22,
      "india_price_snapshot": "Price not freshly confirmed; historical base near \u20b98,499",
      "availability_snapshot": "Older model; verify current stock",
      "validation_note": "Check exact current street price.",
      "amazon_search_url": "https://www.amazon.in/s?k=Redmi%20A4%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Redmi%20A4%205G",
      "official_spec_url": "https://www.mi.com/in/product/redmi-a4-5g/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Redmi%20A4%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-gaming-guru",
        "cat-goat"
      ],
      "category_slugs": [
        "gaming-guru",
        "goat"
      ],
      "category_names": [
        "Gaming Guru",
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Up to \u20b910,000",
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-gaming-guru",
          "category_name": "Gaming Guru",
          "tier": "Up to \u20b910,000",
          "tier_rank": 3,
          "overall_rank": 3
        },
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Up to \u20b910,000",
          "tier_rank": 2,
          "overall_rank": 2
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-redmi-13c-5g",
    "brand_id": "brand-redmi",
    "name": "Redmi 13C 5G",
    "slug": "redmi-13c-5g",
    "brand": {
      "id": "brand-redmi",
      "name": "Redmi",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 9499.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 74.9,
    "key_specs": {
      "processor_name": "Dimensity 6100+",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 18,
      "display_size_inch": 6.74,
      "refresh_rate_hz": 90,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 13",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 74.0,
      "battery_score": 75.0,
      "display_score": 72.0,
      "value_score": 98.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 74.9
    },
    "categories": [
      "budget-killer",
      "camera-champ"
    ],
    "extra": {
      "source_number": 2,
      "india_price_snapshot": "Price not reliably captured",
      "availability_snapshot": "Model page available; live stock not confirmed",
      "validation_note": "Older model; check present stock and exact variant.",
      "amazon_search_url": "https://www.amazon.in/s?k=Redmi%2013C%205G",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Redmi%2013C%205G",
      "official_spec_url": "https://www.mi.com/in/product/redmi-13c-5g/specs/",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Redmi%2013C%205G%20smartphone%20official%20product%20images",
      "categories": [
        "cat-budget-killer",
        "cat-camera-champ"
      ],
      "category_slugs": [
        "budget-killer",
        "camera-champ"
      ],
      "category_names": [
        "Budget Killer",
        "Camera Champ"
      ],
      "budget_tiers": [
        "Up to \u20b910,000",
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-budget-killer",
          "category_name": "Budget Killer",
          "tier": "Up to \u20b910,000",
          "tier_rank": 2,
          "overall_rank": 2
        },
        {
          "category_id": "cat-camera-champ",
          "category_name": "Camera Champ",
          "tier": "Up to \u20b910,000",
          "tier_rank": 2,
          "overall_rank": 2
        }
      ],
      "recommendation_count": 2
    }
  },
  {
    "id": "dev-itel-city-100",
    "brand_id": "brand-itel",
    "name": "Itel City 100",
    "slug": "itel-city-100",
    "brand": {
      "id": "brand-itel",
      "name": "Itel",
      "country": "China",
      "logo_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=400&auto=format&fit=crop&q=80"
    },
    "price": 7599.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 74.9,
    "key_specs": {
      "processor_name": "Unisoc T7250",
      "ram_gb": 4,
      "storage_gb": 128,
      "battery_mah": 5200,
      "charging_watt": 18,
      "display_size_inch": 6.75,
      "refresh_rate_hz": 90,
      "camera_primary_mp": 13,
      "five_g": true,
      "os": "Android 14",
      "ip_rating": "IP64"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 68.0,
      "battery_score": 83.0,
      "display_score": 72.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 74.9
    },
    "categories": [
      "battery-boss"
    ],
    "extra": {
      "source_number": 54,
      "india_price_snapshot": "\u20b97,599 reference price",
      "availability_snapshot": "91mobiles reported out-of-stock; other tracker has price data",
      "validation_note": "OUT OF STOCK on 91mobiles snapshot; availability unconfirmed.",
      "amazon_search_url": "https://www.amazon.in/s?k=Itel%20City%20100",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Itel%20City%20100",
      "official_spec_url": "https://www.91mobiles.com/itel-city-100-price-in-india",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Itel%20City%20100%20smartphone%20official%20product%20images",
      "categories": [
        "cat-battery-boss"
      ],
      "category_slugs": [
        "battery-boss"
      ],
      "category_names": [
        "Battery Boss"
      ],
      "budget_tiers": [
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-battery-boss",
          "category_name": "Battery Boss",
          "tier": "Up to \u20b910,000",
          "tier_rank": 2,
          "overall_rank": 2
        }
      ],
      "recommendation_count": 1
    }
  },
  {
    "id": "dev-lava-bold-n1-pro",
    "brand_id": "brand-lava",
    "name": "Lava Bold N1 Pro",
    "slug": "lava-bold-n1-pro",
    "brand": {
      "id": "brand-lava",
      "name": "Lava",
      "country": "India",
      "logo_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=400&auto=format&fit=crop&q=80"
    },
    "price": 8999.0,
    "currency": "INR",
    "image_url": "https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&auto=format&fit=crop&q=80",
    "is_featured": false,
    "overall_score": 73.3,
    "key_specs": {
      "processor_name": "A reliable, model-specific specification sheet was not located in the sources captured for this pass. Do not infer chipset, camera, battery, software or water-resistance details from a similarly named model. Use the linked model lookup to confirm the exact India variant before adding it to the production catalogue.",
      "ram_gb": 8,
      "storage_gb": 256,
      "battery_mah": 5000,
      "charging_watt": 67,
      "display_size_inch": 6.7,
      "refresh_rate_hz": 120,
      "camera_primary_mp": 50,
      "five_g": true,
      "os": "Android 15",
      "ip_rating": "IP68"
    },
    "scores": {
      "performance_score": 68.0,
      "camera_score": 68.0,
      "battery_score": 75.0,
      "display_score": 72.0,
      "value_score": 94.0,
      "build_score": 72.0,
      "software_score": 78.0,
      "overall_score": 73.3
    },
    "categories": [
      "goat"
    ],
    "extra": {
      "source_number": 65,
      "india_price_snapshot": "Not reliably captured in this research pass",
      "availability_snapshot": "Current India stock/official SKU not independently confirmed",
      "validation_note": "RESEARCH GAP: exact model-level facts require validation.",
      "amazon_search_url": "https://www.amazon.in/s?k=Lava%20Bold%20N1%20Pro",
      "flipkart_search_url": "https://www.flipkart.com/search?q=Lava%20Bold%20N1%20Pro",
      "official_spec_url": "https://www.google.com/search?q=Lava%20Bold%20N1%20Pro%20India%20official%20specifications%20price",
      "image_gallery_search_url": "https://www.google.com/search?tbm=isch&q=Lava%20Bold%20N1%20Pro%20smartphone%20official%20product%20images",
      "categories": [
        "cat-goat"
      ],
      "category_slugs": [
        "goat"
      ],
      "category_names": [
        "G.O.A.T"
      ],
      "budget_tiers": [
        "Up to \u20b910,000"
      ],
      "placements": [
        {
          "category_id": "cat-goat",
          "category_name": "G.O.A.T",
          "tier": "Up to \u20b910,000",
          "tier_rank": 3,
          "overall_rank": 3
        }
      ],
      "recommendation_count": 1
    }
  }
];

export const MOCK_HOME_PAYLOAD = {
  settings: {
    site: {
      name: 'RMDU Mobiles',
      tagline: 'Find the right phone, not the newest one.',
    },
    hero: {
      eyebrow: "Don't Just Upgrade Your Phone",
      title: 'Upgrade Your\nStatement',
      subtitle:
        'Score-driven smartphone recommendations for the Indian market. Real benchmarks, zero brand deals, and one honest answer to which phone you should actually buy.',
    },
  },
  stats: {
    devices: DEVICES.length,
    brands: BRANDS.length,
    categories: CATEGORIES.length,
  },
  categories: CATEGORIES,
  featured: DEVICES.filter(d => d.is_featured).slice(0, 8),
};

export function getMockDevice(slugOrId) {
  return DEVICES.find((d) => d.slug === slugOrId || d.id === slugOrId) || null;
}

export function getMockCategory(slug) {
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return null;
  const members = DEVICES.filter((d) => (d.categories || []).includes(slug)).map((d, i) => ({
    rank: i + 1,
    category_score: d.overall_score,
    device: d,
  }));
  return {
    ...cat,
    devices: members,
    meta: {
      page: 1,
      page_size: 12,
      total_items: members.length,
      total_pages: Math.ceil(members.length / 12) || 1,
    },
  };
}

export function getMockSearchResults(query = '', sort = 'relevance') {
  let list = [...DEVICES];
  if (query && query.trim()) {
    const q = query.toLowerCase();
    list = list.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.brand?.name || '').toLowerCase().includes(q) ||
        (d.key_specs?.processor_name || '').toLowerCase().includes(q)
    );
  }
  if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
  if (sort === 'score_desc' || sort === 'score') list.sort((a, b) => (b.overall_score || 0) - (a.overall_score || 0));

  return {
    items: list,
    meta: {
      page: 1,
      page_size: 100,
      total_items: list.length,
      total_pages: 1,
    },
  };
}
