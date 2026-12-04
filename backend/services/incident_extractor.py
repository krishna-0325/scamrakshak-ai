"""AI-powered incident extraction and state merging using existing Gemini service."""

from __future__ import annotations

from datetime import datetime, timezone
from google.genai import types

from models.incident_schema import (
    GeminiAudioIncidentTurnOutput,
    GeminiExtractedIncident,
    GeminiIncidentTurnOutput,
    IncidentState,
)
from models.schemas import ConversationTurn, LanguageCode
from safety.safety_rules import detect_already_victim, redact_sensitive_info
from services.gemini_service import gemini_service
from services.scam_detector import LANGUAGE_INSTRUCTIONS


ESSENTIAL_FIELDS = [
    "fraud_type",
    "amount_lost",
    "payment_method",
    "incident_date",
]

FIELD_QUESTIONS: dict[str, dict[LanguageCode, str]] = {
    "amount_lost": {
        "en": "How much money was lost or deducted?",
        "hi": "आपके लगभग कितने पैसे कटे या नुकसान हुआ?",
        "hinglish": "Aapke lagbhag kitne paise deduct hue the?",
    },
    "payment_method": {
        "en": "Was the payment made via UPI, debit card, credit card, or bank transfer?",
        "hi": "यह भुगतान UPI से हुआ था, डेबिट कार्ड से, या बैंक ट्रांसफर से?",
        "hinglish": "Yeh payment UPI se hui thi, debit card se, ya bank transfer se?",
    },
    "incident_date": {
        "en": "Did this happen today, yesterday, or around when?",
        "hi": "यह घटना आज हुई थी, कल हुई थी, या लगभग कब हुई थी?",
        "hinglish": "Yeh ghatna aaj hui thi, kal hui thi, ya lagbhag kab hui thi?",
    },
    "fraud_type": {
        "en": "What did the caller or message claim—like bank KYC, courier, police, or something else?",
        "hi": "कॉल करने वाले या संदेश में क्या कहा गया—जैसे बैंक KYC, कूरियर, पुलिस या कुछ और?",
        "hinglish": "Caller ya message ne kya bola tha—jaise bank KYC, courier, police ya kuch aur?",
    },
}


def _build_extraction_system_instruction() -> str:
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return f"""You are ScamRakshak AI's compassionate Voice Fraud Report Assistant helping Indian citizens (especially senior citizens aged 50-65) create an accurate Digital Fraud Incident Report simply by speaking.

Today's date (UTC) is {today_str}.

Your task on every turn:
1. Read the EXISTING incident state, conversation history, already asked fields, and the user's newest message.
2. Extract ONLY facts genuinely stated by the user into `extracted`:
   - `incident_date`: convert relative words ("today" -> {today_str}, "yesterday" -> yesterday's ISO date) OR preserve approximate phrases when exact date is unknown (e.g., "Approximately last week" / "Lagbhag pichhle hafte"). NEVER force an exact date if the user says they don't remember.
   - `incident_time`: extract time or approximate time of day (e.g., "Around 10:30 AM", "Morning"), or null if not mentioned.
   - `amount_lost`: numeric value in INR (e.g. "15,000 rupaye" or "pandrah hazaar" -> 15000.0; "twenty thousand" -> 20000.0; "10k" -> 10000.0).
   - `currency`: "INR" unless user states another currency.
   - `fraud_type`: concise clear category (e.g., "Fake bank KYC scam", "Digital arrest scam", "Fake courier fee scam") ONLY if the user described what happened; if user only named a payment method (e.g. "I lost 25,000 through UPI yesterday") without stating how/why the scam occurred, leave `fraud_type` as null so we ask what happened.
   - `communication_channel`: e.g., "Phone call", "WhatsApp", "SMS", "Email", "Website / Link".
   - `impersonated_organization`: e.g., "Bank", "SBI", "Cyber Police", "Courier Company", or null.
   - `incident_description`: concise 1-2 sentence factual summary combining what is known so far.
   - `how_it_occurred`: how the fraudster approached the victim and caused the loss.
   - `what_victim_was_asked`: what the fraudster asked the victim to do (e.g., "Click a KYC link and make a payment").
   - `payment_method`: e.g., "UPI", "Debit Card", "Credit Card", "Bank Transfer / NEFT / IMPS", "Wallet", or null.
   - `transaction_reference`: ONLY if voluntarily mentioned; otherwise null. NEVER invent a reference ID.
   - `suspicious_phone` / `suspicious_link`: ONLY if mentioned; otherwise null.
   - `actions_taken`: list of actions user says they already took (e.g., ["Called bank", "Reported on 1930"]).
   - `bank_informed`, `helpline_1930_called`, `cybercrime_reported`: true/false if stated, else null.
   - `additional_notes`: other helpful voluntary details, or null.

CRITICAL RULES:
- NEVER invent, guess, or fabricate missing fields. Leave unknown fields as null.
- CORRECTIONS: If the user corrects an earlier fact (e.g., "Amount 10,000 nahi, 15,000 tha" or "Actually it was twenty thousand, not fifteen thousand"), put the corrected field name in `corrected_fields` and put the new value in `extracted`.
- SKIPPING / DON'T REMEMBER: If the user says they don't remember or want to skip a detail (e.g., "I don't remember the transaction reference", "skip", "yaad nahi"), add that field name to `skipped_fields` and do NOT ask for it again.
- `needs_emergency_alert`: true if the user mentions losing money, money deducted, fraudulent transfer, or active financial loss.
- `user_wants_report_now`: true if user asks to generate/finish the report now.
- FOLLOW-UP QUESTIONS:
  - Ask ONLY ONE short, gentle, easy question at a time in `follow_up_question`, matching `follow_up_target_field`.
  - Prioritize ONLY missing essential details: `amount_lost`, `payment_method`, `incident_date`, `fraud_type`.
  - NEVER ask about a field already present in EXISTING state, already in `asked_fields`, or in `skipped_fields`.
  - NEVER ask for OTP, ATM/UPI PIN, CVV, passwords, or full bank account/card numbers.
  - If essential fields are already known (or questions_asked_count >= 3), set `follow_up_question` to null.
- Match the user's selected language in `assistant_acknowledgement`, `follow_up_question`, and `spoken_response`.
"""


