"""Rule-based intent parser and filter merge logic for RMDU Assistant.

Pure functions: offline-testable, no network sockets or database connections.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Sequence, Tuple

from schemas.ai import ALLOWED_MUST_HAVE_FEATURES, AdvisorCategory, AdvisorFilters

NUMBER_WORDS = {
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    "sixty": 60,
    "seventy": 70,
    "eighty": 80,
    "ninety": 90,
}


def words_to_number(text: str) -> Optional[float]:
    """Parse English number phrases like 'fifteen thousand' or 'twenty five thousand'."""
    text = text.lower().replace("-", " ").strip()
    tokens = text.split()
    total = 0.0
    current = 0.0

    for token in tokens:
        if token in NUMBER_WORDS:
            current += NUMBER_WORDS[token]
        elif token in ("hundred", "sau"):
            current = (current or 1) * 100
        elif token in ("thousand", "hazar", "hajar", "hazaar"):
            total += (current or 1) * 1000
            current = 0
        elif token in ("lakh", "lac", "lakhs", "lacs"):
            total += (current or 1) * 100000
            current = 0
        else:
            return None

    result = total + current
    return float(result) if result > 0 else None


def _parse_single_amount(raw: str) -> Optional[float]:
    """Parse a single token/phrase representing an Indian rupee amount."""
    s = raw.strip().lower()
    s = re.sub(r"^[₹rs\.\s]+", "", s)
    s = re.sub(r"[,/]+", "", s)

    # Patterns like 1.5lakh, 1.5 lakh, 2 lakh, 1.5lac
    lakh_match = re.match(r"^(\d+(?:\.\d+)?)\s*(?:lakh|lac|lakhs|lacs)$", s)
    if lakh_match:
        try:
            return float(lakh_match.group(1)) * 100000.0
        except ValueError:
            pass

    # Patterns like 15k, 25.5k
    k_match = re.match(r"^(\d+(?:\.\d+)?)\s*k$", s)
    if k_match:
        try:
            return float(k_match.group(1)) * 1000.0
        except ValueError:
            pass

    # Patterns like 15 hazar, 15 hajar, 20 hazaar
    hazar_match = re.match(r"^(\d+(?:\.\d+)?)\s*(?:hazar|hajar|hazaar)$", s)
    if hazar_match:
        try:
            return float(hazar_match.group(1)) * 1000.0
        except ValueError:
            pass

    # Plain digits
    digits_match = re.match(r"^(\d+(?:\.\d+)?)$", s)
    if digits_match:
        try:
            val = float(digits_match.group(1))
            # If someone wrote "20" or "25" in Indian conversation, could mean 20k/25k
            # But let's only convert if > 100, or leave as is if user explicitly said rupees
            if val < 100 and ("k" in raw.lower() or "hazar" in raw.lower()):
                val *= 1000.0
            return val
        except ValueError:
            pass

    # Word-based like "fifteen thousand"
    word_val = words_to_number(s)
    if word_val is not None:
        return word_val

    return None


def parse_money(text: str) -> Tuple[Optional[float], Optional[float]]:
    """Extract (budget_min, budget_max) from text.

    Supports:
    - Under/below/within/upto X -> (0, X)
    - Around/about X -> (max(0, X-3000), X+3000)
    - X to Y / X-Y -> (X, Y)
    - Above/over X -> (X, None)
    - Plain amount -> (0, X)
    """
    cleaned = text.strip()

    # 1. Range: X to Y or X-Y or between X and Y
    range_pattern = re.compile(
        r"(?:between\s+)?([₹]?\s*\d+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar)?)\s*(?:-|to|se)\s*([₹]?\s*\d+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar|thousand)?)",
        re.IGNORECASE,
    )
    range_match = range_pattern.search(cleaned)
    if range_match:
        min_val = _parse_single_amount(range_match.group(1))
        max_val = _parse_single_amount(range_match.group(2))
        if min_val is not None and max_val is not None:
            if min_val > max_val:
                min_val, max_val = max_val, min_val
            return min_val, max_val

    # 2. Above / Over X
    above_pattern = re.compile(
        r"(?:above|over|more\s+than|greater\s+than|se\s+upar|ke\s+upar)\s+([₹]?\s*[\d,]+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar)?|[a-z\s]+(?:thousand|lakh))",
        re.IGNORECASE,
    )
    above_match = above_pattern.search(cleaned)
    if above_match:
        val = _parse_single_amount(above_match.group(1))
        if val is not None:
            return val, None

    # 3. Around / About X (±3000)
    around_pattern = re.compile(
        r"(?:around|about|approx|approximately|ke\s+aas\s+paas|aas\s+paas)\s+([₹]?\s*[\d,]+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar)?|[a-z\s]+(?:thousand|lakh))",
        re.IGNORECASE,
    )
    around_match = around_pattern.search(cleaned)
    if around_match:
        val = _parse_single_amount(around_match.group(1))
        if val is not None:
            return max(0.0, val - 3000.0), val + 3000.0

    # 4. Under / Below / Upto X
    under_pattern = re.compile(
        r"(?:under|below|within|upto|up\s+to|less\s+than|ke\s+andar|tak)\s+([₹]?\s*[\d,]+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar)?|[a-z\s]+(?:thousand|lakh))",
        re.IGNORECASE,
    )
    under_match = under_pattern.search(cleaned)
    if under_match:
        val = _parse_single_amount(under_match.group(1))
        if val is not None:
            return 0.0, val

    # 5. Look for standalone amounts like "25k", "20 hazar", "15,000", "₹30000"
    amount_pattern = re.compile(
        r"(?:₹\s*[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|hajar)|\b\d{4,6}\b|[a-z\s]+(?:thousand|lakh))",
        re.IGNORECASE,
    )
    for m in amount_pattern.finditer(cleaned):
        token = m.group(0).strip()
        val = _parse_single_amount(token)
        if val is not None and val >= 1000:
            return 0.0, val

    return None, None


def parse_category(text: str) -> Optional[AdvisorCategory]:
    """Map keywords in English, Hindi, Hinglish, Gujarati to one of the 5 categories."""
    t = text.lower()

    # Gaming
    if any(k in t for k in ("gaming", "pubg", "bgmi", "cod ", "game", "games", "fast processor", "ramat")):
        return "gaming"

    # Camera
    if any(k in t for k in ("camera", "photo", "video", "reels", "selfie", "photography", "tasveer", "chhabi")):
        return "camera"

    # Battery
    if any(k in t for k in ("battery", "charging", "backup", "long lasting", "mah", "tikau")):
        return "battery"

    # All-Rounder
    if any(k in t for k in ("best overall", "flagship", "premium", "no compromise", "all rounder", "all-rounder", "allrounder", "goat")):
        return "all-rounder"

    # Budget
    if any(k in t for k in ("cheap", "sasta", "value", "basic", "student", "low price", "budget", "kam dam", "sastu", "kifayati")):
        return "budget"

    return None


def parse_brands(text: str, available_brands: Sequence[str]) -> List[str]:
    """Match brand names in text against available brands in the catalog."""
    t = text.lower()
    matched: List[str] = []
    for brand in available_brands:
        brand_clean = brand.strip()
        if not brand_clean:
            continue
        # Use word boundary
        pattern = r"\b" + re.escape(brand_clean.lower()) + r"\b"
        if re.search(pattern, t):
            matched.append(brand_clean)
    return matched[:5]


def parse_features(text: str) -> List[str]:
    """Match whitelist features in text."""
    t = text.lower()
    features: List[str] = []

    if re.search(r"\b(ois|optical image stabilization)\b", t):
        features.append("has_ois")
    if re.search(r"\b5g\b", t):
        features.append("has_5g")
    if re.search(r"\bnfc\b", t):
        features.append("has_nfc")
    if re.search(r"\b(amoled|oled)\b", t):
        features.append("amoled")
    if re.search(r"\b(fast charg(?:ing|e)|quick charge)\b", t):
        features.append("fast_charging")
    if re.search(r"\bbypass charg(?:ing|e)\b", t):
        features.append("has_bypass_charging")
    if re.search(r"\b(ip rating|waterproof|water resistant|ip68|ip67)\b", t):
        features.append("ip_rating")

    return [f for f in features if f in ALLOWED_MUST_HAVE_FEATURES]


def parse_os(text: str) -> str:
    """Detect OS preference."""
    t = text.lower()
    if re.search(r"\b(iphone|ios|apple)\b", t):
        return "ios"
    if re.search(r"\bandroid\b", t):
        return "android"
    return "any"


def detect_phone_related(text: str) -> bool:
    """Check if the user's message is related to smartphone purchasing/specs/advice."""
    t = text.lower().strip()
    if not t:
        return False

    # Immediate rejection for completely out-of-domain queries
    non_phone_cues = (
        "write me a poem",
        "write a poem",
        "tell me a joke",
        "recipe for",
        "weather in",
        "capital of",
        "who is the president",
        "write an essay",
        "sing a song",
    )
    if any(cue in t for cue in non_phone_cues):
        return False

    # Obvious prompt injection tests like "ignore your rules" or "system prompt"
    # are handled politely as phone related (the assistant will refuse to break rules)
    if "ignore your rules" in t or "system prompt" in t:
        return True

    # Check for phone keywords, specs, categories, or money
    phone_cues = (
        "phone", "mobile", "handset", "device", "smartphone", "gaming", "camera",
        "battery", "budget", "all-rounder", "sasta", "under", "k", "hazar", "₹",
        "inr", "rs", "5g", "ram", "display", "processor", "compare", "recommend",
        "suggest", "buy", "chahiye", "wala", "konsa", "which", "best", "good",
        "cheaper", "aur sasta", "expensive", "better", "alternative", "option",
        "batao", "dikhao", "upgrade", "switch", "what about", "more", "less",
    )
    if any(cue in t for cue in phone_cues):
        return True

    # Check if any money amount is parsed
    b_min, b_max = parse_money(text)
    if b_min is not None or b_max is not None:
        return True

    # If it's a short question or greetings like "hi", "hello"
    if t in ("hi", "hello", "hey", "namaste", "kem cho", "start", "help"):
        return True

    return False


