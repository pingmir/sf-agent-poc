// POST /api/v1/agent/reason: NDJSON stream of context, partial and final Next Best Step objects.
import { PLAYBOOKS } from "../mock-data";
import { jsonError, readJson, sameOrigin } from "../api";
import { toContextRecord } from "../llm/context";
import { diagnoseLlmError } from "../llm/diagnose";
import { streamNextBestStep } from "../llm/gateway";
import { createReadonlyClient, pinnedRecordRequests } from "../salesforce/client";
import { ReasonRequestSchema, type ContextRecord, type NextBestStep, type ReasonFrame } from "../schemas";
import type { Deps } from "./deps";

const line = (f: ReasonFrame) => `${JSON.stringify(f)}\n`;

function ndjson(frames: AsyncIterable<ReasonFrame>): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const f of frames) controller.enqueue(enc.encode(line(f)));
      } catch (e) {
        const d = diagnoseLlmError(e);
        console.error(d.log);
        controller.enqueue(enc.encode(line({ type: "error", code: "STREAM_FAILED", message: `The AI response failed. ${d.hint}` })));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}

export async function handleReason(req: Request, deps: Deps): Promise<Response> {
  if (!sameOrigin(req)) return jsonError(403, "BAD_ORIGIN", "Cross-origin request refused.");
  const parsed = await readJson(req, ReasonRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  if (deps.isDemo) {
    const pb = PLAYBOOKS.find((p) => p.id === body.activePlaybookId) ?? PLAYBOOKS[0];
    const r = pb.reasoned;
    const final: NextBestStep = {
      nbsHeadline: r.nbsHeadline,
      nbsRationale: r.nbsRationale,
      emailDesc: r.emailDesc,
      callDesc: r.callDesc,
      taskDesc: r.taskDesc,
      confidence: r.confidence,
      impact: r.impact,
      priority: (["High", "Medium", "Normal", "Low"].includes(r.priority) ? r.priority : "Normal") as NextBestStep["priority"],
      omSummary: r.omSummary,
    };
    return ndjson(
      (async function* () {
        yield { type: "context", records: [] } as ReasonFrame;
        yield { type: "done", object: final } as ReasonFrame;
      })(),
    );
  }

  const creds = await deps.getCreds(req);
  if (!creds) return jsonError(401, "UNAUTHENTICATED", "Sign in with Salesforce.");
  const model = deps.model();
  if (!model) return jsonError(503, "LLM_UNAVAILABLE", "AI is not configured.");

  // Grounding read (read-only): pinned records only when the rep left "Include Salesforce data" on.
  const records: ContextRecord[] = [];
  if (body.includeSalesforceData && body.attachedRecordIds.length > 0) {
    const reqs = pinnedRecordRequests(body.attachedRecordIds);
    if (reqs.length > 0) {
      try {
        const results = await createReadonlyClient(creds, deps.fetchImpl).compositeBatch(reqs.map((r) => r.request));
        results.forEach((res, i) => {
          const row = ((res.result as { records?: Record<string, unknown>[] } | null)?.records ?? [])[0];
          if (res.statusCode === 200 && row) records.push(toContextRecord(reqs[i].object, row));
        });
      } catch {
        return jsonError(502, "SALESFORCE_ERROR", "Salesforce request failed.");
      }
    }
  }

  return ndjson(
    (async function* () {
      yield { type: "context", records } as ReasonFrame;
      for await (const item of streamNextBestStep(model, { prompt: body.prompt, context: { records } }, deps.fallbackModel?.() ?? null)) {
        if ("partial" in item) yield { type: "partial", object: item.partial } as ReasonFrame;
        else yield { type: "done", object: item.final } as ReasonFrame;
      }
    })(),
  );
}
