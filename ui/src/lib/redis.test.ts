import { describe, expect, it, vi } from "vitest";
import { cached, createMemoryCache, withLock } from "./redis";

describe("memory cache", () => {
  it("expires entries by TTL", async () => {
    let t = 0;
    const c = createMemoryCache(() => t);
    await c.set("k", { a: 1 }, 10);
    expect(await c.get("k")).toEqual({ a: 1 });
    t = 10_001;
    expect(await c.get("k")).toBeNull();
  });
  it("cached() loads once per TTL window", async () => {
    const c = createMemoryCache();
    const load = vi.fn(async () => 42);
    expect(await cached(c, "x", 60, load)).toBe(42);
    expect(await cached(c, "x", 60, load)).toBe(42);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("withLock is exclusive and releases afterwards", async () => {
    const c = createMemoryCache();
    let inner: string | null = "unset";
    const outer = await withLock(c, "r", 15, async () => {
      inner = await withLock(c, "r", 15, async () => "second");
      return "first";
    });
    expect(outer).toBe("first");
    expect(inner).toBeNull();
    expect(await withLock(c, "r", 15, async () => "again")).toBe("again");
  });
  it("releases the lock when the function throws", async () => {
    const c = createMemoryCache();
    await expect(withLock(c, "r", 15, async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await withLock(c, "r", 15, async () => "ok")).toBe("ok");
  });
});
