import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportsPage } from "./ReportsPage";

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "OK",
    json: async () => body,
  } as Response;
}

function renderReports() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });
  render(
    <QueryClientProvider client={client}>
      <ReportsPage />
    </QueryClientProvider>
  );
}

describe("ReportsPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders empty state when no completed report exists", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/reports/latest")) {
          return jsonResponse(200, { available: false, report: null });
        }
        if (url.includes("/api/reports/history")) {
          return jsonResponse(200, { items: [] });
        }
        throw new Error(`Unexpected fetch: ${url}`);
      })
    );

    renderReports();
    await screen.findByText("No completed analysis report yet");
  });

  it("renders persisted report metrics and CSV/PDF download links", async () => {
    const report = {
      overview: {
        report_id: "job-123",
        mailbox_email: "user@example.com",
        analysis_date: "2026-12-03T10:00:00+00:00",
        status: "COMPLETED",
        messages_discovered: 120,
        messages_retrieved: 118,
        messages_skipped: 2,
        messages_classified: 118,
        total_messages_cached: 118,
        modifies_gmail: false,
      },
      categories: [
        {
          category: "PROMOTIONAL",
          count: 80,
          percentage: 67.8,
          explanation: "Marketing campaigns.",
        },
      ],
      sender_intelligence: {
        top_senders: [],
        top_domains: [
          {
            sender_domain: "shop.example",
            message_count: 45,
            oldest_at: "2025-01-01T00:00:00+00:00",
            newest_at: "2026-12-01T00:00:00+00:00",
          },
        ],
        top_groups: [],
      },
      cleanup_opportunities: {
        recommended_actions: {
          move_to_trash: 50,
          review: 10,
          keep: 58,
          total_recommendations: 118,
        },
        executed_actions: {
          total_cleanup_plans: 0,
          messages_trashed: 0,
          any_action_executed: false,
        },
        group_opportunities: [],
        sample_recommendations: [],
      },
      risk_analysis: {
        low_risk_count: 50,
        medium_risk_count: 10,
        high_risk_count: 0,
        starred_protected_count: 5,
        important_protected_count: 12,
        uncertain_count: 10,
      },
      summary: {
        discovered_summary: "Discovered 120 message(s).",
        cleanup_potential_summary: "50 message(s) recommended for Trash.",
        review_needed_summary: "10 message(s) require human review.",
        protected_summary: "58 message(s) protected.",
        execution_status_summary: "No Gmail messages have been modified or moved to Trash.",
        privacy_statement: "Metadata-only analysis.",
      },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/reports/latest")) {
          return jsonResponse(200, { available: true, report });
        }
        if (url.includes("/api/reports/history")) {
          return jsonResponse(200, {
            items: [
              {
                job_id: "job-123",
                status: "COMPLETED",
                messages_total: 120,
                messages_retrieved: 118,
                messages_skipped: 2,
                messages_classified: 118,
                started_at: "2026-12-03T09:59:00+00:00",
                completed_at: "2026-12-03T10:00:00+00:00",
                created_at: "2026-12-03T09:59:00+00:00",
                error_code: null,
              },
            ],
          });
        }
        throw new Error(`Unexpected fetch: ${url}`);
      })
    );

    renderReports();
    const csvLink = await screen.findByRole("link", { name: /Download CSV/i });
    expect(csvLink).toHaveAttribute(
      "href",
      "/api/reports/job-123/export/csv"
    );
    expect(screen.getByRole("link", { name: /Download PDF/i })).toHaveAttribute(
      "href",
      "/api/reports/job-123/export/pdf"
    );
    expect(screen.getByText("shop.example")).toBeInTheDocument();
  });
});
