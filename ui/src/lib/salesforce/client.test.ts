import { describe, expect, it, vi } from "vitest";
import { buildBatchBody, buildSearchBody, createReadonlyClient, queryRequest, workspaceInitRequests } from "./client";
import { sfFetch } from "./http";

const creds = { instanceUrl: "https://acme.my.salesforce.com", accessToken: "tok-SECRET" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("Composite Batch", () => {
  it("is read-only: GET sub-requests only", () => {
    expect(() => buildBatchBody([{ method: "POST", url: "v62.0/sobjects/Account" } as never])).toThrow(/read-only/);
    expect(() => buildBatchBody([{ method: "GET", url: "https://evil.com/x" }])).toThrow(/relative/);
  });
  it("caps at 25 sub-requests", () => {
    const one = queryRequest("SELECT Id FROM Account LIMIT 1");
    expect(buildBatchBody(Array(25).fill(one)).batchRequests).toHaveLength(25);
    expect(() => buildBatchBody(Array(26).fill(one))).toThrow();
    expect(() => buildBatchBody([])).toThrow();
  });
  it("builds user-scoped queries with limits and rejects a bad user Id", () => {
    const reqs = workspaceInitRequests("005gK00001USER01AA");
    expect(reqs).toHaveLength(5);
    for (const r of reqs) {
      const q = decodeURIComponent(r.url);
      expect(q).toContain("LIMIT");
      expect(q).toContain("WITH USER_MODE");
    }
    expect(() => workspaceInitRequests("005' OR Id != '")).toThrow();
  });
});

describe("Parameterized Search", () => {
  it("escapes the term and allowlists objects", () => {
    const body = buildSearchBody(`ac"me`, ["Account", "User", "Opportunity"]);
    expect(body.q).toBe(`ac\\"me`);
    expect(body.sobjects.map((s) => s.name)).toEqual(["Account", "Opportunity"]);
    expect(() => buildSearchBody("x")).toThrow();
    expect(() => buildSearchBody("acme", ["User"])).toThrow();
  });
  it("returns only hits with valid Ids", async () => {
    const fetchImpl = vi.fn(async () =>
      json({
        searchRecords: [
          { Id: "001gK00001ACME0", Name: "Acme", attributes: { type: "Account" } },
          { Id: "bad id", Name: "x", attributes: { type: "Account" } },
        ],
      }),
    );
    const hits = await createReadonlyClient(creds, fetchImpl as never).search("acme");
    expect(hits).toEqual([{ id: "001gK00001ACME0", type: "Account", name: "Acme" }]);
  });
});

describe("sfFetch", () => {
  it("refuses non-Salesforce hosts before sending anything", async () => {
    const fetchImpl = vi.fn();
    await expect(sfFetch({ ...creds, instanceUrl: "https://evil.com" }, "/x", { method: "GET" }, fetchImpl as never)).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("sends the token only in the Authorization header and keeps it out of errors", async () => {
    const fetchImpl = vi.fn(async () => json([{ errorCode: "INVALID_SESSION_ID", message: "Session expired" }], 401));
    const err = (await sfFetch(creds, "/query", { method: "GET" }, fetchImpl as never).catch((e) => e)) as {
      status: number;
      message: string;
      code: string;
    };
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://acme.my.salesforce.com/services/data/v62.0/query");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-SECRET");
    expect(err.status).toBe(401);
    expect(`${err.message} ${err.code}`).not.toContain("tok-SECRET");
  });
});

describe("pipeline scope", () => {
  const soql = (reqs: { url: string }[]) => reqs.map((r) => decodeURIComponent(r.url));
  it("owner scope filters every query by the user; all scope does not", () => {
    const owner = soql(workspaceInitRequests("005gK00001USER01AA"));
    expect(owner.every((q) => q.includes("005gK00001USER01AA"))).toBe(true);
    const all = soql(workspaceInitRequests("005gK00001USER01AA", "all"));
    expect(all.some((q) => q.includes("005gK00001USER01AA"))).toBe(false);
    expect(all[0]).toContain("FROM Opportunity WHERE IsClosed = false AND Amount > 0");
    expect(all[3]).toMatch(/FROM Quote WITH USER_MODE/);
    expect(all.every((q) => q.includes("WITH USER_MODE"))).toBe(true);
  });
});
