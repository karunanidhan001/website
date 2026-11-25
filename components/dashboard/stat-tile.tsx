import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";

interface StatTileProps {
  label: string;
  value: string;
  /** One short line of context under the value, e.g. "12 expiring in 30 days". */
  detail?: React.ReactNode;
  icon: LucideIcon;
  href?: string;
}

export function StatTile({ label, value, detail, icon: Icon, href }: StatTileProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-full bg-surface-variant text-muted-foreground transition-colors group-hover:text-foreground">
          {href ? <ArrowUpRight className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
      {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </>
  );

  const className =
    "group flex flex-col rounded-card border border-border bg-card p-5 transition-colors";

  if (href) {
    return (
      <Link
        href={href}
        className={`${className} outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring`}
      >
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}
