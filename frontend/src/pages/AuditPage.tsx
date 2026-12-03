import { useState } from "react";
import { useAudit } from "@/api/queries";
import { DataPanel, EmptyState, ErrorState } from "@/components/ui";
import { formatDate, humanize } from "@/lib/format";

const EVENT_FILTERS = [
  "",
  "ACCOUNT_CONNECTED",
  "ACCOUNT_DISCONNECTED",
  "ANALYSIS_STARTED",
  "ANALYSIS_COMPLETED",
  "ANALYSIS_FAILED",
  "RECOMMENDATIONS_GENERATED",
  "CLEANUP_PREVIEW_CREATED",
  "CLEANUP_APPROVED",
  "CLEANUP_COMPLETED",
  "CLEANUP_FAILED",
  "CLEANUP_CANCELLED",
  "RULE_CREATED",
  "RULE_DELETED",
];

export function AuditPage() {
  const [eventType, setEventType] = useState<string>("");
  const [page, setPage] = useState(1);
  const query = useAudit(page, 25, eventType || undefined);

  return (
    <div className="mx-auto max-w-container space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="data-label data-label-accent mb-1">AUDIT LOG</p>
          <h1 className="text-headline-lg text-slate-900">Activity &amp; Auditing</h1>
          <p className="mt-1 text-body-sm text-slate-600">
            Immutable owner-scoped record of authentication, analysis, cleanup approvals, and
            rule changes.
          </p>
        </div>

        <label className="flex items-center gap-2">
          <span className="data-label">Event</span>
          <select
            className="input w-auto"
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
          >
            {EVENT_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                {opt ? humanize(opt) : "All events"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {query.isLoading ? (
        <div className="panel h-48 animate-pulse p-6" />
      ) : query.isError ? (
        <ErrorState
          message="Could not load audit history."
          onRetry={() => void query.refetch()}
        />
      ) : !query.data?.items.length ? (
        <EmptyState
          title="No audit events yet"
          body="Actions such as connecting Gmail, running analysis, and approving cleanup plans will appear here."
        />
      ) : (
        <DataPanel label={`${query.data.total} event(s)`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Object</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-slate-600">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={
                          item.event_type.includes("FAILED")
                            ? "chip chip-amber"
                            : "chip chip-blue"
                        }
                      >
                        {humanize(item.event_type)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                      {item.object_type ?? "—"}
                    </td>
                    <td className="py-2.5 font-mono text-xs text-slate-600">
                      {item.detail && Object.keys(item.detail).length > 0
                        ? JSON.stringify(item.detail)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Page {query.data.page} · {query.data.total} total
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-secondary px-3 py-1 text-xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-secondary px-3 py-1 text-xs"
                disabled={page * query.data.page_size >= query.data.total}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </DataPanel>
      )}
    </div>
  );
}
