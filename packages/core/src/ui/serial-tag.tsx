/**
 * The signature detail of both WarAunty websites: anything stamped on the asset
 * itself — a serial, a claim reference — is set as a small plate in the
 * condensed rating-plate face, and nothing else in the UI is.
 */
export function SerialTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="type-plate rounded-[4px] bg-surface-variant px-1.5 py-px text-[12px] whitespace-nowrap text-text-secondary nums">
      {children}
    </span>
  );
}
