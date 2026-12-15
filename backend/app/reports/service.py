"""Persisted analysis report builder.

All numbers are derived strictly from persisted database rows for the
authenticated owner. Never fabricates counts or modifies Gmail.
"""

from __future__ import annotations

import uuid

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.models import (
    AnalysisJob,
    Classification,
    CleanupPlan,
    CleanupPlanItem,
    EmailGroup,
    EmailMessage,
    Mailbox,
    Recommendation,
    User,
)
from app.models.enums import AnalysisJobStatus, CleanupPlanItemStatus

_CATEGORY_EXPLANATIONS: dict[str, str] = {
    "PROMOTIONAL": "Marketing campaigns, sales, discounts, and promotional offers.",
    "NEWSLETTER": "Recurring digests, editorial subscriptions, and mailing lists.",
    "SOCIAL_NOTIFICATION": "Social network alerts, mentions, and activity notifications.",
    "AUTOMATED_NOTIFICATION": "System-generated updates, alerts, and no-reply notifications.",
    "RECEIPT": "Purchase confirmations and payment receipts (protected by default).",
    "INVOICE": "Invoices, billing statements, and tax documents (protected by default).",
    "IMPORTANT": "Security alerts, verification codes, and account-critical notices (protected).",
    "TRANSACTIONAL": "Shipping, delivery, booking, and appointment confirmations (protected).",
    "PERSONAL": "Direct personal correspondence.",
    "PROFESSIONAL": "Work and business correspondence.",
    "UNCERTAIN": "Messages without strong deterministic signals; routed to human review.",
}


def list_report_history(db: Session, *, user: User, limit: int = 25) -> list[dict]:
    """Return recent analysis runs for the authenticated user."""
    jobs = (
        db.query(AnalysisJob)
        .filter(AnalysisJob.user_id == user.id)
        .order_by(AnalysisJob.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "job_id": str(j.id),
            "status": str(j.status),
            "messages_total": j.messages_total or 0,
            "messages_retrieved": j.messages_retrieved or 0,
            "messages_skipped": j.messages_skipped or 0,
            "messages_classified": j.messages_classified or 0,
            "started_at": j.started_at.isoformat() if j.started_at else None,
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "created_at": j.created_at.isoformat() if j.created_at else None,
            "error_code": j.error_code,
        }
        for j in jobs
    ]


def resolve_report_job(
    db: Session, *, user: User, job_id: uuid.UUID | None = None
) -> AnalysisJob | None:
    """Resolve an owner-scoped AnalysisJob (specific ID or latest completed)."""
    if job_id is not None:
        return (
            db.query(AnalysisJob)
            .filter(AnalysisJob.id == job_id, AnalysisJob.user_id == user.id)
            .one_or_none()
        )
    return (
        db.query(AnalysisJob)
        .filter(
            AnalysisJob.user_id == user.id,
            AnalysisJob.status == AnalysisJobStatus.COMPLETED.value,
        )
        .order_by(AnalysisJob.completed_at.desc(), AnalysisJob.created_at.desc())
        .first()
    )


