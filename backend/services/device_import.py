"""Bulk device import: CSV (or JSON rows) → validated `DeviceCreate` payloads.

Built for the moment the real catalogue is ready: an operator fills one CSV,
checks it with a dry run (nothing is written), fixes the rows the report
flags, then imports. Each row goes through exactly the same create path as the
admin form (`POST /admin/devices`), so validation, the draft-then-publish
safety net and the audit trail are identical.

Columns are derived from the Pydantic models, never typed out by hand, so a
spec column added to `SpecsOut` appears in the template automatically:

    name, brand, slug, model_number, launch_date, price, currency, image_url,
    gallery_urls, color_options, is_featured        device columns
    spec.<column>                                   one per SpecsOut field
    score.<column>                                  one per ScoresIn score
    categories      "gaming-guru:1|camera-champ"    slug[:rank], '|' separated
    pros, cons      "Fast charging|Great display"   '|' separated
    extra.<key>                                     free-form metadata

List cells use '|' as the separator. Empty cells mean "not provided".
"""

from __future__ import annotations

import csv
import io
import typing
from typing import Any, Dict, List, Optional, Tuple

from pydantic import ValidationError

from core.db import db
from core.errors import APIError
from core.utils import SlugError, in_filter, slugify
from schemas.admin import DeviceCreate, ScoresIn
from schemas.catalog import SpecsOut

MAX_ROWS = 500
LIST_SEPARATOR = "|"

ROOT_COLUMNS = [
    "name", "brand", "slug", "model_number", "launch_date", "price", "currency",
    "image_url", "gallery_urls", "color_options", "is_featured",
]
ROOT_LIST_COLUMNS = {"gallery_urls", "color_options"}
SPEC_COLUMNS = list(SpecsOut.model_fields)
SCORE_COLUMNS = [name for name in ScoresIn.model_fields if name.endswith("_score")]
RELATION_COLUMNS = ["categories", "pros", "cons"]


def _is_list_field(model, name: str) -> bool:
    annotation = model.model_fields[name].annotation
    return typing.get_origin(annotation) in (list, List)


SPEC_LIST_COLUMNS = {name for name in SPEC_COLUMNS if _is_list_field(SpecsOut, name)}


def template_columns() -> List[str]:
    return (
        ROOT_COLUMNS
        + [f"spec.{name}" for name in SPEC_COLUMNS]
        + [f"score.{name}" for name in SCORE_COLUMNS]
        + RELATION_COLUMNS
    )


def template_csv() -> str:
    buffer = io.StringIO()
    csv.writer(buffer).writerow(template_columns())
    return buffer.getvalue()


def _split(cell: str) -> List[str]:
    return [part.strip() for part in cell.split(LIST_SEPARATOR) if part.strip()]


def _categories(cell: str) -> List[dict]:
    assignments = []
    for part in _split(cell):
        slug, _, rank = part.partition(":")
        # No rank = append at the end; the ranking RPC clamps 999 to the tail.
        assignments.append({"category_slug": slug.strip(), "rank": int(rank) if rank.strip() else 999})
    return assignments


def row_to_payload(row: Dict[str, Any]) -> Dict[str, Any]:
    """One CSV row (column → text) → a `DeviceCreate`-shaped dict.

    Values stay strings where the model can coerce them (numbers, booleans,
    dates); Pydantic does the type checking and reports the field on error.
    """
    cells = {
        str(key).strip(): (value.strip() if isinstance(value, str) else value)
        for key, value in row.items()
        if key is not None
    }
    cells = {key: value for key, value in cells.items() if value not in (None, "")}

    payload: Dict[str, Any] = {}
    specs: Dict[str, Any] = {}
    scores: Dict[str, Any] = {}
    extra: Dict[str, Any] = {}

    for key, value in cells.items():
        if key == "brand":
            payload["brand_name"] = value
        elif key in ROOT_LIST_COLUMNS:
            payload[key] = _split(value)
        elif key in ROOT_COLUMNS:
            payload[key] = value
        elif key.startswith("spec."):
            name = key[5:]
            specs[name] = _split(value) if name in SPEC_LIST_COLUMNS else value
        elif key.startswith("score."):
            scores[key[6:]] = value
        elif key.startswith("extra."):
            extra[key[6:]] = value
        elif key == "categories":
            payload["categories"] = _categories(value)
        elif key in ("pros", "cons"):
            kind = "pro" if key == "pros" else "con"
            payload.setdefault("pros_cons", []).extend(
                {"type": kind, "description": text, "display_order": index}
                for index, text in enumerate(_split(value))
            )
        else:
            payload.setdefault("_unknown", []).append(key)

    if specs:
        payload["specs"] = specs
    if scores:
        payload["scores"] = scores
    if extra:
        payload["extra"] = extra
    return payload


