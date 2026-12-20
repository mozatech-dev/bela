import {
  checkRateLimit,
  getAuthContext,
  jsonError,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * L16-06: unduh berkas .ics tindak lanjut terbaru. Dilindungi cookie sesi
 * pemilik insiden (tanpa token sesi di URL).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { deps, record } = await getAuthContext(request, id);
    const followups = [...record.followups]
      .filter((f) => f.status !== "cancelled" && Boolean(f.icsStorageKey))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const last = followups[followups.length - 1];
    if (!last || !last.icsStorageKey) {
      throw new DomainError(
        "NOT_FOUND",
        "Tindak lanjut belum dijadwalkan untuk insiden ini.",
      );
    }
    const bytes = await deps.storage.get(last.icsStorageKey);
    if (!bytes) {
      throw new DomainError(
        "NOT_FOUND",
        "Berkas .ics tindak lanjut tidak ditemukan di storage.",
      );
    }
    const asciiId = record.id.replace(/[^a-zA-Z0-9-]/g, "");
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="bela-follow-up-${asciiId}.ics"`,
        "cache-control": "no-store, private",
        "pragma": "no-cache",
        "vary": "Cookie",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
