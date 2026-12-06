import { NextResponse } from "next/server";
import { setRefreshCookie } from "@/lib/auth/cookies";
import { authFailure, postToApi, unreachable } from "@/lib/auth/backend";
import { jsonError, readJsonObject } from "@/lib/security";

/**
 * POST /api/auth/login { email, password } → the login payload minus every token
 * but the access token. The refresh token goes into the httpOnly cookie; the ID
 * token isn't needed in the browser, so it never gets there. Failures are
 * reduced to fixed messages (see authFailure).
 */
const CLIENT_FIELDS = [
  "userId",
  "email",
  "displayName",
  "accessToken",
  "expiresIn",
  "emailVerified",
  "accountMode",
  "role",
  "enterpriseCompanyId",
  "enterpriseApprovalStatus",
  "accessAllowed",
  "message",
  "enterpriseProfile",
] as const;

export async function POST(request: Request) {
  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const email = typeof read.body.email === "string" ? read.body.email.trim().toLowerCase() : "";
  const password = typeof read.body.password === "string" ? read.body.password : "";
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 256) {
    return jsonError(422, "invalid", "Enter your email and password.");
  }

  const result = await postToApi("/enterprise/auth/login", { email, password });
  if (!result) return unreachable();
  if (result.status < 200 || result.status >= 300) return authFailure(result.status, result.data);

  const refreshToken = typeof result.data.refreshToken === "string" ? result.data.refreshToken : "";
  if (!refreshToken || typeof result.data.accessToken !== "string") {
    return authFailure(502, { error: "login response had no tokens" });
  }

  const clientSafe: Record<string, unknown> = {};
  for (const key of CLIENT_FIELDS) if (result.data[key] !== undefined) clientSafe[key] = result.data[key];

  const response = NextResponse.json(clientSafe);
  setRefreshCookie(response, refreshToken);
  return response;
}
