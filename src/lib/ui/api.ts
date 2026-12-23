/**
 * BELA: adapter API UI (kontrak ARCHITECTURE §7).
 *
 * Semua mutasi lewat modul ini: fetch same-origin + credentials "same-origin",
 * penanganan error seragam `{ error: { code, message, details? } }`,
 * timeout/abort, dan error jaringan yang jujur.
 *
 * TIDAK ADA auto-send: deliver hanya dipanggil dari aksi eksplisit pengguna.
 */

import type { FieldOption } from "../contracts/report";
import { labelField } from "./mapping";
import { bersihkanPelapor, type PelaporInput } from "./pelapor";

const DEFAULT_TIMEOUT_MS = 20_000;

export type KodeErrorApi =
  | "VALIDATION_ERROR"
  | "CONSENT_REQUIRED"
  | "SESSION_INVALID"
  | "FORBIDDEN"
  | "APPROVAL_REQUIRED"
  | "NOT_FOUND"
  | "INCIDENT_EXPIRED"
  | "ILLEGAL_TRANSITION"
  | "GATE1_NOT_PASSED"
  | "APPROVAL_LOCKED"
  | "HASH_MISMATCH"
  | "UPLOAD_LIMIT_REACHED"
  | "UPLOAD_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "RATE_LIMITED"
  | "SMTP_FAILED"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "ABORTED"
  | "UNKNOWN";

export class ApiError extends Error {
  readonly status: number;
  readonly code: KodeErrorApi | string;
  readonly details: unknown;
  readonly isNetwork: boolean;

  constructor(params: {
    status?: number;
    code?: KodeErrorApi | string;
    message?: string;
    details?: unknown;
    isNetwork?: boolean;
  }) {
    super(params.message ?? "Permintaan belum berhasil.");
    this.name = "ApiError";
    this.status = params.status ?? 0;
    this.code = params.code ?? "UNKNOWN";
    this.details = params.details;
    this.isNetwork = params.isNetwork ?? false;
  }
}

export interface PesanErrorUI {
  kode: string;
  judul: string;
  pesan: string;
  bolehCobaLagi: boolean;
  blockers?: string[];
}

function labelBlockerGerbang1(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const idx = s.indexOf(":");
  const jenis = idx >= 0 ? s.slice(0, idx) : s;
  const nilai = idx >= 0 ? s.slice(idx + 1) : "";
  if (jenis === "wajib_kosong" && nilai) return `${labelField(nilai)} belum ada`;
  if (jenis === "wajib_konflik" && nilai) return `${labelField(nilai)} perlu Anda pilih`;
  if (jenis === "pertanyaan_tinggi_terbuka" && nilai) {
    return `${nilai} pertanyaan wajib masih menunggu jawaban`;
  }
  if (jenis === "low_confidence" && nilai) {
    return `${labelField(nilai)} berkeyakinan rendah, perlu dikonfirmasi`;
  }
  if (jenis === "dokumen_belum_ada") {
    return nilai ? `dokumen ${nilai} belum dibuat` : "dokumen belum dibuat";
  }
  if (jenis === "dokumen_usang") {
    return nilai ? `dokumen ${nilai} perlu dirakit ulang` : "dokumen perlu dirakit ulang";
  }
  return s;
}

export function daftarBlockerGerbang1(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const d = details as Record<string, unknown>;
  const out: string[] = [];
  const push = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const label = labelBlockerGerbang1(raw);
    if (label && !out.includes(label)) out.push(label);
  };
  if (Array.isArray(d.blockers)) {
    for (const b of d.blockers) push(b);
  }
  if (Array.isArray(d.wajibKosong)) {
    for (const p of d.wajibKosong) push(`wajib_kosong:${String(p)}`);
  }
  if (Array.isArray(d.wajibKonflik)) {
    for (const p of d.wajibKonflik) push(`wajib_konflik:${String(p)}`);
  }
  if (typeof d.pertanyaanTinggiTerbuka === "number" && d.pertanyaanTinggiTerbuka > 0) {
    push(`pertanyaan_tinggi_terbuka:${d.pertanyaanTinggiTerbuka}`);
  }
  return out;
}

const STATUS_KE_CODES: Record<number, string> = {
  400: "VALIDATION_ERROR",
  401: "SESSION_INVALID",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "ILLEGAL_TRANSITION",
  410: "INCIDENT_EXPIRED",
  413: "UPLOAD_TOO_LARGE",
  415: "UNSUPPORTED_FILE_TYPE",
  429: "RATE_LIMITED",
  502: "SMTP_FAILED",
  500: "INTERNAL_ERROR",
};

