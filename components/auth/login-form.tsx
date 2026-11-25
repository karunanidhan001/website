"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth-context";
import { classifyAuthError, type AuthErrorInfo } from "@/lib/auth/errors";
import type { EnterpriseMeResponse } from "@/lib/types";
import { AuthShell, FormError, FormNotice } from "./auth-shell";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, authFetch, setEnterpriseProfile } = useAuth();

  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const justVerified = searchParams.get("verified") === "1";
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AuthErrorInfo | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login(email, password);

      // Mirrors EnterpriseStatusActivity's reconciliation call: route strictly
      // off a fresh GET /enterprise/me rather than the login payload alone.
      const me = await authFetch<EnterpriseMeResponse>("/enterprise/me");
      setEnterpriseProfile(me.enterpriseProfile);

      if (me.accessAllowed || me.approvalStatus === "ACTIVE") {
        const next = searchParams.get("next");
        router.replace(next && next.startsWith("/") ? next : "/dashboard");
      } else {
        router.replace("/enterprise/status");
      }
    } catch (err) {
      setError(classifyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="WarAunty for Business"
      subtitle="Sign in to your enterprise account"
      footer={
        <>
          New to WarAunty?{" "}
          <Link href="/signup" className="font-medium text-primary-secondary hover:underline">
            Register your company
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-foreground">
            Company email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ops@example.com"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium text-foreground">
            Password
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </div>

        {justVerified && !error ? (
          <FormNotice>Email verified. Sign in to check your company&apos;s approval status.</FormNotice>
        ) : null}

        {error ? (
          <FormError>
            {error.message}
            {error.code === "NOT_CONFIRMED" ? (
              <>
                {" "}
                <Link
                  href={`/signup/verify?email=${encodeURIComponent(email.trim())}`}
                  className="font-medium underline"
                >
                  Enter verification code
                </Link>
              </>
            ) : null}
          </FormError>
        ) : null}

        <Button type="submit" disabled={submitting} className="mt-2 w-full rounded-button">
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}
