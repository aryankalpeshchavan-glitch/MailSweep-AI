import { Link, useParams } from "react-router-dom";
import { useRecommendation } from "@/api/queries";
import { DataPanel, ErrorState, LoadingBlock } from "@/components/ui";
import { formatDate, formatPercent, humanize, riskLabel } from "@/lib/format";

export function RecommendationDetailPage() {
  const { recId = "" } = useParams();
  const query = useRecommendation(recId);

  if (query.isLoading) return <LoadingBlock label="Loading recommendation" />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        message="Could not load this recommendation."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const r = query.data;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link to="/recommendations" className="text-xs font-medium text-blue-600 hover:underline">
            ← Back to Recommendations
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {r.message.subject ?? "(no subject)"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            From {r.message.sender_name ? `${r.message.sender_name} ` : ""}
            &lt;{r.message.sender_email ?? "unknown"}&gt; · {formatDate(r.message.received_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip chip-blue">{humanize(r.action)}</span>
          <span className="chip chip-amber">{riskLabel(r.risk)}</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <DataPanel label="Recommended action">
          <p className="text-lg font-semibold text-slate-900">{humanize(r.action)}</p>
        </DataPanel>
        <DataPanel label="Confidence">
          <p className="text-lg font-semibold text-blue-700">{formatPercent(r.confidence)}</p>
        </DataPanel>
        <DataPanel label="Classification">
          <p className="text-lg font-semibold text-slate-900">
            {r.classification.category ? humanize(r.classification.category) : "Uncategorized"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Source: {r.classification.source ?? "RULE"}
          </p>
        </DataPanel>
      </div>

      <DataPanel label="Explainable reasoning">
        {!r.reasons?.length ? (
          <p className="text-sm text-slate-500">No detailed reasons recorded.</p>
        ) : (
          <ul className="space-y-2 text-sm text-slate-700">
            {r.reasons.map((reason, idx) => {
              const code = typeof reason === "string" ? "signal" : reason.code;
              const detail = typeof reason === "string" ? reason : reason.detail;
              return (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="chip mt-0.5">{code}</span>
                  <span>{detail}</span>
                </li>
              );
            })}
          </ul>
        )}
        {r.classification.ai_reasoning && (
          <div className="mt-4 rounded-md border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
            <span className="font-semibold">Optional AI note:</span> {r.classification.ai_reasoning}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
