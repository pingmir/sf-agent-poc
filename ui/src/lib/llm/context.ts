// Field-minimised CRM context for the LLM and the UI. Only whitelisted keys leave this module.
import type { BatchResult } from "../salesforce/client";
import type { ContextRecord } from "../schemas";

type Row = Record<string, unknown>;

const rows = (r: BatchResult | undefined): Row[] => {
  if (!r || r.statusCode !== 200) return [];
  const records = (r.result as { records?: Row[] } | null)?.records;
  return Array.isArray(records) ? records : [];
};

export interface BatchFailure {
  label: string;
  status: number;
  errorCode: string;
}

/** Sub-requests that did not return 200, with Salesforce's error code (never the query text or row data). */
export function batchFailures(results: BatchResult[], labels: string[]): BatchFailure[] {
  const out: BatchFailure[] = [];
  labels.forEach((label, i) => {
    const r = results[i];
    if (r && r.statusCode === 200) return;
    const first = Array.isArray(r?.result) ? (r.result as { errorCode?: unknown }[])[0] : undefined;
    out.push({ label, status: r?.statusCode ?? 0, errorCode: typeof first?.errorCode === "string" ? first.errorCode : "UNKNOWN" });
  });
  return out;
}

/** Quote is optional: orgs without Quotes enabled answer INVALID_TYPE, which is not an error for the console. */
export const blockingFailures = (fs: BatchFailure[]): BatchFailure[] =>
  fs.filter((f) => !(f.label === "quotes" && f.errorCode === "INVALID_TYPE"));

const pick = (row: Row, keys: string[]): Row =>
  Object.fromEntries(keys.filter((k) => row[k] !== undefined && row[k] !== null).map((k) => [k, row[k]]));

export interface InitContext {
  opportunities: Row[];
  leads: Row[];
  tasks: Row[];
  quotes: Row[];
  orders: Row[];
}

const accountName = (r: Row): Row => {
  const n = (r.Account as { Name?: unknown } | null | undefined)?.Name;
  return typeof n === "string" ? { AccountName: n } : {};
};

export function compactInit(results: BatchResult[]): InitContext {
  return {
    opportunities: rows(results[0]).map((r) => ({
      ...pick(r, ["Id", "Name", "Amount", "StageName", "CloseDate", "LastActivityDate", "AccountId", "SystemModstamp"]),
      ...accountName(r),
    })),
    leads: rows(results[1]).map((r) => pick(r, ["Id", "FirstName", "LastName", "Title", "Company", "Status", "Rating"])),
    tasks: rows(results[2]).map((r) => pick(r, ["Id", "Subject", "Status", "Priority"])),
    quotes: rows(results[3]).map((r) => pick(r, ["Id", "Name", "Status", "OpportunityId", "SystemModstamp"])),
    orders: rows(results[4]).map((r) => pick(r, ["Id", "OrderNumber", "Status", "TotalAmount", "SystemModstamp"])),
  };
}

export function toContextRecord(object: string, row: Row): ContextRecord {
  const name = String(row.Name ?? row.OrderNumber ?? row.Id ?? "");
  const detail = [row.Amount ?? row.TotalAmount ?? row.GrandTotal, row.StageName ?? row.Status, row.Title ?? row.Company]
    .filter((v) => v !== undefined && v !== null && v !== "")
    .join(" • ");
  const status = row.StageName ?? row.Status;
  return { id: String(row.Id), type: object, name, detail, ...(typeof status === "string" ? { status } : {}) };
}

export const playbooksFrom = (r: BatchResult | undefined) =>
  rows(r).map((x) => pick(x, ["DeveloperName", "Category__c", "Display_Title__c", "Subtitle__c", "Prompt_Template__c", "Sort_Order__c"]));

const TYPES: [keyof InitContext, string][] = [
  ["opportunities", "Opportunity"],
  ["leads", "Lead"],
  ["quotes", "Quote"],
  ["orders", "Order"],
];

/** Records shown in Related Records and used to ground Lightning links. Built in code from Salesforce rows. */
export function initRecords(ctx: InitContext): ContextRecord[] {
  const withStamp = (rec: ContextRecord, r: Row): ContextRecord =>
    ({
      ...rec,
      ...(typeof r.SystemModstamp === "string" ? { modstamp: r.SystemModstamp } : {}),
      ...(typeof r.CloseDate === "string" ? { closeDate: r.CloseDate } : {}),
      ...(typeof r.LastActivityDate === "string" ? { lastActivity: r.LastActivityDate } : {}),
      ...(typeof r.Rating === "string" ? { rating: r.Rating } : {}),
      ...(typeof r.OpportunityId === "string" ? { opportunityId: r.OpportunityId } : {}),
      ...(typeof r.AccountName === "string" ? { accountName: r.AccountName } : {}),
    });
  const accounts = new Map<string, ContextRecord>();
  for (const o of ctx.opportunities) {
    if (typeof o.AccountId === "string" && typeof o.AccountName === "string" && !accounts.has(o.AccountId)) {
      accounts.set(o.AccountId, { id: o.AccountId, type: "Account", name: o.AccountName, detail: "" });
    }
  }
  return [...TYPES.flatMap(([key, type]) =>
    ctx[key].map((r) => {
      const rec = withStamp(toContextRecord(type, r), r);
      if (type === "Lead") {
        const name = [r.FirstName, r.LastName].filter(Boolean).join(" ").trim();
        return { ...rec, name: name || rec.name, detail: [r.Title, r.Company].filter(Boolean).join(" • ") };
      }
      return rec;
    }),
  ), ...accounts.values()];
}

/** The model may only link to records Salesforce actually returned; any other Id is dropped. */
export function groundPlanIds<P extends { priorities: { recordId?: string }[]; watchlist: { recordId?: string }[] }>(
  plan: P,
  records: ContextRecord[],
): P {
  const known = new Set(records.map((r) => r.id));
  const keep = <T extends { recordId?: string }>(x: T): T => (x.recordId && known.has(x.recordId) ? x : { ...x, recordId: undefined });
  return { ...plan, priorities: plan.priorities.map(keep), watchlist: plan.watchlist.map(keep) };
}
