/**
 * BELA — hardening unggahan (L04-07): batas body multipart saat dibaca dan
 * sniff magic bytes JPEG/PNG/WebP/PDF. Tanpa dependency baru.
 */

import { DomainError } from "../orchestrator/errors";

export const MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024;
/** Batas total body multipart satu permintaan (beberapa berkas + boundary). */
export const MAX_MULTIPART_BODY_BYTES = 25 * 1024 * 1024;

export async function readMultipartFormLimited(
  request: Request,
): Promise<FormData> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader && /^\d+$/.test(lengthHeader.trim())) {
    if (Number.parseInt(lengthHeader.trim(), 10) > MAX_MULTIPART_BODY_BYTES) {
      throw new DomainError(
        "UPLOAD_TOO_LARGE",
        "Ukuran body unggahan melebihi batas yang diizinkan.",
        { details: { maxBytes: MAX_MULTIPART_BODY_BYTES } },
      );
    }
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Body unggahan harus multipart/form-data dengan field file.",
    );
  }
  if (!request.body) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Body unggahan harus multipart/form-data dengan field file.",
    );
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_MULTIPART_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new DomainError(
          "UPLOAD_TOO_LARGE",
          "Ukuran body unggahan melebihi batas yang diizinkan.",
          { details: { maxBytes: MAX_MULTIPART_BODY_BYTES } },
        );
      }
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof DomainError) throw err;
    throw new DomainError(
      "VALIDATION_ERROR",
      "Body unggahan tidak dapat dibaca.",
    );
  }
  const body = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  // Rekonstruksi Request dengan body yang sudah dibatasi untuk formData().
  const limited = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: new Uint8Array(body),
  });
  return limited.formData();
}

export type SniffedMime =
  | "image/png"
  | "image/jpeg"
  | "image/webp"
  | "application/pdf"
  | "text/plain"
  | "unknown";

function startsWithBytes(buf: Uint8Array, bytes: number[]): boolean {
  if (buf.length < bytes.length) return false;
  return bytes.every((b, i) => buf[i] === b);
}

function isLikelyText(buf: Uint8Array): boolean {
  if (buf.length === 0) return false;
  if (buf.includes(0)) return false;
  // Valid UTF-8 dan tidak mengandung byte kontrol biner berlebihan.
  let control = 0;
  for (let i = 0; i < buf.length; i += 1) {
    const b = buf[i];
    if (b < 9 || (b > 13 && b < 32)) control += 1;
  }
  if (control > Math.max(2, Math.floor(buf.length * 0.02))) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buf);
    return true;
  } catch {
    return false;
  }
}

/** Deteksi tipe dari magic bytes; teks polos dideteksi dari isi valid UTF-8. */
export function sniffUploadMime(buf: Uint8Array): SniffedMime {
  if (startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWithBytes(buf, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (
    buf.length >= 12 &&
    startsWithBytes(buf, [0x52, 0x49, 0x46, 0x46]) &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  if (
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return "application/pdf";
  }
  if (isLikelyText(buf)) return "text/plain";
  return "unknown";
}

/** Cocokkan MIME yang diklaim klien dengan isi berkas; mismatch -> 415. */
export function assertUploadMimeMatches(
  declaredMime: string,
  buf: Uint8Array,
): void {
  const declared = declaredMime.split(";")[0].trim().toLowerCase();
  const sniffed = sniffUploadMime(buf);
  const compatible =
    (declared === "image/png" && sniffed === "image/png") ||
    (declared === "image/jpeg" && sniffed === "image/jpeg") ||
    (declared === "image/webp" && sniffed === "image/webp") ||
    (declared === "application/pdf" && sniffed === "application/pdf") ||
    ((declared === "text/plain" || declared === "text/uri-list") &&
      sniffed === "text/plain");
  if (!compatible) {
    throw new DomainError(
      "UNSUPPORTED_FILE_TYPE",
      `Isi berkas tidak cocok dengan tipe yang dideklarasikan (${declared || "tanpa tipe"}).`,
      { details: { declaredMime: declared, detected: sniffed } },
    );
  }
}
