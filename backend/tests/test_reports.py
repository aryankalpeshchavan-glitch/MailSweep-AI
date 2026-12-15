"""Tests for analysis reports, CSV/PDF exports, and strict owner isolation."""

from __future__ import annotations

import csv
import io
from datetime import UTC, datetime, timedelta

from app.analysis.pipeline import run_mailbox_analysis
from app.auth.service import create_session, upsert_oauth_identity
from app.classifier.deterministic import classify
from app.gmail.models import GmailMessageMeta
from app.models import (
    AnalysisJob,
    Classification,
    EmailGroup,
    EmailMessage,
    Mailbox,
    Recommendation,
    User,
)
from app.recommendations.engine import recommend
from sqlalchemy.orm import Session

_SECRET = b"a" * 48


def _login_user(db: Session, client, *, email: str, sub: str) -> User:
    user, _ = upsert_oauth_identity(
        db,
        sub=sub,
        email=email,
        display_name=email.split("@")[0],
        avatar_url=None,
        scope="openid email profile",
        access_token="at",
        refresh_token="rt",
        expires_in=3600,
        secret_key=_SECRET,
    )
    token = create_session(db, user_id=user.id, ttl_days=7)
    client.cookies.set("mailsweep_session", token)
    return user


def _seed_completed_mailbox(db: Session, user: User, *, email_addr: str) -> AnalysisJob:
    mailbox = Mailbox(
        user_id=user.id,
        google_email_address=email_addr,
        last_analysis_at=datetime.now(UTC),
        total_messages_cached=2,
    )
    db.add(mailbox)
    db.flush()

    group = EmailGroup(
        mailbox_id=mailbox.id,
        group_key="grp-1",
        display_name="Shop Deals",
        primary_sender_domain="shop.example",
        primary_category="PROMOTIONAL",
        message_count=1,
    )
    db.add(group)
    db.flush()

    m1 = EmailMessage(
        mailbox_id=mailbox.id,
        gmail_message_id="gm-1",
        sender_email="deals@shop.example",
        sender_domain="shop.example",
        subject="=SUM(1,1) Flash Sale",
        received_at=datetime.now(UTC) - timedelta(days=1500),
        has_list_unsubscribe=True,
        group_id=group.id,
    )
    m2 = EmailMessage(
        mailbox_id=mailbox.id,
        gmail_message_id="gm-2",
        sender_email="security@bank.example",
        sender_domain="bank.example",
        subject="Your verification code",
        received_at=datetime.now(UTC) - timedelta(days=10),
        is_starred=True,
        is_important=True,
    )
    db.add_all([m1, m2])
    db.flush()

    db.add_all(
        [
            Classification(
                message_id=m1.id,
                category="PROMOTIONAL",
                source="RULE",
                confidence=0.9,
                risk="LOW",
                reasons=[{"code": "subject_promotional_terms", "detail": "Promotional language."}],
                classifier_version="deterministic-v2",
            ),
            Classification(
                message_id=m2.id,
                category="IMPORTANT",
                source="RULE",
                confidence=0.88,
                risk="HIGH",
                reasons=[{"code": "subject_security_terms", "detail": "Security alert."}],
                classifier_version="deterministic-v2",
            ),
        ]
    )
    db.add_all(
        [
            Recommendation(
                message_id=m1.id,
                mailbox_id=mailbox.id,
                action="MOVE_TO_TRASH",
                confidence=0.9,
                risk="LOW",
                reasons=[{"code": "category_cleanable", "detail": "Eligible promotional mail."}],
                contributing_rule_ids=[],
                status="pending",
            ),
            Recommendation(
                message_id=m2.id,
                mailbox_id=mailbox.id,
                action="KEEP",
                confidence=0.88,
                risk="HIGH",
                reasons=[{"code": "starred", "detail": "You starred this message."}],
                contributing_rule_ids=[],
                status="pending",
            ),
        ]
    )

    job = AnalysisJob(
        user_id=user.id,
        mailbox_id=mailbox.id,
        status="COMPLETED",
        messages_total=3,
        messages_processed=3,
        messages_retrieved=2,
        messages_skipped=1,
        messages_classified=2,
        started_at=datetime.now(UTC) - timedelta(minutes=1),
        completed_at=datetime.now(UTC),
    )
    db.add(job)
    db.commit()
    return job