export function petakanErrorApi(err: unknown): PesanErrorUI {
  const apiErr =
    err instanceof ApiError
      ? err
      : new ApiError({
          code: "UNKNOWN",
          message: err instanceof Error ? err.message : undefined,
        });
  const code = String(apiErr.code || "UNKNOWN").toUpperCase();
  const detailMsg =
    code !== "UNKNOWN" && apiErr.message && apiErr.message !== apiErr.code
      ? apiErr.message
      : "";

  switch (code) {
    case "VALIDATION_ERROR":
      return {
        kode: code,
        judul: "Isian belum sesuai",
        pesan: detailMsg || "Ada isian yang belum sesuai. Periksa lagi lalu coba lagi.",
        bolehCobaLagi: true,
      };
    case "CONSENT_REQUIRED":
      return {
        kode: code,
        judul: "Persetujuan diperlukan",
        pesan: "Centang persetujuan pemrosesan data sebelum mengunggah bukti.",
        bolehCobaLagi: true,
      };
    case "SESSION_INVALID":
      return {
        kode: code,
        judul: "Sesi tidak berlaku",
        pesan: "Sesi Anda tidak dikenali. Mulai insiden baru untuk melanjutkan.",
        bolehCobaLagi: false,
      };
    case "FORBIDDEN":
      return {
        kode: code,
        judul: "Akses ditolak",
        pesan: "Anda tidak bisa membuka atau mengubah insiden ini.",
        bolehCobaLagi: false,
      };
    case "APPROVAL_REQUIRED":
      return {
        kode: code,
        judul: "Belum disetujui",
        pesan: "Dokumen final baru tersedia setelah Anda menekan Setujui.",
        bolehCobaLagi: false,
      };
    case "NOT_FOUND":
      return {
        kode: code,
        judul: "Ruang insiden tidak ditemukan",
        pesan: "Tautan mungkin sudah kedaluwarsa atau insiden sudah dihapus.",
        bolehCobaLagi: false,
      };
    case "INCIDENT_EXPIRED":
      return {
        kode: code,
        judul: "Sesi ini sudah berakhir",
        pesan:
          "Sesi ini sudah berakhir dan datanya sudah dihapus otomatis setelah 24 jam.",
        bolehCobaLagi: false,
      };
    case "ILLEGAL_TRANSITION":
      return {
        kode: code,
        judul: "Belum bisa dilakukan sekarang",
        pesan: detailMsg || "Tindakan ini belum bisa dilakukan pada status insiden saat ini.",
        bolehCobaLagi: true,
      };
    case "GATE1_NOT_PASSED": {
      const blockers = daftarBlockerGerbang1(apiErr.details);
      const dasar =
        detailMsg ||
        "Masih ada field wajib atau pertanyaan yang harus diselesaikan sebelum menyetujui.";
      const rincian =
        blockers.length > 0 ? ` Yang perlu diselesaikan: ${blockers.join("; ")}.` : "";
      return {
        kode: code,
        judul: "Gerbang 1 belum lulus",
        pesan: `${dasar}${rincian}`,
        bolehCobaLagi: true,
        ...(blockers.length > 0 ? { blockers } : {}),
      };
    }
    case "APPROVAL_LOCKED":
      return {
        kode: code,
        judul: "Berkas terkunci",
        pesan: detailMsg || "Batalkan persetujuan terlebih dahulu bila ingin mengubah berkas.",
        bolehCobaLagi: false,
      };
    case "HASH_MISMATCH":
      return {
        kode: code,
        judul: "Berkas berubah",
        pesan: detailMsg || "Isi berkas berubah setelah disetujui. Setujui ulang berkas terbaru.",
        bolehCobaLagi: false,
      };
    case "UPLOAD_LIMIT_REACHED":
      return {
        kode: code,
        judul: "Batas bukti tercapai",
        pesan: "Batas 20 gambar per kasus tercapai. Hapus satu bukti atau mulai insiden baru.",
        bolehCobaLagi: false,
      };
    case "UPLOAD_TOO_LARGE":
      return {
        kode: code,
        judul: "File terlalu besar",
        pesan: "Ukuran file melebihi 10 MB. Pilih file yang lebih kecil.",
        bolehCobaLagi: true,
      };
    case "UNSUPPORTED_FILE_TYPE":
      return {
        kode: code,
        judul: "Format file tidak didukung",
        pesan: "Format yang didukung: JPG, PNG, WEBP, PDF.",
        bolehCobaLagi: true,
      };
    case "RATE_LIMITED":
      return {
        kode: code,
        judul: "Terlalu banyak percobaan",
        pesan: "Tunggu sebentar lalu coba lagi.",
        bolehCobaLagi: true,
      };
    case "SMTP_FAILED":
      return {
        kode: code,
        judul: "Email ke bank belum terkirim",
        pesan:
          detailMsg ||
          "Email ke bank belum terkirim. Berkas tetap tersimpan dan berstatus disetujui.",
        bolehCobaLagi: true,
      };
    case "INTERNAL_ERROR":
      return {
        kode: code,
        judul: "Ada gangguan di layar ini",
        pesan: "Ada gangguan di layar ini. Data insiden Anda tidak hilang. Muat ulang atau coba lagi.",
        bolehCobaLagi: true,
      };
    case "NETWORK_ERROR":
      return {
        kode: code,
        judul: "Koneksi terputus",
        pesan: "Koneksi ke server terputus. Data yang sudah tersimpan tetap aman. Coba lagi.",
        bolehCobaLagi: true,
      };
    case "TIMEOUT":
      return {
        kode: code,
        judul: "Server terlalu lama merespons",
        pesan: "Permintaan belum selesai. Coba lagi; data yang sudah tersimpan tetap aman.",
        bolehCobaLagi: true,
      };
    case "ABORTED":
      return {
        kode: code,
        judul: "Dibatalkan",
        pesan: "Tindakan dibatalkan.",
        bolehCobaLagi: true,
      };
    default:
      return {
        kode: code,
        judul: "Permintaan belum berhasil",
        pesan:
          detailMsg ||
          "Permintaan belum berhasil. Data yang sudah tersimpan tetap aman. Coba lagi.",
        bolehCobaLagi: true,
      };
  }
}

