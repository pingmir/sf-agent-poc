import { describe, expect, it, vi } from "vitest";
import { ACCESS_TOKEN_TTL_MS, needsRefresh, refreshAccessToken } from "./sf-oauth";

const cfg = { issuer: "https://login.salesforce.com", clientId: "id", clientSecret: "sec" };
const token = { accessToken: "old", refreshToken: "r1", instanceUrl: "https://acme.my.salesforce.com", accessTokenExpires: 1000 };

describe("needsRefresh", () => {
  it("refreshes within the skew window and when missing", () => {
    expect(needsRefresh({ ...token, accessTokenExpires: 100_000 }, 0)).toBe(false);
    expect(needsRefresh({ ...token, accessTokenExpires: 30_000 }, 0)).toBe(true);
    expect(needsRefresh({}, 0)).toBe(true);
  });
});

describe("refreshAccessToken", () => {
  it("swaps in the new access token and keeps or rotates the refresh token", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ access_token: "new", instance_url: "https://acme.my.salesforce.com" })));
    const out = await refreshAccessToken(token, cfg, f as never, 5);
    expect(out.accessToken).toBe("new");
    expect(out.refreshToken).toBe("r1");
    expect(out.accessTokenExpires).toBe(5 + ACCESS_TOKEN_TTL_MS);
    const body = (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(body.get("grant_type")).toBe("refresh_token");

    const f2 = vi.fn(async () => new Response(JSON.stringify({ access_token: "n2", refresh_token: "r2" })));
    expect((await refreshAccessToken(token, cfg, f2 as never)).refreshToken).toBe("r2");
  });
  it("ignores a non-Salesforce instance_url from the response", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ access_token: "n", instance_url: "https://evil.com" })));
    expect((await refreshAccessToken(token, cfg, f as never)).instanceUrl).toBe(token.instanceUrl);
  });
  it("flags failure without throwing or leaking", async () => {
    const bad = vi.fn(async () => new Response("{}", { status: 400 }));
    expect((await refreshAccessToken(token, cfg, bad as never)).error).toBe("RefreshFailed");
    const boom = vi.fn(async () => Promise.reject(new Error("net")));
    expect((await refreshAccessToken(token, cfg, boom as never)).error).toBe("RefreshFailed");
    expect((await refreshAccessToken({}, cfg, bad as never)).error).toBe("RefreshFailed");
  });
});
