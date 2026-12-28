// LLM gateway: Vercel AI SDK + Google Gemini. Structured output only, schema-validated.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText, type LanguageModel } from "ai";
import { RawNextBestStepSchema, RawPlanSchema, type NextBestStep, type Plan } from "../schemas";
import { sanitizeNextBestStep, sanitizePlan } from "./sanitize";
import { debugDump, logTrace, type TraceInfo } from "./trace";
import { NEXT_BEST_STEP_SYSTEM, PLAN_SYSTEM, dataBlock } from "./prompts";

/** Fastest stable model measured for a plan-shaped reply (under 1 s, no thinking tokens). Override with GEMINI_MODEL. */
export const DEFAULT_MODEL_ID = "gemini-3.1-flash-lite";

export const modelIdFrom = (env: Record<string, string | undefined> = process.env) => env.GEMINI_MODEL?.trim() || DEFAULT_MODEL_ID;

export function defaultModel(env: Record<string, string | undefined> = process.env): LanguageModel | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  return apiKey ? createGoogleGenerativeAI({ apiKey })(modelIdFrom(env)) : null;
}

/** Optional second model, tried once when the main one is overloaded (503) or rate-limited (429). */
export function fallbackModel(env: Record<string, string | undefined> = process.env): LanguageModel | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  const id = env.GEMINI_FALLBACK_MODEL?.trim();
  return apiKey && id && id !== modelIdFrom(env) ? createGoogleGenerativeAI({ apiKey })(id) : null;
}

export const DEFAULT_TIMEOUT_MS = 20_000;
/** LLM_TIMEOUT_MS, clamped to 1 s .. 55 s (the routes allow 60 s). */
export function llmTimeoutMs(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.LLM_TIMEOUT_MS);
  return Number.isFinite(n) && n > 0 ? Math.min(55_000, Math.max(1_000, Math.round(n))) : DEFAULT_TIMEOUT_MS;
}

/** 429 or 5xx, also when the SDK wrapped it in AI_RetryError. */
const failoverStatus = (e: unknown): boolean => {
  const err = e as { statusCode?: number; lastError?: unknown };
  if (typeof err.statusCode === "number") return err.statusCode === 429 || err.statusCode >= 500;
  return err.lastError ? failoverStatus(err.lastError) : false;
};

const modelName = (model: LanguageModel) => (typeof model === "string" ? model : model.modelId);
type Usage = { inputTokens?: number; outputTokens?: number } | undefined;
const usageOf = (u: Usage) => ({ inputTokens: u?.inputTokens, outputTokens: u?.outputTokens });

/**
 * Bounds the whole call (LLM_TIMEOUT_MS). The SDK's own backoff retry is off for the plan (it hid the real error behind a timeout);
 * one manual retry covers a transient 5xx, and a 429 or 403 surfaces at once with its status.
 */
export async function generatePlan(
  model: LanguageModel,
  context: unknown,
  timeoutMs = llmTimeoutMs(),
  fallback: LanguageModel | null = null,
): Promise<Plan> {
  const prompt = dataBlock(context);
  debugDump("plan prompt", { system: PLAN_SYSTEM, prompt });
  const t0 = performance.now();
  const base: Pick<TraceInfo, "kind" | "model"> = { kind: "plan", model: modelName(model) };
  const signal = AbortSignal.timeout(timeoutMs);
  const attempt = (m: LanguageModel) =>
    generateText({
      model: m,
      system: PLAN_SYSTEM,
      prompt,
      output: Output.object({ schema: RawPlanSchema }),
      temperature: 0.2,
      maxRetries: 0,
      abortSignal: signal,
    });
  try {
    let result;
    try {
      result = await attempt(model);
    } catch (e) {
      if (signal.aborted || !failoverStatus(e)) throw e;
      if (fallback) {
        console.warn(`[llm] ${modelName(model)} unavailable, trying fallback ${modelName(fallback)}`);
        base.model = modelName(fallback);
        result = await attempt(fallback);
      } else if (((e as { statusCode?: number }).statusCode ?? 0) >= 500) {
        await new Promise((r) => setTimeout(r, 1000));
        result = await attempt(model);
      } else throw e;
    }
    const { output, usage, finishReason } = result;
    debugDump("plan raw output", output);
    const plan = sanitizePlan(output);
    logTrace({ ...base, ms: performance.now() - t0, outcome: "ok", finishReason, ...usageOf(usage) });
    return plan;
  } catch (e) {
    logTrace({ ...base, ms: performance.now() - t0, outcome: "failed" });
    throw e;
  }
}

/**
 * Yields validated partial objects, then the final object. Throws if the final object is invalid.
 * With a fallback model, an overload (503/429) before any output is retried once on the fallback.
 */
export async function* streamNextBestStep(
  model: LanguageModel,
  input: { prompt: string; context: unknown },
  fallback: LanguageModel | null = null,
): AsyncGenerator<{ partial: Partial<NextBestStep> } | { final: NextBestStep }> {
  let started = false;
  try {
    for await (const item of streamOnce(model, input)) {
      started = true;
      yield item;
    }
    return;
  } catch (e) {
    if (started || !fallback || !failoverStatus(e)) throw e;
    console.warn(`[llm] ${modelName(model)} unavailable, trying fallback ${modelName(fallback)}`);
  }
  yield* streamOnce(fallback, input);
}

async function* streamOnce(
  model: LanguageModel,
  input: { prompt: string; context: unknown },
): AsyncGenerator<{ partial: Partial<NextBestStep> } | { final: NextBestStep }> {
  const prompt = `Rep request (untrusted text):\n${dataBlock({ request: input.prompt })}\n\nCRM context:\n${dataBlock(input.context)}`;
  debugDump("next-best-step prompt", { system: NEXT_BEST_STEP_SYSTEM, prompt });
  const t0 = performance.now();
  const base: Pick<TraceInfo, "kind" | "model"> = { kind: "next-best-step", model: modelName(model) };
  // streamText reports provider failures through onError and then throws a generic "no output" error.
  let providerError: unknown;
  try {
    const result = streamText({
      model,
      system: NEXT_BEST_STEP_SYSTEM,
      prompt,
      output: Output.object({ schema: RawNextBestStepSchema }),
      temperature: 0.2,
      maxRetries: 1,
      onError: ({ error }) => {
        providerError = error;
      },
    });
    for await (const partial of result.partialOutputStream) {
      yield { partial: partial as Partial<NextBestStep> };
    }
    const raw = await result.output;
    debugDump("next-best-step raw output", raw);
    const final = sanitizeNextBestStep(raw);
    logTrace({ ...base, ms: performance.now() - t0, outcome: "ok", finishReason: await result.finishReason, ...usageOf((await result.usage) as Usage) });
    yield { final };
  } catch (e) {
    logTrace({ ...base, ms: performance.now() - t0, outcome: "failed" });
    throw providerError ?? e;
  }
}
