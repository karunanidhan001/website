import { formatCount, formatPercent } from "@/lib/format";

export interface RankedBarRow {
  key: string;
  label: string;
  count: number;
}

interface RankedBarsProps {
  rows: RankedBarRow[];
  /** Accessible caption for the table view. */
  caption: string;
  /** Denominator for the share shown in hover + table. Defaults to the sum of rows. */
  total?: number;
  emptyText: string;
}

/**
 * Magnitude per category -> horizontal bars, one hue, rows drawn in the order
 * given (callers pass natural order, e.g. workflow stages, or largest-first).
 * Value sits at the bar tip; a visually hidden table carries the same data.
 */
export function RankedBars({ rows, caption, total, emptyText }: RankedBarsProps) {
  const denominator = total ?? rows.reduce((sum, row) => sum + row.count, 0);
  if (rows.length === 0 || denominator === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  const max = Math.max(1, ...rows.map((row) => row.count));

  return (
    <>
      <ul className="flex flex-col gap-3" aria-hidden>
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-3 text-sm"
            title={`${row.label}: ${formatCount(row.count)} (${formatPercent(row.count, denominator)})`}
          >
            <span className="truncate text-muted-foreground">{row.label}</span>
            <div className="flex min-w-0 items-center gap-2">
              {row.count > 0 ? (
                <div
                  className="h-3 shrink-0 rounded-r-[4px] bg-primary"
                  style={{ width: `calc((100% - 3rem) * ${Math.max(row.count / max, 0.02)})` }}
                />
              ) : null}
              <span className="tabular-nums text-foreground">{formatCount(row.count)}</span>
            </div>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Count</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{row.count}</td>
              <td>{formatPercent(row.count, denominator)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
