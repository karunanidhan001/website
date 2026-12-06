import { NextResponse } from "next/server";
import {
  allowedAdminEmail,
  BackendError,
  errorResponse,
  listPending,
  login,
  misconfigured,
  setSessionCookie,
} from "@/lib/backend";
import { jsonError, parseCredentials, rateLimit, readJsonObject, resetRateLimit } from "@/lib/security";

// POST /api/login { email, password } → { ok }
// 1. At most 10 attempts per 15 minutes (any email: there is only one admin).
// 2. Only ADMIN_EMAIL may sign in; any other email is refused before the backend is asked.
// 3. The waiting list is fetched to prove the account really is an admin
//    (EnterpriseAdmin group), so a non-admin never gets a session cookie.
export async function POST(request: Request) {
  const limited = rateLimit("login");
  if (limited) return limited;

  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const credentials = parseCredentials(read.body);
  if (!credentials.ok) return credentials.response;
  const { email, password } = credentials;

  const allowed = allowedAdminEmail();
  if (!allowed) return misconfigured();
  if (email !== allowed) {
    return jsonError(403, "wrong_account", `Only ${allowed} can approve companies. Sign in with that account.`);
  }

  let auth: { accessToken: string; refreshToken: string; email?: string };
  try {
    auth = await login(email, password);
  } catch (error) {
    if (error instanceof BackendError && (error.status === 401 || error.status === 400)) {
      return jsonError(
        401,
        "bad_credentials",
        "That email and password don't match. Use the account you sign in to the app with by email.",
      );
    }
    return errorResponse(error);
  }
  if (auth.email && auth.email.trim().toLowerCase() !== allowed) {
    return jsonError(403, "wrong_account", `Only ${allowed} can approve companies. Sign in with that account.`);
  }

  try {
    await listPending(auth.accessToken);
  } catch (error) {
    return errorResponse(error);
  }

  resetRateLimit("login");
  const response = NextResponse.json({ ok: true });
  setSessionCookie(response, auth.refreshToken);
  return response;
}
