"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { classifyConfirmError, confirmEnterpriseEmail, type ConfirmErrorCode } from "@/lib/auth/signup";
import { FormError } from "./auth-shell";

interface VerifyEmailFormProps {
  /** Prefilled (and locked) when known, e.g. straight after signup. */
  email?: string;
  /** Called after the code is accepted, or if the email turns out to be verified already. */
  onVerified: (email: string) => void | Promise<void>;
}

export function VerifyEmailForm({ email: initialEmail = "", onVerified }: VerifyEmailFormProps) {
  const emailLocked = Boolean(initialEmail);
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: ConfirmErrorCode; message: string } | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const trimmedEmail = email.trim();
    try {
      await confirmEnterpriseEmail(trimmedEmail, code.trim());
      await onVerified(trimmedEmail);
    } catch (err) {
      const info = classifyConfirmError(err);
      if (info.code === "ALREADY_CONFIRMED") {
        await onVerified(trimmedEmail);
        return;
      }
      setError(info);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {emailLocked ? (
          <>
            We sent a verification code to <span className="font-medium text-foreground">{email}</span>. Enter it
            below to confirm your company email.
          </>
        ) : (
          "Enter your company email and the verification code we sent to it."
        )}
      </p>

      {!emailLocked ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="verify-email" className="text-sm font-medium text-foreground">
            Company email
          </label>
          <Input
            id="verify-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ops@yourcompany.com"
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="verify-code" className="text-sm font-medium text-foreground">
          Verification code
        </label>
        <Input
          id="verify-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
          maxLength={8}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className="text-center text-lg tracking-[0.4em]"
        />
        <p className="text-xs text-muted-foreground">
          Can&apos;t find it? Check your spam folder. The email comes from WarAunty.
        </p>
      </div>

      {error ? <FormError>{error.message}</FormError> : null}

      <Button type="submit" disabled={submitting || code.length < 4} className="w-full rounded-button">
        {submitting ? "Verifying…" : "Verify email"}
      </Button>

      {!emailLocked ? (
        <p className="text-center text-sm text-muted-foreground">
          Already verified?{" "}
          <Link href="/login" className="font-medium text-primary-secondary hover:underline">
            Sign in
          </Link>
        </p>
      ) : null}
    </form>
  );
}
