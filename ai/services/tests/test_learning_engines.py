import pytest

from app.core.config import settings
from app.services.openai_client import openai_service
from app.schemas.engines import (
    AssessmentEvaluationRequest,
    QuizGenerationRequest,
    RecommendationsRequest,
    StudyPlanRequest,
)
from app.services.learning_engines import (
    evaluate_assessment,
    generate_quiz,
    generate_recommendations,
    generate_study_plan,
)


@pytest.fixture(autouse=True)
def force_mock_mode(monkeypatch):
    monkeypatch.setattr(openai_service, "client", None)
    monkeypatch.setattr(settings, "ALLOW_MOCK_AI", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")


@pytest.mark.asyncio
async def test_quiz_mock_returns_exact_requested_count_and_one_correct_option():
    request = QuizGenerationRequest(subject="Python", topics=["loops", "functions"], question_count=3)
    result = await generate_quiz(request)
    assert result["mock"] is True
    assert len(result["result"]["questions"]) == 3
    for question in result["result"]["questions"]:
        assert sum(option["is_correct"] for option in question["options"]) == 1
        assert "MOCK PLACEHOLDER" in question["prompt"]


@pytest.mark.asyncio
async def test_assessment_mock_explicitly_does_not_grade():
    request = AssessmentEvaluationRequest(
        assessment_title="Python Basics",
        questions=[{
            "question_id": "q1", "prompt": "What is a list?", "reference_answer": "A sequence.",
            "student_answer": "A collection.", "max_points": 5,
        }],
    )
    result = await evaluate_assessment(request)
    assert result["mock"] is True
    assert result["result"]["grading_status"] == "MOCK_NOT_GRADED"
    assert result["result"]["question_results"] == []
    assert result["result"]["requires_human_review"] is True


@pytest.mark.asyncio
async def test_study_plan_mock_is_labelled_and_validated():
    request = StudyPlanRequest(goal="Learn Python fundamentals", duration_weeks=6, weekly_hours=4)
    result = await generate_study_plan(request)
    assert result["mock"] is True
    assert len(result["result"]["milestones"]) == 1
    assert "Mock-only" in result["result"]["rationale"]


@pytest.mark.asyncio
async def test_recommendation_mock_is_labelled():
    request = RecommendationsRequest(learning_gaps=["recursion"])
    result = await generate_recommendations(request)
    assert result["mock"] is True
    assert len(result["result"]["recommendations"]) == 1
    assert "Mock mode only" in result["result"]["recommendations"][0]["rationale"]