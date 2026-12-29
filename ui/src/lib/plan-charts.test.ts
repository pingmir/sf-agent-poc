import { describe, expect, it } from "vitest";
import { accountRisks, amountBars, drillHeading, drillParts, drillRows, taskProgress } from "./plan-charts";
import type { ContextRecord } from "./schemas";

const deal = (id: string, account: string, amount: number, closeDate: string, lastActivity?: string, status = "Prospecting"): ContextRecord => ({
  id, type: "Opportunity", name: id, detail: `${amount} • ${status}`, status, closeDate, lastActivity, accountName: account,
});
const TODAY = "2026-01-10";

describe("plan charts", () => {
  const recs = [
    deal("a1", "Acme", 100, "2025-12-01", "2026-01-09"), // overdue
    deal("a2", "Acme", 50, "2026-03-01", "2026-01-09"), // fine
    deal("b1", "Beta", 300, "2026-03-01"), // no activity
    deal("c1", "Calm", 999, "2026-03-01", "2026-01-08"), // fine
    deal("w1", "Won Co", 500, "2025-12-01", undefined, "Closed Won"), // closed: ignored
  ];
  it("ranks accounts by amount at risk and skips healthy and closed ones", () => {
    expect(accountRisks(recs, TODAY).map((a) => [a.name, a.atRisk, a.overdue, a.stale])).toEqual([["Beta", 300, 0, 1], ["Acme", 100, 1, 0]]);
  });
  it("limits to the top N", () => {
    expect(accountRisks(recs, TODAY, 1)).toHaveLength(1);
  });
  it("takes plan item amounts from real records only", () => {
    const bars = amountBars([{ label: "x", recordId: "a1" }, { label: "no record" }, { label: "ghost", recordId: "zzz" }], recs);
    expect(bars).toEqual([{ key: "a1", label: "x", value: 100 }]);
  });
  it("counts done tasks within range", () => {
    expect(taskProgress(3, [0, 2, 7])).toEqual({ total: 3, done: 2 });
  });
});

import { atRiskDeals, atRiskShare, dealsInStages, donutSlices, funnelRows, riskBlocks } from "./plan-charts";

describe("plan chart shapes", () => {
  it("donut keeps the top N, groups the rest as Other, shares sum to 1", () => {
    const s = donutSlices([{ label: "a", value: 50 }, { label: "b", value: 30 }, { label: "c", value: 10 }, { label: "d", value: 10 }, { label: "zero", value: 0 }], 2);
    expect(s.map((x) => [x.label, x.share])).toEqual([["a", 0.5], ["b", 0.3], ["Other", 0.2]]);
    expect(s[2].members).toEqual(["c", "d"]);
    expect(donutSlices([])).toEqual([]);
  });
  it("funnel scales widths to the biggest stage with a floor", () => {
    expect(funnelRows([{ stage: "x", count: 10 }, { stage: "y", count: 1 }, { stage: "z", count: 0 }]).map((r) => [r.stage, r.width])).toEqual([["x", 100], ["y", 10]]);
    expect(funnelRows([{ stage: "x", count: 100 }, { stage: "y", count: 1 }])[1].width).toBe(8);
  });
  it("treemap blocks share the at-risk total and pick a tone", () => {
    const b = riskBlocks([
      { name: "A", deals: 1, amount: 0, atRisk: 300, overdue: 2, stale: 0 },
      { name: "B", deals: 1, amount: 0, atRisk: 100, overdue: 0, stale: 1 },
    ]);
    expect(b.map((x) => [x.name, x.share, x.tone])).toEqual([["A", 0.75, "overdue"], ["B", 0.25, "quiet"]]);
    expect(riskBlocks([])).toEqual([]);
  });
  it("at-risk share covers every account", () => {
    const r = atRiskShare([
      { id: "1", type: "Opportunity", name: "1", detail: "100 • Prospecting", status: "Prospecting", closeDate: "2025-01-01", lastActivity: "2026-01-09", accountName: "A" },
      { id: "2", type: "Opportunity", name: "2", detail: "300 • Prospecting", status: "Prospecting", closeDate: "2026-06-01", lastActivity: "2026-01-09", accountName: "B" },
    ], "2026-01-10");
    expect(r).toEqual({ atRisk: 100, open: 400, share: 0.25 });
  });
});

