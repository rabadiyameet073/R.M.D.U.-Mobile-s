"""Catalog reads and shape-normalisation.

PostgREST returns embedded relations under their table names (to-one objects,
to-many arrays). This module owns the single place where those rows become the
API's stable JSON shape, so every endpoint returns identical device payloads.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict, Iterable, List, Optional, Tuple

from core.cache import cache
from core.config import settings
from core.db import DataAccessError, db
from core.errors import APIError
from core.probes import probe
from core.utils import (
    as_float,
    identifier_filters,
    in_filter,
    is_uuid,
    pagination_meta,
    price_in_inr,
    safe_slugify,
)
from schemas.catalog import ReviewsSummary

BRAND_COLUMNS = "id,name,logo_url,country,is_active,created_at"

CATEGORY_COLUMNS = "id,name,slug,description,icon,color_hex,display_order,is_active,created_at"

# Display copy added by migration 09. A deployment that has not applied it yet
# keeps serving the catalog; the copy fields simply stay absent.
CATEGORY_COPY_COLUMNS = "subtitle,hero_video_url,cover_image_url,highlights"
_copy_probe = probe("categories.copy_columns")

#: Nil UUID, used to prove a migration-11 RPC exists without touching real data.
NIL_UUID = "00000000-0000-0000-0000-000000000000"
_summary_rpc = probe("rpc.fn_reviews_summary")
_counts_view = probe("view.vw_category_device_counts")
_brand_counts_view = probe("view.vw_brand_device_counts")


async def category_copy_available() -> bool:
    """Whether this database has the migration-09 category copy columns.

    The answer is cached for `CAPABILITY_PROBE_TTL_SECONDS` rather than for the
    life of the process. That is what lets a running deployment pick up a newly
    applied migration without a restart, and what lets a single transient probe
    failure heal instead of downgrading the process until someone restarts it.
    """
    return await _copy_probe.available(
        lambda: db.select("categories", columns=CATEGORY_COPY_COLUMNS, limit=1)
    )


async def category_projection() -> str:
    """Column list for a category read/write that matches this deployment."""
    if await category_copy_available():
        return f"{CATEGORY_COLUMNS},{CATEGORY_COPY_COLUMNS}"
    return CATEGORY_COLUMNS

SPEC_COLUMNS = (
    "processor_name,processor_brand,process_node,cpu_cores,cpu_max_freq_ghz,gpu_name,"
    "antutu_score,geekbench_single,geekbench_multi,ram_gb,storage_gb,storage_type,"
    "display_size_inch,display_resolution,display_type,refresh_rate_hz,peak_brightness_nit,"
    "protection,camera_primary_mp,camera_ultra_mp,camera_tele_mp,camera_front_mp,"
    "camera_features,video_max_res,battery_mah,charging_watt,wireless_watt,reverse_watt,"
    "five_g,wifi_standard,bluetooth_version,nfc,usb_type,os,ui_layer,guaranteed_updates,"
    "weight_grams,dimensions,build_material,ip_rating"
)

SCORE_COLUMNS = (
    "performance_score,camera_score,battery_score,display_score,value_score,"
    "build_score,software_score,overall_score,scored_by,updated_at"
)

DEVICE_ROOT_COLUMNS = (
    "id,brand_id,name,model_number,slug,launch_date,price,currency,image_url,"
    "gallery_urls,color_options,is_active,is_featured,version,created_at,updated_at,extra"
)

CATEGORY_JOIN_COLUMNS = (
    "rank,rank_locked,justification,"
    "category:categories(id,name,slug,icon,color_hex)"
)


async def load_active_categories() -> List[dict]:
    """Active categories in display order, including the admin-authored copy."""
    async def _load() -> List[dict]:
        columns = await category_projection()
        result = await db.select(
            "categories",
            columns=columns,
            filters={"is_active": "is.true"},
            order="display_order.asc",
            limit=50,
        )
        return result.rows

    return await cache.get_or_set(
        "cat:active",
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("categories",),
    )


def category_columns() -> str:
    """Synchronous projection, for callers that already awaited the probe.

    Prefer `category_projection()`: it proves the columns exist first. This one
    is only a convenience for code that runs after `category_copy_available()`.
    """
    if _copy_probe.last_known() is False:
        return CATEGORY_COLUMNS
    return f"{CATEGORY_COLUMNS},{CATEGORY_COPY_COLUMNS}"


def note_missing_category_copy() -> None:
    """Record that a copy-column read failed, so later reads stop asking for it.

    The admin surface calls this after its own failed projection attempt. The
    answer is only trusted for one probe TTL, so applying migration 09 to a
    running deployment is picked up on the next request instead of the next
    restart.
    """
    _copy_probe.mark_missing()


async def resolve_brand(identifier: str) -> Optional[dict]:
    """Resolve an *active* brand from a UUID, exact name, or slugified name.

    `brands` has no slug column, and brand names contain spaces, so the fallback
    compares in Python over a bounded list instead of building an `or=` filter
    that would break on punctuation. A deactivated brand stops resolving, so its
    page and its device list disappear the same way a deactivated category does.
    """
    active = {"is_active": "is.true"}
    if is_uuid(identifier):
        return await db.select_one(
            "brands", columns=BRAND_COLUMNS, filters={"id": f"eq.{identifier}", **active}
        )
    result = await db.select(
        "brands", columns=BRAND_COLUMNS, filters=active, order="name.asc", limit=500
    )
    wanted = safe_slugify(identifier)
    lowered = identifier.strip().lower()
    for row in result.rows:
        if row["name"].lower() == lowered or (wanted and safe_slugify(row["name"]) == wanted):
            return row
    return None


async def resolve_brands(identifiers: Iterable[str]) -> List[dict]:
    """Resolve multiple active brands (UUID, name, or slug) in one query."""
    tokens = [str(item).strip() for item in identifiers if str(item).strip()]
    if not tokens:
        return []
    result = await db.select(
        "brands",
        columns=BRAND_COLUMNS,
        filters={"is_active": "is.true"},
        order="name.asc",
        limit=500,
    )
    matched: List[dict] = []
    seen_ids = set()
    for token in tokens:
        lowered = token.lower()
        wanted = safe_slugify(token)
        for row in result.rows:
            rid = row.get("id")
            if rid in seen_ids:
                continue
            rname = (row.get("name") or "").strip()
            if (
                rid == token
                or rname.lower() == lowered
                or (wanted and safe_slugify(rname) == wanted)
            ):
                seen_ids.add(rid)
                matched.append(row)
                break
    return matched


def device_select(
    *,
    detail: bool = False,
    inner_specs: bool = False,
    inner_brand: bool = False,
    inner_scores: bool = False,
) -> str:
    """Build the select clause for a device payload.

    * `!inner` variants are only used when the query filters on that relation,
      which is what makes PostgREST restrict parent rows.
    """
    specs = "device_specs!inner" if inner_specs else "device_specs"
    brand = "brands!inner" if inner_brand else "brands"
    scores = "device_scores!inner" if inner_scores else "device_scores"
    parts = [
        DEVICE_ROOT_COLUMNS,
        f"{brand}({BRAND_COLUMNS})",
        f"{scores}({SCORE_COLUMNS})",
        f"{specs}({SPEC_COLUMNS})",
    ]
    if detail:
        parts.extend(
            [
                "device_pros_cons(id,type,description,importance,display_order)",
                "device_features(id,feature_name,feature_value,icon,display_order)",
                "device_ussd_codes(id,code,description,category,is_universal)",
                f"device_categories({CATEGORY_JOIN_COLUMNS})",
            ]
        )
    return ",".join(parts)


def detail_filters() -> Dict[str, str]:
    """Related-row ordering for the detail payload."""
    return {
        "device_pros_cons.order": "display_order.asc",
        "device_features.order": "display_order.asc",
        "device_categories.order": "rank.asc",
    }


def _singular(value: Any) -> Dict[str, Any]:
    if isinstance(value, list):
        return value[0] if value else {}
    return value or {}


def _plural(value: Any) -> List[dict]:
    return value if isinstance(value, list) else []


def shape_device(row: dict, *, detail: bool = False) -> dict:
    """Normalise one PostgREST device row into the API device shape."""
    brand = _singular(row.get("brands"))
    scores = _singular(row.get("device_scores"))
    specs = _singular(row.get("device_specs"))

    key_specs: Dict[str, Any] = {}
    for key in (
        "processor_name",
        "ram_gb",
        "storage_gb",
        "battery_mah",
        "charging_watt",
        "display_size_inch",
        "refresh_rate_hz",
        "camera_primary_mp",
        "five_g",
        "os",
        "weight_grams",
        "ip_rating",
    ):
        if specs.get(key) is not None:
            key_specs[key] = specs[key]

    payload: Dict[str, Any] = {
        "id": row.get("id"),
        "brand_id": row.get("brand_id"),
        "name": row.get("name"),
        "slug": row.get("slug"),
        "model_number": row.get("model_number"),
        "launch_date": row.get("launch_date"),
        "price": as_float(row.get("price")) or 0.0,
        "currency": row.get("currency") or "INR",
        "image_url": row.get("image_url"),
        "gallery_urls": row.get("gallery_urls") or [],
        "color_options": row.get("color_options") or [],
        "is_active": row.get("is_active", True),
        "is_featured": row.get("is_featured", False),
        "version": row.get("version") or 1,
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at"),
        "extra": row.get("extra") or {},
        "brand": {
            "id": brand.get("id"),
            "name": brand.get("name"),
            "logo_url": brand.get("logo_url"),
            "country": brand.get("country"),
        }
        if brand
        else None,
        "scores": scores or None,
        "specs": specs or None,
        "overall_score": as_float(scores.get("overall_score")),
        "key_specs": key_specs,
    }

    if detail:
        pros_cons = _plural(row.get("device_pros_cons"))
        payload["pros"] = sorted(
            [item for item in pros_cons if item.get("type") == "pro"],
            key=lambda item: item.get("display_order") or 0,
        )
        payload["cons"] = sorted(
            [item for item in pros_cons if item.get("type") == "con"],
            key=lambda item: item.get("display_order") or 0,
        )
        payload["features"] = _plural(row.get("device_features"))
        payload["ussd_codes"] = _plural(row.get("device_ussd_codes"))
        payload["categories"] = [
            {
                "id": (item.get("category") or {}).get("id"),
                "name": (item.get("category") or {}).get("name"),
                "slug": (item.get("category") or {}).get("slug"),
                "icon": (item.get("category") or {}).get("icon"),
                "color_hex": (item.get("category") or {}).get("color_hex"),
                "rank": item.get("rank"),
                "rank_locked": item.get("rank_locked", False),
                "justification": item.get("justification"),
            }
            for item in _plural(row.get("device_categories"))
            if item.get("category")
        ]
    return payload


async def get_device_row(
    identifier: str, *, detail: bool = True, active_only: bool = False
) -> dict:
    """One device by uuid or slug.

    `active_only` is what public routes pass: a deactivated device must not stay
    reachable through a saved direct link, even though the console still has to
    load it to edit or restore.
    """
    filters = identifier_filters(identifier)
    if active_only:
        filters["is_active"] = "is.true"
    select = device_select(detail=detail)
    if detail:
        filters.update(detail_filters())
    row = await db.select_one("devices", columns=select, filters=filters)
    if not row:
        raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
    return row


async def get_device(
    identifier: str, *, detail: bool = True, active_only: bool = False
) -> dict:
    async def _load() -> dict:
        row = await get_device_row(identifier, detail=detail, active_only=active_only)
        payload = shape_device(row, detail=detail)
        if detail:
            summary, universal = await asyncio.gather(
                reviews_summary(payload["id"]), universal_ussd_codes()
            )
            payload["reviews_summary"] = summary.model_dump()
            payload["ussd_codes"] = payload["ussd_codes"] + universal
        return payload

    if not active_only:
        return await _load()

    key = f"device:{identifier.strip().lower()}:d{int(bool(detail))}"
    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_device_seconds,
        tags=("devices", "categories", "brands", "reviews", "ussd"),
    )


async def universal_ussd_codes() -> List[dict]:
    async def _load() -> List[dict]:
        result = await db.select(
            "device_ussd_codes",
            columns="id,code,description,category,is_universal",
            filters={"is_universal": "is.true", "device_id": "is.null"},
            order="category.asc,code.asc",
            limit=50,
        )
        return result.rows

    return await cache.get_or_set(
        "ussd:universal",
        _load,
        ttl=settings.cache_ttl_site_seconds,
        tags=("ussd", "devices"),
    )


async def cards_by_ids(device_ids: Iterable[str]) -> Dict[str, dict]:
    ids = [device_id for device_id in device_ids if device_id]
    if not ids:
        return {}
    result = await db.select(
        "devices",
        columns=device_select(),
        filters={"id": in_filter(ids)},
        limit=len(ids),
    )
    return {row["id"]: shape_device(row) for row in result.rows}


def _summary_from_payload(payload: Any) -> Optional[ReviewsSummary]:
    """Accept the RPC's JSON directly, or a one-row list from PostgREST."""
    if isinstance(payload, list):
        payload = payload[0] if payload else None
    if not isinstance(payload, dict):
        return None
    distribution = {str(star): 0 for star in range(1, 6)}
    raw_distribution = payload.get("distribution") or {}
    if isinstance(raw_distribution, dict):
        for star, value in raw_distribution.items():
            distribution[str(star)] = int(value or 0)
    average = payload.get("average_rating")
    return ReviewsSummary(
        count=int(payload.get("count") or 0),
        average_rating=as_float(average),
        distribution=distribution,
    )


