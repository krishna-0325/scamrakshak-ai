"""Structured Digital Fraud Incident Report builder and pure-Python ReportLab PDF generator."""

from __future__ import annotations

import io
import uuid
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from reportlab.graphics.shapes import Drawing, Path, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from database import add_history_entry, save_fraud_report
from models.incident_schema import GeneratedFraudReport, IncidentState


DISCLAIMER_TEXT = (
    "This document is an AI-generated incident summary prepared from information provided by the user. "
    "It is not an official police complaint, FIR, or government-certified document. "
    "All details should be verified before submission to the relevant authorities."
)

RECOMMENDED_STEPS = [
    "Contact your bank using its official customer care number, official app, or nearest branch immediately.",
    "Call India's National Cyber Crime Helpline 1930 (24x7) as soon as possible.",
    "Visit https://cybercrime.gov.in/ to file an online financial fraud complaint and save your acknowledgement number.",
    "Preserve all transaction SMS alerts, WhatsApp chats, call logs, suspicious links, and payment screenshots.",
    "Follow up promptly with your bank and appropriate cybercrime / police authorities.",
]


def _display(value: str | None, fallback: str = "Not provided") -> str:
    if value is None:
        return fallback
    cleaned = str(value).strip()
    return cleaned if cleaned else fallback


def _format_amount(state: IncidentState) -> str:
    if state.amount_lost is None:
        return "Not provided"
    if float(state.amount_lost).is_integer():
        return f"{int(state.amount_lost):,}"
    return f"{state.amount_lost:,.2f}"


def _bool_status(val: bool | None) -> str:
    if val is True:
        return "Yes"
    if val is False:
        return "No"
    return "Not provided"


def build_fraud_report(
    state: IncidentState,
    report_id: str | None = None,
    save_to_history: bool = True,
) -> GeneratedFraudReport:
    """Create the complete 7-section Digital Fraud Incident Report without inventing missing fields."""
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.strftime("%Y-%m-%d %H:%M UTC")
    rid = report_id or f"SR-{now_dt.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    amount_str = _format_amount(state)
    fraud_cat = _display(state.fraud_type, "Suspected Digital Fraud")
    date_str = _display(state.incident_date)
    time_str = _display(state.incident_time)
    pay_method = _display(state.payment_method)
    channel = _display(state.communication_channel)
    org = _display(state.impersonated_organization)
    short_desc = _display(
        state.incident_description,
        f"User reported a {fraud_cat.lower()} incident via {channel}.",
    )

    incident_summary = {
        "short_description": short_desc,
        "fraud_category": fraud_cat,
        "incident_date": date_str,
        "approximate_time": time_str,
    }

    financial_details = {
        "amount_lost": amount_str,
        "currency": state.currency or "INR",
        "payment_method": pay_method,
        "transaction_reference": _display(state.transaction_reference),
    }

    incident_description_section = {
        "narrative": short_desc,
        "how_fraudster_approached": _display(
            state.how_it_occurred,
            f"Approached via {channel} claiming to represent {org}." if state.impersonated_organization else f"Approached via {channel}.",
        ),
        "what_victim_was_asked": _display(state.what_victim_was_asked),
        "how_loss_occurred": (
            f"Financial loss of {state.currency} {amount_str} occurred via {pay_method}."
            if state.amount_lost is not None
            else "Financial loss details were not fully specified."
        ),
    }

    evidence = {
        "suspicious_phone_numbers": _display(state.suspicious_phone),
        "suspicious_urls": _display(state.suspicious_link),
        "voluntary_details": _display(state.additional_notes),
    }

    actions_list_lower = " ".join(state.actions_taken or []).lower()
    bank_status = state.bank_informed if state.bank_informed is not None else (True if "bank" in actions_list_lower else None)
    c1930_status = state.helpline_1930_called if state.helpline_1930_called is not None else (True if "1930" in actions_list_lower else None)
    portal_status = state.cybercrime_reported if state.cybercrime_reported is not None else (True if "cybercrime" in actions_list_lower else None)

    actions_taken_section = {
        "bank_informed": _bool_status(bank_status),
        "helpline_1930_contacted": _bool_status(c1930_status),
        "cybercrime_complaint_submitted": _bool_status(portal_status),
        "recorded_actions": state.actions_taken or [],
    }

    spoken_summary = (
        f"Your Digital Fraud Incident Report {rid} is ready. "
        f"Category: {fraud_cat}. "
        + (f"Amount: {state.currency} {amount_str} via {pay_method}. " if state.amount_lost is not None else "")
        + "Please download the PDF and call 1930 or report on cybercrime.gov.in if you have not already done so."
    )

    history_id = None
    if save_to_history:
        history_id = add_history_entry(
            check_type="emergency",
            scam_category=fraud_cat,
            verdict="SCAM",
            risk_level="HIGH",
            short_description=f"Voice Fraud Report ({state.currency} {amount_str} via {pay_method})",
            summary=short_desc,
        )

    report = GeneratedFraudReport(
        report_id=rid,
        generated_at=now_iso,
        incident_summary=incident_summary,
        financial_details=financial_details,
        incident_description_section=incident_description_section,
        evidence=evidence,
        actions_taken_section=actions_taken_section,
        recommended_next_steps=RECOMMENDED_STEPS,
        disclaimer=DISCLAIMER_TEXT,
        spoken_summary=spoken_summary,
        pdf_download_url=f"/api/report/{rid}/pdf",
        history_id=history_id,
    )

    save_fraud_report(rid, now_iso, report.model_dump_json())
    return report


