import { backend, withAdmin } from "@/lib/backend";
import { isCompanyId, jsonError, parseReason, rateLimit, readJsonObject } from "@/lib/security";

// POST /api/companies/{id}/reject { reason } → { ok, enterpriseProfile }
// Used both to reject a waiting company and to revoke an approved one.
// The company sees the reason on its status page, so it's required (max 500 characters).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit("decide");
  if (limited) return limited;
  const { id } = await params;
  if (!isCompanyId(id)) return jsonError(422, "invalid", "That isn't a company id.");
  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const parsed = parseReason(read.body.reason);
  if (!parsed.ok) return parsed.response;
  return withAdmin((token) =>
    backend("POST", `/enterprise/admin/companies/${id}/reject`, { token, body: { reason: parsed.reason } }),
  );
}
