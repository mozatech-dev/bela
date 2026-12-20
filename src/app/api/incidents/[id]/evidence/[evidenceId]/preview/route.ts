import {
  checkRateLimit,
  getAuthContext,
  jsonError,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; evidenceId: string }> },
) {
  try {
    checkRateLimit(request);
    const { id, evidenceId } = await params;
    const { deps, record } = await getAuthContext(request, id);
    const evidence = record.evidences.find((e) => e.id === evidenceId);
    if (!evidence) {
      throw new DomainError("NOT_FOUND", "Bukti tidak ditemukan.");
    }
    if (evidence.kind === "ktp") {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#e5e7eb"/>
  <rect x="24" y="24" width="592" height="352" rx="16" fill="#cbd5e1"/>
  <g filter="url(#blur)">
    <rect x="56" y="64" width="160" height="190" rx="12" fill="#94a3b8"/>
    <rect x="260" y="80" width="300" height="22" rx="6" fill="#94a3b8"/>
    <rect x="260" y="124" width="240" height="22" rx="6" fill="#94a3b8"/>
    <rect x="260" y="168" width="280" height="22" rx="6" fill="#94a3b8"/>
    <rect x="260" y="212" width="200" height="22" rx="6" fill="#94a3b8"/>
  </g>
  <text x="320" y="330" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="18" fill="#1f2937">KTP disamarkan (pratinjau terblur)</text>
  <defs><filter id="blur"><feGaussianBlur stdDeviation="8"/></filter></defs>
</svg>`;
      return new Response(svg, {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "no-store, private",
          "pragma": "no-cache",
          "vary": "Cookie",
          "x-content-type-options": "nosniff",
          "content-disposition": 'inline; filename="ktp-disamarkan.svg"',
          "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        },
      });
    }
    const bytes = await deps.storage.get(evidence.storageKey);
    if (!bytes) {
      throw new DomainError("NOT_FOUND", "Berkas bukti tidak ditemukan di storage.");
    }
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "content-type": evidence.mimeType || "application/octet-stream",
        "cache-control": "no-store, private",
        "pragma": "no-cache",
        "vary": "Cookie",
        "x-content-type-options": "nosniff",
        "content-disposition": `inline; filename="bukti-${evidence.id}"`,
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
