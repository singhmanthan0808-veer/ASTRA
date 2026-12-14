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