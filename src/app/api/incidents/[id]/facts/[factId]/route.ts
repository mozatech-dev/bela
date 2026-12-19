import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  readJson,
  safeDecodeParam,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";
import { buildEnvelope, editFact } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  value: z.unknown().optional(),
  optionIndex: z.number().int().min(0).optional(),
});

export async function PATCH(
  request: Request,
  {
    params,
  }: { params: Promise<{ id: string; factId: string }> },
) {
  try {
    checkRateLimit(request);
    const { id, factId } = await params;
    const { deps, record, sessionRef } = await getAuthContext(request, id);
    const raw = await readJson(request);
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Input koreksi tidak valid: ${parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
      );
    }
    const hasValue =
      raw !== null &&
      typeof raw === "object" &&
      !Array.isArray(raw) &&
      Object.prototype.hasOwnProperty.call(raw, "value");
    if (!hasValue && parsed.data.optionIndex === undefined) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Nilai koreksi (value atau optionIndex) wajib diisi.",
      );
    }
    const updated = await editFact(
      deps,
      record,
      safeDecodeParam(factId),
      {
        ...(hasValue ? { value: parsed.data.value } : {}),
        ...(parsed.data.optionIndex !== undefined
          ? { optionIndex: parsed.data.optionIndex }
          : {}),
      },
      { sessionRef },
    );
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
