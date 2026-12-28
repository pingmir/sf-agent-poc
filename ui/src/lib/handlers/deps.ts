import type { LanguageModel } from "ai";
import { isDemoMode } from "../config";
import { getSfCredentials } from "../auth";
import { defaultModel, fallbackModel } from "../llm/gateway";
import { getCache, type Cache } from "../redis";
import type { SfCredentials } from "../salesforce/http";

export interface Deps {
  isDemo: boolean;
  getCreds: (req: Request) => Promise<(SfCredentials & { userId?: string; name?: string }) | null>;
  model: () => LanguageModel | null;
  fallbackModel?: () => LanguageModel | null;
  cache: () => Cache;
  fetchImpl: typeof fetch;
}

export const defaultDeps = (): Deps => ({
  isDemo: isDemoMode,
  getCreds: getSfCredentials,
  model: () => defaultModel(),
  fallbackModel: () => fallbackModel(),
  cache: () => getCache(),
  fetchImpl: fetch,
});
