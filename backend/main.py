"""FastAPI entry point for ScamRakshak AI."""

from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database import init_db
from models.schemas import HealthResponse
from routes import (
    analyze_router,
    emergency_router,
    history_router,
    report_router,
    screenshot_router,
    training_router,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="ScamRakshak AI API",
    description="Voice-first multilingual digital fraud detection and emergency assistance API for Indian citizens.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze_router)
app.include_router(emergency_router)
app.include_router(report_router)
app.include_router(screenshot_router)
app.include_router(training_router)
app.include_router(history_router)


@app.get("/api/health", response_model=HealthResponse, tags=["Health"])
@app.get("/health", response_model=HealthResponse, tags=["Health"])
def health_check() -> HealthResponse:
    db_ok = init_db()
    gemini_ok = settings.is_gemini_configured()
    setup_message = None
    if not gemini_ok:
        setup_message = (
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env "
            "and add your Gemini API key to enable AI analysis, screenshot OCR, and scam simulation."
        )

    return HealthResponse(
        status="ok",
        service="ScamRakshak AI",
        gemini_configured=gemini_ok,
        gemini_model=settings.gemini_model,
        database_ready=db_ok,
        setup_message=setup_message,
        details={
            "supported_languages": ["en", "hi", "hinglish"],
            "helpline": "1930",
            "portal": "https://cybercrime.gov.in",
        },
    )
