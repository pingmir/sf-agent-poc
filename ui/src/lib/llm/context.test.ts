import { describe, expect, it } from "vitest";
import { batchFailures, compactInit, groundPlanIds, initRecords } from "./context";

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
      { id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "75000 • Closed Won", status: "Closed Won" },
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

describe("batchFailures", () => {
  it("reports status and errorCode only", () => {
    const f = batchFailures(
      [{ statusCode: 200, result: { records: [] } }, { statusCode: 400, result: [{ errorCode: "MALFORMED_QUERY", message: "secret text" }] }, undefined as never],
      ["a", "b", "c"],
    );
    expect(f).toEqual([{ label: "b", status: 400, errorCode: "MALFORMED_QUERY" }, { label: "c", status: 0, errorCode: "UNKNOWN" }]);
  });
});
