"use client";

import { CalendarClock, ListTodo, Mail } from "lucide-react";
import { useInit } from "@/lib/hooks";
import { activeRecord } from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

/** Live mode: nothing here until Run AI Agent answers. No fixture text. */
export function LiveNextBestStepCard() {
  const { liveNbs, reasoning, nbsSource, showToast, pinnedRecordIds } = useWorkspaceStore();
  const records = useInit().data?.records ?? [];
  const rec = activeRecord(records, pinnedRecordIds);

  const shell = (children: React.ReactNode) => (
    <section aria-labelledby="nbs-heading" className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="nbs-heading" className="text-sm font-semibold text-slate-900">
          Next Best Step
        </h2>
        <div className="flex items-center gap-2">
          {rec && <SfLink label={`Open ${rec.type} ↗`} object={rec.type} id={rec.id} />}
          {liveNbs && nbsSource && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] text-emerald-800">{nbsSource}</span>}
        </div>
      </div>
      {children}
    </section>
  );

  if (!liveNbs && !reasoning) {
    return shell(
      <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        No recommendation yet. Pin a record or pick a playbook, then click <strong>Run AI Agent</strong>.
      </p>,
    );
  }
  if (!liveNbs || Object.keys(liveNbs).length === 0) {
    return shell(
      <div role="status" className="animate-pulse space-y-2">
        <span className="sr-only">Generating a recommendation…</span>
        <div className="h-10 rounded-lg bg-slate-100" />
        <div className="h-3 w-4/5 rounded bg-slate-100" />
      </div>,
    );
  }

  const n = liveNbs;
  const actions = [
    { label: "Draft Email", desc: n.emailDesc, cls: "bg-sr-blue", Icon: Mail },
    { label: "Schedule Call", desc: n.callDesc, cls: "bg-sr-green", Icon: CalendarClock },
    { label: "Assign Task", desc: n.taskDesc, cls: "bg-sr-purple", Icon: ListTodo },
  ];
  return shell(
    <>
      <p className="rounded-lg bg-slate-50 p-3 text-sm font-medium leading-snug text-slate-900">{n.nbsHeadline ?? "…"}</p>
      {n.nbsRationale && (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          <strong className="font-semibold text-slate-800">Why:</strong> {n.nbsRationale.replace(/^Why:\s*/i, "")}
        </p>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {actions.map(({ label, desc, cls, Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => showToast(`${label} is not connected yet. Suggestion: ${desc ?? ""}`)}
            className={`rounded-lg p-3 text-left text-white ${cls}`}
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {label}
            </span>
            <span className="mt-1 block text-[11px] leading-snug text-white/85">{desc ?? "…"}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
        {n.confidence && <span>LLM Confidence: <strong className="text-slate-700">{n.confidence}</strong></span>}
        {n.impact && <span>• Est. Deal Impact: <strong className="text-emerald-700">{n.impact}</strong></span>}
        {n.priority && <span>• Priority: <strong className="text-amber-700">{n.priority}</strong></span>}
      </div>
    </>,
  );
}
