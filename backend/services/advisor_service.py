"""RMDU Assistant: Budget + Category Phone Advisor service.

Orchestrates multi-turn conversation, intent extraction, catalog candidate retrieval,
truthfulness validation, template degradation, and best-effort persistence.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
import secrets
from typing import Any, Dict, List, Optional, Sequence, Tuple

from core.ai_client import chat_json
from core.config import settings
from core.db import DataAccessError, db
from core.deps import CurrentUser
from core.utils import as_float, in_filter, price_in_inr
from schemas.ai import (
    AdvisorChatRequest,
    AdvisorChatResponse,
    AdvisorChipItem,
    AdvisorFilters,
    AdvisorPickItem,
)
from schemas.catalog import DeviceCard
from schemas.recommendation import Priority, RecommendationRequest
from services.advisor_intent import (
    detect_phone_related,
    merge_filters,
    parse_intent_rule_based,
)
from services.advisor_validate import validate_advisor_output
from services import site_service
from services.recommendation_engine import recommend

logger = logging.getLogger("rmdu.advisor")

PROMPT_VERSION = "v1.0"

_PROMPTS_DIR = Path(__file__).resolve().parent.parent / "prompts"
try:
    INTENT_PROMPT_TEMPLATE = (_PROMPTS_DIR / "advisor_intent.md").read_text(encoding="utf-8")
    ANSWER_PROMPT_TEMPLATE = (_PROMPTS_DIR / "advisor_answer.md").read_text(encoding="utf-8")
    logger.info("Loaded RMDU Assistant prompts (%s) from %s", PROMPT_VERSION, _PROMPTS_DIR)
except Exception as _exc:  # pragma: no cover
    logger.error("Failed to read advisor prompts from %s: %s", _PROMPTS_DIR, _exc)
    INTENT_PROMPT_TEMPLATE = ""
    ANSWER_PROMPT_TEMPLATE = ""

# The advisor's intent vocabulary → the engine's priority keys. This is domain
# logic (the intent parser and the LLM prompt emit these five words), not copy:
# the labels and the price bands shown to the shopper come from site settings.
CATEGORY_TO_PRIORITY: Dict[str, Priority] = {
    "budget": "value",
    "gaming": "gaming",
    "camera": "camera",
    "battery": "battery",
    "all-rounder": "all-rounder",
}
ADVISOR_CATEGORY_TO_SLUG: Dict[str, str] = {
    "budget": "budget-killer",
    "gaming": "gaming-guru",
    "camera": "camera-champ",
    "battery": "battery-boss",
    "all-rounder": "goat",
}
PRIORITY_TO_CATEGORY: Dict[str, str] = {value: key for key, value in CATEGORY_TO_PRIORITY.items()}


class ChipSet:
    """The shopper-facing choices for one turn, read from `site_settings`."""

    def __init__(self, site: Dict[str, Any]):
        self.budget: List[AdvisorChipItem] = [
            AdvisorChipItem(
                label=str(tier["label"]),
                value={"budget_min": tier.get("min") or 0, "budget_max": tier.get("max")},
            )
            for tier in site.get("budget_tiers") or []
            if isinstance(tier, dict) and tier.get("label")
        ]
        self.category: List[AdvisorChipItem] = []
        self.labels: Dict[str, str] = {}
        for entry in site.get("priorities") or []:
            if not isinstance(entry, dict):
                continue
            category = PRIORITY_TO_CATEGORY.get(str(entry.get("id")))
            label = entry.get("label")
            if category and label:
                self.category.append(AdvisorChipItem(label=str(label), value={"category": category}))
                self.labels[category] = str(label)


async def load_chips() -> ChipSet:
    return ChipSet(await site_service.public_settings())

# Simple cache for catalog brand names
_BRANDS_CACHE: List[str] = []
_BRANDS_CACHE_AT: float = 0.0


async def get_active_brand_names() -> List[str]:
    """Retrieve active brand names from catalog, cached with short TTL."""
    global _BRANDS_CACHE, _BRANDS_CACHE_AT
    now = datetime.now(timezone.utc).timestamp()
    if _BRANDS_CACHE and (now - _BRANDS_CACHE_AT) < 300.0:
        return _BRANDS_CACHE
    try:
        res = await db.select(
            "brands", columns="name", filters={"is_active": "is.true"}, limit=100
        )
        _BRANDS_CACHE = [row["name"] for row in res.rows if row.get("name")]
        _BRANDS_CACHE_AT = now
    except DataAccessError as exc:
        logger.warning("Could not refresh brand cache: %s", exc)
    return _BRANDS_CACHE


async def _get_or_create_session(
    token: Optional[str], user: Optional[CurrentUser]
) -> Tuple[str, Optional[str], List[Dict[str, str]]]:
    """Load or create session and fetch last turns."""
    session_id: Optional[str] = None
    session_token = token.strip() if token else ""
    history: List[Dict[str, str]] = []

    if session_token:
        try:
            row = await db.select_one(
                "ai_chat_sessions",
                columns="id,session_token,user_id,is_active",
                filters={"session_token": f"eq.{session_token}"},
            )
            if row and row.get("is_active", True):
                session_id = row["id"]
        except DataAccessError as exc:
            logger.warning("Failed to lookup session: %s", exc)

    if not session_id:
        session_token = secrets.token_urlsafe(24)
        try:
            inserted = await db.insert(
                "ai_chat_sessions",
                {
                    "session_token": session_token,
                    "user_id": user.id if user else None,
                    "is_active": True,
                },
                columns="id,session_token",
            )
            if inserted:
                session_id = inserted[0]["id"]
        except DataAccessError as exc:
            logger.warning("Failed to insert session: %s", exc)

    if session_id:
        try:
            turns = await db.select(
                "ai_chat_messages",
                columns="role,content",
                filters={"session_id": f"eq.{session_id}"},
                order="created_at.desc",
                limit=settings.advisor_history_turns,
            )
            # Reverse to chronological order
            history = [{"role": r["role"], "content": r["content"]} for r in reversed(turns.rows)]
        except DataAccessError as exc:
            logger.warning("Failed to load message history: %s", exc)

    return session_token, session_id, history


def _is_price_stale(device_row: dict) -> bool:
    """True if price_checked_at is missing or older than freshness window."""
    checked_at = device_row.get("price_checked_at")
    if not checked_at:
        return True
    try:
        if isinstance(checked_at, str):
            dt = datetime.fromisoformat(checked_at.replace("Z", "+00:00"))
        else:
            dt = checked_at
        age_days = (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0
        return age_days > settings.advisor_price_fresh_days
    except Exception:
        return True


async def _enrich_candidates(candidates: List[dict]) -> None:
    """Fetch pros, cons, and shopkeeper codes for candidates."""
    if not candidates:
        return
    device_ids = [c["device"]["id"] for c in candidates if c.get("device", {}).get("id")]
    if not device_ids:
        return

    pros_by_device: Dict[str, List[str]] = {d_id: [] for d_id in device_ids}
    cons_by_device: Dict[str, List[str]] = {d_id: [] for d_id in device_ids}
    shopkeeper_by_device: Dict[str, Optional[str]] = {d_id: None for d_id in device_ids}

    try:
        pc_rows = await db.select(
            "device_pros_cons",
            columns="device_id,type,description",
            filters={"device_id": in_filter(device_ids)},
            limit=100,
        )
        for row in pc_rows.rows:
            d_id = str(row.get("device_id"))
            desc = row.get("description")
            if not desc:
                continue
            if row.get("type") == "pro" and d_id in pros_by_device:
                pros_by_device[d_id].append(desc)
            elif row.get("type") == "con" and d_id in cons_by_device:
                cons_by_device[d_id].append(desc)
    except DataAccessError as exc:
        logger.warning("Could not fetch pros/cons for candidates: %s", exc)

    try:
        sk_rows = await db.select(
            "shopkeeper_cards",
            columns="device_id,short_code",
            filters={"device_id": in_filter(device_ids)},
            limit=50,
        )
        for row in sk_rows.rows:
            d_id = str(row.get("device_id"))
            code = row.get("short_code")
            if code and d_id in shopkeeper_by_device:
                shopkeeper_by_device[d_id] = code
    except DataAccessError as exc:
        logger.warning("Could not fetch shopkeeper codes for candidates: %s", exc)

    for c in candidates:
        d_id = str(c["device"]["id"])
        c["pros"] = pros_by_device.get(d_id, [])
        c["cons"] = cons_by_device.get(d_id, [])
        c["shopkeeper_code"] = shopkeeper_by_device.get(d_id)


def _to_candidate_llm_json(candidate: dict) -> dict:
    """Build compact, token-friendly candidate representation for LLM."""
    dev = candidate["device"]
    specs = dev.get("specs") or {}
    scores = dev.get("scores") or {}

    return {
        "slug": dev.get("slug"),
        "name": dev.get("name"),
        "price": int(dev.get("price", 0)),
        "price_stale": candidate.get("price_stale", True),
        "over_budget": candidate.get("over_budget", False),
        "category_rank": candidate.get("category_rank", 1),
        "match_score": candidate.get("match_score", 0.0),
        "overall_score": as_float(scores.get("overall_score")),
        "vfm_score": as_float(scores.get("value_score")),
        "specs": {
            "processor": specs.get("processor_name"),
            "antutu": specs.get("antutu_score"),
            "ram_gb": [specs.get("ram_gb")] if specs.get("ram_gb") else [],
            "storage_type": specs.get("storage_type"),
            "display": specs.get("display_type") or specs.get("display_size_inch"),
            "refresh_hz": specs.get("refresh_rate_hz"),
            "battery_mah": specs.get("battery_mah"),
            "charging_w": specs.get("charging_watt"),
            "camera_main_mp": specs.get("camera_primary_mp"),
            "has_ois": specs.get("has_ois"),
            "telephoto": specs.get("telephoto_mp"),
            "has_5g": specs.get("five_g"),
            "ip_rating": specs.get("ip_rating"),
            "os_updates_years": specs.get("os_updates_years"),
        },
        "pros": candidate.get("pros", []),
        "cons": candidate.get("cons", []),
        "shopkeeper_code": candidate.get("shopkeeper_code"),
    }


async def _apply_manual_category_ranking(
    candidates: List[dict],
    category_key: Optional[str],
) -> None:
    """Sort advisor candidates by curated `vw_category_device_ranks.manual_rank` when requested."""
    slug = ADVISOR_CATEGORY_TO_SLUG.get(category_key or "")
    if not slug or not candidates:
        return
    device_ids = [
        str(c["device"]["id"])
        for c in candidates
        if isinstance(c.get("device"), dict) and c["device"].get("id")
    ]
    if not device_ids:
        return
    try:
        cat_row = await db.select_one(
            "categories",
            columns="id",
            filters={"slug": f"eq.{slug}", "is_active": "is.true"},
        )
        if not cat_row:
            return
        rows = await db.select(
            "vw_category_device_ranks",
            columns="device_id,manual_rank",
            filters={
                "category_id": f"eq.{cat_row['id']}",
                "device_id": in_filter(device_ids),
            },
            limit=max(20, len(device_ids)),
        )
        manual_map = {
            str(r["device_id"]): int(r["manual_rank"])
            for r in rows.rows
            if r.get("device_id") and r.get("manual_rank") is not None
        }
        if not manual_map:
            return
        for c in candidates:
            did = str((c.get("device") or {}).get("id") or "")
            if did in manual_map:
                c["manual_rank"] = manual_map[did]
        candidates.sort(
            key=lambda item: (
                item.get("manual_rank") is None,
                item.get("manual_rank") if item.get("manual_rank") is not None else 9999,
                -(item.get("match_score") or 0.0),
            )
        )
        for idx, item in enumerate(candidates, start=1):
            item["category_rank"] = idx
    except DataAccessError as exc:
        logger.warning("Could not load manual_rank for advisor (%s); keeping score order.", exc)


def _build_template_answer(
    filters: AdvisorFilters,
    candidates: List[dict],
    labels: Optional[Dict[str, str]] = None,
) -> Tuple[str, List[AdvisorPickItem]]:
    """Deterministic fallback built directly from database records."""
    cat_label = (labels or {}).get(filters.category or "all-rounder", "top")
    mode_suffix = " (manual ranking)" if filters.ranking_mode == "manual" else " (ranked by benchmark scores)"
    if filters.budget_max:
        budget_str = f"₹{int(filters.budget_max):,}"
        reply = f"Here are the best {cat_label} phones around {budget_str}{mode_suffix}."
    else:
        reply = f"Here are the best {cat_label} phones in our catalog{mode_suffix}."

    picks: List[AdvisorPickItem] = []
    category = filters.category or "all-rounder"

    for idx, c in enumerate(candidates[:3]):
        role = "best" if idx == 0 else "alternative"
        dev = c["device"]
        specs = dev.get("specs") or {}
        scores = dev.get("scores") or {}

        # Reason tailored to category
        if category == "gaming":
            proc = specs.get("processor_name") or "Powerful chipset"
            hz = specs.get("refresh_rate_hz")
            perf = as_float(scores.get("performance_score"))
            perf_text = f" · Perf {perf:.0f}/100" if perf else ""
            reason = f"{proc}, {hz}Hz display{perf_text}." if hz else f"{proc} for gaming{perf_text}."
        elif category == "camera":
            mp = specs.get("camera_primary_mp") or 50
            ois = " with OIS stabilization" if specs.get("has_ois") else ""
            reason = f"{mp}MP main camera{ois}."
        elif category == "battery":
            mah = specs.get("battery_mah") or 5000
            w = specs.get("charging_watt")
            reason = f"{mah}mAh battery, {w}W fast charging." if w else f"{mah}mAh long lasting battery."
        elif category == "budget":
            vfm = as_float(scores.get("value_score")) or 80.0
            scale = 100 if vfm > 10 else 10
            reason = f"Value score {vfm:.0f}/{scale}." if scale == 100 else f"Value score {vfm:.1f}/10."
        else:
            ov = as_float(scores.get("overall_score")) or 80.0
            reason = f"Overall score {ov:.0f}/100."

        if filters.ranking_mode == "manual" and c.get("manual_rank"):
            reason = f"Manual rank #{c['manual_rank']} — {reason}"

        cons = c.get("cons") or []
        trade_off = cons[0] if cons else ""

        picks.append(
            AdvisorPickItem(
                role=role,
                device=DeviceCard(**dev),
                reason=reason[:160],
                trade_off=trade_off[:100],
                over_budget=c.get("over_budget", False),
                price_stale=c.get("price_stale", True),
            )
        )

    return reply, picks


def _reconstruct_history_filters(
    history: List[Dict[str, str]], brand_names: Sequence[str]
) -> AdvisorFilters:
    """Reconstruct cumulative filter state from earlier turns in the session."""
    current = AdvisorFilters()
    for turn in history:
        if turn.get("role") == "user":
            user_msg = turn.get("content", "")
            intent = parse_intent_rule_based(user_msg, brand_names)
            current = merge_filters(current, intent, None, user_msg)
    return current


async def _save_turn_best_effort(
    session_id: Optional[str],
    user_message: str,
    assistant_reply: str,
    device_ids: List[str],
) -> None:
    """Persist conversation turn in ai_chat_messages. Fails quietly on DataAccessError."""
    if not session_id:
        return
    try:
        await db.insert(
            "ai_chat_messages",
            {"session_id": session_id, "role": "user", "content": user_message},
            columns="id",
        )
        await db.insert(
            "ai_chat_messages",
            {
                "session_id": session_id,
                "role": "assistant",
                "content": assistant_reply,
                "referenced_device_ids": device_ids,
            },
            columns="id",
        )
        await db.update(
            "ai_chat_sessions",
            {"id": f"eq.{session_id}"},
            {"last_message_at": datetime.now(timezone.utc).isoformat()},
            columns="id",
        )
    except (DataAccessError, Exception) as exc:
        logger.warning("Chat persistence error (ignoring to prevent request failure): %s", exc)


async def chat_advisor(
    request: AdvisorChatRequest,
    user: Optional[CurrentUser] = None,
) -> AdvisorChatResponse:
    """Primary entry point for RMDU Assistant chat turns."""
    # 1. Load session and history
    session_token, session_id, history = await _get_or_create_session(
        request.session_token, user
    )
    brand_names = await get_active_brand_names()
    chips = await load_chips()

    # 2. Extract intent (LLM call 1 or rule fallback)
    extracted_intent: Optional[Dict[str, Any]] = None
    if settings.ai_enabled and INTENT_PROMPT_TEMPLATE:
        messages = [*history, {"role": "user", "content": request.message}]
        extracted_intent = await chat_json(
            INTENT_PROMPT_TEMPLATE,
            messages,
            max_tokens=200,
            temperature=settings.advisor_intent_temperature,
            timeout=settings.advisor_llm_timeout_seconds,
        )

    if not extracted_intent or not isinstance(extracted_intent, dict):
        extracted_intent = parse_intent_rule_based(request.message, brand_names)

    # Check phone-relatedness
    is_phone_related = extracted_intent.get("is_phone_related", True)
    if not is_phone_related and not detect_phone_related(request.message):
        reply = "I'm the RMDU shopping advisor. I can only help you find smartphones from our catalog."
        await _save_turn_best_effort(session_id, request.message, reply, [])
        return AdvisorChatResponse(
            session_token=session_token,
            reply=reply,
            filters=AdvisorFilters(),
            picks=[],
            needs=None,
            chips=chips.category,
            no_match=False,
            degraded=False,
        )

    # 3. Merge filters
    remembered_filters = _reconstruct_history_filters(history, brand_names)
    merged_filters = merge_filters(
        remembered_filters, extracted_intent, request.ui_filters, request.message
    )

    # 4. Check missing requirements
    # Missing category?
    if not merged_filters.category:
        has_specific_intent = bool(
            merged_filters.must_have_features
            or merged_filters.preferred_brands
            or (merged_filters.preferred_os and merged_filters.preferred_os != "any")
        )
        if not has_specific_intent:
            reply = "What matters most to you?"
            await _save_turn_best_effort(session_id, request.message, reply, [])
            return AdvisorChatResponse(
                session_token=session_token,
                reply=reply,
                filters=merged_filters,
                picks=[],
                needs="category",
                chips=chips.category,
                no_match=False,
                degraded=False,
            )
        merged_filters.category = "all-rounder"

    # Missing budget?
    if merged_filters.budget_max is None and merged_filters.budget_min is None:
        reply = "What's your budget?"
        await _save_turn_best_effort(session_id, request.message, reply, [])
        return AdvisorChatResponse(
            session_token=session_token,
            reply=reply,
            filters=merged_filters,
            picks=[],
            needs="budget",
            chips=chips.budget,
            no_match=False,
            degraded=False,
        )

    # 5. Candidate retrieval via recommendation engine
    priority_key = CATEGORY_TO_PRIORITY.get(merged_filters.category, "all-rounder")
    is_manual_mode = merged_filters.ranking_mode == "manual"
    rec_req = RecommendationRequest(
        budget_min=merged_filters.budget_min or 0.0,
        budget_max=merged_filters.budget_max or 200000.0,
        primary_priority=priority_key,
        preferred_os=merged_filters.preferred_os,
        preferred_brands=merged_filters.preferred_brands,
        require_five_g="has_5g" in merged_filters.must_have_features,
        require_nfc="has_nfc" in merged_filters.must_have_features,
        limit=20 if is_manual_mode else 10,
    )

    rec_result = await recommend(rec_req, user_id=user.id if user else None, persist=False)
    raw_recs = rec_result.get("items") or rec_result.get("recommendations") or []

    # Apply strict hard filters in code
    pool_limit = 20 if is_manual_mode else settings.advisor_max_candidates
    approved_candidates: List[dict] = []
    for item in raw_recs:
        dev = item.get("device") or {}
        if not dev.get("is_active", True):
            continue
        price = price_in_inr(dev.get("price"), dev.get("currency")) or 0.0
        if merged_filters.budget_min is not None and price < merged_filters.budget_min:
            continue
        if merged_filters.budget_max is not None and price > merged_filters.budget_max:
            continue

        approved_candidates.append(
            {
                "device": dev,
                "match_score": item.get("match_score", 0.0),
                "category_rank": len(approved_candidates) + 1,
                "over_budget": False,
                "price_stale": _is_price_stale(dev),
            }
        )
        if len(approved_candidates) >= pool_limit:
            break

    if is_manual_mode and approved_candidates:
        await _apply_manual_category_ranking(approved_candidates, merged_filters.category)
        approved_candidates = approved_candidates[: settings.advisor_max_candidates]

    # Stretch band (only if approved_candidates is empty and budget_max was set)
    if not approved_candidates and merged_filters.budget_max:
        stretch_max = merged_filters.budget_max * (1.0 + settings.advisor_stretch_pct / 100.0)
        stretch_req = RecommendationRequest(
            budget_min=merged_filters.budget_max,
            budget_max=stretch_max,
            primary_priority=priority_key,
            preferred_os=merged_filters.preferred_os,
            preferred_brands=merged_filters.preferred_brands,
            require_five_g="has_5g" in merged_filters.must_have_features,
            require_nfc="has_nfc" in merged_filters.must_have_features,
            limit=5,
        )
        stretch_res = await recommend(stretch_req, user_id=user.id if user else None, persist=False)
        stretch_recs = stretch_res.get("items") or stretch_res.get("recommendations") or []
        for item in stretch_recs:
            dev = item.get("device") or {}
            if not dev.get("is_active", True):
                continue
            price = price_in_inr(dev.get("price"), dev.get("currency")) or 0.0
            if price <= stretch_max:
                approved_candidates.append(
                    {
                        "device": dev,
                        "match_score": item.get("match_score", 0.0),
                        "category_rank": len(approved_candidates) + 1,
                        "over_budget": True,
                        "price_stale": _is_price_stale(dev),
                    }
                )
                if len(approved_candidates) >= settings.advisor_max_candidates:
                    break

    # If still no candidates found
    if not approved_candidates:
        reply = "I couldn't find a phone for that in our catalog. Try raising the budget or changing the category."
        await _save_turn_best_effort(session_id, request.message, reply, [])
        return AdvisorChatResponse(
            session_token=session_token,
            reply=reply,
            filters=merged_filters,
            picks=[],
            needs=None,
            chips=[
                AdvisorChipItem(label="Higher Budget", value={"budget_max": (merged_filters.budget_max or 20000) + 10000}),
                *chips.category,
            ],
            no_match=True,
            degraded=False,
        )

    # Enrich candidates with pros, cons, and shopkeeper codes
    await _enrich_candidates(approved_candidates)

    # 6. LLM Call 2: Phone Explainer
    candidates_json_data = [_to_candidate_llm_json(c) for c in approved_candidates]
    user_filters_json = merged_filters.model_dump_json()
    candidates_json_str = json.dumps(candidates_json_data, indent=2)

    prompt_with_data = (
        ANSWER_PROMPT_TEMPLATE.replace("{{USER_FILTERS_JSON}}", user_filters_json).replace(
            "{{CANDIDATES_JSON}}", candidates_json_str
        )
    )

    llm_output: Optional[dict] = None
    if settings.ai_enabled and ANSWER_PROMPT_TEMPLATE:
        messages = [*history, {"role": "user", "content": request.message}]
        llm_output = await chat_json(
            prompt_with_data,
            messages,
            max_tokens=600,
            temperature=settings.advisor_answer_temperature,
            timeout=settings.advisor_llm_timeout_seconds,
        )

    degraded = False
    valid = False
    if llm_output:
        valid, rejection_reason = validate_advisor_output(
            llm_output,
            candidates_json_data,
            user_budget_max=merged_filters.budget_max,
            user_budget_min=merged_filters.budget_min,
        )
        if not valid:
            logger.warning("Advisor LLM output rejected (%s); using template fallback", rejection_reason)

    picks: List[AdvisorPickItem] = []
    if valid and llm_output:
        reply = llm_output.get("reply", "")
        # Build picks matching approved candidates
        cand_map = {c["device"]["slug"]: c for c in approved_candidates}
        llm_picks = list(llm_output.get("picks", []))
        if is_manual_mode:
            llm_picks.sort(
                key=lambda item: (
                    (cand_map.get(item.get("slug")) or {}).get("manual_rank") is None,
                    (cand_map.get(item.get("slug")) or {}).get("manual_rank") or 9999,
                )
            )
        for idx, p in enumerate(llm_picks):
            slug = p.get("slug")
            cand = cand_map.get(slug)
            if not cand:
                continue
            reason_text = p.get("reason", "")
            if is_manual_mode and cand.get("manual_rank") and not reason_text.startswith("Manual rank #"):
                reason_text = f"Manual rank #{cand['manual_rank']} — {reason_text}"[:160]
            picks.append(
                AdvisorPickItem(
                    role=("best" if idx == 0 else "alternative") if is_manual_mode else p.get("role", "alternative"),
                    device=DeviceCard(**cand["device"]),
                    reason=reason_text,
                    trade_off=p.get("trade_off", "") or "",
                    over_budget=cand.get("over_budget", False),
                    price_stale=cand.get("price_stale", True),
                )
            )
        if not picks:
            reply, picks = _build_template_answer(merged_filters, approved_candidates, chips.labels)
            degraded = True
    else:
        reply, picks = _build_template_answer(merged_filters, approved_candidates, chips.labels)
        degraded = True

    follow_up_chips: List[AdvisorChipItem] = [
        AdvisorChipItem(label="Something cheaper", value={"action": "cheaper"}),
        AdvisorChipItem(label="Better camera", value={"category": "camera"}),
        AdvisorChipItem(label="All-Rounder", value={"category": "all-rounder"}),
    ]

    device_ids = [p.device.id for p in picks if p.device.id]
    await _save_turn_best_effort(session_id, request.message, reply, device_ids)

    return AdvisorChatResponse(
        session_token=session_token,
        reply=reply,
        filters=merged_filters,
        picks=picks,
        needs=None,
        chips=follow_up_chips,
        no_match=False,
        degraded=degraded,
    )
