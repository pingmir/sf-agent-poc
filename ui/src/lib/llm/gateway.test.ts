import { describe, expect, it } from "vitest";
import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { DEFAULT_MODEL_ID, defaultModel, generatePlan, modelIdFrom } from "./gateway";

describe("model configuration", () => {
  it("defaults to the alias and honours GEMINI_MODEL", () => {
    expect(modelIdFrom({})).toBe(DEFAULT_MODEL_ID);
    expect(modelIdFrom({ GEMINI_MODEL: "  " })).toBe(DEFAULT_MODEL_ID);
    expect(modelIdFrom({ GEMINI_MODEL: "gemini-2.5-pro" })).toBe("gemini-2.5-pro");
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
});
