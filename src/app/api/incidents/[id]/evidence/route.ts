
import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  jsonNoStore,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";
import { addEvidence, buildEnvelope } from "@/lib/orchestrator/service";
import { readMultipartFormLimited, MAX_UPLOAD_FILE_BYTES } from "@/lib/security/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isFileLike(value: unknown): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === "function" &&
    typeof (value as { name?: unknown }).name === "string"
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request, "upload");
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    let form: FormData;
    try {
      form = await readMultipartFormLimited(request);
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError(
        "VALIDATION_ERROR",
        "Body unggahan harus multipart/form-data dengan field file.",
      );
    }
    const candidates = [
      ...form.getAll("file"),
      ...form.getAll("files"),
    ].filter(isFileLike);
    if (candidates.length === 0) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Tidak ada berkas yang diunggah (field 'file').",
      );
    }
    const kindRaw = form.get("kind");
    const kind = typeof kindRaw === "string" && kindRaw.trim() ? kindRaw.trim() : null;
    const beforeCount = record.evidences.length;
    const hasil: Array<{
      fileName: string;
      duplikat: boolean;
      evidenceId: string | null;
    }> = [];
    for (const file of candidates) {
      if (file.size > MAX_UPLOAD_FILE_BYTES) {
        throw new DomainError(
          "UPLOAD_TOO_LARGE",
          "Ukuran berkas melebihi batas 10 MB.",
        );
      }
      const beforeIds = new Set(record.evidences.map((e) => e.id));
      const buffer = Buffer.from(await file.arrayBuffer());
      await addEvidence(deps, record, {
        fileName: file.name,
        mimeType: file.type,
        buffer,
        kind,
      });
      const added = record.evidences.find((e) => !beforeIds.has(e.id));
      if (added) {
        hasil.push({ fileName: file.name, duplikat: false, evidenceId: added.id });
      } else {
        const dupId =
          typeof record.meta.lastUploadDuplicate === "string"
            ? record.meta.lastUploadDuplicate
            : null;
        hasil.push({ fileName: file.name, duplikat: true, evidenceId: dupId });
      }
    }
    const createdNew = record.evidences.length > beforeCount;
    const duplicateItems = hasil.filter((h) => h.duplikat);
    const anyDuplicate = duplicateItems.length > 0;
    const lastDuplicateId =
      duplicateItems[duplicateItems.length - 1]?.evidenceId ?? null;
    const lastId = hasil[hasil.length - 1]?.evidenceId ?? null;
    return jsonNoStore(
      {
        ...buildEnvelope(record, deps),
        // Kontrak L16-05 (aditif, kompatibel klien lama): penanda duplikat
        // untuk UI unggah; juga tersedia per berkas di `upload.hasil`.
        duplikat: anyDuplicate,
        duplicate: anyDuplicate,
        evidenceId: anyDuplicate ? lastDuplicateId : lastId,
        duplikatDari: anyDuplicate ? lastDuplicateId : null,
        upload: {
          duplikat: anyDuplicate,
          evidenceId: anyDuplicate ? lastDuplicateId : lastId,
          hasil,
        },
      },
      createdNew ? 201 : 200,
    );
  } catch (err) {
    return jsonError(err);
  }
}
