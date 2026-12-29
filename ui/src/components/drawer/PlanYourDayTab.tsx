"use client";

import type { ReactNode } from "react";
import { PLAN_KPIS,PLAN_PRIORITIES, PLAN_WATCHLIST } from "@/lib/mock-data";
import { useInit, usePlan } from "@/lib/hooks";
import { ApiError } from "@/lib/api-client";
import type { EntityKey } from "@/lib/types";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { amountOf, openDeals, stageTotals } from "@/lib/live-data";
import { accountRisks, amountBars, atRiskDeals, atRiskShare, dealsInStages, donutSlices, funnelRows, riskBlocks, taskProgress } from "@/lib/plan-charts";
import { money } from "../ui/HBars";
import { ActiveZone } from "../ui/ActiveZone";
import { ActivityConsole } from "./ActivityConsole";
import { Donut, Funnel, Pie, Ring, Treemap } from "../ui/PlanCharts";
import { SfLink } from "../ui/SfLink";

// Demo fixtures know which console entity each priority belongs to; live plans only have text.
const entityFor = (title: string, label?: string): EntityKey | undefined =>
  PLAN_PRIORITIES.find((p) => p.title === title)?.entityKey ?? PLAN_WATCHLIST.find((w) => w.label === label)?.entityKey;

export function PlanYourDayTab() {
  return <PlanSections variant="panel" />;
}

/** Same bar style as the left-panel headings (CollapsiblePanel): tinted, 17px semibold, left accent. */
function PanelHeading({ id, tone, children, aside }: { id?: string; tone: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className={`flex items-center justify-between gap-3 rounded-t-lg border-l-4 border-sr-coral px-4 py-3 ${tone}`}>
      <h3 id={id} className="text-[17px] font-semibold">
        {children}
      </h3>
      {aside}
    </div>
  );
}

/** Graph on the left, data cards in an auto-fill grid on the right; the graph slot is optional (demo mode has none). */
function Split({ graph, children }: { graph?: ReactNode; children: ReactNode }) {
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] content-start gap-2";
  if (!graph) return <div className={grid}>{children}</div>;
  return (
    <div className="grid items-start gap-3 @md:grid-cols-[minmax(9rem,11rem)_minmax(0,1fr)]">
      {graph}
      <div className={grid}>{children}</div>
    </div>
  );
}

/** Large numbered heading for a Plan Your Day section, so the rep can track where they are in the work. */
function SectionHeading({ n, title }: { n: number; title: string }) {
  return (
    <h3 className="flex items-center gap-3 text-base font-bold text-slate-900">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-lg font-extrabold text-slate-800">
        {n}
      </span>
      {title}
    </h3>
  );
}

