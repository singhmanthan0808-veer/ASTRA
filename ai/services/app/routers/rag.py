import asyncio
import hashlib
import json
import logging
import time
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from openai import OpenAIError

from app.core.config import settings
from app.core.security import verify_internal_service
from app.schemas.rag import (
    RagAnswerRequest,
    RagAnswerResponse,
    RagDocumentUpsertRequest,
    RagDocumentUpsertResponse,
    RagFeedbackRequest,
    RagFeedbackResponse,
    RagMetricsResponse,
    RagSearchRequest,
    RagSearchResponse,
    RagSource,
)
from app.services.openai_client import openai_service
from app.services.rag_store import rag_store

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal/rag", tags=["Semantic Search and RAG"])


def _user_id(identity: dict[str, Any]) -> UUID:
    value = identity.get("user_id")
    if not value:
        raise HTTPException(status_code=400, detail="X-User-Id is required for user-scoped RAG operations.")
    return UUID(value)


def _require_live_embeddings() -> None:
    if openai_service.client is None:
        raise HTTPException(status_code=503, detail="RAG requires live OpenAI embeddings; mock embeddings are not supported.")
    if not rag_store.ready:
        raise HTTPException(status_code=503, detail="RAG storage is not connected.")


def chunk_text(text: str, *, chunk_size: int = 3500, overlap: int = 350) -> list[str]:
    normalized = " ".join(text.split())
    if not normalized:
        return []
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("Invalid chunk size or overlap.")

    chunks: list[str] = []
    start = 0
    while start < len(normalized):
        end = min(start + chunk_size, len(normalized))
        if end < len(normalized):
            boundary = normalized.rfind(" ", start + int(chunk_size * 0.65), end)
            if boundary > start:
                end = boundary
        piece = normalized[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(normalized):
            break
        start = max(end - overlap, start + 1)
    return chunks


def _vector_literal(vector: list[float]) -> str:
    if len(vector) != 1536:
        raise ValueError(f"Expected 1536 embedding dimensions; received {len(vector)}.")
    return "[" + ",".join(format(float(value), ".9g") for value in vector) + "]"


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _decode_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    result = []
    for row in rows:
        item = dict(row)
        metadata = item.get("metadata")
        if isinstance(metadata, str):
            try:
                item["metadata"] = json.loads(metadata)
            except json.JSONDecodeError:
                item["metadata"] = {}
        item["similarity"] = round(float(item["similarity"]), 5)
        result.append(item)
    return result


async def _embed(text: str) -> list[float]:
    try:
        vector = await openai_service.embed_text(text)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail="Embedding provider is unavailable.") from exc
    except OpenAIError as exc:
        logger.exception("RAG embedding provider request failed.")
        raise HTTPException(status_code=502, detail="Embedding provider request failed.") from exc
    if len(vector) != 1536:
        raise HTTPException(status_code=502, detail="Embedding provider returned an unexpected vector dimension.")
    return vector


async def _search(
    *, user_id: UUID, query: str, limit: int, source_type: str | None, min_similarity: float
) -> tuple[list[dict[str, Any]], int]:
    started = time.perf_counter()
    vector = await _embed(query)
    try:
        rows = await rag_store.search(
            user_id=user_id,
            embedding_literal=_vector_literal(vector),
            limit=limit,
            source_type=source_type,
            min_similarity=min_similarity,
        )
    except Exception as exc:
        logger.exception("RAG vector search failed.")
        raise HTTPException(status_code=503, detail="Semantic retrieval is unavailable.") from exc
    return _decode_rows(rows), int((time.perf_counter() - started) * 1000)


@router.post("/documents", response_model=RagDocumentUpsertResponse)
async def upsert_document(
    payload: RagDocumentUpsertRequest,
    identity: dict = Depends(verify_internal_service),
):
    user_id = _user_id(identity)
    _require_live_embeddings()

    chunks = chunk_text(payload.content)
    if not chunks:
        raise HTTPException(status_code=422, detail="Document produced no usable text chunks.")

    semaphore = asyncio.Semaphore(4)

    async def embed_one(chunk: str) -> list[float]:
        async with semaphore:
            return await _embed(chunk)

    vectors = await asyncio.gather(*(embed_one(chunk) for chunk in chunks))
    rows = [
        (index, chunk, _hash(chunk), _vector_literal(vectors[index]))
        for index, chunk in enumerate(chunks)
    ]

    try:
        stored = await rag_store.replace_document(
            user_id=user_id,
            source_type=payload.source_type,
            source_id=payload.source_id,
            title=payload.title,
            metadata_json=json.dumps(payload.metadata, ensure_ascii=False),
            chunks=rows,
        )
    except Exception as exc:
        logger.exception("RAG document persistence failed.")
        raise HTTPException(status_code=503, detail="Could not persist document embeddings.") from exc

    return RagDocumentUpsertResponse(
        source_type=payload.source_type,
        source_id=payload.source_id,
        chunks_stored=stored,
        embedding_model=settings.OPENAI_EMBEDDING_MODEL,
        dimensions=1536,
    )


@router.delete("/documents/{source_type}/{source_id}")
async def delete_document(
    source_type: str,
    source_id: str,
    identity: dict = Depends(verify_internal_service),
):
    user_id = _user_id(identity)
    if source_type not in {"COURSE", "LESSON", "PROJECT", "DOCUMENT", "NOTE", "ASSESSMENT"}:
        raise HTTPException(status_code=422, detail="Unsupported source type.")
    if not source_id.strip() or len(source_id) > 120:
        raise HTTPException(status_code=422, detail="Invalid source ID.")
    try:
        deleted = await rag_store.delete_document(user_id=user_id, source_type=source_type, source_id=source_id)
    except Exception as exc:
        logger.exception("RAG document deletion failed.")
        raise HTTPException(status_code=503, detail="Could not delete document embeddings.") from exc
    return {"deleted_chunks": deleted, "source_type": source_type, "source_id": source_id}


