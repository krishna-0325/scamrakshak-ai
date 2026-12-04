"""Pydantic schemas for voice-driven automatic fraud report generation."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator

from models.schemas import ConversationTurn, LanguageCode, VoiceMetadata


class GeminiExtractedIncident(BaseModel):
    """Gemini structured extraction schema (no default values allowed by SDK)."""

    incident_date: Optional[str]
    incident_time: Optional[str]
    amount_lost: Optional[float]
    currency: str
    fraud_type: Optional[str]
    communication_channel: Optional[str]
    impersonated_organization: Optional[str]
    incident_description: Optional[str]
    how_it_occurred: Optional[str]
    what_victim_was_asked: Optional[str]
    payment_method: Optional[str]
    transaction_reference: Optional[str]
    suspicious_phone: Optional[str]
    suspicious_link: Optional[str]
    actions_taken: list[str]
    bank_informed: Optional[bool]
    helpline_1930_called: Optional[bool]
    cybercrime_reported: Optional[bool]
    additional_notes: Optional[str]


class GeminiIncidentTurnOutput(BaseModel):
    """Structured turn output returned by Gemini (no default values allowed)."""

    extracted: GeminiExtractedIncident
    skipped_fields: list[str]
    corrected_fields: list[str]
    needs_emergency_alert: bool
    user_wants_report_now: bool
    assistant_acknowledgement: str
    follow_up_question: Optional[str]
    follow_up_target_field: Optional[str]
    spoken_response: str


class GeminiAudioIncidentTurnOutput(GeminiIncidentTurnOutput):
    """Structured turn output when Gemini transcribes audio directly."""

    user_transcript: str


class IncidentState(BaseModel):
    """Persistent structured incident state maintained across conversation turns."""

    incident_date: Optional[str] = None
    incident_time: Optional[str] = None
    amount_lost: Optional[float] = None
    currency: str = "INR"
    fraud_type: Optional[str] = None
    communication_channel: Optional[str] = None
    impersonated_organization: Optional[str] = None
    incident_description: Optional[str] = None
    how_it_occurred: Optional[str] = None
    what_victim_was_asked: Optional[str] = None
    payment_method: Optional[str] = None
    transaction_reference: Optional[str] = None
    suspicious_phone: Optional[str] = None
    suspicious_link: Optional[str] = None
    actions_taken: list[str] = Field(default_factory=list)
    bank_informed: Optional[bool] = None
    helpline_1930_called: Optional[bool] = None
    cybercrime_reported: Optional[bool] = None
    additional_notes: Optional[str] = None
    skipped_fields: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    language: LanguageCode = "en"


class GeneratedFraudReport(BaseModel):
    """Complete 7-section structured digital fraud incident report."""

    report_id: str
    generated_at: str
    report_title: str = "Digital Fraud Incident Report"
    incident_summary: dict[str, Any]
    financial_details: dict[str, Any]
    incident_description_section: dict[str, Any]
    evidence: dict[str, Any]
    actions_taken_section: dict[str, Any]
    recommended_next_steps: list[str]
    disclaimer: str
    spoken_summary: str
    pdf_download_url: str
    history_id: Optional[int] = None


class VoiceIncidentTurnRequest(BaseModel):
    transcript: str = Field(default="", max_length=4000)
    language: LanguageCode = "en"
    current_state: Optional[IncidentState] = None
    conversation_history: list[ConversationTurn] = Field(default_factory=list, max_length=30)
    questions_asked_count: int = Field(default=0, ge=0, le=5)
    asked_fields: list[str] = Field(default_factory=list, max_length=15)
    last_asked_field: Optional[str] = None
    skip_current: bool = False
    force_generate: bool = False
    session_report_id: Optional[str] = None
    source: Literal["voice", "text"] = "voice"

    @field_validator("transcript")
    @classmethod
    def clean_transcript(cls, value: str) -> str:
        return (value or "").strip()


class VoiceIncidentTurnResponse(BaseModel):
    state: Literal["ASKING_FOLLOWUP", "REPORT_READY"]
    user_transcript: Optional[str] = None
    incident_state: IncidentState
    assistant_message: str
    spoken_response: str
    follow_up_question: Optional[str] = None
    follow_up_target_field: Optional[str] = None
    questions_asked_count: int
    asked_fields: list[str]
    emergency_alert: bool = False
    emergency_spoken_instruction: Optional[str] = None
    progress_percent: int = Field(default=0, ge=0, le=100)
    report: Optional[GeneratedFraudReport] = None
    voice_metadata: VoiceMetadata


class PdfGenerateRequest(BaseModel):
    report: Optional[GeneratedFraudReport] = None
    incident_state: Optional[IncidentState] = None
    report_id: Optional[str] = None