export function PlanSections({ variant }: { variant: "panel" | "main" }) {
  const { completedTasks, toggleTask, openView, selectEntity, loadDealIntoPrompt, analyzeRecord, runLiveAction, openDrill } = useWorkspaceStore();
  const drillKey = useWorkspaceStore((s) => s.drill?.key);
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
        { value: money(d.atStake), label: "At Stake" },
        { value: `${d.counts.opportunities} Deals`, label: "Active" },
        { value: `${accountRisks(d.records, new Date().toISOString().slice(0, 10), Infinity).length} Risks`, label: "At-risk accounts" },
      ];

  const typeOf = (id?: string) => d.records.find((r) => r.id === id)?.type ?? "";
  const live = !d.demo;
  const today = new Date().toISOString().slice(0, 10);
  const deals = openDeals(d.records);
  const stages = stageTotals(deals);
  const slices = donutSlices(stages.map((x) => ({ label: x.stage, value: x.amount })));
  const funnel = funnelRows(stages);
  const share = atRiskShare(d.records, today);
  const plural = (n: number) => `${n} deal${n === 1 ? "" : "s"}`;
  const showStage = (label: string, stages: string[], source: string) => {
    const rows = dealsInStages(d.records, stages);
    openDrill(`stage:${label}`, `${label} · ${plural(rows.length)}`, rows, source);
  };
  const priorityBars = amountBars((plan?.priorities ?? []).map((p) => ({ label: p.title, recordId: p.recordId })), d.records);
  const risks = accountRisks(d.records, today);
  const showMain = variant === "main" || !live;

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
    <div className="@container space-y-3">
      <p className="text-xs text-slate-500">LLM-reasoned deal priorities for {d.user.name}</p>

      {planError && (
        <p role="status" className="rounded-md bg-amber-50 p-2 text-[11px] text-amber-900">
          {planError}
        </p>
      )}

      {variant === "panel" && (
        <ActiveZone id="right:focus">
          <section className="overflow-hidden rounded-lg border border-emerald-200 bg-emerald-50/60">
            <PanelHeading tone="bg-emerald-50 text-emerald-950">AI Deal Focus</PanelHeading>
            <div className="p-3">
            <p className="line-clamp-2 text-xs leading-relaxed text-slate-800">{plan?.focus ?? (planLoading ? "Generating your plan…" : "Plan not available yet.")}</p>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
              {kpis.map((k) => {
                const card = (
                  <>
                    <dt className="sr-only">{k.label}</dt>
                    <dd className="text-sm font-semibold text-slate-900">{k.value}</dd>
                    <div className="text-[10px] text-slate-500" aria-hidden>
                      {k.label}
                    </div>
                  </>
                );
                // Live mode: each card opens the records behind its number in the data panel.
                if (!live) return <div key={k.label} className="rounded-md bg-white px-1 py-1.5">{card}</div>;
                const risk = k.label === "At-risk accounts";
                const rows = risk ? atRiskDeals(d.records, today) : deals;
                const title = risk ? "At-risk accounts" : k.label === "At Stake" ? "Open amount at stake" : "Active deals";
                return (
                  <div key={k.label} className="contents">
                    <button
                      type="button"
                      data-drill-source
                      aria-pressed={drillKey === `kpi:${k.label}`}
                      onClick={() => openDrill(`kpi:${k.label}`, `${title} · ${plural(rows.length)}`, rows, `AI Deal Focus › ${k.label}`)}
                      className={`rounded-md bg-white px-1 py-1.5 hover:bg-emerald-50 ${drillKey === `kpi:${k.label}` ? "ring-2 ring-sr-sage" : ""}`}
                    >
                      {card}
                    </button>
                  </div>
                );
              })}
            </dl>
            </div>
          </section>
        </ActiveZone>
      )}

      {live && variant === "panel" && (
        <ActiveZone id="right:pipeline">
          <section aria-labelledby="pipeline-view-heading">
            <PanelHeading
              id="pipeline-view-heading"
              tone="bg-sky-50 text-sky-950"
              aside={
                <span className="flex gap-3">
                  <button type="button" onClick={() => openView("briefing")} className="text-xs font-medium text-sr-blue hover:underline">Open briefing</button>
                  <button type="button" onClick={() => openView("leads")} className="text-xs font-medium text-sr-blue hover:underline">View leads</button>
                </span>
              }
            >
              Pipeline View
            </PanelHeading>
            <div className="grid items-start gap-2 rounded-b-lg border border-t-0 border-sky-100 p-2 @lg:grid-cols-2">
              <Donut title="Open amount by stage (click a slice)" slices={slices} total={deals.reduce((n, x) => n + (amountOf(x) ?? 0), 0)} selected={drillKey?.startsWith("stage:") ? drillKey.slice(6) : undefined} onSelect={(sl) => showStage(sl.label, sl.members, "Pipeline View › Open amount by stage (donut)")} />
              <Funnel title="Deals by stage (click a stage)" rows={funnel} selected={drillKey?.startsWith("stage:") ? drillKey.slice(6) : undefined} onSelect={(stage) => showStage(stage, [stage], "Pipeline View › Deals by stage (funnel)")} />
            </div>
          </section>
        </ActiveZone>
      )}

      {showMain && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-4">
          <section className="@container min-w-0 space-y-2">
            <SectionHeading n={1} title="Deal-Closing Priorities" />
            <Split
              graph={
                live && (
                  <Pie
                    title="Amount per priority deal (click a slice)"
                    bars={priorityBars}
                    selected={drillKey?.startsWith("deal:") ? drillKey.slice(5) : undefined}
                    onSelect={(id) => {
                      const rec = d.records.find((r) => r.id === id);
                      if (rec) openDrill(`deal:${id}`, rec.name, [rec], "Plan Your Day › Amount per priority deal (pie)");
                    }}
                  />
                )
              }
            >
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-slate-800">Pipeline Momentum &amp; Risk Summary</div>
                  <div className="text-[11px] text-slate-500">{d.counts.opportunities} open deals in view</div>
                </div>
                <button type="button" onClick={() => openView("briefing")} className="shrink-0 rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover">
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
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 hover:border-sr-sage/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-slate-800">{p.title}</div>
                    <div className="text-[11px] text-slate-500">{p.detail}</div>
                  </div>
                  <SfLink label="Salesforce ↗" object={typeOf(p.recordId)} id={p.recordId} />
                </div>
              ))}

              <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-slate-800">Inbound Leads — {d.counts.leads} Qualified Signals</div>
                  <div className="text-[11px] text-slate-500">Matched to your open accounts</div>
                </div>
                <button type="button" onClick={() => openView("leads")} className="shrink-0 rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover">
                  View Leads
                </button>
              </div>
            </Split>
          </section>

          <section className="@container min-w-0 space-y-2">
            <SectionHeading n={2} title="Priority Tasks (LLM Recommended)" />
            <Split graph={<Ring title="Task progress" {...taskProgress((plan?.tasks ?? []).length, completedTasks)} />}>
              {(plan?.tasks ?? []).map((t, i) => (
                <label key={t} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-2.5 text-xs text-slate-700">
                  <input type="checkbox" checked={completedTasks.includes(i)} onChange={() => toggleTask(i)} className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#618873]" />
                  <span className={completedTasks.includes(i) ? "text-slate-400 line-through" : ""}>{t}</span>
                </label>
              ))}
            </Split>
          </section>

          <section className="@container min-w-0 space-y-2">
            <SectionHeading n={3} title="Accounts To Watch (At Risk)" />
            <Split
              graph={
                live &&
                share.open > 0 && (
                  <button
                    type="button"
                    data-drill-source
                    aria-pressed={drillKey === "risk:all"}
                    onClick={() => {
                      const rows = atRiskDeals(d.records, today);
                      openDrill("risk:all", `All at-risk deals · ${plural(rows.length)}`, rows, "Plan Your Day › Accounts To Watch › Open amount at risk");
                    }}
                    className={`block h-full w-full rounded-lg border p-3 text-left hover:bg-red-50/60 ${drillKey === "risk:all" ? "border-red-400 bg-red-50" : "border-slate-200 bg-white"}`}
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Open amount at risk</div>
                    <div className="text-3xl font-bold text-red-600">{money(share.atRisk)}</div>
                    <div className="text-xs text-slate-600">
                      {Math.round(share.share * 100)}% of {money(share.open)} open amount sits in overdue or quiet deals. Click to list them.
                    </div>
                  </button>
                )
              }
            >
              {(plan?.watchlist ?? []).map((w) => (
                <div key={w.label} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:border-sr-sage/60">
                  <button type="button" onClick={() => open("", w.label, w.recordId)} className="block min-w-0 flex-1 text-left">
                    <span className="block font-medium text-slate-800">{w.label}</span>
                    <span className="block text-[11px] text-amber-700">{w.note}</span>
                  </button>
                  {w.recordId && <SfLink label="Salesforce ↗" object={typeOf(w.recordId)} id={w.recordId} />}
                </div>
              ))}
            </Split>
          </section>
        </div>
      )}

      {!showMain && (
        <ActiveZone id="right:risk">
          <section aria-labelledby="risk-heading">
            <PanelHeading id="risk-heading" tone="bg-orange-50 text-orange-950">Accounts To Watch Out For</PanelHeading>
            <div className="space-y-1.5 rounded-b-lg border border-t-0 border-orange-100 p-2">
            <p className="text-[11px] text-slate-500">Open deals past their close date or with nothing logged in 14 days.</p>
            <Treemap
              title="Amount at risk by account (click a block)"
              blocks={riskBlocks(risks)}
              selected={drillKey?.startsWith("acct:") ? drillKey.slice(5) : undefined}
              onSelect={(name) => {
                const rows = atRiskDeals(d.records, today, name);
                openDrill(`acct:${name}`, `${name} · ${plural(rows.length)} at risk`, rows, "Accounts To Watch Out For › Amount at risk by account (treemap)");
              }}
            />
            {risks.length === 0 && <p className="text-xs text-slate-500">No accounts at risk in the loaded deals.</p>}
            </div>
          </section>
        </ActiveZone>
      )}
      {variant === "panel" && (
        <ActiveZone id="right:console">
          <ActivityConsole />
        </ActiveZone>
      )}
    </div>
  );
}
