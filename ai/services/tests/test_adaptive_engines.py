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