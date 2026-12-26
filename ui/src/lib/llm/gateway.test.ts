import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_ID, defaultModel, modelIdFrom } from "./gateway";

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
