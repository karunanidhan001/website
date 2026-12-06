"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { Button } from "@warraunty/core/ui/button";
import { useSession } from "@/lib/auth/session";
import { AuthFrame, FormAlert, safeNext, withNext } from "@/components/auth-frame";

const ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled",
  denied: "That account couldn't sign in. Use the account you use in the WarAunty app",
  expired: "That sign-in attempt expired. Try again",
  failed: "Sign-in didn't complete. Try again",
};

export function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useSession();
  const next = safeNext(params.get("next"));
  const error = ERRORS[params.get("error") ?? ""];

  // Already signed in (e.g. the back button after signing in): skip this page.
  useEffect(() => {
    if (status === "authenticated") router.replace(next);
  }, [status, next, router]);

  // Google is a plain link on purpose: /auth/start is a route handler that
  // redirects to Cognito, so it needs a full navigation, not a client route.
  const start = (method: "google") =>
    `/auth/start?method=${method}${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`;

  return (
    <AuthFrame>
          <h1 className="type-title text-foreground">Your equipment, machine by machine</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
            Sign in with the account you use in the WarAunty app. Every warranty you saved there shows
            up here, grouped under the machine it belongs to.
          </p>

          {error ? <FormAlert>{error}</FormAlert> : null}

          <div className="mt-8 flex flex-col gap-2.5">
            <Button asChild size="lg" className="h-11 justify-start px-4">
              <a href={start("google")}>
                <GoogleMark />
                Continue with Google
              </a>
            </Button>
            {/* Email and password is a form on this site (the app's own sign-in
                route), not Cognito's hosted page. */}
            <Button asChild size="lg" variant="outline" className="h-11 justify-start px-4">
              <Link href={withNext("/signin", next)}>
                <Mail className="size-4" aria-hidden />
                Sign in with email and password
              </Link>
            </Button>
          </div>

          <p className="mt-5 text-sm text-text-secondary">
            New to WarAunty?{" "}
            <Link href={withNext("/signup", next)} className="font-medium text-primary underline-offset-4 hover:underline">
              Create an account
            </Link>
          </p>

          <p className="mt-8 border-t border-border pt-4 text-sm text-text-muted">
            This site shows your warranties; it doesn&apos;t change them. To add a warranty or move a
            part into a machine, use the app.
          </p>
    </AuthFrame>
  );
}

/** Google's "G", single-ink so it sits on the green button in both modes. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="currentColor">
      <path d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.7 14.56 2.75 12 2.75 6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25c6.92 0 9.2-4.86 9.2-7.36 0-.5-.05-.88-.12-1.26z" />
    </svg>
  );
}
