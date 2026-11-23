"""Output validation for RMDU Assistant LLM responses.

Pure functions: offline-testable, enforces truthfulness and safety contracts.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple


def _extract_monetary_values(text: str) -> List[float]:
    """Find all numeric amounts formatted like ₹24,999 or 25000 rs or 25000 inr."""
    values: List[float] = []
    # Pattern 1: ₹ 24,999
    for m in re.finditer(r"₹\s*([\d,]+(?:\.\d+)?)", text):
        clean = m.group(1).replace(",", "")
        try:
            values.append(float(clean))
        except ValueError:
            pass

    # Pattern 2: 24,999 rs / inr / rupees
    for m in re.finditer(r"([\d,]+(?:\.\d+)?)\s*(?:rs|inr|rupees)\b", text, re.IGNORECASE):
        clean = m.group(1).replace(",", "")
        try:
            values.append(float(clean))
        except ValueError:
            pass

    return values


def _contains_markdown_or_html(text: str) -> bool:
    """True if text contains markdown styling, html tags or web links."""
    # Links
    if re.search(r"https?://|www\.", text, re.IGNORECASE):
        return True
    # HTML tags
    if re.search(r"<[^>]+>", text):
        return True
    # Markdown formatting characters: bold/italic (* or _), headings (#), links/brackets ([...])
    if any(ch in text for ch in ("*", "_", "#", "[", "]", "`", "~")):
        return True
    return False


def validate_advisor_output(
    model_output: Any,
    candidates: Sequence[Dict[str, Any]],
    *,
    user_budget_max: Optional[float] = None,
    user_budget_min: Optional[float] = None,
) -> Tuple[bool, Optional[str]]:
    """Validate LLM output against candidate data and truthfulness rules.

    Returns (is_valid, rejection_reason).
    """
    if not isinstance(model_output, dict):
        return False, "Output is not a JSON object"

    reply = model_output.get("reply")
    if not isinstance(reply, str) or not reply.strip():
        return False, "Missing or empty 'reply'"

    if len(reply) > 280:
        return False, f"Reply exceeds 280 characters ({len(reply)} chars)"

    if _contains_markdown_or_html(reply):
        return False, "Reply contains markdown, links, or HTML"

    picks = model_output.get("picks")
    if not isinstance(picks, list):
        return False, "'picks' must be a list"

    # Candidate mapping by slug
    candidate_slugs: Set[str] = {c.get("slug") for c in candidates if c.get("slug")}
    candidate_prices: Set[float] = {
        float(c.get("price")) for c in candidates if c.get("price") is not None
    }
    allowed_prices: Set[float] = set(candidate_prices)
    if user_budget_max is not None:
        allowed_prices.add(float(user_budget_max))
    if user_budget_min is not None:
        allowed_prices.add(float(user_budget_min))

    best_count = 0
    alternative_count = 0

    for idx, pick in enumerate(picks):
        if not isinstance(pick, dict):
            return False, f"Pick #{idx} is not an object"

        slug = pick.get("slug")
        if not slug or slug not in candidate_slugs:
            return False, f"Pick #{idx} references unapproved slug '{slug}'"

        role = pick.get("role")
        if role == "best":
            best_count += 1
        elif role == "alternative":
            alternative_count += 1
        else:
            return False, f"Pick #{idx} has invalid role '{role}'"

        reason = pick.get("reason", "")
        if not isinstance(reason, str):
            return False, f"Pick #{idx} reason is not a string"
        if len(reason) > 160:
            return False, f"Pick #{idx} reason exceeds 160 characters"
        if _contains_markdown_or_html(reason):
            return False, f"Pick #{idx} reason contains markdown or HTML"

        trade_off = pick.get("trade_off", "")
        if trade_off is not None:
            if not isinstance(trade_off, str):
                return False, f"Pick #{idx} trade_off is not a string"
            if len(trade_off) > 100:
                return False, f"Pick #{idx} trade_off exceeds 100 characters"
            if _contains_markdown_or_html(trade_off):
                return False, f"Pick #{idx} trade_off contains markdown or HTML"

    if best_count > 1:
        return False, f"More than one 'best' pick found ({best_count})"
    if alternative_count > 2:
        return False, f"More than two 'alternative' picks found ({alternative_count})"

    # Validate prices in all texts
    texts_to_check = [reply]
    for pick in picks:
        texts_to_check.append(pick.get("reason", ""))
        texts_to_check.append(pick.get("trade_off", "") or "")

    for text in texts_to_check:
        found_prices = _extract_monetary_values(text)
        for p in found_prices:
            # Check if p matches an allowed price (within 1.0 tolerance for float rounding)
            matched = any(abs(p - allowed) < 1.0 for allowed in allowed_prices)
            if not matched:
                return False, f"Unverified price ₹{p:,.0f} found in text"

    return True, None