def _clean_str(val: str | None) -> str | None:
    if val is None:
        return None
    cleaned = redact_sensitive_info(str(val).strip())
    if not cleaned or cleaned.lower() in {"null", "none", "n/a", "na"}:
        return None
    return cleaned


def _merge_states(
    previous: IncidentState,
    extracted: GeminiExtractedIncident,
    corrected_fields: list[str],
    skipped_fields: list[str],
    asked_fields: list[str],
    language: LanguageCode,
) -> IncidentState:
    merged = previous.model_copy(deep=True)
    merged.language = language
    corrected_set = {f.strip() for f in corrected_fields if f and f.strip()}

    str_fields = [
        "incident_date",
        "incident_time",
        "fraud_type",
        "communication_channel",
        "impersonated_organization",
        "incident_description",
        "how_it_occurred",
        "what_victim_was_asked",
        "payment_method",
        "transaction_reference",
        "suspicious_phone",
        "suspicious_link",
        "additional_notes",
    ]
    for field in str_fields:
        new_val = _clean_str(getattr(extracted, field, None))
        old_val = getattr(merged, field, None)
        if new_val is not None:
            # Always update narrative summaries or explicitly corrected fields or empty fields
            if old_val is None or field in corrected_set or field in {"incident_description", "how_it_occurred", "what_victim_was_asked", "additional_notes"}:
                setattr(merged, field, new_val)
            elif new_val != old_val and field in {"amount_lost", "payment_method", "incident_date", "fraud_type"}:
                # If user explicitly supplied a fresh value for an essential field, accept update
                setattr(merged, field, new_val)

    if extracted.amount_lost is not None and extracted.amount_lost > 0:
        if merged.amount_lost is None or "amount_lost" in corrected_set or extracted.amount_lost != merged.amount_lost:
            merged.amount_lost = float(extracted.amount_lost)

    if _clean_str(extracted.currency):
        merged.currency = _clean_str(extracted.currency) or "INR"

    for bool_field in ["bank_informed", "helpline_1930_called", "cybercrime_reported"]:
        val = getattr(extracted, bool_field, None)
        if val is not None:
            setattr(merged, bool_field, val)

    # Merge actions_taken without duplicates
    existing_actions = list(merged.actions_taken or [])
    for act in extracted.actions_taken or []:
        cleaned_act = _clean_str(act)
        if cleaned_act and cleaned_act not in existing_actions:
            existing_actions.append(cleaned_act)
    merged.actions_taken = existing_actions

    # Track skipped fields
    skipped_all = list(dict.fromkeys([*(merged.skipped_fields or []), *[s.strip() for s in skipped_fields if s and s.strip()]]))
    merged.skipped_fields = skipped_all

    # Compute remaining missing essential fields
    ignore = set(skipped_all) | set(asked_fields)
    missing: list[str] = []
    for f in ESSENTIAL_FIELDS:
        if f in ignore:
            continue
        val = getattr(merged, f, None)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(f)
    merged.missing_fields = missing
    return merged


