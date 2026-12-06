import type { Product, WarrantyStatus } from "./types";

/**
 * Machine-in-machine: the products a user saved in the app, arranged as the
 * tree the app recorded — a plant holds a sewage unit, the unit holds pumps, a
 * pump holds its motor.
 *
 * The API returns a flat list; each product may carry `parentId` (the product
 * it sits inside) and `kind: "GROUP"` (a level that exists only to group, with
 * no warranty of its own). Everything here is pure, so the tree, the roll-ups
 * and the renewal maths are tested without a browser (`equipment.test.ts`).
 */

export const WARRANTY_STATUSES: WarrantyStatus[] = ["ACTIVE", "EXPIRING_SOON", "EXPIRED", "UNKNOWN"];

/** Mirrors the Lambda's `warrantyStatus()`: 30 days is "expiring soon". */
export const EXPIRING_SOON_DAYS = 30;

const DAY = 86_400_000;

export interface EquipmentNode {
  product: Product;
  /** A grouping level ("Water Plant, Pune") — it holds things but has no cover itself. */
  isGroup: boolean;
  /** This product's own cover. Always UNKNOWN for a group. */
  status: WarrantyStatus;
  /** Whole days until this product's own cover lapses; negative once lapsed. */
  daysLeft: number | null;
  /** "3 months left", "18 days left", "expired 2 months ago". */
  remaining: string;
  cost: number;
  depth: number;
  /** Names of the machines above this one, outermost first. */
  path: string[];
  children: EquipmentNode[];
  /** Roll-ups over this node AND everything inside it. */
  rollup: Rollup;
}

export interface Rollup {
  /** The next cover to lapse anywhere in the subtree (already-lapsed ones excluded). */
  next: EquipmentNode | null;
  counts: Record<WarrantyStatus, number>;
  /** Products in the subtree that carry a cover of their own (groups excluded). */
  covers: number;
  value: number;
}

export function emptyCounts(): Record<WarrantyStatus, number> {
  return { ACTIVE: 0, EXPIRING_SOON: 0, EXPIRED: 0, UNKNOWN: 0 };
}

export function isGroupProduct(product: Product): boolean {
  return (product.kind ?? "").toUpperCase() === "GROUP";
}

function normalizeStatus(value: string | undefined): WarrantyStatus | null {
  const upper = (value ?? "").toUpperCase() as WarrantyStatus;
  return WARRANTY_STATUSES.includes(upper) ? upper : null;
}

