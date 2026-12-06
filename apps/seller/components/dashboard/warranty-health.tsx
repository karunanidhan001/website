"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@warraunty/core/ui/tooltip";
import { WARRANTY_STATUS_LABEL } from "@warraunty/core/ui/status-badge";
import { formatCount, formatPercent } from "@warraunty/core/format";
import type { EnterpriseStats, WarrantyStatus } from "@warraunty/core/types";

// Fill + the ink for a share printed inside it. Each ink pairs with its fill
// per mode (see --viz-*-ink in globals.css) and clears 4.5:1 on it.
const PART_STYLE: Record<WarrantyStatus, { fill: string; ink: string }> = {
  ACTIVE: { fill: "bg-viz-good", ink: "text-viz-good-ink" },
  EXPIRING_SOON: { fill: "bg-viz-warning", ink: "text-viz-warning-ink" },
  EXPIRED: { fill: "bg-viz-critical", ink: "text-viz-critical-ink" },
  UNKNOWN: { fill: "bg-viz-neutral", ink: "text-viz-neutral-ink" },
};

// Below this share a block is too narrow to print its % inside.
const MIN_LABEL_SHARE = 0.09;

/**
 * One whole (all registered assets) split into <= 4 parts, read at a glance ->
 * tall segmented bar: 28px, 4px corners, 2px surface gaps, share printed inside
 * where it fits, legend names the parts in block order with counts.
 */
export function WarrantyHealth({ stats }: { stats: EnterpriseStats }) {
  const total = stats.registeredProducts;
  const active = stats.activeWarranties ?? 0;
  const expiring = stats.expiringSoon ?? 0;
  const expired = stats.expiredWarranties ?? 0;
  const parts: { status: WarrantyStatus; count: number }[] = [
    { status: "ACTIVE", count: active },
    { status: "EXPIRING_SOON", count: expiring },
    { status: "EXPIRED", count: expired },
    { status: "UNKNOWN", count: Math.max(0, total - active - expiring - expired) },
  ];
  const visible = parts.filter((part) => part.count > 0);

  if (total === 0) {
    return <p className="py-6 text-center text-sm text-text-secondary">No assets registered yet.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        className="flex h-7 w-full gap-[2px]"
        role="img"
        aria-label={`Warranty health of ${total} assets: ${parts
          .map((part) => `${WARRANTY_STATUS_LABEL[part.status]} ${part.count}`)
          .join(", ")}`}
      >
        {visible.map((part) => {
          const share = part.count / total;
          const style = PART_STYLE[part.status];
          return (
            <Tooltip key={part.status}>
              <TooltipTrigger asChild>
                <div
                  tabIndex={0}
                  aria-label={`${WARRANTY_STATUS_LABEL[part.status]}: ${part.count} (${formatPercent(part.count, total)})`}
                  className={`flex h-full min-w-[4px] items-center rounded-[4px] px-2 text-xs font-medium nums outline-none focus-visible:ring-2 focus-visible:ring-ring ${style.fill} ${style.ink}`}
                  style={{ flexGrow: part.count, flexBasis: 0 }}
                >
                  {share >= MIN_LABEL_SHARE ? formatPercent(part.count, total) : null}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {WARRANTY_STATUS_LABEL[part.status]}: {formatCount(part.count)} assets (
                {formatPercent(part.count, total)})
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>

      <ul className="flex flex-col gap-3 text-sm">
        {parts.map((part) => (
          <li key={part.status} className="flex items-center gap-2.5">
            <span className={`size-2.5 shrink-0 rounded-[3px] ${PART_STYLE[part.status].fill}`} aria-hidden />
            <span className="truncate text-text-secondary">{WARRANTY_STATUS_LABEL[part.status]}</span>
            <span className="ml-auto nums text-foreground">{formatCount(part.count)}</span>
            <span className="w-11 shrink-0 text-right text-xs nums text-text-muted">
              {formatPercent(part.count, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
