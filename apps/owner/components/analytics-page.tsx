"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@warraunty/core/ui/tooltip";
import { formatCount, formatInrCompact, formatMonthKey } from "@warraunty/core/format";
import {
  coversByVendor,
  findNode,
  lapseInWords,
  lapsesByMonth,
  locationOf,
  machinesOf,
  summarize,
  type EquipmentNode,
} from "@warraunty/core/equipment";
import { useEquipment } from "@/lib/equipment-data";
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeading } from "@/components/blocks";
import { ItemSheet } from "@/components/item-sheet";

const PLOT_HEIGHT = 200;
/** The renewal window. Months that start inside it carry the accent. */
const WINDOW_MONTHS = 3;

export function AnalyticsPage() {
  const { state, roots, reload } = useEquipment();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const loadedAt = state.kind === "ready" ? state.loadedAt : 0;
  const months = useMemo(() => lapsesByMonth(roots, loadedAt), [roots, loadedAt]);
  const allVendors = useMemo(() => coversByVendor(roots), [roots]);
  const vendors = allVendors.slice(0, 8);
  const vendorCount = allVendors.length;
  const summary = useMemo(() => summarize(roots), [roots]);

  if (state.kind === "loading") return <LoadingBlock label="Loading analytics" />;
  if (state.kind === "error") return <ErrorBlock message={state.message} onRetry={reload} />;
  if (summary.covers === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeading title="Analytics" />
        <EmptyBlock />
      </div>
    );
  }

  const yearCount = months.reduce((total, month) => total + month.count, 0);
  const yearValue = months.reduce((total, month) => total + month.value, 0);
  const coveredShare = summary.covers ? Math.round((summary.counts.ACTIVE / summary.covers) * 100) : 0;
  const busiest = [...months].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Analytics"
        lead={
          <p>
            {yearCount === 0
              ? "Nothing lapses in the next 12 months."
              : `${formatCount(yearCount)} ${yearCount === 1 ? "warranty lapses" : "warranties lapse"} in the next 12 months, on ${formatInrCompact(yearValue)} of equipment.`}
            {busiest && busiest.count > 1 ? ` ${formatMonthKey(busiest.key).long} is the busiest, with ${formatCount(busiest.count)}.` : null}
          </p>
        }
        detail={`${coveredShare}% of your ${formatCount(summary.covers)} warranties are current, held with ${formatCount(vendorCount)} ${vendorCount === 1 ? "vendor" : "vendors"}.`}
      />

      {/* The one chart that leads this screen. */}
      <section className="rounded-card border border-border bg-card p-5" aria-labelledby="lapses-heading">
        <header className="mb-5">
          <h2 id="lapses-heading" className="text-sm font-medium text-foreground">
            Warranties lapsing each month
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            The next 12 months. The first {WINDOW_MONTHS}, highlighted, are your renewal window.
          </p>
        </header>
        <LapseColumns months={months} />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-card border border-border bg-card p-5 lg:col-span-3" aria-labelledby="machines-heading">
          <h2 id="machines-heading" className="text-sm font-medium text-foreground">
            By machine
          </h2>
          <p className="mt-1 text-xs text-text-muted">Most urgent first</p>
          <MachineList roots={roots} onSelect={setSelectedId} />
        </section>
        <section className="rounded-card border border-border bg-card p-5 lg:col-span-2" aria-labelledby="vendors-heading">
          <h2 id="vendors-heading" className="text-sm font-medium text-foreground">
            By vendor
          </h2>
          <p className="mt-1 text-xs text-text-muted">Who you depend on most</p>
          <ul role="list" className="mt-3 flex flex-col">
            {vendors.map((vendor) => (
              <li key={vendor.vendor} className="flex min-h-12 items-center gap-3 border-b border-border/70 py-2 last:border-b-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">{vendor.vendor}</span>
                  <span className="mt-0.5 block text-xs text-text-muted">
                    {vendor.lapsed > 0 ? (
                      <span className="text-danger">{vendor.lapsed} lapsed</span>
                    ) : null}
                    {vendor.lapsed > 0 && vendor.next ? ", " : null}
                    {vendor.next
                      ? `${vendor.lapsed > 0 ? "next" : "Next"} ${lapseInWords(vendor.next.daysLeft).replace(/^lapses/, "lapse")}`
                      : vendor.lapsed > 0
                        ? null
                        : "Nothing pending"}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm nums text-foreground">{formatCount(vendor.count)}</span>
                  <span className="mt-0.5 block text-xs nums text-text-muted">{formatInrCompact(vendor.value)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ItemSheet
        node={selectedId ? findNode(roots, selectedId) : null}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onSelect={setSelectedId}
      />
    </div>
  );
}

/**
 * Change over time, one series, 12 discrete months → columns. One hue: the
 * months inside the renewal window carry the accent, later ones step back to
 * the neutral ramp — the subtitle says so, so colour never carries it alone.
 * Every column has a full-height hover/focus target and a tooltip; a hidden
 * table carries the same numbers for screen readers.
 */
function LapseColumns({ months }: { months: { key: string; count: number; value: number }[] }) {
  const max = Math.max(1, ...months.map((month) => month.count));
  return (
    <>
      <div aria-hidden>
        <div className="flex items-end gap-1 border-b border-border" style={{ height: PLOT_HEIGHT + 22 }}>
          {months.map((month, index) => {
            const { long } = formatMonthKey(month.key);
            const height = month.count === 0 ? 0 : Math.max((month.count / max) * PLOT_HEIGHT, 4);
            const inWindow = index < WINDOW_MONTHS;
            return (
              <Tooltip key={month.key}>
                <TooltipTrigger asChild>
                  <div
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-t-md hover:bg-surface-variant/40"
                  >
                    {month.count > 0 ? (
                      <span className={cn("type-figure text-sm group-hover:text-foreground", inWindow ? "text-foreground" : "text-text-muted")}>
                        {formatCount(month.count)}
                      </span>
                    ) : null}
                    <div
                      className={cn("w-full max-w-7 rounded-t-[4px]", inWindow ? "bg-primary" : "bg-chart-2")}
                      style={{ height }}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {long}: {month.count === 0 ? "nothing lapses" : `${formatCount(month.count)} ${month.count === 1 ? "warranty lapses" : "warranties lapse"}`}
                  {month.value > 0 ? `, ${formatInrCompact(month.value)}` : ""}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        <div className="mt-2 flex gap-1">
          {months.map((month) => (
            <span key={month.key} className="flex-1 text-center text-xs text-text-muted">
              {formatMonthKey(month.key).short}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Warranties lapsing each month, next 12 months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Warranties lapsing</th>
            <th scope="col">Equipment value</th>
          </tr>
        </thead>
        <tbody>
          {months.map((month) => (
            <tr key={month.key}>
              <th scope="row">{formatMonthKey(month.key).long}</th>
              <td>{month.count}</td>
              <td>{formatInrCompact(month.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/**
 * A ranked list, not a second chart: each machine's state in words and figures.
 * Grouping levels are looked through, so a plant shows the units inside it.
 */
function MachineList({ roots, onSelect }: { roots: EquipmentNode[]; onSelect: (id: string) => void }) {
  return (
    <ul role="list" className="mt-3 flex flex-col">
      {machinesOf(roots).map((node) => {
        const { counts, covers, next, value } = node.rollup;
        const where = locationOf(node);
        return (
          <li key={node.product.id} className="border-b border-border/70 last:border-b-0">
            <button
              type="button"
              onClick={() => onSelect(node.product.id)}
              className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-4 rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-variant/50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-foreground">{node.product.name || "Unnamed"}</span>
                <span className="mt-0.5 block text-xs text-text-muted">
                  {where ? <span className="hidden sm:inline">In {where}, </span> : null}
                  {formatCount(covers)} {covers === 1 ? "warranty" : "warranties"}
                  {counts.EXPIRING_SOON > 0 ? <>, <span className="text-warning">{counts.EXPIRING_SOON} lapsing</span></> : null}
                  {counts.EXPIRED > 0 ? <>, <span className="text-danger">{counts.EXPIRED} lapsed</span></> : null}
                </span>
              </span>
              <span className="hidden w-20 shrink-0 text-right text-xs nums text-text-secondary sm:block">{formatInrCompact(value)}</span>
              <span className="w-32 shrink-0 text-right text-sm nums text-foreground">
                {next ? next.remaining : <span className="text-text-muted">nothing pending</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
