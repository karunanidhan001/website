import { ClaimStatusBadge, WarrantyStatusBadge } from "@/components/portal/status-badge";
import { formatDate, formatRelative } from "@/lib/format";
import type { Claim, Product } from "@/lib/types";

function EmptyRow({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function claimTitle(claim: Claim) {
  return claim.productName || [claim.brand, claim.modelNumber].filter(Boolean).join(" ") || "Untitled claim";
}

function claimIssue(claim: Claim) {
  return claim.issueCategory || claim.issueDescription || claim.description || claim.message || "";
}

export function RecentClaims({ claims, nowMs }: { claims: Claim[]; nowMs: number }) {
  if (claims.length === 0) return <EmptyRow>No claims yet. New customer claims will show up here.</EmptyRow>;
  return (
    <ul className="-mx-2 flex flex-col">
      {claims.map((claim) => {
        const issue = claimIssue(claim);
        return (
          <li
            key={claim.id}
            className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-variant/50"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{claimTitle(claim)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[claim.customerName, issue].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            <ClaimStatusBadge status={claim.status} />
            <span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {formatRelative(claim.updatedAt || claim.createdAt, nowMs)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentRegistrations({ products }: { products: Product[] }) {
  if (products.length === 0) return <EmptyRow>No assets registered yet.</EmptyRow>;
  return (
    <ul className="-mx-2 flex flex-col">
      {products.map((product) => {
        const identifier = product.serialNumber
          ? `S/N ${product.serialNumber}`
          : product.modelNumber || product.brand || "";
        return (
          <li
            key={product.id}
            className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-variant/50"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{product.name || "Unnamed asset"}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[product.customerName, identifier].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            <WarrantyStatusBadge status={product.status} />
            <span className="hidden w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:block">
              {product.warrantyExpiry ? `till ${formatDate(product.warrantyExpiry)}` : "—"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