function ekstrakErrorBody(body: unknown, status: number): {
  code: string;
  message: string;
  details: unknown;
} {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const errObj =
      b.error && typeof b.error === "object" && !Array.isArray(b.error)
        ? (b.error as Record<string, unknown>)
        : null;
    if (errObj) {
      const code = typeof errObj.code === "string" && errObj.code ? errObj.code : STATUS_KE_CODES[status] ?? "UNKNOWN";
      const message = typeof errObj.message === "string" ? errObj.message : "";
      return { code: code.toUpperCase(), message, details: errObj.details };
    }
    if (typeof b.error === "string") {
      return { code: STATUS_KE_CODES[status] ?? "UNKNOWN", message: b.error, details: undefined };
    }
    if (typeof b.message === "string") {
      return { code: STATUS_KE_CODES[status] ?? "UNKNOWN", message: b.message, details: b.details };
    }
  }
  return { code: STATUS_KE_CODES[status] ?? "UNKNOWN", message: "", details: undefined };
}

async function bacaJsonAman(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

interface RequestOpts {
  method?: string;
  body?: unknown;
  json?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  allowStatuses?: number[];
}

/** Fetch JSON same-origin dengan timeout + abort + error seragam. */
export async function apiRequest<T = unknown>(
  path: string,
  opts: RequestOpts = {},
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  let bodyInit: BodyInit | undefined;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.json !== undefined) {
    headers["Content-Type"] = "application/json";
    bodyInit = JSON.stringify(opts.json);
  } else if (opts.body !== undefined) {
    bodyInit = opts.body as BodyInit;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.json !== undefined || opts.body !== undefined ? "POST" : "GET"),
      headers,
      body: bodyInit,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (opts.signal) opts.signal.removeEventListener("abort", onExternalAbort);
    if (timedOut) {
      throw new ApiError({ code: "TIMEOUT", message: "Server terlalu lama merespons.", isNetwork: true });
    }
    if (opts.signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
      throw new ApiError({ code: "ABORTED", message: "Permintaan dibatalkan.", isNetwork: true });
    }
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Koneksi ke server terputus.",
      isNetwork: true,
    });
  }
  clearTimeout(timer);
  if (opts.signal) opts.signal.removeEventListener("abort", onExternalAbort);

  const data = await bacaJsonAman(res);
  if (res.ok) {
    return data as T;
  }
  if (opts.allowStatuses?.includes(res.status)) {
    return data as T;
  }
  const { code, message, details } = ekstrakErrorBody(data, res.status);
  throw new ApiError({ status: res.status, code, message, details });
}