/** Parses the formats the backend stores: ISO, yyyy/mm/dd and Indian dd/mm/yyyy. */
export function parseExpiry(value: string | undefined): Date | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  const parts = trimmed.split(/[/-]/);
  if (parts.length >= 3 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    const [a, b, c] = parts.map((part) => Number.parseInt(part, 10));
    // yyyy-mm-dd / yyyy/mm/dd, else day-first (how Indian invoices are written).
    const date = parts[0].length === 4 ? new Date(Date.UTC(a, b - 1, c)) : new Date(Date.UTC(c < 100 ? c + 2000 : c, b - 1, a));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function daysUntil(expiry: string | undefined, nowMs = Date.now()): number | null {
  const date = parseExpiry(expiry);
  if (!date) return null;
  return Math.ceil((date.getTime() - nowMs) / DAY);
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/**
 * Time remaining in the largest unit that still reads honestly: days up to ~6
 * weeks, then months, then years. A plant manager plans in quarters, not in
 * "there are 89 days".
 */
export function formatRemaining(days: number | null): string {
  if (days === null) return "no expiry on record";
  if (days < 0) {
    const past = Math.abs(days);
    if (past < 45) return `expired ${plural(past, "day")} ago`;
    const months = Math.round(past / 30.44);
    if (months < 24) return `expired ${plural(months, "month")} ago`;
    return `expired ${plural(Math.round(months / 12), "year")} ago`;
  }
  if (days === 0) return "expires today";
  if (days <= 45) return `${plural(days, "day")} left`;
  const months = Math.round(days / 30.44);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  // Whole years read as years ("1 year left", not "12 months left"); anything
  // else under two years stays in months, which is how a maintenance plan is written.
  if (rest === 0 && years >= 1) return `${plural(years, "year")} left`;
  if (months < 24) return `${plural(months, "month")} left`;
  return `${years} yr ${rest} mo left`;
}

/**
 * The same span as a verb phrase, for sentences: "lapses in 18 days",
 * "lapsed 2 months ago", "lapses today". Reads after a product's name.
 */
export function lapseInWords(days: number | null): string {
  if (days === null) return "has no expiry on record";
  if (days === 0) return "lapses today";
  const span = Math.abs(days);
  let words: string;
  if (span <= 45) words = plural(span, "day");
  else {
    const months = Math.round(span / 30.44);
    const years = Math.floor(months / 12);
    const rest = months % 12;
    if (months < 24 && !(rest === 0 && years >= 1)) words = plural(months, "month");
    else words = rest === 0 ? plural(years, "year") : `${plural(years, "year")} ${plural(rest, "month")}`;
  }
  return days < 0 ? `lapsed ${words} ago` : `lapses in ${words}`;
}

/**
 * The worklist behind each page's opening sentence: everything lapsing within
 * [EXPIRING_SOON_DAYS], soonest first, then what has already lapsed, most
 * recent first (the freshest lapse is the one most likely still renewable).
 */
export function attentionList(roots: EquipmentNode[]): EquipmentNode[] {
  const covers = flatten(roots).filter(needsAttention);
  const lapsing = covers.filter((node) => node.status === "EXPIRING_SOON").sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const lapsed = covers.filter((node) => node.status === "EXPIRED").sort((a, b) => (b.daysLeft ?? 0) - (a.daysLeft ?? 0));
  return [...lapsing, ...lapsed];
}

export function moneyValue(value: string | number | undefined): number {
  const n = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function ownStatus(product: Product, daysLeft: number | null): WarrantyStatus {
  // Trust the API's computed status; fall back to the same arithmetic the
  // Lambda uses so a row is never blank.
  const fromApi = normalizeStatus(product.status);
  if (fromApi) return fromApi;
  if (daysLeft === null) return "UNKNOWN";
  if (daysLeft < 0) return "EXPIRED";
  if (daysLeft <= EXPIRING_SOON_DAYS) return "EXPIRING_SOON";
  return "ACTIVE";
}

/**
 * Most urgent first: anything with a lapsed cover inside it leads (it is
 * overdue, not upcoming), then soonest next lapse, then nothing pending.
 */
function byUrgency(a: EquipmentNode, b: EquipmentNode): number {
  const lapsedA = a.rollup.counts.EXPIRED > 0;
  const lapsedB = b.rollup.counts.EXPIRED > 0;
  if (lapsedA !== lapsedB) return lapsedA ? -1 : 1;
  const nextA = a.rollup.next?.daysLeft ?? Number.POSITIVE_INFINITY;
  const nextB = b.rollup.next?.daysLeft ?? Number.POSITIVE_INFINITY;
  if (nextA !== nextB) return nextA < nextB ? -1 : 1;
  // Ties (and two "nothing pending") fall back to name, so the order is stable.
  return (a.product.name ?? "").localeCompare(b.product.name ?? "");
}

/** Matches the backend's MAX_PRODUCT_TREE_DEPTH. Deeper data is drawn at the last level. */
export const MAX_TREE_DEPTH = 4;

/**
 * Builds the tree from the flat list. Defensive against bad data the backend
 * should never produce but older records might: a parent that no longer exists
 * makes the product a top-level one, and a loop is broken at the point it is
 * found rather than recursing forever.
 */
export function buildEquipmentTree(products: Product[], nowMs = Date.now()): EquipmentNode[] {
  const byId = new Map<string, Product>();
  for (const product of products) if (product.id) byId.set(product.id, product);

  // Resolve each product's effective parent, refusing any link that loops.
  const parentOf = new Map<string, string | null>();
  for (const product of byId.values()) {
    const wanted = product.parentId && product.parentId !== product.id && byId.has(product.parentId)
      ? product.parentId
      : null;
    parentOf.set(product.id, wanted);
  }
  for (const id of byId.keys()) {
    const seen = new Set<string>([id]);
    let cursor = parentOf.get(id) ?? null;
    while (cursor) {
      if (seen.has(cursor)) {
        parentOf.set(id, null); // part of a loop: lift it to the top
        break;
      }
      seen.add(cursor);
      cursor = parentOf.get(cursor) ?? null;
    }
  }

  const childIds = new Map<string, string[]>();
  const rootIds: string[] = [];
  for (const [id, parent] of parentOf) {
    if (parent) {
      if (!childIds.has(parent)) childIds.set(parent, []);
      childIds.get(parent)!.push(id);
    } else {
      rootIds.push(id);
    }
  }

  const build = (id: string, depth: number, path: string[]): EquipmentNode => {
    const product = byId.get(id)!;
    const isGroup = isGroupProduct(product);
    const daysLeft = isGroup ? null : daysUntil(product.warrantyExpiry, nowMs);
    const name = product.name || "Unnamed";
    const children = (childIds.get(id) ?? []).map((childId) =>
      build(childId, Math.min(depth + 1, MAX_TREE_DEPTH - 1), [...path, name]),
    );
    const node: EquipmentNode = {
      product,
      isGroup,
      status: isGroup ? "UNKNOWN" : ownStatus(product, daysLeft),
      daysLeft,
      remaining: isGroup ? "" : formatRemaining(daysLeft),
      cost: isGroup ? 0 : moneyValue(product.cost ?? product.price ?? product.amount),
      depth,
      path,
      children,
      rollup: { next: null, counts: emptyCounts(), covers: 0, value: 0 },
    };

    const rollup = node.rollup;
    if (!isGroup) {
      rollup.counts[node.status] += 1;
      rollup.covers += 1;
      rollup.value += node.cost;
      if (node.daysLeft !== null && node.daysLeft >= 0) rollup.next = node;
    }
    for (const child of children) {
      for (const status of WARRANTY_STATUSES) rollup.counts[status] += child.rollup.counts[status];
      rollup.covers += child.rollup.covers;
      rollup.value += child.rollup.value;
      const candidate = child.rollup.next;
      if (candidate && (!rollup.next || (candidate.daysLeft ?? 0) < (rollup.next.daysLeft ?? 0))) {
        rollup.next = candidate;
      }
    }
    children.sort(byUrgency);
    return node;
  };

  return rootIds.map((id) => build(id, 0, [])).sort(byUrgency);
}

/** Every node in display order (parents before their children). */
export function flatten(roots: EquipmentNode[]): EquipmentNode[] {
  const out: EquipmentNode[] = [];
  const walk = (node: EquipmentNode) => {
    out.push(node);
    node.children.forEach(walk);
  };
  roots.forEach(walk);
  return out;
}

/**
 * Prunes the tree to nodes that match, keeping every machine on the way down
 * to a match so a pump never appears without the unit it sits in. Roll-ups are
 * left as they were: "next lapse" still describes the whole machine.
 */
export function filterTree(roots: EquipmentNode[], matches: (node: EquipmentNode) => boolean): EquipmentNode[] {
  const prune = (node: EquipmentNode): EquipmentNode | null => {
    const children = node.children.map(prune).filter((child): child is EquipmentNode => child !== null);
    if (!matches(node) && children.length === 0) return null;
    return { ...node, children };
  };
  return roots.map(prune).filter((node): node is EquipmentNode => node !== null);
}

/** A lapsed or lapsing-soon cover — the two states someone has to act on. */
export function needsAttention(node: EquipmentNode): boolean {
  return !node.isGroup && (node.status === "EXPIRED" || node.status === "EXPIRING_SOON");
}

/** Case-insensitive match on what's printed on the plate or the invoice. */
export function matchesQuery(node: EquipmentNode, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const p = node.product;
  return [p.name, p.brand, p.manufacturer, p.modelNumber, p.serialNumber, p.seller, p.invoiceNumber]
    .some((field) => (field ?? "").toLowerCase().includes(q));
}

/** Every product that carries a cover of its own — what renewals and analytics count. */
export function coversOf(roots: EquipmentNode[]): EquipmentNode[] {
  return flatten(roots).filter((node) => !node.isGroup);
}

export function findNode(roots: EquipmentNode[], id: string): EquipmentNode | null {
  return flatten(roots).find((node) => node.product.id === id) ?? null;
}

/** "Water Plant, Pune › Sewage Unit A1" — where a product physically sits. */
export function locationOf(node: EquipmentNode): string {
  return node.path.join(" › ");
}

export interface EquipmentSummary {
  /** Top-level entries: plants, standalone machines, loose products. */
  topLevel: number;
  covers: number;
  counts: Record<WarrantyStatus, number>;
  value: number;
  /** Covers lapsing within 30 / 60 / 90 days (cumulative). */
  pipeline: { days: number; count: number }[];
}

export function summarize(roots: EquipmentNode[]): EquipmentSummary {
  const covers = coversOf(roots);
  const counts = emptyCounts();
  for (const node of covers) counts[node.status] += 1;
  const within = (days: number) =>
    covers.filter((node) => node.daysLeft !== null && node.daysLeft >= 0 && node.daysLeft <= days).length;
  return {
    topLevel: roots.length,
    covers: covers.length,
    counts,
    value: covers.reduce((sum, node) => sum + node.cost, 0),
    pipeline: [30, 60, 90].map((days) => ({ days, count: within(days) })),
  };
}

export type RenewalBucket = "expired" | "30" | "60" | "90";

export const RENEWAL_BUCKET_LABEL: Record<RenewalBucket, string> = {
  expired: "Already lapsed",
  "30": "Within 30 days",
  "60": "In 31 to 60 days",
  "90": "In 61 to 90 days",
};

/**
 * The renewal worklist: everything lapsed or lapsing within 90 days, soonest
 * first, in the buckets a procurement team works in. Covers lapsed for more
 * than a year are left out — that is a decision already made, not a renewal.
 */
export function renewalBuckets(
  roots: EquipmentNode[],
): { bucket: RenewalBucket; items: EquipmentNode[] }[] {
  const covers = coversOf(roots)
    .filter((node) => node.daysLeft !== null && node.daysLeft <= 90 && node.daysLeft >= -365)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const bucketOf = (days: number): RenewalBucket =>
    days < 0 ? "expired" : days <= 30 ? "30" : days <= 60 ? "60" : "90";
  const order: RenewalBucket[] = ["expired", "30", "60", "90"];
  return order
    .map((bucket) => ({ bucket, items: covers.filter((node) => bucketOf(node.daysLeft!) === bucket) }))
    .filter((group) => group.items.length > 0);
}

/** "2027-03" for a timestamp, in UTC so the month never shifts with the browser's zone. */
function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Covers lapsing in each of the next `months` calendar months (this month first). */
export function lapsesByMonth(
  roots: EquipmentNode[],
  nowMs = Date.now(),
  months = 12,
): { key: string; count: number; value: number }[] {
  const now = new Date(nowMs);
  const keys = Array.from({ length: months }, (_, i) =>
    monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1))),
  );
  const buckets = new Map(keys.map((key) => [key, { key, count: 0, value: 0 }]));
  for (const node of coversOf(roots)) {
    if (node.daysLeft === null || node.daysLeft < 0) continue;
    const expiry = parseExpiry(node.product.warrantyExpiry);
    const bucket = expiry ? buckets.get(monthKey(expiry)) : undefined;
    if (!bucket) continue;
    bucket.count += 1;
    bucket.value += node.cost;
  }
  return keys.map((key) => buckets.get(key)!);
}

