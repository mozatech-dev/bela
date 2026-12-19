import { NextResponse } from "next/server";

import { checkRateLimit, getAuthContext, jsonError } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { record } = await getAuthContext(request, id);
    const events = [...record.auditEvents].sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    const toolCalls = [...record.toolCalls].sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    const agentSteps = [...record.steps].sort((a, b) => {
      const ta = a.startedAt ?? "";
      const tb = b.startedAt ?? "";
      return ta.localeCompare(tb) || a.stepNo - b.stepNo || a.id.localeCompare(b.id);
    });
    return NextResponse.json(
      {
        incidentId: record.id,
        events,
        toolCalls,
        agentSteps,
      },
      { status: 200 },
    );
  } catch (err) {
    return jsonError(err);
  }
}
