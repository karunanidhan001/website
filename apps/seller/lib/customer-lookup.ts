import { toWarrantyStatus } from "@warraunty/core/ui/status-badge";
import { claimGroup, OPEN_CLAIM_GROUPS } from "@warraunty/core/claims";
import type { Claim, Customer, Product, WarrantyStatus } from "@warraunty/core/types";

export interface CustomerRecord {
  email: string;
  /** Best name we have across the product, claim and derived-customer records. */
  name: string;
  phone: string;
  products: Product[];
  claims: Claim[];
  counts: {
    warranties: number;
    active: number;
    expiringSoon: number;
    expired: number;
    claims: number;
    openClaims: number;
  };
  /** Most recent registration/update we know of, ISO. */
  lastActivityAt: string;
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * The backend's `q` is a loose substring match across every field of every
 * record, so "ana@acme.com" can drag in unrelated rows and a short query can
 * match a product name. Everything below is re-filtered on an exact email
 * match before it is shown — one customer's records must never leak into
 * another's. (Company-level isolation is already inherent: products and claims
 * are queried from the company's own partition.)
 */
function matchesEmail(candidate: string | undefined, email: string): boolean {
  return normalizeEmail(candidate ?? "") === email;
}

export function buildCustomerRecord(
  rawEmail: string,
  products: Product[],
  claims: Claim[],
  customers: Customer[],
): CustomerRecord | null {
  const email = normalizeEmail(rawEmail);
  const ownProducts = products.filter((product) => matchesEmail(product.customerEmail, email));
  const ownClaims = claims.filter((claim) => matchesEmail(claim.customerEmail, email));
  if (ownProducts.length === 0 && ownClaims.length === 0) return null;

  const derived = customers.find((customer) => matchesEmail(customer.email, email));
  const name =
    derived?.customerName ||
    ownProducts.find((product) => product.customerName)?.customerName ||
    ownClaims.find((claim) => claim.customerName)?.customerName ||
    "";
  const phone =
    derived?.phone ||
    ownProducts.find((product) => product.customerPhone)?.customerPhone ||
    ownClaims.find((claim) => claim.customerPhone)?.customerPhone ||
    "";

  const byStatus = (status: WarrantyStatus) =>
    ownProducts.filter((product) => toWarrantyStatus(product.status) === status).length;

  const openClaims = ownClaims.filter((claim) => {
    const group = claimGroup(claim.status);
    return group ? OPEN_CLAIM_GROUPS.includes(group) : false;
  }).length;

  const lastActivityAt = [...ownProducts, ...ownClaims]
    .map((item) => item.updatedAt || item.createdAt || "")
    .filter(Boolean)
    .sort()
    .at(-1) ?? "";

  return {
    email,
    name,
    phone,
    products: sortByExpiry(ownProducts),
    claims: sortByRecent(ownClaims),
    counts: {
      warranties: ownProducts.length,
      active: byStatus("ACTIVE"),
      expiringSoon: byStatus("EXPIRING_SOON"),
      expired: byStatus("EXPIRED"),
      claims: ownClaims.length,
      openClaims,
    },
    lastActivityAt,
  };
}

/** Soonest expiry first — what someone chasing a renewal needs at the top. */
function sortByExpiry(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    const left = a.warrantyExpiry || "";
    const right = b.warrantyExpiry || "";
    if (!left) return 1;
    if (!right) return -1;
    return left.localeCompare(right);
  });
}

function sortByRecent(claims: Claim[]): Claim[] {
  return [...claims].sort((a, b) =>
    (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""),
  );
}
