"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Search } from "lucide-react";
import { Button } from "@warraunty/core/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@warraunty/core/ui/skeleton";
import { Panel } from "@/components/dashboard/panel";
import { SerialTag } from "@warraunty/core/ui/serial-tag";
import { ClaimStatusBadge, WarrantyStatusBadge } from "@warraunty/core/ui/status-badge";
import { useAuth } from "@/lib/auth/auth-context";
import { ApiError, normalizeListResponse } from "@warraunty/core/api";
import { formatCount, formatDate, formatRelative } from "@warraunty/core/format";
import { buildCustomerRecord, isEmail, normalizeEmail, type CustomerRecord } from "@/lib/customer-lookup";
import type { Claim, Customer, Product, RawListResponse } from "@warraunty/core/types";

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string; notActive: boolean }
  | { kind: "done"; email: string; record: CustomerRecord | null; loadedAt: number };

// One page of each is plenty for a single customer; the query is already narrow.
const PAGE_SIZE = 100;

export function CustomerLookup() {
  const { authFetch } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlEmail = searchParams.get("email") ?? "";

  const [email, setEmail] = useState(urlEmail);
  const [invalid, setInvalid] = useState(false);
  const [state, setState] = useState<LoadState>({ kind: "idle" });

  const lookup = useCallback(
    async (rawEmail: string) => {
      const value = normalizeEmail(rawEmail);
      setState({ kind: "loading" });
      const query = `?q=${encodeURIComponent(value)}&pageSize=${PAGE_SIZE}`;
      const [products, claims, customers] = await Promise.allSettled([
        authFetch<RawListResponse<Product>>(`/enterprise/products${query}`),
        authFetch<RawListResponse<Claim>>(`/enterprise/claims${query}`),
        // /enterprise/customers is the one list endpoint with no paging at all.
        authFetch<{ items: Customer[] }>(`/enterprise/customers${query}`),
      ]);

      // Products and claims are the record itself — if either fails we can't
      // answer honestly, so surface it rather than showing a partial picture.
      const failed = [products, claims].find((result) => result.status === "rejected");
      if (failed?.status === "rejected") {
        const error = failed.reason;
        setState({
          kind: "error",
          message: error instanceof Error ? error.message : "Something went wrong",
          notActive: error instanceof ApiError && error.status === 403,
        });
        return;
      }

      const paged = <T,>(result: PromiseSettledResult<RawListResponse<T>>): T[] =>
        result.status === "fulfilled" ? (normalizeListResponse(result.value).items ?? []) : [];

      setState({
        kind: "done",
        email: value,
        record: buildCustomerRecord(
          value,
          paged(products),
          paged(claims),
          customers.status === "fulfilled" ? (customers.value.items ?? []) : [],
        ),
        loadedAt: Date.now(),
      });
    },
    [authFetch],
  );

  // A ?email= link (from a shared URL) runs the lookup on arrival.
  useEffect(() => {
    if (urlEmail && isEmail(urlEmail)) void lookup(urlEmail);
  }, [urlEmail, lookup]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isEmail(email)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const value = normalizeEmail(email);
    // Keep the URL in step so a lookup can be bookmarked or passed to a colleague.
    router.replace(`/customers?email=${encodeURIComponent(value)}`);
    void lookup(value);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="type-title text-foreground">
          Customer lookup
        </h1>
        <p className="mt-1 max-w-xl text-sm text-text-secondary">
          Enter a customer&apos;s email to see every warranty and claim they hold with your company
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:max-w-xl">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden
            />
            <Input
              id="customer-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              aria-label="Customer email"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? "customer-email-error" : undefined}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (invalid) setInvalid(false);
              }}
              placeholder="customer@example.com"
              className="h-10 pl-9"
            />
          </div>
          <Button type="submit" disabled={state.kind === "loading"} className="h-10 sm:w-32">
            {state.kind === "loading" ? "Looking up…" : "Look up"}
          </Button>
        </div>
        {invalid ? (
          <p id="customer-email-error" className="text-xs text-danger">
            Enter a valid email address
          </p>
        ) : null}
      </form>

      {state.kind === "idle" ? <IdleNote /> : null}
      {state.kind === "loading" ? <LookupSkeleton /> : null}
      {state.kind === "error" ? <LookupError state={state} /> : null}
      {state.kind === "done" && state.record ? (
        <Result record={state.record} loadedAt={state.loadedAt} />
      ) : null}
      {state.kind === "done" && !state.record ? <NoRecords email={state.email} /> : null}
    </div>
  );
}