async def reviews_summary(device_id: str) -> ReviewsSummary:
    """Review count, average and star distribution for one device.

    The aggregate result is three numbers, so the database computes it
    (`fn_reviews_summary`, migration 11) instead of shipping up to 1,000 rating
    rows to this process on the hottest page in the product. A deployment
    without migration 11 falls back to the previous read, and the probe is
    re-asked after one TTL so applying the migration needs no restart.
    """
    if await _summary_rpc.available(
        lambda: db.rpc("fn_reviews_summary", {"p_device_id": NIL_UUID})
    ):
        try:
            summary = _summary_from_payload(
                await db.rpc("fn_reviews_summary", {"p_device_id": device_id})
            )
            if summary is not None:
                return summary
        except DataAccessError:
            # Fall through to the row scan for this request only.
            pass

    result = await db.select(
        "reviews",
        columns="rating",
        filters={"device_id": f"eq.{device_id}", "is_approved": "is.true"},
        limit=1000,
    )
    ratings = [int(row["rating"]) for row in result.rows if row.get("rating")]
    distribution = {str(star): 0 for star in range(1, 6)}
    for rating in ratings:
        distribution[str(rating)] += 1
    average = round(sum(ratings) / len(ratings), 2) if ratings else None
    return ReviewsSummary(count=len(ratings), average_rating=average, distribution=distribution)


