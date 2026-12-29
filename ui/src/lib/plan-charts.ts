// Plan Your Day charts: the numbers come from the records in code, never from the model.
import { ACTION_THRESHOLDS, amountOf, openDeals } from "./live-data";
import type { ContextRecord } from "./schemas";

const dayNumber = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;

export interface AccountRisk {
  name: string;
  deals: number;
  amount: number;
  atRisk: number;
  overdue: number;
  stale: number;
}

/** Accounts with at least one overdue or inactive open deal, biggest amount at risk first. `today` is YYYY-MM-DD. */
export function accountRisks(records: ContextRecord[], today: string, top = 8): AccountRisk[] {
  const t = dayNumber(today);
  const byAccount = new Map<string, AccountRisk>();
  for (const d of openDeals(records)) {
    if (!d.accountName) continue;
    const a = byAccount.get(d.accountName) ?? { name: d.accountName, deals: 0, amount: 0, atRisk: 0, overdue: 0, stale: 0 };
    const amount = amountOf(d) ?? 0;
    const overdue = Boolean(d.closeDate && dayNumber(d.closeDate) < t);
    const stale = !d.lastActivity || dayNumber(d.lastActivity) < t - ACTION_THRESHOLDS.staleDays;
    a.deals += 1;
    a.amount += amount;
    if (overdue) a.overdue += 1;
    if (stale) a.stale += 1;
    if (overdue || stale) a.atRisk += amount;
    byAccount.set(d.accountName, a);
  }
  return [...byAccount.values()]
    .filter((a) => a.overdue + a.stale > 0)
    .sort((a, b) => b.atRisk - a.atRisk || a.name.localeCompare(b.name))
    .slice(0, top);
}

export interface AmountBar {
  key: string;
  label: string;
  value: number;
}

/** Amount per plan item that links to a real record. Items without a record or amount are left out, not guessed. */
export function amountBars(items: { label: string; recordId?: string }[], records: ContextRecord[]): AmountBar[] {
  return items.flatMap((it) => {
    const r = it.recordId ? records.find((x) => x.id === it.recordId) : undefined;
    const value = r ? amountOf(r) : null;
    return value && it.recordId ? [{ key: it.recordId, label: it.label, value }] : [];
  });
}

export const taskProgress = (total: number, done: number[]) => ({ total, done: done.filter((i) => i < total).length });

export interface Slice {
  label: string;
  value: number;
  share: number;
  /** Source labels behind this slice ("Other" lists the stages it groups). */
  members: string[];
}

/** Biggest `top` items plus one "Other" slice; shares sum to 1. Zero-value items are dropped. */
export function donutSlices(items: { label: string; value: number }[], top = 5): Slice[] {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const total = sorted.reduce((n, i) => n + i.value, 0);
  if (total === 0) return [];
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((n, i) => n + i.value, 0);
  const tail = sorted.slice(top);
  const all = rest > 0 ? [...head.map((h) => ({ ...h, members: [h.label] })), { label: "Other", value: rest, members: tail.map((t) => t.label) }] : head.map((h) => ({ ...h, members: [h.label] }));
  return all.map((i) => ({ ...i, share: i.value / total }));
}

/** Funnel rows: width is each stage's deal count relative to the biggest stage (min 8% so thin stages stay visible). */
export function funnelRows(stages: { stage: string; count: number }[]): { stage: string; count: number; width: number }[] {
  const max = Math.max(1, ...stages.map((s) => s.count));
  return stages.filter((s) => s.count > 0).map((s) => ({ ...s, width: Math.max(8, Math.round((s.count / max) * 100)) }));
}

export interface Block {
  name: string;
  atRisk: number;
  share: number;
  tone: "overdue" | "quiet";
}

/** Treemap blocks sized by amount at risk; red when overdue deals outnumber quiet ones, otherwise amber. */
export function riskBlocks(risks: AccountRisk[]): Block[] {
  const total = risks.reduce((n, a) => n + a.atRisk, 0);
  if (total === 0) return [];
  return risks.map((a) => ({ name: a.name, atRisk: a.atRisk, share: a.atRisk / total, tone: a.overdue > a.stale ? "overdue" : "quiet" }));
}

/** Share of all open amount that sits in overdue or inactive deals, across every account (not just the top few). */
export function atRiskShare(records: ContextRecord[], today: string): { atRisk: number; open: number; share: number } {
  const open = openDeals(records).reduce((n, d) => n + (amountOf(d) ?? 0), 0);
  const atRisk = accountRisks(records, today, Infinity).reduce((n, a) => n + a.atRisk, 0);
  return { atRisk, open, share: open > 0 ? atRisk / open : 0 };
}

/** Open deals in any of the given stages, biggest first. */
export function dealsInStages(records: ContextRecord[], stages: string[]): ContextRecord[] {
  return openDeals(records).filter((d) => stages.includes(d.status ?? "")).sort((a, b) => (amountOf(b) ?? 0) - (amountOf(a) ?? 0) || a.name.localeCompare(b.name));
}

/** Open deals that are overdue or have no activity in 14 days (all accounts, or one), biggest first. */
export function atRiskDeals(records: ContextRecord[], today: string, account?: string): ContextRecord[] {
  const t = dayNumber(today);
  return openDeals(records)
    .filter((d) => (!account || d.accountName === account) && ((d.closeDate && dayNumber(d.closeDate) < t) || !d.lastActivity || dayNumber(d.lastActivity) < t - ACTION_THRESHOLDS.staleDays))
    .sort((a, b) => (amountOf(b) ?? 0) - (amountOf(a) ?? 0) || a.name.localeCompare(b.name));
}

/** Data-panel heading parts: the panel the click came from, and the title with "·" shown as "-". */
export function drillParts(source: string | undefined, title: string): { from?: string; name: string } {
  return { from: source?.split("›")[0]?.trim() || undefined, name: title.replace(/\s·\s/g, " - ") };
}

/** Data-panel heading as text: "<panel> > <title>" (e.g. "Pipeline View > Needs Analysis - 7 deals"). */
export function drillHeading(source: string | undefined, title: string): string {
  const { from, name } = drillParts(source, title);
  return from ? `${from} > ${name}` : name;
}

export type DrillSort = "name" | "account" | "stage" | "amount" | "close" | "activity";

/** Data-panel rows: filter by text (name, account, stage) and optional stage, then sort. Missing values sort last when ascending. */
export function drillRows(records: ContextRecord[], q: { query: string; sort: DrillSort; dir: "asc" | "desc"; stage?: string }): ContextRecord[] {
  const s = q.query.trim().toLowerCase();
  const val = (r: ContextRecord): string | number =>
    q.sort === "name" ? r.name.toLowerCase()
    : q.sort === "account" ? (r.accountName ?? "").toLowerCase()
    : q.sort === "stage" ? (r.status ?? r.type).toLowerCase()
    : q.sort === "amount" ? (amountOf(r) ?? -1)
    : q.sort === "close" ? (r.closeDate ?? "")
    : (r.lastActivity ?? "");
  const sign = q.dir === "asc" ? 1 : -1;
  return records
    .filter((r) => (!q.stage || (r.status ?? r.type) === q.stage) && (!s || `${r.name} ${r.accountName ?? ""} ${r.status ?? r.type}`.toLowerCase().includes(s)))
    .sort((a, b) => {
      const x = val(a), y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sign || a.name.localeCompare(b.name);
    });
}
