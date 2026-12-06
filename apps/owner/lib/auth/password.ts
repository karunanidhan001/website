import type { CognitoConfig } from "@/lib/auth/cognito";

/**
 * Email + password sign-in, the traditional way: the same backend routes the
 * Android app's own sign-in, sign-up and verification screens call
 * (`WarrauntyRepository.signIn / signUp / confirmSignUp`), so an account made
 * here works in the app and the other way round.
 *
 * Only imported by route handlers. The refresh token the backend returns goes
 * straight into the httpOnly cookie and never reaches browser JavaScript.
 */

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function apiBase(): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
  if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL must be set (see .env.example)");
  return base;
}

async function post<T>(path: string, body: Record<string, string>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new AuthApiError("Can't reach WarAunty right now. Check your connection and try again.", 503);
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new AuthApiError(data.error || data.message || `Request failed (${response.status})`, response.status);
  }
  return data;
}

export interface PasswordLoginResult {
  accessToken: string;
  refreshToken: string;
  email: string;
  displayName: string;
}

/** POST /auth/login — Cognito USER_PASSWORD_AUTH on the app's client. */
export function passwordLogin(email: string, password: string): Promise<PasswordLoginResult> {
  return post<PasswordLoginResult>("/auth/login", { email, password });
}

/** POST /auth/refresh — Cognito REFRESH_TOKEN_AUTH, as the app refreshes. */
export function passwordRefresh(refreshToken: string): Promise<{ accessToken: string; idToken?: string; expiresIn: number }> {
  return post("/auth/refresh", { refreshToken });
}

/** POST /auth/signup — Cognito emails a 6-digit code to confirm the address. */
export function passwordSignUp(email: string, password: string): Promise<{ ok: boolean; userConfirmed: boolean }> {
  return post("/auth/signup", { email, password });
}

/** POST /auth/confirm — the code from that email. */
export function confirmSignUp(email: string, code: string): Promise<{ ok: boolean }> {
  return post("/auth/confirm", { email, code });
}

/**
 * The backend has no resend route, so — like the app's CognitoTokenService —
 * this calls Cognito's public API directly. The app client has no secret, so
 * the client id is all it needs.
 */
export async function resendSignUpCode(config: CognitoConfig, email: string): Promise<void> {
  await cognitoApi(config, "ResendConfirmationCode", { ClientId: config.clientId, Username: email });
}

/** Best effort, like the Hosted UI path: sign-out should kill the token, not just forget it. */
export async function revokePasswordRefreshToken(config: CognitoConfig, token: string): Promise<void> {
  try {
    await cognitoApi(config, "RevokeToken", { ClientId: config.clientId, Token: token });
  } catch {
    // The cookie is cleared regardless; an unrevoked token still expires on its own.
  }
}

async function cognitoApi(config: CognitoConfig, action: string, body: Record<string, string>): Promise<void> {
  // warraunty-prod-auth.auth.ap-south-1.amazoncognito.com → ap-south-1
  const region = /\.auth\.([a-z0-9-]+)\.amazoncognito\.com$/.exec(config.domain)?.[1];
  if (!region) throw new Error("Can't tell the Cognito region from COGNITO_DOMAIN");
  const response = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { message?: string; __type?: string };
    throw new AuthApiError(data.message || data.__type || `Cognito ${action} failed`, response.status === 400 ? 400 : 502);
  }
}
