import { formatCount, formatPercent } from "@warraunty/core/format";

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
  /** The one row that carries the accent. Defaults to the largest. */
  accentKey?: string;
  emptyText: string;
}

/**
 * Magnitude per category -> horizontal bars, rows drawn in the order given
 * (callers pass natural order, e.g. workflow stages, or largest-first). Only
 * the row that matters carries the accent; the rest are a neutral step, so the
 * eye lands on one thing. Value sits at the bar tip; a visually hidden table
 * carries the same data.
 */
export function RankedBars({ rows, caption, total, accentKey, emptyText }: RankedBarsProps) {
  const denominator = total ?? rows.reduce((sum, row) => sum + row.count, 0);
  if (rows.length === 0 || denominator === 0) {
    return <p className="py-6 text-center text-sm text-text-secondary">{emptyText}</p>;
  }
  const max = Math.max(1, ...rows.map((row) => row.count));
  const leadKey =
    accentKey ?? rows.reduce((lead, row) => (row.count > lead.count ? row : lead), rows[0]).key;

  return (
    <>
      <ul className="flex flex-col gap-3.5" aria-hidden>
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-3 text-sm"
            title={`${row.label}: ${formatCount(row.count)} (${formatPercent(row.count, denominator)})`}
          >
            <span className="truncate text-text-secondary">{row.label}</span>
            <div className="flex min-w-0 items-center gap-2">
              {row.count > 0 ? (
                <div
                  className={`h-3 shrink-0 rounded-r-[4px] ${row.key === leadKey ? "bg-primary" : "bg-chart-2"}`}
                  style={{ width: `calc((100% - 3rem) * ${Math.max(row.count / max, 0.02)})` }}
                />
              ) : null}
              <span className="nums text-foreground">{formatCount(row.count)}</span>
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
