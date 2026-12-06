import { ClaimStatusBadge, WarrantyStatusBadge } from "@warraunty/core/ui/status-badge";
import { formatDate, formatRelative } from "@warraunty/core/format";
import type { Claim, Product } from "@warraunty/core/types";
import { SerialTag } from "@warraunty/core/ui/serial-tag";

function EmptyRow({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-text-secondary">{children}</p>;
}

function claimTitle(claim: Claim) {
  return claim.productName || [claim.brand, claim.modelNumber].filter(Boolean).join(" ") || "Untitled claim";
}

function claimIssue(claim: Claim) {
  return claim.issueCategory || claim.issueDescription || claim.description || claim.message || "";
}

export function RecentClaims({ claims, nowMs }: { claims: Claim[]; nowMs: number }) {
  if (claims.length === 0) return <EmptyRow>No claims yet — new customer claims show up here</EmptyRow>;
  return (
    <ul className="-mx-2 flex flex-col">
      {claims.map((claim) => {
        const issue = claimIssue(claim);
        return (
          <li
            key={claim.id}
            className="flex h-12 items-center gap-3 rounded-md px-2 transition-colors hover:bg-surface-variant/50"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-foreground">{claimTitle(claim)}</p>
              <p className="truncate text-xs text-text-muted">
                {[claim.customerName, issue].filter(Boolean).join(", ") || "—"}
              </p>
            </div>
            <ClaimStatusBadge status={claim.status} />
            <span className="w-16 shrink-0 text-right text-xs nums text-text-muted">
              {formatRelative(claim.updatedAt || claim.createdAt, nowMs)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentRegistrations({ products }: { products: Product[] }) {
  if (products.length === 0) return <EmptyRow>No assets registered yet</EmptyRow>;
  return (
    <ul className="-mx-2 flex flex-col">
      {products.map((product) => {
        const identifier = product.modelNumber || product.brand || "";
        return (
          <li
            key={product.id}
            className="flex h-12 items-center gap-3 rounded-md px-2 transition-colors hover:bg-surface-variant/50"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-foreground">{product.name || "Unnamed asset"}</p>
              <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-text-muted">
                {product.customerName ? <span className="truncate">{product.customerName}</span> : null}
                {product.serialNumber ? (
                  <SerialTag>{product.serialNumber}</SerialTag>
                ) : (
                  <span className="truncate">{identifier || "—"}</span>
                )}
              </p>
            </div>
            <WarrantyStatusBadge status={product.status} />
            <span className="hidden w-[104px] shrink-0 text-right text-xs whitespace-nowrap nums text-text-muted sm:block">
              {product.warrantyExpiry ? formatDate(product.warrantyExpiry) : "—"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
