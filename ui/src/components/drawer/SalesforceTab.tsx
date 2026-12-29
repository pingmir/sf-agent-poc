"use client";

import { useMemo, useState } from "react";
import { isDemoMode } from "@/lib/config";
import { useInit } from "@/lib/hooks";
import { filterRecords, paginate, typeCounts, type RecordSort } from "@/lib/live-data";
import { SALESFORCE_RECORDS } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";
import { QuickCreateRecord } from "./QuickCreateRecord";

export function SalesforceTab() {
  return (
    <div className="space-y-5">
      {isDemoMode ? <DemoRelatedRecords /> : <LiveRelatedRecords />}
      <details open className="group rounded-xl border border-slate-200">
        <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-slate-900">Quick Create a record</summary>
        <div className="p-2">
          <QuickCreateRecord />
        </div>
      </details>
    </div>
  );
}

const PAGE_SIZE = 20;

function LiveRelatedRecords() {
  const q = useInit();
  const analyzeRecord = useWorkspaceStore((s) => s.analyzeRecord);
  const pinned = useWorkspaceStore((s) => s.pinnedRecordIds);
  const created = useWorkspaceStore((s) => s.createdRecords);
  const [type, setType] = useState("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<RecordSort>("name");
  const [page, setPage] = useState(1);
  const size = PAGE_SIZE;

  const all = useMemo(() => q.data?.records ?? [], [q.data]);
  const fresh = created.filter((c) => !all.some((r) => r.id === c.id));
  const chips = useMemo(() => typeCounts(all), [all]);
  const rows = useMemo(() => filterRecords(all, { type, query, sort }), [all, type, query, sort]);
  const reset = () => setPage(1);
  const view = paginate(rows, page, size);

  return (
    <section aria-labelledby="related-heading" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 id="related-heading" className="text-xs font-semibold text-slate-900">
          Related Records
        </h3>
        {q.data && (
          <span className="text-[11px] text-slate-500">
            {rows.length === all.length ? `${all.length} from your org` : `${rows.length} of ${all.length}`}
          </span>
        )}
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
      {q.data && all.length === 0 && fresh.length === 0 && <p className="text-xs text-slate-500">No records found for your user.</p>}

      {fresh.map((r) => (
        <div key={r.id} className="rounded-lg border border-emerald-300 bg-emerald-50/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-sr-sage">{r.objectType} • New</span>
            <SfLink label={`Open ${r.objectType} ↗`} object={r.objectType} id={r.id} />
          </div>
          <div className="text-xs font-medium text-slate-800">{r.name}</div>
        </div>
      ))}

      {all.length > 0 && (
        <>
          <div className="flex gap-1.5">
            <input
              type="search"
              aria-label="Search records"
              placeholder="Search name, stage, status…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
            />
            <select
              aria-label="Sort records"
              value={sort}
              onChange={(e) => setSort(e.target.value as RecordSort)}
              className="rounded-md border border-slate-300 px-1.5 py-1 text-xs"
            >
              <option value="name">Name A–Z</option>
              <option value="amount">Amount high–low</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by type">
            {chips.map((c) => (
              <button
                key={c.type}
                type="button"
                aria-pressed={type === c.type}
                onClick={() => {
                  setType(c.type);
                  reset();
                }}
                className={`rounded-full border px-2 py-0.5 text-[11px] ${
                  type === c.type ? "border-sr-sage bg-emerald-50 font-semibold text-slate-900" : "border-slate-200 text-slate-600 hover:border-sr-sage/60"
                }`}
              >
                {c.type} {c.count}
              </button>
            ))}
          </div>

          <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
            {view.rows.map((r) => {
              const isPinned = pinned.includes(r.id);
              return (
                <li
                  key={r.id}
                  tabIndex={0}
                  onClick={() => analyzeRecord(r)}
                  onKeyDown={(e) => e.key === "Enter" && analyzeRecord(r)}
                  className={`flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-2.5 text-xs hover:border-sr-sage/60 ${isPinned ? "border-sr-sage bg-emerald-50/60" : "border-slate-200"}`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-800">
                      {r.name}
                      {isPinned && <span className="ml-1.5 text-[10px] font-semibold text-sr-sage">Pinned</span>}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {type === "All" && <span className="mr-1 font-semibold uppercase">{r.type}</span>}
                      {r.detail}
                    </div>
                  </div>
                  <span className="shrink-0" onClick={(e) => e.stopPropagation()}>
                    <SfLink label="Open ↗" object={r.type} id={r.id} />
                  </span>
                </li>
              );
            })}
            {rows.length === 0 && <li className="col-span-full py-3 text-center text-xs text-slate-500">No records match.</li>}
          </ul>
          {rows.length > 0 && (
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <button type="button" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)} className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-sr-blue enabled:hover:bg-slate-50 disabled:opacity-40">
                ← Prev
              </button>
              <span>
                Page {view.page} of {view.pages} · {view.total} records
              </span>
              <button type="button" disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)} className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-sr-blue enabled:hover:bg-slate-50 disabled:opacity-40">
                Next →
              </button>
            </div>
          )}
        </>
      )}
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