def test_latest_report_empty_when_no_analysis(build_world):
    _settings, client, engine = build_world()
    with Session(bind=engine) as db:
        _login_user(db, client, email="fresh@example.com", sub="sub-fresh")
        resp = client.get("/api/reports/latest")
        assert resp.status_code == 200
        assert resp.json() == {"available": False, "report": None}


def test_report_json_csv_pdf_and_owner_isolation(build_world):
    _settings, client, engine = build_world()
    with Session(bind=engine) as db:
        user_a = _login_user(db, client, email="alice@example.com", sub="sub-alice")
        job_a = _seed_completed_mailbox(db, user_a, email_addr="alice@example.com")

        # Latest report
        r_latest = client.get("/api/reports/latest")
        assert r_latest.status_code == 200
        payload = r_latest.json()
        assert payload["available"] is True
        report = payload["report"]
        assert report["overview"]["report_id"] == str(job_a.id)
        assert report["overview"]["messages_discovered"] == 3
        assert report["overview"]["messages_retrieved"] == 2
        assert report["overview"]["messages_skipped"] == 1
        assert report["overview"]["modifies_gmail"] is False
        assert report["cleanup_opportunities"]["recommended_actions"]["move_to_trash"] == 1
        assert report["cleanup_opportunities"]["recommended_actions"]["keep"] == 1
        assert report["cleanup_opportunities"]["executed_actions"]["messages_trashed"] == 0

        # History
        r_hist = client.get("/api/reports/history")
        assert r_hist.status_code == 200
        assert len(r_hist.json()["items"]) == 1

        # CSV export (including formula-injection guard on '=SUM(1,1)')
        r_csv = client.get(f"/api/reports/{job_a.id}/export/csv")
        assert r_csv.status_code == 200
        assert "text/csv" in r_csv.headers["content-type"]
        rows = list(csv.DictReader(io.StringIO(r_csv.text)))
        assert len(rows) == 2
        subjects = {row["gmail_message_id"]: row["subject"] for row in rows}
        assert subjects["gm-1"].startswith("'=SUM(1,1)")

        # PDF export
        r_pdf = client.get(f"/api/reports/{job_a.id}/export/pdf")
        assert r_pdf.status_code == 200
        assert r_pdf.headers["content-type"] == "application/pdf"
        assert r_pdf.content.startswith(b"%PDF-")

        # User B isolation: cannot read or export User A's report
        _login_user(db, client, email="bob@example.com", sub="sub-bob")
        assert client.get(f"/api/reports/{job_a.id}").status_code == 404
        assert client.get(f"/api/reports/{job_a.id}/export/csv").status_code == 404
        assert client.get(f"/api/reports/{job_a.id}/export/pdf").status_code == 404


def test_classifier_v2_invoice_and_security_protection():
    invoice_meta = GmailMessageMeta(
        gmail_id="inv-1",
        sender_email="billing@cloud.example",
        sender_domain="cloud.example",
        subject="Your monthly invoice #1042",
        received_at=datetime.now(UTC) - timedelta(days=2000),
    )
    inv_cls = classify(invoice_meta)
    assert inv_cls.category == "INVOICE"
    assert inv_cls.risk == "HIGH"

    sec_meta = GmailMessageMeta(
        gmail_id="sec-1",
        sender_email="noreply@auth.example",
        sender_domain="auth.example",
        subject="Your 2FA verification code",
        received_at=datetime.now(UTC) - timedelta(days=2000),
    )
    sec_cls = classify(sec_meta)
    assert sec_cls.category == "IMPORTANT"
    assert sec_cls.risk == "HIGH"

    rec = recommend(
        classification_category=sec_cls.category,
        classification_confidence=sec_cls.confidence,
        classification_risk=sec_cls.risk,
        received_at=sec_meta.received_at,
        is_starred=False,
        is_important=False,
        has_attachments=False,
        retention_years=3,
    )
    assert rec.action == "KEEP"


