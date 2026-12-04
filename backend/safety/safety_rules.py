"""Safety rules, credential protection, and output guardrails for ScamRakshak AI."""

from __future__ import annotations

import re
from models.schemas import LanguageCode, ScamAnalysisModelOutput


SAFETY_DISCLAIMERS: dict[LanguageCode, str] = {
    "en": (
        "Safety Note: ScamRakshak AI helps spot common fraud patterns, but no tool can guarantee 100% safety. "
        "Never share OTP, PIN, CVV, or passwords. When in doubt, call your bank's official number or dial 1930."
    ),
    "hi": (
        "सुरक्षा सूचना: ScamRakshak AI धोखाधड़ी के सामान्य संकेतों को पहचानने में मदद करता है, लेकिन यह 100% सुरक्षा की गारंटी नहीं है। "
        "कभी भी OTP, PIN, CVV या पासवर्ड साझा न करें। संदेह होने पर बैंक के आधिकारिक नंबर पर कॉल करें या 1930 डायल करें।"
    ),
    "hinglish": (
        "Safety Note: ScamRakshak AI common fraud patterns pehchanne mein madad karta hai, lekin ye 100% safety ki guarantee nahi hai. "
        "Kabhi bhi OTP, PIN, CVV ya password share na karein. Doubt ho toh bank ke official number par call karein ya 1930 dial karein."
    ),
}

CONFIDENCE_NOTES: dict[LanguageCode, str] = {
    "en": "Heuristic AI pattern indicator (0-100), not a scientifically calibrated probability.",
    "hi": "यह AI पैटर्न-मिलान संकेतक (0-100) है, कोई वैज्ञानिक रूप से प्रमाणित प्रायिकता नहीं।",
    "hinglish": "Ye AI pattern indicator (0-100) hai, koi scientific probability nahi hai.",
}

NON_GUARANTEE_SUFFIX: dict[LanguageCode, str] = {
    "en": " Please note: No obvious warning signs were spotted in what you shared, but this is not a guarantee of safety—stay cautious and verify independently.",
    "hi": " कृपया ध्यान दें: साझा की गई जानकारी में स्पष्ट चेतावनी संकेत नहीं मिले, लेकिन यह सुरक्षा की गारंटी नहीं है—सतर्क रहें और अलग से जांच करें।",
    "hinglish": " Dhyan dein: Jo aapne bataya usmein koi obvious warning sign nahi dikha, par ye safety ki guarantee nahi hai—hamesha alag se verify karein.",
}

VICTIM_PATTERNS = [
    r"\balready\s+(?:paid|sent|transferred|lost|shared|given)\b",
    r"\btransferred\s+(?:money|amount|rs|rupees|funds)\b",
    r"\bmoney\s+(?:has\s+been\s+)?(?:deducted|debited|lost|stolen|gone)\b",
    r"\bfraudulent\s+upi\b",
    r"\blost\s+money\b",
    r"\bpaise\s+(?:kat|chale|bhej|de|lut)\s*(?:gaye|diye|diya|gaya)\b",
    r"\bpaisa\s+(?:kat|chala|bhej|de)\s*(?:gaya|diya)\b",
    r"\btransfer\s+kar\s+diya\b",
    r"\bbhej\s+diye\b",
    r"\bपैसे\s+(?:कट|चले|भेज|दे)\s*(?:गए|दिए|दिया)\b",
    r"\bठगी\s+हो\s+गई\b",
]

SENSITIVE_REQUEST_PATTERNS = [
    r"\b(?:share|tell|send|enter|provide|give)\s+(?:your\s+)?(?:otp|pin|cvv|password|mpin|upi\s*pin|card\s*number|account\s*number)\b",
    r"\bwhat\s+is\s+your\s+(?:otp|pin|cvv|password|mpin)\b",
]


def detect_already_victim(text: str) -> bool:
    """Detect whether the user appears to have already lost or transferred money."""
    normalized = (text or "").lower()
    return any(re.search(pattern, normalized) for pattern in VICTIM_PATTERNS)


def redact_sensitive_info(text: str) -> str:
    """Redact potential OTPs, long card/account numbers before storing short descriptions in SQLite."""
    if not text:
        return ""
    # Redact 12-19 digit card/account numbers
    redacted = re.sub(r"\b\d{12,19}\b", "[REDACTED_NUMBER]", text)
    # Redact explicit 4-8 digit OTP/PIN mentions
    redacted = re.sub(
        r"(?i)\b(otp|pin|cvv|mpin)\s*(?:is|:|=|-)?\s*\d{3,8}\b",
        r"\1 [REDACTED]",
        redacted,
    )
    return redacted.strip()


