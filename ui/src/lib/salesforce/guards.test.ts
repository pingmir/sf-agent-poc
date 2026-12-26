import { describe, expect, it } from "vitest";
import { cleanSearchTerm, escapeSoslTerm, isSalesforceInstanceUrl, isSfId, soqlString } from "./guards";

describe("isSfId", () => {
  it("accepts 15 and 18 character alphanumerics", () => {
    expect(isSfId("001gK00001ACME01")).toBe(false); // 16 chars
    expect(isSfId("001gK00001ACME0")).toBe(true);
    expect(isSfId("001gK00001ACME01AAA")).toBe(false); // 19
    expect(isSfId("001gK00001ACME01AA")).toBe(true);
  });
  it.each(["", "abc", "001gK00001ACME0'", "001gK00001ACME0\n", "001gK00001ACME0 ", 42, null, undefined])(
    "rejects %j",
    (v) => expect(isSfId(v)).toBe(false),
  );
});

describe("SOSL escaping", () => {
  it("escapes every reserved character", () => {
    const reserved = `?&|!{}[]()^~*:\\"'+-`;
    const out = escapeSoslTerm(reserved);
    for (const c of reserved) expect(out).toContain(`\\${c}`);
  });
  it("neutralises an injection attempt", () => {
    expect(escapeSoslTerm(`acme"} OR {"x`)).toBe(`acme\\"\\} OR \\{\\"x`);
  });
  it("cleans and bounds terms", () => {
    expect(cleanSearchTerm("  ac\u0000me   corp ")).toBe("ac me corp");
    expect(cleanSearchTerm("a")).toBeNull();
    expect(cleanSearchTerm("x".repeat(101))).toBeNull();
    expect(cleanSearchTerm({})).toBeNull();
  });
});

describe("isSalesforceInstanceUrl", () => {
  it.each(["https://acme.my.salesforce.com", "https://na1.salesforce.com", "https://x.develop.my.salesforce.com", "https://a.force.com"])(
    "allows %s",
    (u) => expect(isSalesforceInstanceUrl(u)).toBe(true),
  );
  it.each([
    "http://acme.my.salesforce.com",
    "https://evil.com",
    "https://salesforce.com.evil.com",
    "https://notsalesforce.com",
    "https://user:pw@acme.my.salesforce.com",
    "javascript:alert(1)",
    "not a url",
  ])("rejects %s", (u) => expect(isSalesforceInstanceUrl(u)).toBe(false));
});

describe("soqlString", () => {
  it("escapes quotes and backslashes", () => {
    expect(soqlString(`O'Brien\\`)).toBe(`'O\\'Brien\\\\'`);
  });
});
