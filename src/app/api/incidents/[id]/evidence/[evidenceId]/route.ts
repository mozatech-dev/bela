import { NextResponse } from "next/server";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";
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
    if (record.status === "terkirim") {
      throw new DomainError(
        "ILLEGAL_TRANSITION",
        "Insiden sudah terkirim; bukti tidak dapat dihapus.",
      );
    }
    if (record.status === "disetujui") {
      throw new DomainError(
        "ILLEGAL_TRANSITION",
        "Batalkan persetujuan dulu sebelum menghapus bukti.",
      );
    }
    if (record.status !== "menunggu" && record.status !== "memeriksa") {
      throw new DomainError(
        "ILLEGAL_TRANSITION",
        `Bukti tidak dapat dihapus pada status "${record.status}".`,
      );
    }
    const updated = await deleteEvidence(deps, record, evidenceId);
    return NextResponse.json(buildEnvelope(updated, deps), { status: 200 });
  } catch (err) {
    return jsonError(err);
  }
}
