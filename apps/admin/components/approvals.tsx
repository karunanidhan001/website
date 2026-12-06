"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Ban, CircleCheck, CircleX, LogOut, RefreshCw } from "lucide-react";
import { cn } from "cn";
import { Button } from "@warraunty/core/ui/button";
import { Skeleton } from "@warraunty/core/ui/skeleton";
import { formatDate, formatRelative } from "@warraunty/core/format";
import type { EnterpriseProfile } from "@warraunty/core/types";
import { Alert, NotAdminHelp, TopBar } from "@/components/frame";

/**
 * The one page of the admin site, in three tabs:
 *   Waiting              companies asking for seller-portal access → Approve / Reject
 *   Approved             companies with access                     → Revoke access
 *   Rejected or revoked  companies without access, with the reason (read only)
 * All calls go to this app's /api routes; the browser holds no token.
 */

type View = "waiting" | "approved" | "rejected";
type Failure = { message: string; code: string };
type Load = { status: "loading" } | { status: "ready"; items: EnterpriseProfile[] } | { status: "failed"; failure: Failure };
type Lists = Record<View, Load>;
type Outcome = "approved" | "rejected" | "revoked";

const LOADING: Lists = { waiting: { status: "loading" }, approved: { status: "loading" }, rejected: { status: "loading" } };

async function api<T>(path: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; failure: Failure }> {
  try {
    const response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string };
    if (response.ok) return { ok: true, data };
    if (data.code === "signed_out") window.location.assign("/login");
    return { ok: false, failure: { message: data.error ?? "Something went wrong. Try again.", code: data.code ?? "failed" } };
  } catch {
    return {
      ok: false,
      failure: { message: "This site's server isn't answering. Is `pnpm dev:admin` still running?", code: "failed" },
    };
  }
}

async function loadList(view: View): Promise<Load> {
  const path = view === "waiting" ? "/api/pending" : `/api/companies?view=${view}`;
  const result = await api<{ items?: EnterpriseProfile[] }>(path);
  if (!result.ok) return { status: "failed", failure: result.failure };
  const items = result.data.items ?? [];
  // Waiting: oldest application first. The other two arrive newest decision first.
  if (view === "waiting") items.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  return { status: "ready", items };
}

