"""Small shared helpers: pagination, filter escaping, slug generation."""

from __future__ import annotations

import re
import unicodedata
from typing import Iterable, Optional

_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)
# Characters that carry meaning inside a free-text PostgREST `ilike`/`or` term.
_UNSAFE_FILTER_CHARS = re.compile(r"[,()*%\\\"]")
# Control characters have no place in a filter and can smuggle past a parser.
_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


class SlugError(ValueError):
    """Raised when a value cannot be turned into a usable slug.

    This is deliberately an error rather than a generated placeholder: a device
    whose name slugifies to nothing has no addressable public URL, and inventing
    `device-<hex>` hid that from the operator who typed the name.
    """


# A path segment that may be used as a slug. This is a whitelist on purpose:
# PostgREST filter expressions have no quoting escape for scalar values (see
# `pg_literal`), so the only safe way to interpolate one is to prove the value
# cannot contain a reserved character in the first place.
_SLUG_SEGMENT = re.compile(r"^[A-Za-z0-9._~-]{1,128}$")
# Matches no row, used when an identifier is not addressable at all.
_UNMATCHABLE_FILTER = {"id": "eq.00000000-0000-0000-0000-000000000000"}


def is_uuid(value: str) -> bool:
    return bool(_UUID_RE.match(value or ""))


def pg_literal(value) -> str:
    """Quote a value for use inside a PostgREST `in.(...)` list.

    This is *only* correct for `in` lists, where PostgREST treats a
    double-quoted element as one item and strips the quotes. It is deliberately
    not used for scalar filters: `eq."..."` and `ilike."..."` are compared
    including the quote characters, so quoting there matches nothing (verified
    against the live PostgREST, which is also why `identifier_filters`
    whitelists instead of quoting).

    A double quote or backslash cannot be represented inside an `in` element and
    is refused, as are control characters, which cannot survive the round trip.
    """
    text = "" if value is None else str(value)
    if _CONTROL_CHARS.search(text):
        raise ValueError("filter values may not contain control characters")
    if '"' in text or "\\" in text:
        raise ValueError("filter values may not contain quotes or backslashes")
    return f'"{text}"'


def identifier_filters(identifier: str) -> dict:
    """Resolve a slug-or-UUID path segment into a PostgREST filter.

    A UUID is validated by shape and sent as-is. A slug is sent unquoted —
    quoting it would compare against the literal quotes and match nothing — so
    it is whitelisted to the characters `slugify` can emit instead. Anything
    else resolves to a filter that matches no row, which surfaces as the same
    404 the endpoint already returns for an unknown identifier.
    """
    if is_uuid(identifier) or (isinstance(identifier, str) and identifier.startswith("dev-")):
        return {"id": f"eq.{identifier}"}
    if not _SLUG_SEGMENT.match(identifier or ""):
        return dict(_UNMATCHABLE_FILTER)
    return {"slug": f"eq.{identifier}"}


def offset_for(page: int, page_size: int) -> int:
    return max(page - 1, 0) * page_size


def pagination_meta(page: int, page_size: int, total: int) -> dict:
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
    }


def clean_search_term(term: Optional[str], *, max_length: int = 80) -> str:
    """Strip characters that would break a PostgREST ilike/or expression."""
    if not term:
        return ""
    cleaned = _UNSAFE_FILTER_CHARS.sub(" ", term).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned[:max_length]


def slugify(value: str) -> str:
    """Turn a display name into a URL segment, or raise `SlugError`.

    Returns the empty-ish case as an error instead of a synthetic slug so the
    caller can answer 422 with the offending field, which is the only way the
    operator learns that the name has no addressable form.
    """
    normalized = unicodedata.normalize("NFKD", value or "").encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", normalized).strip("-").lower()
    if not slug:
        raise SlugError("a slug cannot be generated from an empty or symbol-only value")
    return slug


def safe_slugify(value: str, fallback: str = "") -> str:
    """`slugify` for lookups, where an unusable value simply matches nothing."""
    try:
        return slugify(value)
    except SlugError:
        return fallback


def in_filter(values: Iterable[str]) -> str:
    """Build a PostgREST `in.(...)` expression of quoted values.

    This is the only place a scalar may be quoted: PostgREST strips the quotes
    inside an `in.(...)` list, while it compares an `eq."..."` filter *with*
    them. Values that cannot be quoted (a `"` or a backslash) raise instead of
    being escaped into a filter that silently matches nothing.
    """
    quoted = [pg_literal(value) for value in values if value]
    return f"in.({','.join(quoted)})"


INR_EXCHANGE_RATES = {
    "INR": 1.0,
    "USD": 85.0,
    "EUR": 92.0,
    "GBP": 108.0,
}


def as_float(value) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def price_in_inr(price, currency: Optional[str] = "INR") -> Optional[float]:
    """Convert stored listing price to approximate INR for cross-currency filtering & sorting."""
    amount = as_float(price)
    if amount is None:
        return None
    code = str(currency or "INR").strip().upper()
    rate = INR_EXCHANGE_RATES.get(code, 1.0)
    return round(amount * rate, 2)
