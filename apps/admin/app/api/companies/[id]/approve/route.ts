import { backend, withAdmin } from "@/lib/backend";
import { isCompanyId, jsonError, rateLimit } from "@/lib/security";

// POST /api/companies/{id}/approve → { ok, enterpriseProfile }
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit("decide");
  if (limited) return limited;
  const { id } = await params;
  if (!isCompanyId(id)) return jsonError(422, "invalid", "That isn't a company id.");
  return withAdmin((token) => backend("POST", `/enterprise/admin/companies/${id}/approve`, { token, body: {} }));
}
