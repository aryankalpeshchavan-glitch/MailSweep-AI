"""Server-side PDF analysis report generator using ReportLab."""

from __future__ import annotations

import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

_SLATE_900 = colors.HexColor("#0F172A")
_SLATE_700 = colors.HexColor("#334155")
_SLATE_500 = colors.HexColor("#64748B")
_SLATE_200 = colors.HexColor("#E2E8F0")
_SLATE_50 = colors.HexColor("#F8FAFC")
_ACCENT_BLUE = colors.HexColor("#2563EB")


class _NumberedCanvas(canvas.Canvas):
    """Canvas that renders 'Page X of Y' in the footer of every page."""

    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        self._saved_page_states: list[dict] = []

    def showPage(self) -> None:  # noqa: N802 - ReportLab API
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_footer(num_pages)
            super().showPage()
        super().save()

    def _draw_footer(self, page_count: int) -> None:
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(_SLATE_500)
        self.drawString(
            0.75 * inch,
            0.5 * inch,
            "MailSweep AI — Metadata-Only Mailbox Analysis Report",
        )
        self.drawRightString(
            letter[0] - 0.75 * inch,
            0.5 * inch,
            f"Page {self._pageNumber} of {page_count}",
        )
        self.restoreState()


def generate_report_pdf(report: dict) -> bytes:
    """Render a structured analysis report dictionary into a PDF byte buffer."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=0.75 * inch,
        rightMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.85 * inch,
        title="MailSweep AI — Mailbox Analysis Report",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=_SLATE_900,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        textColor=_SLATE_500,
        spaceAfter=14,
    )
    h2_style = ParagraphStyle(
        "SectionH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=13,
        textColor=_SLATE_900,
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "ReportBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13.5,
        textColor=_SLATE_700,
        spaceAfter=6,
    )
    cell_style = ParagraphStyle(
        "TableCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11,
        textColor=_SLATE_700,
    )

    ov = report["overview"]
    cleanup = report["cleanup_opportunities"]
    rec_actions = cleanup["recommended_actions"]
    exec_actions = cleanup["executed_actions"]
    risk = report["risk_analysis"]
    summary = report["summary"]

    elements: list = []

    # Header
    elements.append(Paragraph("MailSweep AI — Mailbox Analysis Report", title_style))
    elements.append(
        Paragraph(
            f"Mailbox: {escape(str(ov['mailbox_email']))} &nbsp;|&nbsp; "
            f"Report ID: {escape(str(ov['report_id']))} &nbsp;|&nbsp; "
            f"Date: {escape(str(ov['analysis_date'])[:19].replace('T', ' '))} UTC &nbsp;|&nbsp; "
            f"Status: {escape(str(ov['status']))}",
            subtitle_style,
        )
    )

    # Overview KPI Table
    elements.append(Paragraph("A. Report Overview", h2_style))
    overview_data = [
        [
            "Discovered",
            "Retrieved",
            "Skipped",
            "Classified",
            "Trash",
            "Review",
            "Protected",
        ],
        [
            str(ov["messages_discovered"]),
            str(ov["messages_retrieved"]),
            str(ov["messages_skipped"]),
            str(ov["messages_classified"]),
            str(rec_actions["move_to_trash"]),
            str(rec_actions["review"]),
            str(rec_actions["keep"]),
        ],
    ]
    elements.append(_styled_table(overview_data, col_widths=[0.95 * inch] * 7))
    elements.append(Spacer(1, 8))
    elements.append(
        Paragraph(
            f"<b>Execution Status:</b> {escape(summary['execution_status_summary'])}",
            body_style,
        )
    )

    # Category Analysis
    elements.append(Paragraph("B. Category Analysis", h2_style))
    categories = report.get("categories") or []
    if categories:
        cat_rows = [["Category", "Messages", "Share", "Avg. Conf.", "Review", "Explanation"]]
        for c in categories:
            avg_conf = (
                f"{round(float(c['avg_confidence']) * 100)}%"
                if c.get("avg_confidence") is not None
                else "-"
            )
            cat_rows.append(
                [
                    Paragraph(escape(str(c["category"]).replace("_", " ").title()), cell_style),
                    str(c["count"]),
                    f"{c['percentage']}%",
                    avg_conf,
                    str(c.get("review_count", 0)),
                    Paragraph(escape(str(c["explanation"])), cell_style),
                ]
            )
        cat_widths = [1.35 * inch, 0.7 * inch, 0.6 * inch, 0.75 * inch, 0.6 * inch, 3.0 * inch]
        elements.append(_styled_table(cat_rows, col_widths=cat_widths))
    else:
        elements.append(Paragraph("No classified messages available for this report.", body_style))

    # Sender Intelligence
    elements.append(Paragraph("C. Sender & Domain Intelligence", h2_style))
    top_domains = (report.get("sender_intelligence") or {}).get("top_domains") or []
    if top_domains:
        dom_rows = [["Top Domain", "Messages", "Oldest Message", "Newest Message"]]
        for d in top_domains[:10]:
            dom_rows.append(
                [
                    Paragraph(escape(str(d["sender_domain"] or "-")), cell_style),
                    str(d["message_count"]),
                    str(d["oldest_at"])[:10] if d.get("oldest_at") else "-",
                    str(d["newest_at"])[:10] if d.get("newest_at") else "-",
                ]
            )
        dom_widths = [3.2 * inch, 1.0 * inch, 1.4 * inch, 1.4 * inch]
        elements.append(_styled_table(dom_rows, col_widths=dom_widths))
    else:
        elements.append(Paragraph("No sender domains recorded.", body_style))

    # Risk Analysis
    elements.append(Paragraph("D. Risk & Protection Breakdown", h2_style))
    risk_rows = [
        [
            "Low Risk",
            "Medium Risk",
            "High Risk",
            "Starred",
            "Important",
            "Uncertain",
        ],
        [
            str(risk["low_risk_count"]),
            str(risk["medium_risk_count"]),
            str(risk["high_risk_count"]),
            str(risk["starred_protected_count"]),
            str(risk["important_protected_count"]),
            str(risk["uncertain_count"]),
        ],
    ]
    elements.append(_styled_table(risk_rows, col_widths=[1.15 * inch] * 6))

    # Sample Explainable Recommendations
    elements.append(
        Paragraph("E. Top Explainable Recommendations (Recommended Actions Only)", h2_style)
    )
    samples = cleanup.get("sample_recommendations") or []
    if samples:
        rec_rows = [["Subject", "Domain", "Action", "Risk", "Conf.", "Reasoning"]]
        for s in samples[:12]:
            reasons = s.get("reasons") or []
            reason_text = "; ".join(
                r.get("detail", str(r)) if isinstance(r, dict) else str(r) for r in reasons[:2]
            )
            rec_rows.append(
                [
                    Paragraph(escape(str(s.get("subject") or "(no subject)")[:60]), cell_style),
                    Paragraph(escape(str(s.get("sender_domain") or "-")), cell_style),
                    str(s["action"]),
                    str(s["risk"]),
                    f"{round(float(s.get('confidence') or 0) * 100)}%",
                    Paragraph(escape(reason_text[:110]), cell_style),
                ]
            )
        rec_widths = [1.55 * inch, 1.15 * inch, 0.95 * inch, 0.65 * inch, 0.55 * inch, 2.15 * inch]
        elements.append(_styled_table(rec_rows, col_widths=rec_widths))
    else:
        elements.append(Paragraph("No pending Trash or Review recommendations.", body_style))

    # Final Summary & Privacy Statement
    elements.append(Paragraph("F. Final Summary & Privacy Statement", h2_style))
    for key in (
        "discovered_summary",
        "cleanup_potential_summary",
        "review_needed_summary",
        "protected_summary",
        "execution_status_summary",
    ):
        elements.append(Paragraph(f"&bull; {escape(summary[key])}", body_style))

    elements.append(Spacer(1, 6))
    elements.append(
        Paragraph(
            f"<b>Privacy Guarantee:</b> {escape(summary['privacy_statement'])} "
            f"(Total cleanup plans created: {exec_actions['total_cleanup_plans']}, "
            f"messages moved to Trash: {exec_actions['messages_trashed']}.)",
            body_style,
        )
    )

    doc.build(elements, canvasmaker=_NumberedCanvas)
    return buf.getvalue()


def _styled_table(data: list[list], *, col_widths: list[float]) -> Table:
    table = Table(data, colWidths=col_widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), _SLATE_900),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 7),
                ("TOPPADDING", (0, 0), (-1, 0), 7),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, _SLATE_50]),
                ("GRID", (0, 0), (-1, -1), 0.5, _SLATE_200),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 1), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 1), (-1, -1), 5),
            ]
        )
    )
    return table
