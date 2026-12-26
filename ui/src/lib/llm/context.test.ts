import { describe, expect, it } from "vitest";
import { compactInit, groundPlanIds, initRecords } from "./context";

const rows = (records: Record<string, unknown>[]) => ({ statusCode: 200, result: { records } });

describe("initRecords", () => {
  it("builds typed records from Salesforce rows only", () => {
    const ctx = compactInit([
      rows([{ Id: "006gK00001ACME01AA", Name: "Acme", Amount: 75000, StageName: "Closed Won", Secret: "x" }]),
      rows([{ Id: "00QgK00001TOM001AA", FirstName: "Tom", LastName: "Vance", Title: "IT Director", Company: "Acme" }]),
      rows([]),
      rows([]),
      rows([]),
    ]);
    const recs = initRecords(ctx);
    expect(recs).toEqual([
      { id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "75000 • Closed Won" },
      { id: "00QgK00001TOM001AA", type: "Lead", name: "Tom Vance", detail: "IT Director • Acme" },
    ]);
    expect(JSON.stringify(recs)).not.toContain("Secret");
  });
});

describe("groundPlanIds", () => {
  const records = [{ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "" }];
  it("keeps Ids Salesforce returned and drops anything the model made up", () => {
    const plan = {
      priorities: [{ title: "a", recordId: "006gK00001ACME01AA" }, { title: "b", recordId: "006gK00001FAKE01AA" }, { title: "c" }],
      watchlist: [{ label: "x", recordId: "001gK00001OTHER0AA" }],
    };
    const out = groundPlanIds(plan, records);
    expect(out.priorities.map((p) => p.recordId)).toEqual(["006gK00001ACME01AA", undefined, undefined]);
    expect(out.watchlist[0].recordId).toBeUndefined();
  });
});