async def category_device_count(category_id: str) -> int:
    result = await db.select(
        "device_categories",
        columns="id",
        filters={"category_id": f"eq.{category_id}"},
        limit=1,
        count=True,
    )
    return result.total or 0


async def category_device_counts(category_ids: Iterable[str]) -> Dict[str, int]:
    """Device counts for many categories in one read (migration 11 view).

    Returns `{}` when the view is unavailable, which is the caller's signal to
    fall back to one count per category.
    """
    ids = [category_id for category_id in category_ids if category_id]
    if not ids:
        return {}
    available = await _counts_view.available(
        lambda: db.select("vw_category_device_counts", columns="category_id", limit=1)
    )
    if not available:
        return {}
    try:
        result = await db.select(
            "vw_category_device_counts",
            columns="category_id,device_count",
            filters={"category_id": in_filter(ids)},
            limit=len(ids),
        )
    except DataAccessError:
        _counts_view.mark_missing()
        return {}
    return {
        row["category_id"]: int(row.get("device_count") or 0)
        for row in result.rows
        if row.get("category_id")
    }


async def brand_device_counts(brand_ids: Iterable[str]) -> Dict[str, int]:
    """Device counts for many brands in one read (migration 11 view).

    Returns `{}` when the view is unavailable, which is the caller's signal to
    fall back to one count per brand. Counts deactivated devices too: a brand
    that still holds deactivated devices must not look empty in the console.
    """
    ids = [brand_id for brand_id in brand_ids if brand_id]
    if not ids:
        return {}
    available = await _brand_counts_view.available(
        lambda: db.select("vw_brand_device_counts", columns="brand_id", limit=1)
    )
    if not available:
        return {}
    try:
        result = await db.select(
            "vw_brand_device_counts",
            columns="brand_id,device_count",
            filters={"brand_id": in_filter(ids)},
            limit=len(ids),
        )
    except DataAccessError:
        _brand_counts_view.mark_missing()
        return {}
    return {
        row["brand_id"]: int(row.get("device_count") or 0)
        for row in result.rows
        if row.get("brand_id")
    }


