import { describe, expect, it } from "vitest";
import { activeRecord, analyzePrompt, liveOrderSteps, openDeals, openLeads, orgLabel } from "./live-data";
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
});
