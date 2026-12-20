import { z } from "zod";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  jsonNoStore,
  parseBody,
} from "@/lib/api/http";
import { buildEnvelope, renderDrafts } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  docTypes: z.array(z.string()).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    const body = await parseBody(request, bodySchema);
    const updated = await renderDrafts(deps, record, {
      docTypes: body.docTypes,
    });
    return jsonNoStore(buildEnvelope(updated, deps), 200);
  } catch (err) {
    return jsonError(err);
  }
}
