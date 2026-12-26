"use client";

import {
  PLAN_FOCUS,
  PLAN_KPIS,
  PLAN_PRIORITIES,
  PLAN_TASKS,
  PLAN_WATCHLIST,
} from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

export function PlanYourDayTab() {
  const { completedTasks, toggleTask, openView, selectEntity } = useWorkspaceStore();

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">LLM-reasoned deal priorities for the logged-in rep</p>

      <section className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-sr-sage">AI Deal Focus</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-800">{PLAN_FOCUS}</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {PLAN_KPIS.map((k) => (
            <div key={k.label} className="rounded-md bg-white px-1 py-1.5">
              <dt className="sr-only">{k.label}</dt>
              <dd className="text-sm font-semibold text-slate-900">{k.value}</dd>
              <div className="text-[10px] text-slate-500" aria-hidden>
                {k.label}
              </div>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">Deal-Closing Priorities</h3>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-800">Pipeline Momentum &amp; Risk Summary</div>
            <div className="text-[11px] text-slate-500">3 deals flagged for immediate action</div>
          </div>
          <button
            type="button"
            onClick={() => openView("briefing")}
            className="shrink-0 rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover"
          >
            View Briefing
          </button>
        </div>

        {PLAN_PRIORITIES.map((p) => (
          <div
            key={p.title}
            role="button"
            tabIndex={0}
            onClick={() => selectEntity(p.entityKey)}
            onKeyDown={(e) => e.key === "Enter" && selectEntity(p.entityKey)}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 hover:border-sr-sage/60"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-slate-800">{p.title}</div>
              <div className="text-[11px] text-slate-500">{p.detail}</div>
            </div>
            <SfLink label="Salesforce ↗" />
          </div>
        ))}

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-800">Inbound Leads — 4 Qualified Signals</div>
            <div className="text-[11px] text-slate-500">Matched to your open accounts</div>
          </div>
          <button
            type="button"
            onClick={() => openView("leads")}
            className="shrink-0 rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover"
          >
            View Leads
          </button>
        </div>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold text-slate-900">Priority Tasks (LLM Recommended)</h3>
        {PLAN_TASKS.map((t, i) => (
          <label key={t} className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={completedTasks.includes(i)}
              onChange={() => toggleTask(i)}
              className="mt-0.5 h-3.5 w-3.5 accent-[#618873]"
            />
            <span className={completedTasks.includes(i) ? "text-slate-400 line-through" : ""}>{t}</span>
          </label>
        ))}
      </section>

      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold text-slate-900">Accounts To Watch (At Risk)</h3>
        {PLAN_WATCHLIST.map((w) => (
          <button
            key={w.label}
            type="button"
            onClick={() => selectEntity(w.entityKey)}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-2.5 py-2 text-left text-xs hover:border-sr-sage/60"
          >
            <span className="font-medium text-slate-800">{w.label}</span>
            <span className="text-[11px] text-amber-700">{w.note}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
