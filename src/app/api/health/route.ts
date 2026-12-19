import { NextResponse } from "next/server";

// BELA Sprint 0 — health check tanpa dependensi DB, tanpa secret.
export const dynamic = "force-dynamic";

const SERVICE_VERSION = "0.1.0";

export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "bela",
      version: SERVICE_VERSION,
      time: new Date().toISOString(),
    },
    { status: 200 },
  );
}

export function HEAD() {
  return new Response(null, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
