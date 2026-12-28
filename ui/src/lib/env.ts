// Server-side environment access. Messages name missing variables, never print values.
import { z } from "zod";

const schema = z.object({
  AUTH_SECRET: z.string().min(16),
  AUTH_SALESFORCE_ID: z.string().min(1),
  AUTH_SALESFORCE_SECRET: z.string().min(1),
  /** Login host: login.salesforce.com, test.salesforce.com or a My Domain URL. */
  AUTH_SALESFORCE_ISSUER: z.string().url().default("https://login.salesforce.com"),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
  /** Gemini model id. Optional; defaults to the `gemini-flash-latest` alias (see llm/gateway.ts). */
  /** Local-only: print prompts and raw model output to the server terminal. Ignored in production and on Vercel. */
  LLM_DEBUG: z.enum(["true", "false"]).optional(),
  /** `owner` (default): only records you own. `all`: every record your Salesforce user can read (demo orgs). */
  PIPELINE_SCOPE: z.enum(["owner", "all"]).optional(),
  GEMINI_MODEL: z.string().min(1).optional(),
  /** Tried once when the main model returns 503 or 429. */
  GEMINI_FALLBACK_MODEL: z.string().min(1).optional(),
  /** Gemini call timeout in ms (1000 to 55000, default 20000). */
  LLM_TIMEOUT_MS: z.string().regex(/^\d+$/).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof schema>;

export class MissingEnvError extends Error {
  constructor(public readonly names: string[]) {
    super(`Missing or invalid environment variables: ${names.join(", ")}`);
  }
}

export function serverEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new MissingEnvError([...new Set(parsed.error.issues.map((i) => String(i.path[0])))]);
  }
  return parsed.data;
}

export type PipelineScope = "owner" | "all";

export const pipelineScope = (env: Record<string, string | undefined> = process.env): PipelineScope =>
  env.PIPELINE_SCOPE?.trim().toLowerCase() === "all" ? "all" : "owner";

export const SF_API_VERSION = "v62.0";