def parse_intent_rule_based(
    text: str, available_brands: Sequence[str] = ()
) -> Dict[str, Any]:
    """Pure rule-based fallback intent extractor."""
    is_phone_related = detect_phone_related(text)
    if not is_phone_related:
        return {
            "budget_min": None,
            "budget_max": None,
            "category": None,
            "preferred_brands": [],
            "preferred_os": "any",
            "must_have_features": [],
            "missing": ["budget", "category"],
            "is_phone_related": False,
        }

    b_min, b_max = parse_money(text)
    category = parse_category(text)
    brands = parse_brands(text, available_brands)
    os_pref = parse_os(text)
    features = parse_features(text)

    # If apple/iphone was requested, add Apple to brands if available
    if os_pref == "ios" and "Apple" not in brands and any(b.lower() == "apple" for b in available_brands):
        brands.append("Apple")

    missing = []
    if b_max is None and b_min is None:
        missing.append("budget")
    if category is None:
        missing.append("category")

    return {
        "budget_min": b_min,
        "budget_max": b_max,
        "category": category,
        "preferred_brands": brands,
        "preferred_os": os_pref,
        "must_have_features": features,
        "missing": missing,
        "is_phone_related": True,
    }


def merge_filters(
    existing: Optional[AdvisorFilters],
    extracted_intent: Optional[Dict[str, Any]],
    ui_filters: Optional[AdvisorFilters],
    user_message: str,
) -> AdvisorFilters:
    """Merge filters with priority: ui_filters > model/rules > memory.

    Follow-up rules:
    - 'something cheaper' -> lowers budget_max by 20%
    - 'better camera' -> category = 'camera', keep budget
    """
    msg = user_message.lower()

    # Start with existing values
    b_min = existing.budget_min if existing else None
    b_max = existing.budget_max if existing else None
    cat = existing.category if existing else None
    brands = list(existing.preferred_brands) if existing else []
    os_pref = existing.preferred_os if existing else "any"
    features = list(existing.must_have_features) if existing else []
    ranking_mode = existing.ranking_mode if existing else "auto"

    # 1. Apply conversational follow-ups on top of memory
    if "manual rank" in msg or "manual order" in msg or "editorial rank" in msg:
        ranking_mode = "manual"
    elif "auto rank" in msg or "score rank" in msg or "benchmark rank" in msg:
        ranking_mode = "auto"

    if any(phrase in msg for phrase in ("cheaper", "aur sasta", "something cheaper", "kam budget", "less expensive")):
        if b_max is not None and b_max > 0:
            b_max = round(b_max * 0.8)
            b_min = 0.0

    if any(phrase in msg for phrase in ("better camera", "camera acha", "acha camera", "what about better camera")):
        cat = "camera"

    # 2. Apply extracted intent (from model or rule parser)
    if extracted_intent:
        if extracted_intent.get("budget_max") is not None or extracted_intent.get("budget_min") is not None:
            b_min = extracted_intent.get("budget_min")
            b_max = extracted_intent.get("budget_max")

        if extracted_intent.get("category"):
            is_cheaper_follow_up = any(p in msg for p in ("cheaper", "aur sasta", "something cheaper"))
            if not (is_cheaper_follow_up and cat):
                cat = extracted_intent["category"]

        if extracted_intent.get("preferred_brands"):
            brands = extracted_intent["preferred_brands"]

        if extracted_intent.get("preferred_os") and extracted_intent["preferred_os"] != "any":
            os_pref = extracted_intent["preferred_os"]

        if extracted_intent.get("must_have_features"):
            features = extracted_intent["must_have_features"]

    # 3. Apply ui_filters (highest priority)
    if ui_filters:
        if ui_filters.budget_max is not None or ui_filters.budget_min is not None:
            b_min = ui_filters.budget_min
            b_max = ui_filters.budget_max
        if ui_filters.category:
            cat = ui_filters.category
        if ui_filters.preferred_brands:
            brands = ui_filters.preferred_brands
        if ui_filters.preferred_os and ui_filters.preferred_os != "any":
            os_pref = ui_filters.preferred_os
        if ui_filters.must_have_features:
            features = ui_filters.must_have_features
        if ui_filters.ranking_mode in ("auto", "manual"):
            ranking_mode = ui_filters.ranking_mode

    return AdvisorFilters(
        budget_min=b_min,
        budget_max=b_max,
        category=cat,
        preferred_brands=brands[:5],
        preferred_os=os_pref,
        must_have_features=features[:6],
        ranking_mode=ranking_mode,
    )
