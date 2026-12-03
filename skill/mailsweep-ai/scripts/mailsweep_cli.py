#!/usr/bin/env python3
"""Minimal, zero-dependency CLI for the MailSweep-AI agent skill.

Intentionally omits plan approval / Trash execution commands so an autonomous
agent can never execute destructive Gmail operations without human UI approval.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


def _request(method: str, path: str, *, body: dict | None = None) -> dict:
    base_url = os.environ.get("MAILSWEEP_BASE_URL", "http://localhost:8000").rstrip("/")
    session_cookie = os.environ.get("MAILSWEEP_SESSION_COOKIE", "").strip()

    url = f"{base_url}{path}"
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if session_cookie:
        headers["Cookie"] = f"mailsweep_session={session_cookie}"

    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        print(
            json.dumps({"error": f"HTTP {exc.code}", "detail": err_body}, indent=2),
            file=sys.stderr,
        )
        sys.exit(1)
    except urllib.error.URLError as exc:
        print(
            json.dumps({"error": "connection_failed", "detail": str(exc.reason)}, indent=2),
            file=sys.stderr,
        )
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="MailSweep-AI read-only & preview CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("health", help="Check backend health")
    sub.add_parser("summary", help="Get mailbox summary")
    sub.add_parser("report", help="Get latest persisted analysis report")
    sub.add_parser("analyze", help="Start a metadata-only mailbox analysis job")

    rec_p = sub.add_parser("recommendations", help="List cleanup recommendations")
    rec_p.add_argument("--action", choices=["MOVE_TO_TRASH", "REVIEW", "KEEP"])
    rec_p.add_argument("--risk", choices=["LOW", "MEDIUM", "HIGH"])
    rec_p.add_argument("--category")
    rec_p.add_argument("--page", type=int, default=1)
    rec_p.add_argument("--page-size", type=int, default=20)

    prev_p = sub.add_parser(
        "preview", help="Create an immutable PENDING_APPROVAL cleanup preview"
    )
    prev_p.add_argument("--ids", nargs="+", required=True, help="Recommendation UUIDs")

    args = parser.parse_args()

    if args.command == "health":
        result = _request("GET", "/api/health")
    elif args.command == "summary":
        result = _request("GET", "/api/mailbox/summary")
    elif args.command == "report":
        result = _request("GET", "/api/reports/latest")
    elif args.command == "analyze":
        result = _request("POST", "/api/analysis/start")
    elif args.command == "recommendations":
        params = {
            k: v
            for k, v in {
                "action": args.action,
                "risk": args.risk,
                "category": args.category,
                "page": args.page,
                "page_size": args.page_size,
            }.items()
            if v is not None
        }
        qs = urllib.parse.urlencode(params)
        result = _request("GET", f"/api/recommendations?{qs}")
    elif args.command == "preview":
        result = _request(
            "POST",
            "/api/cleanup/preview",
            body={"recommendation_ids": args.ids},
        )
    else:
        parser.error(f"Unknown command: {args.command}")
        return

    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
