"use client";

import { isDemoMode } from "@/lib/config";
import { useInit } from "@/lib/hooks";
import { SALESFORCE_RECORDS } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";
import { QuickCreateRecord } from "./QuickCreateRecord";

export function SalesforceTab() {
  return (
    <div className="space-y-5">
      {isDemoMode ? <DemoRelatedRecords /> : <LiveRelatedRecords />}
      <QuickCreateRecord />
    </div>
  );
}

function LiveRelatedRecords() {
  const q = useInit();
  const pinRecord = useWorkspaceStore((s) => s.pinRecord);
  const created = useWorkspaceStore((s) => s.createdRecords);
  const fresh = created.filter((c) => !q.data?.records.some((r) => r.id === c.id));

  return (
    <section aria-labelledby="related-heading" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 id="related-heading" className="text-xs font-semibold text-slate-900">
          Related Records
        </h3>
        {q.data && <span className="text-[11px] text-slate-500">{q.data.records.length} from your org</span>}
      </div>

      {q.isPending && (
        <p role="status" className="text-xs text-slate-500">
          Loading records…
        </p>
      )}
      {q.isError && (
        <p role="alert" className="text-xs text-amber-900">
          Sign in with Salesforce to see your records.
        </p>
      )}
      {q.data && q.data.records.length === 0 && fresh.length === 0 && <p className="text-xs text-slate-500">No records found for your user.</p>}

      {fresh.map((r) => (
        <div key={r.id} className="rounded-lg border border-emerald-300 bg-emerald-50/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-sr-sage">{r.objectType} • New</span>
            <SfLink label={`Open ${r.objectType} ↗`} object={r.objectType} id={r.id} />
          </div>
          <div className="text-xs font-medium text-slate-800">{r.name}</div>
        </div>
      ))}

      {q.data?.records.map((r) => (
        <div
          key={r.id}
          role="button"
          tabIndex={0}
          onClick={() => pinRecord(r)}
          onKeyDown={(e) => e.key === "Enter" && pinRecord(r)}
          className="cursor-pointer rounded-lg border border-slate-200 p-2.5 hover:border-sr-sage/60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{r.type}</span>
            <SfLink label={`Open ${r.type} ↗`} object={r.type} id={r.id} />
          </div>
          <div className="text-xs font-medium text-slate-800">{r.name}</div>
          {r.detail && <div className="text-[11px] text-slate-500">{r.detail}</div>}
        </div>
      ))}
    </section>
  );
}

function DemoRelatedRecords() {
  const { activeEntityKey, entities, createdRecords, selectEntity } = useWorkspaceStore();
  const active = entities[activeEntityKey];

  return (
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
            <span className="text-[10px] font-semibold uppercase tracking-wide text-sr-sage">{r.objectType} • New</span>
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
  );
}
