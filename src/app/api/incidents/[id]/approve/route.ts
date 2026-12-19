import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  parseBody,
} from "@/lib/api/http";
import { approve, buildEnvelope } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  documentHashes: z
    .array(
      z.object({
        dokumenId: z.string().min(1),
        sha256: z.string().min(1),
      }),
    )
    .optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record, sessionRef } = await getAuthContext(request, id);
    const body = await parseBody(request, bodySchema);
    const updated = await approve(
      deps,
      record,
      { documentHashes: body.documentHashes },
      { sessionRef },
    );
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
