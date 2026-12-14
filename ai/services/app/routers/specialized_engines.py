from fastapi import APIRouter, Depends, HTTPException
from openai import OpenAIError

from app.core.security import verify_internal_service
from app.schemas.specialized import (
    CareerAnalysisRequest,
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
)

router = APIRouter(prefix="/internal/engines", tags=["Project and Career AI Engines"])


async def _handle(call):
    try:
        return await call
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail="AI analysis is unavailable in this environment.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="AI analysis returned invalid structured output.") from exc
    except OpenAIError as exc:
        raise HTTPException(status_code=502, detail="AI provider request failed.") from exc


@router.post("/projects/evaluate")
async def project_evaluate(payload: ProjectEvaluationRequest, identity: dict = Depends(verify_internal_service)):
    return await _handle(evaluate_project(payload))


@router.post("/code/analyze")
async def static_code_analyze(payload: StaticCodeAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    return await _handle(analyze_static_code(payload))


@router.post("/career/resume/analyze")
async def resume_analyze(payload: CareerAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    return await _handle(analyze_resume(payload))


@router.post("/career/linkedin/analyze")
async def linkedin_analyze(payload: CareerAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    return await _handle(analyze_linkedin(payload))


@router.post("/career/github/analyze")
async def github_analyze(payload: GitHubAnalysisRequest, identity: dict = Depends(verify_internal_service)):
    return await _handle(analyze_github(payload))
