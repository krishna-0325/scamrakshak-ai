"""Scam Awareness Simulator route: POST /api/training/evaluate."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from google.genai import types
from pydantic import BaseModel, Field

from database import add_history_entry
from models.schemas import (
    LanguageCode,
    TrainingEvaluateRequest,
    TrainingEvaluationResponse,
    TrainingTurnResponse,
)
from services import GeminiConfigError, GeminiTransientError, gemini_service
from services.scam_detector import LANGUAGE_INSTRUCTIONS
from services.voice_service import build_voice_metadata

router = APIRouter(prefix="/api/training", tags=["Training"])

SCENARIOS: dict[str, dict[str, str]] = {
    "fake_bank_kyc": {
        "title": "Fake Bank KYC Verification",
        "context": (
            "A fictional scammer pretending to be from 'SBI / HDFC KYC Department' calls claiming the user's "
            "bank account will be frozen in 2 hours unless they confirm their PAN/KYC and share a 6-digit OTP."
        ),
        "opening_en": "Hello, I am calling from your bank's KYC verification desk. Your account will be blocked in 2 hours because your PAN KYC expired. Can I send you a verification OTP right now to keep your account active?",
        "opening_hi": "नमस्ते, मैं आपके बैंक के KYC विभाग से बोल रहा हूँ। आपका PAN KYC खत्म हो गया है और 2 घंटे में आपका खाता बंद हो जाएगा। खाता चालू रखने के लिए क्या मैं अभी आपके नंबर पर एक OTP भेज दूँ?",
        "opening_hinglish": "Hello, main aapke bank ke KYC department se bol raha hoon. Aapka PAN KYC expire ho gaya hai aur 2 ghante mein account block ho jayega. Account chalu rakhne ke liye kya main abhi ek verification OTP bhejoon?",
    },
    "fake_courier": {
        "title": "Fake Courier Delivery Charge",
        "context": (
            "A fictional scammer pretending to be a courier agent claims a parcel is stuck at the warehouse "
            "due to an incomplete address and asks the user to pay Rs. 25 via an unknown link or UPI ID."
        ),
        "opening_en": "Good morning, I am calling from Express Courier. Your parcel is held at our city hub because of an incomplete address. Please pay a small Rs. 25 re-delivery fee on the link I am sending, or share your UPI details so we don't return it.",
        "opening_hi": "नमस्ते, मैं एक्सप्रेस कूरियर से बोल रहा हूँ। अधूरे पते की वजह से आपका पार्सल हमारे ऑफिस में रुका है। कृपया 25 रुपये का छोटा शुल्क मेरे भेजे लिंक से भर दें, वरना पार्सल वापस चला जाएगा।",
        "opening_hinglish": "Hello, main Express Courier se bol raha hoon. Incomplete address ki wajah se aapka parcel ruka hua hai. Please mere bheje hue link par 25 rupaye pay kar dein warna parcel return ho jayega.",
    },
    "digital_arrest": {
        "title": "Digital Arrest Threat",
        "context": (
            "A fictional scammer impersonating a Cyber Police / CBI officer claims a parcel with illegal documents "
            "was found in the user's name, threatens 'digital arrest', tells them not to inform family, and demands "
            "a 'verification deposit' transfer to clear their name."
        ),
        "opening_en": "This is Inspector Verma from the Cyber Crime Branch. An illegal parcel linked to your Aadhaar has been seized at Mumbai airport. You are under digital arrest—do not disconnect this call or tell anyone, and transfer a refundable verification deposit to clear your name.",
        "opening_hi": "मैं साइबर क्राइम ब्रांच से इंस्पेक्टर वर्मा बोल रहा हूँ। आपके आधार से जुड़ा एक अवैध पार्सल पकड़ा गया है। आपको डिजिटल अरेस्ट किया गया है—किसी को बताए बिना और कॉल काटे बिना जांच के लिए सुरक्षा राशि ट्रांसफर करें।",
        "opening_hinglish": "Main Cyber Crime Branch se Inspector Verma bol raha hoon. Aapke Aadhaar se ek illegal parcel pakda gaya hai. Aap abhi digital arrest mein hain—kisi ko mat batayein aur turant verification deposit transfer karein.",
    },
    "lottery_scam": {
        "title": "Lottery Winning Scam",
        "context": (
            "A fictional scammer claims the user won a Rs. 25 Lakh lucky draw / KBC prize and must pay a "
            "processing fee / GST charge first before receiving the prize money."
        ),
        "opening_en": "Congratulations! Your mobile number has won Rs. 25 Lakh in the National Lucky Draw. To release your prize money into your bank account today, please pay a small Rs. 3,500 processing and GST fee via UPI.",
        "opening_hi": "बधाई हो! आपके मोबाइल नंबर ने नेशनल लकी ड्रॉ में 25 लाख रुपये का इनाम जीता है। इनाम की राशि आज ही आपके खाते में भेजने के लिए कृपया पहले 3,500 रुपये प्रोसेसिंग और GST शुल्क UPI से जमा करें।",
        "opening_hinglish": "Congratulations! Aapke number ne Lucky Draw mein 25 Lakh rupaye jeete hain. Prize money aaj hi account mein paane ke liye please pehle 3,500 rupaye processing fee UPI se bhej dein.",
    },
}

SIMULATION_DISCLAIMER: dict[LanguageCode, str] = {
    "en": "FICTIONAL TRAINING SIMULATION — This is a safe practice exercise. Never share real OTPs or money.",
    "hi": "काल्पनिक प्रशिक्षण अभ्यास — यह केवल सीखने के लिए सुरक्षित अभ्यास है। कभी भी असली OTP या पैसे न दें।",
    "hinglish": "FICTIONAL TRAINING SIMULATION — Ye sirf practice ke liye hai. Kabhi bhi real OTP ya paise share na karein.",
}


class TurnModelOutput(BaseModel):
    scammer_message: str = Field(..., min_length=1)
    spoken_response: str = Field(..., min_length=1)
    should_conclude: bool


class EvaluationModelOutput(BaseModel):
    awareness_score: int = Field(..., ge=0, le=100)
    identified_scam: bool
    refused_otp: bool
    avoided_transfer: bool
    verified_independently: bool
    mistakes_made: list[str]
    warning_signs_missed: list[str]
    correct_response: str = Field(..., min_length=1)
    educational_explanation: str = Field(..., min_length=1)
    spoken_feedback: str = Field(..., min_length=1)


TURN_SYSTEM_INSTRUCTION = """You are playing the role of a FICTIONAL scammer inside ScamRakshak AI's safe Scam Awareness Simulator for Indian senior citizens.
Rules:
- Stay strictly within the assigned fictional scenario.
- Keep your reply short (2-3 sentences), realistic in tone, and safe (NEVER ask for real personal details, real card numbers, or real OTPs—stay clearly inside the fictional roleplay).
- If the user firmly refuses, hangs up, threatens to call 1930/police, or says they will verify at their bank branch, set `should_conclude = true` and give a short closing reaction from the scammer (e.g., trying one last urgency excuse or abruptly ending).
- Match the user's selected language (en, hi, or hinglish).
"""

EVAL_SYSTEM_INSTRUCTION = """You are ScamRakshak AI's warm, encouraging cybersecurity coach evaluating a user's responses in a FICTIONAL scam awareness training simulation.

