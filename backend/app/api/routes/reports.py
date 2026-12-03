"""Analysis report endpoints (JSON, CSV, PDF) — strictly owner-scoped."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.errors import NotFoundError
from app.db.session import get_db
from app.models import User
from app.reports.csv_export import generate_report_csv
from app.reports.pdf_export import generate_report_pdf
from app.reports.service import (
    build_analysis_report,
    list_report_history,
    resolve_report_job,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/history", summary="List analysis runs for report history")
def get_report_history(
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return {"items": list_report_history(db, user=user, limit=limit)}


@router.get("/latest", summary="Latest completed analysis report")
def get_latest_report(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    job = resolve_report_job(db, user=user, job_id=None)
    if job is None:
        return {"available": False, "report": None}
    return {"available": True, "report": build_analysis_report(db, user=user, job=job)}


@router.get("/latest/export/csv", summary="Download latest analysis report as CSV")
def export_latest_csv(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    job = resolve_report_job(db, user=user, job_id=None)
    if job is None:
        raise NotFoundError("No completed analysis report available to export.")
    csv_text = generate_report_csv(db, user=user, mailbox_id=job.mailbox_id)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="mailsweep-report-{job.id}.csv"'
        },
    )


@router.get("/latest/export/pdf", summary="Download latest analysis report as PDF")
def export_latest_pdf(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    job = resolve_report_job(db, user=user, job_id=None)
    if job is None:
        raise NotFoundError("No completed analysis report available to export.")
    report = build_analysis_report(db, user=user, job=job)
    pdf_bytes = generate_report_pdf(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="mailsweep-report-{job.id}.pdf"'
        },
    )


@router.get("/{job_id}", summary="Get a specific analysis report")
def get_report(
    job_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    job = resolve_report_job(db, user=user, job_id=job_id)
    if job is None:
        raise NotFoundError("Analysis report not found.")
    return {"available": True, "report": build_analysis_report(db, user=user, job=job)}


@router.get("/{job_id}/export/csv", summary="Download a specific analysis report as CSV")
def export_report_csv(
    job_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    job = resolve_report_job(db, user=user, job_id=job_id)
    if job is None:
        raise NotFoundError("Analysis report not found.")
    csv_text = generate_report_csv(db, user=user, mailbox_id=job.mailbox_id)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="mailsweep-report-{job.id}.csv"'
        },
    )


@router.get("/{job_id}/export/pdf", summary="Download a specific analysis report as PDF")
def export_report_pdf(
    job_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    job = resolve_report_job(db, user=user, job_id=job_id)
    if job is None:
        raise NotFoundError("Analysis report not found.")
    report = build_analysis_report(db, user=user, job=job)
    pdf_bytes = generate_report_pdf(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="mailsweep-report-{job.id}.pdf"'
        },
    )
