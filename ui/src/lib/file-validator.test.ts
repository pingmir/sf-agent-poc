import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, validateAttachment } from "./file-validator";

const f = (name: string, size = 1000, type = "") => ({ name, size, type });

describe("validateAttachment", () => {
  it.each(["a.pdf", "b.DOCX", "c.csv", "d.txt"])("accepts %s", (n) => {
    expect(validateAttachment(f(n)).ok).toBe(true);
  });

  it.each(["a.exe", "b.docm", "c.png", "noext", ".pdf", "x.pdf.exe"])("rejects %s", (n) => {
    expect(validateAttachment(f(n)).ok).toBe(false);
  });

  it("accepts exactly 10 MB and rejects one byte more", () => {
    expect(validateAttachment(f("a.pdf", MAX_FILE_BYTES, "application/pdf")).ok).toBe(true);
    expect(validateAttachment(f("a.pdf", MAX_FILE_BYTES + 1, "application/pdf")).ok).toBe(false);
  });

  it("rejects empty files", () => {
    expect(validateAttachment(f("a.txt", 0)).ok).toBe(false);
  });

  it("rejects a MIME type that contradicts the extension", () => {
    expect(validateAttachment(f("a.pdf", 10, "application/x-msdownload")).ok).toBe(false);
  });

  it("allows an empty MIME type", () => {
    expect(validateAttachment(f("a.csv", 10, "")).ok).toBe(true);
  });
});
