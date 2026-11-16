"""Semantic retrieval + grounded answer generation.

Embeddings live in pgvector, but PostgREST cannot `ORDER BY` a vector column,
so similarity is computed in-process over the embedding rows (catalog scale).
When the provider is not configured the module degrades to deterministic
keyword search and template answers — endpoints stay available either way.

The outbound call lives in `core.ai_client`; this module only decides what to
ask and how to score the answer.
"""

from __future__ import annotations

import math
from typing import Any, List, Optional, Tuple

from core.ai_client import chat_completion, embed_text
from core.config import settings
from core.db import DataAccessError, db
from core.probes import probe
from core.utils import clean_search_term
from services.catalog_service import cards_by_ids

MAX_CONTEXT_DEVICES = 6
MAX_CONTEXT_CHUNKS = 6

#: RAG grounding floor. Below this a chunk is noise next to the catalog facts.
MIN_CHUNK_SIMILARITY = 0.2

#: Migration 11 moves similarity into pgvector (`fn_match_*`), which uses the
#: HNSW indexes already defined on these columns. Without it the API keeps the
#: in-process scan: correct, just O(rows) per request.
_device_vectors = probe("rpc.fn_match_device_embeddings")
_chunk_vectors = probe("rpc.fn_match_knowledge_chunks")


def vector_literal(vector: List[float]) -> str:
    """pgvector's text form ('[0.1,0.2,...]'), which an RPC can cast."""
    return "[" + ",".join(f"{value:.8f}" for value in vector) + "]"


def parse_vector(raw: Any) -> Optional[List[float]]:
    if raw is None:
        return None
    if isinstance(raw, list):
        return [float(value) for value in raw]
    if isinstance(raw, str):
        cleaned = raw.strip().strip("[]")
        if not cleaned:
            return None
        try:
            return [float(part) for part in cleaned.split(",") if part.strip()]
        except ValueError:
            return None
    return None


def cosine_similarity(left: List[float], right: List[float]) -> float:
    if not left or not right or len(left) != len(right):
        return 0.0
    dot = sum(a * b for a, b in zip(left, right))
    norm_left = math.sqrt(sum(a * a for a in left))
    norm_right = math.sqrt(sum(b * b for b in right))
    if norm_left == 0 or norm_right == 0:
        return 0.0
    return dot / (norm_left * norm_right)


async def _keyword_device_ids(query: str, limit: int) -> List[str]:
    term = clean_search_term(query, max_length=60)
    if not term:
        return []
    result = await db.select(
        "devices",
        columns="id",
        filters={
            "is_active": "is.true",
            "or": f"(name.ilike.*{term}*,slug.ilike.*{term}*)",
        },
        order="created_at.desc",
        limit=limit,
    )
    return [row["id"] for row in result.rows]


async def _fallback_device_ids(limit: int) -> List[str]:
    result = await db.select(
        "devices",
        columns="id,device_scores(overall_score)",
        filters={"is_active": "is.true"},
        order="device_scores(overall_score).desc.nullslast",
        limit=limit,
    )
    return [row["id"] for row in result.rows]


async def semantic_device_ids(query: str, limit: int) -> Tuple[List[str], str]:
    """Return (device_ids, mode). Semantic when embeddings + AI are available."""
    query_vector = await embed_text(query)
    if query_vector and _device_vectors.last_known() is not False:
        try:
            rows = await db.rpc(
                "fn_match_device_embeddings",
                {
                    "p_embedding": vector_literal(query_vector),
                    "p_limit": limit,
                    "p_min_similarity": 0.0,
                },
            )
        except DataAccessError:
            # Missing function, revoked grant or a dimension mismatch: mark it
            # and use the scan below. The probe re-asks after one TTL, so
            # applying migration 11 needs no restart.
            _device_vectors.mark_missing()
        else:
            _device_vectors.mark(True)
            ids = [
                row.get("device_id")
                for row in rows or []
                if isinstance(row, dict) and row.get("device_id")
            ]
            if ids:
                return ids, "semantic"

        rows = await db.select(
            "device_embeddings",
            columns="device_id,embedding",
            limit=1000,
        )
        scored: List[Tuple[str, float]] = []
        for row in rows.rows:
            vector = parse_vector(row.get("embedding"))
            if not vector:
                continue
            scored.append((row["device_id"], cosine_similarity(query_vector, vector)))
        if scored:
            scored.sort(key=lambda pair: pair[1], reverse=True)
            return [device_id for device_id, _ in scored[:limit]], "semantic"

    ids = await _keyword_device_ids(query, limit)
    if ids:
        return ids, "keyword"
    return await _fallback_device_ids(limit), "keyword"


async def semantic_cards(query: str, limit: int) -> Tuple[List[dict], str]:
    ids, mode = await semantic_device_ids(query, limit)
    mapping = await cards_by_ids(ids)
    return [mapping[device_id] for device_id in ids if device_id in mapping], mode


