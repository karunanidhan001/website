import { ApiError, api } from "@warraunty/core/api";
import type {
  EnterpriseConfirmResponse,
  EnterpriseSignupRequest,
  EnterpriseSignupResponse,
} from "@warraunty/core/types";

// Both endpoints are public (no JWT) and CORS-enabled, so the browser calls the
// backend directly — no route handler needed (no tokens are returned).

export function signupEnterprise(input: Omit<EnterpriseSignupRequest, "email">) {
  return api.post<EnterpriseSignupResponse>("/enterprise/auth/signup", {
    ...input,
    email: input.companyEmail,
  });
}

export function confirmEnterpriseEmail(email: string, code: string) {
  return api.post<EnterpriseConfirmResponse>("/enterprise/auth/confirm", { email, code });
}

export type SignupErrorCode = "ALREADY_EXISTS" | "INVALID_INFO" | "TOO_MANY_REQUESTS" | "NETWORK" | "OTHER";

export interface SignupErrorInfo {
  code: SignupErrorCode;
  message: string;
}

/** Maps normalizeEnterpriseSignupError()/normalizeError() output from the Lambda to UI copy. */
export function classifySignupError(error: unknown): SignupErrorInfo {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { code: "NETWORK", message: "Can't reach the server. Check your connection and try again." };
  }
  if (error.status === 409) {
    return { code: "ALREADY_EXISTS", message: "An account with this company email already exists." };
  }
  if (error.status === 422) {
    return {
      code: "INVALID_INFO",
      message: "Some company details were rejected. Check the email, GST number and phone number.",
    };
  }
  if (error.status === 429) {
    return { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Wait a moment and try again." };
  }
  return { code: "OTHER", message: error.message || "Registration failed. Please try again." };
}

export type ConfirmErrorCode = "ALREADY_CONFIRMED" | "WRONG_CODE" | "EXPIRED" | "TOO_MANY_REQUESTS" | "NETWORK" | "OTHER";

export function classifyConfirmError(error: unknown): { code: ConfirmErrorCode; message: string } {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { code: "NETWORK", message: "Can't reach the server. Check your connection and try again." };
  }
  // Cognito NotAuthorizedException: "User cannot be confirmed. Current status is CONFIRMED"
  if (/current status is confirmed/i.test(error.message)) {
    return { code: "ALREADY_CONFIRMED", message: "This email is already verified. You can sign in." };
  }
  if (/expired/i.test(error.message)) {
    return {
      code: "EXPIRED",
      message: "This code has expired. Contact WarAunty support to get a new one.",
    };
  }
  if (/invalid confirmation code|code mismatch/i.test(error.message)) {
    return { code: "WRONG_CODE", message: "That code isn't right. Check the email and try again." };
  }
  if (error.status === 429) {
    return { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Wait a moment and try again." };
  }
  return { code: "OTHER", message: error.message || "Verification failed. Please try again." };
}
