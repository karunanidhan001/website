"use client";

import { cloneElement, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth/auth-context";
import { classifySignupError, signupEnterprise, type SignupErrorInfo } from "@/lib/auth/signup";
import type { EnterpriseMeResponse } from "@/lib/types";
import { AuthShell, FormError } from "./auth-shell";
import { VerifyEmailForm } from "./verify-email-form";

interface Fields {
  companyName: string;
  authorizedRepresentative: string;
  companyEmail: string;
  phoneNumber: string;
  gstNumber: string;
  companyWebsite: string;
  businessAddress: string;
  password: string;
  confirmPassword: string;
}

const EMPTY: Fields = {
  companyName: "",
  authorizedRepresentative: "",
  companyEmail: "",
  phoneNumber: "",
  gstNumber: "",
  companyWebsite: "",
  businessAddress: "",
  password: "",
  confirmPassword: "",
};

// Indian GSTIN: 2-digit state code, PAN (5 letters, 4 digits, 1 letter), entity no., "Z", checksum.
const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Client-side checks mirror the backend's (enterpriseProfileInput + assertEmailPassword) plus GSTIN shape. */
function validate(fields: Fields): Partial<Record<keyof Fields, string>> {
  const errors: Partial<Record<keyof Fields, string>> = {};
  const required: (keyof Fields)[] = [
    "companyName",
    "authorizedRepresentative",
    "companyEmail",
    "phoneNumber",
    "gstNumber",
    "companyWebsite",
    "businessAddress",
    "password",
    "confirmPassword",
  ];
  for (const key of required) {
    if (!fields[key].trim()) errors[key] = "Required";
  }
  if (fields.companyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.companyEmail.trim())) {
    errors.companyEmail = "Enter a valid email address";
  }
  const digits = fields.phoneNumber.replace(/\D/g, "");
  if (fields.phoneNumber && digits.length < 10) errors.phoneNumber = "Enter a valid phone number";
  const gst = normalizeGst(fields.gstNumber);
  if (fields.gstNumber && !GSTIN_PATTERN.test(gst)) errors.gstNumber = "Enter a valid 15-character GSTIN";
  if (fields.password && fields.password.length < 8) errors.password = "At least 8 characters";
  if (fields.confirmPassword && fields.confirmPassword !== fields.password) {
    errors.confirmPassword = "Passwords don't match";
  }
  return errors;
}

function normalizeGst(value: string) {
  return value.replace(/\s/g, "").toUpperCase();
}

