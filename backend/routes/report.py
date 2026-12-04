"""Fraud report PDF generation and download endpoints: POST /api/report/pdf & GET /api/report/{report_id}/pdf."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from database import get_fraud_report
from models.incident_schema import GeneratedFraudReport, PdfGenerateRequest
from services.report_generator import build_fraud_report, render_fraud_report_pdf

router = APIRouter(prefix="/api", tags=["Report"])


@router.post("/report/pdf")
def generate_pdf_endpoint(request: PdfGenerateRequest) -> Response:
    report: GeneratedFraudReport | None = request.report

    if report is None and request.report_id:
        stored_json = get_fraud_report(request.report_id)
        if stored_json:
            report = GeneratedFraudReport.model_validate_json(stored_json)

    if report is None and request.incident_state is not None:
        report = build_fraud_report(request.incident_state, save_to_history=False)

    if report is None:
        raise HTTPException(
            status_code=400,
            detail="Provide report, report_id, or incident_state to generate PDF.",
        )

    pdf_bytes = render_fraud_report_pdf(report)
    filename = f"ScamRakshak-Fraud-Report-{report.report_id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/report/{report_id}/pdf")
def download_pdf_by_id(report_id: str) -> Response:
    stored_json = get_fraud_report(report_id)
    if not stored_json:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found.")

    report = GeneratedFraudReport.model_validate_json(stored_json)
    pdf_bytes = render_fraud_report_pdf(report)
    filename = f"ScamRakshak-Fraud-Report-{report.report_id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )
