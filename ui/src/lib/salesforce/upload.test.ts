import { describe, expect, it, vi } from "vitest";
import { MAX_FILE_BYTES } from "../file-validator";
import { uploadContentVersion, validateUploadBytes } from "./upload";

const enc = (s: string) => new TextEncoder().encode(s);
const pdf = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
const zipWith = (names: string) => Uint8Array.from([0x50, 0x4b, 0x03, 0x04, ...Array.from(enc(names))]);
const meta = (name: string, type = "") => ({ name, size: 100, type });
const creds = { instanceUrl: "https://acme.my.salesforce.com", accessToken: "t" };

describe("validateUploadBytes", () => {
  it("accepts a real PDF and rejects a renamed executable", () => {
    expect(validateUploadBytes(meta("a.pdf", "application/pdf"), pdf).ok).toBe(true);
    expect(validateUploadBytes(meta("a.pdf"), Uint8Array.from([0x4d, 0x5a, 0x90, 0x00])).ok).toBe(false);
  });
  it("accepts a DOCX zip and rejects macro-enabled content", () => {
    expect(validateUploadBytes(meta("a.docx"), zipWith("[Content_Types].xml word/document.xml")).ok).toBe(true);
    expect(validateUploadBytes(meta("a.docx"), zipWith("[Content_Types].xml word/vbaProject.bin")).ok).toBe(false);
    expect(validateUploadBytes(meta("a.docx"), enc("plain text")).ok).toBe(false);
  });
  it("accepts UTF-8 text and rejects binary disguised as csv/txt", () => {
    expect(validateUploadBytes(meta("a.csv", "text/csv"), enc("a,b\n1,2\n")).ok).toBe(true);
    expect(validateUploadBytes(meta("a.txt"), pdf).ok).toBe(false);
    expect(validateUploadBytes(meta("a.txt"), Uint8Array.from([0x61, 0x00, 0x62])).ok).toBe(false);
    expect(validateUploadBytes(meta("a.txt"), Uint8Array.from([0xff, 0xfe, 0xfd])).ok).toBe(false);
    expect(validateUploadBytes(meta("a.txt"), zipWith("x")).ok).toBe(false);
  });
  it("enforces the 10 MB cap on the real byte length, not the claimed size", () => {
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    big.set(pdf);
    expect(validateUploadBytes({ name: "a.pdf", size: 1, type: "" }, big).ok).toBe(false);
  });
  it("rejects a MIME/extension mismatch", () => {
    expect(validateUploadBytes(meta("a.pdf", "text/plain"), pdf).ok).toBe(false);
  });
});

describe("uploadContentVersion (the only Salesforce write)", () => {
  const ok = { file: meta("a.pdf", "application/pdf"), bytes: pdf };

  it("refuses without explicit confirmation and sends nothing", async () => {
    const fetchImpl = vi.fn();
    for (const confirmed of [false, undefined, "true", 1] as unknown as boolean[]) {
      await expect(uploadContentVersion(creds, { ...ok, confirmed }, fetchImpl as never)).rejects.toThrow(/confirmation/);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("validates bytes and the linked Id before sending", async () => {
    const fetchImpl = vi.fn();
    await expect(
      uploadContentVersion(creds, { file: meta("a.pdf"), bytes: enc("nope"), confirmed: true }, fetchImpl as never),
    ).rejects.toThrow();
    await expect(uploadContentVersion(creds, { ...ok, confirmed: true, linkedEntityId: "x'y" }, fetchImpl as never)).rejects.toThrow(/Invalid/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("posts one ContentVersion and returns its Id", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: "068gK00001ABCDE", success: true }), { status: 201 }));
    const r = await uploadContentVersion(creds, { ...ok, confirmed: true, linkedEntityId: "006gK00001ACME01AA" }, fetchImpl as never);
    expect(r.contentVersionId).toBe("068gK00001ABCDE");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/sobjects/ContentVersion");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string).VersionData).toBe(Buffer.from(pdf).toString("base64"));
  });
});
