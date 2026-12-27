import { describe, expect, it } from "vitest";
import { LIVE_SCHEMAS, OrderCommandRequestSchema, RECORD_OBJECTS, validateRecordFields } from "./record-schemas";

const ACC = "001gK00001ACME01AA";
const OPP = "006gK00001ACME01AA";

describe("validateRecordFields", () => {
  it("covers all 8 objects", () => {
    expect([...RECORD_OBJECTS].sort()).toEqual(["Account", "Contact", "Lead", "Opportunity", "Order", "OrderItem", "Quote", "Task"]);
    for (const o of RECORD_OBJECTS) expect(LIVE_SCHEMAS[o].some((f) => f.required)).toBe(true);
  });
  it("accepts a valid Contact and drops empty optionals", () => {
    const r = validateRecordFields("Contact", { FirstName: "Jo", LastName: "Pat", Email: "jo@x.com", AccountId: ACC });
    expect(r).toEqual({ ok: true, fields: { FirstName: "Jo", LastName: "Pat", Email: "jo@x.com", AccountId: ACC } });
  });
  it("names the missing mandatory field", () => {
    expect(validateRecordFields("Contact", { FirstName: "Jo", LastName: "", Email: "jo@x.com", AccountId: ACC })).toEqual({ ok: false, error: "Last Name is required." });
  });
  it("requires parent Ids with the right key prefix", () => {
    const base = { Name: "Q1", OpportunityId: ACC };
    expect(validateRecordFields("Quote", base).ok).toBe(false);
    expect(validateRecordFields("Quote", { ...base, OpportunityId: OPP }).ok).toBe(true);
    expect(validateRecordFields("Quote", { ...base, OpportunityId: "x' OR '1'='1" }).ok).toBe(false);
  });
  it("rejects fields outside the allowlist", () => {
    const r = validateRecordFields("Account", { Name: "Acme", OwnerId: "005gK00001USER01AA" });
    expect(r.ok).toBe(false);
  });
  it("converts numbers and checks dates and picklists", () => {
    const item = validateRecordFields("OrderItem", { OrderId: "801gK00001ORDER1AA", PricebookEntryId: "01ugK00001PBE001AA", Quantity: "150", UnitPrice: "420.5" });
    expect(item).toMatchObject({ ok: true, fields: { Quantity: 150, UnitPrice: 420.5 } });
    expect(validateRecordFields("Opportunity", { Name: "d", StageName: "Prospecting", CloseDate: "tomorrow", AccountId: ACC }).ok).toBe(false);
    expect(validateRecordFields("Task", { Subject: "s", Status: "Bogus", Priority: "High" }).ok).toBe(false);
  });
});

describe("OrderCommandRequestSchema", () => {
  const ok = { action: "checkClearance", recordId: "0Q0gK00001QUOTE1AA", systemModstamp: "2026-12-01T10:00:00.000+0000", confirmed: true };
  it("accepts a quote step and refuses an unconfirmed one", () => {
    expect(OrderCommandRequestSchema.safeParse(ok).success).toBe(true);
    expect(OrderCommandRequestSchema.safeParse({ ...ok, confirmed: false }).success).toBe(false);
    expect(OrderCommandRequestSchema.safeParse({ ...ok, confirmed: undefined }).success).toBe(false);
  });
  it("ties each action to its record type", () => {
    expect(OrderCommandRequestSchema.safeParse({ ...ok, recordId: OPP }).success).toBe(false);
    expect(OrderCommandRequestSchema.safeParse({ ...ok, action: "generateQuote", recordId: OPP }).success).toBe(true);
    expect(OrderCommandRequestSchema.safeParse({ ...ok, systemModstamp: "yesterday" }).success).toBe(false);
  });
});
