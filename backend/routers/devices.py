"""Device catalog, detail, reviews and USSD endpoints."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, Query, Request, Response, status

from core.cache import cache, invalidate_tags
from core.config import settings
from core.db import DataAccessError, db
from core.deps import CurrentUser, get_current_user, require_feature
from core.errors import APIError
from core.ratelimit import REVIEW_WRITE
from core.security import client_ip_from_request
from core.utils import (
    as_float,
    clean_search_term,
    identifier_filters,
    in_filter,
    offset_for,
    pagination_meta,
    price_in_inr,
)
from schemas.catalog import (
    DeviceCard,
    DeviceDetail,
    DeviceFacetsOut,
    DeviceSuggestion,
    HelpfulVoteResponse,
    ReviewCreateRequest,
    ReviewOut,
    ReviewUpdateRequest,
    UssdOut,
)
from schemas.common import Page
from services.audit import log_action
from services.catalog_service import (
    category_device_ids,
    compute_device_facets,
    device_select,
    get_device,
    get_device_row,
    resolve_brand,
    resolve_brands,
    resolve_processor_brands,
    resolve_processor_device_ids,
    resolve_search_device_ids,
    shape_device,
    universal_ussd_codes,
)
from services.concurrency import call_rpc
from services.user_service import ensure_user

router = APIRouter(prefix="/devices", tags=["devices"])

SortKey = Literal[
    "relevance", "newest", "price_asc", "price_desc", "name_asc", "name_desc", "score_desc", "featured"
]

SORT_MAP = {
    "relevance": "name.asc",
    "newest": "created_at.desc",
    "price_asc": "price.asc",
    "price_desc": "price.desc",
    "name_asc": "name.asc",
    "name_desc": "name.desc",
    "score_desc": "device_scores(overall_score).desc.nullslast",
    "featured": "is_featured.desc,device_scores(overall_score).desc.nullslast",
}


@router.get("", response_model=Page[DeviceCard], summary="List and filter devices")
async def list_devices(
    q: Optional[str] = Query(default=None, max_length=80, description="Free-text name, brand, processor, or spec search"),
    brand: Optional[str] = Query(default=None, description="Brand slug/UUID or comma-separated list"),
    category: Optional[str] = Query(default=None, description="Category slug/UUID or comma-separated list"),
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
    five_g: Optional[bool] = Query(default=None),
    nfc: Optional[bool] = Query(default=None, description="Tap-to-pay / NFC hardware"),
    min_ram_gb: Optional[int] = Query(default=None, ge=1, le=32),
    min_storage_gb: Optional[int] = Query(default=None, ge=1, le=8192),
    min_battery_mah: Optional[int] = Query(default=None, ge=1000, le=20000),
    min_charging_watt: Optional[int] = Query(default=None, ge=1, le=500),
    min_refresh_rate: Optional[int] = Query(default=None, ge=30, le=360),
    min_camera_mp: Optional[float] = Query(default=None, ge=1, le=500),
    min_score: Optional[float] = Query(default=None, ge=0, le=100),
    processor: Optional[str] = Query(default=None, max_length=160, description="Processor chipset/family filter, comma-separated"),
    processor_brand: Optional[str] = Query(default=None, max_length=120),
    os_family: Optional[str] = Query(default=None, max_length=40),
    featured: Optional[bool] = Query(default=None),
    sort: SortKey = Query(default="relevance"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
) -> dict:
    page_size = min(page_size, settings.max_page_size)
    term = clean_search_term(q)
    cache_key = cache.build_key(
        "devices:list",
        {
            "q": term.lower() if term else None,
            "brand": brand.strip().lower() if brand else None,
            "category": category.strip().lower() if category else None,
            "min_price": f"{min_price:.2f}" if min_price is not None else None,
            "max_price": f"{max_price:.2f}" if max_price is not None else None,
            "five_g": five_g,
            "nfc": nfc,
            "min_ram_gb": min_ram_gb,
            "min_storage_gb": min_storage_gb,
            "min_battery_mah": min_battery_mah,
            "min_charging_watt": min_charging_watt,
            "min_refresh_rate": min_refresh_rate,
            "min_camera_mp": f"{min_camera_mp:.2f}" if min_camera_mp is not None else None,
            "min_score": f"{min_score:.2f}" if min_score is not None else None,
            "processor": processor.strip().lower() if processor else None,
            "processor_brand": processor_brand.strip().lower() if processor_brand else None,
            "os_family": os_family.strip().lower() if os_family else None,
            "featured": featured,
            "sort": sort,
            "page": page,
            "page_size": page_size,
        },
    )

    async def _load() -> dict:
        filters: dict = {"is_active": "is.true"}
        inner_specs = False
        inner_brand = False
        inner_scores = False
        id_sets: List[set] = []

        if term:
            matched_ids = await resolve_search_device_ids(term)
            if not matched_ids:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            id_sets.append(set(matched_ids))
        if brand:
            brand_tokens = [tok.strip() for tok in brand.split(",") if tok.strip()]
            if len(brand_tokens) <= 1:
                resolved = await resolve_brand(brand_tokens[0]) if brand_tokens else None
                resolved_list = [resolved] if resolved else []
            else:
                resolved_list = await resolve_brands(brand_tokens)
            brand_ids = [row["id"] for row in resolved_list if row.get("id")]
            if not brand_ids:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            filters["brand_id"] = f"eq.{brand_ids[0]}" if len(brand_ids) == 1 else in_filter(brand_ids)
            inner_brand = True
        if category:
            cat_tokens = [tok.strip() for tok in category.split(",") if tok.strip()]
            if len(cat_tokens) == 1:
                device_ids = await category_device_ids(cat_tokens[0])
            else:
                id_results = await asyncio.gather(
                    *(category_device_ids(tok) for tok in cat_tokens),
                    return_exceptions=True,
                )
                seen_ids: dict = {}
                for res_ids in id_results:
                    if isinstance(res_ids, list):
                        for did in res_ids:
                            seen_ids[did] = None
                device_ids = list(seen_ids.keys())
            if not device_ids:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            id_sets.append(set(device_ids))
        if processor and processor.strip():
            chip_tokens = [clean_search_term(tok, max_length=60) for tok in processor.split(",")]
            chip_tokens = [tok for tok in chip_tokens if tok]
            if not chip_tokens:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            proc_ids = await resolve_processor_device_ids(chip_tokens)
            if not proc_ids:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            id_sets.append(set(proc_ids))
        if id_sets:
            allowed_ids = sorted(set.intersection(*id_sets))
            if not allowed_ids:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            filters["id"] = in_filter(allowed_ids)
        if five_g is not None:
            filters["device_specs.five_g"] = f"is.{str(five_g).lower()}"
            inner_specs = True
        if nfc is not None:
            filters["device_specs.nfc"] = f"is.{str(nfc).lower()}"
            inner_specs = True
        if min_ram_gb is not None:
            filters["device_specs.ram_gb"] = f"gte.{min_ram_gb}"
            inner_specs = True
        if min_storage_gb is not None:
            filters["device_specs.storage_gb"] = f"gte.{min_storage_gb}"
            inner_specs = True
        if min_battery_mah is not None:
            filters["device_specs.battery_mah"] = f"gte.{min_battery_mah}"
            inner_specs = True
        if min_charging_watt is not None:
            filters["device_specs.charging_watt"] = f"gte.{min_charging_watt}"
            inner_specs = True
        if min_refresh_rate is not None:
            filters["device_specs.refresh_rate_hz"] = f"gte.{min_refresh_rate}"
            inner_specs = True
        if min_camera_mp is not None:
            filters["device_specs.camera_primary_mp"] = f"gte.{min_camera_mp}"
            inner_specs = True
        if processor_brand and processor_brand.strip():
            proc_tokens = [clean_search_term(tok, max_length=60) for tok in processor_brand.split(",")]
            proc_tokens = [tok for tok in proc_tokens if tok]
            if not proc_tokens:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
            canonical_procs = await resolve_processor_brands(proc_tokens)
            if canonical_procs:
                filters["device_specs.processor_brand"] = (
                    f"eq.{canonical_procs[0]}"
                    if len(canonical_procs) == 1
                    else in_filter(canonical_procs)
                )
                inner_specs = True
            elif len(proc_tokens) == 1:
                filters["device_specs.processor_brand"] = f"ilike.*{proc_tokens[0]}*"
                inner_specs = True
            else:
                return {"items": [], "meta": pagination_meta(page, page_size, 0)}
        if os_family:
            clean_os = clean_search_term(os_family, max_length=40)
            if clean_os:
                filters["device_specs.os"] = f"ilike.*{clean_os}*"
                inner_specs = True
        if min_score is not None:
            filters["device_scores.overall_score"] = f"gte.{min_score}"
            inner_scores = True
        if featured is not None:
            filters["is_featured"] = f"is.{str(featured).lower()}"

        need_inr_price_pass = (
            min_price is not None
            or max_price is not None
            or sort in ("price_asc", "price_desc")
        )
        if need_inr_price_pass:
            result = await db.select(
                "devices",
                columns=device_select(
                    inner_specs=inner_specs, inner_brand=inner_brand, inner_scores=inner_scores
                ),
                filters=filters,
                order=SORT_MAP[sort],
                limit=1000,
                offset=0,
                count=False,
            )
            shaped = [shape_device(row) for row in result.rows]
            if min_price is not None or max_price is not None:
                filtered_items = []
                for item in shaped:
                    inr_val = price_in_inr(item.get("price"), item.get("currency"))
                    if inr_val is None:
                        continue
                    if min_price is not None and inr_val < min_price:
                        continue
                    if max_price is not None and inr_val > max_price:
                        continue
                    filtered_items.append(item)
                shaped = filtered_items
            if sort == "price_asc":
                shaped.sort(key=lambda d: (price_in_inr(d.get("price"), d.get("currency")) is None, price_in_inr(d.get("price"), d.get("currency")) or 0.0))
            elif sort == "price_desc":
                shaped.sort(key=lambda d: (price_in_inr(d.get("price"), d.get("currency")) is None, -(price_in_inr(d.get("price"), d.get("currency")) or 0.0)))
            offset = offset_for(page, page_size)
            return {
                "items": shaped[offset : offset + page_size],
                "meta": pagination_meta(page, page_size, len(shaped)),
            }

        result = await db.select(
            "devices",
            columns=device_select(
                inner_specs=inner_specs, inner_brand=inner_brand, inner_scores=inner_scores
            ),
            filters=filters,
            order=SORT_MAP[sort],
            limit=page_size,
            offset=offset_for(page, page_size),
            count=True,
        )
        return {
            "items": [shape_device(row) for row in result.rows],
            "meta": pagination_meta(page, page_size, result.total or 0),
        }

    return await cache.get_or_set(
        cache_key,
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands", "categories"),
    )


@router.get("/featured", response_model=List[DeviceCard], summary="Featured devices")
async def featured_devices(
    limit: int = Query(default=6, ge=1, le=24)
) -> List[dict]:
    async def _load() -> List[dict]:
        result = await db.select(
            "devices",
            columns=device_select(),
            filters={"is_active": "is.true", "is_featured": "is.true"},
            order="device_scores(overall_score).desc.nullslast",
            limit=limit,
        )
        if not result.rows:
            result = await db.select(
                "devices",
                columns=device_select(),
                filters={"is_active": "is.true"},
                order="device_scores(overall_score).desc.nullslast",
                limit=limit,
            )
        return [shape_device(row) for row in result.rows]

    return await cache.get_or_set(
        f"devices:featured:{limit}",
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands"),
    )


@router.get(
    "/suggest",
    response_model=List[DeviceSuggestion],
    summary="Typeahead search across names, brands, processors, and key specs",
)
async def suggest_devices(
    q: str = Query(min_length=1, max_length=80, description="Partial device name, brand, or spec"),
    limit: int = Query(default=6, ge=1, le=10),
) -> List[dict]:
    """Cheap dropdown search that never hydrates specs, scores or reviews.

    Declared before `/{identifier}` so the literal path wins: FastAPI matches
    routes in declaration order, and a path parameter would otherwise swallow
    `/devices/suggest` and answer 404 device_not_found.
    """
    term = clean_search_term(q)
    if not term:
        return []
    key = cache.build_key("devices:suggest", {"q": term.lower(), "limit": limit})

    async def _load() -> List[dict]:
        matched_ids = await resolve_search_device_ids(term)
        if not matched_ids:
            return []
        ordered_ids = matched_ids[:limit]
        result = await db.select(
            "devices",
            columns="id,name,slug,price,currency,image_url,brand:brands(name)",
            filters={"is_active": "is.true", "id": in_filter(ordered_ids)},
            limit=len(ordered_ids),
        )
        rank = {device_id: idx for idx, device_id in enumerate(ordered_ids)}
        rows = sorted(result.rows, key=lambda row: rank.get(row.get("id"), len(ordered_ids)))
        suggestions: List[dict] = []
        for row in rows:
            brand = row.get("brand") or row.get("brands")
            if isinstance(brand, list):
                brand = brand[0] if brand else {}
            suggestions.append(
                {
                    "id": row.get("id"),
                    "name": row.get("name"),
                    "slug": row.get("slug"),
                    "price": as_float(row.get("price")) or 0.0,
                    "currency": row.get("currency") or "INR",
                    "image_url": row.get("image_url"),
                    "brand_name": (brand or {}).get("name"),
                }
            )
        return suggestions

    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands"),
    )


@router.get("/facets", response_model=DeviceFacetsOut, summary="Available hardware filter facets")
async def device_facets() -> dict:
    """Active hardware, OS, processor and score options present in the catalog."""
    return await cache.get_or_set(
        "devices:facets",
        compute_device_facets,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("devices", "brands", "categories"),
    )


@router.get("/{identifier}", response_model=DeviceDetail, summary="Get full device detail")
async def device_detail(identifier: str) -> dict:
    return await get_device(identifier, detail=True, active_only=True)


@router.get("/{identifier}/similar", response_model=List[DeviceCard])
async def similar_devices(
    identifier: str,
    limit: int = Query(default=4, ge=1, le=12),
) -> List[dict]:
    key = cache.build_key("devices:similar", {"id": identifier.strip().lower(), "limit": limit})

    async def _load() -> List[dict]:
        device = shape_device(await get_device_row(identifier, detail=False, active_only=True))
        price = device["price"] or 0
        filters = {
            "is_active": "is.true",
            "brand_id": f"eq.{device['brand_id']}",
            "id": f"neq.{device['id']}",
        }
        if price:
            filters["price"] = [f"gte.{price * 0.6:.2f}", f"lte.{price * 1.4:.2f}"]
        result = await db.select(
            "devices",
            columns=device_select(),
            filters=filters,
            order="device_scores(overall_score).desc.nullslast",
            limit=limit,
        )
        if len(result.rows) < limit:
            fallback_filters: dict = {
                "is_active": "is.true",
                "id": f"neq.{device['id']}",
            }
            if price:
                fallback_filters["price"] = [
                    f"gte.{price * 0.7:.2f}",
                    f"lte.{price * 1.3:.2f}",
                ]
            fallback = await db.select(
                "devices",
                columns=device_select(),
                filters=fallback_filters,
                order="device_scores(overall_score).desc.nullslast",
                limit=limit,
            )
            existing = {row["id"] for row in result.rows}
            result.rows.extend(row for row in fallback.rows if row["id"] not in existing)
        return [shape_device(row) for row in result.rows[:limit]]

    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_device_seconds,
        tags=("devices", "brands"),
    )


@router.get("/{identifier}/ussd-codes", response_model=List[UssdOut])
async def device_ussd_codes(identifier: str) -> List[dict]:
    key = f"devices:ussd:{identifier.strip().lower()}"

    async def _load() -> List[dict]:
        device = await get_device_row(identifier, detail=True, active_only=True)
        return (device.get("device_ussd_codes") or []) + await universal_ussd_codes()

    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_device_seconds,
        tags=("devices", "ussd"),
    )


@router.get("/{identifier}/reviews", response_model=Page[ReviewOut])
async def list_reviews(
    identifier: str,
    sort: Literal["newest", "rating", "helpful"] = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
) -> dict:
    key = cache.build_key(
        "devices:reviews",
        {"id": identifier.strip().lower(), "sort": sort, "page": page, "page_size": page_size},
    )

    async def _load() -> dict:
        # A deactivated device is not part of the storefront: its reviews stop being
        # readable and stop accepting new ones, exactly like its detail page.
        device = await db.select_one(
            "devices",
            columns="id",
            filters={**identifier_filters(identifier), "is_active": "is.true"},
        )
        if not device:
            raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
        order = {
            "newest": "created_at.desc",
            "rating": "rating.desc,created_at.desc",
            "helpful": "helpful_votes.desc,created_at.desc",
        }[sort]
        result = await db.select(
            "reviews",
            columns=(
                "id,user_id,device_id,rating,title,review_text,verified_owner,"
                "helpful_votes,is_approved,created_at,author:users(id,name,avatar_url)"
            ),
            filters={"device_id": f"eq.{device['id']}", "is_approved": "is.true"},
            order=order,
            limit=page_size,
            offset=offset_for(page, page_size),
            count=True,
        )
        return {
            "items": result.rows,
            "meta": pagination_meta(page, page_size, result.total or 0),
        }

    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("reviews", "devices"),
    )


@router.post(
    "/{identifier}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_feature("feature_reviews")),
        Depends(get_current_user),
        Depends(REVIEW_WRITE),
    ],
    summary="Create a review (authenticated)",
)
async def create_review(
    identifier: str,
    payload: ReviewCreateRequest,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    # A deactivated device is not part of the storefront: its reviews stop being
    # readable and stop accepting new ones, exactly like its detail page. Without
    # the `is_active` filter this endpoint accepted a review for a device no page
    # can reach, so the caller saw a success that did nothing until the device
    # was published again.
    device = await db.select_one(
        "devices",
        columns="id,name",
        filters={**identifier_filters(identifier), "is_active": "is.true"},
    )
    if not device:
        raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
    user_row, _ = await ensure_user(user)

    owned = await db.select_one(
        "user_phone_history",
        columns="id",
        filters={"user_id": f"eq.{user.id}", "device_id": f"eq.{device['id']}"},
    )
    try:
        rows = await db.insert(
            "reviews",
            {
                "user_id": user.id,
                "device_id": device["id"],
                "rating": payload.rating,
                "title": payload.title,
                "review_text": payload.review_text,
                "verified_owner": bool(owned),
            },
            columns=(
                "id,user_id,device_id,rating,title,review_text,verified_owner,"
                "helpful_votes,is_approved,created_at"
            ),
        )
    except DataAccessError as exc:
        if exc.status_code == 409:
            raise APIError(
                409, "review_exists", "You have already reviewed this device."
            ) from exc
        raise

    created = rows[0]
    created["author"] = {
        "id": user_row["id"],
        "name": user_row.get("name"),
        "avatar_url": user_row.get("avatar_url"),
    }
    await log_action(
        "review.create",
        target_type="review",
        target_id=created["id"],
        new_value={"device_id": device["id"], "rating": payload.rating},
        ip_address=client_ip_from_request(request),
        actor_id=user.id,
    )
    await invalidate_tags("reviews", "devices")
    return created


@router.patch(
    "/{identifier}/reviews/{review_id}",
    response_model=ReviewOut,
    dependencies=[
        Depends(require_feature("feature_reviews")),
        Depends(get_current_user),
        Depends(REVIEW_WRITE),
    ],
    summary="Edit your own review (returns it to moderation)",
)
async def update_review(
    identifier: str,
    review_id: str,
    payload: ReviewUpdateRequest,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    """Author-only edit.

    `is_approved` is reset to false in the same write: a review that was already
    published must not change its rating behind the moderator's back, so an edit
    re-enters the queue. `verified_owner` is deliberately untouched — ownership
    is a fact about the phone history, not about the words.
    """
    # A deactivated device is not part of the storefront: its reviews stop being
    # readable and stop accepting new ones, exactly like its detail page.
    device = await db.select_one(
        "devices",
        columns="id",
        filters={**identifier_filters(identifier), "is_active": "is.true"},
    )
    if not device:
        raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
    review = await db.select_one(
        "reviews",
        columns="id,user_id,device_id,rating,is_approved",
        filters={"id": f"eq.{review_id}", "device_id": f"eq.{device['id']}"},
    )
    if not review:
        raise APIError(404, "review_not_found", "No matching review for this device.")
    if review["user_id"] != user.id:
        raise APIError(403, "review_forbidden", "You can only edit your own review.")

    values: dict = {"is_approved": False, "updated_at": datetime.now(timezone.utc).isoformat()}
    if payload.rating is not None:
        values["rating"] = payload.rating
    if payload.title is not None:
        values["title"] = payload.title
    if payload.review_text is not None:
        values["review_text"] = payload.review_text

    rows = await db.update(
        "reviews",
        {"id": f"eq.{review_id}", "user_id": f"eq.{user.id}"},
        values,
        columns=(
            "id,user_id,device_id,rating,title,review_text,verified_owner,"
            "helpful_votes,is_approved,created_at"
        ),
    )
    if not rows:
        raise APIError(404, "review_not_found", "No matching review for this device.")

    updated = rows[0]
    author = await db.select_one(
        "users", columns="id,name,avatar_url", filters={"id": f"eq.{user.id}"}
    )
    updated["author"] = author or {"id": user.id}
    await log_action(
        "review.update",
        target_type="review",
        target_id=review_id,
        old_value={"rating": review.get("rating"), "is_approved": review.get("is_approved")},
        new_value={"rating": updated.get("rating"), "is_approved": False},
        ip_address=client_ip_from_request(request),
        actor_id=user.id,
    )
    await invalidate_tags("reviews", "devices")
    return updated


@router.delete(
    "/{identifier}/reviews/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    response_model=None,
    dependencies=[
        Depends(require_feature("feature_reviews")),
        Depends(get_current_user),
        Depends(REVIEW_WRITE),
    ],
    summary="Delete your own review",
)
async def delete_review(
    identifier: str,
    review_id: str,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> None:
    """Author-only delete.

    The delete is filtered by `user_id` as well as `id`, so a forged review id
    matches zero rows instead of another person's review. Helpful votes follow
    the row through `review_votes.review_id ... ON DELETE CASCADE`.
    """
    # A deactivated device is not part of the storefront: its reviews stop being
    # readable and stop accepting new ones, exactly like its detail page.
    device = await db.select_one(
        "devices",
        columns="id",
        filters={**identifier_filters(identifier), "is_active": "is.true"},
    )
    if not device:
        raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
    review = await db.select_one(
        "reviews",
        columns="id,user_id,rating",
        filters={"id": f"eq.{review_id}", "device_id": f"eq.{device['id']}"},
    )
    if not review:
        raise APIError(404, "review_not_found", "No matching review for this device.")
    if review["user_id"] != user.id:
        raise APIError(403, "review_forbidden", "You can only delete your own review.")
    await db.delete("reviews", {"id": f"eq.{review_id}", "user_id": f"eq.{user.id}"})
    await invalidate_tags("reviews", "devices")
    await log_action(
        "review.delete",
        target_type="review",
        target_id=review_id,
        old_value={"rating": review.get("rating"), "device_id": device["id"]},
        ip_address=client_ip_from_request(request),
        actor_id=user.id,
    )


@router.post(
    "/{identifier}/reviews/{review_id}/helpful",
    response_model=HelpfulVoteResponse,
    dependencies=[
        Depends(require_feature("feature_reviews")),
        Depends(get_current_user),
        Depends(REVIEW_WRITE),
    ],
    summary="Mark a review as helpful (authenticated, one vote per account)",
)
async def vote_review_helpful(
    identifier: str,
    review_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    """Record one helpful vote for the signed-in account.

    The previous version had no identity and incremented the counter in Python,
    so the same caller could vote any number of times and two concurrent votes
    stored one. `fn_vote_review_helpful` inserts into `review_votes`, whose
    UNIQUE (review_id, voter_id) is the actual guarantee; a repeat vote returns
    `duplicate` with the unchanged count instead of an error.
    """
    # A deactivated device is not part of the storefront: its reviews stop being
    # readable and stop accepting new ones, exactly like its detail page.
    device = await db.select_one(
        "devices",
        columns="id",
        filters={**identifier_filters(identifier), "is_active": "is.true"},
    )
    if not device:
        raise APIError(404, "device_not_found", f"No device matches '{identifier}'.")
    review = await db.select_one(
        "reviews",
        columns="id,device_id",
        filters={"id": f"eq.{review_id}", "device_id": f"eq.{device['id']}"},
    )
    if not review:
        raise APIError(404, "review_not_found", "No matching review for this device.")

    result = await call_rpc(
        "fn_vote_review_helpful",
        {"p_review_id": review["id"], "p_voter_id": user.id},
        feature="Helpful votes",
    )
    status = result.get("status")
    if status == "not_found":
        # The RPC only counts approved reviews, so an unmoderated review is
        # invisible here rather than votable.
        raise APIError(404, "review_not_found", "No matching review for this device.")
    if status == "self_vote":
        raise APIError(409, "self_vote", "You cannot mark your own review as helpful.")
    await invalidate_tags("reviews", "devices")
    return {"id": result.get("id") or review["id"], "helpful_votes": result.get("helpful_votes") or 0}
