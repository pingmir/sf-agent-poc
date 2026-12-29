// Live-mode view rules: what the console shows from real Salesforce records. Pure; no fixtures.
import type { ContextRecord } from "./schemas";

export const byType = (records: ContextRecord[], type: string) => records.filter((r) => r.type === type);

const CLOSED = /^closed/i;
export const openDeals = (records: ContextRecord[]) => byType(records, "Opportunity").filter((r) => !CLOSED.test(r.status ?? ""));
export const openLeads = (records: ContextRecord[]) => byType(records, "Lead").filter((r) => !CLOSED.test(r.status ?? ""));

const WORKING_TYPES = ["Opportunity", "Quote", "Order"];
/** The record Order Management works on: the most recently pinned Opportunity, Quote or Order. */
export function activeRecord(records: ContextRecord[], pinnedIds: readonly string[]): ContextRecord | null {
  for (let i = pinnedIds.length - 1; i >= 0; i--) {
    const r = records.find((x) => x.id === pinnedIds[i] && WORKING_TYPES.includes(x.type));
    if (r) return r;
  }
  return null;
}

export type LiveStepKey = "generateQuote" | "checkClearance" | "submitApprovals" | "submitOrder";
export interface LiveStep {
  key: LiveStepKey;
  label: string;
  enabled: boolean;
  /** Why a step is unavailable (shown as a tooltip). */
  reason?: string;
}

/** Quote statuses that unlock each step. They mirror the Apex service (docs/sales-rocket/apex). */
const QUOTE_STEPS: [LiveStepKey, string, string][] = [
  ["checkClearance", "Quote Clearance", "Draft"],
  ["submitApprovals", "Submit Approvals", "Needs Review"],
  ["submitOrder", "Submit Order", "Approved"],
];

export function liveOrderSteps(type: string, status: string | undefined): LiveStep[] {
  if (type === "Opportunity") {
    const closed = CLOSED.test(status ?? "");
    return [{ key: "generateQuote", label: "Generate Quote", enabled: !closed, reason: closed ? "The opportunity is closed." : undefined }];
  }
  if (type === "Quote") {
    return QUOTE_STEPS.map(([key, label, needs]) => ({
      key,
      label,
      enabled: status === needs,
      reason: status === needs ? undefined : `Needs Quote status "${needs}" (now "${status ?? "unknown"}").`,
    }));
  }
  return [];
}

/** "orgfarm-123.develop.my.salesforce.com" -> "orgfarm-123" for the header badge. */
export function orgLabel(instanceUrl: string | undefined): string {
  if (!instanceUrl) return "Not connected";
  try {
    return `Connected to ${new URL(instanceUrl).hostname.split(".")[0]}`;
  } catch {
    return "Not connected";
  }
}

/** Prompt for several pinned records at once (one record uses analyzePrompt). Names only; the pins carry the data. */
export const pinsPrompt = (names: string[]) =>
  `Analyze these ${names.length} records from my live Salesforce data: ${names.join(", ")}. Recommend the next best step for each.`;

export const analyzePrompt = (r: Pick<ContextRecord, "type" | "name" | "detail">) =>
  `Analyze ${r.type} "${r.name}"${r.detail ? ` (${r.detail})` : ""} using my live Salesforce data, and recommend the fastest next step.`;

export type RecordSort = "name" | "amount";
export interface RecordFilter {
  type: string; // "All" or an object type
  query: string;
  sort: RecordSort;
}

/** Opportunity detail starts with the amount ("75000 • Closed Won"); other types have none. */
export function amountOf(r: ContextRecord): number | null {
  const m = /^(\d+(?:\.\d+)?)\b/.exec(r.detail.trim());
  return m ? Number(m[1]) : null;
}

/** Type chips with counts, "All" first, then types by count. */
export function typeCounts(records: ContextRecord[]): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of records) counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
  const rest = [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));
  return [{ type: "All", count: records.length }, ...rest];
}

/** Filter by type and a case-insensitive search over name, detail and status; then sort. Does not mutate. */
export function filterRecords(records: ContextRecord[], f: RecordFilter): ContextRecord[] {
  const q = f.query.trim().toLowerCase();
  const out = records.filter(
    (r) => (f.type === "All" || r.type === f.type) && (!q || `${r.name} ${r.detail} ${r.status ?? ""}`.toLowerCase().includes(q)),
  );
  return out.sort((a, b) =>
    f.sort === "amount" ? (amountOf(b) ?? -1) - (amountOf(a) ?? -1) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name),
  );
}

