import { describe, expect, it } from "vitest";
import { accountRisks, amountBars, taskProgress } from "./plan-charts";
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
