import { NextResponse } from "next/server";

import { getRepository } from "@/lib/db";
import type { BelaRepository } from "@/lib/db/repository";
import { logError } from "@/lib/logging/logger";
import { getStorage } from "@/lib/storage";
import type { ObjectStorage } from "@/lib/storage/storage";

// BELA — liveness cepat (default) + readiness dalam (`?deep=1`, L11-3).
export const dynamic = "force-dynamic";

const SERVICE_VERSION = "0.1.0";

export interface ReadinessDeps {
  repo: Pick<BelaRepository, "ping">;
  storage: Pick<ObjectStorage, "checkWritable">;
}

export interface ReadinessResult {
  ok: boolean;
  checks: { db: "ok" | "error"; storage: "ok" | "error" };
}

export async function runReadinessCheck(
  deps: ReadinessDeps,
): Promise<ReadinessResult> {
  let dbOk = true;
  let storageOk = true;
  try {
    await deps.repo.ping();
  } catch (err) {
    dbOk = false;
    logError("health.db_failed", err);
  }
  try {
    if (deps.storage.checkWritable) {
      await deps.storage.checkWritable();
    }
  } catch (err) {
    storageOk = false;
    logError("health.storage_failed", err);
  }
  return {
    ok: dbOk && storageOk,
    checks: {
      db: dbOk ? "ok" : "error",
      storage: storageOk ? "ok" : "error",
    },
  };
}

function baseBody(status: "ok" | "degraded"): Record<string, unknown> {
  return {
    status,
    service: "bela",
    version: SERVICE_VERSION,
    time: new Date().toISOString(),
  };
}

export async function GET(request?: Request) {
  const deep =
    request !== undefined &&
    new URL(request.url).searchParams.get("deep") === "1";
  if (!deep) {
    return NextResponse.json(baseBody("ok"), { status: 200 });
  }
  const result = await runReadinessCheck({
    repo: getRepository(),
    storage: getStorage(),
  });
  return NextResponse.json(
    {
      ...baseBody(result.ok ? "ok" : "degraded"),
      checks: result.checks,
    },
    { status: result.ok ? 200 : 503 },
  );
}

export function HEAD() {
  return new Response(null, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
