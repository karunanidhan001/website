"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WARRANTY_STATUS_LABEL } from "@/components/portal/status-badge";
import { formatCount, formatPercent } from "@/lib/format";
import type { EnterpriseStats, WarrantyStatus } from "@/lib/types";

// Fill + the ink for a label printed inside it (white, except near-black on warning).
const PART_STYLE: Record<WarrantyStatus, { fill: string; ink: string }> = {
  ACTIVE: { fill: "bg-viz-good", ink: "text-white" },
  EXPIRING_SOON: { fill: "bg-viz-warning", ink: "text-[#0b0b0b]" },
  EXPIRED: { fill: "bg-viz-critical", ink: "text-white" },
  UNKNOWN: { fill: "bg-viz-neutral", ink: "text-white" },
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
    return <p className="py-6 text-center text-sm text-muted-foreground">No assets registered yet.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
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
                  className={`flex h-full min-w-[4px] items-center rounded-[4px] px-2 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring ${style.fill} ${style.ink}`}
                  style={{ flexGrow: part.count, flexBasis: 0 }}
                >
                  {share >= MIN_LABEL_SHARE ? formatPercent(part.count, total) : null}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {WARRANTY_STATUS_LABEL[part.status]} · {formatCount(part.count)} assets (
                {formatPercent(part.count, total)})
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>

      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {parts.map((part) => (
          <li key={part.status} className="flex items-center gap-2">
            <span className={`size-2.5 shrink-0 rounded-[3px] ${PART_STYLE[part.status].fill}`} aria-hidden />
            <span className="truncate text-muted-foreground">{WARRANTY_STATUS_LABEL[part.status]}</span>
            <span className="ml-auto tabular-nums text-foreground">{formatCount(part.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
