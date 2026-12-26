import { describe, expect, it, vi } from "vitest";
import { ApiError, fetchInit, parseFrame, sanitizeNbs, streamReason, uploadFile } from "./api-client";
import type { ReasonFrame } from "./schemas";

const streamOf = (chunks: string[]) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const x of chunks) c.enqueue(new TextEncoder().encode(x));
        c.close();
      },
    }),
  );

describe("streamReason", () => {
  it("reassembles frames split across chunks and flushes an unterminated tail", async () => {
    const a = JSON.stringify({ type: "context", records: [] });
    const b = JSON.stringify({ type: "partial", object: { nbsHeadline: "Hel" } });
    const c = JSON.stringify({ type: "done", object: { nbsHeadline: "Hello", confidence: "90%" } });
    const f = vi.fn(async () => streamOf([`${a}\n${b.slice(0, 10)}`, `${b.slice(10)}\n`, c]));
    const frames: ReasonFrame[] = [];
    await streamReason({ prompt: "x" }, (fr) => frames.push(fr), f as never);
    expect(frames.map((x) => x.type)).toEqual(["context", "partial", "done"]);
    expect(frames[2]).toMatchObject({ object: { nbsHeadline: "Hello", confidence: "90%" } });
  });
  it("throws ApiError with the server's code on a non-2xx", async () => {
    const f = vi.fn(async () => Response.json({ error: { code: "UNAUTHENTICATED", message: "Sign in." } }, { status: 401 }));
    const err = (await streamReason({ prompt: "x" }, () => {}, f as never).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect([err.status, err.code]).toEqual([401, "UNAUTHENTICATED"]);
  });
});

describe("frame hygiene", () => {
  it("drops unknown frame types and malformed lines", () => {
    expect(parseFrame("not json")).toBeNull();
    expect(parseFrame('{"type":"weird"}')).toBeNull();
    expect(parseFrame("null")).toBeNull();
  });
  it("keeps only known string fields from model output", () => {
    const out = sanitizeNbs({ nbsHeadline: "ok", confidence: 5, evil: "<script>", priority: "High" });
    expect(out).toEqual({ nbsHeadline: "ok", priority: "High" });
  });
});

describe("other calls", () => {
  it("fetchInit surfaces a 401 as ApiError", async () => {
    const f = vi.fn(async () => Response.json({ error: { code: "UNAUTHENTICATED", message: "x" } }, { status: 401 }));
    await expect(fetchInit(f as never)).rejects.toMatchObject({ status: 401 });
  });
  it("uploadFile always sends confirmed=true as multipart", async () => {
    const f = vi.fn(async () => Response.json({ contentVersionId: "068gK00001ABCDE" }));
    await uploadFile({ file: new File(["%PDF-"], "a.pdf"), confirmed: true }, f as never);
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.body as FormData).get("confirmed")).toBe("true");
    expect(init.method).toBe("POST");
  });
});
