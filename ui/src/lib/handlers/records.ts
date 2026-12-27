// POST /api/v1/salesforce/records: Quick Create (PRD 4.6, 8.1 step 5). Write #2; needs `confirmed: true`
// (the user's Create click) and an Idempotency-Key header (UUID).
import { jsonError, readJson, sameOrigin } from "../api";
import { fakeSfId } from "../create-record";
import { IDEMPOTENCY_KEY, RecordRequestSchema, validateRecordFields } from "../record-schemas";
import { createSalesforceRecord } from "../salesforce/create";
import { SfError } from "../salesforce/http";
import type { Deps } from "./deps";
import { withIdempotency } from "./idempotency";

export async function handleRecords(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  const key = req.headers.get("idempotency-key") ?? "";
  if (!IDEMPOTENCY_KEY.test(key)) return jsonError(400, "IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header (UUID).");
  const parsed = await readJson(req, RecordRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { object } = parsed.data;
  const check = validateRecordFields(object, parsed.data.fields);
  if (!check.ok) return jsonError(400, "INVALID_RECORD", check.error);

  if (deps.isDemo) return Response.json({ id: fakeSfId(object), object, demo: true }, { status: 201 });

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  return withIdempotency(deps.cache(), `records:${creds.userId ?? "u"}`, key, async () => {
    try {
      const { id } = await createSalesforceRecord(creds, { object, fields: check.fields, confirmed: true }, deps.fetchImpl);
      return { status: 201, body: { id, object }, cache: true };
    } catch (e) {
      if (e instanceof SfError && e.status === 401) return { status: 401, body: { error: { code: "SESSION_EXPIRED", message: "Salesforce session expired. Sign in again." } }, cache: false };
      // 400 = Salesforce rejected the data (required field, validation rule, picklist): show its reason.
      if (e instanceof SfError && e.status === 400) return { status: 422, body: { error: { code: e.code, message: e.message } }, cache: false };
      return { status: 502, body: { error: { code: "SALESFORCE_ERROR", message: "Salesforce could not create the record." } }, cache: false };
    }
  });
}