def _has_keyword(text: str, keywords: list[str]) -> bool:
    for kw in keywords:
        if kw.startswith("re:"):
            if re.search(kw[3:], text):
                return True
        elif kw in text:
            return True
    return False


def infer_scam_category(text: str, signals: list[str] | None = None) -> str:
    """Infer a human-friendly Indian fraud category for display and history."""
    combined = f"{text} {' '.join(signals or [])}".lower()
    if _has_keyword(combined, ["digital arrest", "डिजिटल अरेस्ट", r"re:\bcbi\b", r"re:\bed\b", "enforcement directorate", "police", "पुलिस", "सीबीआई", "narcotics", r"re:\btrai\b", r"re:\barrest\b"]):
        return "Digital Arrest / Authority Impersonation"
    if _has_keyword(combined, ["courier", "parcel", "fedex", "india post", "delivery", "customs fee", "customs duty", "कूरियर", "पार्सल", "कस्टम्स"]):
        return "Fake Courier / Delivery Scam"
    if _has_keyword(combined, ["customs"]):
        return "Digital Arrest / Authority Impersonation"
    if _has_keyword(combined, [r"re:\bkyc\b", r"re:\bpan\b", "aadhaar", "आधार", "account blocked", "account suspend", "kyc is suspended", r"re:\bbank\b", "बैंक", "केवाईसी"]):
        return "Fake Bank / KYC Scam"
    if _has_keyword(combined, [r"re:\botp\b", r"re:\bpin\b", r"re:\bcvv\b", r"re:\bmpin\b", "ओटीपी"]):
        return "OTP / Credential Theft"
    if _has_keyword(combined, [r"re:\bupi\b", r"re:\bqr\b", "collect request", "gpay", "phonepe", "paytm", "यूपीआई"]):
        return "UPI / Payment Fraud"
    if _has_keyword(combined, ["lottery", "prize", "jackpot", "winner", r"re:\bkbc\b", "reward", "लॉटरी", "इनाम"]):
        return "Lottery / Prize Scam"
    if _has_keyword(combined, ["investment", "trading", "stock", "crypto", "double money", "guaranteed return", "निवेश"]):
        return "Investment / Trading Fraud"
    if _has_keyword(combined, ["http", "link", r"re:\bapk\b", "anydesk", "teamviewer", "quicksupport", "download", "लिंक"]):
        return "Phishing Link / Remote Access App"
    if detect_already_victim(combined):
        return "Reported Financial Fraud"
    return "General Digital Safety Check"


def _contains_sensitive_prompt(text: str | None) -> bool:
    if not text:
        return False
    lowered = text.lower()
    return any(re.search(pat, lowered) for pat in SENSITIVE_REQUEST_PATTERNS)


def apply_output_safety_rules(
    output: ScamAnalysisModelOutput,
    follow_up_count: int,
    language: LanguageCode,
    already_victim: bool,
) -> ScamAnalysisModelOutput:
    """Validate and enforce safety invariants on model output."""
    summary = output.summary.strip()
    spoken = output.spoken_response.strip()
    actions = [a.strip() for a in output.recommended_actions if a and a.strip()]
    signals = [s.strip() for s in output.risk_signals if s and s.strip()]
    follow_up = output.follow_up_question.strip() if output.follow_up_question else None

    # Rule 1: Never confidently declare a message safe
    if output.verdict == "NO_OBVIOUS_WARNING_SIGNS":
        if "guarantee" not in summary.lower() and "गारंटी" not in summary:
            summary = f"{summary}{NON_GUARANTEE_SUFFIX[language]}"
        if "guarantee" not in spoken.lower() and "गारंटी" not in spoken:
            spoken = f"{spoken}{NON_GUARANTEE_SUFFIX[language]}"

    # Rule 2: Limit follow-up questions to at most 2 in a conversation
    if follow_up_count >= 2:
        follow_up = None

    # Rule 3: Never ask the user for OTP, PIN, CVV, passwords, or full card numbers
    if _contains_sensitive_prompt(follow_up):
        follow_up = None

    safe_actions = [a for a in actions if not _contains_sensitive_prompt(a)]
    if not safe_actions:
        if language == "hi":
            safe_actions = [
                "किसी के साथ OTP, PIN, CVV या पासवर्ड साझा न करें।",
                "बैंक या संस्था के आधिकारिक नंबर पर खुद कॉल करके जांच करें।",
            ]
        elif language == "hinglish":
            safe_actions = [
                "Kisi ke saath OTP, PIN, CVV ya password share na karein.",
                "Bank ya organization ke official number par khud call karke verify karein.",
            ]
        else:
            safe_actions = [
                "Never share your OTP, PIN, CVV, or password with anyone.",
                "Verify independently using your bank or organization's official website or helpline.",
            ]

    # Rule 4: If user already lost money, ensure 1930 helpline is first action
    if already_victim:
        urgent_line = {
            "en": "Call 1930 (National Cyber Crime Helpline) immediately and report on cybercrime.gov.in.",
            "hi": "तुरंत 1930 (राष्ट्रीय साइबर क्राइम हेल्पलाइन) पर कॉल करें और cybercrime.gov.in पर रिपोर्ट करें।",
            "hinglish": "Turant 1930 (National Cyber Crime Helpline) par call karein aur cybercrime.gov.in par report karein.",
        }[language]
        if not any("1930" in a for a in safe_actions):
            safe_actions.insert(0, urgent_line)

    # Rule 5: Keep risk_level consistent with SCAM verdict
    risk_level = output.risk_level
    if output.verdict == "SCAM" and risk_level not in ("HIGH", "MEDIUM"):
        risk_level = "HIGH"

    confidence = max(0, min(100, int(output.confidence)))

    return ScamAnalysisModelOutput(
        verdict=output.verdict,
        risk_level=risk_level,
        confidence=confidence,
        summary=summary,
        risk_signals=signals,
        reasoning=output.reasoning.strip(),
        recommended_actions=safe_actions,
        spoken_response=spoken,
        follow_up_question=follow_up,
    )


