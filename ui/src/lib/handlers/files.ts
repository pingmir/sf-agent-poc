// POST /api/v1/salesforce/files: the single write path (ContentVersion create).
// Multipart: `file` and `confirmed=true` (set by the user's confirm click). Anything else is refused.
import { MAX_FILE_BYTES } from "../file-validator";
import { jsonError, sameOrigin } from "../api";
import { fakeSfId } from "../create-record";
import { isSfId } from "../salesforce/guards";
import { SfError } from "../salesforce/http";
import { uploadContentVersion, validateUploadBytes } from "../salesforce/upload";
import type { Deps } from "./deps";

const BODY_LIMIT = MAX_FILE_BYTES + 1024 * 1024; // file + multipart overhead

export async function handleFiles(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  if (!(req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    return jsonError(415, "UNSUPPORTED_MEDIA_TYPE", "Send multipart/form-data.");
  }
  if (Number(req.headers.get("content-length") ?? 0) > BODY_LIMIT) {
    return jsonError(413, "TOO_LARGE", "File is larger than 10 MB.");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError(400, "BAD_FORM", "Could not read the upload.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "NO_FILE", "Attach a file.");
  if (form.get("confirmed") !== "true") {
    return jsonError(400, "NOT_CONFIRMED", "Upload needs the user's explicit confirmation.");
  }
  const linked = form.get("linkedEntityId");
  if (typeof linked === "string" && linked !== "" && !isSfId(linked)) {
    return jsonError(400, "INVALID_REQUEST", "Invalid linked record Id.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const meta = { name: file.name, size: bytes.byteLength, type: file.type };
  const check = validateUploadBytes(meta, bytes);
  if (!check.ok) return jsonError(400, "INVALID_FILE", check.error);

  if (deps.isDemo) {
    return Response.json({ contentVersionId: fakeSfId("OrderItem"), demo: true });
  }
  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  try {
    const out = await uploadContentVersion(
      creds,
      { file: meta, bytes, confirmed: true, linkedEntityId: typeof linked === "string" && linked ? linked : undefined },
      deps.fetchImpl,
    );
    return Response.json(out);
  } catch (e) {
    if (e instanceof SfError && e.status === 401) return jsonError(401, "SESSION_EXPIRED", "Salesforce session expired. Sign in again.");
    return jsonError(502, "SALESFORCE_ERROR", "Salesforce upload failed.");
  }
}
