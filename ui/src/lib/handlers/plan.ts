// GET /api/v1/workspace/plan: the AI Plan Your Day, generated after init has returned the counts.
// Always 200 with { plan } or { planError }, so a slow or failing model only affects this section.
import { jsonError, sameOrigin } from "../api";
import { diagnoseLlmError } from "../llm/diagnose";
import { groundPlanIds } from "../llm/context";
import { generatePlan } from "../llm/gateway";
import type { Plan } from "../schemas";
import { DEMO_PLAN } from "./init";
import type { Deps } from "./deps";
import { failureMessage, loadWorkspace } from "./workspace-context";

export interface PlanResponse {
  plan: Plan | null;
  planError?: string;
}

export async function handlePlan(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  if (deps.isDemo) return Response.json({ plan: DEMO_PLAN } satisfies PlanResponse);

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  if (!creds.userId) return jsonError(409, "NO_USER_ID", "Salesforce user Id missing from the session. Sign in again.");
  const model = deps.model();
  if (!model) return Response.json({ plan: null, planError: "AI is not configured (GOOGLE_GENERATIVE_AI_API_KEY)." } satisfies PlanResponse);

  try {
    const { ctx, records, failures } = await loadWorkspace({ ...creds, userId: creds.userId }, deps.cache(), deps.fetchImpl, { fresh: false });
    if (failures.length > 0) return Response.json({ plan: null, planError: failureMessage(failures) } satisfies PlanResponse);
    try {
      const plan = groundPlanIds(await generatePlan(model, ctx, undefined, deps.fallbackModel?.() ?? null), records);
      return Response.json({ plan } satisfies PlanResponse);
    } catch (e) {
      const d = diagnoseLlmError(e);
      console.error(d.log);
      return Response.json({ plan: null, planError: `Plan Your Day could not be generated. ${d.hint}` } satisfies PlanResponse);
    }
  } catch {
    return jsonError(502, "SALESFORCE_ERROR", "Salesforce request failed.");
  }
}
