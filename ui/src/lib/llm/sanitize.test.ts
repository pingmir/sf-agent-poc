import { describe, expect, it } from "vitest";
import { cleanText, normalizeConfidence, normalizePriority, sanitizeNextBestStep, sanitizePlan } from "./sanitize";

const raw = {
  nbsHeadline: "Send the quote", nbsRationale: "Because. ".repeat(200), emailDesc: "Email at 3:30 pm", callDesc: "Call at 10am",
  taskDesc: "Brief SA", confidence: "94 %", impact: "+$75,000 expected incremental revenue this quarter", priority: "high", omSummary: "Products locked.",
};

describe("cleanText", () => {
  it("redacts clock times and truncates at a word boundary", () => {
    expect(cleanText("Call at 10:30 am or 3pm", 100)).toBe("Call at soon or soon");
    const t = cleanText("word ".repeat(100), 40);
    expect(t.length).toBeLessThanOrEqual(40);
    expect(t.endsWith("…")).toBe(true);
  });
  it("keeps durations like 15-min and Net-30", () => {
    expect(cleanText("15-min sync, Net-30", 50)).toBe("15-min sync, Net-30");
  });
});

describe("normalizers", () => {
  it("confidence", () => {
    expect(normalizeConfidence("94 %")).toBe("94%");
    expect(normalizeConfidence(0.94)).toBe("94%");
    expect(normalizeConfidence("high 150%")).toBe("100%");
    expect(normalizeConfidence("n/a")).toBeUndefined();
  });
  it("priority falls back to Normal", () => {
    expect(normalizePriority("high")).toBe("High");
    expect(normalizePriority("urgent")).toBe("Normal");
  });
});

describe("sanitizeNextBestStep", () => {
  it("turns an over-long, clock-bearing answer into a valid one", () => {
    const out = sanitizeNextBestStep(raw);
    expect(out.confidence).toBe("94%");
    expect(out.priority).toBe("High");
    expect(out.nbsRationale.length).toBeLessThanOrEqual(600);
    expect(out.impact.length).toBeLessThanOrEqual(40);
    expect(out.emailDesc).not.toMatch(/pm/i);
  });
  it("still fails when required content is missing", () => {
    expect(() => sanitizeNextBestStep({ ...raw, nbsHeadline: "  " })).toThrow();
    expect(() => sanitizeNextBestStep({ ...raw, confidence: "unknown" })).toThrow();
  });
});

describe("sanitizePlan", () => {
  it("drops invalid Ids, empty items and extra rows", () => {
    const out = sanitizePlan({
      focus: "Close Acme",
      priorities: [
        { title: "A", detail: "d", recordId: "006gK00001ACME01AA" },
        { title: "B", detail: "d", recordId: "not-an-id" },
        { title: "", detail: "d" },
      ],
      tasks: ["t1", "", "t2"],
      watchlist: [{ label: "L", note: "n" }],
    });
    expect(out.priorities.map((p) => p.recordId)).toEqual(["006gK00001ACME01AA", undefined]);
    expect(out.tasks).toEqual(["t1", "t2"]);
  });
});
