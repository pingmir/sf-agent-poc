// Access-token refresh for the Salesforce OAuth session. Pure and injectable for tests.
// Salesforce returns no expires_in, so we track our own deadline and also refresh on a 401.
import { isSalesforceInstanceUrl } from "./salesforce/guards";

export const ACCESS_TOKEN_TTL_MS = 25 * 60 * 1000;
export const REFRESH_SKEW_MS = 60 * 1000;

export interface SfTokenState {
  accessToken?: string;
  refreshToken?: string;
  instanceUrl?: string;
  /** epoch ms */
  accessTokenExpires?: number;
  sfUserId?: string;
  error?: "RefreshFailed";
}

export const needsRefresh = (t: SfTokenState, now = Date.now()) =>
  !t.accessToken || (t.accessTokenExpires ?? 0) - REFRESH_SKEW_MS <= now;

export async function refreshAccessToken(
  token: SfTokenState,
  cfg: { issuer: string; clientId: string; clientSecret: string },
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<SfTokenState> {
  if (!token.refreshToken) return { ...token, error: "RefreshFailed" };
  try {
    const res = await fetchImpl(`${cfg.issuer.replace(/\/$/, "")}/services/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return { ...token, error: "RefreshFailed" };
    const data = (await res.json()) as { access_token?: string; refresh_token?: string; instance_url?: string };
    if (!data.access_token) return { ...token, error: "RefreshFailed" };
    const instanceUrl = data.instance_url && isSalesforceInstanceUrl(data.instance_url) ? data.instance_url : token.instanceUrl;
    return {
      ...token,
      accessToken: data.access_token,
      // Rotated refresh token when Salesforce issues one, otherwise keep the current one.
      refreshToken: data.refresh_token ?? token.refreshToken,
      instanceUrl,
      accessTokenExpires: now + ACCESS_TOKEN_TTL_MS,
      error: undefined,
    };
  } catch {
    return { ...token, error: "RefreshFailed" };
  }
}
