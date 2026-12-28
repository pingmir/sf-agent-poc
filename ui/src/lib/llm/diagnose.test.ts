import { describe, expect, it } from "vitest";
import { diagnoseLlmError } from "./diagnose";

describe("diagnoseLlmError", () => {
  it("maps provider statuses to hints", () => {
    expect(diagnoseLlmError({ name: "AI_APICallError", statusCode: 429 }).hint).toMatch(/quota/i);
    expect(diagnoseLlmError({ name: "AI_APICallError", statusCode: 403 }).hint).toMatch(/API key/);
    expect(diagnoseLlmError({ name: "AI_APICallError", statusCode: 404 }).hint).toMatch(/model/i);
    expect(diagnoseLlmError({ name: "AI_APICallError", statusCode: 503 }).hint).toMatch(/unavailable/i);
  });
  it("flags validation failures without echoing the message", () => {
    const r = diagnoseLlmError({ name: "AI_NoObjectGeneratedError", message: "secret CRM text" });
    expect(r.hint).toMatch(/validation/);
    expect(r.log).not.toContain("secret CRM text");
  });
  it("includes the provider message for API errors only, truncated", () => {
    const r = diagnoseLlmError({ name: "AI_APICallError", statusCode: 400, message: "x".repeat(500) });
    expect(r.log.length).toBeLessThan(260);
  });
  it("handles non-errors", () => {
    expect(diagnoseLlmError(undefined).hint).toBe("The AI call failed.");
  });
  it("unwraps AI_RetryError to the real cause", () => {
    const r = diagnoseLlmError({ name: "AI_RetryError", message: "Failed after 2 attempts", lastError: { name: "AI_APICallError", statusCode: 429, message: "quota" } });
    expect(r.hint).toMatch(/quota/i);
    expect(r.log).toContain("status=429");
    expect(r.log).toContain("after retries");
  });
  it("reports a timeout", () => {
    expect(diagnoseLlmError({ name: "TimeoutError" }).hint).toMatch(/too long/);
  });
});
