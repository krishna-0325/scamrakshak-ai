"""Screenshot OCR + fraud analysis using Gemini Multimodal Vision."""

from __future__ import annotations

import io
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field
from google.genai import types

from models.schemas import (
    LanguageCode,
    RiskLevel,
    ScamAnalysisModelOutput,
    ScreenshotAnalysisResponse,
    VerdictType,
)
from safety.safety_rules import (
    CONFIDENCE_NOTES,
    SAFETY_DISCLAIMERS,
    apply_output_safety_rules,
    build_fallback_analysis,
    detect_already_victim,
    infer_scam_category,
)
from services.gemini_service import GeminiTransientError, gemini_service
from services.scam_detector import LANGUAGE_INSTRUCTIONS
from services.voice_service import build_voice_metadata

MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png"}


class ScreenshotModelOutput(BaseModel):
    extracted_text: str
    sufficient_evidence: bool
    evidence_note: str = Field(..., min_length=1)
    verdict: VerdictType
    risk_level: RiskLevel
    confidence: int = Field(..., ge=0, le=100)
    summary: str = Field(..., min_length=1)
    risk_signals: list[str]
    reasoning: str = Field(..., min_length=1)
    recommended_actions: list[str]
    spoken_response: str = Field(..., min_length=1)


SCREENSHOT_SYSTEM_INSTRUCTION = """You are ScamRakshak AI's visual screenshot fraud analyzer for Indian citizens.

Given a screenshot of an SMS, WhatsApp chat, email, payment request, or phone notification:
1. Extract all readable text accurately into `extracted_text`. If no text is legible or the image is blank/unrelated, state that clearly.
2. Decide `sufficient_evidence` (true/false):
   - Set `sufficient_evidence = false` if the screenshot is blurry, heavily cropped, missing key context, shows only an innocent greeting without details, or contains no readable message. Explain why in `evidence_note` and use verdict `NOT_SURE` (or `NO_OBVIOUS_WARNING_SIGNS` if clearly benign info).
3. Analyze the screenshot carefully for:
   - Threatening language or fear tactics
   - Artificial urgency ("within 2 hours", "account blocked tonight")
   - Suspicious payment requests, QR codes, or UPI collect links
   - OTP, PIN, CVV, or KYC update demands
   - Fake authority claims (Bank, RBI, Police, CBI, TRAI, Courier, Electricity board)
   - Suspicious URLs, shortened links, or APK install prompts
4. Never confidently claim a message is "100% safe". Even if `NO_OBVIOUS_WARNING_SIGNS`, remind the user to stay cautious.
5. Never ask for OTP, PIN, CVV, or passwords.
"""


def validate_and_normalize_image(image_bytes: bytes, content_type: str | None) -> tuple[bytes, str]:
    if not image_bytes:
        raise ValueError("Uploaded file is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise ValueError("Image size exceeds the 8 MB limit.")
    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES and content_type.lower() != "application/octet-stream":
        raise ValueError("Unsupported file type. Please upload a JPG, JPEG, or PNG screenshot.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(image_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in {"JPEG", "PNG"}:
                raise ValueError("Only JPG, JPEG, and PNG screenshots are supported.")
            mime_type = "image/png" if fmt == "PNG" else "image/jpeg"
            return image_bytes, mime_type
    except UnidentifiedImageError as exc:
        raise ValueError("Could not read image file. Please upload a valid JPG or PNG screenshot.") from exc


def analyze_screenshot(
    image_bytes: bytes,
    content_type: str | None,
    language: LanguageCode = "en",
) -> ScreenshotAnalysisResponse:
    normalized_bytes, mime_type = validate_and_normalize_image(image_bytes, content_type)
    lang_note = LANGUAGE_INSTRUCTIONS[language]

    prompt = (
        f"Language preference for summary, reasoning, evidence_note, recommended_actions, and spoken_response: {language}. {lang_note}\n"
        "Extract the text from this screenshot and evaluate it for digital fraud patterns common in India."
    )

    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_bytes(data=normalized_bytes, mime_type=mime_type),
                types.Part.from_text(text=prompt),
            ],
        )
    ]

    is_fallback = False
    try:
        model_out = gemini_service.generate_structured_json(
            system_instruction=SCREENSHOT_SYSTEM_INSTRUCTION,
            contents=contents,
            response_schema=ScreenshotModelOutput,
            temperature=0.1,
        )
        extracted_text = model_out.extracted_text.strip()
        sufficient_evidence = model_out.sufficient_evidence
        evidence_note = model_out.evidence_note.strip()
        already_victim = detect_already_victim(extracted_text)

        safe_analysis = apply_output_safety_rules(
            output=ScamAnalysisModelOutput(
                verdict=model_out.verdict,
                risk_level=model_out.risk_level,
                confidence=model_out.confidence,
                summary=model_out.summary,
                risk_signals=model_out.risk_signals,
                reasoning=model_out.reasoning,
                recommended_actions=model_out.recommended_actions,
                spoken_response=model_out.spoken_response,
                follow_up_question=None,
            ),
            follow_up_count=2,
            language=language,
            already_victim=already_victim,
        )
    except GeminiTransientError as exc:
        is_fallback = True
        extracted_text = ""
        sufficient_evidence = False
        evidence_note = "Could not extract screenshot text due to a temporary AI service issue."
        already_victim = False
        safe_analysis = build_fallback_analysis(language=language, reason=str(exc), already_victim=False)

    scam_category = infer_scam_category(extracted_text, safe_analysis.risk_signals)
    voice_meta = build_voice_metadata(language, safe_analysis.spoken_response)

    return ScreenshotAnalysisResponse(
        extracted_text=extracted_text or "(No readable text detected in screenshot)",
        sufficient_evidence=sufficient_evidence,
        evidence_note=evidence_note,
        scam_category=scam_category,
        verdict=safe_analysis.verdict,
        risk_level=safe_analysis.risk_level,
        confidence=safe_analysis.confidence,
        summary=safe_analysis.summary,
        risk_signals=safe_analysis.risk_signals,
        reasoning=safe_analysis.reasoning,
        recommended_actions=safe_analysis.recommended_actions,
        spoken_response=safe_analysis.spoken_response,
        follow_up_question=None,
        already_victim=already_victim,
        safety_disclaimer=SAFETY_DISCLAIMERS[language],
        confidence_note=CONFIDENCE_NOTES[language],
        is_fallback=is_fallback,
        voice_metadata=voice_meta,
    )
