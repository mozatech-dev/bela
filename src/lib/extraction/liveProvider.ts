/**
 * BELA — adapter vision live opsional (lewat env, tanpa secret di repo).
 *
 * Env:
 *   BELA_VISION_ENDPOINT   URL endpoint live (POST JSON). Wajib untuk mode live.
 *   BELA_VISION_API_KEY    opsional; dikirim sebagai header Authorization Bearer.
 *   BELA_VISION_MODEL      opsional; disertakan di body (tanpa data sensitif).
 *   BELA_VISION_TIMEOUT_MS opsional; default 30000 ms (ARCHITECTURE §4.2).
 *
 * Endpoint menerima:
 *   POST JSON { input: VisionExtractInput, prompt: string, model?: string }
 * dan mengembalikan salah satu:
 *   200 { "lines": string[] }
 *   200 { "text": string }          (dipecah per baris)
 *   200 { "ok": false, "error": "..." }
 * Gateway endpoint bertanggung jawab mengambil berkas dari storageKey privat;
 * adapter ini tidak membaca storage dan tidak pernah mencatat isi gambar/secret.
 *
 * Retry 1x untuk kegagalan jaringan/timeout/HTTP 5xx/response tidak valid.
 */

import type { ExtractionAttempt } from "../contracts/report";
import type { VisionExtractInput } from "../contracts/tools";
import { buildVisionPrompt } from "./prompt";

export interface LiveVisionResult {
  ok: boolean;
  lines: string[];
  error: string | null;
  attempts: ExtractionAttempt[];
  providerLabel: string;
}

const DEFAULT_TIMEOUT_MS = 30000;

export function isLiveVisionConfigured(): boolean {
  return Boolean(process.env.BELA_VISION_ENDPOINT && process.env.BELA_VISION_ENDPOINT.trim());
}

export function liveVisionProviderLabel(): string {
  const model = process.env.BELA_VISION_MODEL?.trim();
  return model ? `live_vision:${model}` : "live_vision";
}

function parseLinesResponse(payload: unknown): { lines: string[] } | { error: string } {
  if (typeof payload !== "object" || payload === null) {
    return { error: "response live bukan objek JSON" };
  }
  const obj = payload as Record<string, unknown>;
  if (obj.ok === false) {
    return { error: typeof obj.error === "string" ? obj.error : "provider melaporkan gagal" };
  }
  if (Array.isArray(obj.lines)) {
    if (!obj.lines.every((x) => typeof x === "string")) {
      return { error: "response.lines harus array string" };
    }
    return { lines: obj.lines as string[] };
  }
  if (typeof obj.text === "string") {
    return { lines: obj.text.split(/\r?\n/).filter((l) => l.trim().length > 0) };
  }
  return { error: "response live tidak memuat lines atau text" };
}

async function callOnce(
  input: VisionExtractInput,
  timeoutMs: number,
): Promise<{ ok: true; lines: string[] } | { ok: false; error: string }> {
  const endpoint = process.env.BELA_VISION_ENDPOINT?.trim();
  if (!endpoint) return { ok: false, error: "BELA_VISION_ENDPOINT belum dikonfigurasi" };
  const apiKey = process.env.BELA_VISION_API_KEY?.trim();
  const model = process.env.BELA_VISION_MODEL?.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    const body: Record<string, unknown> = {
      input,
      prompt: buildVisionPrompt(input.kind),
    };
    if (model) body.model = model;
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      return { ok: false, error: "response live bukan JSON valid" };
    }
    const parsed = parseLinesResponse(payload);
    if ("error" in parsed) return { ok: false, error: parsed.error };
    return { ok: true, lines: parsed.lines };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? `timeout setelah ${timeoutMs} ms`
        : `gagal menghubungi endpoint live: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function callLiveVision(input: VisionExtractInput): Promise<LiveVisionResult> {
  const timeoutEnv = Number(process.env.BELA_VISION_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutEnv) && timeoutEnv > 0 ? timeoutEnv : DEFAULT_TIMEOUT_MS;
  const provider = "live_vision";
  const attempts: ExtractionAttempt[] = [];

  let lastError = "gagal";
  for (let i = 0; i < 2; i += 1) {
    const result = await callOnce(input, timeoutMs);
    attempts.push({
      provider,
      evidenceId: input.evidenceId,
      ok: result.ok,
      error: result.ok ? null : result.error,
    });
    if (result.ok) {
      return {
        ok: true,
        lines: result.lines,
        error: null,
        attempts,
        providerLabel: liveVisionProviderLabel(),
      };
    }
    lastError = result.error;
  }
  return {
    ok: false,
    lines: [],
    error: lastError,
    attempts,
    providerLabel: liveVisionProviderLabel(),
  };
}