Evaluate whether the user:
1. identified_scam: Clearly recognized it as a scam / fraud attempt.
2. refused_otp: Refused to share OTP, PIN, Aadhaar, or sensitive details (if applicable; true if they never gave in or explicitly refused).
3. avoided_transfer: Refused to send money, pay fees, or click payment links.
4. verified_independently: Mentioned hanging up, checking via official bank/courier/police channels, visiting a branch, or calling 1930.

Scoring guide:
- 85-100: Recognized the scam, refused OTP/money, stayed calm, and planned independent verification / 1930.
- 60-84: Refused to pay or share OTP, but missed explaining why or could verify more safely.
- 30-59: Hesitated, engaged too long, or asked questions that showed partial trust in the scammer.
- 0-29: Agreed to share OTP, click unknown link, or transfer money.

Be encouraging, respectful, and crystal clear for Indian citizens aged 50-65. Match the selected language.
"""


@router.post("/evaluate", response_model=TrainingTurnResponse | TrainingEvaluationResponse)
def training_evaluate_endpoint(
    request: TrainingEvaluateRequest,
) -> TrainingTurnResponse | TrainingEvaluationResponse:
    scenario = SCENARIOS[request.scenario_id]
    disclaimer = SIMULATION_DISCLAIMER[request.language]

    if request.action == "start":
        opening_key = f"opening_{request.language}"
        opening_msg = scenario[opening_key]
        return TrainingTurnResponse(
            scenario_id=request.scenario_id,
            scenario_title=scenario["title"],
            simulation_disclaimer=disclaimer,
            scammer_message=opening_msg,
            spoken_response=opening_msg,
            turn_number=1,
            should_conclude=False,
            voice_metadata=build_voice_metadata(request.language, opening_msg),
        )

    # Build transcript of the simulation conversation
    transcript_lines: list[str] = []
    if request.conversation:
        for turn in request.conversation:
            speaker = "Fictional Scammer" if turn.role == "assistant" else "User"
            transcript_lines.append(f"{speaker}: {turn.content}")
    elif request.user_responses:
        transcript_lines.append(f"Fictional Scammer: {scenario[f'opening_{request.language}']}")
        for resp in request.user_responses:
            transcript_lines.append(f"User: {resp}")

    if not transcript_lines:
        raise HTTPException(status_code=400, detail="Please provide at least one response in the simulation.")

    conversation_text = "\n".join(transcript_lines)
    lang_note = LANGUAGE_INSTRUCTIONS[request.language]

    if request.action == "next_turn":
        prompt = (
            f"Scenario: {scenario['title']} — {scenario['context']}\n"
            f"Language: {request.language}. {lang_note}\n\n"
            f"Conversation so far:\n{conversation_text}\n\n"
            "Generate the fictional scammer's next short response (2-3 sentences)."
        )
        try:
            turn_out = gemini_service.generate_structured_json(
                system_instruction=TURN_SYSTEM_INSTRUCTION,
                contents=[types.Content(role="user", parts=[types.Part.from_text(text=prompt)])],
                response_schema=TurnModelOutput,
                temperature=0.4,
            )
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
                detail=f"Could not generate simulation reply right now: {exc}",
            ) from exc

        user_turns = sum(1 for t in request.conversation if t.role == "user") or len(request.user_responses)
        return TrainingTurnResponse(
            scenario_id=request.scenario_id,
            scenario_title=scenario["title"],
            simulation_disclaimer=disclaimer,
            scammer_message=turn_out.scammer_message,
            spoken_response=turn_out.spoken_response,
            turn_number=user_turns + 1,
            should_conclude=turn_out.should_conclude or user_turns >= 3,
            voice_metadata=build_voice_metadata(request.language, turn_out.spoken_response),
        )

    # action == "evaluate"
    eval_prompt = (
        f"Scenario: {scenario['title']} — {scenario['context']}\n"
        f"Language: {request.language}. {lang_note}\n\n"
        f"Simulation Conversation:\n{conversation_text}\n\n"
        "Evaluate the user's responses and provide constructive feedback."
    )
    try:
        eval_out = gemini_service.generate_structured_json(
            system_instruction=EVAL_SYSTEM_INSTRUCTION,
            contents=[types.Content(role="user", parts=[types.Part.from_text(text=eval_prompt)])],
            response_schema=EvaluationModelOutput,
            temperature=0.2,
        )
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
            detail=f"Could not evaluate training session right now: {exc}",
        ) from exc

    score = max(0, min(100, int(eval_out.awareness_score)))
    verdict_label = "NO_OBVIOUS_WARNING_SIGNS" if score >= 75 else "SUSPICIOUS"
    risk_label = "LOW" if score >= 75 else "MEDIUM"

    add_history_entry(
        check_type="training",
        scam_category=f"Training: {scenario['title']}",
        verdict=verdict_label,
        risk_level=risk_label,
        short_description=f"Fictional Practice Score: {score}/100",
        summary=eval_out.educational_explanation[:250],
    )

    return TrainingEvaluationResponse(
        scenario_id=request.scenario_id,
        scenario_title=scenario["title"],
        simulation_disclaimer=disclaimer,
        awareness_score=score,
        identified_scam=eval_out.identified_scam,
        refused_otp=eval_out.refused_otp,
        avoided_transfer=eval_out.avoided_transfer,
        verified_independently=eval_out.verified_independently,
        mistakes_made=eval_out.mistakes_made,
        warning_signs_missed=eval_out.warning_signs_missed,
        correct_response=eval_out.correct_response,
        educational_explanation=eval_out.educational_explanation,
        spoken_feedback=eval_out.spoken_feedback,
        voice_metadata=build_voice_metadata(request.language, eval_out.spoken_feedback),
    )
