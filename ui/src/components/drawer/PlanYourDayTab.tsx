"use client";

import { PLAN_KPIS, PLAN_PRIORITIES, PLAN_WATCHLIST } from "@/lib/mock-data";
import { useInit, usePlan } from "@/lib/hooks";
import { ApiError } from "@/lib/api-client";
import type { EntityKey } from "@/lib/types";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

const compact = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);

// Demo fixtures know which console entity each priority belongs to; live plans only have text.
const entityFor = (title: string, label?: string): EntityKey | undefined =>
  PLAN_PRIORITIES.find((p) => p.title === title)?.entityKey ?? PLAN_WATCHLIST.find((w) => w.label === label)?.entityKey;

export function PlanYourDayTab() {
  const { completedTasks, toggleTask, openView, selectEntity, loadDealIntoPrompt, analyzeRecord, runLiveAction } = useWorkspaceStore();
  const q = useInit();
  const planQ = usePlan(Boolean(q.data?.planPending));

  if (q.isPending) {
    return (
      <p role="status" className="text-xs text-slate-500">
        Loading your pipeline…
      </p>
    );
  }
  if (q.isError) {
    const unauth = q.error instanceof ApiError && q.error.status === 401;
    return (
      <div role="alert" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        <p>{unauth ? "Sign in with Salesforce to load your pipeline." : q.error.message}</p>
        {unauth ? (
          /* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js endpoint needs a full-page navigation */
          <a href="/api/auth/signin?callbackUrl=/" className="font-semibold underline">
            Sign in with Salesforce
          </a>
        ) : (
          <button type="button" onClick={() => q.refetch()} className="font-semibold underline">
            Retry
          </button>
        )}
      </div>
    );
  }

  const d = q.data;
  const plan = d.plan ?? planQ.data?.plan ?? null;
  const planError = d.planError ?? planQ.data?.planError ?? (planQ.isError ? planQ.error.message : undefined);
  const planLoading = Boolean(d.planPending) && planQ.isPending;
  const kpis = d.demo
    ? PLAN_KPIS
    : [
        { value: compact(d.atStake), label: "At Stake" },
        { value: `${d.counts.opportunities} Deals`, label: "Active" },
        { value: `${plan?.watchlist.length ?? 0} Risks`, label: "Watchlist" },
      ];

  const typeOf = (id?: string) => d.records.find((r) => r.id === id)?.type ?? "";

  const open = (title: string, label?: string, recordId?: string) => {
    const rec = !d.demo && recordId ? d.records.find((r) => r.id === recordId) : undefined;
    if (rec) return analyzeRecord(rec);
    if (!d.demo) {
      // Live item with no Salesforce record: start fresh with a prompt about it, no leftover pins.
      const subject = label ?? title;
      return runLiveAction({ title: subject, records: [], prompt: `Analyze ${subject} using my live Salesforce data and recommend the fastest path to close.` });
    }
    const key = entityFor(title, label);
    if (key) selectEntity(key);
    else
      loadDealIntoPrompt(
        useWorkspaceStore.getState().activeEntityKey,
        `Analyze ${label ?? title} and recommend the fastest path to close.`,
      );
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">LLM-reasoned deal priorities for {d.user.name}</p>

      {planError && (
        <p role="status" className="rounded-md bg-amber-50 p-2 text-[11px] text-amber-900">
          {planError}
        </p>
      )}

      <section className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-sr-sage">AI Deal Focus</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-800">{plan?.focus ?? (planLoading ? "Generating your plan…" : "Plan not available yet.")}</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {kpis.map((k) => (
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
            <div className="text-[11px] text-slate-500">{d.counts.opportunities} open deals in view</div>
          </div>
          <button
            type="button"
            onClick={() => openView("briefing")}
            className="shrink-0 rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover"
          >
            View Briefing
          </button>
        </div>

        {(plan?.priorities ?? []).map((p) => (
          <div
            key={p.title}
            role="button"
            tabIndex={0}
            onClick={() => open(p.title, undefined, p.recordId)}
            onKeyDown={(e) => e.key === "Enter" && open(p.title, undefined, p.recordId)}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 hover:border-sr-sage/60"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-slate-800">{p.title}</div>
              <div className="text-[11px] text-slate-500">{p.detail}</div>
            </div>
            <SfLink label="Salesforce ↗" object={typeOf(p.recordId)} id={p.recordId} />
          </div>
        ))}

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-800">
              Inbound Leads — {d.counts.leads} Qualified Signals
            </div>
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
        {(plan?.tasks ?? []).map((t, i) => (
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
        {(plan?.watchlist ?? []).map((w) => (
          <div key={w.label} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:border-sr-sage/60">
            <button type="button" onClick={() => open("", w.label, w.recordId)} className="block min-w-0 flex-1 text-left">
              <span className="block font-medium text-slate-800">{w.label}</span>
              <span className="block text-[11px] text-amber-700">{w.note}</span>
            </button>
            {w.recordId && <SfLink label="Salesforce ↗" object={typeOf(w.recordId)} id={w.recordId} />}
          </div>
        ))}
      </section>
    </div>
  );
}
