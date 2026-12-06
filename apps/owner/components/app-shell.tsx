"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "cn";
import { Button } from "@warraunty/core/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@warraunty/core/ui/dropdown-menu";
import { Skeleton } from "@warraunty/core/ui/skeleton";
import { ThemeToggle } from "@warraunty/core/ui/theme-toggle";
import { formatRelative } from "@warraunty/core/format";
import { useSession } from "@/lib/auth/session";
import { EquipmentProvider, useEquipment } from "@/lib/equipment-data";

const TABS = [
  { href: "/", label: "Equipment" },
  { href: "/renewals", label: "Renewals" },
  { href: "/analytics", label: "Analytics" },
];

/**
 * Wraps every signed-in page. Middleware only knows a refresh cookie exists;
 * this gate waits for the session to actually be confirmed before rendering,
 * and sends the browser back to sign-in if it wasn't.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, pathname, router]);

  if (status !== "authenticated") {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 py-6 sm:px-6" aria-busy aria-label="Signing in">
        <Skeleton className="h-10 rounded-card" />
        <Skeleton className="h-[120px] rounded-card" />
        <Skeleton className="h-[320px] rounded-card" />
      </div>
    );
  }

  return (
    <EquipmentProvider>
      <TopBar />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </EquipmentProvider>
  );
}

function TopBar() {
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const { state, reload, reloading } = useEquipment();
  // Re-render the "updated 2m ago" label once a minute.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      {/* Phones: brand + actions on one row, the tabs on their own row below.
          From sm up: one 56px row. */}
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-3 px-4 sm:h-14 sm:flex-nowrap sm:gap-6 sm:px-6">
        <Link href="/" className="flex h-14 shrink-0 items-center gap-2 text-foreground sm:h-auto">
          <ShieldCheck className="size-5 text-primary" aria-hidden />
          <span className="font-medium">WarAunty</span>
        </Link>

        <nav
          aria-label="Sections"
          className="order-last -mx-1 flex h-11 w-full min-w-0 items-center overflow-x-auto sm:order-none sm:h-auto sm:w-auto sm:flex-1 sm:overflow-visible"
        >
          {TABS.map((tab) => {
            const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative shrink-0 rounded-button px-3 py-1.5 text-sm transition-colors",
                  active ? "text-foreground" : "text-text-secondary hover:text-foreground",
                )}
              >
                {tab.label}
                {active ? (
                  // Sits on the header's bottom edge: 6px below the tab in the 44px
                  // phone row, 12px below it in the 56px desktop row.
                  <span className="absolute inset-x-3 -bottom-[6px] h-0.5 rounded-full bg-primary sm:-bottom-[12px]" aria-hidden />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
          {state.kind === "ready" ? (
            <span className="mr-1 hidden text-xs text-text-muted md:inline">
              Updated {formatRelative(new Date(state.loadedAt).toISOString())}
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            onClick={reload}
            disabled={reloading || state.kind === "loading"}
            aria-label="Load the latest from the app"
            title="Load the latest from the app"
          >
            <RefreshCw className={cn("size-4", reloading && "animate-spin")} aria-hidden />
          </Button>
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Account">
                <UserRound className="size-[18px]" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                <span className="truncate text-sm text-foreground">{user?.name || "Signed in"}</span>
                <span className="truncate text-xs text-text-muted">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void signOut()}>
                <LogOut className="size-4" aria-hidden />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
