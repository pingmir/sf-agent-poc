"use client";

import { SALESFORCE_RECORDS } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";
import { QuickCreateRecord } from "./QuickCreateRecord";

export function SalesforceTab() {
  const { activeEntityKey, entities, createdRecords, selectEntity } = useWorkspaceStore();
  const active = entities[activeEntityKey];

  return (
    <div className="space-y-5">
      <section aria-labelledby="related-heading" className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h3 id="related-heading" className="text-xs font-semibold text-slate-900">
            Related Records
          </h3>
          <span className="text-[11px] text-slate-500">
            {SALESFORCE_RECORDS.length + createdRecords.length} records • active: {active.accountName}
          </span>
        </div>

        {createdRecords.map((r) => (
          <div key={r.id} className="rounded-lg border border-emerald-300 bg-emerald-50/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-sr-sage">
                {r.objectType} • New
              </span>
              <SfLink label={`Open ${r.objectType} ↗`} />
            </div>
            <div className="text-xs font-medium text-slate-800">{r.name}</div>
            <div className="text-[11px] text-slate-500">{r.summary}</div>
          </div>
        ))}

        {SALESFORCE_RECORDS.map((r) => {
          const isActive = r.entityKey === activeEntityKey;
          return (
            <div
              key={`${r.entityKey}-${r.type}-${r.name}`}
              role="button"
              tabIndex={0}
              onClick={() => selectEntity(r.entityKey)}
              onKeyDown={(e) => e.key === "Enter" && selectEntity(r.entityKey)}
              className={`cursor-pointer rounded-lg border p-2.5 transition ${
                isActive ? "border-sr-sage bg-emerald-50/50" : "border-slate-200 hover:border-sr-sage/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{r.type}</span>
                <SfLink label={r.cta} />
              </div>
              <div className="text-xs font-medium text-slate-800">{r.name}</div>
              <div className="text-[11px] text-slate-600">{r.line1}</div>
              <div className="text-[11px] text-slate-500">{r.line2}</div>
            </div>
          );
        })}
      </section>

      <QuickCreateRecord />
    </div>
  );
}
