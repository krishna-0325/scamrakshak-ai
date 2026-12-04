"""Screenshot OCR & scam analysis route: POST /api/analyze-screenshot."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from database import add_history_entry
from models.schemas import LanguageCode, ScreenshotAnalysisResponse
from safety import redact_sensitive_info
from services import GeminiConfigError, analyze_screenshot

router = APIRouter(prefix="/api", tags=["Screenshot"])


@router.post("/analyze-screenshot", response_model=ScreenshotAnalysisResponse)
async def analyze_screenshot_endpoint(
    file: UploadFile = File(...),
    language: LanguageCode = Form("en"),
) -> ScreenshotAnalysisResponse:
    image_bytes = await file.read()
    try:
        result = analyze_screenshot(
            image_bytes=image_bytes,
            content_type=file.content_type,
            language=language,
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

    short_desc = redact_sensitive_info(result.extracted_text or file.filename or "Uploaded screenshot")[:180]
    check_id = add_history_entry(
        check_type="screenshot",
        scam_category=result.scam_category,
        verdict=result.verdict,
        risk_level=result.risk_level,
        short_description=short_desc,
        summary=result.summary,
    )
    result.check_id = check_id
    return result
