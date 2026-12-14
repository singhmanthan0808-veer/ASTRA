# ASTRA Phase 08 - Batch 2: Weak Topics, Learning Difficulty Signals, Adaptive Learning, SM-2
# Windows PowerShell 5.1 compatible. Run from C:\ASTRA\ai\services.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$ServiceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ServiceRoot
$Python = Join-Path $ServiceRoot '.venv\Scripts\python.exe'
if (-not (Test-Path $Python -PathType Leaf)) { throw "Python venv not found: $Python" }

$Required = @(
  'app\main.py',
  'app\core\prompts.py',
  'app\core\config.py',
  'app\services\openai_client.py',
  'app\routers\learning_engines.py',
  'app\schemas\engines.py',
  'app\services\learning_engines.py'
)
foreach ($f in $Required) {
  if (-not (Test-Path (Join-Path $ServiceRoot $f) -PathType Leaf)) { throw "Required Batch 1/foundation file missing: $f" }
}

$MainPath = Join-Path $ServiceRoot 'app\main.py'
$PromptsPath = Join-Path $ServiceRoot 'app\core\prompts.py'
$Main = [System.IO.File]::ReadAllText($MainPath)
$Prompts = [System.IO.File]::ReadAllText($PromptsPath)
if (-not $Main.Contains('learning_engines_router')) { throw 'Batch 1 router registration is missing from app/main.py.' }
if (-not $Main.Contains('app.include_router(learning_engines_router)')) { throw 'Expected Batch 1 router include was not found.' }
if (-not $Prompts.Contains('    "LEARNING_RECOMMENDER": {')) { throw 'Batch 1 prompt registry does not contain LEARNING_RECOMMENDER.' }
if (-not $Prompts.Contains('    "CAREER_ANALYZER": {')) { throw 'Expected prompt registry insertion anchor not found.' }
if ($Prompts.Contains('    "LEARNING_ANALYST": {')) { throw 'LEARNING_ANALYST prompt already exists; inspect before continuing.' }

$NewFiles = @(
  'app\schemas\adaptive.py',
  'app\services\adaptive_engines.py',
  'app\routers\adaptive_engines.py',
  'tests\test_adaptive_engines.py'
)
$Existing = @($NewFiles | Where-Object { Test-Path (Join-Path $ServiceRoot $_) -PathType Leaf })
if ($Existing.Count -gt 0) {
  throw "Preflight stopped; target files already exist and will not be overwritten:`n$($Existing -join "`n")`nInspect them before proceeding."
}
if ($Main.Contains('adaptive_engines_router')) { throw 'Adaptive engine router appears partly registered; inspect app/main.py.' }

$Timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$BackupRoot = Join-Path $ServiceRoot "backups\phase08-batch2-$Timestamp"
New-Item -ItemType Directory -Force -Path $BackupRoot | Out-Null
Copy-Item -LiteralPath $MainPath -Destination (Join-Path $BackupRoot 'main.py')
Copy-Item -LiteralPath $PromptsPath -Destination (Join-Path $BackupRoot 'prompts.py')
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$Created = New-Object System.Collections.Generic.List[string]

$Schema = @'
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
'@

$Service = @'
import json
from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.config import settings
from app.schemas.adaptive import (
    AdaptiveLearningRequest,
    AdaptiveLearningResult,
    AdaptiveLearningStep,
    DifficultyAnalysisRequest,
    DifficultyAnalysisResult,
    Narrative,
    SM2ReviewRequest,
    SM2ReviewResult,
    WeakTopic,
    WeakTopicAnalysisRequest,
    WeakTopicAnalysisResult,
)
from app.services.openai_client import openai_service


LIMITATIONS = (
    "Results are based only on the supplied learning activity and performance data. "
    "They are educational guidance, not a diagnosis or a substitute for educator review."
)


def _topic_evidence(observation) -> list[str]:
    evidence = [
        f"{observation.correct_count} correct answers out of {observation.attempted_count} attempts",
        f"Observed accuracy: {observation.accuracy_percent:.2f}%",
    ]
    if observation.days_since_last_practice is not None:
        evidence.append(f"Last practiced {observation.days_since_last_practice} day(s) ago")
    evidence.extend(observation.recent_error_patterns[:5])
    return evidence[:8]