def test_pipeline_records_skipped_messages(build_world):
    settings, _client, engine = build_world()
    with Session(bind=engine) as db:
        user = User(email="skip@example.com", display_name="Skip")
        db.add(user)
        db.flush()
        mailbox = Mailbox(user_id=user.id, google_email_address="skip@example.com")
        db.add(mailbox)
        db.flush()
        job = AnalysisJob(user_id=user.id, mailbox_id=mailbox.id)
        db.add(job)
        db.commit()

        class PartialFailGmail:
            def __init__(self, items: dict[str, GmailMessageMeta]) -> None:
                self._items = items

            def list_message_ids(self, *, page_size: int, max_total: int) -> list[str]:
                return list(self._items.keys())[:max_total]

            def get_metadata(self, message_id: str) -> GmailMessageMeta:
                if message_id == "m2":
                    raise RuntimeError("transient failure")
                return self._items[message_id]

            def trash_message(self, message_id: str) -> None:
                return None

            def close(self) -> None:
                return None

        gmail = PartialFailGmail(
            {
                "m1": GmailMessageMeta(
                    gmail_id="m1",
                    sender_email="deals@shop.example",
                    sender_domain="shop.example",
                    subject="Flash sale",
                    received_at=datetime.now(UTC) - timedelta(days=1500),
                    label_ids=["CATEGORY_PROMOTIONS"],
                ),
                "m2": GmailMessageMeta(gmail_id="m2"),
            }
        )
        run_mailbox_analysis(
            db,
            job_id=str(job.id),
            gmail=gmail,
            settings=settings,
        )
        db.refresh(job)
        assert job.status == "COMPLETED"
        assert job.messages_total == 2
        assert job.messages_retrieved == 1
        assert job.messages_skipped == 1
        assert job.messages_classified == 1


def test_transactional_protection_recommendations_search_and_job_cancel(build_world):
    tx_meta = GmailMessageMeta(
        gmail_id="tx-1",
        sender_email="orders@store.example",
        sender_domain="store.example",
        subject="Shipping confirmation for your order",
        received_at=datetime.now(UTC) - timedelta(days=2000),
    )
    tx_cls = classify(tx_meta)
    assert tx_cls.category == "TRANSACTIONAL"
    assert tx_cls.risk == "HIGH"
    tx_rec = recommend(
        classification_category=tx_cls.category,
        classification_confidence=tx_cls.confidence,
        classification_risk=tx_cls.risk,
        received_at=tx_meta.received_at,
        is_starred=False,
        is_important=False,
        has_attachments=False,
        retention_years=3,
    )
    assert tx_rec.action == "KEEP"

    _settings, client, engine = build_world()
    with Session(bind=engine) as db:
        user = _login_user(db, client, email="search@example.com", sub="sub-search")
        _seed_completed_mailbox(db, user, email_addr="search@example.com")

        # Search filter q=Flash should return gm-1 only
        resp = client.get("/api/recommendations", params={"q": "Flash"})
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert len(items) == 1
        assert items[0]["gmail_message_id"] == "gm-1"

        # Cancel an active analysis job
        mailbox = db.query(Mailbox).filter_by(user_id=user.id).one()
        active_job = AnalysisJob(user_id=user.id, mailbox_id=mailbox.id, status="RUNNING")
        db.add(active_job)
        db.commit()

        cancel_resp = client.post(f"/api/analysis/jobs/{active_job.id}/cancel")
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["status"] == "CANCELLED"

