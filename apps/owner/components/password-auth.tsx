"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@warraunty/core/ui/button";
import { useSession } from "@/lib/auth/session";
import type { PasswordErrorCode } from "@/lib/auth/password-errors";
import { AuthFrame, Field, FormAlert, safeNext, withNext } from "@/components/auth-frame";

/**
 * Email + password sign-in and sign-up as ordinary forms on this site, backed
 * by the same backend routes as the Android app (see lib/auth/password.ts).
 * "Continue with Google" stays on /login and is untouched by any of this.
 */

type Failure = { message: string; code: PasswordErrorCode };

async function call(path: string, body: Record<string, string>): Promise<{ ok: true } | { ok: false; failure: Failure }> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const data = (await response.json().catch(() => ({}))) as { error?: string; code?: PasswordErrorCode };
    return {
      ok: false,
      failure: { message: data.error ?? "Something went wrong. Try again.", code: data.code ?? "unavailable" },
    };
  } catch {
    return {
      ok: false,
      failure: { message: "Can't reach WarAunty right now. Check your connection and try again.", code: "unavailable" },
    };
  }
}

/** A full navigation, so SessionProvider starts fresh and picks up the new cookie. */
function enter(next: string) {
  window.location.assign(next);
}

function useRedirectIfSignedIn(next: string) {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (status === "authenticated") router.replace(next);
  }, [status, next, router]);
}

function BackToOptions({ next }: { next: string }) {
  return (
    <Link
      href={withNext("/login", next)}
      className="inline-flex items-center gap-1.5 text-sm text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      All sign-in options
    </Link>
  );
}

function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      className="rounded-button px-2.5 py-1.5 text-sm text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      {shown ? "Hide" : "Show"}
    </button>
  );
}

/* ------------------------------------------------------------------ sign in */

export function PasswordSignIn() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  useRedirectIfSignedIn(next);

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [verifying, setVerifying] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    const result = await call("/api/auth/password/login", { email, password });
    if (result.ok) return enter(next);
    setBusy(false);
    // Signed up but never entered the code: finish that here, then sign in.
    if (result.failure.code === "not_confirmed") {
      void call("/api/auth/password/resend", { email });
      setVerifying(true);
      return;
    }
    setFailure(result.failure);
  }

  if (verifying) {
    return (
      <AuthFrame>
        <VerifyEmail
          email={email}
          password={password}
          next={next}
          intro="This email isn't verified yet. We've sent a new 6-digit code to"
          onBack={() => setVerifying(false)}
        />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <BackToOptions next={next} />
      <h1 className="type-title mt-6 text-foreground">Sign in with email</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
        Use the email and password you use in the WarAunty app.
      </p>

      {failure ? (
        <FormAlert>
          {failure.message}
          {failure.code === "bad_credentials" ? (
            <>
              {" "}
              Signed up with Google? Go back and use <span className="font-medium">Continue with Google</span>.
            </>
          ) : null}
        </FormAlert>
      ) : null}

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
        <Button type="submit" size="lg" className="mt-2 h-11" disabled={busy || !email.includes("@") || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-text-secondary">
        Forgot your password? Reset it from the sign-in screen in the WarAunty app, then sign in here.
      </p>
      <p className="mt-3 text-sm text-text-secondary">
        New to WarAunty?{" "}
        <Link href={withNext("/signup", next)} className="font-medium text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  );
}

/* ------------------------------------------------------------------ sign up */

export function PasswordSignUp() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  useRedirectIfSignedIn(next);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [touched, setTouched] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const shortPassword = password.length > 0 && password.length < 8;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!email.includes("@") || password.length < 8) return;
    setBusy(true);
    setFailure(null);
    const result = await call("/api/auth/password/signup", { email, password });
    setBusy(false);
    if (result.ok) return setVerifying(true);
    setFailure(result.failure);
  }

  if (verifying) {
    return (
      <AuthFrame>
        <VerifyEmail
          email={email}
          password={password}
          next={next}
          intro="We've sent a 6-digit code to"
          onBack={() => setVerifying(false)}
        />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <BackToOptions next={next} />
      <h1 className="type-title mt-6 text-foreground">Create your account</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
        One account for this site and the WarAunty app. We&apos;ll email you a code to confirm it&apos;s
        your address.
      </p>

      {failure ? (
        <FormAlert>
          {failure.message}
          {failure.code === "exists" ? (
            <>
              {" "}
              <Link
                href={withNext("/signin", next, { email })}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </>
          ) : null}
        </FormAlert>
      ) : null}

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={touched && !email.includes("@") ? "Enter an email address, like name@company.com." : undefined}
        />
        <Field
          label="Password"
          name="new-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint="At least 8 characters."
          error={touched && (shortPassword || !password) ? "Use at least 8 characters." : undefined}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
        <Button type="submit" size="lg" className="mt-2 h-11" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-text-secondary">
        Already have an account?{" "}
        <Link href={withNext("/signin", next)} className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}

/* ------------------------------------------------------------ verify email */

/**
 * The code step, shared by sign-up and by signing in to an account that was
 * never verified. The password is still in memory from the form before it, so
 * a correct code signs the person straight in.
 */
function VerifyEmail({
  email,
  password,
  next,
  intro,
  onBack,
}: {
  email: string;
  password: string;
  next: string;
  intro: string;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    setNotice(null);
    const confirmed = await call("/api/auth/password/confirm", { email, code });
    if (!confirmed.ok) {
      setBusy(false);
      setFailure(confirmed.failure);
      return;
    }
    const signedIn = await call("/api/auth/password/login", { email, password });
    if (signedIn.ok) return enter(next);
    // Verified, but signing in failed (rare): send them to sign in by hand.
    window.location.assign(withNext("/signin", next, { email }));
  }

  async function resend() {
    setResending(true);
    setFailure(null);
    const result = await call("/api/auth/password/resend", { email });
    setResending(false);
    if (result.ok) setNotice(`New code sent to ${email}.`);
    else setFailure(result.failure);
  }

  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Use a different email
      </button>
      <h1 className="type-title mt-6 text-foreground">Check your email</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
        {intro} <span className="font-medium text-foreground">{email}</span>. Enter it below to finish.
      </p>

      {failure ? <FormAlert>{failure.message}</FormAlert> : null}
      {notice ? <FormAlert tone="info">{notice}</FormAlert> : null}

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field
          label="Code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          className="text-lg nums tracking-[0.3em]"
          hint="Not in your inbox? Check spam. It comes from WarAunty."
        />
        <Button type="submit" size="lg" className="mt-2 h-11" disabled={busy || code.length < 6}>
          {busy ? "Verifying…" : "Verify and sign in"}
        </Button>
      </form>

      <Button variant="ghost" className="mt-3 -ml-3" onClick={() => void resend()} disabled={resending}>
        {resending ? "Sending…" : "Send a new code"}
      </Button>
    </>
  );
}