async def _build_narrative(task: str, context: dict[str, Any], mock_summary: str) -> tuple[Narrative, str]:
    if openai_service.client is None:
        if not settings.ALLOW_MOCK_AI or settings.ENVIRONMENT.lower() == "production":
            raise RuntimeError("OpenAI is not configured and mock mode is unavailable.")
        return Narrative(
            summary=f"[MOCK RULE-BASED] {mock_summary}",
            actionable_steps=[
                "Review the evidence and confirm that the supplied activity data is accurate.",
                "Use the recommended practice focus, then reassess with new learning evidence.",
            ],
        ), "RULE_BASED_MOCK"

    response = await openai_service.complete(
        prompt_key="LEARNING_ANALYST",
        user_prompt=(
            f"Task: {task}. Return JSON only with exactly these keys: summary, actionable_steps. "
            "Use only supplied evidence. Do not diagnose a learner, infer a disability, or invent activity. "
            "Keep recommendations specific, supportive, and educational."
        ),
        context=context,
        json_mode=True,
    )
    if response.get("mock"):
        return Narrative(
            summary=f"[MOCK RULE-BASED] {mock_summary}",
            actionable_steps=["Confirm the evidence and use the rule-based next step."],
        ), "RULE_BASED_MOCK"
    try:
        parsed = json.loads(response["content"])
        return Narrative.model_validate(parsed), "AI_ASSISTED"
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        raise ValueError("Learning analysis returned invalid structured JSON.") from exc


async def analyze_weak_topics(request: WeakTopicAnalysisRequest) -> dict:
    weak = []
    for observation in request.observations:
        accuracy = observation.accuracy_percent
        if observation.attempted_count < request.minimum_attempts or accuracy >= request.weak_threshold_percent:
            continue
        priority = 5 if accuracy < 30 else 4 if accuracy < 45 else 3 if accuracy < 55 else 2
        focus = (
            f"Revisit the prerequisites for {observation.topic_tag}, then complete short guided practice and a fresh check."
        )
        weak.append(WeakTopic(
            topic_tag=observation.topic_tag,
            accuracy_percent=accuracy,
            attempted_count=observation.attempted_count,
            priority=priority,
            evidence=_topic_evidence(observation),
            recommended_focus=focus,
        ))
    weak.sort(key=lambda item: (item.accuracy_percent, -item.attempted_count))

    summary = (
        f"Identified {len(weak)} topic(s) below the {request.weak_threshold_percent:.1f}% accuracy threshold "
        f"from the supplied observations."
    )
    narrative, mode = await _build_narrative(
        "Explain evidence-based weak-topic patterns and propose supportive study actions",
        {
            "weak_topics": [item.model_dump() for item in weak],
            "threshold_percent": request.weak_threshold_percent,
            "minimum_attempts": request.minimum_attempts,
        },
        summary,
    )
    return WeakTopicAnalysisResult(
        weak_topics=[item.model_dump() for item in weak],
        narrative=narrative,
        analysis_mode=mode,
        limitations=LIMITATIONS,
    ).model_dump()


def _difficulty_band(request: DifficultyAnalysisRequest) -> tuple[str, list[str], str]:
    evidence: list[str] = [
        f"Accuracy: {request.accuracy_percent:.1f}% across {request.attempted_count} attempt(s)",
        f"Completion: {request.completion_percent:.1f}%",
    ]
    if request.repeated_attempts:
        evidence.append(f"Repeated attempts recorded: {request.repeated_attempts}")
    if request.average_time_ratio is not None:
        evidence.append(f"Time used relative to expected duration: {request.average_time_ratio:.2f}x")

    high_signal = (
        request.attempted_count >= 3
        and (request.accuracy_percent < 40 or request.completion_percent < 35)
    )
    moderate_signal = (
        request.accuracy_percent < 65
        or request.completion_percent < 70
        or request.repeated_attempts >= 3
        or (request.average_time_ratio is not None and request.average_time_ratio >= 2.0)
    )
    band = "HIGH" if high_signal else "MODERATE" if moderate_signal else "LOW"
    confidence = "LIMITED" if request.attempted_count < 3 else "MODERATE"
    return band, evidence, confidence


async def analyze_learning_difficulty(request: DifficultyAnalysisRequest) -> dict:
    band, evidence, confidence = _difficulty_band(request)
    summary = (
        f"The supplied learning metrics indicate a {band.lower()} level of additional study support. "
        "This reflects observed task performance only."
    )
    narrative, mode = await _build_narrative(
        "Summarize educational performance friction and practical learning adjustments",
        {
            "support_level": band,
            "confidence": confidence,
            "evidence": evidence,
            "recent_topic_accuracy": [item.model_dump() for item in request.recent_topic_accuracy],
        },
        summary,
    )
    return DifficultyAnalysisResult(
        support_level=band,
        evidence=evidence,
        confidence=confidence,
        narrative=narrative,
        analysis_mode=mode,
    ).model_dump()


