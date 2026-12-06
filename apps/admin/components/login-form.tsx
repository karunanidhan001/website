"use client";

import { useState } from "react";
import { Button } from "@warraunty/core/ui/button";
import { Alert, Field, NotAdminHelp, TopBar } from "@/components/frame";

type Failure = { message: string; code: string };

/** `adminEmail` is the one account allowed in (ADMIN_EMAIL), so the form starts filled in. */
export function LoginForm({ adminEmail }: { adminEmail: string }) {
  const [email, setEmail] = useState(adminEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (response.ok) {
        window.location.assign("/");
        return;
      }
      const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      setFailure({ message: data.error ?? "Something went wrong. Try again.", code: data.code ?? "failed" });
    } catch {
      setFailure({ message: "This site's server isn't answering. Is `pnpm dev:admin` still running?", code: "failed" });
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <TopBar />
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col justify-center py-12">
        <div className="w-full max-w-[26rem]">
          <h1 className="type-title text-foreground">Company approvals</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
            {adminEmail ? (
              <>
                Only <span className="font-medium text-foreground">{adminEmail}</span> can sign in here and approve
                companies. Use its WarAunty password.
              </>
            ) : (
              <>
                Nobody can sign in yet: set <span className="font-medium text-foreground">ADMIN_EMAIL</span> in
                apps/admin/.env.local, then restart this site.
              </>
            )}
          </p>

          {failure ? (
            <div className="mt-6">
              <Alert>{failure.message}</Alert>
              {failure.code === "bad_credentials" ? (
                <p className="mt-3 text-sm text-text-secondary">
                  No password for this email yet? Create one at the owner site&apos;s sign-up page
                  (localhost:3001/signup) or in the WarAunty app, then sign in here.
                </p>
              ) : null}
              {failure.code === "not_admin" ? (
                <div className="mt-4">
                  <NotAdminHelp email={adminEmail} />
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <div className="flex flex-col gap-1.5">
              <Field
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <label className="flex w-fit items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(event) => setShowPassword(event.target.checked)}
                  className="size-4 accent-primary"
                />
                Show password
              </label>
            </div>
            <Button type="submit" size="lg" className="mt-2 h-11" disabled={busy || !email.includes("@") || !password}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-sm text-text-muted">
            This site runs only on this computer. A sign-in lasts 8 hours.
          </p>
        </div>
      </main>
    </div>
  );
}
