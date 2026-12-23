/**
 * BELA: penyaji berkas tangkapan layar SINTETIS berlabel untuk tombol demo
 * 1-klik di `/ruang-insiden` (GET /api/demo-fixtures/:name).
 *
 * Hanya mengizinkan daftar berkas sintetis yang terdaftar eksplisit
 * (tanpa path traversal, tanpa berkas pengguna).
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

const ALLOWED_DEMO_FIXTURES: ReadonlySet<string> = new Set([
  "sintetis-01-chat.png",
  "sintetis-02-bukti-kurang.png",
  "sintetis-03-chat.png",
  "sintetis-03-bukti-transfer.png",
  "sintetis-05-chat-a.png",
  "sintetis-05-chat-b.png",
  "sintetis-05-bukti-transfer.png",
]);

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params;
  if (!name || !ALLOWED_DEMO_FIXTURES.has(name)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Contoh berkas sintetis tidak ditemukan." } },
      { status: 404 },
    );
  }
  const filePath = path.resolve(
    process.cwd(),
    "fixtures",
    "screenshots",
    name,
  );
  try {
    const bytes = await readFile(filePath);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "content-type": "image/png",
        "cache-control": "public, max-age=3600",
        "x-bela-synthetic": "true",
      },
    });
  } catch {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Berkas contoh belum tersedia di server." } },
      { status: 404 },
    );
  }
}
