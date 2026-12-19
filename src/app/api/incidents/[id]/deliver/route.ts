import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  parseBody,
} from "@/lib/api/http";
import { buildEnvelope, deliver } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  emailBank: z.string().optional(),
  scheduleFollowUp: z.boolean().optional(),
  followUpAt: z.string().optional(),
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
    const updated = await deliver(
      deps,
      record,
      {
        emailBank: body.emailBank,
        scheduleFollowUp: body.scheduleFollowUp,
        followUpAt: body.followUpAt,
      },
      { sessionRef },
    );
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
