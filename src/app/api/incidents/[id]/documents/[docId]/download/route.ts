import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  safeDecodeParam,
} from "@/lib/api/http";
import { findDraftForDocument } from "@/lib/orchestrator/documents";
import { activeGate2Approval } from "@/lib/orchestrator/envelope";
import { DomainError } from "@/lib/orchestrator/errors";
import { sha256Hex } from "@/lib/orchestrator/documents";
import type { DocumentRecord, IncidentRecord } from "@/lib/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function finalDocAllowedByApproval(
  record: IncidentRecord,
  doc: DocumentRecord,
): boolean {
  const approval = activeGate2Approval(record);
  if (!approval) return false;
  return approval.documentHashes.some(
    (h) =>
      h.dokumenId === doc.id &&
      h.sha256 === doc.sha256 &&
      h.version === doc.version,
  );
}

function servePdf(doc: DocumentRecord, bytes: Buffer, versionLabel: string): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="bela-${doc.docType}-${versionLabel}.pdf"`,
      "cache-control": "no-store, private",
      "pragma": "no-cache",
      "vary": "Cookie",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; docId: string }> },
) {
  try {
    checkRateLimit(request);
    const { id, docId: rawDocId } = await params;
    const docId = safeDecodeParam(rawDocId);
    const { deps, record } = await getAuthContext(request, id);
    const url = new URL(request.url);
    const versionParam =
      url.searchParams.get("version") ?? url.searchParams.get("watermark");
    const version = versionParam ? versionParam.trim().toLowerCase() : null;
    if (version !== null && version !== "" && version !== "draft" && version !== "final") {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Parameter version/watermark tidak dikenal: "${versionParam}". Gunakan draft atau final.`,
      );
    }
    const doc = record.documents.find((d) => d.id === docId);
    if (!doc) {
      throw new DomainError("NOT_FOUND", "Dokumen tidak ditemukan.");
    }
    const approvedNow =
      (record.status === "disetujui" || record.status === "terkirim") &&
      activeGate2Approval(record) !== null;
    const wantFinal = version === "final";
    const wantDraft = version === "draft";

    const resolveFinal = (): DocumentRecord | null => {
      if (doc.watermark === "FINAL" && finalDocAllowedByApproval(record, doc)) {
        return doc;
      }
      const candidates = record.documents.filter(
        (d) =>
          d.watermark === "FINAL" &&
          d.docType === doc.docType &&
          d.judul === doc.judul &&
          finalDocAllowedByApproval(record, d),
      );
      if (candidates.length === 0) return null;
      candidates.sort(
        (a, b) => b.version - a.version || b.renderedAt.localeCompare(a.renderedAt),
      );
      const sameVersion = candidates.find((d) => d.version === doc.version);
      return sameVersion ?? candidates[0];
    };

    if (wantFinal || (!wantDraft && approvedNow)) {
      if (!approvedNow) {
        throw new DomainError(
          "APPROVAL_REQUIRED",
          "Dokumen FINAL hanya tersedia setelah persetujuan Gerbang 2.",
        );
      }
      const finalDoc = resolveFinal();
      if (!finalDoc) {
        throw new DomainError(
          "APPROVAL_REQUIRED",
          "Dokumen FINAL belum tersedia atau tidak cocok dengan hash persetujuan aktif.",
        );
      }
      const bytes = await deps.storage.get(finalDoc.storageKey);
      if (!bytes) {
        throw new DomainError("NOT_FOUND", "Berkas dokumen FINAL tidak ditemukan di storage.");
      }
      const actual = sha256Hex(bytes);
      if (actual !== finalDoc.sha256) {
        throw new DomainError(
          "HASH_MISMATCH",
          "Hash berkas dokumen FINAL tidak cocok dengan hash yang disetujui.",
        );
      }
      return servePdf(finalDoc, bytes, "final");
    }

    // DRAFT (default sebelum approval atau ?version=draft)
    let draftDoc: DocumentRecord | null = null;
    if (doc.watermark === "DRAFT") {
      draftDoc = doc;
    } else {
      draftDoc = findDraftForDocument(record.documents, doc);
      if (!draftDoc) {
        const drafts = record.documents
          .filter((d) => d.watermark === "DRAFT" && d.docType === doc.docType)
          .sort((a, b) => b.version - a.version);
        draftDoc = drafts[0] ?? null;
      }
    }
    if (!draftDoc) {
      throw new DomainError("NOT_FOUND", "Dokumen DRAFT tidak ditemukan.");
    }
    const bytes = await deps.storage.get(draftDoc.storageKey);
    if (!bytes) {
      throw new DomainError("NOT_FOUND", "Berkas dokumen DRAFT tidak ditemukan di storage.");
    }
    return servePdf(draftDoc, bytes, "draft");
  } catch (err) {
    return jsonError(err);
  }
}
