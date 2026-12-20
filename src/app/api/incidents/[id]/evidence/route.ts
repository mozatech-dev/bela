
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
    for (const file of candidates) {
      if (file.size > MAX_UPLOAD_FILE_BYTES) {
        throw new DomainError(
          "UPLOAD_TOO_LARGE",
          "Ukuran berkas melebihi batas 10 MB.",
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      await addEvidence(deps, record, {
        fileName: file.name,
        mimeType: file.type,
        buffer,
        kind,
      });
    }
    const createdNew = record.evidences.length > beforeCount;
    const isDuplicate = !createdNew && Boolean(record.meta.lastUploadDuplicate);
    return jsonNoStore(
      buildEnvelope(record, deps),
      isDuplicate ? 200 : 201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
