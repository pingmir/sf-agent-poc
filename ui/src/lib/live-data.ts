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
