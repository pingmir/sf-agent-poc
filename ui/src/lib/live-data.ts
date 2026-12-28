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