def parse_csv(text: str) -> List[Dict[str, Any]]:
    reader = csv.DictReader(io.StringIO(text.lstrip("﻿")))
    if not reader.fieldnames or "name" not in [name.strip() for name in reader.fieldnames]:
        raise APIError(422, "import_bad_header", "The first CSV line must be the header row and include 'name'.")
    rows = [row_to_payload(row) for row in reader]
    return [row for row in rows if row]  # skip blank lines


def _errors(exc: ValidationError) -> List[str]:
    return [
        f"{'.'.join(str(part) for part in error['loc']) or 'row'}: {error['msg']}"
        for error in exc.errors()
    ]


async def validate_rows(raw_rows: List[Dict[str, Any]]) -> Tuple[List[dict], List[Optional[DeviceCreate]]]:
    """Per-row report and the parsed payloads (None where a row is invalid)."""
    if not raw_rows:
        raise APIError(422, "import_empty", "There are no rows to import.")
    if len(raw_rows) > MAX_ROWS:
        raise APIError(422, "import_too_large", f"At most {MAX_ROWS} rows per import.", {"max_rows": MAX_ROWS})

    report: List[dict] = []
    # Every row that parsed, even if it has other problems, so the database
    # checks below can still report them: the operator sees all errors at once.
    models: List[Optional[DeviceCreate]] = []
    slugs: Dict[str, int] = {}

    for index, raw in enumerate(raw_rows, start=1):
        raw = dict(raw)
        problems: List[str] = []
        unknown = raw.pop("_unknown", [])
        if unknown:
            problems.append(f"unknown column(s): {', '.join(unknown)}")
        payload: Optional[DeviceCreate] = None
        try:
            payload = DeviceCreate.model_validate(raw)
        except ValidationError as exc:
            problems.extend(_errors(exc))

        slug = None
        if payload is not None:
            try:
                slug = payload.slug or slugify(payload.name)
            except SlugError:
                problems.append("slug: the name cannot be turned into a URL slug; give a slug")
            if slug and slug in slugs:
                problems.append(f"slug '{slug}' repeats row {slugs[slug]}")
            elif slug:
                slugs[slug] = index

        report.append({"row": index, "name": raw.get("name"), "slug": slug, "errors": problems})
        models.append(payload)

    # Checks that need the database: slugs already taken, categories that do not exist.
    wanted_slugs = [entry["slug"] for entry in report if entry["slug"]]
    taken = set()
    if wanted_slugs:
        existing = await db.select("devices", columns="slug", filters={"slug": in_filter(wanted_slugs)},
                                   limit=len(wanted_slugs))
        taken = {row["slug"] for row in existing.rows}

    wanted_categories = {
        assignment.category_slug
        for payload in models if payload is not None
        for assignment in payload.categories if assignment.category_slug
    }
    known_categories = set()
    if wanted_categories:
        existing = await db.select("categories", columns="slug",
                                   filters={"slug": in_filter(sorted(wanted_categories))},
                                   limit=len(wanted_categories))
        known_categories = {row["slug"] for row in existing.rows}

    parsed: List[Optional[DeviceCreate]] = []
    for entry, payload in zip(report, models):
        if entry["slug"] in taken:
            entry["errors"].append(f"a device with slug '{entry['slug']}' already exists")
        if payload is not None:
            missing = [a.category_slug for a in payload.categories
                       if a.category_slug and a.category_slug not in known_categories]
            if missing:
                entry["errors"].append(f"unknown categor{'y' if len(missing) == 1 else 'ies'}: {', '.join(missing)}")
        entry["status"] = "invalid" if entry["errors"] else "valid"
        parsed.append(None if entry["errors"] else payload)

    return report, parsed
