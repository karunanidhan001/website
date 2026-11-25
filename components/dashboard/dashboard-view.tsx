"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Boxes, ClipboardList, IndianRupee, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { ApiError } from "@/lib/api";
import { formatCount, formatInrCompact } from "@/lib/format";
import type { EnterpriseAnalytics, EnterpriseDashboardResponse } from "@/lib/types";
import { Panel } from "./panel";
import { StatTile } from "./stat-tile";
import { ClaimsTrend } from "./claims-trend";
import { WarrantyHealth } from "./warranty-health";
import { ClaimsByStatus } from "./claims-by-status";
import { RankedBars } from "./ranked-bars";
import { RecentClaims, RecentRegistrations } from "./recent-lists";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string; status?: number }
  | {
      kind: "ready";
      dashboard: EnterpriseDashboardResponse;
      // Analytics only feeds the trend + top-models panels; if it fails the
      // rest of the dashboard still renders.
      analytics: EnterpriseAnalytics | null;
      loadedAt: number;
    };

function ViewAll({ href, label = "View all" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="shrink-0 text-xs font-medium text-primary-secondary hover:underline">
      {label}
    </Link>
  );
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardView() {
  const { authFetch, enterpriseProfile } = useAuth();
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const [dashboard, analytics] = await Promise.allSettled([
      authFetch<EnterpriseDashboardResponse>("/enterprise/dashboard"),
      authFetch<EnterpriseAnalytics>("/enterprise/analytics"),
    ]);
    if (dashboard.status === "rejected") {
      const error = dashboard.reason;
      setState({
        kind: "error",
        message: error instanceof Error ? error.message : "Something went wrong",
        status: error instanceof ApiError ? error.status : undefined,
      });
      return;
    }
    setState({
      kind: "ready",
      dashboard: dashboard.value,
      analytics: analytics.status === "fulfilled" ? analytics.value : null,
      loadedAt: Date.now(),
    });
  }, [authFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const companyName =
    (state.kind === "ready" ? state.dashboard.enterpriseProfile?.companyName : undefined) ??
    enterpriseProfile?.companyName;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {greeting(new Date().getHours())}
            {companyName ? `, ${companyName}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your warranties, claims, and assets at a glance.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          disabled={state.kind === "loading"}
          className="gap-2"
        >
          <RefreshCw className={`size-3.5 ${state.kind === "loading" ? "animate-spin" : ""}`} aria-hidden />
          Refresh
        </Button>
      </div>

      {state.kind === "loading" ? <DashboardSkeleton /> : null}
      {state.kind === "error" ? <DashboardError state={state} onRetry={() => void load()} /> : null}
      {state.kind === "ready" ? <DashboardContent {...state} /> : null}
    </div>
  );
}

function DashboardContent({
  dashboard,
  analytics,
  loadedAt,
}: Extract<LoadState, { kind: "ready" }>) {
  const { stats } = dashboard;
  const openClaims = stats.pendingClaims + stats.waitingDocumentsClaims + stats.inProgressClaims;
  const mostClaimed = (analytics?.mostClaimedProducts ?? []).slice(0, 5).map((row) => ({
    key: row.label,
    label: row.label,
    count: row.count,
  }));

  return (
    <>
      {stats.pendingClaims > 0 || stats.expiringSoon > 0 ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card border border-warning/30 bg-warning/10 px-5 py-3 text-sm">
          <span className="flex items-center gap-2 font-medium text-foreground">
            <AlertTriangle className="size-4 text-warning" aria-hidden />
            Needs attention
          </span>
          {stats.pendingClaims > 0 ? (
            <Link href="/claims" className="text-muted-foreground hover:text-foreground">
              <span className="font-semibold text-foreground">{formatCount(stats.pendingClaims)}</span>{" "}
              {stats.pendingClaims === 1 ? "claim is" : "claims are"} waiting for your review →
            </Link>
          ) : null}
          {stats.expiringSoon > 0 ? (
            <Link href="/renewals" className="text-muted-foreground hover:text-foreground">
              <span className="font-semibold text-foreground">{formatCount(stats.expiringSoon)}</span>{" "}
              {stats.expiringSoon === 1 ? "warranty expires" : "warranties expire"} in the next 30 days →
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Open claims"
          value={formatCount(openClaims)}
          detail={`${formatCount(stats.pendingClaims)} awaiting review`}
          icon={ClipboardList}
          href="/claims"
        />
        <StatTile
          label="Active warranties"
          value={formatCount(stats.activeWarranties)}
          detail={`${formatCount(stats.expiringSoon)} expiring in 30 days`}
          icon={ShieldCheck}
          href="/renewals"
        />
        <StatTile
          label="Registered assets"
          value={formatCount(stats.registeredProducts)}
          detail={`${formatCount(stats.totalCustomers)} customers`}
          icon={Boxes}
          href="/assets"
        />
        <StatTile
          label="Value protected"
          value={formatInrCompact(stats.totalRevenueProtected)}
          detail={
            analytics && stats.approvedClaims + stats.rejectedClaims > 0
              ? `${analytics.approvalRate}% claim approval rate`
              : "Purchase value of registered assets"
          }
          icon={IndianRupee}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Claims per month"
          subtitle="New claims filed, last 6 months"
          className="lg:col-span-2"
          action={<ViewAll href="/analytics" label="Analytics" />}
        >
          {analytics ? (
            <ClaimsTrend trend={analytics.claimsTrend} />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Trend data is unavailable right now.</p>
          )}
        </Panel>
        <Panel title="Warranty health" subtitle={`All ${formatCount(stats.registeredProducts)} registered assets`}>
          <WarrantyHealth stats={stats} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Recent claims"
          subtitle="Latest 5 by last update"
          className="lg:col-span-2"
          action={<ViewAll href="/claims" />}
        >
          <RecentClaims claims={dashboard.recentClaims} nowMs={loadedAt} />
        </Panel>
        <Panel title="Claims by status" subtitle={`${formatCount(stats.totalClaims)} claims in total`}>
          <ClaimsByStatus stats={stats} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Recently registered"
          subtitle="Latest 5 assets"
          className="lg:col-span-2"
          action={<ViewAll href="/assets" />}
        >
          <RecentRegistrations products={dashboard.recentRegistrations} />
        </Panel>
        <Panel title="Most claimed products" subtitle="Top 5 by number of claims">
          <RankedBars
            rows={mostClaimed}
            caption="Most claimed products"
            emptyText={analytics ? "Not enough claims yet." : "Unavailable right now."}
          />
        </Panel>
      </div>
    </>
  );
}

function DashboardError({
  state,
  onRetry,
}: {
  state: Extract<LoadState, { kind: "error" }>;
  onRetry: () => void;
}) {
  // 403 here means the session is valid but the company isn't ACTIVE
  // (approval revoked/suspended since login) — send them to the status page.
  const notActive = state.status === 403;
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-border bg-card p-10 text-center">
      <AlertTriangle className="size-6 text-danger" aria-hidden />
      <p className="font-medium text-foreground">
        {notActive ? "Your company account can't access the dashboard right now." : "Couldn't load your dashboard."}
      </p>
      <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
      {notActive ? (
        <Button asChild size="sm">
          <Link href="/enterprise/status">Check account status</Link>
        </Button>
      ) : (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-card" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[280px] rounded-card lg:col-span-2" />
        <Skeleton className="h-[280px] rounded-card" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[320px] rounded-card lg:col-span-2" />
        <Skeleton className="h-[320px] rounded-card" />
      </div>
    </div>
  );
}
