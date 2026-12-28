"use client";

import { CalendarClock, ListTodo, Mail } from "lucide-react";
import { isDemoMode } from "@/lib/config";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { LiveNextBestStepCard } from "./LiveNextBestStepCard";

export function NextBestStepCard() {
  return isDemoMode ? <DemoNextBestStepCard /> : <LiveNextBestStepCard />;
}

function DemoNextBestStepCard() {
  const { entities, activeEntityKey, nbsSource, showToast, reasoning, nbsFresh } = useWorkspaceStore();
  const e = entities[activeEntityKey];
  const rationale = e.nbsRationale.replace(/^Why:\s*/i, "");

  const actions = [
    { label: "Draft Email", desc: e.emailDesc, cls: "bg-sr-blue hover:bg-[#1858b8]", Icon: Mail, toast: "Draft Email" },
    { label: "Schedule Call", desc: e.callDesc, cls: "bg-sr-green hover:bg-[#116a32]", Icon: CalendarClock, toast: "Schedule Call" },
    { label: "Assign Task", desc: e.taskDesc, cls: "bg-sr-purple hover:bg-[#6a2ed4]", Icon: ListTodo, toast: "Assign Task" },
  ];

  if (reasoning && !nbsFresh) {
    return (
      <section aria-labelledby="nbs-heading" aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="nbs-heading" className="mb-3 text-sm font-semibold text-slate-900">
          Next Best Step
        </h2>
        <div role="status" className="animate-pulse space-y-2">
          <span className="sr-only">Generating a new recommendation…</span>
          <div className="h-10 rounded-lg bg-slate-100" />
          <div className="h-3 w-4/5 rounded bg-slate-100" />
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="h-16 rounded-lg bg-slate-100" />
            <div className="h-16 rounded-lg bg-slate-100" />
            <div className="h-16 rounded-lg bg-slate-100" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="nbs-heading" className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="nbs-heading" className="text-sm font-semibold text-slate-900">
          Next Best Step
        </h2>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] text-emerald-800">
          {nbsSource ?? `Grounded in live CRM • ${e.accountName}`}
        </span>
      </div>

      <p className="rounded-lg bg-slate-50 p-3 text-sm font-medium leading-snug text-slate-900">{e.nbsHeadline}</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        <strong className="font-semibold text-slate-800">Why:</strong> {rationale}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {actions.map(({ label, desc, cls, Icon, toast }) => (
          <button
            key={label}
            type="button"
            onClick={() => showToast(`Demo Mode: ${toast} is not sent. ${desc}`)}
            className={`rounded-lg p-3 text-left text-white transition ${cls}`}
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {label}
            </span>
            <span className="mt-1 block text-[11px] leading-snug text-white/85">{desc}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
        <span>
          LLM Confidence: <strong className="text-slate-700">{e.confidence}</strong>
        </span>
        <span aria-hidden>•</span>
        <span>
          Est. Deal Impact: <strong className="text-emerald-700">{e.impact}</strong>
        </span>
        <span aria-hidden>•</span>
        <span>
          Priority: <strong className="text-amber-700">{e.priority}</strong>
        </span>
        <span aria-hidden>•</span>
        <span>Updated just now</span>
      </div>
    </section>
  );
}
