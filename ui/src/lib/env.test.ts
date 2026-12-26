import { describe, expect, it } from "vitest";
import { MissingEnvError, serverEnv } from "./env";

describe("serverEnv", () => {
  it("names missing variables without echoing values", () => {
    try {
      serverEnv({ AUTH_SECRET: "short" });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(MissingEnvError);
      const m = (e as Error).message;
      expect(m).toContain("AUTH_SALESFORCE_ID");
      expect(m).toContain("AUTH_SECRET");
      expect(m).not.toContain("short\"");
    }
  });
  it("parses a complete env and defaults the issuer", () => {
    const e = serverEnv({ AUTH_SECRET: "x".repeat(32), AUTH_SALESFORCE_ID: "a", AUTH_SALESFORCE_SECRET: "b" });
    expect(e.AUTH_SALESFORCE_ISSUER).toBe("https://login.salesforce.com");
  });
});