async def category_device_counts_complete(category_ids: Iterable[str]) -> Dict[str, int]:
    """Counts for *every* given category: grouped read first, fan-out for the rest.

    A missing migration-11 view must never read as "this category is empty" —
    the tile would say "0 phones" directly above three member cards. The
    fallback is one count query per category, i.e. exactly the old cost, and it
    only runs for the ids the view did not answer.
    """
    ids = [category_id for category_id in category_ids if category_id]
    counts = await category_device_counts(ids)
    missing = [category_id for category_id in ids if category_id not in counts]
    if missing:
        fallback = await asyncio.gather(
            *(category_device_count(category_id) for category_id in missing),
            return_exceptions=True,
        )
        for category_id, count in zip(missing, fallback):
            counts[category_id] = 0 if isinstance(count, Exception) else count
    return counts


async def categories_with_counts() -> List[dict]:
    """Active categories, each with its device count.

    One grouped read replaces the previous one-count-query-per-category fan-out
    (a home page used to issue 8–12 round trips before it could render).
    """
    async def _load() -> List[dict]:
        rows = await load_active_categories()
        counts = await category_device_counts_complete(row["id"] for row in rows)
        payload = []
        for row in rows:
            row = dict(row)
            row["device_count"] = counts.get(row["id"], 0)
            payload.append(row)
        return payload

    return await cache.get_or_set(
        "cat:counts",
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("categories", "devices"),
    )


