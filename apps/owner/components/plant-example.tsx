import { cn } from "cn";

/**
 * The sign-in page's one picture: what this site does, shown rather than told.
 * A plant broken down machine by machine, each part with the time left on its
 * warranty. Static and captioned as an example, so nobody reads it as their data.
 */
const ROWS: { name: string; depth: number; left: string; tone?: "warning" | "danger" }[] = [
  { name: "Water Treatment Plant, Pune", depth: 0, left: "" },
  { name: "Sewage Treatment Unit A1", depth: 1, left: "11 months" },
  { name: "Feed Pump 1", depth: 2, left: "3 months" },
  { name: "Feed Pump 1 motor, 7.5 kW", depth: 3, left: "14 months" },
  { name: "Dosing Pump 3", depth: 2, left: "18 days", tone: "warning" },
  { name: "Backwash Pump 4", depth: 2, left: "lapsed", tone: "danger" },
  { name: "Aeration Blower Skid B1", depth: 1, left: "15 months" },
];

export function PlantExample() {
  return (
    <figure className="w-full max-w-[30rem]" aria-label="Example: a water treatment plant, machine by machine">
      <div className="rounded-card border border-border bg-card px-5 py-4" aria-hidden>
        <ul className="flex flex-col">
          {ROWS.map((row) => (
            <li
              key={row.name}
              className="flex items-baseline gap-4 py-2"
              style={{ paddingLeft: `${row.depth * 1.25}rem` }}
            >
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-sm",
                  row.depth === 0 ? "type-plate text-base text-foreground" : "text-foreground",
                )}
              >
                {row.depth > 0 ? <span className="mr-2 text-text-muted">└</span> : null}
                {row.name}
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm nums",
                  row.tone === "danger" ? "text-danger" : row.tone === "warning" ? "text-warning" : "text-text-secondary",
                )}
              >
                {row.left}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-sm text-text-muted">
        An example plant. Yours appears the same way, from what you saved in the app.
      </figcaption>
    </figure>
  );
}
