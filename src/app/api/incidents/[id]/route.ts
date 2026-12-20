
import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  jsonNoStore,
} from "@/lib/api/http";
import { buildEnvelope, deleteIncident } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    return jsonNoStore(buildEnvelope(record, deps), 200);
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    await deleteIncident(deps, record);
    return jsonNoStore({ ok: true }, 200);
  } catch (err) {
    return jsonError(err);
  }
}
