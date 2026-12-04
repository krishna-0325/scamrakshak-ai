"""Localized spoken response builders and safety filters for voice fraud reporting."""

from __future__ import annotations

import re
from models.schemas import LanguageCode


EMERGENCY_SPOKEN_INSTRUCTIONS: dict[LanguageCode, str] = {
    "en": "Please call 1930 immediately and inform your bank through its official contact channel.",
    "hi": "कृपया तुरंत 1930 पर कॉल करें और अपने बैंक को उसके आधिकारिक संपर्क नंबर से सूचित करें।",
    "hinglish": "Please turant 1930 par call karein aur apne bank ko uske official contact channel se inform karein.",
}

REPORT_READY_SPOKEN: dict[LanguageCode, str] = {
    "en": "Your digital fraud incident report is ready. You can download the PDF now and share it when calling 1930 or reporting on cybercrime.gov.in.",
    "hi": "आपकी डिजिटल धोखाधड़ी घटना रिपोर्ट तैयार है। आप अभी PDF डाउनलोड कर सकते हैं और 1930 पर कॉल या cybercrime.gov.in पर शिकायत करते समय इसका उपयोग कर सकते हैं।",
    "hinglish": "Aapki digital fraud incident report taiyaar hai. Aap abhi PDF download kar sakte hain aur 1930 par call ya cybercrime.gov.in par report karte waqt use kar sakte hain.",
}

SENSITIVE_QUESTION_REGEX = re.compile(
    r"\b(otp|pin|mpin|cvv|password|card\s*number|account\s*number)\b",
    re.IGNORECASE,
)


def sanitize_follow_up_question(question: str | None) -> str | None:
    """Ensure AI never asks for OTP, PIN, CVV, passwords, or full bank/card credentials."""
    if not question:
        return None
    cleaned = question.strip()
    if not cleaned:
        return None
    if SENSITIVE_QUESTION_REGEX.search(cleaned):
        return None
    return cleaned


def compose_turn_spoken_response(
    *,
    language: LanguageCode,
    acknowledgement: str,
    follow_up_question: str | None,
    include_emergency: bool,
    report_ready: bool,
) -> tuple[str, str | None]:
    """Compose clear, senior-friendly spoken response and optional emergency instruction."""
    emergency_line = EMERGENCY_SPOKEN_INSTRUCTIONS[language] if include_emergency else None

    if report_ready:
        parts = []
        if emergency_line:
            parts.append(emergency_line)
        if acknowledgement:
            parts.append(acknowledgement.strip())
        parts.append(REPORT_READY_SPOKEN[language])
        return " ".join(parts).strip(), emergency_line

    parts = []
    if emergency_line:
        parts.append(emergency_line)
    if acknowledgement:
        parts.append(acknowledgement.strip())
    if follow_up_question and follow_up_question.strip() not in (acknowledgement or ""):
        parts.append(follow_up_question.strip())

    return " ".join(parts).strip(), emergency_line
