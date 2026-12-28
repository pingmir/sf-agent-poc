"use client";

import { useMemo } from "react";
import { useInit } from "@/lib/hooks";
import { orderActions } from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

const MAX_ROWS = 5;

/** Live mode Order Actions: where each deal, quote and order stands, from real status. Pick a record to work on it. */
export function LiveOrderActions() {
  const q = useInit();
  const run = useWorkspaceStore((s) => s.runLiveAction);
  const actions = useMemo(() => (q.data ? orderActions(q.data.records) : []), [q.data]);

  if (q.isPending) return <p role="status" className="text-xs text-slate-500">Loading your pipeline…</p>;
  if (q.isError) return <p role="alert" className="text-xs text-amber-900">Sign in with Salesforce to see order actions for your data.</p>;

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Quote-to-cash work found in your records. Pick a record to open it in Order Management, where the steps unlock from its real status.
      </p>
      {actions.map((a) => (
        <section key={a.key} className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">{a.title}</h3>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.records.length ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-500"}`}>
              {a.records.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{a.desc}</p>
          {a.records.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-100">
              {a.records.slice(0, MAX_ROWS).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => run({ title: a.title, records: [r], pinCount: 1, prompt: `Review ${r.type} "${r.name}"${r.detail ? ` (${r.detail})` : ""} in my live Salesforce data. What blocks the next quote-to-cash step?` })}
                    className="flex w-full items-baseline justify-between gap-2 px-2 py-1.5 text-left text-[11px] hover:bg-slate-50"
                  >
                    <span className="truncate font-medium text-slate-800">{r.name}</span>
                    <span className="shrink-0 text-slate-500">{r.status ?? r.type}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {a.records.length > MAX_ROWS && <p className="mt-1 text-[11px] text-slate-500">+{a.records.length - MAX_ROWS} more in Related Records</p>}
        </section>
      ))}
    </div>
  );
}