function normalizeWebsite(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function SignupForm() {
  const router = useRouter();
  const { login, authFetch, setEnterpriseProfile } = useAuth();

  const [fields, setFields] = useState<Fields>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<SignupErrorInfo | null>(null);
  // After a successful signup the form switches to the code step. The password
  // stays in memory only so we can sign the user straight in once verified.
  const [registered, setRegistered] = useState<{ email: string; password: string } | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const errors = touched ? validate(fields) : {};

  function set<K extends keyof Fields>(key: K) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFields((prev) => ({ ...prev, [key]: event.target.value }));
  }

  async function signInAndRoute(email: string, password: string) {
    setSigningIn(true);
    try {
      await login(email, password);
      const me = await authFetch<EnterpriseMeResponse>("/enterprise/me");
      setEnterpriseProfile(me.enterpriseProfile);
      router.replace(me.accessAllowed || me.approvalStatus === "ACTIVE" ? "/dashboard" : "/enterprise/status");
    } catch {
      // Verified but auto sign-in failed (e.g. network) — let them sign in by hand.
      router.replace(`/login?verified=1&email=${encodeURIComponent(email)}`);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    setError(null);
    if (Object.keys(validate(fields)).length > 0) return;

    setSubmitting(true);
    const email = fields.companyEmail.trim().toLowerCase();
    try {
      const result = await signupEnterprise({
        companyName: fields.companyName.trim(),
        authorizedRepresentative: fields.authorizedRepresentative.trim(),
        companyEmail: email,
        phoneNumber: fields.phoneNumber.trim(),
        gstNumber: normalizeGst(fields.gstNumber),
        companyWebsite: normalizeWebsite(fields.companyWebsite),
        businessAddress: fields.businessAddress.trim(),
        password: fields.password,
      });
      if (result.userConfirmed) {
        await signInAndRoute(email, fields.password);
      } else {
        setRegistered({ email, password: fields.password });
      }
    } catch (err) {
      setError(classifySignupError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (registered) {
    return (
      <AuthShell title="Check your email" subtitle="One more step to finish registering your company">
        {signingIn ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="size-8 text-success" aria-hidden />
            <p className="text-sm text-foreground">Email verified. Signing you in…</p>
          </div>
        ) : (
          <VerifyEmailForm
            email={registered.email}
            onVerified={(email) => signInAndRoute(email, registered.password)}
          />
        )}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      size="lg"
      title="Register your company"
      subtitle="Create a WarAunty for Business account. We review every company before activating it."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary-secondary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Company details
          </legend>
          <Field id="companyName" label="Company name" error={errors.companyName}>
            <Input id="companyName" autoComplete="organization" value={fields.companyName} onChange={set("companyName")} placeholder="Acme Electronics Pvt Ltd" />
          </Field>
          <Field id="gstNumber" label="GST number" error={errors.gstNumber}>
            <Input
              id="gstNumber"
              value={fields.gstNumber}
              onChange={set("gstNumber")}
              onBlur={() => setFields((prev) => ({ ...prev, gstNumber: normalizeGst(prev.gstNumber) }))}
              placeholder="27AAPFU0939F1ZV"
              maxLength={20}
              className="uppercase"
            />
          </Field>
          <Field id="companyWebsite" label="Company website" error={errors.companyWebsite}>
            <Input id="companyWebsite" type="url" inputMode="url" autoComplete="url" value={fields.companyWebsite} onChange={set("companyWebsite")} placeholder="acme.example.com" />
          </Field>
          <Field id="phoneNumber" label="Company phone" error={errors.phoneNumber}>
            <Input id="phoneNumber" type="tel" autoComplete="tel" value={fields.phoneNumber} onChange={set("phoneNumber")} placeholder="+91 98765 43210" />
          </Field>
          <Field id="businessAddress" label="Registered business address" error={errors.businessAddress} className="sm:col-span-2">
            <Textarea id="businessAddress" autoComplete="street-address" rows={2} value={fields.businessAddress} onChange={set("businessAddress")} placeholder="Street, city, state, PIN code" />
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Account owner
          </legend>
          <Field id="authorizedRepresentative" label="Authorized representative" error={errors.authorizedRepresentative}>
            <Input id="authorizedRepresentative" autoComplete="name" value={fields.authorizedRepresentative} onChange={set("authorizedRepresentative")} placeholder="Full name" />
          </Field>
          <Field
            id="companyEmail"
            label="Company email"
            hint="You'll sign in with this. We'll send a verification code to it."
            error={errors.companyEmail}
          >
            <Input id="companyEmail" type="email" autoComplete="email" value={fields.companyEmail} onChange={set("companyEmail")} placeholder="ops@acme.example.com" />
          </Field>
          <Field id="password" label="Password" hint="At least 8 characters" error={errors.password}>
            <Input id="password" type="password" autoComplete="new-password" value={fields.password} onChange={set("password")} />
          </Field>
          <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
            <Input id="confirmPassword" type="password" autoComplete="new-password" value={fields.confirmPassword} onChange={set("confirmPassword")} />
          </Field>
        </fieldset>

        {error ? (
          <FormError>
            {error.message}{" "}
            {error.code === "ALREADY_EXISTS" ? (
              <>
                <Link href={`/login?email=${encodeURIComponent(fields.companyEmail.trim())}`} className="font-medium underline">
                  Sign in
                </Link>{" "}
                or{" "}
                <Link href={`/signup/verify?email=${encodeURIComponent(fields.companyEmail.trim())}`} className="font-medium underline">
                  verify your email
                </Link>
                .
              </>
            ) : null}
          </FormError>
        ) : null}

        <Button type="submit" disabled={submitting} className="w-full rounded-button">
          {submitting ? "Creating account…" : "Create company account"}
        </Button>
      </form>
    </AuthShell>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactElement<{ "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {cloneElement(children, { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