def build_analysis_report(
    db: Session, *, user: User, job: AnalysisJob
) -> dict:
    """Build a complete, owner-scoped analysis report from persisted DB state."""
    mailbox = db.query(Mailbox).filter_by(id=job.mailbox_id, user_id=user.id).one_or_none()
    mailbox_email = mailbox.google_email_address if mailbox else user.email

    if mailbox is None:
        return _empty_report(job, mailbox_email)

    total_cached = (
        db.query(func.count(EmailMessage.id))
        .filter(EmailMessage.mailbox_id == mailbox.id)
        .scalar()
        or 0
    )

    # Category distribution with avg confidence and review counts
    cat_rows = (
        db.query(
            Classification.category,
            func.count(Classification.id),
            func.avg(Classification.confidence),
            func.sum(case((Recommendation.action == "REVIEW", 1), else_=0)),
        )
        .join(EmailMessage, EmailMessage.id == Classification.message_id)
        .outerjoin(Recommendation, Recommendation.message_id == EmailMessage.id)
        .filter(EmailMessage.mailbox_id == mailbox.id)
        .group_by(Classification.category)
        .order_by(func.count(Classification.id).desc())
        .all()
    )
    total_classified_db = sum(c for _, c, _, _ in cat_rows)
    categories = [
        {
            "category": str(cat),
            "count": int(cnt),
            "percentage": (
                round((cnt / total_classified_db) * 100, 1) if total_classified_db else 0.0
            ),
            "avg_confidence": round(float(avg_conf), 2) if avg_conf is not None else None,
            "review_count": int(rev_cnt or 0),
            "explanation": _CATEGORY_EXPLANATIONS.get(str(cat), "Classified email category."),
        }
        for cat, cnt, avg_conf, rev_cnt in cat_rows
    ]

    # Top senders
    sender_rows = (
        db.query(
            EmailMessage.sender_email,
            EmailMessage.sender_domain,
            func.count(EmailMessage.id).label("cnt"),
            func.min(EmailMessage.received_at).label("oldest"),
            func.max(EmailMessage.received_at).label("newest"),
        )
        .filter(EmailMessage.mailbox_id == mailbox.id, EmailMessage.sender_email.isnot(None))
        .group_by(EmailMessage.sender_email, EmailMessage.sender_domain)
        .order_by(func.count(EmailMessage.id).desc())
        .limit(15)
        .all()
    )
    top_senders = [
        {
            "sender_email": r.sender_email,
            "sender_domain": r.sender_domain,
            "message_count": int(r.cnt),
            "oldest_at": r.oldest.isoformat() if r.oldest else None,
            "newest_at": r.newest.isoformat() if r.newest else None,
        }
        for r in sender_rows
    ]

    # Top domains
    domain_rows = (
        db.query(
            EmailMessage.sender_domain,
            func.count(EmailMessage.id).label("cnt"),
            func.min(EmailMessage.received_at).label("oldest"),
            func.max(EmailMessage.received_at).label("newest"),
        )
        .filter(EmailMessage.mailbox_id == mailbox.id, EmailMessage.sender_domain.isnot(None))
        .group_by(EmailMessage.sender_domain)
        .order_by(func.count(EmailMessage.id).desc())
        .limit(15)
        .all()
    )
    top_domains = [
        {
            "sender_domain": r.sender_domain,
            "message_count": int(r.cnt),
            "oldest_at": r.oldest.isoformat() if r.oldest else None,
            "newest_at": r.newest.isoformat() if r.newest else None,
        }
        for r in domain_rows
    ]

    # Top groups
    groups = (
        db.query(EmailGroup)
        .filter(EmailGroup.mailbox_id == mailbox.id)
        .order_by(EmailGroup.message_count.desc())
        .limit(15)
        .all()
    )
    top_groups = [
        {
            "id": str(g.id),
            "display_name": g.display_name,
            "primary_sender_domain": g.primary_sender_domain,
            "primary_category": str(g.primary_category) if g.primary_category else None,
            "message_count": g.message_count,
            "first_message_at": g.first_message_at.isoformat() if g.first_message_at else None,
            "last_message_at": g.last_message_at.isoformat() if g.last_message_at else None,
        }
        for g in groups
    ]

    # Recommendations breakdown (pending vs all)
    action_rows = (
        db.query(Recommendation.action, func.count(Recommendation.id))
        .filter(Recommendation.mailbox_id == mailbox.id, Recommendation.status == "pending")
        .group_by(Recommendation.action)
        .all()
    )
    action_map = {str(a): int(c) for a, c in action_rows}
    trash_count = action_map.get("MOVE_TO_TRASH", 0)
    review_count = action_map.get("REVIEW", 0)
    keep_count = action_map.get("KEEP", 0)

    # Risk breakdown across pending MOVE_TO_TRASH & REVIEW recommendations
    risk_rows = (
        db.query(Recommendation.risk, func.count(Recommendation.id))
        .filter(
            Recommendation.mailbox_id == mailbox.id,
            Recommendation.status == "pending",
            Recommendation.action.in_(["MOVE_TO_TRASH", "REVIEW"]),
        )
        .group_by(Recommendation.risk)
        .all()
    )
    risk_map = {str(r): int(c) for r, c in risk_rows}

    protection_counts = (
        db.query(
            func.sum(case((EmailMessage.is_starred.is_(True), 1), else_=0)).label("starred"),
            func.sum(case((EmailMessage.is_important.is_(True), 1), else_=0)).label("important"),
        )
        .filter(EmailMessage.mailbox_id == mailbox.id)
        .one()
    )
    uncertain_count = next((c["count"] for c in categories if c["category"] == "UNCERTAIN"), 0)

    # Group-level cleanup opportunities
    group_opp_rows = (
        db.query(
            EmailGroup.id,
            EmailGroup.display_name,
            EmailGroup.primary_sender_domain,
            EmailGroup.primary_category,
            func.count(Recommendation.id).label("trash_candidates"),
        )
        .join(EmailMessage, EmailMessage.group_id == EmailGroup.id)
        .join(Recommendation, Recommendation.message_id == EmailMessage.id)
        .filter(
            EmailGroup.mailbox_id == mailbox.id,
            Recommendation.status == "pending",
            Recommendation.action == "MOVE_TO_TRASH",
        )
        .group_by(
            EmailGroup.id,
            EmailGroup.display_name,
            EmailGroup.primary_sender_domain,
            EmailGroup.primary_category,
        )
        .order_by(func.count(Recommendation.id).desc())
        .limit(10)
        .all()
    )
    group_opportunities = [
        {
            "group_id": str(r.id),
            "display_name": r.display_name,
            "sender_domain": r.primary_sender_domain,
            "category": str(r.primary_category) if r.primary_category else None,
            "trash_candidates": int(r.trash_candidates),
        }
        for r in group_opp_rows
    ]

    # Sample explainable recommendations
    sample_rows = (
        db.query(Recommendation, EmailMessage, Classification)
        .join(EmailMessage, EmailMessage.id == Recommendation.message_id)
        .outerjoin(Classification, Classification.message_id == EmailMessage.id)
        .filter(
            Recommendation.mailbox_id == mailbox.id,
            Recommendation.status == "pending",
            Recommendation.action.in_(["MOVE_TO_TRASH", "REVIEW"]),
        )
        .order_by(Recommendation.confidence.desc())
        .limit(20)
        .all()
    )
    sample_recommendations = [
        {
            "id": str(rec.id),
            "subject": msg.subject,
            "sender_domain": msg.sender_domain,
            "category": str(cls.category) if cls else None,
            "action": rec.action,
            "confidence": rec.confidence,
            "risk": rec.risk,
            "reasons": rec.reasons or [],
        }
        for rec, msg, cls in sample_rows
    ]

    # Executed actions (strictly separate from recommended actions!)
    total_plans = (
        db.query(func.count(CleanupPlan.id))
        .filter(CleanupPlan.mailbox_id == mailbox.id)
        .scalar()
        or 0
    )
    previewed_count = (
        db.query(func.count(CleanupPlanItem.id))
        .join(CleanupPlan, CleanupPlan.id == CleanupPlanItem.plan_id)
        .filter(
            CleanupPlan.mailbox_id == mailbox.id,
            CleanupPlan.status == "PENDING_APPROVAL",
        )
        .scalar()
        or 0
    )
    approved_count = (
        db.query(func.count(CleanupPlanItem.id))
        .join(CleanupPlan, CleanupPlan.id == CleanupPlanItem.plan_id)
        .filter(
            CleanupPlan.mailbox_id == mailbox.id,
            CleanupPlan.status.in_(["APPROVED", "EXECUTING"]),
        )
        .scalar()
        or 0
    )
    trashed_count = (
        db.query(func.count(CleanupPlanItem.id))
        .join(CleanupPlan, CleanupPlan.id == CleanupPlanItem.plan_id)
        .filter(
            CleanupPlan.mailbox_id == mailbox.id,
            CleanupPlanItem.item_status == CleanupPlanItemStatus.TRASHED.value,
        )
        .scalar()
        or 0
    )
    failed_count = (
        db.query(func.count(CleanupPlanItem.id))
        .join(CleanupPlan, CleanupPlan.id == CleanupPlanItem.plan_id)
        .filter(
            CleanupPlan.mailbox_id == mailbox.id,
            CleanupPlanItem.item_status == CleanupPlanItemStatus.FAILED.value,
        )
        .scalar()
        or 0
    )
    attachment_count = (
        db.query(func.count(EmailMessage.id))
        .filter(EmailMessage.mailbox_id == mailbox.id, EmailMessage.has_attachments.is_(True))
        .scalar()
        or 0
    )
    cat_count_map = {c["category"]: c["count"] for c in categories}

    discovered = job.messages_total if job.messages_total is not None else total_cached
    retrieved = job.messages_retrieved if job.messages_retrieved else total_cached
    skipped = job.messages_skipped or 0
    classified = job.messages_classified if job.messages_classified else total_classified_db

    return {
        "overview": {
            "report_id": str(job.id),
            "mailbox_email": mailbox_email,
            "analysis_date": (job.completed_at or job.created_at).isoformat(),
            "status": str(job.status),
            "messages_discovered": discovered,
            "messages_retrieved": retrieved,
            "messages_skipped": skipped,
            "messages_classified": classified,
            "total_messages_cached": total_cached,
            "modifies_gmail": False,
        },
        "categories": categories,
        "sender_intelligence": {
            "top_senders": top_senders,
            "top_domains": top_domains,
            "top_groups": top_groups,
        },
        "cleanup_opportunities": {
            "recommended_actions": {
                "move_to_trash": trash_count,
                "review": review_count,
                "keep": keep_count,
                "total_recommendations": trash_count + review_count + keep_count,
            },
            "executed_actions": {
                "total_cleanup_plans": int(total_plans),
                "suggested_count": int(trash_count),
                "previewed_count": int(previewed_count),
                "approved_count": int(approved_count),
                "messages_trashed": int(trashed_count),
                "failed_count": int(failed_count),
                "any_action_executed": trashed_count > 0,
            },
            "group_opportunities": group_opportunities,
            "sample_recommendations": sample_recommendations,
        },
        "mailbox_intelligence": {
            "automated_volume": cat_count_map.get("AUTOMATED_NOTIFICATION", 0),
            "newsletter_volume": cat_count_map.get("NEWSLETTER", 0),
            "promotional_volume": cat_count_map.get("PROMOTIONAL", 0),
            "transactional_volume": (
                cat_count_map.get("TRANSACTIONAL", 0)
                + cat_count_map.get("RECEIPT", 0)
                + cat_count_map.get("INVOICE", 0)
            ),
            "attachment_messages": int(attachment_count),
        },
        "risk_analysis": {
            "low_risk_count": risk_map.get("LOW", 0),
            "medium_risk_count": risk_map.get("MEDIUM", 0),
            "high_risk_count": risk_map.get("HIGH", 0),
            "starred_protected_count": int(protection_counts.starred or 0),
            "important_protected_count": int(protection_counts.important or 0),
            "uncertain_count": int(uncertain_count),
        },
        "summary": {
            "discovered_summary": (
                f"Discovered {discovered} message(s), successfully retrieved metadata for "
                f"{retrieved} ({skipped} skipped), and classified {classified}."
            ),
            "cleanup_potential_summary": (
                f"{trash_count} message(s) are recommended for Trash as "
                "low/medium-risk cleanup candidates."
            ),
            "review_needed_summary": (
                f"{review_count} message(s) require human review due to "
                "lower confidence or uncertain signals."
            ),
            "protected_summary": (
                f"{keep_count} message(s) are recommended to keep, including "
                f"{int(protection_counts.starred or 0)} starred and "
                f"{int(protection_counts.important or 0)} Gmail-important messages."
            ),
            "execution_status_summary": (
                f"{trashed_count} message(s) have actually been moved to Gmail Trash "
                f"across {total_plans} plan(s)."
                if trashed_count > 0
                else "No Gmail messages have been modified or moved to Trash."
            ),
            "privacy_statement": (
                "MailSweep AI processes email metadata only (sender, domain, subject, timestamps, "
                "labels, and headers). Email bodies and attachments are never fetched or stored. "
                "Mailbox analysis is strictly read-only and never modifies Gmail."
            ),
        },
    }


