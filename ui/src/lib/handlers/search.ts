// POST /api/v1/salesforce/search: cross-object lookup for + Attach Object.
import { CRM_LOOKUP_DATA } from "../mock-data";
import { jsonError, readJson, sameOrigin } from "../api";
import { createReadonlyClient } from "../salesforce/client";
import { SfError } from "../salesforce/http";
import { SearchRequestSchema, type SearchResponseHit } from "../schemas";
import type { Deps } from "./deps";

export async function handleSearch(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  const parsed = await readJson(req, SearchRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { term, objects } = parsed.data;

  if (deps.isDemo) {
    const q = term.toLowerCase();
    const hits: SearchResponseHit[] = CRM_LOOKUP_DATA.filter(
      (i) => i.label.toLowerCase().includes(q) && (!objects || objects.includes(i.category)),
    ).map((i) => ({ id: i.chip, type: i.category, name: i.label }));
    return Response.json({ hits });
  }

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  try {
    const hits = await createReadonlyClient(creds, deps.fetchImpl).search(term, objects);
    return Response.json({ hits });
  } catch (e) {
    if (e instanceof SfError && e.status === 401) return jsonError(401, "SESSION_EXPIRED", "Salesforce session expired. Sign in again.");
    if (e instanceof SfError) return jsonError(502, "SALESFORCE_ERROR", "Salesforce search failed.");
    return jsonError(400, "INVALID_REQUEST", "Search term is not usable.");
  }
}
