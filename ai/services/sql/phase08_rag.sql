-- ASTRA Phase 08: user-scoped semantic retrieval and RAG quality telemetry.
-- Execute once against astra_db after pgvector is installed.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS astra_ai_knowledge_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    source_type VARCHAR(40) NOT NULL CHECK (source_type IN ('COURSE','LESSON','PROJECT','DOCUMENT','NOTE','ASSESSMENT')),
    source_id VARCHAR(120) NOT NULL,
    title VARCHAR(300) NOT NULL,
    chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
    content TEXT NOT NULL,
    content_hash CHAR(64) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    embedding VECTOR(1536) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, source_type, source_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS astra_ai_knowledge_chunks_owner_source_idx
    ON astra_ai_knowledge_chunks (user_id, source_type, source_id);

CREATE INDEX IF NOT EXISTS astra_ai_knowledge_chunks_embedding_hnsw_idx
    ON astra_ai_knowledge_chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS astra_ai_rag_query_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    query_hash CHAR(64) NOT NULL,
    operation VARCHAR(16) NOT NULL CHECK (operation IN ('SEARCH','ANSWER')),
    retrieved_count INTEGER NOT NULL DEFAULT 0 CHECK (retrieved_count >= 0),
    top_similarity DOUBLE PRECISION,
    duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
    model_name VARCHAR(120),
    input_tokens INTEGER NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
    output_tokens INTEGER NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
    abstained BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS astra_ai_rag_query_logs_created_at_idx
    ON astra_ai_rag_query_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS astra_ai_rag_query_logs_user_created_idx
    ON astra_ai_rag_query_logs (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS astra_ai_rag_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_log_id UUID NOT NULL REFERENCES astra_ai_rag_query_logs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    category VARCHAR(20) NOT NULL CHECK (category IN ('ACCURATE','INACCURATE','INCOMPLETE','IRRELEVANT','OTHER')),
    comment VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (query_log_id, user_id)
);

CREATE INDEX IF NOT EXISTS astra_ai_rag_feedback_created_at_idx
    ON astra_ai_rag_feedback (created_at DESC);
