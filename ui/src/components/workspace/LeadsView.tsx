"use client";

import { ArrowLeft } from "lucide-react";
import { CURRENT_USER, LEAD_SIGNALS } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

export function LeadsView() {
  const { navigateHome, selectEntity } = useWorkspaceStore();
  return (
    <section aria-labelledby="leads-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={navigateHome} className="flex items-center gap-1 text-xs font-medium text-sr-sage hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to Home
      </button>
      <div>
        <h2 id="leads-heading" className="text-base font-semibold text-slate-900">
          Qualified Inbound Lead Signals ({LEAD_SIGNALS.length})
        </h2>
        <p className="text-xs text-slate-500">
          Matched to {CURRENT_USER}&apos;s active territory &amp; open Salesforce opportunities
        </p>
      </div>
      <ul className="space-y-2">
        {LEAD_SIGNALS.map((l) => (
          <li key={l.name} className="rounded-lg border border-slate-200 p-3">
            <div className="text-xs font-semibold text-slate-800">
              {l.name} • {l.role}
            </div>
            <div className="text-[11px] text-slate-500">Signal: {l.signal}</div>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  selectEntity(l.entityKey);
                  navigateHome();
                }}
                className="rounded-md bg-sr-sage px-3 py-1.5 text-[11px] font-medium text-white hover:bg-sr-sage-hover"
              >
                Review in Console
              </button>
              <SfLink label="Open in Salesforce ↗" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
