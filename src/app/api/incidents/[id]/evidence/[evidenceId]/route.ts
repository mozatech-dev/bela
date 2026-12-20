
import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  jsonNoStore,
} from "@/lib/api/http";
import { buildEnvelope, deleteEvidence } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; evidenceId: string }> },
) {
  try {
    checkRateLimit(request);
    const { id, evidenceId } = await params;
    const { deps, record } = await getAuthContext(request, id);
    const updated = await deleteEvidence(deps, record, evidenceId);
    return jsonNoStore(buildEnvelope(updated, deps), 200);
  } catch (err) {
    return jsonError(err);
  }
}
