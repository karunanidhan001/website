"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "./auth-shell";
import { VerifyEmailForm } from "./verify-email-form";

/**
 * Standalone verification (e.g. user closed the tab after signing up, or login
 * said "not confirmed"). We don't have their password here, so on success we
 * send them to sign in with the email prefilled.
 */
export function VerifyEmailPage() {
  const router = useRouter();
  const email = useSearchParams().get("email") ?? "";
  return (
    <AuthShell title="Verify your company email" subtitle="Confirm your email to continue registration">
      <VerifyEmailForm
        // Only lock the field when the email came from the link.
        email={email || undefined}
        onVerified={(verified) => router.replace(`/login?verified=1&email=${encodeURIComponent(verified)}`)}
      />
    </AuthShell>
  );
}