function enc(v: string): string {
  return encodeURIComponent(v);
}

const base = (id: string) => `/api/incidents/${enc(id)}`;

// ---------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------

export function createIncident(
  consent: boolean,
  victim?: PelaporInput | null,
): Promise<unknown> {
  const payload: Record<string, unknown> = { consent };
  if (victim) {
    const bersih = bersihkanPelapor(victim);
    if (Object.keys(bersih).length > 0) payload.victim = bersih;
  }
  return apiRequest("/api/incidents", { method: "POST", json: payload });
}

export function getIncident(id: string): Promise<unknown> {
  return apiRequest(base(id), { method: "GET" });
}

export async function deleteIncident(id: string): Promise<void> {
  await apiRequest(base(id), { method: "DELETE" });
}

export function runIncident(id: string): Promise<unknown> {
  return apiRequest(`${base(id)}/run`, { method: "POST", json: {}, timeoutMs: 120_000 });
}

export interface AgentStreamStep {
  stepNo: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  status: "running" | "completed" | "failed";
  summary: string | null;
  ts: string;
}

/**
 * Jalankan agen via SSE (`POST /api/incidents/:id/run/stream`) agar progres
 * 6 langkah tampil real-time. Fallback otomatis ke `runIncident` bila endpoint
 * stream tidak tersedia.
 */