async def rag_chunks(query: str, limit: int = MAX_CONTEXT_CHUNKS) -> List[dict]:
    query_vector = await embed_text(query)
    if not query_vector:
        return []

    if _chunk_vectors.last_known() is not False:
        try:
            rows = await db.rpc(
                "fn_match_knowledge_chunks",
                {
                    "p_embedding": vector_literal(query_vector),
                    "p_limit": limit,
                    "p_min_similarity": MIN_CHUNK_SIMILARITY,
                },
            )
        except DataAccessError:
            _chunk_vectors.mark_missing()
        else:
            _chunk_vectors.mark(True)
            chunks = [
                {
                    "source_type": row.get("source_type"),
                    "source_id": row.get("source_id"),
                    "chunk_text": row.get("chunk_text"),
                    "metadata": row.get("metadata") or {},
                    "score": round(float(row.get("similarity") or 0.0), 4),
                }
                for row in rows or []
                if isinstance(row, dict)
            ]
            if chunks:
                return chunks

    rows = await db.select(
        "rag_knowledge_chunks",
        columns="id,source_type,source_id,chunk_text,metadata,embedding",
        limit=500,
    )
    scored: List[dict] = []
    for row in rows.rows:
        vector = parse_vector(row.get("embedding"))
        if not vector:
            continue
        scored.append(
            {
                "source_type": row.get("source_type"),
                "source_id": row.get("source_id"),
                "chunk_text": row.get("chunk_text"),
                "metadata": row.get("metadata") or {},
                "score": round(cosine_similarity(query_vector, vector), 4),
            }
        )
    scored.sort(key=lambda item: item["score"], reverse=True)
    return [item for item in scored[:limit] if item["score"] > MIN_CHUNK_SIMILARITY]


def _device_fact_line(card: dict) -> str:
    specs = card.get("specs") or {}
    scores = card.get("scores") or {}
    parts = [
        f"{card['name']} by {(card.get('brand') or {}).get('name', 'unknown brand')}",
        f"₹{float(card.get('price') or 0):,.0f}",
    ]
    if scores.get("overall_score") is not None:
        parts.append(f"overall {float(scores['overall_score']):.1f}/100")
    if specs.get("processor_name"):
        parts.append(str(specs["processor_name"]))
    if specs.get("battery_mah"):
        parts.append(f"{float(specs['battery_mah']):.0f} mAh")
    if specs.get("camera_primary_mp"):
        parts.append(f"{float(specs['camera_primary_mp']):g} MP main camera")
    return " — ".join(parts)


def template_answer(query: str, cards: List[dict], mode: str) -> str:
    if not cards:
        return (
            f"I could not find matching phones for “{query}” in the RMDU catalog yet. "
            "The catalog is still being stocked, so try a broader query or browse a category."
        )
    lines = [f"Top RMDU matches for “{query}”:"]
    for index, card in enumerate(cards[:MAX_CONTEXT_DEVICES], start=1):
        lines.append(f"{index}. {_device_fact_line(card)}")
    lines.append(
        "These picks are ranked from live catalog scores and pricing. "
        "Ask about budget, gaming, camera or battery to narrow it further."
    )
    return "\n".join(lines)


def _context_block(cards: List[dict], chunks: List[dict]) -> str:
    lines = ["CATALOG FACTS:"]
    for card in cards[:MAX_CONTEXT_DEVICES]:
        lines.append(f"- {_device_fact_line(card)}")
    if chunks:
        lines.append("KNOWLEDGE CHUNKS:")
        for chunk in chunks[:MAX_CONTEXT_CHUNKS]:
            lines.append(f"- ({chunk['source_type']}) {chunk['chunk_text']}")
    return "\n".join(lines)


SYSTEM_PROMPT = (
    "You are RMDU Mobiles' phone advisor for the Indian market. Answer only from the "
    "provided catalog facts and knowledge chunks. Be concise, practical, and price-aware. "
    "Never invent specifications or prices. If the data does not cover the question, say so "
    "and suggest what the user can browse instead."
)


async def answer_query(query: str, cards: List[dict], chunks: List[dict]) -> Tuple[str, bool]:
    """Return (answer, used_llm)."""
    if settings.ai_enabled:
        content = _context_block(cards, chunks)
        reply = await chat_completion(
            [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": f"{content}\n\nUSER QUESTION: {query}",
                },
            ]
        )
        if reply:
            return reply.strip(), True
    return template_answer(query, cards, "keyword"), False


async def answer_chat_turn(
    history: List[dict], query: str, cards: List[dict], chunks: List[dict]
) -> Tuple[str, bool]:
    if settings.ai_enabled:
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        for message in history[-8:]:
            if message.get("role") in ("user", "assistant"):
                messages.append({"role": message["role"], "content": message["content"]})
        messages.append(
            {
                "role": "user",
                "content": f"{_context_block(cards, chunks)}\n\nUSER QUESTION: {query}",
            }
        )
        reply = await chat_completion(messages)
        if reply:
            return reply.strip(), True
    return template_answer(query, cards, "keyword"), False
