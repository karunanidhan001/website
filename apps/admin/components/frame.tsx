"use client";

import { CircleAlert, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { ThemeToggle } from "@warraunty/core/ui/theme-toggle";

/** Brand on the left, then whatever the page puts on the right (theme toggle always last). */
export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-2 text-foreground">
        <ShieldCheck className="size-5 text-primary" aria-hidden />
        <span className="font-medium">WarAunty</span>
        <span className="text-text-secondary">admin</span>
      </span>
      <div className="flex items-center gap-1">
        {children}
        <ThemeToggle />
      </div>
    </div>
  );
}

export function Alert({ children, tone = "danger" }: { children: React.ReactNode; tone?: "danger" | "info" }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-input border px-3 py-2 text-sm text-foreground",
        tone === "danger" ? "border-danger/25 bg-danger/8" : "border-primary/20 bg-surface-variant",
      )}
    >
      {tone === "danger" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = input.id ?? input.name;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(
          "h-11 w-full rounded-input border bg-card px-3 text-[15px] text-foreground placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
          error ? "border-danger" : "border-border",
          input.className,
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * What to do when the account works but isn't an admin. The command is run by
 * the owner of the AWS account, never by this site: the site can't grant itself
 * admin rights.
 */
export function NotAdminHelp({ email }: { email?: string }) {
  const command = [
    "aws cognito-idp admin-add-user-to-group",
    "  --region ap-south-1",
    "  --user-pool-id <user-pool-id>",
    `  --username ${email || "<your email>"}`,
    "  --group-name EnterpriseAdmin",
  ].join(" \\\n");
  return (
    <div className="flex flex-col gap-3 text-sm text-text-secondary">
      <p>
        Only accounts in the <span className="font-medium text-foreground">EnterpriseAdmin</span> group can see and
        decide approvals. To add yours, run this once from a terminal signed in to the WarAunty AWS account, then
        sign in here again:
      </p>
      <pre className="overflow-x-auto rounded-input border border-border bg-surface-variant px-3 py-2.5 text-[13px] leading-relaxed text-foreground">
        {command}
      </pre>
      <p>
        If the email signs in to the app with Google only, use an email-and-password account instead: this site
        signs in by email and password.
      </p>
    </div>
  );
}
