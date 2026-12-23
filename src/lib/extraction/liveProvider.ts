/**
 * BELA: adapter vision live opsional (lewat env, tanpa secret di repo).
 *
 * Mendukung dua mode provider live:
 * 1. **Gemini Vision API langsung** (tanpa gateway tambahan):
 *    Aktif bila `GEMINI_API_KEY` diisi, atau `BELA_VISION_PROVIDER=gemini`
 *    (+ `BELA_VISION_API_KEY`), atau `BELA_VISION_ENDPOINT` mengarah ke
 *    `generativelanguage.googleapis.com`. Membutuhkan `input.imageBase64`.
 *    Model default: `BELA_VISION_MODEL` || `GEMINI_MODEL` || `gemini-2.5-flash`.
 *
 * 2. **Gateway HTTP generik** (`BELA_VISION_ENDPOINT` + opsional `BELA_VISION_API_KEY`):
 *    POST JSON `{ input: VisionExtractInput, prompt: string, model?: string }`
 *    mengembalikan `{ "lines": string[] }` atau `{ "text": string }`.
 *
 * Retry 1x untuk kegagalan jaringan/timeout/HTTP 5xx/response tidak valid.
 * Tidak pernah mencatat isi gambar atau secret ke log.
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
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

function getGeminiApiKey(): string | null {
  const direct = process.env.GEMINI_API_KEY?.trim();
  if (direct) return direct;
  const provider = process.env.BELA_VISION_PROVIDER?.trim().toLowerCase();
  const endpoint = process.env.BELA_VISION_ENDPOINT?.trim() ?? "";
  if (provider === "gemini" || endpoint.includes("generativelanguage.googleapis.com")) {
    return process.env.BELA_VISION_API_KEY?.trim() || null;
  }
  return null;
}

function shouldUseGeminiDirect(): boolean {
  const provider = process.env.BELA_VISION_PROVIDER?.trim().toLowerCase();
  if (provider === "http" || provider === "custom") return false;
  if (provider === "gemini") return Boolean(getGeminiApiKey());
  const endpoint = process.env.BELA_VISION_ENDPOINT?.trim() ?? "";
  if (endpoint && !endpoint.includes("generativelanguage.googleapis.com")) {
    return false;
  }
  return Boolean(getGeminiApiKey());
}

function getGeminiModel(): string {
  return (
    process.env.BELA_VISION_MODEL?.trim() ||
    process.env.GEMINI_MODEL?.trim() ||
    DEFAULT_GEMINI_MODEL
  );
}

export function isLiveVisionConfigured(): boolean {
  if (shouldUseGeminiDirect()) return true;
  return Boolean(process.env.BELA_VISION_ENDPOINT && process.env.BELA_VISION_ENDPOINT.trim());
}

export function liveVisionProviderLabel(): string {
  if (shouldUseGeminiDirect()) {
    return `gemini_vision:${getGeminiModel()}`;
  }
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

function parseGeminiCandidateText(rawText: string): { lines: string[] } | { error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) return { error: "respons Gemini kosong" };

  // Strip optional markdown code fences (```json ... ```)
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(unfenced) as unknown;
    const fromJson = parseLinesResponse(parsed);
    if ("lines" in fromJson) return fromJson;
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string")) {
      return { lines: parsed as string[] };
    }
  } catch {
    // Fallback: perlakukan sebagai baris teks biasa bila bukan JSON valid
  }

  const fallbackLines = unfenced
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (fallbackLines.length > 0) return { lines: fallbackLines };
  return { error: "respons Gemini tidak memuat baris teks" };
}

async function callGeminiOnce(
  input: VisionExtractInput,
  timeoutMs: number,
): Promise<{ ok: true; lines: string[] } | { ok: false; error: string }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return { ok: false, error: "GEMINI_API_KEY belum dikonfigurasi" };
  if (!input.imageBase64) {
    return { ok: false, error: "byte gambar tidak tersedia untuk Gemini Vision" };
  }
  const model = getGeminiModel();
  const customEndpoint = process.env.BELA_VISION_ENDPOINT?.trim();
  const url =
    customEndpoint && customEndpoint.includes("generativelanguage.googleapis.com")
      ? customEndpoint
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const body = {
      contents: [
        {
          role: "user",
          parts: [
            { text: buildVisionPrompt(input.kind) },
            {
              inline_data: {
                mime_type: input.mimeType || "image/png",
                data: input.imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    };
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, error: `Gemini HTTP ${res.status}` };
    }
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      return { ok: false, error: "respons Gemini bukan JSON valid" };
    }
    const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
      ?.candidates;
    const text = candidates?.[0]?.content?.parts
      ?.map((p) => (typeof p.text === "string" ? p.text : ""))
      .join("\n")
      .trim();
    if (!text) {
      return { ok: false, error: "Gemini tidak mengembalikan teks ekstraksi" };
    }
    const parsed = parseGeminiCandidateText(text);
    if ("error" in parsed) return { ok: false, error: parsed.error };
    return { ok: true, lines: parsed.lines };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? `timeout Gemini setelah ${timeoutMs} ms`
        : `gagal menghubungi Gemini Vision: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callHttpGatewayOnce(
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
  const useGemini = shouldUseGeminiDirect();
  const provider = useGemini ? "gemini_vision" : "live_vision";
  const attempts: ExtractionAttempt[] = [];

  let lastError = "gagal";
  for (let i = 0; i < 2; i += 1) {
    const result = useGemini
      ? await callGeminiOnce(input, timeoutMs)
      : await callHttpGatewayOnce(input, timeoutMs);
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
