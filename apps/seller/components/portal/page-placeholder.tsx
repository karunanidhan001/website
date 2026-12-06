import type { LucideIcon } from "lucide-react";

interface PagePlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
}

export function PagePlaceholder({ title, description, icon: Icon }: PagePlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="type-title text-foreground">{title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{description}</p>
      </div>
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border bg-card/40 p-12 text-center">
        <Icon className="size-6 text-text-muted" aria-hidden />
        <p className="text-foreground">Not built yet</p>
        <p className="max-w-sm text-sm text-text-secondary">
          This section isn&apos;t wired up to live data yet. Check back once the {title.toLowerCase()} workflow ships.
        </p>
      </div>
    </div>
  );
}