describe("drill-down selections", () => {
  const d = (id: string, account: string, amount: number, stage: string, closeDate: string, lastActivity?: string): ContextRecord => ({
    id, type: "Opportunity", name: id, detail: `${amount} • ${stage}`, status: stage, closeDate, lastActivity, accountName: account,
  });
  const recs = [d("a", "Acme", 100, "Prospecting", "2025-12-01", "2026-01-09"), d("b", "Acme", 300, "Prospecting", "2026-06-01"), d("c", "Beta", 50, "Qualification", "2026-06-01", "2026-01-09"), d("w", "Acme", 999, "Closed Won", "2025-01-01")];
  it("lists open deals in the chosen stages, biggest first", () => {
    expect(dealsInStages(recs, ["Prospecting"]).map((r) => r.id)).toEqual(["b", "a"]);
    expect(dealsInStages(recs, ["Prospecting", "Qualification"]).map((r) => r.id)).toEqual(["b", "a", "c"]);
  });
  it("lists at-risk deals overall or for one account", () => {
    expect(atRiskDeals(recs, "2026-01-10").map((r) => r.id)).toEqual(["b", "a"]);
    expect(atRiskDeals(recs, "2026-01-10", "Beta")).toEqual([]);
    expect(atRiskDeals(recs, "2026-01-10", "Acme").map((r) => r.id)).toEqual(["b", "a"]);
  });
});

describe("drillHeading", () => {
  it("prefixes the originating panel and swaps the dot for a dash", () => {
    expect(drillHeading("Pipeline View › Deals by stage (funnel)", "Needs Analysis · 7 deals")).toBe("Pipeline View > Needs Analysis - 7 deals");
    expect(drillHeading("Accounts To Watch Out For › treemap", "Acme · 1 deal at risk")).toBe("Accounts To Watch Out For > Acme - 1 deal at risk");
  });
  it("falls back to the title alone", () => {
    expect(drillHeading(undefined, "SR Deal 1")).toBe("SR Deal 1");
  });
});

describe("drillParts", () => {
  it("splits the originating panel from the title", () => {
    expect(drillParts("Accounts To Watch Out For › treemap", "SR Helix Foods · 2 deals at risk")).toEqual({ from: "Accounts To Watch Out For", name: "SR Helix Foods - 2 deals at risk" });
    expect(drillParts(undefined, "SR Deal 1")).toEqual({ from: undefined, name: "SR Deal 1" });
  });
});

describe("drillRows", () => {
  const r = (id: string, name: string, status: string, amount: number, account: string): ContextRecord => ({ id, type: "Opportunity", name, detail: `${amount} • ${status}`, status, accountName: account });
  const rows = [r("1", "Beta", "Prospecting", 100, "Acme"), r("2", "Alpha", "Qualification", 300, "Zed"), r("3", "Gamma", "Prospecting", 200, "Bolt")];
  it("sorts by name, amount and account in both directions", () => {
    expect(drillRows(rows, { query: "", sort: "name", dir: "asc" }).map((x) => x.name)).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(drillRows(rows, { query: "", sort: "amount", dir: "desc" }).map((x) => x.name)).toEqual(["Alpha", "Gamma", "Beta"]);
    expect(drillRows(rows, { query: "", sort: "account", dir: "asc" }).map((x) => x.name)).toEqual(["Beta", "Gamma", "Alpha"]);
  });
  it("filters by text and by stage", () => {
    expect(drillRows(rows, { query: "bolt", sort: "name", dir: "asc" }).map((x) => x.name)).toEqual(["Gamma"]);
    expect(drillRows(rows, { query: "", sort: "name", dir: "asc", stage: "Prospecting" }).map((x) => x.name)).toEqual(["Beta", "Gamma"]);
  });
});
