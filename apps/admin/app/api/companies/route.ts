import { withAdmin } from "@/lib/backend";
import { isListedView, listCompanies } from "@/lib/companies";
import { jsonError, rateLimit } from "@/lib/security";

// GET /api/companies?view=approved|rejected → { items: EnterpriseProfile[] }
// Signed-in admin only (withAdmin checks the session before anything is read).
export async function GET(request: Request) {
  const limited = rateLimit("read");
  if (limited) return limited;
  const view = new URL(request.url).searchParams.get("view");
  if (!isListedView(view)) return jsonError(422, "invalid", "view must be approved or rejected.");
  return withAdmin(async () => ({ items: await listCompanies(view) }));
}
