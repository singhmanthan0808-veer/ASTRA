import logging
from typing import Any
from uuid import UUID

import asyncpg

from app.core.config import settings

logger = logging.getLogger(__name__)


class RagStore:
    """Small asyncpg repository for tenant-scoped pgvector retrieval."""

    def __init__(self) -> None:
        self.pool: asyncpg.Pool | None = None

    @property
    def ready(self) -> bool:
        return self.pool is not None

    async def start(self) -> None:
        dsn = settings.ASTRA_AI_DATABASE_URL.strip()
        if not dsn:
            logger.warning("RAG storage disabled: ASTRA_AI_DATABASE_URL is not configured.")
            return
        self.pool = await asyncpg.create_pool(
            dsn=dsn,
            min_size=1,
            max_size=5,
            command_timeout=30,
            timeout=10,
        )
        async with self.pool.acquire() as connection:
            await connection.fetchval("SELECT 1")
        logger.info("RAG PostgreSQL pool initialized.")

    async def close(self) -> None:
        if self.pool is not None:
            await self.pool.close()
            self.pool = None

    def _require_pool(self) -> asyncpg.Pool:
        if self.pool is None:
            raise RuntimeError("RAG storage is unavailable; configure ASTRA_AI_DATABASE_URL and restart the service.")
        return self.pool

    async def replace_document(
        self,
        *,
        user_id: UUID,
        source_type: str,
        source_id: str,
        title: str,
        metadata_json: str,
        chunks: list[tuple[int, str, str, str]],
    ) -> int:
        pool = self._require_pool()
        async with pool.acquire() as connection:
            async with connection.transaction():
                await connection.execute(
                    """DELETE FROM astra_ai_knowledge_chunks
                       WHERE user_id=$1 AND source_type=$2 AND source_id=$3""",
                    user_id, source_type, source_id,
                )
                await connection.executemany(
                    """INSERT INTO astra_ai_knowledge_chunks
                       (user_id, source_type, source_id, title, chunk_index,
                        content, content_hash, metadata, embedding)
                       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::vector(1536))""",
                    [
                        (user_id, source_type, source_id, title, index, content,
                         content_hash, metadata_json, embedding)
                        for index, content, content_hash, embedding in chunks
                    ],
                )
        return len(chunks)

    async def delete_document(self, *, user_id: UUID, source_type: str, source_id: str) -> int:
        pool = self._require_pool()
        status = await pool.execute(
            """DELETE FROM astra_ai_knowledge_chunks
               WHERE user_id=$1 AND source_type=$2 AND source_id=$3""",
            user_id, source_type, source_id,
        )
        try:
            return int(status.rsplit(" ", 1)[-1])
        except (ValueError, IndexError):
            return 0

    async def search(
        self,
        *,
        user_id: UUID,
        embedding_literal: str,
        limit: int,
        source_type: str | None,
        min_similarity: float,
    ) -> list[dict[str, Any]]:
        pool = self._require_pool()
        rows = await pool.fetch(
            """SELECT id::text AS chunk_id, source_type, source_id, title,
                      chunk_index, content, metadata::text AS metadata,
                      (1 - (embedding <=> $2::vector(1536)))::double precision AS similarity
               FROM astra_ai_knowledge_chunks
               WHERE user_id=$1
                 AND ($3::varchar IS NULL OR source_type=$3)
                 AND (1 - (embedding <=> $2::vector(1536))) >= $4
               ORDER BY embedding <=> $2::vector(1536)
               LIMIT $5""",
            user_id, embedding_literal, source_type, min_similarity, limit,
        )
        return [dict(row) for row in rows]

    async def log_query(
        self,
        *,
        user_id: UUID,
        query_hash: str,
        operation: str,
        retrieved_count: int,
        top_similarity: float | None,
        duration_ms: int,
        model_name: str | None,
        input_tokens: int = 0,
        output_tokens: int = 0,
        abstained: bool = False,
    ) -> UUID:
        pool = self._require_pool()
        row = await pool.fetchrow(
            """INSERT INTO astra_ai_rag_query_logs
               (user_id, query_hash, operation, retrieved_count, top_similarity,
                duration_ms, model_name, input_tokens, output_tokens, abstained)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
               RETURNING id""",
            user_id, query_hash, operation, retrieved_count, top_similarity,
            duration_ms, model_name, input_tokens, output_tokens, abstained,
        )
        return row["id"]

    async def save_feedback(
        self,
        *,
        user_id: UUID,
        query_log_id: UUID,
        rating: int,
        category: str,
        comment: str | None,
    ) -> None:
        pool = self._require_pool()
        async with pool.acquire() as connection:
            async with connection.transaction():
                exists = await connection.fetchval(
                    "SELECT 1 FROM astra_ai_rag_query_logs WHERE id=$1 AND user_id=$2",
                    query_log_id, user_id,
                )
                if not exists:
                    raise LookupError("RAG query log was not found for this user.")
                await connection.execute(
                    """INSERT INTO astra_ai_rag_feedback
                       (query_log_id, user_id, rating, category, comment)
                       VALUES ($1,$2,$3,$4,$5)
                       ON CONFLICT (query_log_id, user_id) DO UPDATE SET
                         rating=EXCLUDED.rating, category=EXCLUDED.category,
                         comment=EXCLUDED.comment, updated_at=now()""",
                    query_log_id, user_id, rating, category, comment,
                )

    async def metrics(self, *, window_days: int = 7) -> dict[str, Any]:
        pool = self._require_pool()
        row = await pool.fetchrow(
            """SELECT
                 count(*)::int AS total_queries,
                 count(*) FILTER (WHERE abstained)::int AS abstained_queries,
                 coalesce(avg(retrieved_count),0)::double precision AS average_retrieved_chunks,
                 coalesce(avg(duration_ms),0)::double precision AS average_latency_ms
               FROM astra_ai_rag_query_logs
               WHERE created_at >= now() - ($1::int * interval '1 day')""",
            window_days,
        )
        feedback = await pool.fetchrow(
            """SELECT count(*)::int AS feedback_count,
                      avg(rating)::double precision AS average_feedback_rating
               FROM astra_ai_rag_feedback
               WHERE created_at >= now() - ($1::int * interval '1 day')""",
            window_days,
        )
        total = int(row["total_queries"])
        abstained = int(row["abstained_queries"])
        return {
            "window_days": window_days,
            "total_queries": total,
            "abstained_queries": abstained,
            "abstention_rate": round(abstained / total, 4) if total else 0.0,
            "average_retrieved_chunks": round(float(row["average_retrieved_chunks"]), 2),
            "average_latency_ms": round(float(row["average_latency_ms"]), 2),
            "feedback_count": int(feedback["feedback_count"]),
            "average_feedback_rating": (
                round(float(feedback["average_feedback_rating"]), 2)
                if feedback["average_feedback_rating"] is not None else None
            ),
        }


rag_store = RagStore()
