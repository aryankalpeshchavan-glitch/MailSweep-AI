import { useState } from "react";
import {
  buildReportCsvUrl,
  buildReportPdfUrl,
} from "@/api/endpoints";
import {
  useLatestReport,
  useReport,
  useReportHistory,
} from "@/api/queries";
import { DataPanel, EmptyState, ErrorState, StatCard } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { formatDate, formatNumber, formatPercent, humanize } from "@/lib/format";
import type { AnalysisReport } from "@/types/api";

export function ReportsPage() {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const latestQuery = useLatestReport();
  const detailQuery = useReport(selectedJobId);
  const historyQuery = useReportHistory();

  const activeQuery = selectedJobId ? detailQuery : latestQuery;
  const report = activeQuery.data?.report ?? null;

  return (
    <div className="mx-auto max-w-container space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="data-label data-label-accent mb-1">REPORTS</p>
          <h1 className="text-headline-lg text-slate-900">Mailbox Analysis Reports</h1>
          <p className="mt-1 text-body-sm text-slate-600">
            Persisted mailbox intelligence, category breakdowns, sender insights, and CSV/PDF
            exports.
          </p>
        </div>

        {report && (
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={buildReportCsvUrl(report.overview.report_id)}
              className="btn btn-secondary text-sm"
              download
            >
              <Icon name="download" className="text-base" />
              Download CSV
            </a>
            <a
              href={buildReportPdfUrl(report.overview.report_id)}
              className="btn btn-primary text-sm"
              download
            >
              <Icon name="description" className="text-base" />
              Download PDF
            </a>
          </div>
        )}
      </div>

      {activeQuery.isLoading ? (
        <div className="panel h-48 animate-pulse p-6" />
      ) : activeQuery.isError ? (
        <ErrorState
          message="Could not load the analysis report."
          onRetry={() => void activeQuery.refetch()}
        />
      ) : !report ? (
        <EmptyState
          title="No completed analysis report yet"
          body="Run a mailbox analysis from the Overview page to generate your first report."
        />
      ) : (
        <ReportContent report={report} />
      )}

      {/* Report history */}
      <DataPanel label="Report history">
        {historyQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading history…</p>
        ) : historyQuery.isError ? (
          <p className="text-sm text-amber-700">Could not load report history.</p>
        ) : !historyQuery.data?.items.length ? (
          <p className="text-sm text-slate-500">No analysis runs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Discovered</th>
                  <th className="py-2 pr-4">Retrieved</th>
                  <th className="py-2 pr-4">Skipped</th>
                  <th className="py-2 pr-4">Classified</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyQuery.data.items.map((item) => (
                  <tr key={item.job_id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 text-slate-700">
                      {formatDate(item.completed_at ?? item.created_at)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={
                          item.status === "COMPLETED"
                            ? "chip chip-blue"
                            : item.status === "FAILED"
                              ? "chip chip-amber"
                              : "chip"
                        }
                      >
                        {humanize(item.status)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(item.messages_total)}</td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(item.messages_retrieved)}</td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(item.messages_skipped)}</td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(item.messages_classified)}</td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedJobId(item.job_id)}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          View
                        </button>
                        {item.status === "COMPLETED" && (
                          <>
                            <a
                              href={buildReportCsvUrl(item.job_id)}
                              className="text-xs font-medium text-slate-600 hover:underline"
                              download
                            >
                              CSV
                            </a>
                            <a
                              href={buildReportPdfUrl(item.job_id)}
                              className="text-xs font-medium text-slate-600 hover:underline"
                              download
                            >
                              PDF
                            </a>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataPanel>
    </div>
  );
}

function ReportContent({ report }: { report: AnalysisReport }) {
  const { overview, categories, sender_intelligence, cleanup_opportunities, risk_analysis, summary } =
    report;
  const recActions = cleanup_opportunities.recommended_actions;
  const execActions = cleanup_opportunities.executed_actions;

  return (
    <div className="space-y-6">
      {/* A. Overview */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
        <span className="font-semibold text-slate-900">Read-only analysis notice:</span>{" "}
        {summary.privacy_statement}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Discovered" value={formatNumber(overview.messages_discovered)} />
        <StatCard
          label="Retrieved"
          value={formatNumber(overview.messages_retrieved)}
          accent="blue"
        />
        <StatCard
          label="Skipped"
          value={formatNumber(overview.messages_skipped)}
          accent={overview.messages_skipped > 0 ? "amber" : "default"}
        />
        <StatCard label="Classified" value={formatNumber(overview.messages_classified)} />
      </div>

      {/* Recommended vs Executed */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DataPanel label="Recommended actions (not executed)" accent="blue">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-semibold text-amber-700">
                {formatNumber(recActions.move_to_trash)}
              </p>
              <p className="data-label mt-1">Trash candidates</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-indigo-700">
                {formatNumber(recActions.review)}
              </p>
              <p className="data-label mt-1">Needs review</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-slate-900">
                {formatNumber(recActions.keep)}
              </p>
              <p className="data-label mt-1">Keep / Protected</p>
            </div>
          </div>
        </DataPanel>

        <DataPanel label="Actions actually executed on Gmail">
          <div className="grid grid-cols-2 gap-4 text-center sm:grid-cols-4">
            <div>
              <p className="text-xl font-semibold text-slate-900">
                {formatNumber(execActions.suggested_count ?? recActions.move_to_trash)}
              </p>
              <p className="data-label mt-1">Suggested</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-slate-900">
                {formatNumber(execActions.previewed_count ?? 0)}
              </p>
              <p className="data-label mt-1">Previewed</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-slate-900">
                {formatNumber(execActions.messages_trashed)}
              </p>
              <p className="data-label mt-1">Moved to Trash</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-amber-700">
                {formatNumber(execActions.failed_count ?? 0)}
              </p>
              <p className="data-label mt-1">Failed</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-600">{summary.execution_status_summary}</p>
        </DataPanel>
      </div>

      {/* B. Category Analysis */}
      <DataPanel label="Category distribution">
        {categories.length === 0 ? (
          <p className="text-sm text-slate-500">No classified messages in this report.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Count</th>
                  <th className="py-2 pr-4">Share</th>
                  <th className="py-2 pr-4">Avg. Conf.</th>
                  <th className="py-2 pr-4">Review</th>
                  <th className="py-2">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.category}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {humanize(cat.category)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(cat.count)}</td>
                    <td className="py-2.5 pr-4 font-mono">{cat.percentage}%</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {cat.avg_confidence != null ? formatPercent(cat.avg_confidence) : "—"}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{formatNumber(cat.review_count ?? 0)}</td>
                    <td className="py-2.5 text-slate-600">{cat.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataPanel>

      {/* C. Sender Intelligence */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DataPanel label="Top domains">
          {sender_intelligence.top_domains.length === 0 ? (
            <p className="text-sm text-slate-500">No domains recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Domain</th>
                    <th className="py-2 pr-3">Messages</th>
                    <th className="py-2">Newest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sender_intelligence.top_domains.slice(0, 10).map((d) => (
                    <tr key={d.sender_domain}>
                      <td className="py-2 pr-3 font-mono text-xs text-slate-800">
                        {d.sender_domain}
                      </td>
                      <td className="py-2 pr-3 font-mono">{formatNumber(d.message_count)}</td>
                      <td className="py-2 text-xs text-slate-500">{formatDate(d.newest_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataPanel>

        <DataPanel label="Risk & protection analysis">
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">Low risk</p>
              <p className="mt-1 text-lg font-semibold text-blue-700">
                {formatNumber(risk_analysis.low_risk_count)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">Medium risk</p>
              <p className="mt-1 text-lg font-semibold text-indigo-700">
                {formatNumber(risk_analysis.medium_risk_count)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">High risk</p>
              <p className="mt-1 text-lg font-semibold text-amber-700">
                {formatNumber(risk_analysis.high_risk_count)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">Starred kept</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {formatNumber(risk_analysis.starred_protected_count)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">Gmail important</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {formatNumber(risk_analysis.important_protected_count)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="data-label">Uncertain</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {formatNumber(risk_analysis.uncertain_count)}
              </p>
            </div>
          </div>
        </DataPanel>
      </div>

      {/* E. Sample Recommendations */}
      {cleanup_opportunities.sample_recommendations.length > 0 && (
        <DataPanel label="Explainable recommendation highlights">
          <div className="divide-y divide-slate-100">
            {cleanup_opportunities.sample_recommendations.slice(0, 8).map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {rec.subject ?? "(no subject)"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {rec.sender_domain ?? "—"} ·{" "}
                    {rec.reasons
                      .slice(0, 2)
                      .map((r) => (typeof r === "string" ? r : r.detail))
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="chip">{humanize(rec.action)}</span>
                  <span className="chip chip-blue">{formatPercent(rec.confidence)}</span>
                </div>
              </div>
            ))}
          </div>
        </DataPanel>
      )}

      {/* F. Final Summary */}
      <DataPanel label="Executive summary">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>{summary.discovered_summary}</li>
          <li>{summary.cleanup_potential_summary}</li>
          <li>{summary.review_needed_summary}</li>
          <li>{summary.protected_summary}</li>
          <li>{summary.execution_status_summary}</li>
        </ul>
      </DataPanel>
    </div>
  );
}
