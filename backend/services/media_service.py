"""Admin uploads to Supabase Storage through one-time signed URLs.

The API never receives file bytes. It checks what the admin wants to upload
(kind, type, size), picks the storage path itself, and asks Storage for a
signed upload URL with the service role. The browser then PUTs the file to
that URL and saves the returned public URL on the device or in site settings.

Storage enforces the bucket's own size limit and MIME allowlist (migration 13)
as a second check, so a signed URL cannot be reused for anything else.
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, FrozenSet

from core.config import settings
from core.db import DataAccessError, db
from core.errors import APIError

MIGRATION_FILE = "database/13_media_storage_bucket.sql"

IMAGE_TYPES: Dict[str, str] = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
}
VIDEO_TYPES: Dict[str, str] = {"video/mp4": "mp4", "video/webm": "webm"}
MB = 1024 * 1024


@dataclass(frozen=True)
class MediaKind:
    folder: str
    types: FrozenSet[str]
    max_bytes: int


#: What an upload is for → where it goes and what it may be.
KINDS: Dict[str, MediaKind] = {
    "device-image": MediaKind("devices", frozenset(IMAGE_TYPES), 8 * MB),
    "brand-logo": MediaKind("brands", frozenset(IMAGE_TYPES), 2 * MB),
    "site-image": MediaKind("site", frozenset(IMAGE_TYPES), 8 * MB),
    "site-video": MediaKind("site", frozenset(VIDEO_TYPES), 50 * MB),
}

_EXTENSIONS = {**IMAGE_TYPES, **VIDEO_TYPES}


def _safe_stem(filename: str) -> str:
    stem = filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1].rsplit(".", 1)[0]
    stem = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")
    return stem[:40] or "file"


def object_path(kind: MediaKind, filename: str, content_type: str) -> str:
    """`<folder>/<yyyy>/<mm>/<uuid>-<name>.<ext>`: unique, never user-chosen."""
    now = datetime.now(timezone.utc)
    return (
        f"{kind.folder}/{now:%Y}/{now:%m}/{uuid.uuid4().hex[:12]}-"
        f"{_safe_stem(filename)}.{_EXTENSIONS[content_type]}"
    )


def public_url(path: str) -> str:
    return f"{settings.storage_url}/object/public/{settings.media_bucket}/{path}"


def validate(kind_name: str, content_type: str, size_bytes: int) -> MediaKind:
    kind = KINDS.get(kind_name)
    if kind is None:
        raise APIError(422, "media_kind_unknown", f"Unknown upload kind '{kind_name}'.",
                       {"allowed": sorted(KINDS)})
    if content_type not in kind.types:
        raise APIError(
            415, "media_type_not_allowed",
            f"A {kind_name} must be one of: {', '.join(sorted(kind.types))}.",
            {"allowed": sorted(kind.types)},
        )
    if size_bytes <= 0 or size_bytes > kind.max_bytes:
        raise APIError(
            413, "media_too_large",
            f"A {kind_name} can be at most {kind.max_bytes // MB} MB.",
            {"max_bytes": kind.max_bytes},
        )
    return kind


async def create_upload(kind_name: str, filename: str, content_type: str, size_bytes: int) -> dict:
    """A signed upload URL plus the public URL the file will have."""
    kind = validate(kind_name, content_type, size_bytes)
    path = object_path(kind, filename, content_type)
    try:
        # Storage answers 400 to a JSON request with no body, so send an empty object.
        signed = await db.storage(
            "POST", f"/object/upload/sign/{settings.media_bucket}/{path}", json={}
        )
    except DataAccessError as exc:
        if "bucket" in (exc.message or "").lower() and "not found" in (exc.message or "").lower():
            raise APIError(
                503, "storage_not_configured",
                f"The '{settings.media_bucket}' storage bucket does not exist. Apply {MIGRATION_FILE}.",
                {"migration": MIGRATION_FILE},
            ) from exc
        raise APIError(502, "storage_error", "Storage could not create an upload URL.") from exc

    relative = (signed or {}).get("url") or ""
    if not relative:
        raise APIError(502, "storage_error", "Storage returned no upload URL.")
    return {
        "upload_url": f"{settings.storage_url}{relative}",
        "method": "PUT",
        # Every upload gets its own path, so a file never changes under its URL.
        # Without this header Storage tells browsers to re-check it every time.
        "headers": {"Content-Type": content_type, "Cache-Control": "max-age=31536000"},
        "path": path,
        "public_url": public_url(path),
        "max_bytes": kind.max_bytes,
    }
