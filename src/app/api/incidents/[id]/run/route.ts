import { NextResponse } from "next/server";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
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
    await readJson(request).catch(() => ({}));
    const updated = await runAgent(deps, record);
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
