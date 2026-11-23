"""Unit tests for RMDU Assistant output validator."""

from services.advisor_validate import validate_advisor_output

CANDIDATES = [
    {
        "slug": "iqoo-z9-5g",
        "name": "iQOO Z9 5G",
        "price": 19999.0,
    },
    {
        "slug": "realme-narzo-70-pro",
        "name": "Realme Narzo 70 Pro",
        "price": 18999.0,
    },
]


def test_validate_advisor_output_accepts_valid():
    valid_output = {
        "reply": "Here are the top picks for gaming under 20k.",
        "picks": [
            {
                "slug": "iqoo-z9-5g",
                "role": "best",
                "reason": "Dimensity 7200 processor with high AnTuTu score.",
                "trade_off": "Plastic build feel.",
            },
            {
                "slug": "realme-narzo-70-pro",
                "role": "alternative",
                "reason": "Good balance with glass back and OIS.",
                "trade_off": "Bloatware apps.",
            },
        ],
        "language": "en",
    }
    is_valid, reason = validate_advisor_output(valid_output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is True
    assert reason is None


def test_validate_advisor_output_rejects_unknown_slug():
    output = {
        "reply": "Here is an unapproved phone.",
        "picks": [
            {
                "slug": "unknown-phone-xyz",
                "role": "best",
                "reason": "Great phone.",
                "trade_off": "",
            }
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is False
    assert "unapproved slug" in reason


def test_validate_advisor_output_rejects_two_best_picks():
    output = {
        "reply": "Here are two best phones.",
        "picks": [
            {"slug": "iqoo-z9-5g", "role": "best", "reason": "Best 1", "trade_off": ""},
            {"slug": "realme-narzo-70-pro", "role": "best", "reason": "Best 2", "trade_off": ""},
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is False
    assert "More than one 'best' pick" in reason


def test_validate_advisor_output_rejects_unverified_price():
    # Mentions ₹14,999 which is not a candidate price and not user's budget (20000)
    output = {
        "reply": "Available at an amazing price of ₹14,999 only.",
        "picks": [
            {
                "slug": "iqoo-z9-5g",
                "role": "best",
                "reason": "Costs ₹14,999 in store.",
                "trade_off": "",
            }
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is False
    assert "Unverified price" in reason


def test_validate_advisor_output_allows_candidate_and_budget_prices():
    # 19999 is candidate price, 20000 is user budget
    output = {
        "reply": "Great pick within your ₹20,000 budget at ₹19,999.",
        "picks": [
            {
                "slug": "iqoo-z9-5g",
                "role": "best",
                "reason": "Top performer for ₹19,999.",
                "trade_off": "",
            }
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is True


def test_validate_advisor_output_rejects_markdown_and_links():
    output = {
        "reply": "Here is **the best** phone: check out https://example.com",
        "picks": [
            {
                "slug": "iqoo-z9-5g",
                "role": "best",
                "reason": "Great performer",
                "trade_off": "",
            }
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is False
    assert "markdown, links, or HTML" in reason


def test_validate_advisor_output_rejects_excessive_length():
    output = {
        "reply": "A" * 281,
        "picks": [
            {
                "slug": "iqoo-z9-5g",
                "role": "best",
                "reason": "Good",
                "trade_off": "",
            }
        ],
    }
    is_valid, reason = validate_advisor_output(output, CANDIDATES, user_budget_max=20000.0)
    assert is_valid is False
    assert "exceeds 280 characters" in reason
