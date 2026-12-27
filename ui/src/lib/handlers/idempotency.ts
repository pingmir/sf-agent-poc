// Idempotency-Key handling (PRD 9.1). A repeat of a succeeded request within 24 h returns the first response.
// Only successes are stored, so a failed attempt can be retried with the same key.
import { jsonError } from "../api";
import type { Cache } from "../redis";

export const IDEMPOTENCY_TTL_SECONDS = 86_400;
const LOCK_TTL_SECONDS = 60;

export interface Outcome {
  status: number;
  body: unknown;
  /** Store this outcome for replays. */
  cache: boolean;
}

export async function withIdempotency(cache: Cache, scope: string, key: string, run: () => Promise<Outcome>): Promise<Response> {
  const resultKey = `idem:${scope}:${key}`;
  const hit = await cache.get<{ status: number; body: unknown }>(resultKey);
  if (hit) return Response.json(hit.body, { status: hit.status, headers: { "Idempotent-Replay": "true" } });
  if (!(await cache.setIfAbsent(`${resultKey}:lock`, "1", LOCK_TTL_SECONDS))) {
    return jsonError(409, "IN_PROGRESS", "The same request is already running.");
  }
  try {
    const out = await run();
    if (out.cache) await cache.set(resultKey, { status: out.status, body: out.body }, IDEMPOTENCY_TTL_SECONDS);
    return Response.json(out.body, { status: out.status });
  } finally {
    await cache.del(`${resultKey}:lock`);
  }
}
