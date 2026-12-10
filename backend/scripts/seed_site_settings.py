"""Write the default storefront content into `site_settings`.

The defaults live in `services/site_defaults.py`. This script creates one
`site_settings` row per section that does not exist yet, so every section shows
up in Admin → Site content, ready to edit. It never overwrites a row that
exists: whatever an admin has saved is kept.

Needs migration 09 (the `site_settings` table). Every write is audited the same
way an admin edit is.

Usage (from backend/)
    python scripts/seed_site_settings.py --dry-run   # list what would be created
    python scripts/seed_site_settings.py             # create the missing sections
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from core.errors import APIError  # noqa: E402
from services import site_settings_service  # noqa: E402
from services.site_defaults import DEFAULT_SETTINGS  # noqa: E402

DESCRIPTIONS = {
    "site": "Site name, tagline, SEO description, preloader and footer lines.",
    "media": "Background video URL for each home section (and the search page).",
    "hero": "Home hero: eyebrow, title (\\n = line break), subtitle, buttons.",
    "problem": "Home 'The Problem' section.",
    "collection": "Home 'Collection' section headings and the featured strip.",
    "search": "Search page: title, subtitle and the hint inside the search box.",
    "trust": "Home 'Why RMDU' section and its three cards (icon names: see CLAUDE.md).",
    "offers": "Home 'Offers' section. cta.href null = disabled button.",
    "nav": "Menu entries shown after the live categories, and the drawer note.",
    "footer": "Footer cards, links, social profiles ({network, href}) and note.",
    "budget_tiers": "Price bands for the catalogue filter, the quiz and the advisor.",
    "priorities": "Labels and copy for the engine priorities (quiz and advisor).",
    "advisor": "Advisor chat welcome and offline messages.",
}


async def main(dry_run: bool) -> int:
    created, kept = [], []
    for key, value in DEFAULT_SETTINGS.items():
        try:
            existing = await site_settings_service.get_setting(key)
        except APIError as exc:
            print(f"error: {exc.code}: {exc.message}")
            return 1
        if existing:
            kept.append(key)
            continue
        if not dry_run:
            await site_settings_service.upsert_setting(
                key, value=value, description=DESCRIPTIONS.get(key), is_public=True
            )
        created.append(key)

    verb = "would create" if dry_run else "created"
    print(f"{verb}: {', '.join(created) or 'nothing'}")
    print(f"kept (already set): {', '.join(kept) or 'nothing'}")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true")
    sys.exit(asyncio.run(main(parser.parse_args().dry_run)))
