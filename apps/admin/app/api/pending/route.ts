import { listPending, withAdmin } from "@/lib/backend";
import { rateLimit } from "@/lib/security";

// GET /api/pending → { items: EnterpriseProfile[] }: the companies waiting for a decision.
export async function GET() {
  return rateLimit("read") ?? withAdmin(async (token) => ({ items: (await listPending(token)).items ?? [] }));
}