async def ranked_category_devices(
    category: dict,
    *,
    page: int,
    page_size: int,
    ranking: str = "manual",
    brand: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
) -> Tuple[List[dict], dict]:
    """Read the hybrid ranking view, break ties deterministically, filter, and hydrate cards."""
    view = await db.select(
        "vw_category_device_ranks",
        columns=(
            "category_id,device_id,device_name,device_slug,price,brand_name,"
            "manual_rank,rank_locked,auto_rank,category_score,overall_score"
        ),
        filters={"category_id": f"eq.{category['id']}"},
        order="manual_rank.asc,device_name.asc" if ranking != "auto" else "auto_rank.asc,device_name.asc",
        limit=1000,
    )
    rows = list(view.rows)

    if brand and brand.strip():
        tokens = [tok.strip() for tok in brand.split(",") if tok.strip()]
        resolved_brands = await resolve_brands(tokens)
        allowed_brand_names = {
            str(b.get("name") or "").strip().lower()
            for b in resolved_brands
            if b.get("name")
        }
        if not allowed_brand_names:
            return [], pagination_meta(page, page_size, 0)
        rows = [
            row
            for row in rows
            if str(row.get("brand_name") or "").strip().lower() in allowed_brand_names
        ]

    if ranking == "auto":
        rows.sort(
            key=lambda row: (
                as_float(row.get("category_score")) is None,
                -(as_float(row.get("category_score")) or 0.0),
                -(as_float(row.get("overall_score")) or 0.0),
                str(row.get("device_name") or "").lower(),
            )
        )
    else:
        rows.sort(
            key=lambda row: (
                row.get("manual_rank") is None,
                int(row["manual_rank"]) if row.get("manual_rank") is not None else 9999,
                str(row.get("device_name") or "").lower(),
            )
        )

    offset = max(page - 1, 0) * page_size
    has_price_filter = min_price is not None or max_price is not None

    if has_price_filter:
        all_cards = await cards_by_ids(row["device_id"] for row in rows)
        filtered_rows = []
        for row in rows:
            card = all_cards.get(row["device_id"])
            if not card:
                continue
            inr_price = price_in_inr(card.get("price"), card.get("currency"))
            if inr_price is None:
                continue
            if min_price is not None and inr_price < min_price:
                continue
            if max_price is not None and inr_price > max_price:
                continue
            filtered_rows.append((row, card))
        total = len(filtered_rows)
        page_entries = filtered_rows[offset : offset + page_size]
        items: List[dict] = []
        for idx, (row, card) in enumerate(page_entries):
            pos = offset + idx + 1
            items.append(
                {
                    "rank": pos if (ranking == "auto" or brand or has_price_filter) else row.get("manual_rank"),
                    "manual_rank": row.get("manual_rank"),
                    "auto_rank": pos if ranking == "auto" else row.get("auto_rank"),
                    "rank_locked": row.get("rank_locked", False),
                    "category_score": as_float(row.get("category_score")),
                    "overall_score": as_float(row.get("overall_score")),
                    "device": card,
                }
            )
        return items, pagination_meta(page, page_size, total)

    total = len(rows)
    page_rows = rows[offset : offset + page_size]
    cards = await cards_by_ids(row["device_id"] for row in page_rows)
    items = []
    for idx, row in enumerate(page_rows):
        card = cards.get(row["device_id"])
        if not card:
            continue
        pos = offset + idx + 1
        items.append(
            {
                "rank": pos if (ranking == "auto" or brand) else row.get("manual_rank"),
                "manual_rank": row.get("manual_rank"),
                "auto_rank": pos if ranking == "auto" else row.get("auto_rank"),
                "rank_locked": row.get("rank_locked", False),
                "category_score": as_float(row.get("category_score")),
                "overall_score": as_float(row.get("overall_score")),
                "device": card,
            }
        )
    return items, pagination_meta(page, page_size, total)


