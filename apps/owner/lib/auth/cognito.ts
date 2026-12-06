import { createHash, randomBytes } from "node:crypto";

/**
 * Server-side half of signing in through Cognito's Hosted UI with
 * Authorization Code + PKCE — the same flow, client and user pool the Android
 * app uses (`CognitoHostedUiAuth.kt`), so "Continue with Google" here lands on
 * the same account, with the same `sub`, as on the phone.
 *
 * Only imported by route handlers. Tokens are exchanged here, server to
 * Cognito; the browser only ever holds the short-lived access token, in memory.
 */

export interface CognitoConfig {
  domain: string;
  clientId: string;
  appUrl: string;
}

export function cognitoConfig(): CognitoConfig {
  const domain = (process.env.COGNITO_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const clientId = process.env.COGNITO_CLIENT_ID ?? "";
  const appUrl = (process.env.OWNER_APP_URL ?? "").replace(/\/$/, "");
  if (!domain || !clientId || !appUrl) {
    throw new Error("COGNITO_DOMAIN, COGNITO_CLIENT_ID and OWNER_APP_URL must be set (see .env.example)");
  }
  return { domain, clientId, appUrl };
}

export function redirectUri(config: CognitoConfig): string {
  return `${config.appUrl}/auth/callback`;
}

function base64url(buffer: Buffer): string {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function createPkce(): { verifier: string; challenge: string; state: string } {
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  const state = base64url(randomBytes(16));
  return { verifier, challenge, state };
}

export type SignInMethod = "google" | "email";

export function authorizeUrl(
  config: CognitoConfig,
  pkce: { challenge: string; state: string },
  method: SignInMethod,
): string {
  const url = new URL(`https://${config.domain}/oauth2/authorize`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri(config));
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", pkce.state);
  url.searchParams.set("code_challenge", pkce.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Google goes straight to Google's account chooser. Email shows Cognito's
  // own page, which also offers Google — so both buttons always work.
  if (method === "google") url.searchParams.set("identity_provider", "Google");
  return url.toString();
}

export interface TokenSet {
  access_token: string;
  id_token?: string;
  refresh_token?: string;
  expires_in: number;
}

export class CognitoTokenError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

async function tokenRequest(config: CognitoConfig, params: Record<string, string>): Promise<TokenSet> {
  const response = await fetch(`https://${config.domain}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, ...params }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as Partial<TokenSet> & { error?: string };
  if (!response.ok || !body.access_token) {
    throw new CognitoTokenError(body.error ?? `Token request failed (${response.status})`, response.status, body.error ?? "unknown");
  }
  return body as TokenSet;
}

export function exchangeCode(config: CognitoConfig, code: string, verifier: string): Promise<TokenSet> {
  return tokenRequest(config, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(config),
    code_verifier: verifier,
  });
}

export function refreshTokens(config: CognitoConfig, refreshToken: string): Promise<TokenSet> {
  return tokenRequest(config, { grant_type: "refresh_token", refresh_token: refreshToken });
}

/** Best effort: signing out should kill the refresh token, not just forget it. */
export async function revokeRefreshToken(config: CognitoConfig, refreshToken: string): Promise<void> {
  try {
    await fetch(`https://${config.domain}/oauth2/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken, client_id: config.clientId }),
      cache: "no-store",
    });
  } catch {
    // The cookie is cleared regardless; an unrevoked token still expires on its own.
  }
}

/** Ends the Hosted UI's own session too, or "Continue with Google" would sign straight back in. */
export function logoutUrl(config: CognitoConfig): string {
  const url = new URL(`https://${config.domain}/logout`);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("logout_uri", `${config.appUrl}/login`);
  return url.toString();
}

export interface SessionUser {
  email: string;
  name: string;
}

/**
 * Reads display claims from an ID token that this server just received from
 * Cognito over TLS. Used only for showing who is signed in — never for
 * authorization, which the API Gateway JWT authorizer does on every request.
 */
export function userFromIdToken(idToken: string | undefined): SessionUser {
  try {
    const payload = JSON.parse(Buffer.from((idToken ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as {
      email?: string;
      name?: string;
      given_name?: string;
    };
    return { email: payload.email ?? "", name: payload.name ?? payload.given_name ?? "" };
  } catch {
    return { email: "", name: "" };
  }
}

/** Only same-site paths, so a crafted ?next= can't bounce a fresh session to another origin. */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}