def build_adaptive_learning_path(request: AdaptiveLearningRequest) -> dict:
    mastery = {item.topic_tag.casefold(): item.mastery_percent for item in request.topic_mastery}
    weak = {topic.casefold() for topic in request.weak_topics}
    difficulty_order = {"BEGINNER": 0, "INTERMEDIATE": 1, "ADVANCED": 2}

    def rank(resource):
        topic_key = resource.topic_tag.casefold()
        mastery_value = mastery.get(topic_key)
        topic_match = topic_key in weak
        if mastery_value is not None:
            desired_level = 0 if mastery_value < 50 else 1 if mastery_value < 80 else 2
        else:
            desired_level = difficulty_order[request.skill_level]
        resource_level = difficulty_order[resource.difficulty]
        difficulty_gap = abs(resource_level - desired_level)
        pace_penalty = 0 if request.preferred_pace == "FAST" or resource.estimated_minutes <= 30 else 1
        return (0 if topic_match else 1, difficulty_gap, pace_penalty, resource.estimated_minutes)

    ordered = sorted(request.available_resources, key=rank)
    selected = []
    total = 0
    for resource in ordered:
        if len(selected) >= request.maximum_steps:
            break
        if selected and total + resource.estimated_minutes > request.target_minutes:
            continue
        if not selected and resource.estimated_minutes > request.target_minutes:
            continue
        mastery_value = mastery.get(resource.topic_tag.casefold())
        if resource.topic_tag.casefold() in weak:
            reason = "Prioritized because this topic was identified as needing more practice."
        elif mastery_value is not None and mastery_value < 50:
            reason = "Begin with foundational material because the supplied mastery score is below 50%."
        elif mastery_value is not None and mastery_value < 80:
            reason = "Build proficiency with an intermediate practice resource based on the supplied mastery score."
        else:
            reason = "Selected to extend the supplied skill level while staying within the time budget."
        selected.append(AdaptiveLearningStep(
            sequence=len(selected) + 1,
            resource_id=resource.resource_id,
            title=resource.title,
            topic_tag=resource.topic_tag,
            reason=reason,
            estimated_minutes=resource.estimated_minutes,
        ))
        total += resource.estimated_minutes

    if not selected:
        raise ValueError("No available resource fits the requested target time.")
    return AdaptiveLearningResult(
        learning_path=selected,
        total_estimated_minutes=total,
        selection_mode="RULE_BASED_ADAPTIVE",
        limitations="Selection is based only on supplied mastery, topic priorities, resource difficulty, and time budget.",
    ).model_dump()


def calculate_sm2_review(request: SM2ReviewRequest) -> dict:
    quality = request.quality
    repetitions = request.previous_repetitions
    ease = request.previous_ease_factor

    if quality < 3:
        repetitions = 0
        interval = 1
    else:
        if repetitions == 0:
            interval = 1
        elif repetitions == 1:
            interval = 6
        else:
            interval = max(1, round(request.previous_interval_days * ease))
        repetitions += 1

    quality_penalty = 5 - quality
    ease = max(1.3, ease + (0.1 - quality_penalty * (0.08 + quality_penalty * 0.02)))
    reviewed_at = request.reviewed_at or datetime.now(timezone.utc)
    if reviewed_at.tzinfo is None:
        reviewed_at = reviewed_at.replace(tzinfo=timezone.utc)
    next_review_at = reviewed_at + timedelta(days=interval)

    return SM2ReviewResult(
        item_id=request.item_id,
        quality=quality,
        repetitions=repetitions,
        interval_days=interval,
        ease_factor=round(ease, 2),
        next_review_at=next_review_at,
        passed_recall=quality >= 3,
        algorithm="SM-2",
        persistence="CALLER_MUST_PERSIST",
    ).model_dump()
'@

$Router = @'
from fastapi import APIRouter, Depends, HTTPException

from app.core.security import verify_internal_service
from app.schemas.adaptive import (
    AdaptiveLearningRequest,
    DifficultyAnalysisRequest,
    SM2ReviewRequest,
    WeakTopicAnalysisRequest,
)
from app.services.adaptive_engines import (
    analyze_learning_difficulty,
    analyze_weak_topics,
    build_adaptive_learning_path,
    calculate_sm2_review,
)

