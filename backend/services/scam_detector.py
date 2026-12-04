"""Scam detection prompt engineering, multi-turn analysis, and safety post-processing."""

from __future__ import annotations

from google.genai import types

from models.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    LanguageCode,
    ScamAnalysisModelOutput,
)
from pydantic import BaseModel, Field
from safety.safety_rules import (
    CONFIDENCE_NOTES,
    SAFETY_DISCLAIMERS,
    apply_output_safety_rules,
    build_fallback_analysis,
    detect_already_victim,
    infer_scam_category,
)
from services.gemini_service import GeminiTransientError, gemini_service
from services.voice_service import build_voice_metadata


LANGUAGE_INSTRUCTIONS: dict[LanguageCode, str] = {
    "en": (
        "Respond in warm, respectful, simple Indian English for citizens aged 50-65. "
        "Avoid technical jargon. Keep sentences short and clear for voice playback. "
        "Write ALL fields (summary, risk_signals, reasoning, recommended_actions, spoken_response, follow_up_question) in English."
    ),
    "hi": (
        "Respond in warm, respectful, everyday Hindi (Devanagari script, addressing the user respectfully as 'आप') for Indian senior citizens aged 50-65. "
        "Avoid heavy technical terms (explain OTP as गुप्त कोड, phishing link as नकली लिंक). "
        "Write ALL fields (summary, risk_signals, reasoning, recommended_actions, spoken_response, follow_up_question) in natural Hindi so text-to-speech sounds warm and reassuring."
    ),
    "hinglish": (
        "Respond in natural, respectful Hinglish (Roman script mixing everyday Hindi and simple English, addressing the user as 'Aap', e.g., 'Yeh ek fake bank KYC scam hai. Aap bilkul ghabrayein nahi aur OTP share na karein.'). "
        "Write ALL fields (summary, risk_signals, reasoning, recommended_actions, spoken_response, follow_up_question) in clear Hinglish easy to read and listen to for Indian citizens aged 50-65."
    ),
}

SCAM_SYSTEM_INSTRUCTION = """You are ScamRakshak AI, a calm, trustworthy digital fraud prevention assistant for Indian citizens, especially senior citizens aged 50-65.

Analyze suspicious phone calls, SMS/WhatsApp messages, payment requests, links, or situations described by the user.

Check carefully for these 10 Indian fraud patterns:
1. Urgency and fear/threats ("account blocked today", "electricity cut tonight", "legal action in 2 hours")
2. Authority impersonation (fake bank staff, RBI, TRAI, Police, CBI, ED, Narcotics, Customs, Income Tax)
3. OTP, PIN, CVV, MPIN, password, or full card/account credential requests
4. Suspicious money transfers, UPI collect requests, QR code scans to "receive" money, or refund traps
5. Fake KYC / PAN / Aadhaar update threats
6. "Digital arrest" threats (fake video/voice call claiming arrest warrant or illegal parcel, demanding bail/verification deposit)
7. Suspicious URLs, shortened links, lookalike bank domains, or APK download links
8. Unusual payment demands (gift cards, courier customs fees, lottery processing fees, advance tax for prize)
9. Requests to install remote-access or unknown apps (AnyDesk, TeamViewer, QuickSupport, .apk files)
10. Social engineering tactics (isolation/"don't tell family", fake relative emergency, guaranteed-return stock/investment tips)

Verdict rules:
- "SCAM" (risk_level "HIGH"): clear scam signals exist (OTP request, digital arrest, urgent KYC block threat, fake courier fee link, fraudulent transfer).
- "SUSPICIOUS" (risk_level "MEDIUM"): warning signs exist but intent isn't 100% certain.
- "NOT_SURE" (risk_level "UNKNOWN"): information is too vague or brief to judge.
- "NO_OBVIOUS_WARNING_SIGNS" (risk_level "LOW"): ONLY when no scam signs appear in what was shared—AND remind the user this is NOT a guarantee of safety. Never declare anything "100% safe".

Explainability & Action rules:
- `risk_signals`: Each item MUST briefly explain BOTH the detected cue AND why scammers use it (e.g., "Account block urgency — scammers create panic so you act before checking with your bank"). Leave empty list if none.
- `recommended_actions`: 2-4 crisp, practical, senior-friendly steps (e.g., hang up, never share OTP/PIN, call official bank number or 1930).
- `spoken_response`: 2-3 calm, reassuring spoken sentences giving the verdict and the #1 protective action immediately.
- `follow_up_question`: Ask at most ONE short, helpful clarifying question ONLY if info is insufficient (e.g., "My bank balance has been credited"). Set to null if already SCAM/SUSPICIOUS or if follow_up_count >= 2. NEVER ask for OTP, PIN, CVV, passwords, or full card/bank numbers.
- Return STRICT JSON matching the schema. `confidence` is an integer 0-100 pattern-match indicator (not a scientific probability).
"""


def _build_conversation_contents(request: AnalyzeRequest) -> list[types.Content]:
    contents: list[types.Content] = []
    for turn in request.conversation_history[-8:]:
        role = "model" if turn.role == "assistant" else "user"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=turn.content)],
            )
        )

    lang_note = LANGUAGE_INSTRUCTIONS[request.language]
    follow_up_note = (
        f"Previous follow-up questions already asked in this session: {request.follow_up_count}. "
        + ("Do NOT ask another follow-up question (set follow_up_question to null)." if request.follow_up_count >= 2 else "Ask a follow-up question only if genuinely needed.")
    )

    prompt = (
        f"Language preference: {request.language}. {lang_note}\n"
        f"{follow_up_note}\n\n"
        f"User's description ({request.source}):\n\"\"\"\n{request.transcript}\n\"\"\""
    )
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=prompt)]))
    return contents


