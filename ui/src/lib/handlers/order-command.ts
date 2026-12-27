// POST /api/v1/order/command: concurrency-safe order workflow step (PRD 8.2, 9, 14.5 Phase 3).
// Write #3; needs `confirmed: true` (the user's click) and an Idempotency-Key header (UUID).
// A 409 from Apex (stale SystemModstamp) is answered with the record's fresh state so the UI can refresh.
import { jsonError, readJson, sameOrigin } from "../api";
import { toContextRecord } from "../llm/context";
import { IDEMPOTENCY_KEY, OrderCommandRequestSchema } from "../record-schemas";
import { createReadonlyClient, snapshotRequest } from "../salesforce/client";
import { SfError, type SfCredentials } from "../salesforce/http";
import { callOrderCommand } from "../salesforce/order-command";
import type { ContextRecord } from "../schemas";
import type { Deps } from "./deps";
import { withIdempotency } from "./idempotency";

async function freshRecord(creds: SfCredentials, id: string, fetchImpl: typeof fetch): Promise<ContextRecord | null> {
  const snap = snapshotRequest(id);
  if (!snap) return null;
  try {
    const [res] = await createReadonlyClient(creds, fetchImpl).compositeBatch([snap.request]);
    const row = ((res?.result as { records?: Record<string, unknown>[] } | null)?.records ?? [])[0];
    if (res?.statusCode !== 200 || !row) return null;
    const rec = toContextRecord(snap.object, row);
    return typeof row.SystemModstamp === "string" ? { ...rec, modstamp: row.SystemModstamp } : rec;
  } catch {
    return null;
  }
}

export async function handleOrderCommand(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  const key = req.headers.get("idempotency-key") ?? "";
  if (!IDEMPOTENCY_KEY.test(key)) return jsonError(400, "IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header (UUID).");
  const parsed = await readJson(req, OrderCommandRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  if (deps.isDemo) return Response.json({ ok: true, demo: true, recordId: body.recordId, message: "Demo Mode: nothing was sent to Salesforce." });

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  return withIdempotency(deps.cache(), `order:${creds.userId ?? "u"}`, key, async () => {
    const err = (status: number, code: string, message: string, extra: object = {}) => ({
      status,
      body: { error: { code, message }, ...extra },
      cache: false,
    });
    try {
      const result = await callOrderCommand(creds, { ...body, idempotencyKey: key, confirmed: true }, deps.fetchImpl);
      return { status: 200, body: result, cache: true };
    } catch (e) {
      if (!(e instanceof SfError)) return err(502, "SALESFORCE_ERROR", "The order command failed.");
      if (e.status === 401) return err(401, "SESSION_EXPIRED", "Salesforce session expired. Sign in again.");
      if (e.status === 409) {
        const current = await freshRecord(creds, body.recordId, deps.fetchImpl);
        return err(409, "STALE_RECORD", "Someone changed this record. It was refreshed; review it and try again.", { current });
      }
      if (e.status === 422) return err(422, e.code, e.message); // gate failed in Apex
      if (e.status === 404) return err(503, "ORDER_SERVICE_MISSING", "The Sales Rocket Apex service is not deployed in this org.");
      return err(502, "SALESFORCE_ERROR", "The order command failed.");
    }
  });
}
