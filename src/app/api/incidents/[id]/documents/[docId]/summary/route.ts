import { NextResponse } from "next/server";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  safeDecodeParam,
} from "@/lib/api/http";
import { IASC_LINK } from "@/lib/orchestrator/documents";
import { DomainError } from "@/lib/orchestrator/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; docId: string }> },
) {
  try {
    checkRateLimit(request);
    const { id, docId: rawDocId } = await params;
    const docId = safeDecodeParam(rawDocId);
    const { record } = await getAuthContext(request, id);
    const doc = record.documents.find((d) => d.id === docId);
    if (!doc) {
      throw new DomainError("NOT_FOUND", "Dokumen tidak ditemukan.");
    }
    const ringkasan = Array.isArray(doc.ringkasanTigaPoin)
      ? doc.ringkasanTigaPoin
      : ["Ringkasan belum tersedia.", "Ringkasan belum tersedia.", "Ringkasan belum tersedia."];
    return NextResponse.json(
      {
        dokumenId: doc.id,
        docId: doc.id,
        docType: doc.docType,
        judul: doc.judul,
        ringkasanTigaPoin: ringkasan.slice(0, 3),
        teksWhatsapp: doc.teksWhatsapp ?? "",
        ...(doc.docType === "form_iasc"
          ? { deepLinkIasc: doc.deepLinkIasc ?? IASC_LINK }
          : {}),
      },
      { status: 200 },
    );
  } catch (err) {
    return jsonError(err);
  }
}
