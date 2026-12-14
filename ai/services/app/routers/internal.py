import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from openai import OpenAIError

from app.core.security import verify_internal_service
from app.schemas.ai import AICompleteRequest, EmbeddingRequest, EmbeddingResponse
from app.services.openai_client import openai_service
from app.core.config import settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal/ai", tags=["Internal AI"])


@router.post("/complete")
async def complete(
    payload: AICompleteRequest,
    identity: dict = Depends(verify_internal_service),
):
    try:
        return await openai_service.complete(
            prompt_key=payload.prompt_key,
            user_prompt=payload.user_prompt,
            context=payload.context,
            history=[item.model_dump() for item in payload.history],
            json_mode=payload.json_mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except OpenAIError as exc:
        logger.exception("OpenAI provider request failed for user %s", identity.get("user_id"))
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider request failed.",
        ) from exc


@router.post("/stream")
async def stream(
    payload: AICompleteRequest,
    identity: dict = Depends(verify_internal_service),
):
    if openai_service.client is None and (
        not settings.ALLOW_MOCK_AI or settings.ENVIRONMENT.lower() == "production"
    ):
        raise HTTPException(
            status_code=503,
            detail="OpenAI is not configured for live inference.",
        )

    async def guarded_stream():
        try:
            async for event in openai_service.stream_chat(
                prompt_key=payload.prompt_key,
                user_prompt=payload.user_prompt,
                context=payload.context,
                history=[item.model_dump() for item in payload.history],
            ):
                yield event
        except OpenAIError:
            logger.exception(
                "OpenAI streaming request failed for user %s",
                identity.get("user_id"),
            )
            yield 'event: error\\ndata: {"detail":"AI provider request failed."}\\n\\n'

    return StreamingResponse(
        guarded_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/embeddings", response_model=EmbeddingResponse)
async def embeddings(
    payload: EmbeddingRequest,
    identity: dict = Depends(verify_internal_service),
):
    try:
        vector = await openai_service.embed_text(payload.text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except OpenAIError as exc:
        logger.exception("OpenAI embedding request failed for user %s", identity.get("user_id"))
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI embedding provider request failed.",
        ) from exc

    return {
        "model_name": settings.OPENAI_EMBEDDING_MODEL,
        "dimensions": len(vector),
        "embedding": vector,
    }