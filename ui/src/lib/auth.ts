// Auth.js v5 with the Salesforce provider (authorization code + PKCE + state + nonce).
// Session = encrypted JWE in an HttpOnly cookie. Tokens stay in the JWT; the client-visible
// session carries only the user and an error flag. Server routes read tokens via getSfCredentials().
import NextAuth, { type NextAuthResult } from "next-auth";
import { getToken, type JWT } from "next-auth/jwt";
import Salesforce from "next-auth/providers/salesforce";
import { isDemoMode } from "./config";
import { serverEnv } from "./env";
import { ACCESS_TOKEN_TTL_MS, needsRefresh, refreshAccessToken, type SfTokenState } from "./sf-oauth";
import { getCache, withLock } from "./redis";
import { isSalesforceInstanceUrl, isSfId } from "./salesforce/guards";
import type { SfCredentials } from "./salesforce/http";
import { CURRENT_USER } from "./mock-data";

declare module "next-auth/jwt" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface JWT extends SfTokenState {}
}
declare module "next-auth" {
  interface Session {
    error?: "RefreshFailed";
  }
}

let instance: NextAuthResult | undefined;

export function authInstance(): NextAuthResult {
  if (instance) return instance;
  const env = serverEnv();
  const cfg = { issuer: env.AUTH_SALESFORCE_ISSUER, clientId: env.AUTH_SALESFORCE_ID, clientSecret: env.AUTH_SALESFORCE_SECRET };

  instance = NextAuth({
    secret: env.AUTH_SECRET,
    session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
    providers: [
      Salesforce({
        clientId: cfg.clientId,
        clientSecret: cfg.clientSecret,
        issuer: cfg.issuer,
        authorization: { params: { scope: "api refresh_token openid" } },
      }),
    ],
    callbacks: {
      async jwt({ token, account, profile }) {
        if (account) {
          const raw = account as unknown as { instance_url?: string };
          const sfUserId = (profile as { user_id?: string } | undefined)?.user_id;
          return {
            ...token,
            accessToken: account.access_token,
            refreshToken: account.refresh_token,
            instanceUrl: raw.instance_url && isSalesforceInstanceUrl(raw.instance_url) ? raw.instance_url : undefined,
            accessTokenExpires: Date.now() + ACCESS_TOKEN_TTL_MS,
            sfUserId: isSfId(sfUserId) ? sfUserId : undefined,
            error: undefined,
          };
        }
        if (!needsRefresh(token)) return token;
        // One refresher at a time; others keep the current token and retry on the next request.
        const refreshed = await withLock(getCache(), `refresh:${token.sub ?? "anon"}`, 15, () =>
          refreshAccessToken(token, cfg),
        );
        return refreshed ? { ...token, ...refreshed } : token;
      },
      async session({ session, token }) {
        session.error = token.error;
        return session;
      },
    },
  });
  return instance;
}

export const DEMO_SESSION = {
  user: { name: CURRENT_USER, email: "demo@example.invalid" },
  expires: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
  demo: true as const,
};

/** Credentials for server-side Salesforce calls, or null when not signed in. Never sent to the browser. */
export async function getSfCredentials(req: Request): Promise<(SfCredentials & { userId?: string; name?: string }) | null> {
  if (isDemoMode) return null;
  const secure = new URL(req.url).protocol === "https:";
  const salt = `${secure ? "__Secure-" : ""}authjs.session-token`;
  const token = (await getToken({
    req,
    secret: serverEnv().AUTH_SECRET,
    secureCookie: secure,
    salt,
  })) as JWT | null;
  if (!token?.accessToken || !token.instanceUrl || token.error) return null;
  return { accessToken: token.accessToken, instanceUrl: token.instanceUrl, userId: token.sfUserId, name: typeof token.name === "string" ? token.name : undefined };
}
