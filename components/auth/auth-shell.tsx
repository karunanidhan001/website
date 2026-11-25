import { ShieldCheck } from "lucide-react";
import { cn } from "cn";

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
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-10">
      <div className={cn("w-full", size === "lg" ? "max-w-2xl" : "max-w-sm")}>
        <div className="rounded-card border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <div className="flex size-12 items-center justify-center rounded-card bg-gradient-primary">
              <ShieldCheck className="size-6 text-white" aria-hidden />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          {children}
        </div>
        {footer ? <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div> : null}
      </div>
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-input bg-danger/10 px-3 py-2 text-sm text-danger">
      {children}
    </div>
  );
}

export function FormNotice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-input bg-success/10 px-3 py-2 text-sm text-success">
      {children}
    </div>
  );
}
