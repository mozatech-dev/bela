
import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  jsonNoStore,
  readJson,
} from "@/lib/api/http";
import { buildEnvelope, runAgent } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    await readJson(request);
    const updated = await runAgent(deps, record);
    return jsonNoStore(buildEnvelope(updated, deps), 200);
  } catch (err) {
    return jsonError(err);
  }
}
