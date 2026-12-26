// Test helpers only (not imported by app code).
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { Deps } from "./deps";
import { createMemoryCache } from "../redis";

export const CREDS = { instanceUrl: "https://acme.my.salesforce.com", accessToken: "tok-SECRET", userId: "005gK00001USER01AA" };

export function makeDeps(over: Partial<Deps> = {}): Deps {
  const cache = createMemoryCache();
  return {
    isDemo: false,
    getCreds: async () => CREDS,
    model: () => null,
    cache: () => cache,
    fetchImpl: (async () => new Response("{}")) as unknown as typeof fetch,
    ...over,
  };
}

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const finish = { unified: "stop" as const, raw: undefined };

export const jsonModel = (obj: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({ content: [{ type: "text", text: JSON.stringify(obj) }], finishReason: finish, usage, warnings: [] }),
    doStream: async () => {
      const text = JSON.stringify(obj);
      const mid = Math.floor(text.length / 2);
      return {
        stream: simulateReadableStream({
          chunks: [
            { type: "text-start", id: "t" },
            { type: "text-delta", id: "t", delta: text.slice(0, mid) },
            { type: "text-delta", id: "t", delta: text.slice(mid) },
            { type: "text-end", id: "t" },
            { type: "finish", finishReason: finish, usage },
          ],
        }),
      };
    },
  });

export const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:3000${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

export const ndjson = async (res: Response) =>
  (await res.text()).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

export const NBS = {
  nbsHeadline: "Generate the Acme quote",
  nbsRationale: "Acme is Closed Won and products are locked.",
  emailDesc: "Email Sarah the quote preview",
  callDesc: "Call procurement",
  taskDesc: "Brief the architect",
  confidence: "94%",
  impact: "+$75,000",
  priority: "High",
  omSummary: "Quote is the next gate.",
};

export const PLAN = {
  focus: "Close Acme and clear Vanguard.",
  priorities: [{ title: "Acme quote", detail: "$75K ready for quote" }],
  tasks: ["Send Acme the quote preview"],
  watchlist: [{ label: "Acme", note: "Needs quote" }],
};
