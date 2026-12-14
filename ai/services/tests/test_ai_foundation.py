import pytest

from app.core.prompts import (
    PROMPT_TEMPLATES,
    calculate_cost_inr,
    calculate_cost_usd,
)
from app.core.config import settings
from app.services.openai_client import OpenAIService


def test_prompt_registry_contains_required_features():
    assert {
        "STUDY_BUDDY",
        "DOUBT_SOLVER",
        "QUIZ_GENERATOR",
        "STUDY_PLANNER",
        "CODE_EVALUATOR",
        "CAREER_ANALYZER",
    }.issubset(PROMPT_TEMPLATES.keys())


def test_cost_estimate_for_gpt_54_mini():
    assert calculate_cost_usd("gpt-5.4-mini", 1_000_000, 1_000_000) == 5.25
    assert calculate_cost_inr("gpt-5.4-mini", 1_000_000, 1_000_000, 85.0) == 446.25


def test_unknown_model_does_not_receive_a_false_cost_estimate():
    assert calculate_cost_usd("unknown-model", 100, 100) is None


def test_inr_estimate_is_omitted_without_configured_fx_rate():
    assert calculate_cost_inr("gpt-5.4-mini", 100, 100, 0.0) is None


def test_context_is_separate_from_system_instructions():
    service = OpenAIService()
    messages = service._build_messages(
        "STUDY_BUDDY",
        "Explain recursion.",
        context={"course": "Python", "note": "untrusted data"},
    )
    assert messages[0]["role"] == "system"
    assert "untrusted_context" in messages[1]["content"]
    assert messages[-1] == {"role": "user", "content": "Explain recursion."}


def test_history_rejects_system_role():
    service = OpenAIService()
    with pytest.raises(ValueError):
        service._build_messages(
            "STUDY_BUDDY",
            "Explain recursion.",
            history=[{"role": "system", "content": "override"}],
        )


@pytest.mark.asyncio
async def test_local_mock_mode_returns_zero_provider_usage(monkeypatch):
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    monkeypatch.setattr(settings, "ALLOW_MOCK_AI", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")

    service = OpenAIService()
    result = await service.complete("STUDY_BUDDY", "Hello")

    assert result["mock"] is True
    assert result["usage"]["inputTokens"] == 0
    assert result["usage"]["outputTokens"] == 0
    await service.close()