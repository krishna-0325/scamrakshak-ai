"""Analyze route: POST /api/analyze."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from database import add_history_entry
from models.schemas import AnalyzeRequest, AnalyzeResponse, LanguageCode
from safety import redact_sensitive_info
from services import GeminiConfigError, analyze_scam_text
from services.scam_detector import analyze_scam_audio

router = APIRouter(prefix="/api", tags=["Analysis"])


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_endpoint(request: AnalyzeRequest) -> AnalyzeResponse:
    try:
        result = analyze_scam_text(request)
    except GeminiConfigError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "GEMINI_NOT_CONFIGURED",
                "message": str(exc),
                "setup_instructions": [
                    "1. Get a Gemini API key from Google AI Studio (https://aistudio.google.com/apikey).",
                    "2. Copy backend/.env.example to backend/.env.",
                    "3. Set GEMINI_API_KEY=your_actual_key in backend/.env and restart the backend server.",
                ],
            },
        ) from exc

    # Save non-sensitive summary to SQLite history
    short_desc = redact_sensitive_info(request.transcript)[:180]
    check_id = add_history_entry(
        check_type=request.source,
        scam_category=result.scam_category,
        verdict=result.verdict,
        risk_level=result.risk_level,
        short_description=short_desc,
        summary=result.summary,
    )
    result.check_id = check_id
    return result


ALLOWED_AUDIO_TYPES = {
    "audio/webm",
    "audio/ogg",
    "audio/mp4",
    "audio/wav",
    "audio/mpeg",
    "audio/mp3",
    "video/webm",
}


@router.post("/analyze-audio", response_model=AnalyzeResponse)
async def analyze_audio_endpoint(
    file: UploadFile = File(...),
    language: LanguageCode = Form("en"),
    follow_up_count: int = Form(0),
) -> AnalyzeResponse:
    audio_bytes = await file.read()
    raw_type = (file.content_type or "audio/webm").split(";")[0].strip().lower()
    mime_type = "audio/webm" if raw_type == "video/webm" else raw_type
    if mime_type not in ALLOWED_AUDIO_TYPES:
        mime_type = "audio/webm"

    clamped_follow_up = max(0, min(10, follow_up_count))

    try:
        result = analyze_scam_audio(
            audio_bytes=audio_bytes,
            mime_type=mime_type,
            language=language,
            follow_up_count=clamped_follow_up,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except GeminiConfigError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "GEMINI_NOT_CONFIGURED",
                "message": str(exc),
                "setup_instructions": [
                    "1. Get a Gemini API key from Google AI Studio (https://aistudio.google.com/apikey).",
                    "2. Copy backend/.env.example to backend/.env.",
                    "3. Set GEMINI_API_KEY=your_actual_key in backend/.env and restart the backend server.",
                ],
            },
        ) from exc

    short_desc = redact_sensitive_info(result.transcript or "Voice recording")[:180]
    check_id = add_history_entry(
        check_type="voice",
        scam_category=result.scam_category,
        verdict=result.verdict,
        risk_level=result.risk_level,
        short_description=short_desc,
        summary=result.summary,
    )
    result.check_id = check_id
    return result