def _empty_report(job: AnalysisJob, mailbox_email: str) -> dict:
    return {
        "overview": {
            "report_id": str(job.id),
            "mailbox_email": mailbox_email,
            "analysis_date": (job.completed_at or job.created_at).isoformat(),
            "status": str(job.status),
            "messages_discovered": job.messages_total or 0,
            "messages_retrieved": job.messages_retrieved or 0,
            "messages_skipped": job.messages_skipped or 0,
            "messages_classified": job.messages_classified or 0,
            "total_messages_cached": 0,
            "modifies_gmail": False,
        },
        "categories": [],
        "sender_intelligence": {
            "top_senders": [],
            "top_domains": [],
            "top_groups": [],
        },
        "cleanup_opportunities": {
            "recommended_actions": {
                "move_to_trash": 0,
                "review": 0,
                "keep": 0,
                "total_recommendations": 0,
            },
            "executed_actions": {
                "total_cleanup_plans": 0,
                "suggested_count": 0,
                "previewed_count": 0,
                "approved_count": 0,
                "messages_trashed": 0,
                "failed_count": 0,
                "any_action_executed": False,
            },
            "group_opportunities": [],
            "sample_recommendations": [],
        },
        "mailbox_intelligence": {
            "automated_volume": 0,
            "newsletter_volume": 0,
            "promotional_volume": 0,
            "transactional_volume": 0,
            "attachment_messages": 0,
        },
        "risk_analysis": {
            "low_risk_count": 0,
            "medium_risk_count": 0,
            "high_risk_count": 0,
            "starred_protected_count": 0,
            "important_protected_count": 0,
            "uncertain_count": 0,
        },
        "summary": {
            "discovered_summary": "No mailbox messages were persisted for this analysis.",
            "cleanup_potential_summary": "0 cleanup candidates identified.",
            "review_needed_summary": "0 messages require review.",
            "protected_summary": "0 protected messages.",
            "execution_status_summary": "No Gmail messages have been modified or moved to Trash.",
            "privacy_statement": (
                "MailSweep AI processes email metadata only. "
                "Email bodies and attachments are never fetched."
            ),
        },
    }
