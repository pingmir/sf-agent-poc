"use client";

import { ArrowLeft } from "lucide-react";
import { isDemoMode } from "@/lib/config";
import { useInit } from "@/lib/hooks";
import { openDeals } from "@/lib/live-data";
import { SfLink } from "../ui/SfLink";
import { BRIEFING_DEALS, BRIEFING_HIGHLIGHTS, CURRENT_USER } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function BriefingView() {
  return isDemoMode ? <DemoBriefingView /> : <LiveBriefingView />;
}

const amountOf = (detail: string) => Number(detail.split(" • ")[0]) || 0;

function LiveBriefingView() {
  const { navigateHome, analyzeRecord } = useWorkspaceStore();
  const q = useInit();
  const deals = [...openDeals(q.data?.records ?? [])].sort((a, b) => amountOf(b.detail) - amountOf(a.detail));
  const total = deals.reduce((s, d) => s + amountOf(d.detail), 0);
  return (
    <section aria-labelledby="brief-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={navigateHome} className="flex items-center gap-1 text-xs font-medium text-sr-sage hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to Home
      </button>
      <div>
        <h2 id="brief-heading" className="text-base font-semibold text-slate-900">Pipeline Briefing</h2>
        <p className="text-xs text-slate-500">Live from Salesforce: open opportunities, largest first. Counts are computed in code.</p>
      </div>
      {q.isPending && <p role="status" className="text-xs text-slate-500">Loading deals…</p>}
      {q.isError && <p role="alert" className="text-xs text-amber-900">Sign in with Salesforce to see your pipeline.</p>}
      {q.data && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Open deals</div><div className="text-sm font-semibold text-slate-900">{deals.length}</div></div>
          <div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Open amount</div><div className="text-sm font-semibold text-slate-900">${total.toLocaleString("en-US")}</div></div>
        </div>
      )}
      {q.data && deals.length === 0 && <p className="text-xs text-slate-600">No open opportunities found for your user. If they belong to someone else, set PIPELINE_SCOPE=all.</p>}
      <ul className="space-y-2">
        {deals.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">{d.name}</div>
              <div className="text-[11px] text-slate-500">{d.detail}</div>
            </div>
            <div className="flex items-center gap-3">
              <SfLink label="Open in Salesforce ↗" object="Opportunity" id={d.id} />
              <button type="button" onClick={() => analyzeRecord(d)} className="rounded-md bg-sr-sage px-3 py-1.5 text-[11px] font-medium text-white hover:bg-sr-sage-hover">
                Analyze in Prompt
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DemoBriefingView() {
  const { navigateHome, loadDealIntoPrompt } = useWorkspaceStore();
  return (
    <section aria-labelledby="brief-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={navigateHome} className="flex items-center gap-1 text-xs font-medium text-sr-sage hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to Home
      </button>
      <div>
        <h2 id="brief-heading" className="text-base font-semibold text-slate-900">
          Pipeline Momentum &amp; Deal Risk Briefing
        </h2>
        <p className="text-xs text-slate-500">
          LLM-reasoned summary for {CURRENT_USER} • Grounded in live Salesforce Opportunity &amp; Activity data
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {BRIEFING_HIGHLIGHTS.map((h) => (
          <div key={h.label} className="rounded-lg bg-slate-50 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{h.label}</div>
            <div className="text-sm font-semibold text-slate-900">{h.value}</div>
            <div className="text-[11px] text-slate-500">{h.note}</div>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">Deal-by-Deal LLM Reasoning</h3>
        {BRIEFING_DEALS.map((d) => (
          <div key={d.title} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">{d.title}</div>
              <div className="text-[11px] text-slate-500">{d.detail}</div>
            </div>
            <button
              type="button"
              onClick={() => loadDealIntoPrompt(d.entityKey, d.prompt)}
              className="rounded-md bg-sr-sage px-3 py-1.5 text-[11px] font-medium text-white hover:bg-sr-sage-hover"
            >
              Analyze in Prompt
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
