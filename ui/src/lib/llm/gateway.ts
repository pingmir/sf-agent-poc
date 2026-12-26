// LLM gateway: Vercel AI SDK + Google Gemini. Structured output only, schema-validated.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText, type LanguageModel } from "ai";
import { RawNextBestStepSchema, RawPlanSchema, type NextBestStep, type Plan } from "../schemas";
import { sanitizeNextBestStep, sanitizePlan } from "./sanitize";
import { NEXT_BEST_STEP_SYSTEM, PLAN_SYSTEM, dataBlock } from "./prompts";

/** Alias that follows Google's current Flash model, so a retired version id cannot break the app. Override with GEMINI_MODEL. */
export const DEFAULT_MODEL_ID = "gemini-flash-latest";

export const modelIdFrom = (env: Record<string, string | undefined> = process.env) => env.GEMINI_MODEL?.trim() || DEFAULT_MODEL_ID;

export function defaultModel(env: Record<string, string | undefined> = process.env): LanguageModel | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  return apiKey ? createGoogleGenerativeAI({ apiKey })(modelIdFrom(env)) : null;
}

export async function generatePlan(model: LanguageModel, context: unknown): Promise<Plan> {
  const { output } = await generateText({
    model,
    system: PLAN_SYSTEM,
    prompt: dataBlock(context),
    output: Output.object({ schema: RawPlanSchema }),
    temperature: 0.2,
    maxRetries: 1,
  });
  return sanitizePlan(output);
}

/** Yields validated partial objects, then the final object. Throws if the final object is invalid. */
export async function* streamNextBestStep(
  model: LanguageModel,
  input: { prompt: string; context: unknown },
): AsyncGenerator<{ partial: Partial<NextBestStep> } | { final: NextBestStep }> {
  const result = streamText({
    model,
    system: NEXT_BEST_STEP_SYSTEM,
    prompt: `Rep request (untrusted text):\n${dataBlock({ request: input.prompt })}\n\nCRM context:\n${dataBlock(input.context)}`,
    output: Output.object({ schema: RawNextBestStepSchema }),
    temperature: 0.2,
    maxRetries: 1,
  });
  for await (const partial of result.partialOutputStream) {
    yield { partial: partial as Partial<NextBestStep> };
  }
  yield { final: sanitizeNextBestStep(await result.output) };
}
