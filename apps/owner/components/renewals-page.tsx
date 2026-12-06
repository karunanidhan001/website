"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import { SerialTag } from "@warraunty/core/ui/serial-tag";
import { formatCount, formatDate, formatInrCompact } from "@warraunty/core/format";
import {
  findNode,
  locationOf,
  RENEWAL_BUCKET_LABEL,
  renewalBuckets,
  summarize,
  type EquipmentNode,
} from "@warraunty/core/equipment";
import { useEquipment } from "@/lib/equipment-data";
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeading } from "@/components/blocks";
import { ItemSheet } from "@/components/item-sheet";

/**
 * The worklist: what has lapsed and what lapses in the next 90 days, soonest
 * first, in the buckets procurement plans in. Each row says where the part is,
 * because "Feed Pump 1" means nothing without the unit it's bolted into.
 */
export function RenewalsPage() {
  const { state, roots, reload } = useEquipment();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const buckets = useMemo(() => renewalBuckets(roots), [roots]);
  const summary = useMemo(() => summarize(roots), [roots]);

  if (state.kind === "loading") return <LoadingBlock label="Loading renewals" />;
  if (state.kind === "error") return <ErrorBlock message={state.message} onRetry={reload} />;
  if (summary.covers === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeading title="Renewals" />
        <EmptyBlock />
      </div>
    );
  }

  const upcoming = buckets.filter((group) => group.bucket !== "expired").flatMap((group) => group.items);
  const lapsed = buckets.find((group) => group.bucket === "expired")?.items ?? [];
  const sum = (items: EquipmentNode[]) => items.reduce((total, node) => total + node.cost, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Renewals"
        lead={
          <p>
            {upcoming.length === 0
              ? "Nothing lapses in the next 90 days."
              : `${formatCount(upcoming.length)} ${upcoming.length === 1 ? "warranty lapses" : "warranties lapse"} in the next 90 days, on ${formatInrCompact(sum(upcoming))} of equipment.`}
            {lapsed.length > 0 ? (
              <>
                {" "}
                {formatCount(lapsed.length)} lapsed this past year and {lapsed.length === 1 ? "is" : "are"} running without cover.
              </>
            ) : null}
          </p>
        }
        detail="Soonest first. Each row says which machine the part sits in."
      />

      {buckets.length > 0 ? (
        // One surface, split by time: the buckets are a sequence, so they read
        // top to bottom as headed groups rather than as separate cards.
        <div className="rounded-card border border-border bg-card px-3 sm:px-5">
          {buckets.map((group) => (
            <section
              key={group.bucket}
              className="border-b border-border py-4 last:border-b-0"
              aria-labelledby={`bucket-${group.bucket}`}
            >
              <header className="mb-1 flex items-baseline justify-between gap-4 px-2">
                <h2
                  id={`bucket-${group.bucket}`}
                  className={cn("text-base font-medium", group.bucket === "expired" ? "text-danger" : "text-foreground")}
                >
                  {RENEWAL_BUCKET_LABEL[group.bucket]}
                </h2>
                <span className="text-sm nums text-text-muted">
                  {formatCount(group.items.length)} {group.items.length === 1 ? "warranty" : "warranties"}, {formatInrCompact(sum(group.items))}
                </span>
              </header>
              <ul role="list" className="flex flex-col">
                {group.items.map((node) => (
                  <li key={node.product.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(node.product.id)}
                      className="flex min-h-14 w-full items-center gap-4 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-surface-variant/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-foreground">{node.product.name || "Unnamed"}</span>
                        <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                          <span className="truncate">{locationOf(node) || "Not inside a machine"}</span>
                          {node.product.serialNumber ? (
                            <span className="hidden sm:inline">
                              <SerialTag>{node.product.serialNumber}</SerialTag>
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="hidden w-40 shrink-0 truncate text-xs text-text-secondary md:block">
                        {(node.product.seller || node.product.brand || "").replace(/\s+/g, " ")}
                      </span>
                      <span className="hidden w-20 shrink-0 text-right text-xs nums text-text-secondary sm:block">
                        {node.cost ? formatInrCompact(node.cost) : "—"}
                      </span>
                      <span className="w-[118px] shrink-0 text-right sm:w-[150px]">
                        <span
                          className={cn(
                            "block text-sm nums sm:whitespace-nowrap",
                            node.status === "EXPIRED" ? "text-danger" : node.status === "EXPIRING_SOON" ? "text-warning" : "text-foreground",
                          )}
                        >
                          {node.remaining}
                        </span>
                        <span className="mt-0.5 block text-xs nums whitespace-nowrap text-text-muted">
                          {formatDate(node.product.warrantyExpiry)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <p className="text-xs text-text-muted">Warranties that lapsed more than a year ago aren&apos;t listed</p>

      <ItemSheet
        node={selectedId ? findNode(roots, selectedId) : null}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onSelect={setSelectedId}
      />
    </div>
  );
}
