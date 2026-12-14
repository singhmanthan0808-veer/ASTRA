from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


Difficulty = Literal["BEGINNER", "INTERMEDIATE", "ADVANCED"]


class TopicPerformance(BaseModel):
    topic_tag: str = Field(min_length=1, max_length=100)
    attempted_count: int = Field(ge=1, le=10000)
    correct_count: int = Field(ge=0, le=10000)
    days_since_last_practice: int | None = Field(default=None, ge=0, le=3650)
    recent_error_patterns: list[str] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def counts_are_consistent(self):
        if self.correct_count > self.attempted_count:
            raise ValueError("correct_count cannot exceed attempted_count")
        return self

    @property
    def accuracy_percent(self) -> float:
        return round((self.correct_count / self.attempted_count) * 100, 2)


class WeakTopicAnalysisRequest(BaseModel):
    observations: list[TopicPerformance] = Field(min_length=1, max_length=100)
    weak_threshold_percent: float = Field(default=65.0, ge=0, le=100)
    minimum_attempts: int = Field(default=2, ge=1, le=10000)


class WeakTopic(BaseModel):
    topic_tag: str
    accuracy_percent: float = Field(ge=0, le=100)
    attempted_count: int = Field(ge=1)
    priority: int = Field(ge=1, le=5)
    evidence: list[str] = Field(min_length=1, max_length=8)
    recommended_focus: str = Field(min_length=1, max_length=500)


class Narrative(BaseModel):
    summary: str = Field(min_length=1, max_length=1500)
    actionable_steps: list[str] = Field(min_length=1, max_length=6)


class WeakTopicAnalysisResult(BaseModel):
    weak_topics: list[WeakTopic] = Field(max_length=100)
    narrative: Narrative
    analysis_mode: Literal["RULE_BASED_MOCK", "AI_ASSISTED"]
    requires_human_review: bool = True
    limitations: str


class DifficultyAnalysisRequest(BaseModel):
    attempted_count: int = Field(ge=1, le=10000)
    accuracy_percent: float = Field(ge=0, le=100)
    completion_percent: float = Field(ge=0, le=100)
    repeated_attempts: int = Field(default=0, ge=0, le=10000)
    average_time_ratio: float | None = Field(default=None, ge=0, le=20)
    recent_topic_accuracy: list[TopicPerformance] = Field(default_factory=list, max_length=50)


class DifficultyAnalysisResult(BaseModel):
    support_level: Literal["LOW", "MODERATE", "HIGH"]
    evidence: list[str] = Field(min_length=1, max_length=8)
    confidence: Literal["LIMITED", "MODERATE"]
    narrative: Narrative
    analysis_mode: Literal["RULE_BASED_MOCK", "AI_ASSISTED"]
    requires_human_review: bool = True
    limitations: str = (
        "This is an educational performance support signal, not a clinical, psychological, or disability diagnosis."
    )


class TopicMastery(BaseModel):
    topic_tag: str = Field(min_length=1, max_length=100)
    mastery_percent: float = Field(ge=0, le=100)


class LearningResource(BaseModel):
    resource_id: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    topic_tag: str = Field(min_length=1, max_length=100)
    difficulty: Difficulty
    resource_type: Literal["LESSON", "PRACTICE", "VIDEO", "PROJECT", "READING"] = "LESSON"
    estimated_minutes: int = Field(default=20, ge=5, le=600)


class AdaptiveLearningRequest(BaseModel):
    skill_level: Difficulty = "BEGINNER"
    preferred_pace: Literal["SLOW", "MODERATE", "FAST"] = "MODERATE"
    target_minutes: int = Field(default=45, ge=5, le=600)
    weak_topics: list[str] = Field(default_factory=list, max_length=30)
    topic_mastery: list[TopicMastery] = Field(default_factory=list, max_length=100)
    available_resources: list[LearningResource] = Field(min_length=1, max_length=200)
    maximum_steps: int = Field(default=5, ge=1, le=10)


class AdaptiveLearningStep(BaseModel):
    sequence: int = Field(ge=1, le=10)
    resource_id: str
    title: str
    topic_tag: str
    reason: str
    estimated_minutes: int = Field(ge=5, le=600)


class AdaptiveLearningResult(BaseModel):
    learning_path: list[AdaptiveLearningStep] = Field(min_length=1, max_length=10)
    total_estimated_minutes: int = Field(ge=5)
    selection_mode: Literal["RULE_BASED_ADAPTIVE"]
    limitations: str


class SM2ReviewRequest(BaseModel):
    item_id: str = Field(min_length=1, max_length=100)
    quality: int = Field(ge=0, le=5, description="SM-2 recall quality from 0 (complete blackout) to 5 (perfect recall)")
    previous_repetitions: int = Field(default=0, ge=0, le=10000)
    previous_interval_days: int = Field(default=0, ge=0, le=36500)
    previous_ease_factor: float = Field(default=2.5, ge=1.3, le=5.0)
    reviewed_at: datetime | None = None


class SM2ReviewResult(BaseModel):
    item_id: str
    quality: int
    repetitions: int
    interval_days: int
    ease_factor: float = Field(ge=1.3, le=5.0)
    next_review_at: datetime
    passed_recall: bool
    algorithm: Literal["SM-2"]
    persistence: Literal["CALLER_MUST_PERSIST"]