function IdleNote() {
  return (
    <p className="max-w-xl text-sm text-text-muted">
      Only warranties registered against your company appear here. Customers who bought from
      another manufacturer won&apos;t return a result.
    </p>
  );
}

function Result({ record, loadedAt }: { record: CustomerRecord; loadedAt: number }) {
  const { counts } = record;
  return (
    <>
      <section className="rounded-card border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-medium text-foreground">
              {record.name || "Warranty customer"}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
              <span className="truncate">{record.email}</span>
              {record.phone ? <span className="text-text-muted">{record.phone}</span> : null}
            </p>
          </div>
          {record.lastActivityAt ? (
            <p className="text-xs text-text-muted">
              Last activity {formatRelative(record.lastActivityAt, loadedAt)}
            </p>
          ) : null}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <Figure label="Warranties" value={counts.warranties} />
          <Figure label="Active" value={counts.active} lead />
          <Figure label="Expiring within 30 days" value={counts.expiringSoon} />
          <Figure label="Open claims" value={counts.openClaims} />
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Warranties"
          subtitle={
            counts.warranties === 1 ? "1 registered asset" : `${formatCount(counts.warranties)} registered assets`
          }
          className="lg:col-span-2"
        >
          {record.products.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-secondary">
              No warranties registered for this customer
            </p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {record.products.map((product) => (
                <li
                  key={product.id}
                  className="flex min-h-12 items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-variant/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">{product.name || "Unnamed asset"}</p>
                    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-text-muted">
                      {product.brand ? <span className="truncate">{product.brand}</span> : null}
                      {product.serialNumber ? <SerialTag>{product.serialNumber}</SerialTag> : null}
                      {!product.brand && !product.serialNumber ? <span>—</span> : null}
                    </p>
                  </div>
                  <WarrantyStatusBadge status={product.status} />
                  <span className="hidden w-[104px] shrink-0 text-right text-xs whitespace-nowrap nums text-text-muted sm:block">
                    {product.warrantyExpiry ? formatDate(product.warrantyExpiry) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Claims"
          subtitle={counts.claims === 1 ? "1 claim filed" : `${formatCount(counts.claims)} claims filed`}
        >
          {record.claims.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-secondary">No claims from this customer</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {record.claims.map((claim) => (
                <li
                  key={claim.id}
                  className="flex min-h-12 flex-col gap-1 rounded-md px-2 py-2 transition-colors hover:bg-surface-variant/50"
                >
                  <p className="truncate text-sm text-foreground">
                    {claim.productName || claim.issueCategory || "Claim"}
                  </p>
                  <div className="flex items-center gap-3">
                    <ClaimStatusBadge status={claim.status} />
                    <span className="ml-auto shrink-0 text-xs nums text-text-muted">
                      {formatRelative(claim.updatedAt || claim.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function Figure({ label, value, lead }: { label: string; value: number; lead?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd
        className={`type-figure mt-1 text-[36px] leading-none ${
          lead ? "text-primary" : "text-foreground"
        }`}
      >
        {formatCount(value)}
      </dd>
    </div>
  );
}

function NoRecords({ email }: { email: string }) {
  return (
    <div className="rounded-card border border-border bg-card p-8 text-center">
      <p className="text-foreground">No warranty records for {email}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
        Check the spelling, or confirm the customer registered the product with the email they gave
        you. Only warranties registered against your company appear here.
      </p>
    </div>
  );
}

function LookupError({ state }: { state: Extract<LoadState, { kind: "error" }> }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-border bg-card p-8 text-center">
      <AlertTriangle className="size-5 text-danger" aria-hidden />
      <p className="text-foreground">
        {state.notActive
          ? "Your company account can't run a lookup right now"
          : "Couldn't complete the lookup"}
      </p>
      <p className="max-w-md text-sm text-text-secondary">{state.message}</p>
    </div>
  );
}

function LookupSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Looking up customer">
      <Skeleton className="h-[164px] rounded-card" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[280px] rounded-card lg:col-span-2" />
        <Skeleton className="h-[280px] rounded-card" />
      </div>
    </div>
  );
}
