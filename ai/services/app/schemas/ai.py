from typing import Any, Literal

from pydantic import BaseModel, Field


PromptKey = Literal[
    "STUDY_BUDDY",
    "DOUBT_SOLVER",
    "RAG_ANSWER",
    "QUIZ_GENERATOR",
    "STUDY_PLANNER",
    "CODE_EVALUATOR",
    "CAREER_ANALYZER",
]


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=15000)


class AICompleteRequest(BaseModel):
    prompt_key: PromptKey = "STUDY_BUDDY"
    user_prompt: str = Field(min_length=1, max_length=15000)
    context: dict[str, Any] | None = None
    history: list[HistoryMessage] = Field(default_factory=list, max_length=10)
    json_mode: bool = False


class EmbeddingRequest(BaseModel):
    text: str = Field(min_length=1, max_length=8000)


class EmbeddingResponse(BaseModel):
    model_name: str
    dimensions: int
    embedding: list[float]