async def batch_cards_by_ids(ids: List[str]) -> List[Optional[dict]]:
    """Return cards aligned with the incoming id order."""
    mapping = await cards_by_ids(ids)
    return [mapping.get(device_id) for device_id in ids]


async def category_device_ids(category: str, *, active_only: bool = True) -> List[str]:
    """Resolve active device ids belonging to one category slug or UUID."""
    filters = dict(identifier_filters(category))
    if active_only:
        filters["is_active"] = "is.true"
    row = await db.select_one(
        "categories",
        columns="id,name,slug",
        filters=filters,
    )
    if not row:
        raise APIError(404, "category_not_found", f"No category matches '{category}'.")
    view = await db.select(
        "vw_category_device_ranks",
        columns="device_id",
        filters={"category_id": f"eq.{row['id']}"},
        limit=1000,
    )
    return [item["device_id"] for item in view.rows]


def _threshold_facets(values: List[float], thresholds: List[Tuple[int, str]]) -> List[dict]:
    if not values:
        return []
    out: List[dict] = []
    for minimum, label in thresholds:
        count = sum(1 for val in values if val >= minimum)
        if count > 0:
            out.append({"value": minimum, "label": label, "count": count})
    return out


def _normalize_os_family(raw_os: Optional[str]) -> Optional[str]:
    text = (raw_os or "").strip()
    if not text:
        return None
    lower = text.lower()
    if "ios" in lower:
        return "iOS"
    if "android" in lower:
        return "Android"
    return text.split()[0]


def _classify_processor_family(
    processor_name: Optional[str], processor_brand: Optional[str]
) -> Optional[Tuple[str, str]]:
    """Map raw chip specs to a customer-friendly chipset family `(value, label)`."""
    name = (processor_name or "").strip()
    brand = (processor_brand or "").strip()
    combined = f"{name} {brand}".lower()
    if not combined.strip():
        return None
    if "snapdragon" in combined:
        return ("Snapdragon", "Snapdragon")
    if "dimensity" in combined:
        return ("Dimensity", "MediaTek Dimensity")
    if "helio" in combined:
        return ("Helio", "MediaTek Helio")
    if "tensor" in combined:
        return ("Tensor", "Google Tensor")
    if "exynos" in combined:
        return ("Exynos", "Samsung Exynos")
    if "unisoc" in combined or "tiger" in combined:
        return ("Unisoc", "Unisoc")
    if "bionic" in combined or "apple" in combined:
        return ("Apple", "Apple Silicon")
    if "mediatek" in combined:
        return ("MediaTek", "MediaTek")
    if "qualcomm" in combined:
        return ("Qualcomm", "Qualcomm")
    fallback = brand or name.split()[0]
    return (fallback, fallback)


