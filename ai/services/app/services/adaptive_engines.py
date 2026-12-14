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