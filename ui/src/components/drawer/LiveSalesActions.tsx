"use client";

import { useMemo } from "react";
import { useInit } from "@/lib/hooks";
import { actionPrompt, salesActions } from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/** Live mode Sales Actions: rule-based groups computed from your real records. */
export function LiveSalesActions() {
  const q = useInit();
  const run = useWorkspaceStore((s) => s.runLiveAction);
  const actions = useMemo(() => (q.data ? salesActions(q.data.records, new Date().toISOString().slice(0, 10)) : []), [q.data]);

  if (q.isPending) return <p role="status" className="text-xs text-slate-500">Loading your pipeline…</p>;
  if (q.isError) return <p role="alert" className="text-xs text-amber-900">Sign in with Salesforce to see actions for your data.</p>;

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Groups found in your loaded records (top open deals and leads). Selecting one pins the top 5 and fills the Prompt. Click Run AI Agent to get the next steps.
      </p>
      <ul className="space-y-2">
        {actions.map((a) => {
          const empty = a.records.length === 0;
          return (
            <li key={a.key}>
              <button
                type="button"
                disabled={empty}
                onClick={() => run({ title: a.title, records: a.records, prompt: actionPrompt(a) })}
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-sr-sage/60 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{a.title}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${empty ? "bg-slate-100 text-slate-500" : "bg-emerald-100 text-emerald-900"}`}>
                    {a.records.length}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{a.desc}</div>
                {!empty && <div className="mt-1 truncate text-[11px] text-slate-700">{a.records.slice(0, 3).map((r) => r.name).join(" · ")}</div>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
