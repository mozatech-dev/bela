/**
 * BELA — helper HTTP API: cookie sesi HttpOnly, auth pemilik, error mapping,
 * parsing JSON/zod, dan rate limit in-memory sederhana.
 */

import { createHash, randomBytes } from "node:crypto";

import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

import { getConfig } from "../config";
import { getRepository } from "../db";
import { getStorage } from "../storage";
import {
  DomainError,
  isDomainError,
  type DomainErrorCode,
} from "../orchestrator/errors";
import { getIncident } from "../orchestrator/service";
import type { IncidentRecord } from "../domain/types";
import { ToolError } from "../tools";

export const SESSION_COOKIE = "bela_session";
export const SESSION_MAX_AGE_SECONDS = 86400;

export function createSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function parseCookieHeader(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    let value = part.slice(idx + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      // biarkan nilai mentah
    }
    if (name) out[name] = value;
  }
  return out;
}

export function getSessionTokenFromRequest(request: Request): string | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies[SESSION_COOKIE];
  return token && token.trim() ? token.trim() : null;
}

export function getSessionHashFromRequest(request: Request): string | null {
  const token = getSessionTokenFromRequest(request);
  return token ? hashSessionToken(token) : null;
}

export function requireSessionHash(request: Request): string {
  const hash = getSessionHashFromRequest(request);
  if (!hash) {
    throw new DomainError(
      "SESSION_INVALID",
      "Cookie sesi tidak ditemukan atau tidak valid.",
    );
  }
  return hash;
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export interface ServiceRuntimeDeps {
  repo: ReturnType<typeof getRepository>;
  storage: ReturnType<typeof getStorage>;
  config: ReturnType<typeof getConfig>;
  now: () => Date;
}

export function getDeps(): ServiceRuntimeDeps {
  return {
    repo: getRepository(),
    storage: getStorage(),
    config: getConfig(),
    now: () => new Date(),
  };
}

export interface AuthContext {
  deps: ServiceRuntimeDeps;
  record: IncidentRecord;
  sessionHash: string;
  sessionRef: string;
}

export async function getAuthContext(
  request: Request,
  incidentId: string,
): Promise<AuthContext> {
  const sessionHash = requireSessionHash(request);
  const deps = getDeps();
  const record = await getIncident(deps, incidentId);
  if (record.sessionHash !== sessionHash) {
    throw new DomainError("NOT_FOUND", "Insiden tidak ditemukan.");
  }
  return {
    deps,
    record,
    sessionHash,
    sessionRef: `sesi-${sessionHash.slice(0, 8)}`,
  };
}

export async function readJson(request: Request): Promise<unknown> {
  let text = "";
  try {
    text = await request.text();
  } catch {
    throw new DomainError("VALIDATION_ERROR", "Body permintaan tidak dapat dibaca.");
  }
  if (!text || text.trim() === "") return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DomainError("VALIDATION_ERROR", "Body JSON tidak valid.");
  }
}

export async function parseBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<T> {
  const raw = await readJson(request);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
    throw new DomainError(
      "VALIDATION_ERROR",
      `Input tidak valid: ${issues
        .map((i) => `${i.path || "(root)"}: ${i.message}`)
        .join("; ")}`,
      { details: { issues } },
    );
  }
  return parsed.data;
}

const TOOL_ERROR_HTTP: Record<string, { code: DomainErrorCode; status: number }> = {
  invalid_input: { code: "VALIDATION_ERROR", status: 400 },
  unavailable: { code: "INTERNAL_ERROR", status: 503 },
  not_configured: { code: "INTERNAL_ERROR", status: 503 },
  rate_limited: { code: "RATE_LIMITED", status: 429 },
  approval_required: { code: "APPROVAL_REQUIRED", status: 403 },
  hash_mismatch: { code: "HASH_MISMATCH", status: 409 },
  delivery_failed: { code: "SMTP_FAILED", status: 502 },
};

export function jsonError(error: unknown): NextResponse {
  if (isDomainError(error)) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.httpStatus },
    );
  }
  if (error instanceof ToolError) {
    const mapped = TOOL_ERROR_HTTP[error.code] ?? {
      code: "INTERNAL_ERROR" as DomainErrorCode,
      status: 500,
    };
    return NextResponse.json(
      {
        error: {
          code: mapped.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: mapped.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        },
      },
      { status: 400 },
    );
  }
  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "Terjadi kesalahan internal pada server.";
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message } },
    { status: 500 },
  );
}

export function jsonOk(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

// --- Rate limit in-memory sederhana ----------------------------------------

const buckets = new Map<string, number[]>();

export function resetRateLimitForTests(): void {
  buckets.clear();
}

function clientKey(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "local";
  const real = request.headers.get("x-real-ip");
  return real?.trim() || "local";
}

export function checkRateLimit(
  request: Request,
  kind: "create" | "general" = "general",
): void {
  if (process.env.BELA_RATE_LIMIT === "off") return;
  const limit = kind === "create" ? 30 : 300;
  const windowMs = kind === "create" ? 60 * 60 * 1000 : 60 * 1000;
  const key = `${kind}:${clientKey(request)}`;
  const now = Date.now();
  const existing = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (existing.length >= limit) {
    buckets.set(key, existing);
    throw new DomainError(
      "RATE_LIMITED",
      "Terlalu banyak permintaan; coba lagi beberapa saat lagi.",
    );
  }
  existing.push(now);
  buckets.set(key, existing);
  if (buckets.size > 5000) {
    for (const [k, times] of buckets) {
      if (times.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
}

// --- Wrapper route ---------------------------------------------------------

export function withErrorHandling<T>(
  handler: () => Promise<T | Response>,
): Promise<T | Response> {
  return handler().catch((err) => jsonError(err));
}

export function safeDecodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
