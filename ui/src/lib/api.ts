// Shared route-handler helpers: JSON errors, bounded body parsing, same-origin check.
import type { z } from "zod";

export function jsonError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

/** Browsers always send Origin on cross-site POSTs; reject when it is present and foreign. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export async function readJson<S extends z.ZodType>(
  req: Request,
  schema: S,
  maxBytes = 64 * 1024,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: Response }> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
    return { ok: false, response: jsonError(415, "UNSUPPORTED_MEDIA_TYPE", "Send application/json.") };
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return { ok: false, response: jsonError(413, "TOO_LARGE", "Request body is too large.") };
  const raw = await req.text();
  if (raw.length > maxBytes) return { ok: false, response: jsonError(413, "TOO_LARGE", "Request body is too large.") };
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, response: jsonError(400, "BAD_JSON", "Body is not valid JSON.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: jsonError(400, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request.") };
  }
  return { ok: true, data: parsed.data };
}
