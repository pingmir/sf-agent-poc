// GET /api/v1/workspace/init: one user-scoped Composite Batch, then Plan Your Day synthesis.
import { CURRENT_USER, PLAN_FOCUS, PLAN_PRIORITIES, PLAN_TASKS, PLAN_WATCHLIST } from "../mock-data";
import { jsonError } from "../api";
import { pipelineScope } from "../env";
import { diagnoseLlmError } from "../llm/diagnose";
import { batchFailures, blockingFailures, compactInit, groundPlanIds, initRecords, playbooksFrom } from "../llm/context";
import { generatePlan } from "../llm/gateway";
import { cached } from "../redis";
import { createReadonlyClient, playbookRequest, workspaceInitRequests } from "../salesforce/client";
import { isSalesforceInstanceUrl } from "../salesforce/guards";
import { SfError } from "../salesforce/http";
import type { InitResponse, Plan } from "../schemas";
import type { Deps } from "./deps";

export const DEMO_PLAN: Plan = {
  focus: PLAN_FOCUS,
  priorities: PLAN_PRIORITIES.map((p) => ({ title: p.title, detail: p.detail })),
  tasks: PLAN_TASKS,
  watchlist: PLAN_WATCHLIST.map((w) => ({ label: w.label, note: w.note })),
};

export async function handleInit(req: Request, deps: Deps): Promise<Response> {
  if (deps.isDemo) {
    const body: InitResponse = {
      demo: true,
      user: { name: CURRENT_USER },
      plan: DEMO_PLAN,
      counts: { opportunities: 5, leads: 4, tasks: 4, quotes: 2, orders: 1 },
      atStake: 222000,
      records: [],
    };
    return Response.json(body);
  }

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  if (!creds.userId) return jsonError(409, "NO_USER_ID", "Salesforce user Id missing from the session. Sign in again.");

  try {
    const sf = createReadonlyClient(creds, deps.fetchImpl);
    // 5 user-scoped reads + the optional playbook definitions (cached for 10 minutes).
    const results = await sf.compositeBatch([...workspaceInitRequests(creds.userId, pipelineScope()), playbookRequest()]);
    const ctx = compactInit(results.slice(0, 5));
    const all = batchFailures(results, ["opportunities", "leads", "tasks", "quotes", "orders"]);
    const failures = blockingFailures(all);
    for (const f of all) console.error(`[sf] ${f.label} query failed status=${f.status} errorCode=${f.errorCode}`);
    await cached(deps.cache(), "playbooks", 600, async () => playbooksFrom(results[5]));

    const counts = {
      opportunities: ctx.opportunities.length,
      leads: ctx.leads.length,
      tasks: ctx.tasks.length,
      quotes: ctx.quotes.length,
      orders: ctx.orders.length,
    };
    const records = initRecords(ctx);
    const model = deps.model();
    let plan: Plan | null = null;
    let planError: string | undefined;
    if (failures.length > 0) {
      planError = `Salesforce rejected ${failures.length} query(ies): ${failures.map((f) => `${f.label} ${f.errorCode}`).join(", ")}.`;
    } else if (!model) {
      planError = "AI is not configured (GOOGLE_GENERATIVE_AI_API_KEY).";
    } else {
      try {
        plan = groundPlanIds(await generatePlan(model, ctx), records);
      } catch (e) {
        const d = diagnoseLlmError(e);
        console.error(d.log);
        planError = `Plan Your Day could not be generated. ${d.hint} Showing live CRM counts only.`;
      }
    }
    const atStake = ctx.opportunities.reduce((sum, o) => sum + (typeof o.Amount === "number" ? o.Amount : 0), 0);
    const body: InitResponse = { demo: false, user: { name: creds.name ?? "Salesforce user" }, plan, planError, counts, atStake, records, instanceUrl: isSalesforceInstanceUrl(creds.instanceUrl) ? new URL(creds.instanceUrl).origin : undefined };
    return Response.json(body);
  } catch (e) {
    if (e instanceof SfError && e.status === 401) return jsonError(401, "SESSION_EXPIRED", "Salesforce session expired. Sign in again.");
    return jsonError(502, "SALESFORCE_ERROR", "Salesforce request failed.");
  }
}
