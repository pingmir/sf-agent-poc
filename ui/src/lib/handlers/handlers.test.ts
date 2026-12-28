import { describe, expect, it, vi } from "vitest";
import { handleFiles } from "./files";
import { handleInit } from "./init";
import { handlePlan } from "./plan";
import { handleReason } from "./reason";
import { handleSearch } from "./search";
import { CREDS, NBS, PLAN, jsonModel, makeDeps, ndjson, post } from "./helpers";

const pdf = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x0a]);
const upload = (fields: Record<string, string>, file: File | null = new File([pdf], "a.pdf", { type: "application/pdf" })) => {
  const fd = new FormData();
  if (file) fd.set("file", file);
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return new Request("http://localhost:3000/api/v1/salesforce/files", { method: "POST", body: fd });
};
const sfJson = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("init", () => {
  it("serves fixtures in Demo Mode without touching Salesforce", async () => {
    const getCreds = vi.fn();
    const res = await handleInit(new Request("http://localhost/api/v1/workspace/init"), makeDeps({ isDemo: true, getCreds }));
    const body = await res.json();
    expect(body.demo).toBe(true);
    expect(body.plan.tasks.length).toBeGreaterThan(0);
    expect(getCreds).not.toHaveBeenCalled();
  });
  it("401s when not signed in", async () => {
    const res = await handleInit(new Request("http://localhost/x"), makeDeps({ getCreds: async () => null }));
    expect(res.status).toBe(401);
  });
  it("runs one Composite Batch, returns counts and records, and defers the AI plan", async () => {
    const fetchImpl = vi.fn(async () =>
      sfJson({
        results: [
          { statusCode: 200, result: { records: [{ Id: "006gK00001ACME01AA", Name: "Acme", Amount: 75000, StageName: "Closed Won", Secret: "x" }] } },
          { statusCode: 200, result: { records: [] } },
          { statusCode: 200, result: { records: [] } },
          { statusCode: 200, result: { records: [] } },
          { statusCode: 200, result: { records: [] } },
          { statusCode: 400, result: [{ errorCode: "INVALID_TYPE" }] },
        ],
      }),
    );
    const model = vi.fn(() => jsonModel(PLAN));
    const res = await handleInit(new Request("http://localhost/x"), makeDeps({ fetchImpl: fetchImpl as never, model }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.counts.opportunities).toBe(1);
    expect(body.atStake).toBe(75000);
    expect(body.instanceUrl).toBe("https://acme.my.salesforce.com");
    expect(body.records).toEqual([{ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "75000 • Closed Won", status: "Closed Won" }]);
    expect(body.plan).toBeNull();
    expect(body.planPending).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.parse(((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).batchRequests).toHaveLength(6);
  });
  it("names failed Salesforce queries instead of showing silent zeros", async () => {
    const bad = { statusCode: 400, result: [{ errorCode: "MALFORMED_QUERY", message: "x" }] };
    const ok = { statusCode: 200, result: { records: [] } };
    const fetchImpl = vi.fn(async () => sfJson({ results: [bad, ok, ok, ok, ok, ok] }));
    const res = await handleInit(new Request("http://localhost/x"), makeDeps({ fetchImpl: fetchImpl as never, model: () => jsonModel(PLAN) }));
    const body = await res.json();
    expect(body.plan).toBeNull();
    expect(body.planError).toContain("opportunities MALFORMED_QUERY");
  });
  it("treats Quote INVALID_TYPE as optional: no error, plan still pending", async () => {
    const ok = { statusCode: 200, result: { records: [] } };
    const noQuotes = { statusCode: 400, result: [{ errorCode: "INVALID_TYPE", message: "sObject type 'Quote' is not supported" }] };
    const fetchImpl = vi.fn(async () => sfJson({ results: [ok, ok, ok, noQuotes, ok, ok] }));
    const res = await handleInit(new Request("http://localhost/x"), makeDeps({ fetchImpl: fetchImpl as never, model: () => jsonModel(PLAN) }));
    const body = await res.json();
    expect(body.planError).toBeUndefined();
    expect(body.planPending).toBe(true);
    expect(body.counts.quotes).toBe(0);
  });
  it("maps an expired Salesforce session to 401", async () => {
    const fetchImpl = vi.fn(async () => sfJson([{ errorCode: "INVALID_SESSION_ID", message: "x" }], 401));
    const res = await handleInit(new Request("http://localhost/x"), makeDeps({ fetchImpl: fetchImpl as never }));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("SESSION_EXPIRED");
  });
});

describe("plan", () => {
  const ok = { statusCode: 200, result: { records: [] } };
  const batch = (first: unknown = ok) =>
    vi.fn(async () => sfJson({ results: [first, ok, ok, ok, ok, ok] }));
  const get = (deps: ReturnType<typeof makeDeps>) => handlePlan(new Request("http://localhost/api/v1/workspace/plan"), deps);

  it("serves the fixture plan in Demo Mode", async () => {
    const body = await (await get(makeDeps({ isDemo: true }))).json();
    expect(body.plan.focus).toBeTruthy();
  });
  it("generates the plan, grounds Ids, and reuses init's Salesforce read", async () => {
    const opp = { statusCode: 200, result: { records: [{ Id: "006gK00001ACME01AA", Name: "Acme", Amount: 75000, StageName: "Closed Won" }] } };
    const fetchImpl = batch(opp);
    const planWithIds = { ...PLAN, priorities: [{ title: "Acme quote", detail: "d", recordId: "006gK00001ACME01AA" }, { title: "Ghost", detail: "d", recordId: "006gK00001FAKE01AA" }] };
    const deps = makeDeps({ fetchImpl: fetchImpl as never, model: () => jsonModel(planWithIds) });
    await handleInit(new Request("http://localhost/x"), deps);
    const body = await (await get(deps)).json();
    expect(body.plan.focus).toBe(PLAN.focus);
    expect(body.plan.priorities.map((p: { recordId?: string }) => p.recordId)).toEqual(["006gK00001ACME01AA", undefined]);
    expect(fetchImpl).toHaveBeenCalledTimes(1); // init read once; the plan used the cached read
  });
  it("redacts clock times instead of discarding the plan", async () => {
    const deps = makeDeps({ fetchImpl: batch() as never, model: () => jsonModel({ ...PLAN, focus: "Call Acme at 3:30 pm" }) });
    const body = await (await get(deps)).json();
    expect(body.plan.focus).toBe("Call Acme at soon");
  });
  it("answers 200 with planError when the model output lacks required content", async () => {
    const deps = makeDeps({ fetchImpl: batch() as never, model: () => jsonModel({ ...PLAN, focus: "  " }) });
    const res = await get(deps);
    expect(res.status).toBe(200);
    expect((await res.json()).planError).toBeTruthy();
  });
  it("names failed Salesforce queries and skips the model", async () => {
    const model = vi.fn(() => jsonModel(PLAN));
    const bad = { statusCode: 400, result: [{ errorCode: "MALFORMED_QUERY" }] };
    const body = await (await get(makeDeps({ fetchImpl: batch(bad) as never, model }))).json();
    expect(body.planError).toContain("opportunities MALFORMED_QUERY");
  });
  it("needs a session and a configured model", async () => {
    expect((await get(makeDeps({ getCreds: async () => null }))).status).toBe(401);
    expect((await (await get(makeDeps())).json()).planError).toMatch(/not configured/);
  });
});

describe("reason", () => {
  const url = "/api/v1/agent/reason";
  it("validates the request and the origin", async () => {
    const d = makeDeps();
    expect((await handleReason(post(url, { prompt: "" }), d)).status).toBe(400);
    expect((await handleReason(post(url, { prompt: "x", attachedRecordIds: ["bad'id"] }), d)).status).toBe(400);
    expect((await handleReason(post(url, { prompt: "x" }, { origin: "https://evil.com" }), d)).status).toBe(403);
    const form = new Request(`http://localhost:3000${url}`, { method: "POST", body: "prompt=x", headers: { "content-type": "text/plain" } });
    expect((await handleReason(form, d)).status).toBe(415);
  });
  it("streams fixture frames in Demo Mode", async () => {
    const frames = await ndjson(await handleReason(post(url, { prompt: "hi", activePlaybookId: 1 }), makeDeps({ isDemo: true })));
    expect(frames.at(-1).type).toBe("done");
    expect(frames.at(-1).object.confidence).toBe("94%");
  });
  it("401 without a session, 503 without a model", async () => {
    expect((await handleReason(post(url, { prompt: "hi" }), makeDeps({ getCreds: async () => null, model: () => jsonModel(NBS) }))).status).toBe(401);
    expect((await handleReason(post(url, { prompt: "hi" }), makeDeps())).status).toBe(503);
  });
  it("grounds on pinned records and streams validated output", async () => {
    const fetchImpl = vi.fn(async () =>
      sfJson({ results: [{ statusCode: 200, result: { records: [{ Id: "006gK00001ACME01AA", Name: "Acme upgrade", Amount: 75000, StageName: "Closed Won" }] } }] }),
    );
    const res = await handleReason(
      post(url, { prompt: "next step?", attachedRecordIds: ["006gK00001ACME01AA", "xx"].slice(0, 1) }),
      makeDeps({ fetchImpl: fetchImpl as never, model: () => jsonModel(NBS) }),
    );
    const frames = await ndjson(res);
    expect(frames[0]).toMatchObject({ type: "context", records: [{ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme upgrade" }] });
    expect(frames.some((f) => f.type === "partial")).toBe(true);
    expect(frames.at(-1)).toMatchObject({ type: "done", object: { nbsHeadline: NBS.nbsHeadline } });
  });
  it("skips Salesforce when Include Salesforce data is off", async () => {
    const fetchImpl = vi.fn();
    await handleReason(
      post(url, { prompt: "x", attachedRecordIds: ["006gK00001ACME01AA"], includeSalesforceData: false }),
      makeDeps({ fetchImpl: fetchImpl as never, model: () => jsonModel(NBS) }),
    ).then(ndjson);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("turns schema-invalid model output into an error frame", async () => {
    const frames = await ndjson(
      await handleReason(post(url, { prompt: "x", includeSalesforceData: false }), makeDeps({ model: () => jsonModel({ ...NBS, confidence: "high" }) })),
    );
    expect(frames.at(-1).type).toBe("error");
  });
});

describe("search", () => {
  const url = "/api/v1/salesforce/search";
  it("validates input", async () => {
    expect((await handleSearch(post(url, { term: "a" }), makeDeps())).status).toBe(400);
  });
  it("filters fixtures in Demo Mode", async () => {
    const body = await (await handleSearch(post(url, { term: "vanguard" }), makeDeps({ isDemo: true }))).json();
    expect(body.hits.length).toBeGreaterThan(0);
  });
  it("sends an escaped SOSL term in live mode", async () => {
    const fetchImpl = vi.fn(async () => sfJson({ searchRecords: [{ Id: "001gK00001ACME0", Name: "Acme", attributes: { type: "Account" } }] }));
    const res = await handleSearch(post(url, { term: 'ac"me' }), makeDeps({ fetchImpl: fetchImpl as never }));
    expect((await res.json()).hits).toEqual([{ id: "001gK00001ACME0", type: "Account", name: "Acme" }]);
    expect(JSON.parse(((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).q).toBe('ac\\"me');
  });
});

describe("files (the only write)", () => {
  it("refuses without confirmation and never calls Salesforce", async () => {
    const fetchImpl = vi.fn();
    const res = await handleFiles(upload({}), makeDeps({ fetchImpl: fetchImpl as never }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("NOT_CONFIRMED");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("rejects bad magic bytes, bad Ids and cross-origin posts", async () => {
    const fetchImpl = vi.fn();
    const d = makeDeps({ fetchImpl: fetchImpl as never });
    const exe = new File([Uint8Array.from([0x4d, 0x5a, 0, 0])], "a.pdf", { type: "application/pdf" });
    expect((await handleFiles(upload({ confirmed: "true" }, exe), d)).status).toBe(400);
    expect((await handleFiles(upload({ confirmed: "true", linkedEntityId: "x'y" }), d)).status).toBe(400);
    const cross = upload({ confirmed: "true" });
    const evil = new Request(cross, { headers: { origin: "https://evil.com" } });
    expect((await handleFiles(evil, d)).status).toBe(403);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("uploads once when confirmed", async () => {
    const fetchImpl = vi.fn(async () => sfJson({ id: "068gK00001ABCDE", success: true }, 201));
    const res = await handleFiles(upload({ confirmed: "true", linkedEntityId: "006gK00001ACME01AA" }), makeDeps({ fetchImpl: fetchImpl as never }));
    expect(await res.json()).toEqual({ contentVersionId: "068gK00001ABCDE" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(CREDS.accessToken).toBe("tok-SECRET");
  });
  it("Demo Mode validates but never calls Salesforce", async () => {
    const fetchImpl = vi.fn();
    const res = await handleFiles(upload({ confirmed: "true" }), makeDeps({ isDemo: true, fetchImpl: fetchImpl as never }));
    expect((await res.json()).demo).toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