router = APIRouter(prefix="/internal/engines", tags=["Adaptive Learning Engines"])


@router.post("/weak-topics/analyze")
async def weak_topics_analyze(payload: WeakTopicAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await analyze_weak_topics(payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail="Learning analysis is unavailable in this environment.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Weak-topic analysis returned invalid structured output.") from exc


@router.post("/difficulty/analyze")
async def difficulty_analyze(payload: DifficultyAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await analyze_learning_difficulty(payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail="Learning analysis is unavailable in this environment.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Difficulty analysis returned invalid structured output.") from exc


@router.post("/adaptive/next")
async def adaptive_next(payload: AdaptiveLearningRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return build_adaptive_learning_path(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/spaced-repetition/sm2/review")
async def sm2_review(payload: SM2ReviewRequest, identity: dict = Depends(verify_internal_service)):
    return calculate_sm2_review(payload)
'@

$Tests = @'
from datetime import datetime, timezone

import pytest

from app.core.config import settings
from app.services.openai_client import openai_service
from app.schemas.adaptive import (
    AdaptiveLearningRequest,
    DifficultyAnalysisRequest,
    SM2ReviewRequest,
    WeakTopicAnalysisRequest,
)
from app.services.adaptive_engines import (
    analyze_learning_difficulty,
    analyze_weak_topics,
    build_adaptive_learning_path,
    calculate_sm2_review,
)


@pytest.fixture(autouse=True)
def force_offline_mock(monkeypatch):
    monkeypatch.setattr(openai_service, "client", None)
    monkeypatch.setattr(settings, "ALLOW_MOCK_AI", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")


@pytest.mark.asyncio
async def test_weak_topic_identification_uses_attempt_threshold_and_evidence():
    request = WeakTopicAnalysisRequest(observations=[
        {"topic_tag": "recursion", "attempted_count": 5, "correct_count": 2,
         "days_since_last_practice": 9, "recent_error_patterns": ["Base case omitted"]},
        {"topic_tag": "loops", "attempted_count": 1, "correct_count": 0},
        {"topic_tag": "functions", "attempted_count": 5, "correct_count": 4},
    ])
    result = await analyze_weak_topics(request)
    assert result["analysis_mode"] == "RULE_BASED_MOCK"
    assert [item["topic_tag"] for item in result["weak_topics"]] == ["recursion"]
    assert any("Base case omitted" in evidence for evidence in result["weak_topics"][0]["evidence"])


@pytest.mark.asyncio
async def test_difficulty_analysis_is_educational_not_diagnostic():
    request = DifficultyAnalysisRequest(
        attempted_count=4, accuracy_percent=32, completion_percent=30,
        repeated_attempts=4, average_time_ratio=2.5,
    )
    result = await analyze_learning_difficulty(request)
    assert result["support_level"] == "HIGH"
    assert result["confidence"] == "MODERATE"
    assert "not a clinical" in result["limitations"]
    assert result["analysis_mode"] == "RULE_BASED_MOCK"


def test_adaptive_path_prioritizes_weak_topic_and_respects_time_budget():
    request = AdaptiveLearningRequest(
        skill_level="INTERMEDIATE", target_minutes=35, weak_topics=["recursion"],
        available_resources=[
            {"resource_id": "r1", "title": "Advanced sorting project", "topic_tag": "sorting",
             "difficulty": "ADVANCED", "estimated_minutes": 30},
            {"resource_id": "r2", "title": "Recursion practice", "topic_tag": "recursion",
             "difficulty": "BEGINNER", "resource_type": "PRACTICE", "estimated_minutes": 20},
        ],
    )
    result = build_adaptive_learning_path(request)
    assert result["learning_path"][0]["resource_id"] == "r2"
    assert result["total_estimated_minutes"] <= 35


def test_sm2_first_successful_review_schedules_one_day():
    reviewed = datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc)
    result = calculate_sm2_review(SM2ReviewRequest(
        item_id="card-1", quality=4, previous_repetitions=0,
        previous_interval_days=0, previous_ease_factor=2.5, reviewed_at=reviewed,
    ))
    assert result["repetitions"] == 1
    assert result["interval_days"] == 1
    assert result["next_review_at"].date().isoformat() == "2026-12-15"
    assert result["passed_recall"] is True


def test_sm2_failed_recall_resets_repetitions_and_interval():
    result = calculate_sm2_review(SM2ReviewRequest(
        item_id="card-2", quality=2, previous_repetitions=5,
        previous_interval_days=30, previous_ease_factor=2.5,
        reviewed_at=datetime(2026, 12, 14, tzinfo=timezone.utc),
    ))
    assert result["repetitions"] == 0
    assert result["interval_days"] == 1
    assert result["passed_recall"] is False
    assert result["ease_factor"] >= 1.3


def test_sm2_second_successful_review_schedules_six_days():
    result = calculate_sm2_review(SM2ReviewRequest(
        item_id="card-3", quality=5, previous_repetitions=1,
        previous_interval_days=1, previous_ease_factor=2.5,
        reviewed_at=datetime(2026, 12, 14, tzinfo=timezone.utc),
    ))
    assert result["repetitions"] == 2
    assert result["interval_days"] == 6
'@

$Files = @{
  'app\schemas\adaptive.py' = $Schema
  'app\services\adaptive_engines.py' = $Service
  'app\routers\adaptive_engines.py' = $Router
  'tests\test_adaptive_engines.py' = $Tests
}

try {
  foreach ($entry in $Files.GetEnumerator()) {
    $full = Join-Path $ServiceRoot $entry.Key
    New-Item -ItemType Directory -Force -Path (Split-Path $full -Parent) | Out-Null
    [System.IO.File]::WriteAllText($full, $entry.Value, $Utf8NoBom)
    $Created.Add($full)
    Write-Host "Written: $($entry.Key)" -ForegroundColor Green
  }

  $PromptInsert = @'
    "LEARNING_ANALYST": {
        "version": "v1.0",
        "system": (
            "You are ASTRA's educational learning analyst. Interpret only supplied performance and study-activity evidence. "
            "Identify topic-level support needs, describe performance friction without medical or psychological diagnosis, "
            "and recommend practical, proportionate learning adjustments. Never invent learner history or achievements."
        ),
    },
'@
  $Prompts = $Prompts.Replace('    "CAREER_ANALYZER": {', $PromptInsert + '    "CAREER_ANALYZER": {')
  [System.IO.File]::WriteAllText($PromptsPath, $Prompts, $Utf8NoBom)

  $ImportLine = 'from app.routers.learning_engines import router as learning_engines_router'
  $NewImport = "from app.routers.adaptive_engines import router as adaptive_engines_router"
  if (-not $Main.Contains($ImportLine)) { throw 'Could not locate Batch 1 import anchor in app/main.py.' }
  $Main = $Main.Replace($ImportLine, $ImportLine + "`r`n" + $NewImport)
  $IncludeLine = 'app.include_router(learning_engines_router)'
  if (-not $Main.Contains($IncludeLine)) { throw 'Could not locate Batch 1 router include in app/main.py.' }
  $Main = $Main.Replace($IncludeLine, $IncludeLine + "`r`napp.include_router(adaptive_engines_router)")
  [System.IO.File]::WriteAllText($MainPath, $Main, $Utf8NoBom)

  Write-Host "`nRunning Python compilation gate..." -ForegroundColor Cyan
  & $Python -m compileall -q app
  if ($LASTEXITCODE -ne 0) { throw "Python compilation failed (exit $LASTEXITCODE)." }

  Write-Host "`nRunning complete offline test suite..." -ForegroundColor Cyan
  & $Python -m pytest tests -q
  if ($LASTEXITCODE -ne 0) { throw "Pytest failed (exit $LASTEXITCODE)." }

  Write-Host "`nPHASE 08 BATCH 2: BUILD + TESTS PASSED" -ForegroundColor Green
  Write-Host "Routes: POST /internal/engines/weak-topics/analyze, /difficulty/analyze, /adaptive/next, /spaced-repetition/sm2/review"
  Write-Host "Backup: $BackupRoot"
  Write-Host "SM-2 returns a schedule; the caller must persist review state. Learning difficulty is non-clinical educational guidance."
}
catch {
  Write-Host "`nBatch 2 failed; restoring modified foundation files and removing newly created files..." -ForegroundColor Red
  if (Test-Path (Join-Path $BackupRoot 'main.py')) { Copy-Item (Join-Path $BackupRoot 'main.py') $MainPath -Force }
  if (Test-Path (Join-Path $BackupRoot 'prompts.py')) { Copy-Item (Join-Path $BackupRoot 'prompts.py') $PromptsPath -Force }
  foreach ($full in $Created) { if (Test-Path $full) { Remove-Item -LiteralPath $full -Force } }
  throw
}
