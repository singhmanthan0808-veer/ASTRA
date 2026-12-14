from typing import Any, Literal
import re

from pydantic import BaseModel, Field, field_validator, model_validator

Severity = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class CodeFileSnapshot(BaseModel):
    path: str = Field(min_length=1, max_length=240)
    language: str = Field(min_length=1, max_length=40)
    content: str = Field(min_length=1, max_length=6000)

    @field_validator("path")
    @classmethod
    def safe_relative_path(cls, value: str) -> str:
        normalized = value.replace("\\", "/").strip()
        if normalized.startswith("/") or re.match(r"^[A-Za-z]:", normalized):
            raise ValueError("File paths must be relative to the project root.")
        if any(part in {"..", ""} for part in normalized.split("/")):
            raise ValueError("File paths cannot contain parent or empty path segments.")
        return normalized


class ProjectEvaluationRequest(BaseModel):
    project_title: str = Field(min_length=2, max_length=200)
    project_brief: str = Field(min_length=10, max_length=5000)
    acceptance_criteria: list[str] = Field(min_length=1, max_length=20)
    files: list[CodeFileSnapshot] = Field(default_factory=list, max_length=20)
    submission_summary: str | None = Field(default=None, max_length=5000)

    @model_validator(mode="after")
    def constrain_total_source(self):
        total = sum(len(item.content) for item in self.files)
        if total > 50000:
            raise ValueError("Combined source snapshot content cannot exceed 50,000 characters.")
        return self


class StaticCodeAnalysisRequest(BaseModel):
    project_title: str = Field(min_length=2, max_length=200)
    language: str = Field(min_length=1, max_length=40)
    files: list[CodeFileSnapshot] = Field(min_length=1, max_length=20)
    focus_areas: list[str] = Field(default_factory=lambda: ["correctness", "maintainability", "security"], max_length=10)

    @model_validator(mode="after")
    def constrain_total_source(self):
        total = sum(len(item.content) for item in self.files)
        if total > 50000:
            raise ValueError("Combined source snapshot content cannot exceed 50,000 characters.")
        return self


class Finding(BaseModel):
    severity: Severity
    title: str = Field(min_length=1, max_length=200)
    evidence: str = Field(min_length=1, max_length=1200)
    recommendation: str = Field(min_length=1, max_length=1200)
    file_path: str | None = Field(default=None, max_length=240)


class ProjectEvaluationResult(BaseModel):
    evaluation_status: Literal["EVALUATED_REQUIRES_HUMAN_REVIEW", "MOCK_NOT_EVALUATED"]
    overall_score: float | None = Field(default=None, ge=0, le=100)
    summary: str = Field(min_length=1, max_length=3000)
    strengths: list[str] = Field(default_factory=list, max_length=12)
    findings: list[Finding] = Field(default_factory=list, max_length=30)
    improvements: list[str] = Field(default_factory=list, max_length=15)
    requires_human_review: bool = True
    limitations: str


class StaticCodeAnalysisResult(BaseModel):
    analysis_status: Literal["ANALYZED_REQUIRES_HUMAN_REVIEW", "MOCK_NOT_ANALYZED"]
    quality_score: float | None = Field(default=None, ge=0, le=100)
    security_posture: Literal["LOW", "MODERATE", "HIGH", "UNKNOWN"] = "UNKNOWN"
    summary: str = Field(min_length=1, max_length=3000)
    findings: list[Finding] = Field(default_factory=list, max_length=40)
    recommendations: list[str] = Field(default_factory=list, max_length=15)
    executed_code: Literal[False] = False
    requires_human_review: bool = True
    limitations: str


class CareerAnalysisRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=160)
    source_text: str = Field(min_length=50, max_length=18000)
    additional_context: dict[str, Any] | None = None


class GitHubAnalysisRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    target_role: str = Field(default="Software Engineer", min_length=2, max_length=160)
    profile_summary: str = Field(min_length=20, max_length=5000)
    repositories: list[dict[str, Any]] = Field(default_factory=list, max_length=20)
    readme_excerpts: list[str] = Field(default_factory=list, max_length=10)
    code_files: list[CodeFileSnapshot] = Field(default_factory=list, max_length=15)

    @model_validator(mode="after")
    def constrain_supplied_content(self):
        total = sum(len(item.content) for item in self.code_files)
        total += sum(len(item) for item in self.readme_excerpts)
        if total > 50000:
            raise ValueError("Combined GitHub evidence cannot exceed 50,000 characters.")
        return self


class CareerAnalysisResult(BaseModel):
    analysis_status: Literal["ANALYZED_REQUIRES_HUMAN_REVIEW", "MOCK_NOT_ANALYZED"]
    score: float | None = Field(default=None, ge=0, le=100)
    score_label: str = Field(min_length=1, max_length=80)
    summary: str = Field(min_length=1, max_length=3000)
    strengths: list[str] = Field(default_factory=list, max_length=12)
    gaps: list[str] = Field(default_factory=list, max_length=12)
    recommendations: list[str] = Field(default_factory=list, max_length=15)
    evidence_scope: str = Field(min_length=1, max_length=1000)
    requires_human_review: bool = True
    limitations: str