export function ApprovalsDesk() {
  const [view, setView] = useState<View>("waiting");
  const [lists, setLists] = useState<Lists>(LOADING);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const [waiting, approved, rejected] = await Promise.all([
      loadList("waiting"),
      loadList("approved"),
      loadList("rejected"),
    ]);
    setLists({ waiting, approved, rejected });
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function signOut() {
    await api("/api/logout", {});
    window.location.assign("/login");
  }

  /** Moves a company to the list its new status belongs in, without a reload. */
  function decided(company: EnterpriseProfile, outcome: Outcome, from: View) {
    const to: View = outcome === "approved" ? "approved" : "rejected";
    setLists((previous) => {
      const next = { ...previous };
      const source = previous[from];
      if (source.status === "ready") {
        next[from] = { status: "ready", items: source.items.filter((item) => item.companyId !== company.companyId) };
      }
      const target = next[to];
      if (target.status === "ready") {
        next[to] = {
          status: "ready",
          items: [company, ...target.items.filter((item) => item.companyId !== company.companyId)],
        };
      }
      return next;
    });
    const name = company.companyName || "The company";
    setNotice(
      outcome === "approved"
        ? `Approved ${name}. It can use the seller portal now.`
        : outcome === "revoked"
          ? `Revoked access for ${name}. It's under Rejected or revoked.`
          : `Rejected ${name}. It's under Rejected or revoked.`,
    );
  }

  const waiting = lists.waiting;
  const notAdmin = Object.values(lists).some((load) => load.status === "failed" && load.failure.code === "not_admin");

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <TopBar>
        <Button variant="ghost" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={cn(refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden />
          <span className="max-sm:sr-only">{refreshing ? "Refreshing…" : "Refresh"}</span>
        </Button>
        <Button variant="ghost" onClick={() => void signOut()}>
          <LogOut aria-hidden />
          <span className="max-sm:sr-only">Sign out</span>
        </Button>
      </TopBar>

      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-8 py-10 sm:py-14">
        <header className="flex flex-col gap-3">
          <h1 className="type-title text-foreground">Company approvals</h1>
          {waiting.status === "ready" ? (
            <p className="type-lead text-foreground">{leadSentence(waiting.items.length)}</p>
          ) : null}
        </header>

        {notAdmin ? (
          <div className="flex max-w-[40rem] flex-col gap-4">
            <Alert>This account isn&apos;t a WarAunty admin, so it can&apos;t see or decide approvals.</Alert>
            <NotAdminHelp />
          </div>
        ) : (
          <>
            <Tabs view={view} lists={lists} onChange={setView} />
            {notice ? (
              <Alert tone="info">
                <span className="flex items-start justify-between gap-4">
                  {notice}
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="shrink-0 text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Dismiss
                  </button>
                </span>
              </Alert>
            ) : null}
            <div role="tabpanel" id={`panel-${view}`} aria-labelledby={`tab-${view}`}>
              <ListPanel view={view} load={lists[view]} onRetry={() => void refresh()} onDecided={decided} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function leadSentence(count: number): string {
  if (count === 0) return "No companies are waiting for approval.";
  if (count === 1) return "1 company is waiting for approval.";
  return `${count} companies are waiting for approval.`;
}

/* --------------------------------------------------------------------- tabs */

const TAB_LABELS: Record<View, string> = {
  waiting: "Waiting",
  approved: "Approved",
  rejected: "Rejected or revoked",
};

function Tabs({ view, lists, onChange }: { view: View; lists: Lists; onChange: (view: View) => void }) {
  const views: View[] = ["waiting", "approved", "rejected"];
  function onKeyDown(event: React.KeyboardEvent) {
    const index = views.indexOf(view);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = views[(index + step + views.length) % views.length];
    onChange(next);
    document.getElementById(`tab-${next}`)?.focus();
  }
  return (
    <div role="tablist" aria-label="Companies" onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto border-b border-border">
      {views.map((item) => {
        const load = lists[item];
        const selected = item === view;
        return (
          <button
            key={item}
            id={`tab-${item}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`panel-${item}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item)}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[15px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
              selected
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-text-secondary hover:text-foreground",
            )}
          >
            {item === "rejected" ? (
              <>
                <span className="sm:hidden">Rejected</span>
                <span className="max-sm:hidden">{TAB_LABELS[item]}</span>
              </>
            ) : (
              TAB_LABELS[item]
            )}
            {load.status === "ready" ? (
              <span className="nums rounded-full bg-surface-variant px-2 text-sm text-text-secondary">{load.items.length}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------- panels */

const EMPTY: Record<View, string> = {
  waiting:
    "When a company signs up for the seller portal and verifies its email, it appears here. Refresh to check again.",
  approved: "No company has seller-portal access yet. Companies you approve appear here.",
  rejected: "No company has been rejected or had its access revoked.",
};

const INTRO: Record<View, string> = {
  waiting:
    "Oldest application first. Approving lets the company into the seller portal straight away. Rejecting shows them the reason you write.",
  approved:
    "These companies can use the seller portal. Revoking access stops them straight away. Their data is kept, and the company sees the reason you write.",
  rejected:
    "These companies can't use the seller portal. If one edits its profile to apply again, it moves back to Waiting for you to decide.",
};

function ListPanel({
  view,
  load,
  onRetry,
  onDecided,
}: {
  view: View;
  load: Load;
  onRetry: () => void;
  onDecided: (company: EnterpriseProfile, outcome: Outcome, from: View) => void;
}) {
  if (load.status === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy aria-label="Loading companies">
        <Skeleton className="h-5 w-80 rounded-button" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    );
  }
  if (load.status === "failed") {
    return (
      <div className="flex max-w-[40rem] flex-col gap-4">
        <Alert>{load.failure.message}</Alert>
        <Button variant="outline" className="w-fit" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (load.items.length === 0) {
    return <p className="max-w-[60ch] text-[15px] text-text-secondary">{EMPTY[view]}</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-[68ch] text-sm text-text-secondary">{INTRO[view]}</p>
      <ul className="flex flex-col gap-5">
        {load.items.map((company) => (
          <li key={company.companyId}>
            <CompanyCard company={company} view={view}>
              {view === "waiting" ? (
                <WaitingActions company={company} onDecided={(updated, outcome) => onDecided(updated, outcome, "waiting")} />
              ) : view === "approved" ? (
                <RevokeAction company={company} onRevoked={(updated) => onDecided(updated, "revoked", "approved")} />
              ) : null}
            </CompanyCard>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- company card */

function CompanyCard({ company, view, children }: { company: EnterpriseProfile; view: View; children?: React.ReactNode }) {
  const name = company.companyName || "Unnamed company";
  return (
    <article aria-labelledby={`company-${company.companyId}`} className="rounded-card border border-border bg-card px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`company-${company.companyId}`} className="text-lg font-semibold text-foreground">
          {name}
        </h2>
        <p className="text-sm text-text-secondary" title={formatDate(company.createdAt)}>
          Applied {formatRelative(company.createdAt)}
        </p>
      </div>
      <StatusLine company={company} view={view} />

      <dl className="mt-5 grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
        <Fact label="Company email">
          {company.companyEmail ? (
            <a
              href={`mailto:${company.companyEmail}`}
              className="break-all text-primary underline decoration-border underline-offset-4 hover:decoration-current"
            >
              {company.companyEmail}
            </a>
          ) : null}
        </Fact>
        <Fact label="Phone">
          {company.phoneNumber ? (
            <a
              href={`tel:${company.phoneNumber.replace(/[^\d+]/g, "")}`}
              className="nums text-foreground underline-offset-4 hover:underline"
            >
              {company.phoneNumber}
            </a>
          ) : null}
        </Fact>
        <Fact label="GST number">
          {company.gstNumber ? (
            <span className="type-plate rounded-[4px] bg-surface-variant px-1.5 py-0.5">{company.gstNumber}</span>
          ) : null}
        </Fact>
        <Fact label="Authorised representative">{company.authorizedRepresentative}</Fact>
        <Fact label="Business address" wide>
          {company.businessAddress}
        </Fact>
        <Fact label="Website">
          {company.companyWebsite?.trim() ? <WebsiteLink value={company.companyWebsite} /> : null}
        </Fact>
      </dl>

      {view === "rejected" && company.rejectionReason ? (
        <div className="mt-5 rounded-input border border-border bg-surface-variant px-4 py-3">
          <p className="text-sm text-text-secondary">Reason the company sees</p>
          <p className="mt-1 text-[15px] text-foreground">{company.rejectionReason}</p>
        </div>
      ) : null}

      {children ? <div className="mt-6 border-t border-border pt-5">{children}</div> : null}
    </article>
  );
}

function StatusLine({ company, view }: { company: EnterpriseProfile; view: View }) {
  const by = (email?: string) => (email ? ` by ${email}` : "");
  if (view === "approved") {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-sm text-success">
        <CircleCheck className="size-4" aria-hidden />
        Approved{company.approvedAt ? ` ${formatDate(company.approvedAt)}` : ""}
        {by(company.approvedByEmail)}
      </p>
    );
  }
  if (view === "rejected") {
    // Approved before, then rejected = its access was revoked.
    const revoked = Boolean(company.approvedAt);
    return (
      <p className="mt-1 flex items-center gap-1.5 text-sm text-danger">
        {revoked ? <Ban className="size-4" aria-hidden /> : <CircleX className="size-4" aria-hidden />}
        {revoked ? "Access revoked" : "Rejected"}
        {company.rejectedAt ? ` ${formatDate(company.rejectedAt)}` : ""}
        {by(company.rejectedByEmail)}
      </p>
    );
  }
  if (!company.emailVerified) return null;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-sm text-success">
      <BadgeCheck className="size-4" aria-hidden />
      Email verified{company.verifiedAt ? ` ${formatDate(company.verifiedAt)}` : ""}
    </p>
  );
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children?: React.ReactNode }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "sm:col-span-2")}>
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className={cn("min-w-0 break-words", empty ? "text-text-muted" : "text-foreground")}>
        {empty ? "Not given" : children}
      </dd>
    </div>
  );
}

/** Links only to http(s) sites. Anything else the company typed is shown as plain text. */
function WebsiteLink({ value }: { value?: string }) {
  const text = (value ?? "").trim();
  if (!text) return null;
  const href = /^https?:\/\//i.test(text) ? text : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? `https://${text}` : null;
  if (!href) return <>{text}</>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all text-primary underline decoration-border underline-offset-4 hover:decoration-current"
    >
      {text.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
    </a>
  );
}

/* ------------------------------------------------------------------ actions */

type Decided = { ok?: boolean; enterpriseProfile?: EnterpriseProfile };

/** The backend's updated profile if it sent one, else ours with the change applied. */
function updatedProfile(data: Decided, fallback: EnterpriseProfile): EnterpriseProfile {
  return data.enterpriseProfile?.companyId ? { ...fallback, ...data.enterpriseProfile } : fallback;
}

function WaitingActions({
  company,
  onDecided,
}: {
  company: EnterpriseProfile;
  onDecided: (company: EnterpriseProfile, outcome: Outcome) => void;
}) {
  const [mode, setMode] = useState<"idle" | "confirm" | "reject">("idle");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const name = company.companyName || "this company";
  const id = encodeURIComponent(company.companyId);

  async function approve() {
    setBusy(true);
    setFailure(null);
    const result = await api<Decided>(`/api/companies/${id}/approve`, {});
    setBusy(false);
    if (!result.ok) return setFailure(result.failure);
    const now = new Date().toISOString();
    onDecided(updatedProfile(result.data, { ...company, approvalStatus: "ACTIVE", approvedAt: now }), "approved");
  }

  async function reject(reason: string) {
    setBusy(true);
    setFailure(null);
    const result = await api<Decided>(`/api/companies/${id}/reject`, { reason });
    setBusy(false);
    if (!result.ok) return setFailure(result.failure);
    const now = new Date().toISOString();
    onDecided(
      updatedProfile(result.data, { ...company, approvalStatus: "REJECTED", rejectionReason: reason, rejectedAt: now }),
      "rejected",
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {failure ? <Alert>{failure.message}</Alert> : null}
      {mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <Button size="lg" className="h-10 px-4" onClick={() => setMode("confirm")}>
            <CircleCheck aria-hidden />
            Approve
          </Button>
          <Button size="lg" variant="outline" className="h-10 px-4" onClick={() => setMode("reject")}>
            <CircleX aria-hidden />
            Reject
          </Button>
        </div>
      ) : null}
      {mode === "confirm" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] text-foreground">Approve {name}? They can sign in to the seller portal straight away.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" className="h-10 px-4" onClick={() => void approve()} disabled={busy} autoFocus>
              {busy ? "Approving…" : `Approve ${name}`}
            </Button>
            <Button size="lg" variant="ghost" className="h-10 px-4" onClick={() => setMode("idle")} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {mode === "reject" ? (
        <ReasonForm
          id={`reject-${company.companyId}`}
          placeholder="For example: the GST number doesn't match the company name."
          submitLabel={`Reject ${name}`}
          busyLabel="Rejecting…"
          busy={busy}
          onSubmit={(reason) => void reject(reason)}
          onCancel={() => setMode("idle")}
        />
      ) : null}
    </div>
  );
}

function RevokeAction({ company, onRevoked }: { company: EnterpriseProfile; onRevoked: (company: EnterpriseProfile) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const name = company.companyName || "this company";

  // The deployed API has no separate revoke route: rejecting an approved company
  // is how access is taken away (status ACTIVE → REJECTED, checked on every request).
  async function revoke(reason: string) {
    setBusy(true);
    setFailure(null);
    const result = await api<Decided>(`/api/companies/${encodeURIComponent(company.companyId)}/reject`, { reason });
    setBusy(false);
    if (!result.ok) return setFailure(result.failure);
    const now = new Date().toISOString();
    onRevoked(updatedProfile(result.data, { ...company, approvalStatus: "REJECTED", rejectionReason: reason, rejectedAt: now }));
  }

  return (
    <div className="flex flex-col gap-4">
      {failure ? <Alert>{failure.message}</Alert> : null}
      {open ? (
        <>
          <p className="text-[15px] text-foreground">
            {name} will lose access to the seller portal straight away. Its data is kept, and it can apply again by
            editing its profile.
          </p>
          <ReasonForm
            id={`revoke-${company.companyId}`}
            placeholder="For example: the company asked to close its account."
            submitLabel={`Revoke access for ${name}`}
            busyLabel="Revoking…"
            busy={busy}
            onSubmit={(reason) => void revoke(reason)}
            onCancel={() => setOpen(false)}
          />
        </>
      ) : (
        <Button size="lg" variant="outline" className="h-10 w-fit px-4 text-danger hover:text-danger" onClick={() => setOpen(true)}>
          <Ban aria-hidden />
          Revoke access
        </Button>
      )}
    </div>
  );
}

function ReasonForm({
  id,
  placeholder,
  submitLabel,
  busyLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  id: string;
  placeholder: string;
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim()) onSubmit(reason.trim());
      }}
      className="flex flex-col gap-3"
    >
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        Reason the company will see
      </label>
      <textarea
        id={id}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={3}
        maxLength={500}
        autoFocus
        placeholder={placeholder}
        className="w-full rounded-input border border-border bg-card px-3 py-2 text-[15px] text-foreground placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" className="h-10 bg-danger px-4 text-white hover:bg-danger/90" disabled={busy || !reason.trim()}>
          {busy ? busyLabel : submitLabel}
        </Button>
        <Button type="button" size="lg" variant="ghost" className="h-10 px-4" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