def _build_turn_prompt(
    *,
    transcript: str,
    language: LanguageCode,
    current_state: IncidentState,
    conversation_history: list[ConversationTurn],
    questions_asked_count: int,
    asked_fields: list[str],
    last_asked_field: str | None,
    skip_current: bool,
) -> list[types.Content]:
    lang_note = LANGUAGE_INSTRUCTIONS[language]
    state_json = current_state.model_dump_json(indent=2)
    history_lines = "\n".join(
        f"{'User' if t.role == 'user' else 'Assistant'}: {t.content}"
        for t in conversation_history[-10:]
    )

    skip_note = ""
    if skip_current and last_asked_field:
        skip_note = f"User explicitly chose to SKIP '{last_asked_field}'. Add '{last_asked_field}' to skipped_fields and do NOT ask for it again.\n"

    prompt = (
        f"Language preference: {language}. {lang_note}\n"
        f"Questions already asked so far: {questions_asked_count} (maximum allowed is 3).\n"
        f"Fields already asked: {asked_fields}\n"
        f"Last asked field: {last_asked_field}\n"
        f"{skip_note}\n"
        f"EXISTING INCIDENT STATE:\n{state_json}\n\n"
        f"RECENT CONVERSATION:\n{history_lines or '(First user turn)'}\n\n"
        f"NEW USER MESSAGE:\n\"\"\"\n{transcript or '(User skipped question)'}\n\"\"\""
    )
    return [types.Content(role="user", parts=[types.Part.from_text(text=prompt)])]


def extract_incident_turn(
    *,
    transcript: str,
    language: LanguageCode,
    current_state: IncidentState,
    conversation_history: list[ConversationTurn],
    questions_asked_count: int,
    asked_fields: list[str],
    last_asked_field: str | None,
    skip_current: bool,
) -> tuple[IncidentState, GeminiIncidentTurnOutput]:
    contents = _build_turn_prompt(
        transcript=transcript,
        language=language,
        current_state=current_state,
        conversation_history=conversation_history,
        questions_asked_count=questions_asked_count,
        asked_fields=asked_fields,
        last_asked_field=last_asked_field,
        skip_current=skip_current,
    )
    ai_out = gemini_service.generate_structured_json(
        system_instruction=_build_extraction_system_instruction(),
        contents=contents,
        response_schema=GeminiIncidentTurnOutput,
        temperature=0.1,
        max_output_tokens=1100,
    )

    skipped = list(ai_out.skipped_fields or [])
    if skip_current and last_asked_field and last_asked_field not in skipped:
        skipped.append(last_asked_field)

    merged = _merge_states(
        previous=current_state,
        extracted=ai_out.extracted,
        corrected_fields=ai_out.corrected_fields or [],
        skipped_fields=skipped,
        asked_fields=asked_fields,
        language=language,
    )

    # Ensure already-victim detection also catches subtle money-loss phrases
    if detect_already_victim(transcript) or (merged.amount_lost is not None and merged.amount_lost > 0):
        ai_out.needs_emergency_alert = True

    return merged, ai_out


def extract_incident_audio_turn(
    *,
    audio_bytes: bytes,
    mime_type: str,
    language: LanguageCode,
    current_state: IncidentState,
    conversation_history: list[ConversationTurn],
    questions_asked_count: int,
    asked_fields: list[str],
    last_asked_field: str | None,
) -> tuple[str, IncidentState, GeminiIncidentTurnOutput]:
    if not audio_bytes:
        raise ValueError("Recorded audio is empty. Please speak clearly and try again.")
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise ValueError("Audio recording exceeds 10 MB limit.")

    lang_note = LANGUAGE_INSTRUCTIONS[language]
    state_json = current_state.model_dump_json(indent=2)
    history_lines = "\n".join(
        f"{'User' if t.role == 'user' else 'Assistant'}: {t.content}"
        for t in conversation_history[-10:]
    )

    prompt = (
        f"Language preference: {language}. {lang_note}\n"
        f"Questions already asked so far: {questions_asked_count} (maximum allowed is 3).\n"
        f"Fields already asked: {asked_fields}\n"
        f"Last asked field: {last_asked_field}\n\n"
        f"EXISTING INCIDENT STATE:\n{state_json}\n\n"
        f"RECENT CONVERSATION:\n{history_lines or '(First user turn)'}\n\n"
        "First, transcribe what the user said in the attached audio accurately into `user_transcript`. "
        "Then extract and update the incident details according to the instructions."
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

    ai_out = gemini_service.generate_structured_json(
        system_instruction=_build_extraction_system_instruction(),
        contents=contents,
        response_schema=GeminiAudioIncidentTurnOutput,
        temperature=0.1,
        max_output_tokens=1200,
    )

    transcript = redact_sensitive_info(ai_out.user_transcript.strip())
    merged = _merge_states(
        previous=current_state,
        extracted=ai_out.extracted,
        corrected_fields=ai_out.corrected_fields or [],
        skipped_fields=ai_out.skipped_fields or [],
        asked_fields=asked_fields,
        language=language,
    )
    if detect_already_victim(transcript) or (merged.amount_lost is not None and merged.amount_lost > 0):
        ai_out.needs_emergency_alert = True

    return transcript, merged, ai_out
