import { SF_API_VERSION } from "../env";
import { isSalesforceInstanceUrl } from "./guards";

export interface SfCredentials {
  instanceUrl: string;
  accessToken: string;
}

export class SfError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 8000;

/** Low-level fetch. The token is only ever placed in the Authorization header. */
export async function sfFetch(
  creds: SfCredentials,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; headers?: Record<string, string>; apex?: boolean },
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  if (!isSalesforceInstanceUrl(creds.instanceUrl)) {
    throw new SfError(400, "BAD_INSTANCE_URL", "Instance URL is not a Salesforce host.");
  }
  const root = creds.instanceUrl.replace(/\/$/, "");
  const url = init.apex ? `${root}/services/apexrest${path}` : `${root}/services/data/${SF_API_VERSION}${path}`;
  const res = await fetchImpl(url, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${creds.accessToken}`,
      Accept: "application/json",
      ...init.headers,
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    // Standard REST errors are an array; Apex REST returns a single object.
    const first = (Array.isArray(data) ? data[0] : data) as { errorCode?: string; message?: string } | null | undefined;
    throw new SfError(res.status, typeof first?.errorCode === "string" ? first.errorCode : "SF_ERROR", typeof first?.message === "string" ? first.message : `Salesforce returned ${res.status}.`);
  }
  return data;
}
