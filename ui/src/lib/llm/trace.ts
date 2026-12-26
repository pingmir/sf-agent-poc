// Gemini call tracing. Level 1 (always): one metadata line per call, no prompt or CRM text.
// Level 2 (LLM_DEBUG=true, never in production or on Vercel): the exact prompt and the raw model output.
type Env = Record<string, string | undefined>;

export interface TraceInfo {
  kind: "plan" | "next-best-step";
  model: string;
  ms: number;
  outcome: "ok" | "failed";
  inputTokens?: number;
  outputTokens?: number;
  finishReason?: string;
}

export const debugEnabled = (env: Env = process.env) =>
  env.LLM_DEBUG === "true" && env.NODE_ENV !== "production" && !env.VERCEL;

export function traceLine(t: TraceInfo): string {
  const parts = [`[llm] ${t.outcome}`, `kind=${t.kind}`, `model=${t.model}`, `ms=${Math.round(t.ms)}`];
  if (t.inputTokens !== undefined) parts.push(`in=${t.inputTokens}`);
  if (t.outputTokens !== undefined) parts.push(`out=${t.outputTokens}`);
  if (t.finishReason) parts.push(`finish=${t.finishReason}`);
  return parts.join(" ");
}

export const logTrace = (t: TraceInfo) => console.info(traceLine(t));

/** Prints a labelled payload only when LLM_DEBUG is on in a non-production, non-Vercel process. */
export function debugDump(label: string, payload: unknown, env: Env = process.env, out: (s: string) => void = console.info) {
  if (!debugEnabled(env)) return;
  out(`[llm:debug] ${label}\n${typeof payload === "string" ? payload : JSON.stringify(payload, null, 2)}`);
}
