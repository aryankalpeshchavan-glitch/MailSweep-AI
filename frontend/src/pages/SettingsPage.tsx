import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  buildGoogleLoginUrl,
  createRule,
  deleteRule,
  postGoogleDisconnect,
} from "@/api/endpoints";
import { authKeys, ruleKeys, useRules } from "@/api/queries";
import { useAuth } from "@/context/useAuth";
import { DataPanel } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { RuleKind } from "@/types/api";

export function SettingsPage() {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const rulesQuery = useRules();

  const [ruleName, setRuleName] = useState("");
  const [ruleKind, setRuleKind] = useState<RuleKind>("PROTECT");
  const [domainValue, setDomainValue] = useState("");
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const disconnect = useMutation({
    mutationFn: postGoogleDisconnect,
    onSuccess: () => {
      setConfirmDisconnect(false);
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["mailbox"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
  });

  const addRule = useMutation({
    mutationFn: createRule,
    onSuccess: () => {
      setRuleName("");
      setDomainValue("");
      void queryClient.invalidateQueries({ queryKey: ruleKeys.all });
    },
  });

  const removeRule = useMutation({
    mutationFn: deleteRule,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ruleKeys.all }),
  });

  const gmail = status?.gmail_connection;

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !domainValue.trim()) return;
    addRule.mutate({
      name: ruleName.trim(),
      kind: ruleKind,
      match_all: true,
      conditions: [
        {
          field: "sender_domain",
          op: "equals",
          value: domainValue.trim().toLowerCase(),
        },
      ],
    });
  };

  return (
    <div className="mx-auto max-w-container space-y-6">
      <div>
        <p className="data-label data-label-accent mb-1">SETTINGS</p>
        <h1 className="text-headline-lg text-slate-900">Account &amp; Rules</h1>
        <p className="mt-1 text-body-sm text-slate-600">
          Manage your Gmail OAuth connection, inspect granted scopes, and configure domain
          protection or cleanup rules.
        </p>
      </div>

      {/* Gmail Connection */}
      <DataPanel label="Gmail OAuth connection">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              {gmail?.connected ? `Connected: ${gmail.email}` : "Not connected"}
            </p>
            {gmail?.connected_at && (
              <p className="text-xs text-slate-500">
                Connected on {formatDate(gmail.connected_at)}
              </p>
            )}
            {gmail?.granted_scopes && gmail.granted_scopes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {gmail.granted_scopes.map((scope) => (
                  <span key={scope} className="chip">
                    {scope}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!gmail?.connected ? (
              <a href={buildGoogleLoginUrl("/settings")} className="btn btn-primary text-sm">
                Connect Gmail
              </a>
            ) : !confirmDisconnect ? (
              <button
                type="button"
                className="btn btn-danger text-sm"
                onClick={() => setConfirmDisconnect(true)}
              >
                Disconnect Gmail
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-danger text-sm"
                  disabled={disconnect.isPending}
                  onClick={() => disconnect.mutate()}
                >
                  {disconnect.isPending ? "Disconnecting…" : "Confirm disconnect & purge cache"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary text-sm"
                  onClick={() => setConfirmDisconnect(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Disconnecting revokes your Google OAuth grant and purges all cached mailbox metadata,
          classifications, and recommendations from MailSweep.
        </p>
      </DataPanel>

      {/* Rules */}
      <DataPanel label="Protection & cleanup rules">
        <form onSubmit={handleCreateRule} className="mb-6 grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            className="input"
            placeholder="Rule name (e.g. Keep Bank)"
            value={ruleName}
            onChange={(e) => setRuleName(e.target.value)}
          />
          <select
            className="input"
            value={ruleKind}
            onChange={(e) => setRuleKind(e.target.value as RuleKind)}
          >
            <option value="PROTECT">PROTECT (Always Keep)</option>
            <option value="CLEANUP">CLEANUP (Boost Trash)</option>
          </select>
          <input
            type="text"
            className="input"
            placeholder="Sender domain (e.g. bank.com)"
            value={domainValue}
            onChange={(e) => setDomainValue(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={addRule.isPending || !ruleName.trim() || !domainValue.trim()}
          >
            {addRule.isPending ? "Adding…" : "Add rule"}
          </button>
        </form>

        {rulesQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading rules…</p>
        ) : !rulesQuery.data?.length ? (
          <p className="text-sm text-slate-500">
            No custom rules configured. Protection rules override cleanup recommendations.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {rulesQuery.data.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">{rule.name}</span>
                    <span
                      className={
                        rule.kind === "PROTECT" ? "chip chip-blue" : "chip chip-amber"
                      }
                    >
                      {rule.kind}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    {rule.conditions
                      .map((c) => `${c.field} ${c.op} ${String(c.value)}`)
                      .join(" AND ")}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost px-3 py-1 text-xs text-red-700 hover:bg-red-50"
                  disabled={removeRule.isPending}
                  onClick={() => removeRule.mutate(rule.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