export async function runIncidentStream(
  id: string,
  opts: {
    onStep?: (step: AgentStreamStep) => void;
    timeoutMs?: number;
  } = {},
): Promise<unknown> {
  const timeoutMs = opts.timeoutMs ?? 120_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base(id)}/run/stream`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: "{}",
      signal: controller.signal,
    });

    if (res.status === 404 || res.status === 405) {
      return runIncident(id);
    }

    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!res.ok) {
      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        // abaikan
      }
      const errObj =
        data && typeof data === "object" && "error" in data
          ? (data as { error?: { code?: string; message?: string; details?: unknown } }).error
          : undefined;
      throw new ApiError({
        status: res.status,
        code: errObj?.code ?? (res.status === 409 ? "ILLEGAL_TRANSITION" : "INTERNAL_ERROR"),
        message: errObj?.message ?? `Permintaan gagal (HTTP ${res.status}).`,
        details: errObj?.details,
      });
    }

    if (!ct.includes("text/event-stream") || !res.body) {
      return res.json();
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let finalIncident: unknown = null;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep = buffer.indexOf("\n\n");
      while (sep >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        sep = buffer.indexOf("\n\n");
        const dataLine = block
          .split(/\r?\n/)
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trim())
          .join("\n");
        if (!dataLine) continue;
        let evt: Record<string, unknown>;
        try {
          evt = JSON.parse(dataLine) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (evt.type === "step" && typeof evt.stepNo === "number") {
          opts.onStep?.({
            stepNo: evt.stepNo as 1 | 2 | 3 | 4 | 5 | 6,
            name: typeof evt.name === "string" ? evt.name : `Langkah ${evt.stepNo}`,
            status:
              evt.status === "completed" || evt.status === "failed"
                ? evt.status
                : "running",
            summary: typeof evt.summary === "string" ? evt.summary : null,
            ts: typeof evt.ts === "string" ? evt.ts : new Date().toISOString(),
          });
        } else if (evt.type === "done" && "incident" in evt) {
          finalIncident = evt.incident;
        } else if (evt.type === "error") {
          const errObj =
            evt.error && typeof evt.error === "object"
              ? (evt.error as { code?: string; message?: string })
              : undefined;
          throw new ApiError({
            status: 500,
            code: errObj?.code ?? "INTERNAL_ERROR",
            message: errObj?.message ?? "Agen gagal dijalankan.",
          });
        }
      }
    }

    return finalIncident;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError({
        code: "TIMEOUT",
        message: "Permintaan ke agen terlalu lama. Coba lagi.",
        isNetwork: true,
      });
    }
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Koneksi ke server terputus saat menjalankan agen.",
      isNetwork: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

export interface AnswerInput {
  questionId: string;
  field?: string;
  value: FieldOption | boolean | null | { buktiId: string };
  skipped?: boolean;
}

/**
 * Kirim jawaban ask-back. Backend belum mempublikasikan bentuk body baku di
 * ARCHITECTURE §7; kita memakai bentuk array `{ answers: [{ questionId, ... }] }`
 * dan hanya mencoba bentuk alternatif bila server menolak validasi (400/422).
 */
export async function submitAnswers(id: string, answers: AnswerInput[]): Promise<unknown> {
  // Bentuk utama mengikuti kontrak terkunci:
  // { answers: [{ questionId, value, skipped? }] }.
  const shapes: unknown[] = [
    {
      answers: answers.map((a) => ({
        questionId: a.questionId,
        value: a.skipped ? null : a.value,
        ...(a.skipped ? { skipped: true } : {}),
      })),
    },
    {
      answers: answers.map((a) => ({
        questionId: a.questionId,
        id: a.questionId,
        ...(a.field !== undefined ? { field: a.field } : {}),
        value: a.skipped ? null : a.value,
        ...(a.skipped ? { skipped: true } : {}),
      })),
    },
    {
      answers: answers.map((a) => ({
        id: a.questionId,
        value: a.skipped ? null : a.value,
        ...(a.skipped ? { skipped: true } : {}),
      })),
    },
    { answers: Object.fromEntries(answers.map((a) => [a.questionId, a.skipped ? null : a.value])) },
  ];
  let lastErr: unknown = null;
  for (const shape of shapes) {
    try {
      return await apiRequest(`${base(id)}/answers`, {
        method: "POST",
        json: shape,
        timeoutMs: 120_000,
      });
    } catch (err) {
      lastErr = err;
      if (
        err instanceof ApiError &&
        (err.status === 400 || err.status === 422) &&
        ["VALIDATION_ERROR", "UNKNOWN"].includes(String(err.code).toUpperCase())
      ) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export interface PatchFactBody {
  value?: string | number | null | FieldOption | FieldOption[];
  optionIndex?: number;
  confirm?: boolean;
}

export function patchFact(
  id: string,
  factId: string,
  body: PatchFactBody,
): Promise<unknown> {
  // Kontrak terkunci: body { value, optionIndex? }. Konfirmasi nilai yang sama
  // dikirim sebagai { value } agar field ditandai terkonfirmasi/dikoreksi server.
  const payload: Record<string, unknown> = {};
  if (body.optionIndex !== undefined) payload.optionIndex = body.optionIndex;
  if (body.value !== undefined || body.optionIndex === undefined) {
    payload.value = body.value;
  }
  return apiRequest(`${base(id)}/facts/${enc(factId)}`, {
    method: "PATCH",
    json: payload,
    timeoutMs: 60_000,
  });
}

export function renderDocuments(id: string, docTypes?: string[]): Promise<unknown> {
  const body = docTypes && docTypes.length > 0 ? { docTypes } : {};
  return apiRequest(`${base(id)}/documents/render`, {
    method: "POST",
    json: body,
    timeoutMs: 120_000,
  });
}

export function approveIncident(
  id: string,
  documentHashes?: Array<{ dokumenId: string; sha256: string }>,
): Promise<unknown> {
  const body: Record<string, unknown> = {};
  if (documentHashes && documentHashes.length > 0) body.documentHashes = documentHashes;
  return apiRequest(`${base(id)}/approve`, {
    method: "POST",
    json: body,
    timeoutMs: 120_000,
  });
}

export function revokeApproval(id: string, reason?: string): Promise<unknown> {
  return apiRequest(`${base(id)}/revoke`, {
    method: "POST",
    json: { reason: reason ?? "Dibatalkan oleh pelapor" },
    timeoutMs: 60_000,
  });
}

export interface DeliverBody {
  emailBank?: string;
  scheduleFollowUp?: boolean;
  followUpAt?: string;
}

export function deliverIncident(id: string, body: DeliverBody = {}): Promise<unknown> {
  return apiRequest(`${base(id)}/deliver`, {
    method: "POST",
    json: body,
    timeoutMs: 120_000,
  });
}

export function getAudit(id: string): Promise<unknown> {
  return apiRequest(`${base(id)}/audit`, { method: "GET" });
}

export function getDocumentSummary(id: string, docId: string): Promise<unknown> {
  return apiRequest(`${base(id)}/documents/${enc(docId)}/summary`, { method: "GET" });
}

export function documentDownloadUrl(
  id: string,
  docId: string,
  variant?: "draft" | "final",
): string {
  const q = variant ? `?version=${variant}` : "";
  return `${base(id)}/documents/${enc(docId)}/download${q}`;
}

export function deleteEvidence(id: string, evidenceId: string): Promise<unknown> {
  return apiRequest(`${base(id)}/evidence/${enc(evidenceId)}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Unggah multipart dengan progres nyata (XHR)
