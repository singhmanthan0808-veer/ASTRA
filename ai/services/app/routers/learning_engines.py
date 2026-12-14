from fastapi import APIRouter, Depends, HTTPException

from app.core.security import verify_internal_service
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

router = APIRouter(prefix="/internal/engines", tags=["Specialized Learning Engines"])


@router.post("/quiz/generate")
async def quiz_generate(payload: QuizGenerationRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await generate_quiz(payload)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Quiz generation returned invalid structured output.") from exc


@router.post("/assessment/evaluate")
async def assessment_evaluate(payload: AssessmentEvaluationRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await evaluate_assessment(payload)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Assessment evaluation returned invalid structured output.") from exc


@router.post("/study-plans/generate")
async def study_plan_generate(payload: StudyPlanRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await generate_study_plan(payload)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Study plan generation returned invalid structured output.") from exc


@router.post("/recommendations/generate")
async def recommendations_generate(payload: RecommendationsRequest, identity: dict = Depends(verify_internal_service)):
    try:
        return await generate_recommendations(payload)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Learning recommendations returned invalid structured output.") from exc