"use client";

import { CircleAlert, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { ThemeToggle } from "@warraunty/core/ui/theme-toggle";
import { PlantExample } from "@/components/plant-example";

/**
 * The frame every sign-in page shares: brand and theme on top, the form in a
 * left-aligned column, and on wide screens the example plant beside it.
 */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background px-5 py-6 sm:px-10">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-foreground">
          <ShieldCheck className="size-5 text-primary" aria-hidden />
          <span className="font-medium">WarAunty</span>
        </span>
        <ThemeToggle />
      </div>

      {/* Left-aligned on the page's own grid: a form you read top to bottom,
          not a dialog floating in the middle. */}
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col justify-center gap-16 py-12 lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full max-w-[26rem]">{children}</div>
        <div className="hidden lg:block lg:w-[30rem]">
          <PlantExample />
        </div>
      </main>
    </div>
  );
}

export function FormAlert({ children, tone = "danger" }: { children: React.ReactNode; tone?: "danger" | "info" }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "mt-6 flex items-start gap-2 rounded-input border px-3 py-2 text-sm text-foreground",
        tone === "danger" ? "border-danger/25 bg-danger/8" : "border-primary/20 bg-surface-variant",
      )}
    >
      {tone === "danger" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : null}
      <span>{children}</span>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  trailing,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  trailing?: React.ReactNode;
}) {
  const id = input.id ?? input.name;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-11 w-full rounded-input border bg-card px-3 text-[15px] text-foreground placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
            error ? "border-danger" : "border-border",
            trailing ? "pr-20" : null,
            input.className,
          )}
        />
        {trailing ? <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div> : null}
      </div>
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

/** Same-site paths only, so ?next= can't send anyone off this site. */
export function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function withNext(path: string, next: string, extra?: Record<string, string>): string {
  const params = new URLSearchParams(extra);
  if (next !== "/") params.set("next", next);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
