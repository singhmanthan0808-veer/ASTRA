from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


SourceType = Literal["COURSE", "LESSON", "PROJECT", "DOCUMENT", "NOTE", "ASSESSMENT"]
FeedbackCategory = Literal["ACCURATE", "INACCURATE", "INCOMPLETE", "IRRELEVANT", "OTHER"]


class RagDocumentUpsertRequest(BaseModel):
    source_type: SourceType
    source_id: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=300)
    content: str = Field(min_length=1, max_length=50000)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("source_id", "title")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Value must not be blank.")
        return value

    @field_validator("content")
    @classmethod
    def strip_content(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Document content must not be blank.")
        return value


class RagDocumentUpsertResponse(BaseModel):
    source_type: SourceType
    source_id: str
    chunks_stored: int = Field(ge=1)
    embedding_model: str
    dimensions: int


class RagSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=2000)
    limit: int = Field(default=5, ge=1, le=10)
    source_type: SourceType | None = None
    min_similarity: float = Field(default=0.30, ge=-1.0, le=1.0)

    @field_validator("query")
    @classmethod
    def strip_query(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Query must not be blank.")
        return value


class RagSource(BaseModel):
    chunk_id: UUID
    source_type: str
    source_id: str
    title: str
    chunk_index: int
    content: str
    similarity: float
    metadata: dict[str, Any] = Field(default_factory=dict)


class RagSearchResponse(BaseModel):
    results: list[RagSource]
    query_log_id: UUID
    retrieved_count: int
    duration_ms: int


class RagAnswerRequest(RagSearchRequest):
    pass


class RagAnswerResponse(BaseModel):
    answer: str
    sources: list[RagSource]
    query_log_id: UUID
    abstained: bool
    usage: dict[str, Any] = Field(default_factory=dict)


class RagFeedbackRequest(BaseModel):
    query_log_id: UUID
    rating: int = Field(ge=1, le=5)
    category: FeedbackCategory = "OTHER"
    comment: str | None = Field(default=None, max_length=1000)


class RagFeedbackResponse(BaseModel):
    saved: bool
    query_log_id: UUID


class RagMetricsResponse(BaseModel):
    window_days: int
    total_queries: int
    abstained_queries: int
    abstention_rate: float
    average_retrieved_chunks: float
    average_latency_ms: float
    feedback_count: int
    average_feedback_rating: float | None = None