def analyze_scam_text(request: AnalyzeRequest) -> AnalyzeResponse:
    """Analyze voice/text input using Gemini and enforce safety guardrails."""
    combined_user_text = " ".join(
        [t.content for t in request.conversation_history if t.role == "user"] + [request.transcript]
    )
    already_victim = detect_already_victim(combined_user_text)
    is_fallback = False

    try:
        contents = _build_conversation_contents(request)
        raw_result = gemini_service.generate_structured_json(
            system_instruction=SCAM_SYSTEM_INSTRUCTION,
            contents=contents,
            response_schema=ScamAnalysisModelOutput,
            temperature=0.15,
        )
        safe_result = apply_output_safety_rules(
            output=raw_result,
            follow_up_count=request.follow_up_count,
            language=request.language,
            already_victim=already_victim,
        )
    except GeminiTransientError as exc:
        is_fallback = True
        safe_result = build_fallback_analysis(
            language=request.language,
            reason=str(exc),
            already_victim=already_victim,
        )

    scam_category = infer_scam_category(combined_user_text, safe_result.risk_signals)
    voice_meta = build_voice_metadata(request.language, safe_result.spoken_response)

    return AnalyzeResponse(
        transcript=request.transcript,
        verdict=safe_result.verdict,
        risk_level=safe_result.risk_level,
        confidence=safe_result.confidence,
        summary=safe_result.summary,
        risk_signals=safe_result.risk_signals,
        reasoning=safe_result.reasoning,
        recommended_actions=safe_result.recommended_actions,
        spoken_response=safe_result.spoken_response,
        follow_up_question=safe_result.follow_up_question,
        scam_category=scam_category,
        already_victim=already_victim,
        safety_disclaimer=SAFETY_DISCLAIMERS[request.language],
        confidence_note=CONFIDENCE_NOTES[request.language],
        is_fallback=is_fallback,
        voice_metadata=voice_meta,
    )


class AudioScamModelOutput(ScamAnalysisModelOutput):
    """Structured schema when Gemini transcribes and analyzes recorded audio."""

    transcript: str = Field(..., min_length=1)


def analyze_scam_audio(
    audio_bytes: bytes,
    mime_type: str,
    language: LanguageCode = "en",
    follow_up_count: int = 0,
) -> AnalyzeResponse:
    """Transcribe and analyze recorded voice audio using Gemini multimodal input."""
    if not audio_bytes:
        raise ValueError("Recorded audio is empty. Please speak clearly and try again.")
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise ValueError("Audio recording exceeds 10 MB limit.")

    lang_note = LANGUAGE_INSTRUCTIONS[language]
    prompt = (
        f"Language preference: {language}. {lang_note}\n"
        f"Previous follow-up questions already asked: {follow_up_count}.\n"
        "First, accurately transcribe what the user said in the audio into `transcript` "
        "(in the language/script they spoke, e.g. English, Hindi Devanagari, or Hinglish). "
        "Then analyze that spoken description for Indian digital scam patterns and fill all JSON fields."
    )

    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                types.Part.from_text(text=prompt),
            ],
        )
    ]

    is_fallback = False
    transcript = "(Audio recording)"
    try:
        raw_result = gemini_service.generate_structured_json(
            system_instruction=SCAM_SYSTEM_INSTRUCTION,
            contents=contents,
            response_schema=AudioScamModelOutput,
            temperature=0.15,
        )
        transcript = raw_result.transcript.strip()
        already_victim = detect_already_victim(transcript)
        safe_result = apply_output_safety_rules(
            output=ScamAnalysisModelOutput(
                verdict=raw_result.verdict,
                risk_level=raw_result.risk_level,
                confidence=raw_result.confidence,
                summary=raw_result.summary,
                risk_signals=raw_result.risk_signals,
                reasoning=raw_result.reasoning,
                recommended_actions=raw_result.recommended_actions,
                spoken_response=raw_result.spoken_response,
                follow_up_question=raw_result.follow_up_question,
            ),
            follow_up_count=follow_up_count,
            language=language,
            already_victim=already_victim,
        )
    except GeminiTransientError as exc:
        is_fallback = True
        already_victim = False
        safe_result = build_fallback_analysis(
            language=language,
            reason=str(exc),
            already_victim=False,
        )

    scam_category = infer_scam_category(transcript, safe_result.risk_signals)
    voice_meta = build_voice_metadata(language, safe_result.spoken_response)

    return AnalyzeResponse(
        transcript=transcript,
        verdict=safe_result.verdict,
        risk_level=safe_result.risk_level,
        confidence=safe_result.confidence,
        summary=safe_result.summary,
        risk_signals=safe_result.risk_signals,
        reasoning=safe_result.reasoning,
        recommended_actions=safe_result.recommended_actions,
        spoken_response=safe_result.spoken_response,
        follow_up_question=safe_result.follow_up_question,
        scam_category=scam_category,
        already_victim=already_victim,
        safety_disclaimer=SAFETY_DISCLAIMERS[language],
        confidence_note=CONFIDENCE_NOTES[language],
        is_fallback=is_fallback,
        voice_metadata=voice_meta,
    )