async def compute_device_facets() -> dict:
    """Compute real hardware/score filter facets from active catalog devices."""
    result = await db.select(
        "devices",
        columns=(
            "id,price,is_featured,"
            "device_specs(ram_gb,storage_gb,battery_mah,charging_watt,"
            "refresh_rate_hz,camera_primary_mp,five_g,nfc,processor_name,processor_brand,os),"
            "device_scores(overall_score)"
        ),
        filters={"is_active": "is.true"},
        limit=1000,
    )
    rows = result.rows
    prices: List[float] = []
    rams: List[float] = []
    storages: List[float] = []
    batteries: List[float] = []
    chargings: List[float] = []
    refreshes: List[float] = []
    cameras: List[float] = []
    scores: List[float] = []
    proc_counts: Dict[str, int] = {}
    family_counts: Dict[Tuple[str, str], int] = {}
    os_counts: Dict[str, int] = {}
    five_g_count = 0
    nfc_count = 0
    featured_count = 0

    for row in rows:
        price = as_float(row.get("price"))
        if price is not None:
            prices.append(price)
        if row.get("is_featured"):
            featured_count += 1

        specs = _singular(row.get("device_specs"))
        score_row = _singular(row.get("device_scores"))

        if specs.get("ram_gb") is not None:
            rams.append(float(specs["ram_gb"]))
        if specs.get("storage_gb") is not None:
            storages.append(float(specs["storage_gb"]))
        if specs.get("battery_mah") is not None:
            batteries.append(float(specs["battery_mah"]))
        if specs.get("charging_watt") is not None:
            chargings.append(float(specs["charging_watt"]))
        if specs.get("refresh_rate_hz") is not None:
            refreshes.append(float(specs["refresh_rate_hz"]))
        cam = as_float(specs.get("camera_primary_mp"))
        if cam is not None:
            cameras.append(cam)
        if specs.get("five_g"):
            five_g_count += 1
        if specs.get("nfc"):
            nfc_count += 1

        proc = (specs.get("processor_brand") or "").strip()
        if proc:
            proc_counts[proc] = proc_counts.get(proc, 0) + 1

        family = _classify_processor_family(specs.get("processor_name"), proc)
        if family:
            family_counts[family] = family_counts.get(family, 0) + 1

        os_fam = _normalize_os_family(specs.get("os"))
        if os_fam:
            os_counts[os_fam] = os_counts.get(os_fam, 0) + 1

        overall = as_float(score_row.get("overall_score"))
        if overall is not None and overall > 0:
            scores.append(overall)

    proc_options = [
        {"value": name, "label": name, "count": count}
        for name, count in sorted(proc_counts.items(), key=lambda item: (-item[1], item[0].lower()))
    ]
    family_options = [
        {"value": fam[0], "label": fam[1], "count": count}
        for fam, count in sorted(family_counts.items(), key=lambda item: (-item[1], item[0][1].lower()))
    ]
    os_options = [
        {"value": name, "label": name, "count": count}
        for name, count in sorted(os_counts.items(), key=lambda item: (-item[1], item[0].lower()))
    ]

    return {
        "total": len(rows),
        "price_range": {
            "min": min(prices) if prices else 0,
            "max": max(prices) if prices else 0,
        },
        "ram": _threshold_facets(
            rams,
            [(4, "4 GB & above"), (6, "6 GB & above"), (8, "8 GB & above"), (12, "12 GB & above"), (16, "16 GB & above")],
        ),
        "storage": _threshold_facets(
            storages,
            [(64, "64 GB & above"), (128, "128 GB & above"), (256, "256 GB & above"), (512, "512 GB & above"), (1024, "1 TB & above")],
        ),
        "battery": _threshold_facets(
            batteries,
            [(4000, "4,000 mAh & above"), (4500, "4,500 mAh & above"), (5000, "5,000 mAh & above"), (5500, "5,500 mAh & above"), (6000, "6,000 mAh & above")],
        ),
        "charging": _threshold_facets(
            chargings,
            [(25, "25W+ Fast Charge"), (45, "45W+ Fast Charge"), (65, "65W+ Hyper Charge"), (80, "80W+ Ultra Charge"), (100, "100W+ Flash Charge")],
        ),
        "refresh_rate": _threshold_facets(
            refreshes,
            [(90, "90 Hz & above"), (120, "120 Hz & above"), (144, "144 Hz & above")],
        ),
        "camera": _threshold_facets(
            cameras,
            [(48, "48 MP & above"), (50, "50 MP & above"), (108, "108 MP & above"), (200, "200 MP & above")],
        ),
        "score": _threshold_facets(
            scores,
            [(70, "70+ / 100 Solid"), (80, "80+ / 100 Very Good"), (85, "85+ / 100 Flagship"), (90, "90+ / 100 Benchmark Best")],
        ),
        "processor_brands": proc_options,
        "processor_families": family_options,
        "os_families": os_options,
        "features": {
            "five_g": five_g_count,
            "nfc": nfc_count,
            "featured": featured_count,
        },
    }


