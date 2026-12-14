"""The storefront's default content: the one place site copy may live in code.

Every editorial string, link, media URL and price band the public site shows is
a key of this dictionary. Nothing else in the codebase, and nothing in the
frontend, holds site copy.

How it is used:

* `scripts/seed_site_settings.py` writes each key as a row of `site_settings`
  (only keys that do not exist yet), so the admin can edit all of it under
  Admin → Site content.
* `services.site_service.public_settings()` serves the stored rows. A stored
  object is merged over its default field by field, so a row only has to hold
  the fields the admin changed, and a field added here later still appears.
  Lists (links, tiers, cards) are replaced whole.

Rules for changing this file:

* Add a new section here first, then render it in the frontend from
  `settings.<key>`. Never put a fallback string in a component.
* Keep the shapes stable; the frontend reads exactly these field names.
* `budget_tiers` and `priorities` are shared by the catalogue filter, the quiz
  and the advisor. Change them here (or in the admin), never in a component.
"""

from __future__ import annotations

from typing import Any, Dict

DEFAULT_SETTINGS: Dict[str, Any] = {
    "site": {
        "name": "RMDU Mobiles",
        "tagline": "Find the right phone, not the newest one.",
        "description": (
            "Score-driven phone recommendations for the Indian market. Real benchmarks, "
            "zero brand deals, and one clear answer to which phone you should actually buy."
        ),
        "preloader_tagline": "Upgrade Your Statement",
        "footer_tagline": "Independent Mobile Intelligence",
        "copyright": "RMDU Mobiles. All rights reserved. Built on integrity, clarity, and performance insight.",
    },
    # Background videos. Paths under /media are served from frontend/public/media;
    # any absolute URL (Supabase Storage, a CDN) works too.
    "media": {
        "hero": "/media/bgv5.mp4",
        "problem": "/media/bgv3.mp4",
        "collection": "/media/bgv4.mp4",
        "trust": "/media/bgv2.mp4",
        "offers": "/media/offer.mp4",
        "search": "/media/bgv4.mp4",
    },
    "hero": {
        "eyebrow": "Don't Just Upgrade Your Phone",
        "title": "Upgrade Your\nStatement",
        "subtitle": "Honest guidance. Full transparency. Zero bias.",
        "primary_cta": {"label": "Discover More", "href": "#problem"},
        "quiz_cta_label": "AI Recommendation Quiz",
    },
    "problem": {
        "label": "The Problem",
        "title": "Mobile Buying Is",
        "highlight": "Broken",
        "paragraphs": [
            "Shopkeepers push phones with the highest margins, not the best fit for you. Specs are "
            "confusing, reviews are paid, and real-world performance rarely matches marketing claims.",
            "RMDU cuts through the noise with benchmark-driven, zero-bias recommendations — so you "
            "get the right phone, not the most profitable one.",
        ],
    },
    "collection": {
        "label": "The Collection",
        "title": "Explore The Range",
        "featured_eyebrow": "Live from the catalog",
        "featured_title": "Trending picks",
        "featured_action": {"label": "Search the catalog", "href": "/search"},
    },
    "search": {
        "title": "Find your phone",
        "subtitle": "Precision benchmark scoring, honest price snapshots, and verified recommendations.",
        "placeholder": "Search a phone, e.g. Pixel 8a, Snapdragon, 5G...",
    },
    "trust": {
        "label": "Why RMDU",
        "title": "100% Data. 0% Bias.",
        # `icon` is a name from the frontend icon map (lib/icons.js).
        "features": [
            {"icon": "microscope", "title": "Benchmark-Driven", "body": "Real-world tests, not marketing specs."},
            {"icon": "scale", "title": "Zero Brand Partnerships", "body": "We don't take money from brands. Ever."},
            {"icon": "target", "title": "Tailored For You", "body": "Matched to how you actually use your phone."},
        ],
        "cta": {"label": "Discover More", "href": "#categories"},
    },
    "offers": {
        "label": "Exclusive",
        "title": "Offers & Deals",
        "description": "The best prices curated by RMDU — no hidden commissions.",
        # A null href renders the button disabled (no offers live yet).
        "cta": {"label": "Coming Soon", "href": None},
    },
    "nav": {
        # Extra menu entries after the live categories (which come from the DB).
        "links": [
            {"label": "Search Catalog", "tag": "Full Index", "href": "/search"},
            {"label": "Storefront", "tag": "Overview", "href": "/"},
            {"label": "About Us", "tag": "Transparency", "href": "/#trust"},
            {"label": "Exclusive Offers", "tag": "Curated Deals", "href": "/#offers"},
            {"label": "Contact Support", "tag": "Inquiries", "href": "mailto:contact@rmdumobile.com"},
        ],
        "drawer_note": "Independent Mobile Intelligence · Zero Paid Influence",
    },
    "footer": {
        "showcase_title": "Explore Further",
        "showcase_subtitle": "Continue Your Research",
        "features": [
            {
                "title": "Data-Backed Buying Advice",
                "body": "Every recommendation is based on practical testing, performance benchmarks, "
                "and transparent evaluation criteria.",
                "image": "/media/posters/goat.webp",
                "href": "/search?sort=score_desc",
            },
            {
                "title": "Category-Specific Expertise",
                "body": "From value devices to flagship performers, we map each model to real user "
                "needs and budgets.",
                "image": "/media/posters/camera.webp",
                "href": "/#categories",
            },
            {
                "title": "Independent & Transparent",
                "body": "No paid rankings, no hidden influence. Just clear, unbiased guidance to help "
                "you buy with confidence.",
                "image": "/media/posters/bgv3.webp",
                "href": "/#trust",
            },
        ],
        "links": [
            {"label": "Overview", "href": "/"},
            {"label": "The Problem", "href": "/#problem"},
            {"label": "Explore Range", "href": "/#categories"},
            {"label": "Why RMDU", "href": "/#trust"},
            {"label": "Offers & Deals", "href": "/#offers"},
            {"label": "Our Standards", "href": "/#standards"},
            {"label": "Search Catalog", "href": "/search"},
            {"label": "Account", "href": "/account"},
            {"label": "Contact", "href": "mailto:contact@rmdumobile.com"},
            {"label": "Business Enquiries", "href": "mailto:business@rmdumobile.com"},
        ],
        # [{"network": "youtube" | "instagram" | "linkedin" | "x", "href": "https://…"}].
        # Empty until real profile URLs exist; an entry without href is not shown.
        "social": [],
        "note": "Prices and availability are updated from the live catalog.",
    },
    # Price bands used by the catalogue filter, the quiz and the advisor.
    # `max: null` means no upper limit.
    "budget_tiers": [
        {"id": "sub-10k", "label": "Under ₹10,000", "min": 0, "max": 10000},
        {"id": "10k-20k", "label": "₹10,000 – ₹20,000", "min": 10001, "max": 20000},
        {"id": "20k-30k", "label": "₹20,000 – ₹30,000", "min": 20001, "max": 30000},
        {"id": "30k-40k", "label": "₹30,000 – ₹40,000", "min": 30001, "max": 40000},
        {"id": "40k-50k", "label": "₹40,000 – ₹50,000", "min": 40001, "max": 50000},
        {"id": "above-50k", "label": "Above ₹50,000", "min": 50001, "max": None},
    ],
    # Display copy for the recommendation engine's priorities. `id` must be a
    # `recommendation_rules.priority` value; the set of ids is fixed by the
    # engine (gaming, camera, battery, value, all-rounder). Removing an entry
    # hides that choice from the quiz and the advisor.
    "priorities": [
        {"id": "gaming", "label": "Gaming Guru", "title": "Competitive Gaming",
         "description": "Sustained performance, thermals and a fast display", "icon": "gamepad"},
        {"id": "camera", "label": "Camera Champ", "title": "Photography",
         "description": "Main sensor quality, low light and video", "icon": "camera"},
        {"id": "battery", "label": "Battery Boss", "title": "Battery Life",
         "description": "Long screen-on time and fast charging", "icon": "battery"},
        {"id": "value", "label": "Budget Killer", "title": "Value for Money",
         "description": "The most phone for every rupee", "icon": "banknote"},
        {"id": "all-rounder", "label": "G.O.A.T", "title": "No-Compromise All-Rounder",
         "description": "Strong everywhere: build, display, software", "icon": "crown"},
    ],
    "advisor": {
        "welcome": "Tell me your budget and what matters most. I'll pick from phones in our catalog.",
        "offline": "The assistant isn't available right now. Browse by category instead.",
    },
}

# Fallback hero video URLs per built-in category slug when migration 09 is not
# applied or a seeded category has no hero_video_url yet.
DEFAULT_CATEGORY_MEDIA: Dict[str, str] = {
    "budget-killer": "/media/budgetkiller.mp4",
    "gaming-guru": "/media/gaming guru.mp4",
    "camera-champ": "/media/camera.mp4",
    "battery-boss": "/media/battry.mp4",
    "goat": "/media/goat.mp4",
}