def _create_logo_drawing() -> Drawing:
    """Vector ScamRakshak AI Shield + Mic mark for the PDF header."""
    d = Drawing(36, 36)
    shield = Path(
        fillColor=colors.HexColor("#1D4ED8"),
        strokeColor=colors.HexColor("#93C5FD"),
        strokeWidth=1.4,
    )
    shield.moveTo(18, 33)
    shield.lineTo(5, 27.5)
    shield.lineTo(5, 17)
    shield.curveTo(5, 9, 10.5, 3.5, 18, 2)
    shield.curveTo(25.5, 3.5, 31, 9, 31, 17)
    shield.lineTo(31, 27.5)
    shield.closePath()
    d.add(shield)
    d.add(Rect(15, 14, 6, 11, rx=3, ry=3, fillColor=colors.white, strokeColor=colors.white))
    d.add(String(14.5, 6.5, "AI", fontName="Helvetica-Bold", fontSize=6.5, fillColor=colors.HexColor("#34D399")))
    return d


def render_fraud_report_pdf(report: GeneratedFraudReport) -> bytes:
    """Generate a professionally formatted 7-section PDF using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title=f"ScamRakshak AI - {report.report_title} ({report.report_id})",
    )

    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0A1B3B")
    slate = colors.HexColor("#334155")
    subtle_bg = colors.HexColor("#F1F5F9")
    border_col = colors.HexColor("#CBD5E1")

    title_style = ParagraphStyle(
        "HeaderTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=16,
        leading=20,
        textColor=colors.white,
        spaceAfter=2,
    )
    sub_style = ParagraphStyle(
        "HeaderSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#DBEAFE"),
    )
    sec_style = ParagraphStyle(
        "SectionTitle",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=15,
        textColor=navy,
        spaceBefore=10,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "BodyTextClean",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13.5,
        textColor=slate,
    )
    label_style = ParagraphStyle(
        "LabelBold",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=9.2,
        leading=13,
        textColor=navy,
    )
    disclaimer_style = ParagraphStyle(
        "DisclaimerStyle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.8,
        leading=12.5,
        textColor=colors.HexColor("#7C2D12"),
    )

    def p_safe(text: str, style=body_style) -> Paragraph:
        return Paragraph(escape(str(text or "Not provided")), style)

    def kv_table(rows: list[tuple[str, str]]) -> Table:
        table_data = [[p_safe(k, label_style), p_safe(v, body_style)] for k, v in rows]
        tbl = Table(table_data, colWidths=[52 * mm, 124 * mm])
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), subtle_bg),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.5, border_col),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        return tbl

    story = []

    # HEADER
    header_text = [
        Paragraph(escape("ScamRakshak AI"), sub_style),
        Paragraph(escape(report.report_title), title_style),
        Paragraph(
            escape(f"Report ID: {report.report_id}   |   Generated: {report.generated_at}"),
            sub_style,
        ),
    ]
    header_tbl = Table([[_create_logo_drawing(), header_text]], colWidths=[18 * mm, 158 * mm])
    header_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), navy),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(header_tbl)
    story.append(Spacer(1, 5 * mm))

    # SECTION 1: INCIDENT SUMMARY
    s1 = report.incident_summary
    story.append(Paragraph("SECTION 1: INCIDENT SUMMARY", sec_style))
    story.append(
        kv_table(
            [
                ("Short Description", s1.get("short_description", "Not provided")),
                ("Fraud Category", s1.get("fraud_category", "Not provided")),
                ("Incident Date", s1.get("incident_date", "Not provided")),
                ("Approximate Time", s1.get("approximate_time", "Not provided")),
            ]
        )
    )

    # SECTION 2: FINANCIAL DETAILS
    s2 = report.financial_details
    story.append(Paragraph("SECTION 2: FINANCIAL DETAILS", sec_style))
    story.append(
        kv_table(
            [
                ("Amount Lost", f"{s2.get('currency', 'INR')} {s2.get('amount_lost', 'Not provided')}" if s2.get("amount_lost") != "Not provided" else "Not provided"),
                ("Currency", s2.get("currency", "INR")),
                ("Payment Method", s2.get("payment_method", "Not provided")),
                ("Transaction Reference", s2.get("transaction_reference", "Not provided")),
            ]
        )
    )

    # SECTION 3: INCIDENT DESCRIPTION
    s3 = report.incident_description_section
    story.append(Paragraph("SECTION 3: INCIDENT DESCRIPTION", sec_style))
    story.append(
        kv_table(
            [
                ("Incident Narrative", s3.get("narrative", "Not provided")),
                ("How Fraudster Approached", s3.get("how_fraudster_approached", "Not provided")),
                ("What Victim Was Asked", s3.get("what_victim_was_asked", "Not provided")),
                ("How Loss Occurred", s3.get("how_loss_occurred", "Not provided")),
            ]
        )
    )

    # SECTION 4: EVIDENCE
    s4 = report.evidence
    story.append(Paragraph("SECTION 4: EVIDENCE", sec_style))
    story.append(
        kv_table(
            [
                ("Suspicious Phone Numbers", s4.get("suspicious_phone_numbers", "Not provided")),
                ("Suspicious URLs", s4.get("suspicious_urls", "Not provided")),
                ("Additional Voluntary Details", s4.get("voluntary_details", "Not provided")),
            ]
        )
    )

    # SECTION 5: ACTIONS TAKEN
    s5 = report.actions_taken_section
    story.append(Paragraph("SECTION 5: ACTIONS TAKEN", sec_style))
    actions_note = ", ".join(s5.get("recorded_actions", [])) or "None recorded"
    story.append(
        kv_table(
            [
                ("Bank Informed", s5.get("bank_informed", "Not provided")),
                ("1930 Helpline Contacted", s5.get("helpline_1930_contacted", "Not provided")),
                ("Cybercrime Complaint Filed", s5.get("cybercrime_complaint_submitted", "Not provided")),
                ("Recorded Actions", actions_note),
            ]
        )
    )

    # SECTION 6: RECOMMENDED NEXT STEPS
    sec6_flow = [Paragraph("SECTION 6: RECOMMENDED NEXT STEPS", sec_style)]
    for idx, step in enumerate(report.recommended_next_steps, start=1):
        sec6_flow.append(Paragraph(escape(f"{idx}. {step}"), body_style))
        sec6_flow.append(Spacer(1, 1.5 * mm))
    story.append(KeepTogether(sec6_flow))

    # SECTION 7: IMPORTANT DISCLAIMER
    disc_tbl = Table([[p_safe(report.disclaimer, disclaimer_style)]], colWidths=[176 * mm])
    disc_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFFBEB")),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#F59E0B")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(KeepTogether([Paragraph("SECTION 7: IMPORTANT DISCLAIMER", sec_style), disc_tbl]))

    doc.build(story)
    return buffer.getvalue()
