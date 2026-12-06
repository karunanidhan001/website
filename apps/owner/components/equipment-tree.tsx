"use client";

import { ChevronRight, Layers } from "lucide-react";
import { cn } from "cn";
import { SerialTag } from "@warraunty/core/ui/serial-tag";
import { WarrantyStatusBadge } from "@warraunty/core/ui/status-badge";
import { formatDate } from "@warraunty/core/format";
import type { EquipmentNode } from "@warraunty/core/equipment";

/**
 * Machine in a machine. Each top-level machine is its own card; inside it,
 * every level is indented under the one that holds it, with a hairline guide.
 *
 * The right-hand column always answers "when do I have to act": a product's own
 * time left, or — for a level that only groups — the soonest lapse beneath it.
 */
export function EquipmentTree({
  roots,
  expanded,
  onToggle,
  onSelect,
}: {
  roots: EquipmentNode[];
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const machines = roots.filter((node) => node.children.length > 0 || node.isGroup);
  const loose = roots.filter((node) => node.children.length === 0 && !node.isGroup);

  return (
    <div className="flex flex-col gap-3">
      {machines.map((node) => (
        <section key={node.product.id} className="rounded-card border border-border bg-card px-2 py-1 sm:px-3">
          <ul role="list">
            <Row node={node} expanded={expanded} onToggle={onToggle} onSelect={onSelect} />
          </ul>
        </section>
      ))}
      {loose.length > 0 ? (
        <section className="rounded-card border border-border bg-card px-2 py-1 sm:px-3" aria-labelledby="loose-heading">
          <h2 id="loose-heading" className="px-2 pt-3 pb-1 text-sm text-text-secondary">
            Not inside a machine
          </h2>
          <ul role="list">
            {loose.map((node) => (
              <Row key={node.product.id} node={node} expanded={expanded} onToggle={onToggle} onSelect={onSelect} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Row({
  node,
  expanded,
  onToggle,
  onSelect,
}: {
  node: EquipmentNode;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const { product } = node;
  const id = product.id;
  const hasChildren = node.children.length > 0;
  const open = hasChildren && expanded.has(id);
  const childListId = `children-${id}`;
  const isMachine = hasChildren || node.isGroup;
  const next = node.rollup.next;
  const attention = node.rollup.counts.EXPIRED + node.rollup.counts.EXPIRING_SOON;

  return (
    <li className="border-b border-border/70 last:border-b-0 [li_li_&]:border-b-0">
      <div className="flex min-h-14 items-center gap-1">
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(id)}
            aria-expanded={open}
            aria-controls={childListId}
            aria-label={`${open ? "Collapse" : "Expand"} ${product.name || "machine"}`}
            className="grid size-8 shrink-0 place-items-center rounded-button text-text-muted transition-colors hover:bg-surface-variant hover:text-foreground"
          >
            <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} aria-hidden />
          </button>
        ) : (
          <span className="size-8 shrink-0" aria-hidden />
        )}

        <button
          type="button"
          onClick={() => onSelect(id)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-button px-2 py-2 text-left transition-colors hover:bg-surface-variant/50"
        >
          <span className="min-w-0 flex-1">
            <span className={cn("flex items-center gap-2 text-sm text-foreground", isMachine && "font-medium")}>
              {node.isGroup ? <Layers className="size-3.5 shrink-0 text-text-muted" aria-hidden /> : null}
              {/* Two lines on a phone, where three levels of indent leave little room. */}
              <span className="line-clamp-2 break-words sm:line-clamp-1">{product.name || "Unnamed"}</span>
            </span>
            <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              {isMachine ? (
                <span>
                  {node.rollup.covers} {node.rollup.covers === 1 ? "warranty" : "warranties"}
                  {attention > 0 ? (
                    <>
                      , <span className="text-warning">{attention} {attention === 1 ? "needs" : "need"} attention</span>
                    </>
                  ) : null}
                </span>
              ) : null}
              {!node.isGroup && product.brand ? <span className="truncate">{product.brand}</span> : null}
              {!node.isGroup && product.modelNumber ? <span className="hidden truncate sm:inline">{product.modelNumber}</span> : null}
              {!node.isGroup && product.serialNumber ? (
                <span className="hidden sm:inline">
                  <SerialTag>{product.serialNumber}</SerialTag>
                </span>
              ) : null}
            </span>
          </span>

          {node.isGroup ? null : (
            <span className="hidden shrink-0 sm:block">
              <WarrantyStatusBadge status={node.status} />
            </span>
          )}

          <span className="w-[118px] shrink-0 text-right sm:w-[150px]">
            {node.isGroup ? (
              next ? (
                <>
                  <span className="block text-sm nums whitespace-nowrap text-foreground">
                    {next.daysLeft === 0 ? "next lapses today" : `next in ${next.remaining.replace(/ left$/, "")}`}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-text-muted">{next.product.name}</span>
                </>
              ) : (
                <span className="block text-sm text-text-muted">nothing pending</span>
              )
            ) : (
              <>
                <span
                  className={cn(
                    "block text-sm nums sm:whitespace-nowrap",
                    node.status === "EXPIRED" ? "text-danger" : node.status === "EXPIRING_SOON" ? "text-warning" : "text-foreground",
                  )}
                >
                  {node.remaining}
                </span>
                <span className="mt-0.5 block text-xs nums whitespace-nowrap text-text-muted">
                  {product.warrantyExpiry ? formatDate(product.warrantyExpiry) : "—"}
                </span>
              </>
            )}
          </span>
        </button>
      </div>

      {open ? (
        <ul id={childListId} role="list" className="mb-2 ml-3 border-l border-border pl-1 sm:ml-[1.125rem] sm:pl-3">
          {node.children.map((child) => (
            <Row key={child.product.id} node={child} expanded={expanded} onToggle={onToggle} onSelect={onSelect} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
