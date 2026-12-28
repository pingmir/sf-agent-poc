// LLM gateway: Vercel AI SDK + Google Gemini. Structured output only, schema-validated.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText, type LanguageModel } from "ai";
import { RawNextBestStepSchema, RawPlanSchema, type NextBestStep, type Plan } from "../schemas";
import { sanitizeNextBestStep, sanitizePlan } from "./sanitize";
import { debugDump, logTrace, type TraceInfo } from "./trace";
import { NEXT_BEST_STEP_SYSTEM, PLAN_SYSTEM, dataBlock } from "./prompts";

/** Alias that follows Google's current Flash model, so a retired version id cannot break the app. Override with GEMINI_MODEL. */
export const DEFAULT_MODEL_ID = "gemini-flash-latest";

export const modelIdFrom = (env: Record<string, string | undefined> = process.env) => env.GEMINI_MODEL?.trim() || DEFAULT_MODEL_ID;

export function defaultModel(env: Record<string, string | undefined> = process.env): LanguageModel | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  return apiKey ? createGoogleGenerativeAI({ apiKey })(modelIdFrom(env)) : null;
}

const modelName = (model: LanguageModel) => (typeof model === "string" ? model : model.modelId);
type Usage = { inputTokens?: number; outputTokens?: number } | undefined;
const usageOf = (u: Usage) => ({ inputTokens: u?.inputTokens, outputTokens: u?.outputTokens });

/** Bounds the whole call including retries, so a rate-limited model cannot hang the panel. */
export const PLAN_TIMEOUT_MS = 20_000;

export async function generatePlan(model: LanguageModel, context: unknown, timeoutMs = PLAN_TIMEOUT_MS): Promise<Plan> {
  const prompt = dataBlock(context);
  debugDump("plan prompt", { system: PLAN_SYSTEM, prompt });
  const t0 = performance.now();
  const base: Pick<TraceInfo, "kind" | "model"> = { kind: "plan", model: modelName(model) };
  try {
    const { output, usage, finishReason } = await generateText({
      model,
      system: PLAN_SYSTEM,
      prompt,
      output: Output.object({ schema: RawPlanSchema }),
      temperature: 0.2,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(timeoutMs),
    });
    debugDump("plan raw output", output);
    const plan = sanitizePlan(output);
    logTrace({ ...base, ms: performance.now() - t0, outcome: "ok", finishReason, ...usageOf(usage) });
    return plan;
  } catch (e) {
    logTrace({ ...base, ms: performance.now() - t0, outcome: "failed" });
    throw e;
  }
}

/** Yields validated partial objects, then the final object. Throws if the final object is invalid. */
export async function* streamNextBestStep(
  model: LanguageModel,
  input: { prompt: string; context: unknown },
): AsyncGenerator<{ partial: Partial<NextBestStep> } | { final: NextBestStep }> {
  const prompt = `Rep request (untrusted text):\n${dataBlock({ request: input.prompt })}\n\nCRM context:\n${dataBlock(input.context)}`;
  debugDump("next-best-step prompt", { system: NEXT_BEST_STEP_SYSTEM, prompt });
  const t0 = performance.now();
  const base: Pick<TraceInfo, "kind" | "model"> = { kind: "next-best-step", model: modelName(model) };
  try {
    const result = streamText({
      model,
      system: NEXT_BEST_STEP_SYSTEM,
      prompt,
      output: Output.object({ schema: RawNextBestStepSchema }),
      temperature: 0.2,
      maxRetries: 1,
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
    throw e;
  }
}