@router.post("/search", response_model=RagSearchResponse)
async def semantic_search(
    payload: RagSearchRequest,
    identity: dict = Depends(verify_internal_service),
):
    user_id = _user_id(identity)
    _require_live_embeddings()
    results, duration_ms = await _search(
        user_id=user_id,
        query=payload.query,
        limit=payload.limit,
        source_type=payload.source_type,
        min_similarity=payload.min_similarity,
    )
    query_log_id = await rag_store.log_query(
        user_id=user_id,
        query_hash=_hash(payload.query.strip().casefold()),
        operation="SEARCH",
        retrieved_count=len(results),
        top_similarity=results[0]["similarity"] if results else None,
        duration_ms=duration_ms,
        model_name=settings.OPENAI_EMBEDDING_MODEL,
        abstained=not bool(results),
    )
    return RagSearchResponse(
        results=[RagSource.model_validate(item) for item in results],
        query_log_id=query_log_id,
        retrieved_count=len(results),
        duration_ms=duration_ms,
    )


@router.post("/answer", response_model=RagAnswerResponse)
async def rag_answer(
    payload: RagAnswerRequest,
    identity: dict = Depends(verify_internal_service),
):
    user_id = _user_id(identity)
    _require_live_embeddings()
    started = time.perf_counter()

    results, retrieval_ms = await _search(
        user_id=user_id,
        query=payload.query,
        limit=payload.limit,
        source_type=payload.source_type,
        min_similarity=payload.min_similarity,
    )

    source_models = [RagSource.model_validate(item) for item in results]
    if not results:
        elapsed = int((time.perf_counter() - started) * 1000)
        log_id = await rag_store.log_query(
            user_id=user_id,
            query_hash=_hash(payload.query.strip().casefold()),
            operation="ANSWER",
            retrieved_count=0,
            top_similarity=None,
            duration_ms=elapsed,
            model_name=settings.OPENAI_MODEL,
            abstained=True,
        )
        return RagAnswerResponse(
            answer="I could not find enough relevant information in your available learning materials to answer that confidently.",
            sources=[],
            query_log_id=log_id,
            abstained=True,
            usage={"retrievalDurationMs": retrieval_ms, "mock": False},
        )

    context_sources = [
        {
            "citation": f"[{item['source_type']}:{item['source_id']}#chunk-{item['chunk_index']}]",
            "title": item["title"],
            "content": item["content"],
            "similarity": item["similarity"],
        }
        for item in results
    ]

    try:
        completion = await openai_service.complete(
            prompt_key="RAG_ANSWER",
            user_prompt=(
                "Answer the student's question using only the retrieved source excerpts. "
                "Cite supporting statements with the exact citation identifiers supplied in context. "
                "If the excerpts do not support an answer, explicitly say what is missing.\n\n"
                f"Question: {payload.query}"
            ),
            context={"retrieved_sources": context_sources},
            json_mode=False,
        )
    except (RuntimeError, OpenAIError) as exc:
        logger.exception("RAG answer generation failed.")
        raise HTTPException(status_code=502, detail="Grounded answer generation is unavailable.") from exc

    duration_ms = int((time.perf_counter() - started) * 1000)
    usage = completion.get("usage", {})
    log_id = await rag_store.log_query(
        user_id=user_id,
        query_hash=_hash(payload.query.strip().casefold()),
        operation="ANSWER",
        retrieved_count=len(results),
        top_similarity=results[0]["similarity"] if results else None,
        duration_ms=duration_ms,
        model_name=usage.get("modelName", settings.OPENAI_MODEL),
        input_tokens=int(usage.get("inputTokens", 0) or 0),
        output_tokens=int(usage.get("outputTokens", 0) or 0),
        abstained=False,
    )
    usage = {**usage, "retrievalDurationMs": retrieval_ms, "totalDurationMs": duration_ms}
    return RagAnswerResponse(
        answer=completion["content"],
        sources=source_models,
        query_log_id=log_id,
        abstained=False,
        usage=usage,
    )


@router.post("/feedback", response_model=RagFeedbackResponse)
async def rag_feedback(
    payload: RagFeedbackRequest,
    identity: dict = Depends(verify_internal_service),
):
    user_id = _user_id(identity)
    try:
        await rag_store.save_feedback(
            user_id=user_id,
            query_log_id=payload.query_log_id,
            rating=payload.rating,
            category=payload.category,
            comment=payload.comment,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="RAG query log not found for this user.") from exc
    except Exception as exc:
        logger.exception("RAG feedback persistence failed.")
        raise HTTPException(status_code=503, detail="Could not save RAG feedback.") from exc
    return RagFeedbackResponse(saved=True, query_log_id=payload.query_log_id)


@router.get("/metrics", response_model=RagMetricsResponse)
async def rag_metrics(identity: dict = Depends(verify_internal_service)):
    # This endpoint is internal-service-only and intentionally returns aggregates, not user records.
    if not rag_store.ready:
        raise HTTPException(status_code=503, detail="RAG storage is not connected.")
    try:
        metrics = await rag_store.metrics(window_days=7)
    except Exception as exc:
        logger.exception("RAG metrics query failed.")
        raise HTTPException(status_code=503, detail="RAG metrics are unavailable.") from exc
    return RagMetricsResponse.model_validate(metrics)
