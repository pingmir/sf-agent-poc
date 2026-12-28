// Browser-side calls to the BFF routes. Same-origin, cookie-authenticated; no tokens here.
import type { InitResponse, NextBestStep, ReasonFrame, ReasonRequest, SearchResponseHit } from "./schemas";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    /** On 409: the record's fresh state from Salesforce. */
    public readonly current?: unknown,
  ) {
    super(message);
  }
}

async function fail(res: Response): Promise<never> {
  let code = "REQUEST_FAILED";
  let message = `Request failed (${res.status}).`;
  let current: unknown;
  try {
    const j = (await res.json()) as { error?: { code?: string; message?: string }; current?: unknown };
    current = j.current;
    code = j.error?.code ?? code;
    message = j.error?.message ?? message;
  } catch {
    /* non-JSON error body */
  }
  throw new ApiError(res.status, code, message, current);
}

export async function fetchInit(f: typeof fetch = fetch): Promise<InitResponse> {
  const res = await f("/api/v1/workspace/init", { cache: "no-store" });
  if (!res.ok) return fail(res);
  return (await res.json()) as InitResponse;
}

export async function fetchPlan(f: typeof fetch = fetch): Promise<{ plan: InitResponse["plan"]; planError?: string }> {
  const res = await f("/api/v1/workspace/plan", { cache: "no-store" });
  if (!res.ok) return fail(res);
  return (await res.json()) as { plan: InitResponse["plan"]; planError?: string };
}

export async function searchRecords(term: string, f: typeof fetch = fetch): Promise<SearchResponseHit[]> {
  const res = await f("/api/v1/salesforce/search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ term }),
  });
  if (!res.ok) return fail(res);
  return ((await res.json()) as { hits: SearchResponseHit[] }).hits;
}

/** `confirmed` is the user's explicit approval of the write; the server refuses without it. */
export async function uploadFile(
  input: { file: File; confirmed: true; linkedEntityId?: string },
  f: typeof fetch = fetch,
): Promise<{ contentVersionId: string; demo?: boolean }> {
  const fd = new FormData();
  fd.set("file", input.file);
  fd.set("confirmed", "true");
  if (input.linkedEntityId) fd.set("linkedEntityId", input.linkedEntityId);
  const res = await f("/api/v1/salesforce/files", { method: "POST", body: fd });
  if (!res.ok) return fail(res);
  return (await res.json()) as { contentVersionId: string; demo?: boolean };
}

/** `confirmed` is the user's Create click. The same `idempotencyKey` is reused when retrying one attempt. */
export async function postQuickCreate(
  input: { object: string; fields: Record<string, string>; idempotencyKey: string; confirmed: true },
  f: typeof fetch = fetch,
): Promise<{ id: string; object: string; demo?: boolean }> {
  const res = await f("/api/v1/salesforce/records", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": input.idempotencyKey },
    body: JSON.stringify({ object: input.object, fields: input.fields, confirmed: input.confirmed }),
  });
  if (!res.ok) return fail(res);
  return (await res.json()) as { id: string; object: string; demo?: boolean };
}

export async function runOrderCommand(
  input: { action: string; recordId: string; systemModstamp: string; idempotencyKey: string; confirmed: true },
  f: typeof fetch = fetch,
): Promise<{ ok: boolean; message?: string; orderId?: string; status?: string }> {
  const res = await f("/api/v1/order/command", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": input.idempotencyKey },
    body: JSON.stringify({ action: input.action, recordId: input.recordId, systemModstamp: input.systemModstamp, confirmed: input.confirmed }),
  });
  if (!res.ok) return fail(res);
  return (await res.json()) as { ok: boolean; message?: string; orderId?: string; status?: string };
}

const STRING_KEYS = [
  "nbsHeadline",
  "nbsRationale",
  "emailDesc",
  "callDesc",
  "taskDesc",
  "confidence",
  "impact",
  "priority",
  "omSummary",
] as const;

/** Copy only known string fields; the server validated the object, this keeps the client defensive. */
export function sanitizeNbs(o: unknown): Partial<NextBestStep> {
  const out: Record<string, string> = {};
  if (o && typeof o === "object") {
    for (const k of STRING_KEYS) {
      const v = (o as Record<string, unknown>)[k];
      if (typeof v === "string") out[k] = v;
    }
  }
  return out as Partial<NextBestStep>;
}

export function parseFrame(line: string): ReasonFrame | null {
  let j: unknown;
  try {
    j = JSON.parse(line);
  } catch {
    return null;
  }
  if (!j || typeof j !== "object") return null;
  const f = j as Record<string, unknown>;
  switch (f.type) {
    case "context":
      return { type: "context", records: Array.isArray(f.records) ? (f.records as never) : [] };
    case "partial":
      return { type: "partial", object: sanitizeNbs(f.object) };
    case "done":
      return { type: "done", object: sanitizeNbs(f.object) as NextBestStep };
    case "error":
      return { type: "error", code: String(f.code ?? "ERROR"), message: String(f.message ?? "The AI response failed.") };
    default:
      return null;
  }
}

/** Reads the NDJSON stream, handing each frame to onFrame. Handles lines split across chunks. */
export async function streamReason(
  body: Partial<ReasonRequest> & { prompt: string },
  onFrame: (f: ReasonFrame) => void,
  f: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<void> {
  const res = await f("/api/v1/agent/reason", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) return fail(res);
  if (!res.body) throw new ApiError(502, "NO_STREAM", "The server sent no stream.");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: !done });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const frame = parseFrame(buf.slice(0, nl).trim());
      buf = buf.slice(nl + 1);
      if (frame) onFrame(frame);
    }
    if (done) break;
  }
  const tail = parseFrame(buf.trim());
  if (tail) onFrame(tail);
}