// ---------------------------------------------------------------------------

export interface UploadOpts {
  kind?: string;
  onProgress?: (persen: number | null) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface UploadEvidenceResult {
  data: unknown;
  status: number;
}

export function uploadEvidence(
  id: string,
  file: File,
  opts: UploadOpts = {},
): Promise<UploadEvidenceResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file, file.name);
    if (opts.kind) form.append("kind", opts.kind);

    let timedOut = false;
    const timeoutMs = opts.timeoutMs ?? 120_000;
    xhr.open("POST", `${base(id)}/evidence`);
    xhr.withCredentials = false; // same-origin tetap mengirim cookie; jangan kirim ke origin lain
    xhr.timeout = timeoutMs;
    xhr.responseType = "text";

    const onAbort = () => xhr.abort();
    if (opts.signal) {
      if (opts.signal.aborted) {
        reject(new ApiError({ code: "ABORTED", message: "Unggahan dibatalkan." }));
        return;
      }
      opts.signal.addEventListener("abort", onAbort, { once: true });
    }
    const cleanup = () => {
      if (opts.signal) opts.signal.removeEventListener("abort", onAbort);
    };

    xhr.upload.onprogress = (ev) => {
      if (!opts.onProgress) return;
      if (ev.lengthComputable && ev.total > 0) {
        opts.onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      } else {
        opts.onProgress(null);
      }
    };
    xhr.onerror = () => {
      cleanup();
      reject(
        new ApiError({
          code: "NETWORK_ERROR",
          message: "Unggah terputus. Belum tersimpan di BELA.",
          isNetwork: true,
        }),
      );
    };
    xhr.ontimeout = () => {
      timedOut = true;
      cleanup();
      reject(new ApiError({ code: "TIMEOUT", message: "Unggahan terlalu lama.", isNetwork: true }));
    };
    xhr.onabort = () => {
      cleanup();
      reject(
        new ApiError({
          code: timedOut ? "TIMEOUT" : "ABORTED",
          message: "Unggahan dibatalkan.",
        }),
      );
    };
    xhr.onload = () => {
      cleanup();
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        opts.onProgress?.(100);
        resolve({ data, status: xhr.status });
        return;
      }
      const { code, message, details } = ekstrakErrorBody(data, xhr.status);
      reject(new ApiError({ status: xhr.status, code, message, details }));
    };
    xhr.send(form);
  });
}

// ---------------------------------------------------------------------------
// Validasi klien unggah
// ---------------------------------------------------------------------------

export const MAKS_UKURAN_BYTES = 10 * 1024 * 1024;
export const MAKS_BUKTI = 20;

const MIME_DIIZINKAN = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/uri-list",
]);

const EKSTENSI_DIIZINKAN = [".jpg", ".jpeg", ".png", ".webp", ".pdf", ".txt"];

export function validasiFileBukti(
  file: Pick<File, "name" | "type" | "size">,
): { ok: true } | { ok: false; alasan: string } {
  const name = file.name.toLowerCase();
  const extOk = EKSTENSI_DIIZINKAN.some((ext) => name.endsWith(ext));
  const mimeOk = file.type ? MIME_DIIZINKAN.has(file.type.toLowerCase()) : false;
  if (!extOk && !mimeOk) {
    return {
      ok: false,
      alasan: `File ${file.name} tidak bisa dibaca. Format yang didukung: JPG, PNG, PDF, TXT, maks. 10 MB.`,
    };
  }
  if (file.size > MAKS_UKURAN_BYTES) {
    return {
      ok: false,
      alasan: `File ${file.name} melebihi 10 MB. Pilih file yang lebih kecil.`,
    };
  }
  if (file.size === 0) {
    return { ok: false, alasan: `File ${file.name} kosong dan tidak bisa dibaca.` };
  }
  return { ok: true };
}

/** Tebak jenis bukti dari nama berkas (dapat diubah lewat pemilih jenis di UI). */
export function tebakJenisBukti(fileName: string): string | undefined {
  const n = fileName.toLowerCase();
  if (/\bktp\b|kartu-identitas|identitas/.test(n)) return "ktp";
  if (/tautan|link|url/.test(n)) return "tautan";
  if (/transfer|bukti-transfer|receipt/.test(n)) return "bukti_transfer";
  if (/mutasi|statement|rekening/.test(n)) return "mutasi";
  if (/chat|screenshot|percakapan/.test(n)) return "screenshot_chat";
  return undefined;
}
