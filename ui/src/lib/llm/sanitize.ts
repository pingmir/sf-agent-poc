// Normalise model output in plain code (the model explains, the app enforces). Pure functions.
import { isSfId } from "../salesforce/guards";
import {
  NextBestStepSchema,
  PlanSchema,
  type NextBestStep,
  type Plan,
  type RawNextBestStep,
  type RawPlan,
} from "../schemas";

const CLOCK_G = /\b\d{1,2}:\d{2}(\s?(am|pm))?\b|\b\d{1,2}\s?(am|pm)\b/gi;
const PRIORITIES = ["High", "Medium", "Normal", "Low"] as const;

/** Redact clock times, collapse whitespace, truncate at a word boundary with an ellipsis. */
export function cleanText(s: unknown, max: number): string {
  const t = String(s ?? "").replace(CLOCK_G, "soon").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}

/** "94 %", "94", "0.94", "high 94%" -> "94%"; undefined if no number. */
export function normalizeConfidence(v: unknown): string | undefined {
  const m = String(v ?? "").match(/\d+(\.\d+)?/);
  if (!m) return undefined;
  let n = parseFloat(m[0]);
  if (n > 0 && n <= 1 && !String(v).includes("%")) n *= 100;
  return `${Math.min(100, Math.max(0, Math.round(n)))}%`;
}

export function normalizePriority(v: unknown): (typeof PRIORITIES)[number] {
  const s = String(v ?? "").trim().toLowerCase();
  return PRIORITIES.find((p) => p.toLowerCase() === s) ?? "Normal";
}

/** Throws (ZodError) only when required content is genuinely missing. */
export function sanitizeNextBestStep(raw: RawNextBestStep): NextBestStep {
  return NextBestStepSchema.parse({
    nbsHeadline: cleanText(raw.nbsHeadline, 240),
    nbsRationale: cleanText(raw.nbsRationale, 600),
    emailDesc: cleanText(raw.emailDesc, 200),
    callDesc: cleanText(raw.callDesc, 200),
    taskDesc: cleanText(raw.taskDesc, 200),
    confidence: normalizeConfidence(raw.confidence),
    impact: cleanText(raw.impact, 40),
    priority: normalizePriority(raw.priority),
    omSummary: cleanText(raw.omSummary, 400),
  });
}

const goodId = (id: unknown) => (typeof id === "string" && isSfId(id) ? id : undefined);

export function sanitizePlan(raw: RawPlan): Plan {
  return PlanSchema.parse({
    focus: cleanText(raw.focus, 300),
    priorities: (raw.priorities ?? [])
      .map((p) => ({ title: cleanText(p.title, 120), detail: cleanText(p.detail, 160), recordId: goodId(p.recordId) }))
      .filter((p) => p.title && p.detail)
      .slice(0, 6),
    tasks: (raw.tasks ?? []).map((t) => cleanText(t, 160)).filter(Boolean).slice(0, 6),
    watchlist: (raw.watchlist ?? [])
      .map((w) => ({ label: cleanText(w.label, 80), note: cleanText(w.note, 80), recordId: goodId(w.recordId) }))
      .filter((w) => w.label && w.note)
      .slice(0, 5),
  });
}
