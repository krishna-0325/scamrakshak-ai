"""Pydantic schemas for ScamRakshak AI."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


LanguageCode = Literal["en", "hi", "hinglish"]
VerdictType = Literal[
    "SCAM",
    "SUSPICIOUS",
    "NOT_SURE",
    "NO_OBVIOUS_WARNING_SIGNS",
]
RiskLevel = Literal["HIGH", "MEDIUM", "LOW", "UNKNOWN"]


class ConversationTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class AnalyzeRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=4000)
    language: LanguageCode = "en"
    conversation_history: list[ConversationTurn] = Field(default_factory=list, max_length=20)
    follow_up_count: int = Field(default=0, ge=0, le=10)
    source: Literal["voice", "text"] = "voice"

    @field_validator("transcript")
    @classmethod
    def transcript_must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Please speak or type a description of the call or message.")
        return cleaned


class ScamAnalysisModelOutput(BaseModel):
    """Exact structured JSON schema expected from Gemini."""

    verdict: VerdictType
    risk_level: RiskLevel
    confidence: int = Field(..., ge=0, le=100)
    summary: str = Field(..., min_length=1)
    risk_signals: list[str] = Field(default_factory=list)
    reasoning: str = Field(..., min_length=1)
    recommended_actions: list[str] = Field(default_factory=list)
    spoken_response: str = Field(..., min_length=1)
    follow_up_question: Optional[str] = None


class VoiceMetadata(BaseModel):
    language_code: LanguageCode
    bcp47_locale: str
    speech_rate: float = 0.92
    provider: str = "web-speech-api"


class AnalyzeResponse(BaseModel):
    transcript: Optional[str] = None
    verdict: VerdictType
    risk_level: RiskLevel
    confidence: int = Field(..., ge=0, le=100)
    summary: str
    risk_signals: list[str]
    reasoning: str
    recommended_actions: list[str]
    spoken_response: str
    follow_up_question: Optional[str] = None
    scam_category: str = "General Digital Fraud Check"
    already_victim: bool = False
    safety_disclaimer: str
    confidence_note: str
    is_fallback: bool = False
    voice_metadata: VoiceMetadata
    check_id: Optional[int] = None


class EmergencyRequest(BaseModel):
    incident_datetime: str = Field(..., min_length=1, max_length=200)
    amount_lost: str = Field(..., min_length=1, max_length=100)
    payment_method: str = Field(..., min_length=1, max_length=100)
    fraud_type: str = Field(..., min_length=1, max_length=150)
    transaction_reference: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=2000)
    language: LanguageCode = "en"

    @field_validator("incident_datetime", "amount_lost", "payment_method", "fraud_type")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be blank.")
        return cleaned

    @field_validator("transaction_reference", "description")
    @classmethod
    def reject_sensitive_credentials(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class UrgentActionItem(BaseModel):
    title: str
    detail: str
    action_label: str
    action_href: Optional[str] = None
    priority: int


class EmergencyReportData(BaseModel):
    incident_summary: str
    timeline: str
    amount_involved: str
    fraud_category: str
    payment_method: str
    transaction_reference: str
    suggested_reporting_steps: list[str]
    safety_notice: str


class EmergencyResponse(BaseModel):
    report_id: str
    created_at: str
    urgent_actions: list[UrgentActionItem]
    report: EmergencyReportData
    report_text: str
    history_id: Optional[int] = None


class ScreenshotAnalysisResponse(BaseModel):
    extracted_text: str
    sufficient_evidence: bool
    evidence_note: str
    scam_category: str
    verdict: VerdictType
    risk_level: RiskLevel
    confidence: int = Field(..., ge=0, le=100)
    summary: str
    risk_signals: list[str]
    reasoning: str
    recommended_actions: list[str]
    spoken_response: str
    follow_up_question: Optional[str] = None
    already_victim: bool = False
    safety_disclaimer: str
    confidence_note: str
    is_fallback: bool = False
    voice_metadata: VoiceMetadata
    check_id: Optional[int] = None


class TrainingEvaluateRequest(BaseModel):
    scenario_id: Literal[
        "fake_bank_kyc",
        "fake_courier",
        "digital_arrest",
        "lottery_scam",
    ]
    user_responses: list[str] = Field(default_factory=list, max_length=20)
    conversation: list[ConversationTurn] = Field(default_factory=list, max_length=20)
    language: LanguageCode = "en"
    action: Literal["start", "next_turn", "evaluate"] = "evaluate"


class TrainingTurnResponse(BaseModel):
    mode: Literal["turn"] = "turn"
    scenario_id: str
    scenario_title: str
    simulation_disclaimer: str
    scammer_message: str
    spoken_response: str
    turn_number: int
    should_conclude: bool = False
    voice_metadata: VoiceMetadata


class TrainingEvaluationResponse(BaseModel):
    mode: Literal["evaluation"] = "evaluation"
    scenario_id: str
    scenario_title: str
    simulation_disclaimer: str
    awareness_score: int = Field(..., ge=0, le=100)
    identified_scam: bool
    refused_otp: bool
    avoided_transfer: bool
    verified_independently: bool
    mistakes_made: list[str]
    warning_signs_missed: list[str]
    correct_response: str
    educational_explanation: str
    spoken_feedback: str
    voice_metadata: VoiceMetadata


class HistoryItem(BaseModel):
    id: int
    created_at: str
    check_type: str
    scam_category: str
    verdict: str
    risk_level: str
    short_description: str
    summary: str


class HistoryListResponse(BaseModel):
    items: list[HistoryItem]
    total: int


class DeleteHistoryResponse(BaseModel):
    deleted_count: int
    message: str


class HealthResponse(BaseModel):
    status: str
    service: str
    gemini_configured: bool
    gemini_model: str
    database_ready: bool
    setup_message: Optional[str] = None
    details: dict[str, Any] = Field(default_factory=dict)