/**
 * The actual machines, looking through grouping levels: a plant that only
 * groups is opened up to the units inside it, so "By machine" never collapses
 * a whole site into one row. Most urgent first.
 */
export function machinesOf(roots: EquipmentNode[]): EquipmentNode[] {
  const out: EquipmentNode[] = [];
  const walk = (node: EquipmentNode) => {
    if (node.isGroup && node.children.length > 0) node.children.forEach(walk);
    else out.push(node);
  };
  roots.forEach(walk);
  return out.sort(byUrgency);
}

export interface VendorSummary {
  vendor: string;
  count: number;
  value: number;
  /** Covers from this vendor that have already lapsed. */
  lapsed: number;
  next: EquipmentNode | null;
}

/** Who sold you the most of what you depend on, and when their next cover lapses. */
export function coversByVendor(roots: EquipmentNode[]): VendorSummary[] {
  const map = new Map<string, VendorSummary>();
  for (const node of coversOf(roots)) {
    const vendor = (node.product.seller || node.product.brand || "").replace(/\s+/g, " ").trim() || "Unknown vendor";
    const entry = map.get(vendor) ?? { vendor, count: 0, value: 0, lapsed: 0, next: null };
    entry.count += 1;
    entry.value += node.cost;
    if (node.status === "EXPIRED") entry.lapsed += 1;
    if (node.daysLeft !== null && node.daysLeft >= 0 && (!entry.next || node.daysLeft < (entry.next.daysLeft ?? 0))) {
      entry.next = node;
    }
    map.set(vendor, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.value - a.value);
}