// ---- Sales Actions: rules over the loaded records. Plain code; the model is only asked to explain. ----
export const ACTION_THRESHOLDS = { closingDays: 30, bigDeal: 100_000, staleDays: 14 } as const;
const EARLY_STAGES = ["Prospecting", "Qualification", "Needs Analysis"];

export interface LiveAction {
  key: string;
  title: string;
  desc: string;
  /** Every matching record, most valuable first. */
  records: ContextRecord[];
}

const dayNumber = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;
const byAmount = (a: ContextRecord, b: ContextRecord) => (amountOf(b) ?? -1) - (amountOf(a) ?? -1) || a.name.localeCompare(b.name);

/** `today` is an ISO date (YYYY-MM-DD). */
export function salesActions(records: ContextRecord[], today: string): LiveAction[] {
  const t = dayNumber(today);
  const deals = openDeals(records);
  const { closingDays, bigDeal, staleDays } = ACTION_THRESHOLDS;
  const sorted = (xs: ContextRecord[]) => [...xs].sort(byAmount);
  return [
    {
      key: "closing-soon",
      title: "Closing in the next 30 days",
      desc: "Open deals with a close date coming up. Confirm what is left to sign.",
      records: sorted(deals.filter((r) => r.closeDate && dayNumber(r.closeDate) >= t && dayNumber(r.closeDate) <= t + closingDays)),
    },
    {
      key: "overdue",
      title: "Overdue close dates",
      desc: "Open deals whose close date has passed. Re-date them or close them out.",
      records: sorted(deals.filter((r) => r.closeDate && dayNumber(r.closeDate) < t)),
    },
    {
      key: "big-early",
      title: "Large deals still early",
      desc: `Open deals of $${bigDeal / 1000}K or more in ${EARLY_STAGES.join(", ")}. Check they get attention.`,
      records: sorted(deals.filter((r) => (amountOf(r) ?? 0) >= bigDeal && EARLY_STAGES.includes(r.status ?? ""))),
    },
    {
      key: "no-activity",
      title: "No recent activity",
      desc: `Open deals with nothing logged in ${staleDays} days. Reach out before they go cold.`,
      records: sorted(deals.filter((r) => !r.lastActivity || dayNumber(r.lastActivity) < t - staleDays)),
    },
    {
      key: "leads-to-work",
      title: "Leads to work",
      desc: "Open leads rated Hot or not yet contacted.",
      records: openLeads(records).filter((r) => r.rating === "Hot" || /not contacted/i.test(r.status ?? "")).sort((a, b) => a.name.localeCompare(b.name)),
    },
  ];
}

/** Order Actions: where each deal, quote and order stands in quote-to-cash. Statuses mirror liveOrderSteps. */
export function orderActions(records: ContextRecord[]): LiveAction[] {
  const quoted = new Set(byType(records, "Quote").map((q) => q.opportunityId).filter(Boolean));
  const quotes = (status: string) => byType(records, "Quote").filter((q) => q.status === status).sort((a, b) => a.name.localeCompare(b.name));
  return [
    {
      key: "ready-to-quote",
      title: "Ready to quote",
      desc: "Open deals with no Quote yet. Pin one, then Generate Quote.",
      records: openDeals(records).filter((r) => !quoted.has(r.id)).sort(byAmount),
    },
    { key: "quote-draft", title: "Quotes in Draft", desc: "Run Quote Clearance on these.", records: quotes("Draft") },
    { key: "quote-review", title: "Quotes needing review", desc: "Submit these for approvals.", records: quotes("Needs Review") },
    { key: "quote-approved", title: "Approved quotes", desc: "Ready to submit as an Order.", records: quotes("Approved") },
    {
      key: "draft-orders",
      title: "Draft orders",
      desc: "Orders not yet activated. Review them in Salesforce.",
      records: byType(records, "Order").filter((o) => o.status === "Draft").sort((a, b) => a.name.localeCompare(b.name)),
    },
  ];
}

