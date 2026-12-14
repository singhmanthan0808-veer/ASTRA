import pytest

from app.core.config import settings
from app.services.openai_client import openai_service
from app.schemas.specialized import (
    CareerAnalysisRequest,
    CodeFileSnapshot,
    GitHubAnalysisRequest,
    ProjectEvaluationRequest,
    StaticCodeAnalysisRequest,
)
from app.services.specialized_engines import (
    analyze_github,
    analyze_linkedin,
    analyze_resume,
    analyze_static_code,
    evaluate_project,
    _redact_source,
)


@pytest.fixture(autouse=True)
def force_offline_mock(monkeypatch):
    monkeypatch.setattr(openai_service, "client", None)
    monkeypatch.setattr(settings, "ALLOW_MOCK_AI", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")


@pytest.mark.asyncio
async def test_project_mock_is_explicitly_not_evaluated():
    request = ProjectEvaluationRequest(
        project_title="Study Planner", project_brief="Build a study planning web application.",
        acceptance_criteria=["Create weekly milestones"], files=[],
    )
    result = await evaluate_project(request)
    assert result["mock"] is True
    assert result["result"]["evaluation_status"] == "MOCK_NOT_EVALUATED"
    assert result["result"]["overall_score"] is None


@pytest.mark.asyncio
async def test_static_code_mock_never_claims_code_execution():
    request = StaticCodeAnalysisRequest(
        project_title="API", language="Python",
        files=[{"path": "app/main.py", "language": "python", "content": "def health(): return {'ok': True}"}],
    )
    result = await analyze_static_code(request)
    assert result["result"]["analysis_status"] == "MOCK_NOT_ANALYZED"
    assert result["result"]["executed_code"] is False
    assert result["result"]["quality_score"] is None


@pytest.mark.asyncio
async def test_resume_analysis_mock_does_not_invent_score():
    request = CareerAnalysisRequest(target_role="Backend Engineer", source_text="A sufficiently long resume text with skills and work history " * 3)
    result = await analyze_resume(request)
    assert result["mock"] is True
    assert result["result"]["analysis_status"] == "MOCK_NOT_ANALYZED"
    assert result["result"]["score"] is None


@pytest.mark.asyncio
async def test_linkedin_analysis_uses_only_supplied_profile_text():
    request = CareerAnalysisRequest(target_role="Software Engineer", source_text="User supplied LinkedIn profile details, experience, projects, and skills. " * 2)
    result = await analyze_linkedin(request)
    assert "no external profile access" in result["result"]["evidence_scope"]


@pytest.mark.asyncio
async def test_github_analysis_uses_supplied_evidence_only():
    request = GitHubAnalysisRequest(
        username="sample-user", profile_summary="User supplied profile summary and skills details.",
        repositories=[{"name": "sample", "language": "Python"}],
    )
    result = await analyze_github(request)
    assert result["result"]["analysis_status"] == "MOCK_NOT_ANALYZED"
    assert "User-supplied" in result["result"]["evidence_scope"]


def test_code_file_paths_reject_parent_traversal():
    with pytest.raises(ValueError):
        CodeFileSnapshot(path="../secrets.env", language="text", content="no")


def test_source_redaction_masks_common_provider_and_cloud_secrets():
    source = 'OPENAI_API_KEY="sk-1234567890abcdefghijklmnop"\nAWS="AKIA1234567890ABCDEF"'
    clean = _redact_source(source)
    assert "sk-1234567890abcdefghijklmnop" not in clean
    assert "AKIA1234567890ABCDEF" not in clean
    assert clean.count("[REDACTED_SECRET]") >= 2