async def load_search_index() -> List[dict]:
    """Cached searchable corpus across names, brands, processors, and key specs."""
    async def _load() -> List[dict]:
        result = await db.select(
            "devices",
            columns=(
                "id,name,slug,model_number,"
                "brands(name),"
                "device_specs("
                "processor_name,processor_brand,display_type,storage_type,os,ui_layer,"
                "ip_rating,ram_gb,storage_gb,battery_mah,charging_watt,refresh_rate_hz,"
                "camera_primary_mp,camera_features,five_g,nfc"
                ")"
            ),
            filters={"is_active": "is.true"},
            limit=1000,
        )
        entries: List[dict] = []
        for row in result.rows:
            brand = _singular(row.get("brands"))
            specs = _singular(row.get("device_specs"))
            proc_name = (specs.get("processor_name") or "").strip()
            proc_brand = (specs.get("processor_brand") or "").strip()
            family = _classify_processor_family(proc_name, proc_brand)
            tokens: List[str] = [
                str(row.get("name") or ""),
                str(row.get("slug") or "").replace("-", " "),
                str(row.get("model_number") or ""),
                str(brand.get("name") or ""),
                proc_name,
                proc_brand,
                family[0] if family else "",
                family[1] if family else "",
                str(specs.get("display_type") or ""),
                str(specs.get("storage_type") or ""),
                str(specs.get("os") or ""),
                str(specs.get("ui_layer") or ""),
                str(specs.get("ip_rating") or ""),
            ]
            if specs.get("ram_gb") is not None:
                tokens.extend([f"{specs['ram_gb']}gb", f"{specs['ram_gb']} gb", f"{specs['ram_gb']}gb ram"])
            if specs.get("storage_gb") is not None:
                sg = int(specs["storage_gb"])
                tokens.extend([f"{sg}gb", f"{sg} gb"])
                if sg >= 1024:
                    tokens.extend(["1tb", "1 tb"])
            if specs.get("battery_mah") is not None:
                tokens.extend([f"{specs['battery_mah']}mah", f"{specs['battery_mah']} mah"])
            if specs.get("charging_watt") is not None:
                tokens.extend([f"{specs['charging_watt']}w", f"{specs['charging_watt']} w"])
            if specs.get("refresh_rate_hz") is not None:
                tokens.extend([f"{specs['refresh_rate_hz']}hz", f"{specs['refresh_rate_hz']} hz"])
            cam = as_float(specs.get("camera_primary_mp"))
            if cam is not None:
                cam_str = str(int(cam)) if cam.is_integer() else str(cam)
                tokens.extend([f"{cam_str}mp", f"{cam_str} mp"])
            if specs.get("five_g"):
                tokens.append("5g")
            if specs.get("nfc"):
                tokens.append("nfc")
            cam_feats = specs.get("camera_features")
            if isinstance(cam_feats, list):
                tokens.extend(str(item) for item in cam_feats if item)

            search_blob = " ".join(part.strip() for part in tokens if part and part.strip()).lower()
            proc_blob = " ".join(
                part.strip()
                for part in (proc_name, proc_brand, family[0] if family else "", family[1] if family else "")
                if part and part.strip()
            ).lower()
            name_blob = f"{row.get('name') or ''} {str(row.get('slug') or '').replace('-', ' ')}".lower()
            if row.get("id"):
                entries.append(
                    {
                        "id": row["id"],
                        "name_blob": name_blob,
                        "search_blob": search_blob,
                        "proc_blob": proc_blob,
                    }
                )
        return entries

    return await cache.get_or_set(
        "devices:search_index",
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands", "categories"),
    )


async def resolve_search_device_ids(term: str) -> List[str]:
    """Match every query word against active device names, brands, processors, and specs."""
    words = [word for word in term.strip().lower().split() if word]
    if not words:
        return []
    entries = await load_search_index()
    name_first: List[str] = []
    spec_matches: List[str] = []
    for entry in entries:
        if not all(word in entry["search_blob"] for word in words):
            continue
        if all(word in entry["name_blob"] for word in words):
            name_first.append(entry["id"])
        else:
            spec_matches.append(entry["id"])
    return name_first + spec_matches


async def resolve_processor_device_ids(tokens: Iterable[str]) -> List[str]:
    """Match devices whose processor name, vendor, or family matches any given token."""
    cleaned = [tok.strip().lower() for tok in tokens if tok and tok.strip()]
    if not cleaned:
        return []
    entries = await load_search_index()
    return [
        entry["id"]
        for entry in entries
        if any(tok in entry["proc_blob"] for tok in cleaned)
    ]


async def resolve_processor_brands(tokens: Iterable[str]) -> List[str]:
    """Resolve processor brand tokens case-insensitively to canonical stored names."""
    cleaned = [tok.strip() for tok in tokens if tok and tok.strip()]
    if not cleaned:
        return []
    facets = await cache.get_or_set(
        "devices:facets",
        compute_device_facets,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands", "categories"),
    )
    by_lower = {
        str(opt["value"]).lower(): str(opt["value"])
        for opt in (facets.get("processor_brands") or [])
        if opt.get("value")
    }
    resolved: List[str] = []
    seen = set()
    for tok in cleaned:
        canonical = by_lower.get(tok.lower())
        if canonical and canonical not in seen:
            seen.add(canonical)
            resolved.append(canonical)
    return resolved
