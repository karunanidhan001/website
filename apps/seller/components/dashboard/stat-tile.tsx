import Link from "next/link";

interface StatTileProps {
  label: string;
  value: string;
  /** One short line of context under the value, e.g. "12 expiring in 30 days". */
  detail?: React.ReactNode;
  href?: string;
  /** Marks the one figure on the screen that carries the accent. */
  lead?: boolean;
}

/**
 * A stat card is a number: its label, the figure and what it compares to.
 * No icon, no sparkline, no mini bar — those read as decoration and compete
 * with the chart that is supposed to lead the screen.
 */
export function StatTile({ label, value, detail, href, lead }: StatTileProps) {
  const body = (
    <>
      <span className="text-sm text-text-secondary">{label}</span>
      <p
        className={`type-figure mt-2 text-[36px] leading-none ${
          lead ? "text-primary" : "text-foreground"
        }`}
      >
        {value}
      </p>
      {detail ? <p className="mt-2 text-xs text-text-muted">{detail}</p> : null}
    </>
  );

  const className = "flex flex-col rounded-card border border-border bg-card p-5 transition-colors";

  if (href) {
    return (
      <Link
        href={href}
        className={`${className} outline-none hover:bg-surface-variant focus-visible:ring-2 focus-visible:ring-ring`}
      >
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}
