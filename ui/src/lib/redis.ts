// Cache + lock helper. Upstash REST Redis when configured, in-memory fallback otherwise
// (single instance only: fine for local dev and Demo Mode).
import { Redis } from "@upstash/redis";

export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Set only if absent. True when this caller took the key. */
  setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean>;
}

export function createMemoryCache(now: () => number = Date.now): Cache {
  const store = new Map<string, { v: unknown; exp: number }>();
  const live = (k: string) => {
    const e = store.get(k);
    if (!e) return undefined;
    if (e.exp <= now()) {
      store.delete(k);
      return undefined;
    }
    return e;
  };
  return {
    async get<T>(k: string) {
      return (live(k)?.v as T | undefined) ?? null;
    },
    async set(k, v, ttl) {
      store.set(k, { v, exp: now() + ttl * 1000 });
    },
    async del(k) {
      store.delete(k);
    },
    async setIfAbsent(k, v, ttl) {
      if (live(k)) return false;
      store.set(k, { v, exp: now() + ttl * 1000 });
      return true;
    },
  };
}

function createUpstashCache(url: string, token: string): Cache {
  const r = new Redis({ url, token });
  return {
    async get<T>(k: string) {
      return (await r.get<T>(k)) ?? null;
    },
    async set(k, v, ttl) {
      await r.set(k, v, { ex: ttl });
    },
    async del(k) {
      await r.del(k);
    },
    async setIfAbsent(k, v, ttl) {
      return (await r.set(k, v, { nx: true, ex: ttl })) === "OK";
    },
  };
}

let shared: Cache | undefined;

export function getCache(env: Record<string, string | undefined> = process.env): Cache {
  if (shared) return shared;
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  shared = url && token ? createUpstashCache(url, token) : createMemoryCache();
  return shared;
}

export async function cached<T>(cache: Cache, key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const hit = await cache.get<T>(key);
  if (hit !== null) return hit;
  const value = await load();
  await cache.set(key, value, ttlSeconds);
  return value;
}

/** Runs fn only if the lock was free. Returns null when another caller holds it. */
export async function withLock<T>(cache: Cache, key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T | null> {
  if (!(await cache.setIfAbsent(`lock:${key}`, "1", ttlSeconds))) return null;
  try {
    return await fn();
  } finally {
    await cache.del(`lock:${key}`);
  }
}
