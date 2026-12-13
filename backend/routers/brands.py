"""Brand endpoints."""

from __future__ import annotations

import asyncio
from collections import Counter
from typing import List, Literal, Optional

from fastapi import APIRouter, Path, Query

from core.cache import cache
from core.config import settings
from core.db import db
from core.errors import APIError
from core.utils import in_filter, offset_for, pagination_meta
from schemas.catalog import BrandOut, DeviceCard
from schemas.common import Page
from services.catalog_service import category_device_ids, device_select, resolve_brand, shape_device

router = APIRouter(prefix="/brands", tags=["brands"])


async def _brand_device_count(brand_id: str) -> int:
    result = await db.select(
        "devices",
        columns="id",
        filters={"brand_id": f"eq.{brand_id}", "is_active": "is.true"},
        limit=1,
        count=True,
    )
    return result.total or 0


@router.get("", response_model=List[BrandOut], summary="List active brands")
async def list_brands(
    include_inactive: bool = Query(default=False),
    category: Optional[str] = Query(
        default=None,
        description="Optional category slug or UUID to restrict to brands in that category",
    ),
) -> List[dict]:
    category_scope = category.strip() if category and category.strip() else None
    cache_key = (
        f"brands:list:{int(bool(include_inactive))}:{category_scope.lower()}"
        if category_scope
        else f"brands:list:{int(bool(include_inactive))}"
    )

    async def _load() -> List[dict]:
        filters = {} if include_inactive else {"is_active": "is.true"}
        if category_scope:
            device_ids = await category_device_ids(category_scope)
            if not device_ids:
                return []
            dev_rows = await db.select(
                "devices",
                columns="brand_id",
                filters={"id": in_filter(device_ids), "is_active": "is.true"},
                limit=1000,
            )
            counts = Counter(row["brand_id"] for row in dev_rows.rows if row.get("brand_id"))
            if not counts:
                return []
            filters["id"] = in_filter(sorted(counts.keys()))
            result = await db.select(
                "brands",
                columns="id,name,logo_url,country,is_active,created_at",
                filters=filters,
                order="name.asc",
                limit=200,
            )
            return [{**row, "device_count": counts.get(row["id"], 0)} for row in result.rows]

        result = await db.select(
            "brands",
            columns="id,name,logo_url,country,is_active,created_at",
            filters=filters,
            order="name.asc",
            limit=200,
        )
        counts = await asyncio.gather(
            *(_brand_device_count(row["id"]) for row in result.rows), return_exceptions=True
        )
        payload = []
        for row, count in zip(result.rows, counts):
            payload.append({**row, "device_count": 0 if isinstance(count, Exception) else count})
        return payload

    return await cache.get_or_set(
        cache_key,
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("brands", "devices", "categories") if category_scope else ("brands", "devices"),
        skip=include_inactive,
    )


@router.get("/{identifier}", response_model=BrandOut, summary="Get one brand")
async def get_brand(identifier: str = Path(description="Brand UUID, name, or name-slug")) -> dict:
    async def _load() -> dict:
        row = await resolve_brand(identifier)
        if not row:
            raise APIError(404, "brand_not_found", f"No brand matches '{identifier}'.")
        out = dict(row)
        out["device_count"] = await _brand_device_count(out["id"])
        return out

    return await cache.get_or_set(
        f"brands:detail:{identifier.strip().lower()}",
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("brands", "devices"),
    )


@router.get("/{identifier}/devices", response_model=Page[DeviceCard])
async def brand_devices(
    identifier: str,
    sort: Literal["newest", "price_asc", "price_desc", "score_desc", "name_asc"] = "score_desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
) -> dict:
    key = cache.build_key(
        "brands:devices",
        {"id": identifier.strip().lower(), "sort": sort, "p": page, "s": page_size},
    )

    async def _load() -> dict:
        brand = await resolve_brand(identifier)
        if not brand:
            raise APIError(404, "brand_not_found", f"No brand matches '{identifier}'.")
        order = {
            "newest": "created_at.desc",
            "price_asc": "price.asc",
            "price_desc": "price.desc",
            "score_desc": "device_scores(overall_score).desc",
            "name_asc": "name.asc",
        }[sort]
        result = await db.select(
            "devices",
            columns=device_select(),
            filters={"brand_id": f"eq.{brand['id']}", "is_active": "is.true"},
            order=order,
            limit=page_size,
            offset=offset_for(page, page_size),
            count=True,
        )
        return {
            "items": [shape_device(row) for row in result.rows],
            "meta": pagination_meta(page, page_size, result.total or 0),
        }

    return await cache.get_or_set(
        key,
        _load,
        ttl=settings.cache_ttl_catalog_seconds,
        tags=("brands", "devices"),
    )
