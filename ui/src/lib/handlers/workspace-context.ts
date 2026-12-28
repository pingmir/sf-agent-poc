// Salesforce read shared by /workspace/init (always fresh) and /workspace/plan (reuses init's read for 2 minutes,
// so the AI step does not cost a second Composite Batch).
import { pipelineScope } from "../env";
import { batchFailures, blockingFailures, compactInit, initRecords, playbooksFrom, type BatchFailure, type InitContext } from "../llm/context";
import { cached, type Cache } from "../redis";
import { createReadonlyClient, playbookRequest, workspaceInitRequests } from "../salesforce/client";
import type { SfCredentials } from "../salesforce/http";
import type { ContextRecord } from "../schemas";

export interface WorkspaceRead {
  ctx: InitContext;
  records: ContextRecord[];
  /** Failures that should stop the plan (optional objects such as Quote are already excluded). */
  failures: BatchFailure[];
}

const TTL_SECONDS = 120;
const cacheKey = (userId: string) => `ws:${userId}:${pipelineScope()}`;

async function readSalesforce(creds: SfCredentials & { userId: string }, cache: Cache, fetchImpl: typeof fetch): Promise<WorkspaceRead> {
  const sf = createReadonlyClient(creds, fetchImpl);
  const results = await sf.compositeBatch([...workspaceInitRequests(creds.userId, pipelineScope()), playbookRequest()]);
  const ctx = compactInit(results.slice(0, 5));
  const all = batchFailures(results, ["opportunities", "leads", "tasks", "quotes", "orders"]);
  for (const f of all) console.error(`[sf] ${f.label} query failed status=${f.status} errorCode=${f.errorCode}`);
  await cached(cache, "playbooks", 600, async () => playbooksFrom(results[5]));
  const read: WorkspaceRead = { ctx, records: initRecords(ctx), failures: blockingFailures(all) };
  await cache.set(cacheKey(creds.userId), read, TTL_SECONDS);
  return read;
}

export async function loadWorkspace(
  creds: SfCredentials & { userId: string },
  cache: Cache,
  fetchImpl: typeof fetch,
  opts: { fresh: boolean },
): Promise<WorkspaceRead> {
  if (!opts.fresh) {
    const hit = await cache.get<WorkspaceRead>(cacheKey(creds.userId));
    if (hit) return hit;
  }
  return readSalesforce(creds, cache, fetchImpl);
}

export const failureMessage = (failures: BatchFailure[]) =>
  `Salesforce rejected ${failures.length} query(ies): ${failures.map((f) => `${f.label} ${f.errorCode}`).join(", ")}.`;
