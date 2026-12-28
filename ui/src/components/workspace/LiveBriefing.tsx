"use client";

import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useInit } from "@/lib/hooks";
import {
  amountOf, closeMonthTotals, gridDeals, openDeals, paginate, salesActions, stageTotals,
  type DealSortKey,
} from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

const money = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);
const COLUMNS: { key: DealSortKey; label: string; right?: boolean }[] = [
  { key: "name", label: "Deal" },
  { key: "stage", label: "Stage" },
  { key: "amount", label: "Amount", right: true },
  { key: "close", label: "Close date" },
  { key: "activity", label: "Last activity" },
];

export function LiveBriefingView() {
  const { navigateHome, analyzeRecord } = useWorkspaceStore();
  const q = useInit();
  const today = new Date().toISOString().slice(0, 10);
  const deals = useMemo(() => openDeals(q.data?.records ?? []), [q.data]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DealSortKey>("amount");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [stage, setStage] = useState<string | undefined>();
  const [month, setMonth] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);

  const total = deals.reduce((s, d) => s + (amountOf(d) ?? 0), 0);
  const stages = useMemo(() => stageTotals(deals), [deals]);
  const months = useMemo(() => closeMonthTotals(deals, today), [deals, today]);
  const tiles = useMemo(() => {
    const by = (k: string) => salesActions(q.data?.records ?? [], today).find((a) => a.key === k)?.records.length ?? 0;
    return [
      { label: "Open amount", value: money(total), note: `${deals.length} open deals` },
      { label: "Closing in 30 days", value: String(by("closing-soon")), note: "confirm what is left to sign" },
      { label: "Overdue", value: String(by("overdue")), note: "re-date or close out", warn: by("overdue") > 0 },
      { label: "No recent activity", value: String(by("no-activity")), note: "nothing logged in 14 days" },
    ];
  }, [q.data, deals.length, total, today]);

  const filtered = gridDeals(deals, { query, sort, dir, stage, month }, today);
  const pg = paginate(filtered, page, size);
  const reset = () => setPage(1);
  const header = (k: DealSortKey) => {
    if (sort === k) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setSort(k);
      setDir(k === "amount" ? "desc" : "asc");
    }
    reset();
  };
  const maxStage = Math.max(1, ...stages.map((s) => s.amount));
  const maxMonth = Math.max(1, ...months.map((m) => m.amount));

  return (
    <section aria-labelledby="brief-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={navigateHome} className="flex items-center gap-1 text-xs font-medium text-sr-sage hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to Home
      </button>
      <div>
        <h2 id="brief-heading" className="text-base font-semibold text-slate-900">Pipeline Briefing</h2>
        <p className="text-xs text-slate-500">Live from Salesforce: your largest open opportunities. Totals are computed in code.</p>
      </div>
      {q.isPending && <p role="status" className="text-xs text-slate-500">Loading deals…</p>}
      {q.isError && <p role="alert" className="text-xs text-amber-900">Sign in with Salesforce to see your pipeline.</p>}
      {q.data && deals.length === 0 && <p className="text-xs text-slate-600">No open opportunities found for your user. If they belong to someone else, set PIPELINE_SCOPE=all.</p>}

      {deals.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search deals"
              placeholder="Search deal or stage…"
              value={query}
              onChange={(e) => { setQuery(e.target.value); reset(); }}
              className="w-64 rounded-md border border-slate-300 px-2 py-1 text-xs"
            />
            {(stage || month) && (
              <button type="button" onClick={() => { setStage(undefined); setMonth(undefined); reset(); }} className="rounded-full border border-sr-sage bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-800">
                Filter: {stage ?? months.find((m) => m.key === month)?.label} ✕
              </button>
            )}
            <span className="ml-auto text-[11px] text-slate-500">{pg.total} deals</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" aria-sort={sort === c.key ? (dir === "asc" ? "ascending" : "descending") : "none"} className={`px-3 py-2 font-semibold ${c.right ? "text-right" : ""}`}>
                      <button type="button" onClick={() => header(c.key)} className="uppercase hover:text-slate-800">
                        {c.label} {sort === c.key ? (dir === "asc" ? "▲" : "▼") : ""}
                      </button>
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.rows.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-800">{d.name}</td>
                    <td className="px-3 py-2 text-slate-600">{d.status}</td>
                    <td className="px-3 py-2 text-right tabular-nums">${(amountOf(d) ?? 0).toLocaleString("en-US")}</td>
                    <td className={`px-3 py-2 tabular-nums ${d.closeDate && d.closeDate < today ? "font-semibold text-red-700" : "text-slate-600"}`}>{d.closeDate ?? "–"}</td>
                    <td className="px-3 py-2 tabular-nums text-slate-600">{d.lastActivity ?? "None logged"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <SfLink label="Open ↗" object="Opportunity" id={d.id} className="mr-3" />
                      <button type="button" onClick={() => analyzeRecord(d)} className="rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover">
                        Analyze
                      </button>
                    </td>
                  </tr>
                ))}
                {pg.rows.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-500">No deals match.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <label className="flex items-center gap-1.5">
              Rows
              <select value={size} onChange={(e) => { setSize(Number(e.target.value)); reset(); }} className="rounded-md border border-slate-300 px-1.5 py-0.5">
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <button type="button" disabled={pg.page <= 1} onClick={() => setPage(pg.page - 1)} className="rounded-md border border-slate-300 px-2.5 py-1 disabled:opacity-40">Prev</button>
              <span>Page {pg.page} of {pg.pages}</span>
              <button type="button" disabled={pg.page >= pg.pages} onClick={() => setPage(pg.page + 1)} className="rounded-md border border-slate-300 px-2.5 py-1 disabled:opacity-40">Next</button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-2 text-xs font-semibold text-slate-900">Highlights</h3>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-lg bg-slate-50 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t.label}</div>
                  <div className={`text-base font-semibold ${t.warn ? "text-red-700" : "text-slate-900"}`}>{t.value}</div>
                  <div className="text-[11px] text-slate-500">{t.note}</div>
                </div>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <figure className="rounded-lg border border-slate-200 p-3">
                <figcaption className="mb-2 text-[11px] font-semibold text-slate-700">Open amount by stage (click to filter)</figcaption>
                <ul className="space-y-1.5">
                  {stages.map((s) => (
                    <li key={s.stage}>
                      <button type="button" aria-pressed={stage === s.stage} onClick={() => { setStage(stage === s.stage ? undefined : s.stage); setMonth(undefined); reset(); }} className="block w-full text-left">
                        <div className="flex justify-between text-[11px] text-slate-600"><span>{s.stage}</span><span>{money(s.amount)} · {s.count}</span></div>
                        <div className="h-2.5 rounded bg-slate-100"><div className={`h-2.5 rounded ${stage === s.stage ? "bg-sr-navy" : "bg-sr-sage"}`} style={{ width: `${(s.amount / maxStage) * 100}%` }} /></div>
                      </button>
                    </li>
                  ))}
                </ul>
              </figure>
              <figure className="rounded-lg border border-slate-200 p-3">
                <figcaption className="mb-2 text-[11px] font-semibold text-slate-700">Open amount by close month (click to filter)</figcaption>
                <ul className="flex h-40 items-end gap-2">
                  {months.map((m) => (
                    <li key={m.key} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                      <button type="button" aria-pressed={month === m.key} title={`${m.label}: ${money(m.amount)}, ${m.count} deals`} onClick={() => { setMonth(month === m.key ? undefined : m.key); setStage(undefined); reset(); }} className="flex h-full flex-col justify-end text-center">
                        <span className="text-[10px] text-slate-600">{money(m.amount)}</span>
                        <span className={`block w-full rounded-t ${m.key === "overdue" ? "bg-red-500" : month === m.key ? "bg-sr-navy" : "bg-sr-sage"}`} style={{ height: `${Math.max(4, (m.amount / maxMonth) * 100)}%` }} />
                        <span className="mt-1 truncate text-[10px] text-slate-500">{m.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </figure>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
