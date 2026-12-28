// Safe LLM failure diagnostics: log the error class and provider status (never the key, prompt or CRM data),
// and return a short user-facing hint.
export interface LlmFailure {
  hint: string;
  log: string;
}

export function diagnoseLlmError(e: unknown): LlmFailure {
  // AI_RetryError wraps the last attempt's error; diagnose that one.
  const outer = (e ?? {}) as { name?: string; lastError?: unknown };
  if (outer.name === "AI_RetryError" && outer.lastError) {
    const inner = diagnoseLlmError(outer.lastError);
    return { hint: inner.hint, log: `${inner.log} (after retries)` };
  }
  const err = (e ?? {}) as { name?: string; statusCode?: number; message?: string };
  const name = err.name ?? "Error";
  const status = typeof err.statusCode === "number" ? err.statusCode : undefined;
  // Provider API errors carry the provider's own message; other errors may echo model output, so omit them.
  const detail = name.includes("APICall") && err.message ? ` ${err.message.slice(0, 200)}` : "";
  const log = `[llm] ${name}${status ? ` status=${status}` : ""}${detail}`;

  let hint = "The AI call failed.";
  if (name === "TimeoutError" || name === "AbortError") return { hint: "Gemini took too long to answer. Try again shortly.", log };
  if (status === 400 && /api key/i.test(err.message ?? "")) hint = "Gemini rejected the API key.";
  else if (status === 401 || status === 403) hint = "Gemini rejected the API key or the model is not allowed for it.";
  else if (status === 404) hint = "The Gemini model was not found for this key.";
  else if (status === 429) hint = "Gemini quota or rate limit reached. Try again shortly.";
  else if (status && status >= 500) hint = "Gemini is unavailable. Try again shortly.";
  else if (status === 400) hint = "Gemini rejected the request (schema or input).";
  else if (/NoObjectGenerated|NoOutputGenerated|TypeValidation|ZodError|JSONParse/.test(name)) hint = "The model output failed validation.";
  return { hint, log };
}
