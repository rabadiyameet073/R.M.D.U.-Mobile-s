"""Filter-expression and slug helpers (audit findings C3 and S1)."""

from __future__ import annotations

import pytest

from core.utils import (
    SlugError,
    clean_search_term,
    identifier_filters,
    in_filter,
    is_uuid,
    pagination_meta,
    pg_literal,
    safe_slugify,
    slugify,
)

UUID = "3f0f4f8e-1c2b-4d5a-9e6f-0a1b2c3d4e5f"


class TestPgLiteral:
    def test_quotes_a_plain_in_element(self):
        assert pg_literal("Pixel 9") == '"Pixel 9"'

    def test_refuses_a_value_it_cannot_represent(self):
        # An `in` element is delimited by quotes, so these cannot be escaped into
        # it. Refusing beats emitting something the server reads differently.
        with pytest.raises(ValueError):
            pg_literal('say "hi"')
        with pytest.raises(ValueError):
            pg_literal("a\\b")

    def test_refuses_control_characters(self):
        with pytest.raises(ValueError):
            pg_literal("line\nbreak")

    def test_none_becomes_an_empty_quoted_value(self):
        assert pg_literal(None) == '""'


class TestFilters:
    def test_uuid_is_sent_unquoted(self):
        assert identifier_filters(UUID) == {"id": f"eq.{UUID}"}

    def test_slug_is_sent_unquoted(self):
        # Quoting a scalar filter value would compare against the quote
        # characters and match nothing, so a slug is validated instead.
        assert identifier_filters("pixel-9") == {"slug": "eq.pixel-9"}

    def test_an_injection_shaped_identifier_matches_no_row(self):
        # `,` and `)` cannot reach the expression: the value fails the whitelist
        # and the endpoint answers 404 exactly as it does for an unknown slug.
        for hostile in ("x),id.neq.1", "a,b", "*", "a b", "\u00ff"):
            filters = identifier_filters(hostile)
            assert filters == {"id": "eq.00000000-0000-0000-0000-000000000000"}

    def test_in_filter_quotes_every_element(self):
        assert in_filter([UUID, "a b"]) == f'in.("{UUID}","a b")'

    def test_in_filter_skips_empty_values(self):
        assert in_filter(["", None, UUID]) == f'in.("{UUID}")'

    def test_in_filter_refuses_a_quote(self):
        with pytest.raises(ValueError):
            in_filter(['a"b'])

    def test_is_uuid(self):
        assert is_uuid(UUID)
        assert not is_uuid("pixel-9")
        assert not is_uuid("")


class TestSlugify:
    def test_normalizes_a_display_name(self):
        assert slugify("  Pixel 9 Pro!  ") == "pixel-9-pro"

    def test_transliterates_accents(self):
        assert slugify("Café Noir") == "cafe-noir"

    def test_raises_for_symbol_only_names(self):
        # C3: the previous implementation invented `device-<hex>` here, which
        # produced a device nobody could address.
        with pytest.raises(SlugError):
            slugify("!!! ???")
        with pytest.raises(SlugError):
            slugify("")

    def test_safe_slugify_returns_the_fallback_instead(self):
        assert safe_slugify("!!!", fallback="x") == "x"
        assert safe_slugify("Pixel 9") == "pixel-9"


class TestSearchTerm:
    def test_strips_expression_metacharacters(self):
        assert clean_search_term("pixel,9)") == "pixel 9"

    def test_collapses_whitespace_and_caps_length(self):
        assert clean_search_term("  a    b  ") == "a b"
        assert len(clean_search_term("x" * 200)) == 80

    def test_empty_input(self):
        assert clean_search_term(None) == ""
        assert clean_search_term("   ") == ""


def test_pagination_meta():
    meta = pagination_meta(page=2, page_size=10, total=25)
    assert meta == {
        "page": 2,
        "page_size": 10,
        "total": 25,
        "total_pages": 3,
        "has_next": True,
    }
