import { describe, expect, it } from "vitest";
import { lightningListUrl, lightningRecordUrl } from "./links";

const host = "https://acme.my.salesforce.com";

describe("lightningRecordUrl", () => {
  it("builds a record URL for a valid host, object and Id", () => {
    expect(lightningRecordUrl(host, "Opportunity", "006gK00001ACME01AA")).toBe(
      "https://acme.my.salesforce.com/lightning/r/Opportunity/006gK00001ACME01AA/view",
    );
  });
  it("uses only the origin of the instance URL", () => {
    expect(lightningRecordUrl(`${host}/some/path?x=1`, "Account", "001gK00001ACME0")).toBe(
      "https://acme.my.salesforce.com/lightning/r/Account/001gK00001ACME0/view",
    );
  });
  it.each([
    ["https://evil.com", "Opportunity", "006gK00001ACME01AA"],
    ["http://acme.my.salesforce.com", "Opportunity", "006gK00001ACME01AA"],
    [undefined, "Opportunity", "006gK00001ACME01AA"],
    [host, "User", "006gK00001ACME01AA"],
    [host, "Opportunity", "006gK00001ACME01AA/../x"],
    [host, "Opportunity", undefined],
    [host, "Opportunity", "abc"],
  ])("refuses %s %s %s", (h, o, i) => expect(lightningRecordUrl(h, o, i)).toBeNull());
});

describe("lightningListUrl", () => {
  it("builds a list URL only for linkable objects on Salesforce hosts", () => {
    expect(lightningListUrl(host, "Lead")).toBe("https://acme.my.salesforce.com/lightning/o/Lead/list");
    expect(lightningListUrl(host, "Profile")).toBeNull();
    expect(lightningListUrl("https://evil.com", "Lead")).toBeNull();
  });
});
