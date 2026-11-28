"""FastAPI application entry point and the two public status endpoints."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import models
from app.api.export_routes import router as export_router
from app.api.patient_routes import router as patient_router
from app.api.queue_routes import router as queue_router
from app.api.symptom_routes import router as symptom_router
from app.api.triage_routes import router as triage_router
from app.api.voice_routes import router as voice_router
from app.api.websocket_routes import router as websocket_router
from app.database.database import Base, engine
from app.settings import settings

logging.basicConfig(
    level=settings.log_level,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Create missing database tables before serving application requests."""
    Base.metadata.create_all(bind=engine, checkfirst=True)
    logger.info("Database tables initialized for %d models", len(models.__all__))
    yield


app: FastAPI = FastAPI(
    title=settings.app_title,
    description=settings.app_description,
    version=settings.app_version,
    lifespan=lifespan,
)


@app.exception_handler(Exception)
async def handle_unexpected_exception(
    request: Request,
    error: Exception,
) -> JSONResponse:
    """Log unexpected failures and return a consistent JSON error response."""
    logger.error(
        "Unhandled exception while handling %s %s",
        request.method,
        request.url.path,
        exc_info=(type(error), error, error.__traceback__),
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(patient_router, prefix="/api/v1")
app.include_router(queue_router, prefix="/api/v1")
app.include_router(symptom_router, prefix="/api/v1")
app.include_router(triage_router, prefix="/api/v1")
app.include_router(voice_router, prefix="/api/v1")
app.include_router(export_router, prefix="/api/v1")
app.include_router(websocket_router)


@app.get("/", tags=["status"])
def root() -> dict[str, str]:
    """Return a simple welcome message for the backend."""
    logger.info("Welcome endpoint requested")
    return {"message": "Welcome to AarogyaVoice AI Backend"}


@app.get("/health", tags=["status"])
def health() -> dict[str, str]:
    """Report that the API process is healthy."""
    return {
        "status": "healthy",
        "service": "AarogyaVoice AI Backend",
    }