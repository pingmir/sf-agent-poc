import { describe, expect, it } from "vitest";
import { panelStatus, panelsTouchedBy } from "./focus";

describe("focus", () => {
  it("is idle before any action", () => {
    expect(panelStatus("nbs", [])).toBe("idle");
  });
  it("marks touched panels updated and the rest stale", () => {
    const t = panelsTouchedBy("run-agent");
    expect(panelStatus("nbs", t)).toBe("updated");
    expect(panelStatus("order", t)).toBe("updated");
    expect(panelStatus("plan", t)).toBe("stale");
    expect(panelStatus("related", t)).toBe("stale");
  });
  it("a task toggle only touches Plan Your Day", () => {
    expect(panelsTouchedBy("toggle-task")).toEqual(["plan"]);
  });
  it("every action touches at least one panel", () => {
    for (const a of ["run-agent", "run-playbook", "select-deal", "pin-record", "execute-order", "toggle-task", "create-record"] as const)
      expect(panelsTouchedBy(a).length).toBeGreaterThan(0);
  });
});
