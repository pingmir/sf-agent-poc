import { describe, expect, it } from "vitest";
import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { DEFAULT_MODEL_ID, defaultModel, fallbackModel, generatePlan, llmTimeoutMs, modelIdFrom, streamNextBestStep } from "./gateway";

describe("model configuration", () => {
  it("defaults to the alias and honours GEMINI_MODEL", () => {
    expect(modelIdFrom({})).toBe(DEFAULT_MODEL_ID);
    expect(modelIdFrom({ GEMINI_MODEL: "  " })).toBe(DEFAULT_MODEL_ID);
    expect(modelIdFrom({ GEMINI_MODEL: "gemini-2.5-pro" })).toBe("gemini-2.5-pro");
    expect(DEFAULT_MODEL_ID).toBe("gemini-3.1-flash-lite");
  });
  it("reads the timeout and the fallback from config", () => {
    expect(llmTimeoutMs({})).toBe(20_000);
    expect(llmTimeoutMs({ LLM_TIMEOUT_MS: "5000" })).toBe(5000);
    expect(llmTimeoutMs({ LLM_TIMEOUT_MS: "999999" })).toBe(55_000);
    expect(llmTimeoutMs({ LLM_TIMEOUT_MS: "abc" })).toBe(20_000);
    expect(fallbackModel({ GOOGLE_GENERATIVE_AI_API_KEY: "k" })).toBeNull();
    expect(fallbackModel({ GOOGLE_GENERATIVE_AI_API_KEY: "k", GEMINI_FALLBACK_MODEL: DEFAULT_MODEL_ID })).toBeNull();
    expect(fallbackModel({ GOOGLE_GENERATIVE_AI_API_KEY: "k", GEMINI_FALLBACK_MODEL: "gemini-3-flash-preview" })).not.toBeNull();
  });
  it("returns null without an API key", () => {
    expect(defaultModel({})).toBeNull();
  });
});

describe("generatePlan failures", () => {
  const apiError = (statusCode: number) => new APICallError({ message: "x", url: "u", requestBodyValues: {}, statusCode });
  const modelThatThrows = (errors: unknown[], ok: unknown) => {
    let i = 0;
    return new MockLanguageModelV4({
      doGenerate: async () => {
        const e = errors[i++];
        if (e) throw e;
        return {
          content: [{ type: "text", text: JSON.stringify(ok) }],
          finishReason: { unified: "stop" as const, raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
            outputTokens: { total: 1, text: 1, reasoning: undefined },
          },
          warnings: [],
        };
      },
    });
  };
  const plan = { focus: "f", priorities: [], tasks: [], watchlist: [] };

  it("surfaces a 429 immediately with its status (no hidden backoff)", async () => {
    const m = modelThatThrows([apiError(429), apiError(429)], plan);
    await expect(generatePlan(m, {})).rejects.toMatchObject({ statusCode: 429 });
    expect(m.doGenerateCalls).toHaveLength(1);
  });
  it("retries once on a transient 5xx", async () => {
    const m = modelThatThrows([apiError(503)], plan);
    await expect(generatePlan(m, {})).resolves.toMatchObject({ focus: "f" });
    expect(m.doGenerateCalls).toHaveLength(2);
  });
  it("switches to the fallback model on 503 or 429", async () => {
    const primary = modelThatThrows([apiError(503)], plan);
    const fb = modelThatThrows([], { ...plan, focus: "from fallback" });
    await expect(generatePlan(primary, {}, 5000, fb)).resolves.toMatchObject({ focus: "from fallback" });
    expect(primary.doGenerateCalls).toHaveLength(1);
    expect(fb.doGenerateCalls).toHaveLength(1);
  });
  it("does not fall back on a non-overload error", async () => {
    const primary = modelThatThrows([apiError(400)], plan);
    const fb = modelThatThrows([], plan);
    await expect(generatePlan(primary, {}, 5000, fb)).rejects.toMatchObject({ statusCode: 400 });
    expect(fb.doGenerateCalls).toHaveLength(0);
  });
  it("streams from the fallback when the main model is overloaded before any output", async () => {
    const primary = new MockLanguageModelV4({ doStream: async () => { throw apiError(503); } });
    const fb = new MockLanguageModelV4({ doStream: async () => { throw apiError(400); } });
    const run = async () => { for await (const item of streamNextBestStep(primary, { prompt: "p", context: {} }, fb)) void item; };
    await expect(run()).rejects.toThrow(); // the fallback itself fails here, which proves it was reached
    expect(primary.doStreamCalls.length).toBeGreaterThan(0);
    expect(fb.doStreamCalls).toHaveLength(1);
  });
});
