"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";
import { Button } from "@warraunty/core/ui/button";
import { formatCount, formatInrCompact } from "@warraunty/core/format";
import {
  attentionList,
  filterTree,
  findNode,
  flatten,
  lapseInWords,
  matchesQuery,
  needsAttention,
  summarize,
  type EquipmentNode,
} from "@warraunty/core/equipment";
import { useEquipment } from "@/lib/equipment-data";
import {
  AttentionSentence,
  EmptyBlock,
  ErrorBlock,
  FlatHint,
  ItemLink,
  LoadingBlock,
  PageHeading,
} from "@/components/blocks";
import { EquipmentTree } from "@/components/equipment-tree";
import { ItemSheet } from "@/components/item-sheet";

type View = "all" | "attention";

/** Open the top two levels: each plant and the machines in it. Deeper parts stay folded. */
function defaultExpanded(roots: EquipmentNode[]): Set<string> {
  return new Set(
    flatten(roots)
      .filter((node) => node.depth <= 1 && node.children.length > 0)
      .map((node) => node.product.id),
  );
}

export function EquipmentPage() {
  const { state, roots, flat, reload } = useEquipment();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // null = "not touched yet", so the default follows the data when it loads.
  const [expandedOverride, setExpandedOverride] = useState<Set<string> | null>(null);

  const summary = useMemo(() => summarize(roots), [roots]);
  const filtering = query.trim() !== "" || view === "attention";
  const visible = useMemo(() => {
    let tree = roots;
    if (view === "attention") tree = filterTree(tree, needsAttention);
    if (query.trim()) tree = filterTree(tree, (node) => matchesQuery(node, query));
    return tree;
  }, [roots, view, query]);

  // While filtering, everything that survived is shown open — the point of a
  // search is to see the match, not to hunt for it.
  const expanded = useMemo(() => {
    if (filtering) return new Set(flatten(visible).map((node) => node.product.id));
    return expandedOverride ?? defaultExpanded(roots);
  }, [filtering, visible, expandedOverride, roots]);

  const toggle = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedOverride(next);
  };
  const allIds = useMemo(
    () => flatten(roots).filter((node) => node.children.length > 0).map((node) => node.product.id),
    [roots],
  );
  const allOpen = allIds.every((id) => expanded.has(id));

  const selected = selectedId ? findNode(roots, selectedId) : null;
  const attention = useMemo(() => attentionList(roots), [roots]);
  // When nothing needs doing, say what's next instead.
  const nextUp = useMemo(
    () =>
      flatten(roots)
        .filter((node) => !node.isGroup && node.daysLeft !== null && node.daysLeft > 0)
        .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))[0],
    [roots],
  );

  if (state.kind === "loading") return <LoadingBlock label="Loading your equipment" />;
  if (state.kind === "error") return <ErrorBlock message={state.message} onRetry={reload} />;

  return (
    <div className="flex flex-col gap-6">
      {summary.covers === 0 && roots.length === 0 ? (
        <>
          <PageHeading title="Your equipment" />
          <EmptyBlock />
        </>
      ) : (
        <>
          <PageHeading
            title="Your equipment"
            lead={
              attention.length > 0 ? (
                <AttentionSentence items={attention} onSelect={setSelectedId} />
              ) : nextUp ? (
                <p>
                  Nothing needs renewing this month. Next up: <ItemLink node={nextUp} onSelect={setSelectedId} />{" "}
                  {lapseInWords(nextUp.daysLeft)}.
                </p>
              ) : (
                <p>Nothing needs renewing.</p>
              )
            }
            detail={`${formatCount(summary.covers)} ${summary.covers === 1 ? "warranty" : "warranties"} on ${formatInrCompact(summary.value)} of equipment, grouped by the machine each one covers`}
          />

          {flat ? <FlatHint /> : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative sm:w-80">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, brand, serial, vendor"
                aria-label="Search equipment"
                className="h-9 w-full rounded-input border border-border bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              />
            </div>
            <div role="group" aria-label="Show" className="flex rounded-button border border-border bg-card p-0.5">
              {(
                [
                  ["all", "Everything"],
                  ["attention", "Needs attention"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setView(value)}
                  aria-pressed={view === value}
                  className={cn(
                    "rounded-[8px] px-3 py-1.5 text-sm transition-colors",
                    view === value ? "bg-surface-variant text-foreground" : "text-text-secondary hover:text-foreground",
                  )}
                >
                  {label}
                  {value === "attention" ? (
                    <span className="ml-1.5 text-text-muted nums">
                      {summary.counts.EXPIRED + summary.counts.EXPIRING_SOON}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            {!filtering && allIds.length > 0 ? (
              <Button
                variant="ghost"
                className="self-start sm:ml-auto sm:self-auto"
                onClick={() => setExpandedOverride(allOpen ? new Set() : new Set(allIds))}
              >
                {allOpen ? "Collapse all" : "Expand all"}
              </Button>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <p className="rounded-card border border-border bg-card px-5 py-6 text-sm text-text-secondary">
              {view === "attention" && !query.trim()
                ? "Nothing needs attention: every warranty is current."
                : `Nothing matches “${query.trim()}”. Try a name, brand, serial number or vendor.`}
            </p>
          ) : (
            <EquipmentTree roots={visible} expanded={expanded} onToggle={toggle} onSelect={setSelectedId} />
          )}
        </>
      )}

      <ItemSheet node={selected} onOpenChange={(open) => !open && setSelectedId(null)} onSelect={setSelectedId} />
    </div>
  );
}
