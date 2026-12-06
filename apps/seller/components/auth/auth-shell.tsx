import { CircleAlert, CircleCheck, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { ThemeToggle } from "@warraunty/core/ui/theme-toggle";

interface AuthShellProps {
  title: string;
  subtitle: string;
  /** Card width; the signup form needs more room than login. */
  size?: "sm" | "lg";
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Centered brand card shared by login, signup and email verification. */
export function AuthShell({ title, subtitle, size = "sm", footer, children }: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-background px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className={cn("w-full", size === "lg" ? "max-w-2xl" : "max-w-sm")}>
        <div className="rounded-card border border-border bg-card p-6 sm:p-8">
          <div className="mb-8 flex flex-col gap-2">
            <ShieldCheck className="size-5 text-primary" aria-hidden />
            <h1 className="type-title mt-2 text-foreground">{title}</h1>
            <p className="text-sm text-text-secondary">{subtitle}</p>
          </div>
          {children}
        </div>
        {footer ? <div className="mt-4 text-center text-sm text-text-secondary">{footer}</div> : null}
      </div>
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-input border border-danger/25 bg-danger/8 px-3 py-2 text-sm text-foreground"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function FormNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-input border border-success/25 bg-success/8 px-3 py-2 text-sm text-foreground"
    >
      <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
      <span>{children}</span>
    </div>
  );
}
