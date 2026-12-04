"""Emergency fraud assistance routes: POST /api/emergency, /api/emergency/voice-turn, /api/emergency/voice-audio-turn."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from database import add_history_entry
from models.incident_schema import (
    IncidentState,
    VoiceIncidentTurnRequest,
    VoiceIncidentTurnResponse,
)
from models.schemas import (
    ConversationTurn,
    EmergencyReportData,
    EmergencyRequest,
    EmergencyResponse,
    LanguageCode,
    UrgentActionItem,
)
from safety import redact_sensitive_info
from services import GeminiConfigError, GeminiTransientError
from services.conversation_manager import (
    process_voice_incident_audio_turn,
    process_voice_incident_turn,
)

router = APIRouter(prefix="/api", tags=["Emergency"])


def _build_urgent_actions(language: LanguageCode) -> list[UrgentActionItem]:
    if language == "hi":
        return [
            UrgentActionItem(
                title="1930 पर तुरंत कॉल करें",
                detail="राष्ट्रीय साइबर क्राइम हेल्पलाइन (24x7) — जितनी जल्दी कॉल करेंगे, पैसे फ्रीज होने की संभावना उतनी अधिक होगी।",
                action_label="1930 कॉल करें",
                action_href="tel:1930",
                priority=1,
            ),
            UrgentActionItem(
                title="cybercrime.gov.in पर रिपोर्ट दर्ज करें",
                detail="राष्ट्रीय साइबर क्राइम रिपोर्टिंग पोर्टल पर 'Report Cyber Crime' चुनकर वित्तीय धोखाधड़ी की शिकायत दर्ज करें।",
                action_label="cybercrime.gov.in खोलें",
                action_href="https://cybercrime.gov.in",
                priority=2,
            ),
            UrgentActionItem(
                title="अपने बैंक के आधिकारिक चैनल से संपर्क करें",
                detail="बैंक की आधिकारिक ऐप, पासबुक पर दिए नंबर या शाखा से तुरंत खाते/कार्ड/UPI को अस्थायी रूप से ब्लॉक कराएं।",
                action_label="आधिकारिक बैंक ऐप/शाखा से संपर्क करें",
                priority=3,
            ),
            UrgentActionItem(
                title="सभी सबूत सुरक्षित रखें",
                detail="SMS, WhatsApp चैट, कॉल लॉग, लेनदेन स्क्रीनशॉट और UTR/रेफरेंस नंबर न मिटाएं।",
                action_label="स्क्रीनशॉट सुरक्षित करें",
                priority=4,
            ),
        ]
    if language == "hinglish":
        return [
            UrgentActionItem(
                title="Turant 1930 par call karein",
                detail="National Cyber Crime Helpline (24x7) — jitni jaldi report karenge, fraud money freeze hone ka chance utna zyada hoga.",
                action_label="Call 1930",
                action_href="tel:1930",
                priority=1,
            ),
            UrgentActionItem(
                title="cybercrime.gov.in par complaint darj karein",
                detail="Official government portal par Financial Fraud complaint submit karein.",
                action_label="Open cybercrime.gov.in",
                action_href="https://cybercrime.gov.in",
                priority=2,
            ),
            UrgentActionItem(
                title="Apne bank ke official channel se contact karein",
                detail="Bank ki official app, passbook number ya branch se turant card, UPI ya account freeze/block karwayein.",
                action_label="Bank Helpline / Branch",
                priority=3,
            ),
            UrgentActionItem(
                title="Saare saboot (evidence) save rakhein",
                detail="SMS, WhatsApp messages, call recordings/logs aur payment screenshots delete na karein.",
                action_label="Save Screenshots & Logs",
                priority=4,
            ),
        ]
    return [
        UrgentActionItem(
            title="Call 1930 Immediately",
            detail="National Cyber Crime Helpline (24x7). Reporting within the first golden hours gives the highest chance of freezing stolen funds.",
            action_label="Call 1930",
            action_href="tel:1930",
            priority=1,
        ),
        UrgentActionItem(
            title="Report on cybercrime.gov.in",
            detail="File a formal financial fraud complaint on India's official National Cyber Crime Reporting Portal.",
            action_label="Visit cybercrime.gov.in",
            action_href="https://cybercrime.gov.in",
            priority=2,
        ),
        UrgentActionItem(
            title="Contact Your Bank via Official Channels",
            detail="Use only the phone number on your bank passbook, card back, or official bank website/app to freeze compromised UPI/cards/accounts.",
            action_label="Official Bank Support",
            priority=3,
        ),
        UrgentActionItem(
            title="Preserve All Evidence",
            detail="Save screenshots of SMS/WhatsApp chats, caller phone numbers, UPI IDs, and transaction alerts. Do not delete call logs.",
            action_label="Keep Evidence Safe",
            priority=4,
        ),
    ]


@router.post("/emergency", response_model=EmergencyResponse)
def emergency_report_endpoint(request: EmergencyRequest) -> EmergencyResponse:
    now_iso = datetime.now(timezone.utc).isoformat()
    report_id = f"SR-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    safe_ref = redact_sensitive_info(request.transaction_reference or "Not provided")
    safe_desc = redact_sensitive_info(request.description or "")

    summary = (
        f"Reported {request.fraud_type} involving {request.amount_lost} via {request.payment_method} "
        f"occurring around {request.incident_datetime}."
    )
    if safe_desc:
        summary = f"{summary} Details: {safe_desc}"

    reporting_steps = [
        "1. Dial 1930 immediately and share the incident date/time, amount, and transaction reference (if available).",
        "2. Submit an online complaint at https://cybercrime.gov.in under 'Report Cyber Crime' -> 'Financial Fraud' and save the acknowledgement number.",
        f"3. Contact your {request.payment_method} provider / bank through its official helpline or nearest branch to dispute the transaction and secure your account.",
        "4. Preserve all screenshots, SMS alerts, WhatsApp messages, caller phone numbers, and bank statements without editing or deleting them.",
        "5. Visit your nearest police station / cyber cell with a printout of this summary and your cybercrime.gov.in acknowledgement if requested.",
    ]

    safety_notice = (
        "CRITICAL REMINDER: Never share your OTP, ATM PIN, UPI PIN, CVV, internet banking password, or full card number "
        "with anyone—not even someone claiming to help recover your money."
    )

    report_data = EmergencyReportData(
        incident_summary=summary,
        timeline=request.incident_datetime,
        amount_involved=request.amount_lost,
        fraud_category=request.fraud_type,
        payment_method=request.payment_method,
        transaction_reference=safe_ref,
        suggested_reporting_steps=reporting_steps,
        safety_notice=safety_notice,
    )

    report_text = "\n".join(
        [
            "================================================================",
            "SCAMRAKSHAK AI - INCIDENT ASSISTANCE SUMMARY REPORT",
            "================================================================",
            f"Report Reference : {report_id}",
            f"Generated (UTC)  : {now_iso}",
            "",
            "1. INCIDENT SUMMARY",
            f"   {report_data.incident_summary}",
            "",
            "2. TIMELINE",
            f"   Approximate Date & Time : {report_data.timeline}",
            "",
            "3. FINANCIAL DETAILS",
            f"   Amount Involved         : {report_data.amount_involved}",
            f"   Fraud Category          : {report_data.fraud_category}",
            f"   Payment Method          : {report_data.payment_method}",
            f"   Transaction Reference   : {report_data.transaction_reference}",
            "",
            "4. SUGGESTED REPORTING STEPS",
            *[f"   {step}" for step in reporting_steps],
            "",
            "5. SAFETY NOTICE",
            f"   {safety_notice}",
            "================================================================",
        ]
    )

    history_id = add_history_entry(
        check_type="emergency",
        scam_category=request.fraud_type,
        verdict="SCAM",
        risk_level="HIGH",
        short_description=f"Emergency Report ({request.amount_lost} via {request.payment_method})",
        summary=summary,
    )

    return EmergencyResponse(
        report_id=report_id,
        created_at=now_iso,
        urgent_actions=_build_urgent_actions(request.language),
        report=report_data,
        report_text=report_text,
        history_id=history_id,
    )


@router.post("/emergency/voice-turn", response_model=VoiceIncidentTurnResponse)
def emergency_voice_turn_endpoint(
    request: VoiceIncidentTurnRequest,
) -> VoiceIncidentTurnResponse:
    try:
        return process_voice_incident_turn(request)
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
    except GeminiTransientError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Temporary AI extraction issue. Please try speaking again: {exc}",
        ) from exc


@router.post("/emergency/voice-audio-turn", response_model=VoiceIncidentTurnResponse)
async def emergency_voice_audio_turn_endpoint(
    file: UploadFile = File(...),
    language: LanguageCode = Form("en"),
    current_state_json: str = Form(""),
    conversation_history_json: str = Form("[]"),
    questions_asked_count: int = Form(0),
    asked_fields_json: str = Form("[]"),
    last_asked_field: str = Form(""),
    session_report_id: str = Form(""),
) -> VoiceIncidentTurnResponse:
    audio_bytes = await file.read()
    raw_type = (file.content_type or "audio/webm").split(";")[0].strip().lower()
    mime_type = "audio/webm" if raw_type == "video/webm" else raw_type

    try:
        current_state = (
            IncidentState.model_validate_json(current_state_json)
            if current_state_json.strip()
            else None
        )
        history_raw = json.loads(conversation_history_json or "[]")
        history = [ConversationTurn.model_validate(item) for item in history_raw]
        asked_fields = json.loads(asked_fields_json or "[]")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid conversation state payload: {exc}") from exc

    try:
        return process_voice_incident_audio_turn(
            audio_bytes=audio_bytes,
            mime_type=mime_type,
            language=language,
            current_state=current_state,
            conversation_history=history,
            questions_asked_count=max(0, min(5, questions_asked_count)),
            asked_fields=asked_fields if isinstance(asked_fields, list) else [],
            last_asked_field=last_asked_field.strip() or None,
            session_report_id=session_report_id.strip() or None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except GeminiConfigError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "GEMINI_NOT_CONFIGURED",
                "message": str(exc),
            },
        ) from exc
    except GeminiTransientError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Temporary AI audio extraction issue. Please try again: {exc}",
        ) from exc
