import { describe, expect, it, vi } from "vitest";
import { handleOrderCommand } from "./order-command";
import { handleRecords } from "./records";
import { makeDeps, post } from "./helpers";

const KEY = "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f";
const sfJson = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const account = { object: "Account", fields: { Name: "Acme" }, confirmed: true };
const cmd = { action: "checkClearance", recordId: "0Q0gK00001QUOTE1AA", systemModstamp: "2026-12-01T10:00:00.000+0000", confirmed: true };

describe("records (Quick Create)", () => {
  it("refuses without an Idempotency-Key, without confirmation, and on bad fields", async () => {
    const deps = makeDeps();
    expect((await handleRecords(post("/api/v1/salesforce/records", account), deps)).status).toBe(400);
    expect((await handleRecords(post("/x", { ...account, confirmed: false }, { "idempotency-key": KEY }), deps)).status).toBe(400);
    expect((await handleRecords(post("/x", { ...account, fields: { Name: "" } }, { "idempotency-key": KEY }), deps)).status).toBe(400);
  });
  it("creates once: a replay with the same key returns the first response and does not call Salesforce again", async () => {
    const fetchImpl = vi.fn(async () => sfJson({ id: "001gK00001NEWACCAA", success: true }, 201));
    const deps = makeDeps({ fetchImpl: fetchImpl as never });
    const a = await handleRecords(post("/x", account, { "idempotency-key": KEY }), deps);
    const b = await handleRecords(post("/x", account, { "idempotency-key": KEY }), deps);
    expect(a.status).toBe(201);
    expect(await a.json()).toEqual({ id: "001gK00001NEWACCAA", object: "Account" });
    expect(b.headers.get("Idempotent-Replay")).toBe("true");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/sobjects/Account");
    expect(JSON.parse(init.body as string)).toEqual({ Name: "Acme" });
  });
  it("does not cache failures, so the same key can be retried", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(sfJson([{ errorCode: "REQUIRED_FIELD_MISSING", message: "Required fields are missing" }], 400))
      .mockResolvedValueOnce(sfJson({ id: "001gK00001NEWACCAA" }, 201));
    const deps = makeDeps({ fetchImpl: fetchImpl as never });
    const a = await handleRecords(post("/x", account, { "idempotency-key": KEY }), deps);
    expect(a.status).toBe(422);
    expect((await a.json()).error.code).toBe("REQUIRED_FIELD_MISSING");
    expect((await handleRecords(post("/x", account, { "idempotency-key": KEY }), deps)).status).toBe(201);
  });
  it("makes no Salesforce call in Demo Mode", async () => {
    const getCreds = vi.fn();
    const res = await handleRecords(post("/x", account, { "idempotency-key": KEY }), makeDeps({ isDemo: true, getCreds }));
    expect(res.status).toBe(201);
    expect(getCreds).not.toHaveBeenCalled();
  });
});

describe("order command", () => {
  it("requires the key and the confirmation", async () => {
    expect((await handleOrderCommand(post("/x", cmd), makeDeps())).status).toBe(400);
    expect((await handleOrderCommand(post("/x", { ...cmd, confirmed: false }, { "idempotency-key": KEY }), makeDeps())).status).toBe(400);
  });
  it("sends the Idempotency-Key and SystemModstamp to the Apex REST service", async () => {
    const fetchImpl = vi.fn(async () => sfJson({ ok: true, status: "Cleared", systemModstamp: "2026-12-01T10:05:00.000+0000" }));
    const res = await handleOrderCommand(post("/x", cmd, { "idempotency-key": KEY }), makeDeps({ fetchImpl: fetchImpl as never }));
    expect(res.status).toBe(200);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://acme.my.salesforce.com/services/apexrest/salesrocket/v1/order-command");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(KEY);
    expect(JSON.parse(init.body as string)).toMatchObject({ action: "checkClearance", systemModstamp: cmd.systemModstamp, idempotencyKey: KEY });
  });
  it("answers a stale record (409) with its fresh state", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(sfJson({ errorCode: "STALE_RECORD", message: "changed" }, 409))
      .mockResolvedValueOnce(
        sfJson({ results: [{ statusCode: 200, result: { records: [{ Id: cmd.recordId, Name: "Q-1", Status: "Approved", SystemModstamp: "2026-12-01T10:02:00.000+0000" }] } }] }),
      );
    const res = await handleOrderCommand(post("/x", cmd, { "idempotency-key": KEY }), makeDeps({ fetchImpl: fetchImpl as never }));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error.code).toBe("STALE_RECORD");
    expect(body.current).toMatchObject({ id: cmd.recordId, modstamp: "2026-12-01T10:02:00.000+0000" });
  });
  it("passes a failed gate through and reports a missing Apex service", async () => {
    const gate = vi.fn(async () => sfJson({ errorCode: "GATE_FAILED", message: "PO missing" }, 422));
    const a = await handleOrderCommand(post("/x", cmd, { "idempotency-key": KEY }), makeDeps({ fetchImpl: gate as never }));
    expect(a.status).toBe(422);
    expect((await a.json()).error.message).toBe("PO missing");
    const gone = vi.fn(async () => sfJson([{ errorCode: "NOT_FOUND", message: "x" }], 404));
    const b = await handleOrderCommand(post("/x", cmd, { "idempotency-key": "4f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f" }), makeDeps({ fetchImpl: gone as never }));
    expect((await b.json()).error.code).toBe("ORDER_SERVICE_MISSING");
  });
});