def build_fallback_analysis(language: LanguageCode, reason: str, already_victim: bool = False) -> ScamAnalysisModelOutput:
    """Honest fallback when AI service fails transiently after retries."""
    if language == "hi":
        summary = (
            "क्षमा करें, अभी AI विश्लेषण सेवा से संपर्क नहीं हो सका। "
            "सुरक्षा के लिए, इस कॉल या संदेश को संदिग्ध मानें और कोई पैसे या OTP साझा न करें।"
        )
        actions = [
            "तुरंत कॉल काट दें या संदिग्ध लिंक पर क्लिक न करें।",
            "OTP, PIN, CVV या बैंक जानकारी किसी को न दें।",
            "यदि पैसे कट गए हैं तो तुरंत 1930 पर कॉल करें।",
        ]
        spoken = (
            "माफ़ कीजिए, अभी तकनीकी समस्या के कारण पूरी जांच नहीं हो पाई। "
            "कृपया सावधान रहें, किसी को OTP या पैसे न भेजें। जरूरत हो तो 1930 पर कॉल करें।"
        )
    elif language == "hinglish":
        summary = (
            "Maaf kijiye, abhi AI service se connect nahi ho paya. "
            "Safety ke liye is call ya message ko cautious hokar dekhein aur koi OTP ya paise share na karein."
        )
        actions = [
            "Call disconnect karein aur kisi unknown link par click na karein.",
            "OTP, PIN, CVV ya bank details kisi ko na batayein.",
            "Agar paise kat gaye hain toh turant 1930 par call karein.",
        ]
        spoken = (
            "Maaf kijiye, abhi technical issue ki wajah se AI check complete nahi ho paya. "
            "Please cautious rahein, kisi ko OTP ya paise na bhejein, aur zaroorat ho toh 1930 par call karein."
        )
    else:
        summary = (
            "Our AI analysis service could not be reached right now. "
            "To stay safe, treat unexpected calls or urgent payment/OTP requests with caution and verify independently."
        )
        actions = [
            "Do not share any OTP, PIN, CVV, or password.",
            "Do not click unknown links or transfer money under urgency.",
            "If you have already lost money, call 1930 immediately or visit cybercrime.gov.in.",
        ]
        spoken = (
            "I could not complete the AI check right now due to a temporary service issue. "
            "Please stay cautious, do not share any OTP or send money, and call 1930 if you need urgent help."
        )

    return apply_output_safety_rules(
        ScamAnalysisModelOutput(
            verdict="NOT_SURE",
            risk_level="UNKNOWN",
            confidence=0,
            summary=summary,
            risk_signals=[f"Temporary AI service fallback ({reason})"],
            reasoning="Automated safety fallback returned because the AI model did not respond with valid output.",
            recommended_actions=actions,
            spoken_response=spoken,
            follow_up_question=None,
        ),
        follow_up_count=2,
        language=language,
        already_victim=already_victim,
    )
