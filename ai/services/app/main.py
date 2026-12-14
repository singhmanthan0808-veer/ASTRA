from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import settings
from app.routers.internal import router as internal_ai_router
from app.routers.learning_engines import router as learning_engines_router
from app.routers.adaptive_engines import router as adaptive_engines_router
from app.routers.specialized_engines import router as specialized_engines_router

from app.routers.rag import router as rag_router
from app.services.openai_client import openai_service


from app.services.rag_store import rag_store
@asynccontextmanager
async def lifespan(_: FastAPI):
    await rag_store.start()
    try:
        yield
    finally:
        await rag_store.close()
        await openai_service.close()


app = FastAPI(
    title="ASTRA AI Services",
    version="1.0.0",
    description="Internal AI inference, streaming, and embedding service for ASTRA.",
    lifespan=lifespan,
)

app.include_router(internal_ai_router)
app.include_router(learning_engines_router)
app.include_router(adaptive_engines_router)
app.include_router(specialized_engines_router)


app.include_router(rag_router)
@app.get("/health", tags=["Health"])
async def health():
    return {
        "status": "ok",
        "service": "astra-ai-services",
        "environment": settings.ENVIRONMENT,
        "providerConfigured": bool(settings.OPENAI_API_KEY.strip()),
        "mockMode": settings.ALLOW_MOCK_AI and settings.ENVIRONMENT.lower() != "production",
        "ragStoreConfigured": bool(settings.ASTRA_AI_DATABASE_URL.strip()),
        "ragStoreReady": rag_store.ready,
    }