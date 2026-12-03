"""CSV report exporter (metadata + classifications + recommendations)."""

from __future__ import annotations

import csv
import io

from sqlalchemy.orm import Session

from app.models import (
    Classification,
    EmailMessage,
    Mailbox,
    Recommendation,
    User,
)

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_csv_cell(value: object) -> str:
    if value is None:
        return ""
    text = str(value)
    if text.startswith(_FORMULA_PREFIXES):
        return f"'{text}"
    return text


def generate_report_csv(db: Session, *, user: User, mailbox_id) -> str:
    """Export the owner's analyzed mailbox metadata and recommendations as CSV."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "gmail_message_id",
            "sender_email",
            "sender_domain",
            "subject",
            "received_at",
            "category",
            "classification_source",
            "classification_confidence",
            "recommended_action",
            "recommendation_confidence",
            "risk",
            "recommendation_status",
            "is_starred",
            "is_important",
            "has_attachments",
            "reasons",
        ]
    )

    mailbox = db.query(Mailbox).filter_by(id=mailbox_id, user_id=user.id).one_or_none()
    if mailbox is None:
        return output.getvalue()

    query = (
        db.query(EmailMessage, Classification, Recommendation)
        .outerjoin(Classification, Classification.message_id == EmailMessage.id)
        .outerjoin(Recommendation, Recommendation.message_id == EmailMessage.id)
        .filter(EmailMessage.mailbox_id == mailbox.id)
        .order_by(EmailMessage.received_at.desc())
    )

    for msg, cls, rec in query.yield_per(500):
        reasons_list = (rec.reasons if rec and rec.reasons else []) or []
        reasons_text = "; ".join(
            r.get("detail", str(r)) if isinstance(r, dict) else str(r)
            for r in reasons_list
        )
        writer.writerow(
            [
                _safe_csv_cell(msg.gmail_message_id),
                _safe_csv_cell(msg.sender_email),
                _safe_csv_cell(msg.sender_domain),
                _safe_csv_cell(msg.subject),
                msg.received_at.isoformat() if msg.received_at else "",
                _safe_csv_cell(cls.category if cls else ""),
                _safe_csv_cell(cls.source if cls else ""),
                cls.confidence if cls and cls.confidence is not None else "",
                _safe_csv_cell(rec.action if rec else ""),
                rec.confidence if rec else "",
                _safe_csv_cell(rec.risk if rec else ""),
                _safe_csv_cell(rec.status if rec else ""),
                bool(msg.is_starred),
                bool(msg.is_important),
                bool(msg.has_attachments),
                _safe_csv_cell(reasons_text),
            ]
        )

    return output.getvalue()
