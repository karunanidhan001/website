// Shared by middleware and route handlers. Distinct from the seller (`wa_rt`) and
// owner (`wo_rt`) sites: on localhost all three share one cookie jar, whatever the port.
export const ADMIN_COOKIE = "wad_rt";
