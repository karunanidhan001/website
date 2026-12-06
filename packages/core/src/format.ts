const compactNumber = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const fullNumber = new Intl.NumberFormat("en-IN");

// en-IN compact notation gives lakh/crore ("12.4L", "3.1Cr"), which is what
// Indian enterprise users expect for rupee amounts.
const compactInr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short" });
const monthYearLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });

/** 1,284 below 10,000; compact (12.9K / 1.2L) above. */
export function formatCount(value: number): string {
  return Math.abs(value) < 10_000 ? fullNumber.format(value) : compactNumber.format(value);
}

export function formatInrCompact(value: number): string {
  return compactInr.format(value);
}

function parseDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | undefined | null): string {
  const date = parseDate(value);
  return date ? shortDate.format(date) : "—";
}

/** "3h ago", "2d ago"; falls back to a short date past ~30 days. */
export function formatRelative(value: string | undefined | null, nowMs = Date.now()): string {
  const date = parseDate(value);
  if (!date) return "—";
  const diffMin = Math.round((nowMs - date.getTime()) / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay <= 30) return `${diffDay}d ago`;
  return shortDate.format(date);
}

/** "2026-07" -> { short: "Jul", long: "July 2026" } */
export function formatMonthKey(key: string): { short: string; long: string } {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return { short: key, long: key };
  const date = new Date(Date.UTC(year, month - 1, 1));
  return { short: monthLabel.format(date), long: monthYearLabel.format(date) };
}

export function formatPercent(part: number, whole: number): string {
  if (!whole) return "0%";
  const pct = (part / whole) * 100;
  return `${pct < 1 && pct > 0 ? "<1" : Math.round(pct)}%`;
}
