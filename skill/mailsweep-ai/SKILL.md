---
name: mailsweep-ai
version: 1.0.0
description: Privacy-conscious Gmail intelligence and cleanup assistant. Inspects mailbox statistics, sender volume, promotional/newsletter clutter, explainable recommendations, analysis reports, and safe cleanup previews using metadata only.
---

# MailSweep-AI Agent Skill

## Purpose
Enable AI agents to help users understand their Gmail inbox, identify promotional and newsletter clutter, inspect sender volume, review explainable cleanup recommendations with separate confidence and risk scores, generate analysis reports, and prepare non-destructive cleanup previews.

## Safety Restrictions (Mandatory)
1. **Never delete emails automatically.**
2. **Never approve or execute a cleanup plan** without explicit human confirmation in the MailSweep web UI.
3. **Never expose Gmail OAuth tokens, refresh tokens, or session cookies** in logs or responses.
4. **Never fetch email bodies or attachments.** MailSweep operates strictly on message metadata (`From`, `Subject`, `Date`, `List-Unsubscribe`, labels, attachment flags).
5. **Always explain risk and confidence separately** when presenting recommendations to the user.

## Installation & Configuration
1. Ensure a MailSweep-AI backend instance is running (local or self-hosted) and you have authenticated via Google OAuth in the web UI.
2. Export the required environment variables:
   - `MAILSWEEP_BASE_URL`: Base URL of your MailSweep-AI backend (e.g., `http://localhost:8000`).
   - `MAILSWEEP_SESSION_COOKIE`: Your authenticated `mailsweep_session` cookie value (kept secret, never printed).

## Available Capabilities & CLI Commands
Use the bundled `scripts/mailsweep_cli.py` helper (uses Python 3.11+ standard library only):

- **Check service health**:
  `python scripts/mailsweep_cli.py health`
- **Summarize mailbox statistics**:
  `python scripts/mailsweep_cli.py summary`
- **Fetch latest persisted analysis report** (overview, categories, top senders/domains, risk analysis):
  `python scripts/mailsweep_cli.py report`
- **List cleanup recommendations** (filterable by `--action MOVE_TO_TRASH|REVIEW|KEEP`, `--risk LOW|MEDIUM|HIGH`, `--category PROMOTIONAL|NEWSLETTER|...`):
  `python scripts/mailsweep_cli.py recommendations --action MOVE_TO_TRASH --risk LOW`
- **Start a metadata-only mailbox analysis**:
  `python scripts/mailsweep_cli.py analyze`
- **Prepare a non-destructive cleanup preview** (`PENDING_APPROVAL` — touches nothing on Gmail):
  `python scripts/mailsweep_cli.py preview --ids <rec_id_1> <rec_id_2>`

## Example Workflows
1. **Inbox Clutter Audit**:
   - Run `summary` and `report` to inspect total messages, category distribution, and top domains.
   - Present a clear summary distinguishing *recommended actions* from *actions actually executed*.
2. **Newsletter & Promotional Triage**:
   - Run `recommendations --action MOVE_TO_TRASH --risk LOW` to find low-risk clutter.
   - Explain the confidence score, risk level, and reason codes for each candidate.
3. **Prepare Cleanup Preview**:
   - After the user selects specific recommendation IDs, run `preview --ids ...`.
   - Direct the user to the MailSweep web UI (`/analysis`) to review and explicitly approve the plan.

## Troubleshooting
- **401 Unauthorized**: The `MAILSWEEP_SESSION_COOKIE` is missing, expired, or revoked. Re-authenticate via `/api/auth/google/login` in a browser.
- **409 Conflict on `analyze`**: An analysis job is already active. Poll `/api/analysis/active` instead of starting a duplicate job.
- **503 Service Unavailable**: Database or Redis dependency is unavailable; check `health` output.
