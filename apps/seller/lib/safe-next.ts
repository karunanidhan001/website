/**
 * Same-site paths only, so `?next=` can't send anyone off this site after
 * sign-in. Rejects `//evil.example` and `/\evil.example`, which browsers treat
 * as another host.
 */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
