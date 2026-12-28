"use client";

import { ArrowLeft } from "lucide-react";
import { isDemoMode } from "@/lib/config";
import { LiveBriefingView } from "./LiveBriefing";
import { BRIEFING_DEALS, BRIEFING_HIGHLIGHTS, CURRENT_USER } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function BriefingView() {
  return isDemoMode ? <DemoBriefingView /> : <LiveBriefingView />;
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
