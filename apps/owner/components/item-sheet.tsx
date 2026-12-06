"use client";

import { useState } from "react";
import { ChevronRight, FileText, Smartphone } from "lucide-react";
import { Button } from "@warraunty/core/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@warraunty/core/ui/sheet";
import { SerialTag } from "@warraunty/core/ui/serial-tag";
import { WarrantyStatusBadge } from "@warraunty/core/ui/status-badge";
import { formatDate, formatInrCompact } from "@warraunty/core/format";
import { locationOf, type EquipmentNode } from "@warraunty/core/equipment";
import { useSession } from "@/lib/auth/session";

/**
 * Everything known about one product, plus where it sits and what is inside it.
 * Read-only — the note at the bottom sends people to the app to change things.
 */
export function ItemSheet({
  node,
  onOpenChange,
  onSelect,
}: {
  node: EquipmentNode | null;
  onOpenChange: (open: boolean) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <Sheet open={node !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {node ? <ItemDetail node={node} onSelect={onSelect} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function ItemDetail({ node, onSelect }: { node: EquipmentNode; onSelect: (id: string) => void }) {
  const { product } = node;
  const location = locationOf(node);

  const facts: [string, React.ReactNode][] = node.isGroup
    ? []
    : ([
        ["Expires", product.warrantyExpiry ? formatDate(product.warrantyExpiry) : null],
        ["Warranty", product.warranty || product.warrantyDuration || null],
        ["Bought", product.purchaseDate || product.date ? formatDate(product.purchaseDate || product.date) : null],
        ["Brand", product.brand || product.manufacturer || null],
        ["Model", product.modelNumber || null],
        ["Serial", product.serialNumber ? <SerialTag key="s">{product.serialNumber}</SerialTag> : null],
        ["Bought from", product.seller ? product.seller.replace(/\s+/g, " ") : null],
        ["Invoice", product.invoiceNumber || null],
        ["Cost", node.cost ? formatInrCompact(node.cost) : null],
      ] as [string, React.ReactNode][]).filter(([, value]) => value);

  return (
    <>
      <SheetHeader className="border-b border-border p-5">
        {location ? <p className="text-xs text-text-muted">{location}</p> : null}
        <SheetTitle className="type-lead text-foreground">{product.name || "Unnamed"}</SheetTitle>
        <SheetDescription className="sr-only">Warranty details</SheetDescription>
        {node.isGroup ? (
          <p className="text-sm text-text-secondary">
            Groups machines. It has no warranty of its own
          </p>
        ) : (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="type-figure text-[28px] leading-tight text-foreground">{node.remaining}</span>
            <WarrantyStatusBadge status={node.status} />
          </div>
        )}
      </SheetHeader>

      <div className="flex flex-col gap-6 p-5">
        {facts.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="min-w-0 text-foreground nums">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {product.invoiceUrl || product.warrantyUrl ? (
          <div className="flex flex-wrap gap-2">
            {product.invoiceUrl ? <OpenDocument fileUrl={product.invoiceUrl} label="Open invoice" /> : null}
            {product.warrantyUrl && product.warrantyUrl !== product.invoiceUrl ? (
              <OpenDocument fileUrl={product.warrantyUrl} label="Open warranty card" />
            ) : null}
          </div>
        ) : null}

        {node.children.length > 0 ? (
          <section>
            <h3 className="text-sm font-medium text-foreground">
              Inside this{" "}
              <span className="font-normal text-text-muted">
                ({node.rollup.covers} {node.rollup.covers === 1 ? "warranty" : "warranties"})
              </span>
            </h3>
            <ul className="mt-2 flex flex-col">
              {node.children.map((child) => (
                <li key={child.product.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(child.product.id)}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-variant/60"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">{child.product.name || "Unnamed"}</span>
                    <span className="shrink-0 text-xs nums text-text-secondary">
                      {child.isGroup
                        ? child.rollup.next
                          ? `next lapse in ${child.rollup.next.remaining.replace(/ left$/, "")}`
                          : ""
                        : child.remaining}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="flex items-start gap-2 rounded-card bg-surface-variant/60 px-3 py-2.5 text-xs text-text-secondary">
          <Smartphone className="mt-px size-3.5 shrink-0" aria-hidden />
          To change this, or move it into another machine, open it in the WarAunty app
        </p>
      </div>
    </>
  );
}

function OpenDocument({ fileUrl, label }: { fileUrl: string; label: string }) {
  const { authFetch } = useSession();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    // Open the tab now, inside the click, or the popup blocker eats it once
    // we've awaited the signed URL.
    const tab = window.open("", "_blank");
    try {
      // The backend only signs files under the caller's own folder.
      const { url } = /^https?:\/\//i.test(fileUrl)
        ? { url: fileUrl }
        : await authFetch<{ url: string }>("/files/download", { method: "POST", body: { fileUrl } });
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch {
      tab?.close();
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="outline" size="lg" onClick={() => void open()} disabled={busy}>
        <FileText className="size-4" aria-hidden />
        {busy ? "Opening…" : label}
      </Button>
      {failed ? <span className="text-xs text-danger">Couldn&apos;t open it. Try again</span> : null}
    </div>
  );
}
