import { describe, expect, it } from "vitest";
import { createRecord, fakeSfId } from "./create-record";

describe("createRecord (demo)", () => {
  it("mints an 18-character Id with the object prefix", () => {
    const id = fakeSfId("Contact", () => 0.5);
    expect(id).toHaveLength(18);
    expect(id.startsWith("003")).toBe(true);
  });

  it("requires mandatory fields", () => {
    const r = createRecord("Contact", { FirstName: "A", LastName: "", Email: "a@b.co", AccountId: "" });
    expect(r.ok).toBe(false);
  });

  it("creates a record and a lookup option", () => {
    const r = createRecord("Account", { Name: "Globex", Tier: "Enterprise", ParentId: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.record.name).toBe("Globex");
      expect(r.option.id).toBe(r.record.id);
    }
  });

  it("rejects unknown objects", () => {
    expect(createRecord("Nope", {}).ok).toBe(false);
  });
});
