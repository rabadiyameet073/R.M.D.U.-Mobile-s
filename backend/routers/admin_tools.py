"""Admin tools for entering real data: media upload and bulk device import.

Same gate as the rest of the console (`require_admin` on the router, the write
kill switch and the admin rate limit on every call that can write). Neither
tool writes anything until an operator uses it, and the import is a dry run
unless `dry_run=false` is sent.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from core.deps import require_admin, require_admin_write
from core.errors import APIError
from core.ratelimit import ADMIN_MUTATION
from core.security import client_ip_from_request
from schemas.admin import (
    DeviceImportOut,
    DeviceImportRequest,
    MediaUploadOut,
    MediaUploadRequest,
)
from services import device_import, device_service, media_service
from services.audit import log_action

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

WRITE = [Depends(require_admin_write), Depends(ADMIN_MUTATION)]


@router.post(
    "/media/upload-url",
    response_model=MediaUploadOut,
    dependencies=WRITE,
    summary="A one-time signed URL to upload an image or video to Storage",
)
async def create_media_upload(payload: MediaUploadRequest, request: Request) -> dict:
    result = await media_service.create_upload(
        payload.kind, payload.filename, payload.content_type, payload.size_bytes
    )
    await log_action(
        "media.upload_url",
        target_type="media",
        new_value={"kind": payload.kind, "path": result["path"], "bytes": payload.size_bytes},
        ip_address=client_ip_from_request(request),
    )
    return result


@router.get(
    "/import/devices/template",
    summary="Empty CSV with every importable column (derived from the schemas)",
    response_class=Response,
)
async def device_import_template() -> Response:
    return Response(
        content=device_import.template_csv(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="rmdu-device-import-template.csv"'},
    )


@router.post(
    "/import/devices",
    response_model=DeviceImportOut,
    dependencies=WRITE,
    summary="Validate (dry run, default) or import many devices from CSV or JSON rows",
)
async def import_devices(payload: DeviceImportRequest, request: Request) -> dict:
    raw_rows = device_import.parse_csv(payload.csv) if payload.csv is not None else [
        device_import.row_to_payload(row) if _is_flat(row) else dict(row) for row in payload.rows or []
    ]
    report, parsed = await device_import.validate_rows(raw_rows)
    valid = sum(1 for entry in report if entry["status"] == "valid")
    summary = {
        "dry_run": payload.dry_run,
        "total": len(report),
        "valid": valid,
        "invalid": len(report) - valid,
        "created": 0,
        "failed": 0,
        "rows": report,
    }
    if payload.dry_run:
        return summary

    for entry, device in zip(report, parsed):
        if device is None:
            continue
        device.is_active = payload.publish
        try:
            created = await device_service.create_device(
                device, ip_address=client_ip_from_request(request)
            )
        except APIError as exc:
            entry["status"] = "failed"
            entry["errors"].append(f"{exc.code}: {exc.message}")
            entry["device_id"] = (exc.details or {}).get("device_id") if isinstance(exc.details, dict) else None
            summary["failed"] += 1
            continue
        entry["status"] = "created"
        entry["device_id"] = created.get("id")
        summary["created"] += 1

    await log_action(
        "device.import",
        target_type="device",
        new_value={
            "rows": summary["total"],
            "created": summary["created"],
            "failed": summary["failed"],
            "skipped_invalid": summary["invalid"],
            "published": payload.publish,
        },
        ip_address=client_ip_from_request(request),
    )
    return summary


def _is_flat(row: dict) -> bool:
    """A JSON row using CSV column names (`brand`, `spec.ram_gb`) vs a full payload."""
    return any(str(key).startswith(("spec.", "score.", "extra.")) or key in ("brand", "pros", "cons")
               for key in row)
