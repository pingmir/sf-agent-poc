import { beforeEach, describe, expect, it } from "vitest";
import { MAX_LINES, appendLine, describeTouched, formatLine, logActivity, useActivityLog, type LogLine } from "./activity";

const line = (id: number, text = "x"): LogLine => ({ id, at: new Date(2026, 0, 5, 9, 3, 7).getTime(), kind: "click", text });

describe("activity log", () => {
  beforeEach(() => useActivityLog.getState().clear());

  it("formats a timestamped line with a marker per kind", () => {
    expect(formatLine(line(1, "You clicked Prospecting"))).toBe("[09:03:07] > You clicked Prospecting");
    expect(formatLine({ ...line(2, "AI failed"), kind: "error" })).toBe("[09:03:07] ! AI failed");
    expect(formatLine({ ...line(3, "headline"), kind: "suggest" })).toBe("[09:03:07] * headline");
  });
  it("keeps only the newest lines", () => {
    let lines: LogLine[] = [];
    for (let i = 1; i <= MAX_LINES + 5; i++) lines = appendLine(lines, line(i));
    expect(lines).toHaveLength(MAX_LINES);
    expect(lines[0].id).toBe(6);
  });
  it("names the panels a click changed", () => {
    expect(describeTouched(["nbs", "order"])).toBe("updated: Next Best Step, Order Management");
    expect(describeTouched([])).toBe("");
  });
  it("logActivity adds the main line and skips empty follow-ups", () => {
    logActivity("click", "You clicked A", "", "second");
    const lines = useActivityLog.getState().lines;
    expect(lines.map((l) => l.kind)).toEqual(["click", "panel"]);
    expect(lines[0].text).toMatch(/You clicked A$/);
    expect(lines[1].text).toMatch(/second$/);
  });
});
