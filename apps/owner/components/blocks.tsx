"use client";

import { Button } from "@warraunty/core/ui/button";
import { Skeleton } from "@warraunty/core/ui/skeleton";
import { lapseInWords, type EquipmentNode } from "@warraunty/core/equipment";

/**
 * Every page opens the same way: the title in the rating-plate face, then one
 * sentence that says what needs doing (the lead), then one plain line of scope.
 * This replaces a row of stat tiles: the job here is "what do I renew", and a
 * sentence with the machine's name in it answers that faster than four numbers.
 */
export function PageHeading({
  title,
  lead,
  detail,
}: {
  title: string;
  lead?: React.ReactNode;
  detail?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3">
      <h1 className="type-title text-foreground">{title}</h1>
      {lead ? <div className="type-lead max-w-[38rem] text-foreground">{lead}</div> : null}
      {detail ? <p className="max-w-[68ch] text-sm text-text-secondary">{detail}</p> : null}
    </header>
  );
}

/**
 * "Dosing Pump 3 lapses in 18 days. Backwash Pump 4 lapsed 2 months ago."
 * Names open the item. Status is carried by the verb, so the sentence stays in
 * one ink; the rows below carry the colour.
 */
export function AttentionSentence({
  items,
  onSelect,
  limit = 3,
}: {
  items: EquipmentNode[];
  onSelect: (id: string) => void;
  limit?: number;
}) {
  const shown = items.slice(0, limit);
  const rest = items.length - shown.length;
  return (
    <p>
      {shown.map((node, index) => (
        <span key={node.product.id}>
          {index > 0 ? " " : null}
          <ItemLink node={node} onSelect={onSelect} /> {lapseInWords(node.daysLeft)}.
        </span>
      ))}
      {rest > 0 ? ` ${rest} more ${rest === 1 ? "needs" : "need"} attention.` : null}
    </p>
  );
}

export function ItemLink({ node, onSelect }: { node: EquipmentNode; onSelect: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(node.product.id)}
      className="rounded-[3px] text-left underline decoration-border decoration-1 underline-offset-[5px] transition-colors hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {node.product.name || "Unnamed"}
    </button>
  );
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label={label}>
      <Skeleton className="h-9 w-56 rounded-button" />
      <Skeleton className="h-6 w-full max-w-lg rounded-button" />
      <Skeleton className="mt-4 h-[320px] rounded-card" />
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex max-w-xl flex-col items-start gap-3">
      <h1 className="type-title text-foreground">Your warranties didn&apos;t load</h1>
      <p className="text-sm text-text-secondary">{message}</p>
      <p className="text-sm text-text-secondary">Check your connection, then load them again.</p>
      <Button onClick={onRetry}>Load again</Button>
    </div>
  );
}

export function EmptyBlock() {
  return (
    <div className="max-w-xl rounded-card border border-border bg-card p-6">
      <p className="type-lead text-foreground">Nothing saved yet</p>
      <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-sm text-text-secondary">
        <li>In the WarAunty app, scan an invoice or warranty card.</li>
        <li>Choose which machine it&apos;s part of, if any.</li>
        <li>Come back here and press refresh at the top.</li>
      </ol>
      <p className="mt-4 text-sm text-text-muted">
        Saved things in the app but see nothing here? You may be signed in with a different account.
        Sign out and use the one the app uses.
      </p>
    </div>
  );
}

/** Shown while nothing has a parent: the tree is a flat list, and this says how to change that. */
export function FlatHint() {
  return (
    <p className="max-w-[68ch] rounded-card border border-dashed border-border px-4 py-3 text-sm text-text-secondary">
      Nothing is grouped into machines yet. In the app, open a product and choose{" "}
      <span className="text-foreground">Part of a machine</span> to put it inside another one: a pump
      inside its sewage unit, the unit inside its plant.
    </p>
  );
}
