"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCount, formatMonthKey } from "@/lib/format";

interface ClaimsTrendProps {
  trend: { month: string; count: number }[];
}

const PLOT_HEIGHT = 140; // px

/**
 * Change over time, single series, 6 discrete months -> columns. One hue, no
 * legend (the panel title names the series). Columns <= 24px with 4px rounded
 * caps, value on the cap, hairline baseline, per-column hover tooltip with a
 * hit target the full height of the slot.
 */
export function ClaimsTrend({ trend }: ClaimsTrendProps) {
  if (trend.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No claim history yet.</p>;
  }

  const max = Math.max(1, ...trend.map((point) => point.count));
  const lastIndex = trend.length - 1;

  return (
    <>
      <div aria-hidden>
        <div className="flex items-end border-b border-border" style={{ height: PLOT_HEIGHT + 20 }}>
          {trend.map((point, index) => {
            const { long } = formatMonthKey(point.month);
            const height = point.count === 0 ? 0 : Math.max((point.count / max) * PLOT_HEIGHT, 3);
            const isCurrent = index === lastIndex;
            return (
              <Tooltip key={point.month}>
                <TooltipTrigger asChild>
                  <div className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-t-md hover:bg-surface-variant/40">
                    <span className="text-xs tabular-nums text-muted-foreground group-hover:text-foreground">
                      {formatCount(point.count)}
                    </span>
                    <div
                      className={`w-full max-w-6 rounded-t-[4px] ${isCurrent ? "bg-primary" : "bg-primary/55"}`}
                      style={{ height }}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {long}: {formatCount(point.count)} {point.count === 1 ? "claim" : "claims"}
                  {isCurrent ? " (so far)" : ""}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        <div className="mt-2 flex">
          {trend.map((point) => (
            <span key={point.month} className="flex-1 text-center text-xs text-muted-foreground">
              {formatMonthKey(point.month).short}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Claims per month, last {trend.length} months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Claims</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((point) => (
            <tr key={point.month}>
              <th scope="row">{formatMonthKey(point.month).long}</th>
              <td>{point.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
