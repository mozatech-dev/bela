import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  parseBody,
} from "@/lib/api/http";
import { answerQuestions, buildEnvelope } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().nullable().optional(),
        id: z.string().nullable().optional(),
        field: z.string().nullable().optional(),
        value: z.unknown().optional(),
        skipped: z.boolean().nullable().optional(),
      }),
    )
    .min(1),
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
    const updated = await answerQuestions(deps, record, body.answers, {
      sessionRef,
    });
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
