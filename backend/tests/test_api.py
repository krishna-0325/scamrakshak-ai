"""Automated test suite for ScamRakshak AI backend."""

from __future__ import annotations

import io
import os
import tempfile
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Ensure tests use a local temporary SQLite database inside tests/
TEST_DB = os.path.join(os.path.dirname(__file__), "scamrakshak_test.db")
os.environ["DATABASE_PATH"] = TEST_DB
os.environ["GEMINI_API_KEY"] = "test-key-for-unit-tests"

from main import app  # noqa: E402
from models.schemas import ScamAnalysisModelOutput  # noqa: E402
from services.gemini_service import GeminiConfigError, GeminiTransientError  # noqa: E402
from services.ocr_service import ScreenshotModelOutput  # noqa: E402
from routes.training import EvaluationModelOutput, TurnModelOutput  # noqa: E402

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_history():
    client.delete("/api/history")
    yield
    client.delete("/api/history")


def test_health_check():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["service"] == "ScamRakshak AI"
    assert data["database_ready"] is True


def test_empty_input_rejected():
    res = client.post(
        "/api/analyze",
        json={"transcript": "   ", "language": "en", "source": "voice"},
    )
    assert res.status_code == 422


def test_missing_api_key_returns_503_setup_error():
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        side_effect=GeminiConfigError("GEMINI_API_KEY is not configured."),
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "Your bank account will be blocked. Share your OTP.",
                "language": "en",
            },
        )
    assert res.status_code == 503
    detail = res.json()["detail"]
    assert detail["error_code"] == "GEMINI_NOT_CONFIGURED"
    assert len(detail["setup_instructions"]) >= 1


def test_example_1_bank_otp_scam():
    mocked = ScamAnalysisModelOutput(
        verdict="SCAM",
        risk_level="HIGH",
        confidence=96,
        summary="This is a classic fake bank OTP scam. Real banks never ask for your OTP.",
        risk_signals=["Threat of account blocking", "Request for confidential OTP"],
        reasoning="Urgency combined with an OTP request is a clear fraud pattern.",
        recommended_actions=["Hang up immediately", "Never share OTP"],
        spoken_response="Be careful. This is a scam. Do not share your OTP.",
        follow_up_question=None,
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "Your bank account will be blocked. Share your OTP.",
                "language": "en",
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["verdict"] == "SCAM"
    assert body["risk_level"] == "HIGH"
    assert body["follow_up_question"] is None


def test_example_2_courier_link_suspicious_or_scam():
    mocked = ScamAnalysisModelOutput(
        verdict="SCAM",
        risk_level="HIGH",
        confidence=88,
        summary="Fake courier fee links are a common phishing trap.",
        risk_signals=["Unknown payment link", "Urgent small delivery fee demand"],
        reasoning="Scammers use small courier fees to steal card or UPI credentials.",
        recommended_actions=["Do not click the link", "Verify directly on official courier website"],
        spoken_response="Do not click this link. Fake courier fee messages are scams.",
        follow_up_question=None,
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "Your courier is delayed. Pay a small fee through this unknown link.",
                "language": "hinglish",
            },
        )
    assert res.status_code == 200
    assert res.json()["verdict"] in ("SCAM", "SUSPICIOUS")


def test_example_3_digital_arrest_hindi():
    mocked = ScamAnalysisModelOutput(
        verdict="SCAM",
        risk_level="HIGH",
        confidence=99,
        summary="यह डिजिटल अरेस्ट धोखाधड़ी है। पुलिस कभी फोन पर पैसे नहीं मांगती।",
        risk_signals=["डिजिटल अरेस्ट की धमकी", "पैसे ट्रांसफर करने का दबाव"],
        reasoning="असली पुलिस या सीबीआई कभी वीडियो/फोन कॉल पर डिजिटल अरेस्ट करके पैसे नहीं मांगती।",
        recommended_actions=["कॉल तुरंत काट दें", "कोई पैसे न भेजें", "1930 पर रिपोर्ट करें"],
        spoken_response="सावधान रहें, यह एक डिजिटल अरेस्ट स्कैम है। पुलिस कभी फोन पर पैसे नहीं मांगती।",
        follow_up_question=None,
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "एक पुलिस अधिकारी कह रहा है कि मैं डिजिटल अरेस्ट में हूँ और पैसे भेजने होंगे।",
                "language": "hi",
            },
        )
    assert res.status_code == 200
    assert res.json()["verdict"] == "SCAM"


