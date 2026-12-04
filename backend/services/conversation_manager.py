"""Conversation state machine for voice-driven fraud incident reporting."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

from models.incident_schema import (
    GeminiExtractedIncident,
    GeminiIncidentTurnOutput,
    IncidentState,
    VoiceIncidentTurnRequest,
    VoiceIncidentTurnResponse,
)
from safety.safety_rules import detect_already_victim
from services.gemini_service import GeminiTransientError
from services.incident_extractor import (
    FIELD_QUESTIONS,
    _merge_states,
    extract_incident_audio_turn,
    extract_incident_turn,
)
from services.report_generator import build_fraud_report
from services.voice_response import (
    compose_turn_spoken_response,
    sanitize_follow_up_question,
)
from services.voice_service import build_voice_metadata

MAX_FOLLOWUP_QUESTIONS = 3
TRACKED_FIELDS = ["fraud_type", "amount_lost", "payment_method", "incident_date"]


def _calculate_progress(state: IncidentState) -> int:
    filled = 0
    for f in TRACKED_FIELDS:
        val = getattr(state, f, None)
        if val is not None and (not isinstance(val, str) or val.strip()):
            filled += 1
        elif f in (state.skipped_fields or []):
            filled += 1
    base = int((filled / len(TRACKED_FIELDS)) * 100)
    return max(15, min(100, base)) if (state.incident_description or filled > 0) else 0


def _pick_next_question(
    state: IncidentState,
    ai_question: str | None,
    ai_target_field: str | None,
    asked_fields: list[str],
    language,
) -> tuple[str | None, str | None]:
    safe_ai_q = sanitize_follow_up_question(ai_question)
    if safe_ai_q and ai_target_field and ai_target_field not in asked_fields and ai_target_field not in state.skipped_fields:
        return safe_ai_q, ai_target_field

    for field in state.missing_fields:
        if field not in asked_fields and field not in state.skipped_fields and field in FIELD_QUESTIONS:
            return FIELD_QUESTIONS[field][language], field

    if safe_ai_q and not ai_target_field:
        return safe_ai_q, None

    return None, None


def _finalize_turn(
    *,
    transcript: str | None,
    merged_state: IncidentState,
    ai_out,
    questions_asked_count: int,
    asked_fields: list[str],
    force_generate: bool,
    session_report_id: str | None,
    language,
) -> VoiceIncidentTurnResponse:
    next_q, next_target = _pick_next_question(
        state=merged_state,
        ai_question=ai_out.follow_up_question,
        ai_target_field=ai_out.follow_up_target_field,
        asked_fields=asked_fields,
        language=language,
    )

    has_core_facts = len(merged_state.missing_fields) == 0 and bool(
        merged_state.amount_lost is not None
        or merged_state.fraud_type
        or merged_state.incident_description
    )
    should_generate = (
        force_generate
        or ai_out.user_wants_report_now
        or has_core_facts
        or questions_asked_count >= MAX_FOLLOWUP_QUESTIONS
        or next_q is None
    )

    emergency_flag = bool(
        ai_out.needs_emergency_alert
        or detect_already_victim(transcript or "")
        or (merged_state.amount_lost is not None and merged_state.amount_lost > 0)
    )

    if should_generate:
        report = build_fraud_report(
            merged_state,
            report_id=session_report_id,
            save_to_history=session_report_id is None,
        )
        spoken, emergency_line = compose_turn_spoken_response(
            language=language,
            acknowledgement=ai_out.assistant_acknowledgement,
            follow_up_question=None,
            include_emergency=emergency_flag,
            report_ready=True,
        )
        return VoiceIncidentTurnResponse(
            state="REPORT_READY",
            user_transcript=transcript,
            incident_state=merged_state,
            assistant_message=ai_out.assistant_acknowledgement or report.spoken_summary,
            spoken_response=spoken,
            follow_up_question=None,
            follow_up_target_field=None,
            questions_asked_count=questions_asked_count,
            asked_fields=asked_fields,
            emergency_alert=emergency_flag,
            emergency_spoken_instruction=emergency_line,
            progress_percent=100,
            report=report,
            voice_metadata=build_voice_metadata(language, spoken),
        )

    new_asked_fields = list(asked_fields)
    if next_target and next_target not in new_asked_fields:
        new_asked_fields.append(next_target)

    spoken, emergency_line = compose_turn_spoken_response(
        language=language,
        acknowledgement=ai_out.assistant_acknowledgement,
        follow_up_question=next_q,
        include_emergency=emergency_flag,
        report_ready=False,
    )

    assistant_display = (
        f"{ai_out.assistant_acknowledgement.strip()} {next_q}".strip()
        if ai_out.assistant_acknowledgement
        else (next_q or "")
    )

    return VoiceIncidentTurnResponse(
        state="ASKING_FOLLOWUP",
        user_transcript=transcript,
        incident_state=merged_state,
        assistant_message=assistant_display,
        spoken_response=spoken,
        follow_up_question=next_q,
        follow_up_target_field=next_target,
        questions_asked_count=questions_asked_count + 1,
        asked_fields=new_asked_fields,
        emergency_alert=emergency_flag,
        emergency_spoken_instruction=emergency_line,
        progress_percent=_calculate_progress(merged_state),
        report=None,
        voice_metadata=build_voice_metadata(language, spoken),
    )


def _fallback_extract_turn(
    request: VoiceIncidentTurnRequest,
    base_state: IncidentState,
) -> tuple[IncidentState, GeminiIncidentTurnOutput]:
    """Deterministic fallback extractor used only when Gemini API has a transient 503/timeout."""
    txt = (request.transcript or "").strip()
    lower = txt.lower()

    amount = None
    amt_match = re.search(r"(\d[\d,]*(?:\.\d+)?)\s*(?:rs|inr|rupees|rupaye|रुपये)?", lower)
    if amt_match:
        try:
            parsed = float(amt_match.group(1).replace(",", ""))
            if parsed > 0:
                amount = parsed
        except ValueError:
            pass

    pay = None
    if "upi" in lower or "gpay" in lower or "phonepe" in lower or "paytm" in lower:
        pay = "UPI"
    elif "debit" in lower or "credit" in lower or "card" in lower:
        pay = "Card"
    elif "bank transfer" in lower or "neft" in lower or "imps" in lower:
        pay = "Bank Transfer"

    inc_date = None
    today = datetime.now(timezone.utc)
    if "yesterday" in lower or "kal" in lower or "कल" in lower:
        inc_date = (today - timedelta(days=1)).strftime("%Y-%m-%d")
    elif "today" in lower or "aaj" in lower or "आज" in lower:
        inc_date = today.strftime("%Y-%m-%d")
    elif "last week" in lower or "pichhle hafte" in lower or "पिछले हफ्ते" in lower or "approximate" in lower or "lagbhag" in lower:
        inc_date = "Approximately last week"

    skipped = list(base_state.skipped_fields or [])
    if request.skip_current and request.last_asked_field and request.last_asked_field not in skipped:
        skipped.append(request.last_asked_field)
    if ("don't remember" in lower or "yaad nahi" in lower) and "transaction" in lower:
        skipped.append("transaction_reference")

    extracted = GeminiExtractedIncident(
        incident_date=inc_date,
        incident_time=None,
        amount_lost=amount,
        currency="INR",
        fraud_type=None,
        communication_channel="Phone call" if ("call" in lower or "phone" in lower) else None,
        impersonated_organization=None,
        incident_description=txt or None,
        how_it_occurred=txt or None,
        what_victim_was_asked=None,
        payment_method=pay,
        transaction_reference=None,
        suspicious_phone=None,
        suspicious_link=None,
        actions_taken=[],
        bank_informed=None,
        helpline_1930_called=None,
        cybercrime_reported=None,
        additional_notes=None,
    )

    merged = _merge_states(
        previous=base_state,
        extracted=extracted,
        corrected_fields=["amount_lost"] if amount is not None and base_state.amount_lost is not None else [],
        skipped_fields=skipped,
        asked_fields=list(request.asked_fields),
        language=request.language,
    )

    ack = {
        "en": "I have noted those details.",
        "hi": "मैंने आपकी जानकारी नोट कर ली है।",
        "hinglish": "Maine aapki details note kar li hain.",
    }[request.language]

    ai_out = GeminiIncidentTurnOutput(
        extracted=extracted,
        skipped_fields=skipped,
        corrected_fields=[],
        needs_emergency_alert=detect_already_victim(txt) or (merged.amount_lost is not None and merged.amount_lost > 0),
        user_wants_report_now=request.force_generate,
        assistant_acknowledgement=ack,
        follow_up_question=None,
        follow_up_target_field=None,
        spoken_response=ack,
    )
    return merged, ai_out


def process_voice_incident_turn(request: VoiceIncidentTurnRequest) -> VoiceIncidentTurnResponse:
    """Process one voice/text turn in the fraud report state machine."""
    base_state = request.current_state or IncidentState(language=request.language)

    if not request.transcript and not request.skip_current and not request.force_generate:
        raise ValueError("Please speak or share what happened before submitting.")

    try:
        merged_state, ai_out = extract_incident_turn(
            transcript=request.transcript,
            language=request.language,
            current_state=base_state,
            conversation_history=request.conversation_history,
            questions_asked_count=request.questions_asked_count,
            asked_fields=request.asked_fields,
            last_asked_field=request.last_asked_field,
            skip_current=request.skip_current,
        )
    except GeminiTransientError:
        merged_state, ai_out = _fallback_extract_turn(request, base_state)

    return _finalize_turn(
        transcript=request.transcript,
        merged_state=merged_state,
        ai_out=ai_out,
        questions_asked_count=request.questions_asked_count,
        asked_fields=list(request.asked_fields),
        force_generate=request.force_generate,
        session_report_id=request.session_report_id,
        language=request.language,
    )


def process_voice_incident_audio_turn(
    *,
    audio_bytes: bytes,
    mime_type: str,
    language,
    current_state: IncidentState | None,
    conversation_history,
    questions_asked_count: int,
    asked_fields: list[str],
    last_asked_field: str | None,
    session_report_id: str | None,
) -> VoiceIncidentTurnResponse:
    base_state = current_state or IncidentState(language=language)
    transcript, merged_state, ai_out = extract_incident_audio_turn(
        audio_bytes=audio_bytes,
        mime_type=mime_type,
        language=language,
        current_state=base_state,
        conversation_history=conversation_history,
        questions_asked_count=questions_asked_count,
        asked_fields=asked_fields,
        last_asked_field=last_asked_field,
    )

    return _finalize_turn(
        transcript=transcript,
        merged_state=merged_state,
        ai_out=ai_out,
        questions_asked_count=questions_asked_count,
        asked_fields=list(asked_fields),
        force_generate=False,
        session_report_id=session_report_id,
        language=language,
    )
