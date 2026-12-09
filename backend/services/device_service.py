"""Device lifecycle service: create, update, deactivate and category-rank mutations.

Extracted from `routers/admin.py` so both the admin REST endpoints and bulk
CSV import (`routers/admin_tools.py`) share one service layer that has no
dependency on FastAPI's HTTP `Request`.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Dict, Optional

from core.cache import invalidate_tags
from core.db import DataAccessError, db
from core.errors import APIError
from core.utils import SlugError, clean_search_term, slugify
from schemas.admin import CategoryAssignment, DeviceCreate, DeviceUpdate
from services.audit import log_action
from services.catalog_service import get_device, get_device_row, shape_device
from services.concurrency import call_rpc, interpret_rank


def jsonable(values: Dict[str, Any]) -> Dict[str, Any]:
    """httpx cannot serialise date/datetime, so normalise before writing."""
    for key, value in list(values.items()):
        if isinstance(value, (date, datetime)):
            values[key] = value.isoformat()
    return values


async def resolve_brand(
    *, brand_id: Optional[str], brand_name: Optional[str], create: bool
) -> dict:
    if brand_id:
        row = await db.select_one("brands", columns="id,name", filters={"id": f"eq.{brand_id}"})
        if not row:
            raise APIError(404, "brand_not_found", f"No brand with id '{brand_id}'.")
        return row
    name = (brand_name or "").strip()
    if not name:
        raise APIError(422, "brand_required", "brand_id or brand_name is required.")
    # Matched through `ilike` with the reserved characters stripped. Quoting the
    # value (`ilike."..."`) compares against the quote characters themselves and
    # finds nothing, which is how this lookup silently started creating brands
    # that already existed.
    needle = clean_search_term(name)
    row = None
    if needle:
        row = await db.select_one("brands", columns="id,name", filters={"name": f"ilike.{needle}"})
    if row:
        return row
    if not create:
        raise APIError(404, "brand_not_found", f"No brand named '{name}'.")
    created = await db.insert("brands", {"name": name}, columns="id,name")
    return created[0]


async def resolve_category(assignment: CategoryAssignment) -> str:
    if assignment.category_id:
        row = await db.select_one(
            "categories", columns="id", filters={"id": f"eq.{assignment.category_id}"}
        )
    else:
        row = await db.select_one(
            "categories", columns="id", filters={"slug": f"eq.{assignment.category_slug}"}
        )
    if not row:
        raise APIError(
            404,
            "category_not_found",
            f"No category matches '{assignment.category_id or assignment.category_slug}'.",
        )
    return row["id"]


async def upsert_category_rank(
    device_id: str,
    assignment: CategoryAssignment,
    *,
    actor_id: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> dict:
    """Place a device at a 1-based position through `fn_rerank_device`.

    Status mapping lives in `services.concurrency.interpret_rank` so every
    ranking route answers the same way.
    """
    category_id = await resolve_category(assignment)
    result = await call_rpc(
        "fn_rerank_device",
        {
            "p_category_id": category_id,
            "p_device_id": device_id,
            "p_new_rank": assignment.rank,
            "p_expected_version": assignment.expected_version,
            "p_rank_locked": assignment.rank_locked,
            "p_justification": assignment.justification,
            "p_actor": actor_id,
            "p_ip": ip_address,
        },
        feature="Category ranking",
    )
    await invalidate_tags("categories", "devices", "home", "site")
    return interpret_rank(result)


async def fill_device_relations(
    device_id: str, payload: DeviceCreate, *, ip_address: Optional[str] = None
) -> None:
    """Every related row a new device carries, in dependency order."""
    if payload.specs:
        await db.insert(
            "device_specs",
            {"device_id": device_id, **payload.specs.model_dump(exclude_none=True)},
            columns="id",
        )
    if payload.scores:
        await db.insert(
            "device_scores",
            {"device_id": device_id, **payload.scores.model_dump(exclude_none=True)},
            columns="id",
        )
    if payload.pros_cons:
        await db.insert(
            "device_pros_cons",
            [
                {
                    "device_id": device_id,
                    "type": item.type,
                    "description": item.description,
                    "importance": item.importance,
                    "display_order": item.display_order,
                }
                for item in payload.pros_cons
            ],
            columns="id",
        )
    if payload.features:
        await db.insert(
            "device_features",
            [
                {
                    "device_id": device_id,
                    "feature_name": item.feature_name,
                    "feature_value": item.feature_value,
                    "icon": item.icon,
                    "display_order": item.display_order,
                }
                for item in payload.features
            ],
            columns="id",
        )
    if payload.ussd_codes:
        await db.insert(
            "device_ussd_codes",
            [
                {
                    "device_id": device_id,
                    "code": item.code,
                    "description": item.description,
                    "category": item.category,
                    "is_universal": False,
                }
                for item in payload.ussd_codes
            ],
            columns="id",
        )
    for assignment in payload.categories:
        # Audited by fn_rerank_device inside the ranking transaction.
        await upsert_category_rank(device_id, assignment, ip_address=ip_address)


async def create_device(payload: DeviceCreate, *, ip_address: Optional[str] = None) -> dict:
    """Create a device as an inactive draft, fill its relations, then publish."""
    brand = await resolve_brand(
        brand_id=payload.brand_id, brand_name=payload.brand_name, create=True
    )
    publish = bool(payload.is_active)
    try:
        slug = payload.slug or slugify(payload.name)
    except SlugError as exc:
        raise APIError(
            422,
            "slug_required",
            "That name cannot be turned into a URL slug; supply an explicit slug.",
            {"field": "slug"},
        ) from exc
    values = jsonable(
        {
            "brand_id": brand["id"],
            "name": payload.name,
            "slug": slug,
            "model_number": payload.model_number,
            "launch_date": payload.launch_date,
            "price": payload.price,
            "currency": payload.currency,
            "image_url": payload.image_url,
            "gallery_urls": payload.gallery_urls,
            "color_options": payload.color_options,
            "is_featured": payload.is_featured,
            "is_active": False,
            "extra": payload.extra,
        }
    )
    try:
        rows = await db.insert("devices", values, columns="id")
    except DataAccessError as exc:
        if exc.status_code == 409:
            raise APIError(
                409,
                "device_exists",
                "A device with that slug or name already exists.",
            ) from exc
        raise
    device_id = rows[0]["id"]

    try:
        await fill_device_relations(device_id, payload, ip_address=ip_address)
    except (DataAccessError, APIError) as exc:
        await log_action(
            "device.create.failed",
            target_type="device",
            target_id=device_id,
            new_value={"reason": str(exc), "stayed_inactive": True},
            ip_address=ip_address,
        )
        raise APIError(
            502,
            "device_partial",
            "The device was saved as an inactive draft because one of its sections "
            "failed. Finish it with PATCH /admin/devices/{device_id} instead of "
            "creating it again.",
            {"device_id": device_id, "reason": str(exc)},
        ) from exc

    if publish:
        try:
            await db.update(
                "devices", {"id": f"eq.{device_id}"}, {"is_active": True}, columns="id"
            )
        except DataAccessError as exc:
            await log_action(
                "device.publish.failed",
                target_type="device",
                target_id=device_id,
                new_value={"stayed_inactive": True, "reason": exc.message},
                ip_address=ip_address,
            )
            raise APIError(
                502,
                "device_unpublished",
                "The device was saved as an inactive draft but could not be published. "
                "Finish it with PATCH /admin/devices/{device_id}?is_active=true.",
                {"device_id": device_id},
            ) from exc

    await log_action(
        "device.create",
        target_type="device",
        target_id=device_id,
        new_value={"name": payload.name, "price": payload.price, "brand": brand["name"]},
        ip_address=ip_address,
    )
    await invalidate_tags("devices", "categories", "brands", "home", "site")
    return await get_device(device_id, detail=True)


async def update_device(
    device_id: str, payload: DeviceUpdate, *, ip_address: Optional[str] = None
) -> dict:
    existing = await get_device_row(device_id, detail=False)
    updates = jsonable(payload.model_dump(exclude_unset=True))
    # `version` is a precondition, not a column to write; the DB trigger bumps it.
    expected_version = updates.pop("version", None)
    if "brand_id" in updates or "brand_name" in updates:
        brand = await resolve_brand(
            brand_id=payload.brand_id,
            brand_name=payload.brand_name,
            create=False,
        )
        updates.pop("brand_name", None)
        updates["brand_id"] = brand["id"]
    if not updates:
        return await get_device(existing["id"], detail=True)
    filters = {"id": f"eq.{existing['id']}"}
    if expected_version is not None:
        filters["version"] = f"eq.{expected_version}"
    rows = await db.update("devices", filters, updates, columns="id")
    if not rows:
        current = await db.select_one(
            "devices", columns="id,version", filters={"id": f"eq.{existing['id']}"}
        )
        if current and expected_version is not None:
            raise APIError(
                409,
                "version_conflict",
                f"Another writer already moved this device to version {current['version']}; "
                "reload and retry.",
                {"current_version": current["version"]},
            )
        raise APIError(404, "device_not_found", "No device with that id.")
    await log_action(
        "device.update",
        target_type="device",
        target_id=existing["id"],
        old_value={"name": existing.get("name"), "price": existing.get("price")},
        new_value=updates,
        ip_address=ip_address,
    )
    await invalidate_tags("devices", "categories", "brands", "home", "site")
    return await get_device(existing["id"], detail=True)


async def deactivate_device(
    device_id: str, *, permanent: bool = False, ip_address: Optional[str] = None
) -> dict:
    existing = await get_device_row(device_id, detail=True)
    if permanent:
        await db.delete("devices", {"id": f"eq.{device_id}"})
        await invalidate_tags("devices", "categories", "brands", "home", "site")
        await log_action(
            "device.delete",
            target_type="device",
            target_id=device_id,
            old_value={"name": existing.get("name"), "slug": existing.get("slug")},
            new_value=None,
            ip_address=ip_address,
        )
        return shape_device(existing, detail=True)

    await db.update("devices", {"id": f"eq.{device_id}"}, {"is_active": False}, columns="id")
    await invalidate_tags("devices", "categories", "brands", "home", "site")
    await log_action(
        "device.deactivate",
        target_type="device",
        target_id=device_id,
        old_value={"is_active": existing.get("is_active")},
        new_value={"is_active": False},
        ip_address=ip_address,
    )
    return await get_device(device_id, detail=True)
