import { describe, expect, it, vi } from "vitest";
import { debugDump, debugEnabled, traceLine } from "./trace";

describe("trace", () => {
  it("formats a metadata-only line", () => {
    expect(traceLine({ kind: "plan", model: "m", ms: 812.4, outcome: "ok", inputTokens: 900, outputTokens: 120, finishReason: "stop" })).toBe(
      "[llm] ok kind=plan model=m ms=812 in=900 out=120 finish=stop",
    );
  });
  it("debug is on only for LLM_DEBUG=true outside production and Vercel", () => {
    expect(debugEnabled({ LLM_DEBUG: "true" })).toBe(true);
    expect(debugEnabled({})).toBe(false);
    expect(debugEnabled({ LLM_DEBUG: "true", NODE_ENV: "production" })).toBe(false);
    expect(debugEnabled({ LLM_DEBUG: "true", VERCEL: "1" })).toBe(false);
  });
  it("dumps only when enabled", () => {
    const out = vi.fn();
    debugDump("prompt", "secret", {}, out);
    expect(out).not.toHaveBeenCalled();
    debugDump("prompt", { a: 1 }, { LLM_DEBUG: "true" }, out);
    expect(out).toHaveBeenCalledOnce();
  });
});