/** Prompt for a live action; names the top records so the answer stays about real data. */
export function actionPrompt(a: LiveAction, top = 5): string {
  const names = a.records.slice(0, top).map((r) => r.name).join(", ");
  return `${a.title}: ${a.records.length} record${a.records.length === 1 ? "" : "s"} in my live Salesforce data. ${a.desc} Focus on: ${names}. Recommend the next best step for each.`;
}

// ---- Pipeline Briefing: grid and chart data over open deals. Pure; the charts only draw these. ----
export const STAGE_ORDER = ["Prospecting", "Qualification", "Needs Analysis", "Value Proposition", "Id. Decision Makers", "Perception Analysis", "Proposal/Price Quote", "Negotiation/Review"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface StageBar { stage: string; amount: number; count: number }
export function stageTotals(deals: ContextRecord[]): StageBar[] {
  const m = new Map<string, StageBar>();
  for (const d of deals) {
    const stage = d.status ?? "Unknown";
    const b = m.get(stage) ?? { stage, amount: 0, count: 0 };
    b.amount += amountOf(d) ?? 0;
    b.count += 1;
    m.set(stage, b);
  }
  const rank = (s: string) => (STAGE_ORDER.includes(s) ? STAGE_ORDER.indexOf(s) : STAGE_ORDER.length);
  return [...m.values()].sort((a, b) => rank(a.stage) - rank(b.stage) || a.stage.localeCompare(b.stage));
}

export interface MonthBar { key: string; label: string; amount: number; count: number }
/** Open amount by close month; deals already past due get their own "Overdue" bar first. `today` is YYYY-MM-DD. */
export function closeMonthTotals(deals: ContextRecord[], today: string): MonthBar[] {
  const m = new Map<string, MonthBar>();
  for (const d of deals) {
    if (!d.closeDate) continue;
    const key = d.closeDate < today ? "overdue" : d.closeDate.slice(0, 7);
    const label = key === "overdue" ? "Overdue" : `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
    const b = m.get(key) ?? { key, label, amount: 0, count: 0 };
    b.amount += amountOf(d) ?? 0;
    b.count += 1;
    m.set(key, b);
  }
  return [...m.values()].sort((a, b) => (a.key === "overdue" ? -1 : b.key === "overdue" ? 1 : a.key.localeCompare(b.key)));
}

export const monthKeyOf = (d: ContextRecord, today: string) => (!d.closeDate ? "" : d.closeDate < today ? "overdue" : d.closeDate.slice(0, 7));

export type DealSortKey = "name" | "stage" | "amount" | "close" | "activity";
export interface DealGridQuery { query: string; sort: DealSortKey; dir: "asc" | "desc"; stage?: string; month?: string }

export function gridDeals(deals: ContextRecord[], q: DealGridQuery, today: string): ContextRecord[] {
  const s = q.query.trim().toLowerCase();
  const val = (d: ContextRecord): string | number =>
    q.sort === "name" ? d.name.toLowerCase() : q.sort === "stage" ? (d.status ?? "") : q.sort === "amount" ? (amountOf(d) ?? -1) : q.sort === "close" ? (d.closeDate ?? "") : (d.lastActivity ?? "");
  const out = deals.filter(
    (d) => (!q.stage || d.status === q.stage) && (!q.month || monthKeyOf(d, today) === q.month) && (!s || `${d.name} ${d.status ?? ""}`.toLowerCase().includes(s)),
  );
  const sign = q.dir === "asc" ? 1 : -1;
  return out.sort((a, b) => {
    const x = val(a), y = val(b);
    return (x < y ? -1 : x > y ? 1 : 0) * sign || a.name.localeCompare(b.name);
  });
}

export function paginate<T>(items: T[], page: number, size: number): { rows: T[]; page: number; pages: number; total: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: items.slice((p - 1) * size, p * size), page: p, pages, total: items.length };
}

/** Remove one record's name from a generated prompt: list items ("A, B, C"), quoted names with their (detail), or the bare name. */
export function removeNameFromPrompt(prompt: string, name: string): string {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [new RegExp(`, ${esc}(?=[,.\\s]|$)`), new RegExp(`${esc}, `), new RegExp(`"${esc}"(?: \\([^)]*\\))?`), new RegExp(esc)];
  const hit = patterns.find((p) => p.test(prompt));
  return (hit ? prompt.replace(hit, "") : prompt).replace(/ {2,}/g, " ").replace(/ ([.,])/g, "$1").trim();
}
