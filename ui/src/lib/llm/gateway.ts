// LLM gateway: Vercel AI SDK + Google Gemini. Structured output only, schema-validated.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText, type LanguageModel } from "ai";
import { z } from "zod";
import { NextBestStepSchema, PlanSchema, type NextBestStep, type Plan } from "../schemas";
import { NEXT_BEST_STEP_SYSTEM, PLAN_SYSTEM, dataBlock } from "./prompts";

export const MODEL_ID = "gemini-2.5-flash";

export function defaultModel(env: Record<string, string | undefined> = process.env): LanguageModel | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  return apiKey ? createGoogleGenerativeAI({ apiKey })(MODEL_ID) : null;
}

export async function generatePlan(model: LanguageModel, context: unknown): Promise<Plan> {
  const { output } = await generateText({
    model,
    system: PLAN_SYSTEM,
    prompt: dataBlock(context),
    output: Output.object({ schema: PlanSchema }),
    temperature: 0.2,
    maxRetries: 1,
  });
  return PlanSchema.parse(output);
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
    output: Output.object({ schema: NextBestStepSchema }),
    temperature: 0.2,
    maxRetries: 1,
  });
  for await (const partial of result.partialOutputStream) {
    yield { partial: partial as Partial<NextBestStep> };
  }
  const final = z.safeParse(NextBestStepSchema, await result.output);
  if (!final.success) throw new Error("Model output failed schema validation.");
  yield { final: final.data };
}
