import { NextResponse } from "next/server";

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";
import { addEvidence, buildEnvelope } from "@/lib/orchestrator/service";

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
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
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
    return NextResponse.json(buildEnvelope(record, deps), {
      status: isDuplicate ? 200 : 201,
    });
  } catch (err) {
    return jsonError(err);
  }
}
