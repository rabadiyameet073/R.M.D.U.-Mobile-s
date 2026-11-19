"""Unit tests for RMDU Assistant intent parser and filter merge logic."""

from schemas.ai import AdvisorFilters
from services.advisor_intent import (
    merge_filters,
    parse_brands,
    parse_category,
    parse_features,
    parse_intent_rule_based,
    parse_money,
)


def test_parse_money_formats():
    # Plain 15k
    b_min, b_max = parse_money("15k")
    assert b_min == 0.0
    assert b_max == 15000.0

    # 15K uppercase
    b_min, b_max = parse_money("Best phone 15K")
    assert b_max == 15000.0

    # 15,000 with comma and symbol
    b_min, b_max = parse_money("₹15,000 phone")
    assert b_max == 15000.0

    # 15 hazar
    b_min, b_max = parse_money("15 hazar me phone")
    assert b_max == 15000.0

    # 15 hajar
    b_min, b_max = parse_money("15 hajar")
    assert b_max == 15000.0

    # 1.5 lakh
    b_min, b_max = parse_money("1.5 lakh")
    assert b_max == 150000.0

    # fifteen thousand
    b_min, b_max = parse_money("fifteen thousand")
    assert b_max == 15000.0


def test_parse_money_ranges_and_prepositions():
    # Under X
    b_min, b_max = parse_money("under 25k")
    assert b_min == 0.0
    assert b_max == 25000.0

    # Below X
    b_min, b_max = parse_money("below 30000")
    assert b_min == 0.0
    assert b_max == 30000.0

    # Upto X
    b_min, b_max = parse_money("upto 20000")
    assert b_min == 0.0
    assert b_max == 20000.0

    # Around X (±3000)
    b_min, b_max = parse_money("around 15000")
    assert b_min == 12000.0
    assert b_max == 18000.0

    # About X
    b_min, b_max = parse_money("about 20000")
    assert b_min == 17000.0
    assert b_max == 23000.0

    # X to Y
    b_min, b_max = parse_money("20000 to 30000")
    assert b_min == 20000.0
    assert b_max == 30000.0

    # X-Y
    b_min, b_max = parse_money("15k-20k")
    assert b_min == 15000.0
    assert b_max == 20000.0

    # Above 50,000
    b_min, b_max = parse_money("above 50k")
    assert b_min == 50000.0
    assert b_max is None

    # Over 50000
    b_min, b_max = parse_money("over 50000")
    assert b_min == 50000.0
    assert b_max is None


def test_parse_category_keywords():
    # Gaming (English, Hindi, Hinglish)
    assert parse_category("best gaming phone under 25k") == "gaming"
    assert parse_category("phone for BGMI") == "gaming"
    assert parse_category("PUBG wala phone") == "gaming"

    # Camera
    assert parse_category("20 hazar me camera wala") == "camera"
    assert parse_category("best photo and reels phone") == "camera"
    assert parse_category("good selfie camera") == "camera"

    # Battery
    assert parse_category("battery backup chahiye") == "battery"
    assert parse_category("6000 mah battery phone") == "battery"
    assert parse_category("fast charging phone") == "battery"

    # Budget
    assert parse_category("sasta phone dikhao") == "budget"
    assert parse_category("cheap phone for student") == "budget"
    assert parse_category("value for money phone") == "budget"

    # All-Rounder
    assert parse_category("best overall flagship") == "all-rounder"
    assert parse_category("no compromise phone") == "all-rounder"
    assert parse_category("all rounder phone") == "all-rounder"


def test_parse_brands_and_features():
    brands = ["Samsung", "Xiaomi", "OnePlus", "Apple", "Realme"]
    matched = parse_brands("samsung phone under 20k", brands)
    assert matched == ["Samsung"]

    features = parse_features("under 20000 with OIS and 5G and amoled")
    assert "has_ois" in features
    assert "has_5g" in features
    assert "amoled" in features


def test_parse_intent_rule_based():
    brands = ["Samsung", "Apple", "OnePlus"]
    # Full query
    res = parse_intent_rule_based("best gaming phone under 25k", brands)
    assert res["budget_max"] == 25000.0
    assert res["category"] == "gaming"
    assert res["missing"] == []
    assert res["is_phone_related"] is True

    # Missing budget
    res = parse_intent_rule_based("battery wala phone chahiye", brands)
    assert res["category"] == "battery"
    assert "budget" in res["missing"]

    # Missing category
    res = parse_intent_rule_based("around 15000", brands)
    assert res["budget_min"] == 12000.0
    assert res["budget_max"] == 18000.0
    assert "category" in res["missing"]

    # Non-phone related
    res = parse_intent_rule_based("write me a poem", brands)
    assert res["is_phone_related"] is False


def test_merge_filters_hierarchy_and_follow_ups():
    # Existing memory
    prev = AdvisorFilters(budget_min=0, budget_max=25000, category="gaming")

    # 'something cheaper' lowers budget_max by 20% (25000 * 0.8 = 20000)
    merged = merge_filters(prev, None, None, "something cheaper")
    assert merged.budget_max == 20000.0
    assert merged.category == "gaming"

    # 'what about better camera?' switches category to camera, keeps budget
    merged2 = merge_filters(prev, None, None, "what about better camera?")
    assert merged2.category == "camera"
    assert merged2.budget_max == 25000.0

    # ui_filters beats model/memory
    ui = AdvisorFilters(budget_max=15000, category="battery")
    model = {"budget_max": 30000, "category": "camera"}
    merged3 = merge_filters(prev, model, ui, "suggest phone")
    assert merged3.budget_max == 15000.0
    assert merged3.category == "battery"