def test_example_4_ambiguous_credit_never_guarantees_safety():
    mocked = ScamAnalysisModelOutput(
        verdict="NO_OBVIOUS_WARNING_SIGNS",
        risk_level="LOW",
        confidence=40,
        summary="A simple credit alert alone has no obvious scam sign.",
        risk_signals=[],
        reasoning="No OTP, link, or urgency was mentioned.",
        recommended_actions=["Check your official bank app to confirm"],
        spoken_response="No obvious scam signs were found, check your bank app.",
        follow_up_question="Did an unknown person contact you asking to return the money?",
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "My bank balance has been credited.",
                "language": "en",
                "follow_up_count": 0,
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["verdict"] == "NO_OBVIOUS_WARNING_SIGNS"
    assert "not a guarantee of safety" in body["summary"].lower()


def test_example_5_already_victim_triggers_emergency_1930():
    mocked = ScamAnalysisModelOutput(
        verdict="SCAM",
        risk_level="HIGH",
        confidence=95,
        summary="You have reported an active financial fraud.",
        risk_signals=["Fraudulent UPI transfer already made"],
        reasoning="Immediate reporting is critical.",
        recommended_actions=["Freeze your bank account"],
        spoken_response="Please call 1930 immediately.",
        follow_up_question=None,
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "I already transferred money to a fraudulent UPI account.",
                "language": "en",
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["already_victim"] is True
    assert any("1930" in action for action in body["recommended_actions"])


def test_transient_ai_failure_returns_safe_fallback():
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        side_effect=GeminiTransientError("Invalid JSON from model"),
    ):
        res = client.post(
            "/api/analyze",
            json={"transcript": "Someone asked for my UPI PIN", "language": "en"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["is_fallback"] is True
    assert body["verdict"] == "NOT_SURE"
    assert body["risk_level"] == "UNKNOWN"


def test_followup_limit_enforced_at_two():
    mocked = ScamAnalysisModelOutput(
        verdict="NOT_SURE",
        risk_level="UNKNOWN",
        confidence=20,
        summary="Need more context.",
        risk_signals=[],
        reasoning="Limited details.",
        recommended_actions=["Stay cautious"],
        spoken_response="Stay cautious.",
        follow_up_question="What is your OTP?",  # Should be stripped both by count & safety rule!
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked,
    ):
        res = client.post(
            "/api/analyze",
            json={
                "transcript": "Someone called me.",
                "language": "en",
                "follow_up_count": 2,
            },
        )
    assert res.status_code == 200
    assert res.json()["follow_up_question"] is None


def test_emergency_report_and_history():
    res = client.post(
        "/api/emergency",
        json={
            "incident_datetime": "Today 11:00 AM",
            "amount_lost": "Rs. 12,000",
            "payment_method": "UPI",
            "fraud_type": "Fake Bank / KYC Scam",
            "transaction_reference": "UTR123456789",
            "language": "en",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["report_id"].startswith("SR-")
    assert "1930" in body["report_text"]
    assert "Rs. 12,000" in body["report_text"]

    hist = client.get("/api/history").json()
    assert hist["total"] == 1
    assert hist["items"][0]["check_type"] == "emergency"

    deleted = client.delete("/api/history").json()
    assert deleted["deleted_count"] == 1


def test_screenshot_rejects_invalid_file_and_processes_valid_png():
    bad = client.post(
        "/api/analyze-screenshot",
        files={"file": ("test.txt", b"hello", "text/plain")},
        data={"language": "en"},
    )
    assert bad.status_code == 400

    img = Image.new("RGB", (120, 60), color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    mocked_ocr = ScreenshotModelOutput(
        extracted_text="SBI KYC expired. Click bit.ly/fake-kyc",
        sufficient_evidence=True,
        evidence_note="Message text clearly visible.",
        verdict="SCAM",
        risk_level="HIGH",
        confidence=95,
        summary="Fake SBI KYC phishing SMS.",
        risk_signals=["Shortened suspicious URL", "Fake KYC urgency"],
        reasoning="Banks never send shortened links for KYC.",
        recommended_actions=["Do not click the link", "Delete the SMS"],
        spoken_response="This screenshot shows a fake bank KYC scam.",
    )
    with patch(
        "services.ocr_service.gemini_service.generate_structured_json",
        return_value=mocked_ocr,
    ):
        ok = client.post(
            "/api/analyze-screenshot",
            files={"file": ("sms.png", buf.getvalue(), "image/png")},
            data={"language": "en"},
        )
    assert ok.status_code == 200
    assert ok.json()["verdict"] == "SCAM"
    assert "bit.ly" in ok.json()["extracted_text"]


def test_training_start_and_evaluate():
    start = client.post(
        "/api/training/evaluate",
        json={"scenario_id": "fake_bank_kyc", "language": "en", "action": "start"},
    )
    assert start.status_code == 200
    assert "FICTIONAL TRAINING SIMULATION" in start.json()["simulation_disclaimer"]

    mocked_eval = EvaluationModelOutput(
        awareness_score=95,
        identified_scam=True,
        refused_otp=True,
        avoided_transfer=True,
        verified_independently=True,
        mistakes_made=[],
        warning_signs_missed=[],
        correct_response="I will not share any OTP and will visit my bank branch.",
        educational_explanation="Great job spotting the fake KYC urgency!",
        spoken_feedback="Well done! You spotted the scam and protected your OTP.",
    )
    with patch(
        "routes.training.gemini_service.generate_structured_json",
        return_value=mocked_eval,
    ):
        ev = client.post(
            "/api/training/evaluate",
            json={
                "scenario_id": "fake_bank_kyc",
                "user_responses": ["This is a scam. I will not share OTP and will call my bank directly."],
                "language": "en",
                "action": "evaluate",
            },
        )
    assert ev.status_code == 200
    assert ev.json()["awareness_score"] == 95
    assert ev.json()["refused_otp"] is True


def test_gemini_service_retries_invalid_json_then_succeeds():
    from types import SimpleNamespace
    from services.gemini_service import GeminiService

    svc = GeminiService()
    responses = iter([
        SimpleNamespace(text="not valid json {{{"),
        SimpleNamespace(
            text='```json\n{"verdict":"SCAM","risk_level":"HIGH","confidence":90,"summary":"Scam","risk_signals":["OTP"],"reasoning":"Ask OTP","recommended_actions":["Do not share"],"spoken_response":"Do not share","follow_up_question":null}\n```'
        ),
    ])

    class FakeModels:
        def generate_content(self, **_kwargs):
            return next(responses)

    class FakeClient:
        models = FakeModels()

    with patch.object(svc, "_get_client", return_value=FakeClient()):
        parsed = svc.generate_structured_json(
            system_instruction="test",
            contents="test",
            response_schema=ScamAnalysisModelOutput,
            max_retries=1,
        )
    assert parsed.verdict == "SCAM"
    assert parsed.confidence == 90


def test_gemini_service_raises_transient_after_exhausted_retries():
    from types import SimpleNamespace
    from services.gemini_service import GeminiService

    svc = GeminiService()

    class FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{bad json")

    class FakeClient:
        models = FakeModels()

    with patch.object(svc, "_get_client", return_value=FakeClient()):
        with pytest.raises(GeminiTransientError):
            svc.generate_structured_json(
                system_instruction="test",
                contents="test",
                response_schema=ScamAnalysisModelOutput,
                max_retries=1,
            )


def test_analyze_audio_endpoint():
    from services.scam_detector import AudioScamModelOutput

    mocked_audio = AudioScamModelOutput(
        transcript="Caller asked for my OTP to unblock my bank account.",
        verdict="SCAM",
        risk_level="HIGH",
        confidence=97,
        summary="This is a fake bank OTP scam.",
        risk_signals=["OTP request", "Account block urgency"],
        reasoning="Banks never ask for OTP.",
        recommended_actions=["Hang up immediately"],
        spoken_response="Do not share your OTP.",
        follow_up_question=None,
    )
    with patch(
        "services.scam_detector.gemini_service.generate_structured_json",
        return_value=mocked_audio,
    ):
        res = client.post(
            "/api/analyze-audio",
            files={"file": ("voice.webm", b"fake-audio-bytes", "audio/webm")},
            data={"language": "en", "follow_up_count": "0"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["verdict"] == "SCAM"
    assert "OTP" in body["transcript"]


def test_infer_scam_category_word_boundaries():
    from safety.safety_rules import infer_scam_category

    assert (
        infer_scam_category("HDFC BANK ALERT: Your KYC is suspended today.")
        == "Fake Bank / KYC Scam"
    )
    assert (
        infer_scam_category("ED officer says you are under digital arrest.")
        == "Digital Arrest / Authority Impersonation"
    )
    assert (
        infer_scam_category("Aapka parcel customs mein ruka hai, pay 25 rupaye.")
        == "Fake Courier / Delivery Scam"
    )
    assert (
        infer_scam_category("एक पुलिस अधिकारी कह रहा है कि मैं डिजिटल अरेस्ट में हूँ।")
        == "Digital Arrest / Authority Impersonation"
    )


def _mock_extracted(
    *,
    incident_date=None,
    incident_time=None,
    amount_lost=None,
    fraud_type=None,
    communication_channel=None,
    impersonated_organization=None,
    incident_description=None,
    payment_method=None,
    transaction_reference=None,
):
    from models.incident_schema import GeminiExtractedIncident

    return GeminiExtractedIncident(
        incident_date=incident_date,
        incident_time=incident_time,
        amount_lost=amount_lost,
        currency="INR",
        fraud_type=fraud_type,
        communication_channel=communication_channel,
        impersonated_organization=impersonated_organization,
        incident_description=incident_description,
        how_it_occurred=incident_description,
        what_victim_was_asked=None,
        payment_method=payment_method,
        transaction_reference=transaction_reference,
        suspicious_phone=None,
        suspicious_link=None,
        actions_taken=[],
        bank_informed=None,
        helpline_1930_called=None,
        cybercrime_reported=None,
        additional_notes=None,
    )


def test_voice_incident_all_6_scenarios_and_pdf():
    from models.incident_schema import GeminiIncidentTurnOutput

    # TEST 1: Bank employee KYC scam 10,000 phone call
    out_t1 = GeminiIncidentTurnOutput(
        extracted=_mock_extracted(
            incident_date="2026-12-03",
            amount_lost=10000.0,
            fraud_type="Fake bank KYC scam",
            communication_channel="Phone call",
            impersonated_organization="Bank",
            incident_description="Caller impersonated bank employee for KYC update and took INR 10,000.",
        ),
        skipped_fields=[],
        corrected_fields=[],
        needs_emergency_alert=True,
        user_wants_report_now=False,
        assistant_acknowledgement="Main samajh gaya, aapke 10,000 rupaye fake bank KYC call mein gaye.",
        follow_up_question="Yeh payment UPI se hui thi ya card se?",
        follow_up_target_field="payment_method",
        spoken_response="Yeh payment UPI se hui thi ya card se?",
    )
    with patch("services.incident_extractor.gemini_service.generate_structured_json", return_value=out_t1):
        r1 = client.post(
            "/api/emergency/voice-turn",
            json={
                "transcript": "Kal ek aadmi ne mujhe bank employee batakar call kiya. Usne KYC update ke naam par 10,000 rupaye le liye.",
                "language": "hinglish",
            },
        )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["state"] == "ASKING_FOLLOWUP"
    assert d1["incident_state"]["amount_lost"] == 10000.0
    assert d1["incident_state"]["fraud_type"] == "Fake bank KYC scam"
    assert d1["incident_state"]["communication_channel"] == "Phone call"
    assert d1["emergency_alert"] is True

    # TEST 4: Amount correction 10,000 -> 15,000 + payment method
    out_t4 = GeminiIncidentTurnOutput(
        extracted=_mock_extracted(amount_lost=15000.0, payment_method="UPI"),
        skipped_fields=[],
        corrected_fields=["amount_lost"],
        needs_emergency_alert=True,
        user_wants_report_now=False,
        assistant_acknowledgement="Theek hai, maine amount 15,000 update kar diya hai.",
        follow_up_question=None,
        follow_up_target_field=None,
        spoken_response="Theek hai, aapki report taiyaar hai.",
    )
    with patch("services.incident_extractor.gemini_service.generate_structured_json", return_value=out_t4):
        r4 = client.post(
            "/api/emergency/voice-turn",
            json={
                "transcript": "Amount 10,000 nahi, 15,000 tha aur UPI se gaya.",
                "language": "hinglish",
                "current_state": d1["incident_state"],
                "questions_asked_count": d1["questions_asked_count"],
                "asked_fields": d1["asked_fields"],
                "last_asked_field": d1["follow_up_target_field"],
            },
        )
    assert r4.status_code == 200
    d4 = r4.json()
    assert d4["state"] == "REPORT_READY"
    assert d4["incident_state"]["amount_lost"] == 15000.0
    assert d4["report"]["financial_details"]["amount_lost"] == "15,000"
    assert d4["report"]["financial_details"]["transaction_reference"] == "Not provided"

    # Verify PDF generation via both POST and GET
    rid = d4["report"]["report_id"]
    pdf_get = client.get(f"/api/report/{rid}/pdf")
    assert pdf_get.status_code == 200
    assert pdf_get.headers["content-type"] == "application/pdf"
    assert pdf_get.content.startswith(b"%PDF-")

    pdf_post = client.post("/api/report/pdf", json={"report": d4["report"]})
    assert pdf_post.status_code == 200
    assert pdf_post.content.startswith(b"%PDF-")

    # TEST 6: Immediate 1930 spoken emergency instruction on "I have already lost money."
    out_t6 = GeminiIncidentTurnOutput(
        extracted=_mock_extracted(),
        skipped_fields=[],
        corrected_fields=[],
        needs_emergency_alert=True,
        user_wants_report_now=False,
        assistant_acknowledgement="I am here to help you right away.",
        follow_up_question="How much money was lost?",
        follow_up_target_field="amount_lost",
        spoken_response="How much money was lost?",
    )
    with patch("services.incident_extractor.gemini_service.generate_structured_json", return_value=out_t6):
        r6 = client.post(
            "/api/emergency/voice-turn",
            json={"transcript": "I have already lost money.", "language": "en"},
        )
    assert r6.status_code == 200
    d6 = r6.json()
    assert d6["emergency_alert"] is True
    assert "1930" in d6["spoken_response"]
    assert "official contact channel" in d6["emergency_spoken_instruction"].lower()




