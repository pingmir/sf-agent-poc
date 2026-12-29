import { describe, expect, it } from "vitest";
import { removeNameFromPrompt, closeMonthTotals, gridDeals, paginate, stageTotals, orderActions, actionPrompt, activeRecord, salesActions, amountOf, analyzePrompt, pinsPrompt, filterRecords, typeCounts, liveOrderSteps, openDeals, openLeads, orgLabel } from "./live-data";
import type { ContextRecord } from "./schemas";

const rec = (id: string, type: string, status?: string): ContextRecord => ({ id, type, name: id, detail: "", status });
const records = [rec("o1", "Opportunity", "Negotiation/Review"), rec("o2", "Opportunity", "Closed Won"), rec("q1", "Quote", "Draft"), rec("l1", "Lead", "Open - Not Contacted"), rec("l2", "Lead", "Closed - Not Converted"), rec("a1", "Account")];

describe("live-data", () => {
  it("keeps only open deals and leads", () => {
    expect(openDeals(records).map((r) => r.id)).toEqual(["o1"]);
    expect(openLeads(records).map((r) => r.id)).toEqual(["l1"]);
  });
  it("picks the latest pinned working record, ignoring leads and accounts", () => {
    expect(activeRecord(records, ["o1", "q1", "l1"])?.id).toBe("q1");
    expect(activeRecord(records, ["l1", "a1"])).toBeNull();
    expect(activeRecord(records, [])).toBeNull();
  });
  it("unlocks quote steps by status, in the same order as the Apex service", () => {
    const enabled = (s: string) => liveOrderSteps("Quote", s).filter((x) => x.enabled).map((x) => x.key);
    expect(enabled("Draft")).toEqual(["checkClearance"]);
    expect(enabled("Needs Review")).toEqual(["submitApprovals"]);
    expect(enabled("Approved")).toEqual(["submitOrder"]);
    expect(enabled("Accepted")).toEqual([]);
    expect(liveOrderSteps("Quote", "Accepted")[0].reason).toMatch(/Needs Quote status/);
  });
  it("allows Generate Quote on open opportunities only; orders have no steps", () => {
    expect(liveOrderSteps("Opportunity", "Prospecting")[0].enabled).toBe(true);
    expect(liveOrderSteps("Opportunity", "Closed Lost")[0].enabled).toBe(false);
    expect(liveOrderSteps("Order", "Draft")).toEqual([]);
  });
  it("labels the org from the instance host", () => {
    expect(orgLabel("https://orgfarm-1.develop.my.salesforce.com")).toBe("Connected to orgfarm-1");
    expect(orgLabel(undefined)).toBe("Not connected");
    expect(orgLabel("not a url")).toBe("Not connected");
  });
  it("builds a prompt from a record", () => {
    expect(analyzePrompt({ type: "Lead", name: "Tom", detail: "IT" })).toContain('Lead "Tom" (IT)');
  });

  describe("related records table", () => {
    const deal = (name: string, amount: number, stage: string): ContextRecord => ({ id: name, type: "Opportunity", name, detail: `${amount} • ${stage}`, status: stage });
    const rows = [deal("SR Deal B", 5000, "Prospecting"), deal("SR Deal A", 90000, "Negotiation/Review"), { ...rec("l1", "Lead"), name: "Tom Vance", detail: "IT" }];
    it("parses the amount from the detail", () => {
      expect(amountOf(rows[1])).toBe(90000);
      expect(amountOf(rows[2])).toBeNull();
    });
    it("counts types, All first", () => {
      expect(typeCounts(rows)).toEqual([{ type: "All", count: 3 }, { type: "Opportunity", count: 2 }, { type: "Lead", count: 1 }]);
    });
    it("filters by type and search, sorts by name or amount without mutating", () => {
      const copy = [...rows];
      expect(filterRecords(rows, { type: "Opportunity", query: "", sort: "name" }).map((r) => r.name)).toEqual(["SR Deal A", "SR Deal B"]);
      expect(filterRecords(rows, { type: "All", query: "", sort: "amount" }).map((r) => r.name)).toEqual(["SR Deal A", "SR Deal B", "Tom Vance"]);
      expect(filterRecords(rows, { type: "All", query: "negotiation", sort: "name" }).map((r) => r.name)).toEqual(["SR Deal A"]);
      expect(filterRecords(rows, { type: "Lead", query: "deal", sort: "name" })).toEqual([]);
      expect(rows).toEqual(copy);
    });
  });

  describe("sales actions", () => {
    const d = (name: string, amount: number, stage: string, closeDate: string, lastActivity?: string): ContextRecord => ({
      id: name, type: "Opportunity", name, detail: `${amount} • ${stage}`, status: stage, closeDate, lastActivity,
    });
    const recs: ContextRecord[] = [
      d("soon", 50000, "Proposal/Price Quote", "2026-01-10", "2026-01-01"),
      d("late", 20000, "Negotiation/Review", "2025-12-01", "2025-12-30"),
      d("big", 150000, "Prospecting", "2026-06-01"),
      d("quiet", 9000, "Qualification", "2026-01-20", "2025-11-01"),
      d("won", 99999, "Closed Won", "2026-01-05"),
      { id: "l1", type: "Lead", name: "Hot Lead", detail: "", status: "Working - Contacted", rating: "Hot" },
      { id: "l2", type: "Lead", name: "New Lead", detail: "", status: "Open - Not Contacted", rating: "Cold" },
      { id: "l3", type: "Lead", name: "Meh Lead", detail: "", status: "Working - Contacted", rating: "Cold" },
    ];
    const by = (k: string) => salesActions(recs, "2026-01-02").find((a) => a.key === k)!.records.map((r) => r.name);
    it("groups open deals by close date, size, stage and activity", () => {
      expect(by("closing-soon")).toEqual(["soon", "quiet"]);
      expect(by("overdue")).toEqual(["late"]);
      expect(by("big-early")).toEqual(["big"]);
      expect(by("no-activity")).toEqual(["big", "quiet"]);
      expect(by("leads-to-work")).toEqual(["Hot Lead", "New Lead"]);
    });
    it("never includes closed deals", () => {
      for (const a of salesActions(recs, "2026-01-02")) expect(a.records.map((r) => r.name)).not.toContain("won");
    });
    it("builds a prompt naming the top records", () => {
      const a = salesActions(recs, "2026-01-02")[0];
      expect(actionPrompt(a)).toContain("2 records");
      expect(actionPrompt(a)).toContain("soon, quiet");
    });
  });

  describe("order actions", () => {
    const opp = (id: string, stage: string): ContextRecord => ({ id, type: "Opportunity", name: id, detail: `1000 • ${stage}`, status: stage });
    const quote = (id: string, status: string, opportunityId?: string): ContextRecord => ({ id, type: "Quote", name: id, detail: "", status, opportunityId });
    const recs: ContextRecord[] = [
      opp("o1", "Prospecting"), opp("o2", "Negotiation/Review"), opp("o3", "Closed Won"),
      quote("qa", "Draft", "o2"), quote("qb", "Needs Review"), quote("qc", "Approved"), quote("qd", "Accepted"),
      { id: "r1", type: "Order", name: "r1", detail: "", status: "Draft" }, { id: "r2", type: "Order", name: "r2", detail: "", status: "Activated" },
    ];
    const by = (k: string) => orderActions(recs).find((a) => a.key === k)!.records.map((r) => r.id);
    it("finds open deals without a quote, and quotes and orders by status", () => {
      expect(by("ready-to-quote")).toEqual(["o1"]);
      expect(by("quote-draft")).toEqual(["qa"]);
      expect(by("quote-review")).toEqual(["qb"]);
      expect(by("quote-approved")).toEqual(["qc"]);
      expect(by("draft-orders")).toEqual(["r1"]);
    });
    it("returns empty groups for an org without quotes or orders", () => {
      const only = orderActions([opp("o1", "Prospecting")]);
      expect(only.find((a) => a.key === "ready-to-quote")!.records).toHaveLength(1);
      expect(only.filter((a) => a.key !== "ready-to-quote").every((a) => a.records.length === 0)).toBe(true);
    });
  });

  describe("briefing grid and charts", () => {
    const d = (name: string, amount: number, stage: string, closeDate: string, lastActivity?: string): ContextRecord => ({
      id: name, type: "Opportunity", name, detail: `${amount} • ${stage}`, status: stage, closeDate, lastActivity,
    });
    const deals = [d("a", 100, "Negotiation/Review", "2026-02-10"), d("b", 300, "Prospecting", "2026-01-05"), d("c", 200, "Prospecting", "2025-12-01"), d("e", 50, "Weird", "2026-02-20")];
    const TODAY = "2026-01-02";
    it("totals by stage in sales order, unknown stages last", () => {
      expect(stageTotals(deals).map((s) => [s.stage, s.amount, s.count])).toEqual([["Prospecting", 500, 2], ["Negotiation/Review", 100, 1], ["Weird", 50, 1]]);
    });
    it("totals by close month with overdue first", () => {
      expect(closeMonthTotals(deals, TODAY).map((m) => [m.label, m.amount])).toEqual([["Overdue", 200], ["Jan 26", 300], ["Feb 26", 150]]);
    });
    it("sorts, searches and filters by stage and month", () => {
      const names = (q: Partial<Parameters<typeof gridDeals>[1]>) => gridDeals(deals, { query: "", sort: "amount", dir: "desc", ...q }, TODAY).map((r) => r.name);
      expect(names({})).toEqual(["b", "c", "a", "e"]);
      expect(names({ sort: "close", dir: "asc" })).toEqual(["c", "b", "a", "e"]);
      expect(names({ stage: "Prospecting" })).toEqual(["b", "c"]);
      expect(names({ month: "overdue" })).toEqual(["c"]);
      expect(names({ query: "negot" })).toEqual(["a"]);
    });
    it("paginates and clamps the page", () => {
      const items = [1, 2, 3, 4, 5];
      expect(paginate(items, 2, 2)).toEqual({ rows: [3, 4], page: 2, pages: 3, total: 5 });
      expect(paginate(items, 99, 2).rows).toEqual([5]);
      expect(paginate([], 1, 10)).toEqual({ rows: [], page: 1, pages: 1, total: 0 });
    });
  });

  describe("removeNameFromPrompt", () => {
    const p = "No recent activity: 3 records. Focus on: SR Deal 138, SR Deal 057, SR Deal 140. Recommend the next step.";
    it("removes a name from a list, first, middle or last", () => {
      expect(removeNameFromPrompt(p, "SR Deal 057")).toBe("No recent activity: 3 records. Focus on: SR Deal 138, SR Deal 140. Recommend the next step.");
      expect(removeNameFromPrompt(p, "SR Deal 138")).toContain("Focus on: SR Deal 057, SR Deal 140.");
      expect(removeNameFromPrompt(p, "SR Deal 140")).toContain("Focus on: SR Deal 138, SR Deal 057. Recommend");
    });
    it("removes a quoted name with its detail, and leaves other text alone", () => {
      expect(removeNameFromPrompt('Analyze Lead "Tom" (IT) using my data.', "Tom")).toBe("Analyze Lead using my data.");
      expect(removeNameFromPrompt("Nothing here", "Tom")).toBe("Nothing here");
    });
  });
});

describe("pinsPrompt", () => {
  it("names every pinned record", () => {
    expect(pinsPrompt(["A", "B", "C"])).toBe("Analyze these 3 records from my live Salesforce data: A, B, C. Recommend the next best step for each.");
  });
});
