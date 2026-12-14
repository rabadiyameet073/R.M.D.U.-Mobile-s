"""Site content comes from one place: defaults in site_defaults, rows in site_settings."""

from __future__ import annotations

import pytest

from services import advisor_service, site_service
from services.site_defaults import DEFAULT_CATEGORY_MEDIA, DEFAULT_SETTINGS


def test_every_storefront_section_has_a_default():
    for key in (
        "site", "media", "hero", "problem", "collection", "trust",
        "offers", "nav", "footer", "budget_tiers", "priorities", "advisor",
    ):
        assert key in DEFAULT_SETTINGS, key


def test_budget_tiers_are_ordered_and_contiguous():
    tiers = DEFAULT_SETTINGS["budget_tiers"]
    assert len({tier["id"] for tier in tiers}) == len(tiers)
    for lower, upper in zip(tiers, tiers[1:]):
        assert upper["min"] == lower["max"] + 1
    assert tiers[-1]["max"] is None


def test_priorities_cover_exactly_the_engine_keys():
    ids = {entry["id"] for entry in DEFAULT_SETTINGS["priorities"]}
    assert ids == set(advisor_service.CATEGORY_TO_PRIORITY.values())


def test_stored_object_merges_over_default_fields():
    merged = site_service.merge_setting(
        DEFAULT_SETTINGS["hero"], {"title": "New title"}
    )
    assert merged["title"] == "New title"
    # Untouched fields keep their default.
    assert merged["subtitle"] == DEFAULT_SETTINGS["hero"]["subtitle"]


def test_stored_list_replaces_default_list():
    tiers = [{"id": "x", "label": "Any", "min": 0, "max": None}]
    assert site_service.merge_setting(DEFAULT_SETTINGS["budget_tiers"], tiers) == tiers


def test_wrong_shape_row_falls_back_to_default():
    # Migration 09 seeded `nav` as []; it must not blank the menu.
    assert site_service.merge_setting(DEFAULT_SETTINGS["nav"], []) == DEFAULT_SETTINGS["nav"]


def test_unknown_key_is_served_as_stored():
    assert site_service.merge_setting(None, {"anything": 1}) == {"anything": 1}


@pytest.mark.asyncio
async def test_advisor_chips_follow_the_settings(monkeypatch):
    custom = {
        "budget_tiers": [{"id": "a", "label": "Up to 15k", "min": 0, "max": 15000}],
        "priorities": [{"id": "value", "label": "Paisa Vasool"}, {"id": "gaming", "label": "Gamer"}],
    }

    async def fake_settings():
        return custom

    monkeypatch.setattr(site_service, "public_settings", fake_settings)
    chips = await advisor_service.load_chips()

    assert [chip.label for chip in chips.budget] == ["Up to 15k"]
    assert chips.budget[0].value == {"budget_min": 0, "budget_max": 15000}
    assert [chip.value for chip in chips.category] == [{"category": "budget"}, {"category": "gaming"}]
    assert chips.labels == {"budget": "Paisa Vasool", "gaming": "Gamer"}


def test_media_defaults_include_collection_and_category_fallbacks():
    assert DEFAULT_SETTINGS["media"]["collection"]
    card = site_service.category_card({"id": "1", "name": "Gaming Guru", "slug": "gaming-guru"})
    assert card["hero_video_url"] == DEFAULT_CATEGORY_MEDIA["gaming-guru"]

    overridden = site_service.category_card(
        {"id": "1", "name": "Gaming Guru", "slug": "gaming-guru", "hero_video_url": "/media/custom.mp4"}
    )
    assert overridden["hero_video_url"] == "/media/custom.mp4"

    blanked = site_service.category_card(
        {"id": "1", "name": "Gaming Guru", "slug": "gaming-guru", "hero_video_url": ""}
    )
    assert blanked["hero_video_url"] == ""


def test_default_footer_links_are_curated_non_category_sections():
    links = DEFAULT_SETTINGS["footer"]["links"]
    assert len(links) >= 5
    category_slugs = {"budget-killer", "gaming-guru", "camera-champ", "battery-boss", "goat"}
    param_required_prefixes = {"compare", "device", "card"}
    hrefs = [entry["href"] for entry in links]
    assert len(hrefs) == len(set(hrefs))
    for entry in links:
        assert entry["label"].strip()
        href = entry["href"].strip()
        assert href.startswith("/") or href.startswith("mailto:")
        if href.startswith("/") and not href.startswith("/#"):
            parts = [part.lower() for part in href.strip("/").split("/") if part]
            if parts:
                assert parts[0] not in category_slugs
                if parts[0] in param_required_prefixes:
                    assert len(parts) >= 2


def test_default_footer_showcase_has_editorial_media_and_destinations():
    footer = DEFAULT_SETTINGS["footer"]
    assert footer["showcase_title"].strip()
    assert footer["showcase_subtitle"].strip()
    pillars = footer["features"]
    assert len(pillars) == 3
    for pillar in pillars:
        assert pillar["title"].strip()
        assert pillar["body"].strip()
        assert pillar["image"].startswith("/media/")
        assert pillar["href"].startswith("/")
