/**
 * BELA — helper HTTP API: cookie sesi HttpOnly, auth pemilik, error mapping,
 * parsing JSON/zod, dan rate limit in-memory sederhana.
 */

import { createHash, randomBytes } from "node:crypto";

import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

import { getConfig, type BelaConfig } from "../config";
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
import { logError } from "../logging/logger";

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
  assertAllowedOrigin(request, deps.config);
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

export const MAX_JSON_BODY_BYTES = 128 * 1024;

function isJsonContentType(value: string | null): boolean {
  if (!value) return false;
  const ct = value.split(";")[0].trim().toLowerCase();
  return ct === "application/json" || ct.endsWith("+json");
}

async function readTextLimited(
  request: Request,
  maxBytes: number,
): Promise<string> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader && /^\d+$/.test(lengthHeader.trim())) {
    if (Number.parseInt(lengthHeader.trim(), 10) > maxBytes) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Body permintaan melebihi batas ${maxBytes} byte.`,
        { httpStatus: 413, details: { maxBytes } },
      );
    }
  }
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new DomainError(
          "VALIDATION_ERROR",
          `Body permintaan melebihi batas ${maxBytes} byte.`,
          { httpStatus: 413, details: { maxBytes } },
        );
      }
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof DomainError) throw err;
    throw new DomainError("VALIDATION_ERROR", "Body permintaan tidak dapat dibaca.");
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export async function readJson(request: Request): Promise<unknown> {
  // SEC-09: tolak content-type non-JSON (mis. text/plain) untuk cegah CSRF.
  const contentType = request.headers.get("content-type");
  let text = "";
  try {
    text = await readTextLimited(request, MAX_JSON_BODY_BYTES);
  } catch (err) {
    if (err instanceof DomainError) throw err;
    throw new DomainError("VALIDATION_ERROR", "Body permintaan tidak dapat dibaca.");
  }
  if (!text || text.trim() === "") return {};
  if (!isJsonContentType(contentType)) {
    throw new DomainError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type harus application/json.",
      { httpStatus: 415 },
    );
  }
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

function applyNoStore(response: NextResponse): NextResponse {
  response.headers.set("cache-control", "no-store, private");
  response.headers.set("pragma", "no-cache");
  response.headers.set("vary", "Cookie");
  return response;
}

export function jsonNoStore(data: unknown, status = 200): NextResponse {
  return applyNoStore(NextResponse.json(data, { status }));
}

export function jsonError(error: unknown): NextResponse {
  if (isDomainError(error)) {
    const retryAfter =
      error.code === "RATE_LIMITED" &&
      error.details &&
      typeof error.details.retryAfterSeconds === "number"
        ? Math.max(1, Math.ceil(error.details.retryAfterSeconds))
        : null;
    const response = NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.httpStatus },
    );
    if (retryAfter !== null) {
      response.headers.set("retry-after", String(retryAfter));
    }
    return applyNoStore(response);
  }
  if (error instanceof ToolError) {
    const mapped = TOOL_ERROR_HTTP[error.code] ?? {
      code: "INTERNAL_ERROR" as DomainErrorCode,
      status: 500,
    };
    return applyNoStore(
      NextResponse.json(
        {
          error: {
            code: mapped.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {}),
          },
        },
        { status: mapped.status },
      ),
    );
  }
  if (error instanceof ZodError) {
    return applyNoStore(
      NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; "),
          },
        },
        { status: 400 },
      ),
    );
  }
  // L10-9/L11-3: error 500 selalu dicatat terstruktur tanpa PII/secret.
  logError("api.internal_error", error);
  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "Terjadi kesalahan internal pada server.";
  return applyNoStore(
    NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    ),
  );
}

export function jsonOk(data: unknown, status = 200): NextResponse {
  return jsonNoStore(data, status);
}

// --- Rate limit in-memory sederhana ----------------------------------------
// Catatan jujur: bucket in-memory per instance Node (reset saat restart dan
// tidak dibagi antar-replika). Kunci memakai hash sesi (cookie) bila ada, atau
// IP klien dari hop proxy terakhir (bukan token X-Forwarded-For pertama yang
// bisa dipalsukan klien). Batas mengikuti docs/ARCHITECTURE.md §9: create
// 10/jam dan upload 60/jam per sesi/IP, umum 300/menit.

const buckets = new Map<string, number[]>();

interface RateLimitRule {
  limit: number;
  windowMs: number;
}

const RATE_LIMITS: Record<"create" | "upload" | "general", RateLimitRule> = {
  create: { limit: 10, windowMs: 60 * 60 * 1000 },
  upload: { limit: 60, windowMs: 60 * 60 * 1000 },
  general: { limit: 300, windowMs: 60 * 1000 },
};

export function resetRateLimitForTests(): void {
  buckets.clear();
}

function validIpToken(value: string): string | null {
  const token = value.trim();
  if (!token) return null;
  if (/^[0-9a-fA-F:.]+$/.test(token) && token.length <= 64) return token;
  return null;
}

/** IP dari hop tepercaya terdekat (x-real-ip atau token terakhir XFF). */
export function trustedClientIp(request: Request): string {
  const real = request.headers.get("x-real-ip");
  if (real) {
    const ip = validIpToken(real);
    if (ip) return ip;
  }
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const ip = validIpToken(parts[i]);
      if (ip) return ip;
    }
  }
  return "local";
}

function rateLimitIdentity(
  request: Request,
  kind: "create" | "upload" | "general",
): string {
  // create selalu per IP (cookie belum/tidak boleh dipakai untuk mengakali
  // kuota pembuatan insiden); upload/umum per sesi bila ada, fallback IP.
  if (kind !== "create") {
    const sessionHash = getSessionHashFromRequest(request);
    if (sessionHash) return `sesi-${sessionHash.slice(0, 16)}`;
  }
  return `ip-${trustedClientIp(request)}`;
}

export function checkRateLimit(
  request: Request,
  kind: "create" | "upload" | "general" = "general",
): void {
  if (process.env.BELA_RATE_LIMIT === "off") return;
  const rule = RATE_LIMITS[kind];
  const key = `${kind}:${rateLimitIdentity(request, kind)}`;
  const now = Date.now();
  const existing = (buckets.get(key) ?? []).filter(
    (t) => now - t < rule.windowMs,
  );
  if (existing.length >= rule.limit) {
    buckets.set(key, existing);
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + rule.windowMs - now) / 1000),
    );
    throw new DomainError(
      "RATE_LIMITED",
      "Terlalu banyak permintaan; coba lagi beberapa saat lagi.",
      { details: { retryAfterSeconds, limit: rule.limit, windowMs: rule.windowMs } },
    );
  }
  existing.push(now);
  buckets.set(key, existing);
  if (buckets.size > 5000) {
    for (const [k, times] of buckets) {
      if (times.every((t) => now - t >= rule.windowMs)) buckets.delete(k);
    }
  }
}

/**
 * SEC-09: bila APP_BASE_URL diatur, tolak Origin/Referer lintas-origin pada
 * permintaan mutasi. Header absen (mis. klien API/CLI) dibiarkan lolos;
 * browser modern selalu mengirim Origin untuk POST/PATCH/DELETE lintas-site.
 */
export function assertAllowedOrigin(
  request: Request,
  config: Pick<BelaConfig, "appBaseUrl"> = getConfig(),
): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const base = config.appBaseUrl;
  if (!base) return;
  let expected: string;
  try {
    expected = new URL(base).origin;
  } catch {
    return;
  }
  let candidate: string | null = null;
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") {
    candidate = origin;
  } else {
    const referer = request.headers.get("referer");
    if (referer) {
      try {
        candidate = new URL(referer).origin;
      } catch {
        candidate = null;
      }
    }
  }
  if (!candidate) return;
  let candidateOrigin: string;
  try {
    candidateOrigin = new URL(candidate).origin;
  } catch {
    candidateOrigin = "";
  }
  if (candidateOrigin !== expected) {
    throw new DomainError(
      "FORBIDDEN",
      "Origin/Referer permintaan tidak diizinkan.",
      { httpStatus: 403 },
    );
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
