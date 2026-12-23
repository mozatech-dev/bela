/**
 * BELA: operasi domain orkestrator Sprint 1: buat insiden, unggah bukti,
 * jalankan agen 6 langkah, ask-back, Gerbang 1/2, render dokumen, kirim.
 */

import { randomUUID } from "node:crypto";

import type { BelaConfig } from "../config";
import type { ExtractedField, ReportDraft } from "../contracts/report";
import { REQUIRED_FIELD_PATHS, validateReportDraft } from "../contracts/report";
import type {
  CalendarScheduleOutput,
  DocumentType,
  EvidenceKind,
  VisionExtractInput,
  VisionExtractOutput,
} from "../contracts/tools";
import type { BelaRepository } from "../db/repository";
import type {
  AgentRunRecord,
  AgentStepRecord,
  ApprovalRecord,
  DocumentRecord,
  EvidenceKindDomain,
  EvidenceRecord,
  FollowupRecord,
  IncidentRecord,
  QuestionRecord,
  RoutePlanItem,
  Temuan,
} from "../domain/types";
import { appendAudit, type AppendAuditInput } from "../domain/types";
import { buildReportDraft, formatReferenceDate, recomputeReportDraft } from "../extraction";
import { transition, type IncidentEvent } from "../incidents/status";
import type { ObjectStorage } from "../storage/storage";
import {
  buildDocumentSummary,
  executeTool,
  type ToolContext,
} from "../tools";
import { canonicalJson } from "../tools/canonical";
import { buildRoutePlan, buildPdfSnapshot, computeSnapshotHash, buildDefaultSubject, buildDefaultEmailBody, IASC_LINK, sha256Hex, shortIncidentId } from "./documents";
import {
  activeGate2Approval,
  buildGerbang1,
  buildInsidenEnvelope,
  computeSubStatus,
  openHighQuestionCount,
  type InsidenEnvelope,
} from "./envelope";
import { DomainError } from "./errors";
import {
  applyAnswerToField,
  applyUserValueDetailed,
  isRefusalAnswer,
  normalizeUserScalarValue,
  parseFieldPath,
  readFieldForPath,
  syncQuestions,
} from "./field-edit";
import { purgeExpiredRecords } from "./retention";
import { redactForAudit, safeFieldSummary } from "../security/redact";
import { assertUploadMimeMatches } from "../security/upload";

export interface ServiceDeps {
  repo: BelaRepository;
  storage: ObjectStorage;
  config: BelaConfig;
  now: () => Date;
}

export interface SessionRef {
  sessionRef?: string;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_NON_KTP_EVIDENCE = 20;
const MAX_TOTAL_EVIDENCE = 20;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/uri-list",
]);
const PLACEHOLDER_DOMAIN = "contoh-lawan-transaksi.invalid";
const STEP_NAMES: Record<number, string> = {
  1: "Kumpulkan bukti",
  2: "Susun kronologi",
  3: "Periksa lawan transaksi",
  4: "Pilih jalur laporan",
  5: "Rakit dokumen",
  6: "Berhenti untuk manusia",
};
const PRESERVED_SCALAR_FIELDS: Array<{
  section: "victim" | "incident" | "counterparty";
  key: string;
}> = [
  { section: "victim", key: "name" },
  { section: "victim", key: "phone" },
  { section: "victim", key: "email" },
  { section: "counterparty", key: "sellerName" },
  { section: "counterparty", key: "platform" },
  { section: "incident", key: "occurredAt" },
  { section: "incident", key: "channel" },
  { section: "incident", key: "modus" },
  { section: "incident", key: "lossAmount" },
  { section: "incident", key: "paymentMethod" },
  { section: "incident", key: "referenceNumber" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function metaNumber(record: IncidentRecord, key: string, fallback: number): number {
  const v = record.meta[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

const REFERENCE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tanggal acuan untuk tanggal relatif (mis. "kemarin").
 *
 * Env `BELA_REFERENCE_DATE` (YYYY-MM-DD valid) meng-override tanggal sistem
 * agar demo/fixture deterministik dan konsisten di semua pemanggilan
 * orkestrator (create, run, reset). Nilai env tidak valid diabaikan dan
 * fallback ke tanggal `now` pada timezone Asia/Jakarta (bukan timezone host;
 * dapat di-override lewat `BELA_REFERENCE_TIMEZONE`).
 */
export function resolveReferenceDate(
  now: Date,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const raw = env.BELA_REFERENCE_DATE?.trim();
  if (raw && REFERENCE_DATE_RE.test(raw)) {
    const [y, m, d] = raw.split("-").map((part) => Number.parseInt(part, 10));
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (
      probe.getUTCFullYear() === y &&
      probe.getUTCMonth() === m - 1 &&
      probe.getUTCDate() === d
    ) {
      return raw;
    }
  }
  return formatReferenceDate(now, env.BELA_REFERENCE_TIMEZONE);
}

function entryToolCtx(
  deps: ServiceDeps,
  record: IncidentRecord,
  extra: Partial<ToolContext> = {},
): ToolContext {
  return {
    repo: deps.repo,
    storage: deps.storage,
    config: deps.config,
    now: deps.now,
    incident: record,
    ...extra,
  };
}

function audit(
  record: IncidentRecord,
  partial: AppendAuditInput,
  deps: ServiceDeps,
): void {
  appendAudit(record, partial, deps.now);
}

function applyStatus(
  record: IncidentRecord,
  to: IncidentRecord["status"],
  event: IncidentEvent | null | undefined,
  deps: ServiceDeps,
): void {
  const res = transition(record.status, to, event);
  if (!res.ok) {
    throw new DomainError("ILLEGAL_TRANSITION", res.message, {
      details: { from: res.from, to: res.to, code: res.code },
    });
  }
  record.status = to;
  record.reportDraft = { ...record.reportDraft, incidentStatus: to };
  void deps;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function sanitizeString(value: unknown, max = 200): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, max);
  return cleaned.length > 0 ? cleaned : null;
}

function sanitizeFileName(value: string): string {
  const base = value.replace(/\\/g, "/").split("/").pop() ?? "bukti";
  const clean = base.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200);
  return clean.length > 0 ? clean : "bukti";
}

function auditValueSummary(path: string, value: unknown): string {
  return safeFieldSummary(path, value);
}

function buildVisionInput(ev: EvidenceRecord, now: Date): VisionExtractInput {
  return {
    evidenceId: ev.id,
    kind: ev.kind as EvidenceKind,
    storageKey: ev.storageKey,
    mimeType: ev.mimeType,
    sha256: ev.sha256,
    fileName: ev.fileName,
    referenceDate: resolveReferenceDate(now),
  };
}

function latestDraftForItem(
  record: IncidentRecord,
  item: RoutePlanItem,
): DocumentRecord | null {
  const drafts = record.documents
    .filter(
      (d) =>
        d.watermark === "DRAFT" &&
        d.docType === item.docType &&
        d.judul === item.judul,
    )
    .sort(
      (a, b) =>
        b.version - a.version || b.renderedAt.localeCompare(a.renderedAt),
    );
  return drafts[0] ?? null;
}

function docsCoverRoutePlan(record: IncidentRecord): boolean {
  if (record.routePlan.length === 0) return false;
  const selected = record.routePlan.filter((i) => i.selected !== false);
  if (selected.length === 0) return false;
  return selected.every((item) => latestDraftForItem(record, item) !== null);
}

function routeItemKey(
  item: Pick<RoutePlanItem, "docType" | "judul" | "rekeningTujuan">,
): string {
  return [item.docType, item.judul, item.rekeningTujuan ?? ""].join("|");
}

function routePlanMatchesReport(record: IncidentRecord): boolean {
  const expected = buildRoutePlan(record.reportDraft);
  const actual = record.routePlan.filter((i) => i.selected !== false);
  if (actual.length !== expected.length) return false;
  const actualKeys = actual.map(routeItemKey).sort();
  const expectedKeys = expected.map(routeItemKey).sort();
  if (actualKeys.some((k, i) => k !== expectedKeys[i])) return false;
  return new Set(actualKeys).size === actualKeys.length;
}

/**
 * Bangun ulang routePlan dari reportDraft saat ini dan tandai DRAFT yang tidak
 * lagi cocok dengan rencana aktif sebagai `usang` (L02-02).
 */
function syncRoutePlanForDraft(record: IncidentRecord): RoutePlanItem[] {
  const previous = record.routePlan ?? [];
  const prevSelected = new Map(
    previous.map((i) => [routeItemKey(i), i.selected]),
  );
  const plan = buildRoutePlan(record.reportDraft).map((item) => {
    const sel = prevSelected.get(routeItemKey(item));
    return sel === false ? { ...item, selected: false } : item;
  });
  record.routePlan = plan;
  const activeKeys = new Set(
    plan.filter((i) => i.selected !== false).map(routeItemKey),
  );
  for (const d of record.documents) {
    if (d.watermark !== "DRAFT" || d.status === "usang") continue;
    const key = routeItemKey({
      docType: d.docType,
      judul: d.judul,
      rekeningTujuan: d.rekeningTujuan,
    });
    if (!activeKeys.has(key)) d.status = "usang";
  }
  return plan;
}

function deepCloneRecord<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function replaceRecordInPlace(
  target: IncidentRecord,
  source: IncidentRecord,
): void {
  const copy = deepCloneRecord(source);
  for (const key of Object.keys(target)) {
    delete (target as unknown as Record<string, unknown>)[key];
  }
  Object.assign(target, copy);
}

/**
 * Serialisasi mutasi per insiden (L02-01): ambil lock, muat ulang record
 * terbaru dari repository, jalankan mutasi, lalu sinkronkan objek record
 * pemanggil agar referensi lama tetap mutakhir.
 */
async function withIncidentMutation<T>(
  deps: ServiceDeps,
  record: IncidentRecord,
  action: string,
  actorRef: string | null,
  fn: (fresh: IncidentRecord) => Promise<T>,
): Promise<T> {
  return deps.repo.withIncidentLock(record.id, async () => {
    const fresh = await deps.repo.getIncident(record.id);
    if (!fresh) {
      throw new DomainError("NOT_FOUND", "Insiden tidak ditemukan.");
    }
    const expires = Date.parse(fresh.expiresAt);
    if (!Number.isNaN(expires) && expires < deps.now().getTime()) {
      await deps.storage.deletePrefix(`incidents/${fresh.id}/`);
      await deps.repo.deleteIncident(fresh.id);
      throw new DomainError(
        "INCIDENT_EXPIRED",
        "Insiden telah kedaluwarsa (retensi 24 jam) dan telah dihapus.",
      );
    }
    try {
      return await fn(fresh);
    } catch (err) {
      // L04-05: transisi/aksi yang ditolak dicatat di audit (tanpa PII)
      // sebelum error diteruskan ke pemanggil.
      if (err instanceof DomainError && err.code !== "SMTP_FAILED") {
        try {
          audit(
            fresh,
            {
              actorType: actorRef ? "human" : "system",
              actorRef: actorRef ?? null,
              eventType: `${action}.denied`,
              payload: {
                action,
                errorCode: err.code,
                httpStatus: err.httpStatus,
                ...(err.details
                  ? { details: redactForAudit(err.details) }
                  : {}),
              },
            },
            deps,
          );
          await deps.repo.saveIncident(fresh);
        } catch {
          // Kegagalan mencatat penolakan tidak boleh menutupi error asli.
        }
      }
      throw err;
    } finally {
      replaceRecordInPlace(record, fresh);
    }
  });
}

async function deleteIncidentData(
  deps: ServiceDeps,
  incidentId: string,
): Promise<void> {
  await deps.storage.deletePrefix(`incidents/${incidentId}/`);
  await deps.repo.deleteIncident(incidentId);
}

function preserveUserFields(
  previous: ReportDraft,
  built: ReportDraft,
): ReportDraft {
  const next = clone(built);
  for (const { section, key } of PRESERVED_SCALAR_FIELDS) {
    const prevBag = previous[section] as unknown as Record<
      string,
      ExtractedField<unknown>
    >;
    const nextBag = next[section] as unknown as Record<
      string,
      ExtractedField<unknown>
    >;
    const prevField = prevBag[key];
    if (
      prevField &&
      (prevField.verification === "terkonfirmasi" ||
        prevField.verification === "dikoreksi") &&
      prevField.value !== null
    ) {
      nextBag[key] = clone(prevField);
    }
  }
  const prevBt = previous.incident.bankTargets;
  if (
    (prevBt.verification === "terkonfirmasi" ||
      prevBt.verification === "dikoreksi") &&
    prevBt.value !== null
  ) {
    next.incident.bankTargets = clone(prevBt);
  }
  return next;
}

// ---------------------------------------------------------------------------
// createIncident
// ---------------------------------------------------------------------------

export interface CreateIncidentInput extends SessionRef {
  consent: boolean;
  sessionHash: string;
  victim?: { name?: string | null; phone?: string | null; email?: string | null };
  modus?: string | null;
}

export async function createIncident(
  deps: ServiceDeps,
  input: CreateIncidentInput,
): Promise<IncidentRecord> {
  if (input.consent !== true) {
    throw new DomainError(
      "CONSENT_REQUIRED",
      "Persetujuan (consent) wajib diberikan sebelum membuat insiden.",
    );
  }
  const sessionHash = sanitizeString(input.sessionHash, 200);
  if (!sessionHash) {
    throw new DomainError("SESSION_INVALID", "Sesi tidak valid.");
  }
  const id = randomUUID();
  const now = deps.now();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const rawVictimName = sanitizeString(input.victim?.name);
  const rawVictimPhone = sanitizeString(input.victim?.phone);
  const rawVictimEmail = sanitizeString(input.victim?.email);
  const victim = {
    name: rawVictimName
      ? (normalizeUserScalarValue("victim.name", rawVictimName) as string)
      : null,
    phone: rawVictimPhone
      ? (normalizeUserScalarValue("victim.phone", rawVictimPhone) as string)
      : null,
    email: rawVictimEmail
      ? (normalizeUserScalarValue("victim.email", rawVictimEmail) as string)
      : null,
  };
  const victimInput = {
    ...(victim.name ? { name: victim.name } : {}),
    ...(victim.phone ? { phone: victim.phone } : {}),
    ...(victim.email ? { email: victim.email } : {}),
  };
  const rawModus = sanitizeString(input.modus, 300);
  const modus = rawModus
    ? (normalizeUserScalarValue("incident.modus", rawModus) as string)
    : null;

  const built = await buildReportDraft({
    caseId: id,
    createdAt,
    incidentStatus: "menunggu",
    referenceDate: resolveReferenceDate(now),
    victim: Object.keys(victimInput).length > 0 ? victimInput : undefined,
    modus,
    evidence: [],
  });
  const draft: ReportDraft = {
    ...built,
    openQuestions: [],
    incidentStatus: "menunggu",
  };
  const validation = validateReportDraft(draft);
  if (!validation.ok) {
    throw new DomainError(
      "INTERNAL_ERROR",
      `Draft awal tidak valid: ${validation.errors.join(" ")}`,
    );
  }

  const sessionRef = `sesi-${sessionHash.slice(0, 8)}`;
  const record: IncidentRecord = {
    id,
    caseId: id,
    status: "menunggu",
    subStatus: "menunggu_bukti",
    sessionHash,
    consentAt: createdAt,
    createdAt,
    updatedAt: createdAt,
    expiresAt,
    reportDraft: draft,
    evidences: [],
    questions: [],
    routePlan: [],
    documents: [],
    approvals: [],
    deliveries: [],
    followups: [],
    temuan: { statusRingkas: "sebagian" },
    timer: { startedAt: null, stoppedAt: null },
    auditEvents: [],
    toolCalls: [],
    runs: [],
    steps: [],
    lastError: null,
    modeDemoSintetis: true,
    meta: {
      intake: victimInput,
      modus: modus ?? null,
      runRevision: 0,
      lastCompletedRevision: -1,
    },
  };
  audit(
    record,
    {
      actorType: "human",
      actorRef: sessionRef,
      eventType: "incident.created",
      payload: { consent: true, modeDemoSintetis: true },
    },
    deps,
  );
  await deps.repo.createIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// addEvidence
// ---------------------------------------------------------------------------

export interface AddEvidenceInput {
  fileName: string;
  mimeType: string;
  buffer: Buffer | Uint8Array;
  kind?: string | null;
}

async function addEvidenceLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: AddEvidenceInput,
): Promise<IncidentRecord> {
  if (record.status === "terkirim") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      "Insiden sudah terkirim; bukti tidak dapat ditambah. Buat insiden baru untuk laporan lain.",
    );
  }
  if (record.status === "disetujui") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      "Batalkan persetujuan dulu sebelum menambah bukti (status: disetujui).",
    );
  }
  if (record.status !== "menunggu" && record.status !== "memeriksa") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Bukti tidak dapat ditambah pada status "${record.status}".`,
    );
  }
  const buf = Buffer.isBuffer(input.buffer)
    ? input.buffer
    : Buffer.from(input.buffer);
  if (buf.byteLength > MAX_UPLOAD_BYTES) {
    throw new DomainError(
      "UPLOAD_TOO_LARGE",
      "Ukuran berkas melebihi batas 10 MB.",
    );
  }
  if (buf.byteLength === 0) {
    throw new DomainError("VALIDATION_ERROR", "Berkas bukti kosong.");
  }
  const mime = (input.mimeType || "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new DomainError(
      "UNSUPPORTED_FILE_TYPE",
      `Tipe berkas tidak didukung: "${input.mimeType || "-"}".`,
    );
  }
  // L04-07: jangan percaya MIME klien; cocokkan magic bytes/isi berkas.
  assertUploadMimeMatches(mime, buf);
  const ALLOWED_KINDS: EvidenceKindDomain[] = [
    "screenshot_chat",
    "bukti_transfer",
    "mutasi",
    "tautan",
    "ktp",
  ];
  let kind: EvidenceKindDomain;
  const requestedKind = input.kind?.trim();
  if (requestedKind) {
    if (!(ALLOWED_KINDS as string[]).includes(requestedKind)) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Jenis bukti tidak dikenal: "${requestedKind}".`,
      );
    }
    kind = requestedKind as EvidenceKindDomain;
  } else if (mime.startsWith("image/")) {
    kind = "screenshot_chat";
  } else if (mime === "application/pdf") {
    kind = "mutasi";
  } else {
    kind = "tautan";
  }
  const sha256 = sha256Hex(buf);
  const duplicate = record.evidences.find((e) => e.sha256 === sha256);
  if (duplicate) {
    // L16-05: duplikat tidak memakan kuota, dicatat eksplisit + audit.
    record.meta.lastUploadDuplicate = duplicate.id;
    audit(
      record,
      {
        actorType: "human",
        actorRef: null,
        eventType: "evidence.duplicate",
        payload: {
          existingEvidenceId: duplicate.id,
          kind,
          sizeBytes: buf.byteLength,
          sha256,
        },
      },
      deps,
    );
    await deps.repo.saveIncident(record);
    return record;
  }
  delete record.meta.lastUploadDuplicate;

  // Batas total mencakup KTP juga (mencegah bypass disk/memori lewat kind=ktp).
  if (record.evidences.length >= MAX_TOTAL_EVIDENCE) {
    throw new DomainError(
      "UPLOAD_LIMIT_REACHED",
      `Batas maksimal ${MAX_TOTAL_EVIDENCE} bukti per insiden tercapai.`,
    );
  }
  const nonKtpCount = record.evidences.filter((e) => e.kind !== "ktp").length;
  if (kind !== "ktp" && nonKtpCount >= MAX_NON_KTP_EVIDENCE) {
    throw new DomainError(
      "UPLOAD_LIMIT_REACHED",
      `Batas maksimal ${MAX_NON_KTP_EVIDENCE} bukti (non-KTP) tercapai.`,
    );
  }

  let nextNum = 1;
  for (const ev of record.evidences) {
    const m = /^ev_(\d+)$/.exec(ev.id);
    if (m) nextNum = Math.max(nextNum, Number.parseInt(m[1], 10) + 1);
  }
  let evidenceId = `ev_${String(nextNum).padStart(2, "0")}`;
  while (record.evidences.some((e) => e.id === evidenceId)) {
    nextNum += 1;
    evidenceId = `ev_${String(nextNum).padStart(2, "0")}`;
  }
  const fileName = sanitizeFileName(input.fileName || "bukti");
  const storageKey = `incidents/${record.id}/evidence/${evidenceId}`;
  // SEC-06: byte mentah KTP tidak disimpan; hanya metadata/hash + preview blur.
  if (kind !== "ktp") {
    await deps.storage.put(storageKey, buf, mime);
  }
  const nowIso = deps.now().toISOString();
  const ev: EvidenceRecord = {
    id: evidenceId,
    kind,
    fileName,
    mimeType: mime,
    sizeBytes: buf.byteLength,
    sha256,
    storageKey,
    uploadedAt: nowIso,
    diblur: kind === "ktp",
    statusUnggah: "selesai",
  };
  record.evidences.push(ev);
  if (!record.timer.startedAt) record.timer.startedAt = nowIso;
  record.meta.runRevision = metaNumber(record, "runRevision", 0) + 1;
  if (record.status === "menunggu") {
    applyStatus(
      record,
      "memeriksa",
      { type: "run.started", reason: "evidence.uploaded" },
      deps,
    );
    record.subStatus = null;
  }
  record.updatedAt = nowIso;
  audit(
    record,
    {
      actorType: "human",
      actorRef: null,
      eventType: "evidence.uploaded",
      payload: {
        evidenceId,
        kind,
        fileName,
        sizeBytes: buf.byteLength,
        sha256,
        diblur: kind === "ktp",
      },
    },
    deps,
  );
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// runAgent
// ---------------------------------------------------------------------------

function toolModeMeta(
  res: { modeUsed?: string; warning?: string },
): { modeUsed?: string; fallback?: boolean; warning?: string } {
  const modeUsed = res.modeUsed;
  const fallback = modeUsed ? modeUsed !== "live" : undefined;
  const warnings: string[] = [];
  if (res.warning) warnings.push(res.warning);
  if (modeUsed === "fixture") {
    warnings.push(
      "Mode fixture: hasil sintetis/demo, bukan panggilan layanan eksternal live.",
    );
  } else if (modeUsed === "fixture_fallback" && !res.warning) {
    warnings.push(
      "Mode live gagal; memakai hasil fixture/fallback (bukan data live).",
    );
  }
  return {
    ...(modeUsed ? { modeUsed } : {}),
    ...(fallback !== undefined ? { fallback } : {}),
    ...(warnings.length > 0 ? { warning: warnings.join(" ") } : {}),
  };
}

async function gatherTemuan(
  deps: ServiceDeps,
  record: IncidentRecord,
  runId: string,
): Promise<Temuan> {
  const report = record.reportDraft;
  const domains = (report.counterparty.domains ?? []).filter(
    (d) => typeof d === "string" && d.trim().length > 0,
  );
  const urls = (report.counterparty.urls ?? []).filter(
    (u) => typeof u === "string" && u.trim().length > 0,
  );
  const targets = Array.isArray(report.incident.bankTargets.value)
    ? report.incident.bankTargets.value
    : [];
  const accounts = targets
    .map((t) => ({
      bank: t.bank ?? undefined,
      accountNumber: t.accountNumber ?? "",
    }))
    .filter((a) => a.accountNumber.trim().length > 0);
  const phones = (report.counterparty.phones ?? []).filter(Boolean);
  const toolCtx = entryToolCtx(deps, record, { runId, stepNo: 3 });

  const nonKtp = record.evidences.filter((e) => e.kind !== "ktp");
  const allUnreadable =
    nonKtp.length > 0 && nonKtp.every((e) => e.ok === false);

  // --- RDAP ---
  let temuanDomain: NonNullable<Temuan["domain"]>;
  if (domains.length === 0 && allUnreadable) {
    temuanDomain = {
      nilai: "",
      umurHari: null,
      status: "tidak_tersedia",
      sumber: "rdap.lookup",
      catatan:
        "Tidak ada domain lawan transaksi karena bukti belum terbaca; pemeriksaan RDAP dilewati.",
    };
    audit(
      record,
      {
        actorType: "agent",
        actorRef: runId,
        eventType: "tool.skipped",
        payload: {
          runId,
          stepNo: 3,
          tool: "rdap.lookup",
          reason: "no_domain_in_evidence",
        },
      },
      deps,
    );
  } else {
    const placeholderDomain = domains.length === 0;
    const domainInput = placeholderDomain ? PLACEHOLDER_DOMAIN : domains[0];
    const rdapRes = await executeTool("rdap.lookup", { domain: domainInput }, toolCtx);
    if (placeholderDomain) {
      temuanDomain = {
        nilai: PLACEHOLDER_DOMAIN,
        umurHari: null,
        status: "tidak_tersedia",
        sumber: "rdap.lookup",
        catatan:
          "Domain lawan transaksi tidak ditemukan di bukti; pemeriksaan RDAP dijalankan pada domain placeholder sintetis.",
        ...toolModeMeta(rdapRes),
      };
    } else if (rdapRes.ok) {
      const out = rdapRes.output;
      if (out.error === "not_found") {
        temuanDomain = {
          nilai: domainInput,
          umurHari: null,
          status: "tidak_tersedia",
          sumber: "rdap.lookup",
          catatan: "Domain tidak terdaftar (not_found).",
          ...toolModeMeta(rdapRes),
        };
      } else if (out.error) {
        temuanDomain = {
          nilai: domainInput,
          umurHari: null,
          status: "tidak_tersedia",
          sumber: "rdap.lookup",
          catatan: `RDAP ${out.error}.`,
          ...toolModeMeta(rdapRes),
        };
      } else {
        temuanDomain = {
          nilai: domainInput,
          umurHari: out.ageDays,
          status: "ok",
          sumber: "rdap.lookup",
          ...(out.registrar ? { catatan: `Registrar: ${out.registrar}` } : {}),
          ...toolModeMeta(rdapRes),
        };
      }
    } else {
      temuanDomain = {
        nilai: domainInput,
        umurHari: null,
        status: "tidak_tersedia",
        sumber: "rdap.lookup",
        catatan: rdapRes.error.message,
        ...toolModeMeta(rdapRes),
      };
    }
  }

  // --- Web Risk ---
  let webRisk: NonNullable<Temuan["webRisk"]>;
  if (urls.length === 0 && allUnreadable) {
    webRisk = {
      tingkat: "tidak_tersedia",
      detail:
        "Tidak ada URL lawan transaksi karena bukti belum terbaca; pemeriksaan Web Risk dilewati.",
      sumber: "webrisk.lookup",
    };
    audit(
      record,
      {
        actorType: "agent",
        actorRef: runId,
        eventType: "tool.skipped",
        payload: {
          runId,
          stepNo: 3,
          tool: "webrisk.lookup",
          reason: "no_url_in_evidence",
        },
      },
      deps,
    );
  } else {
    const placeholderUrl = urls.length === 0;
    const urlInput = placeholderUrl ? `https://${PLACEHOLDER_DOMAIN}/` : urls[0];
    const webRes = await executeTool("webrisk.lookup", { url: urlInput }, toolCtx);
    if (placeholderUrl) {
      webRisk = {
        tingkat: "tidak_tersedia",
        detail:
          "URL lawan transaksi tidak ditemukan di bukti; pemeriksaan Web Risk dijalankan pada URL placeholder sintetis.",
        sumber: "webrisk.lookup",
        ...toolModeMeta(webRes),
      };
    } else if (webRes.ok) {
      const out = webRes.output;
      if (out.verdict === "safe") {
        webRisk = {
          tingkat: "tidak_ada_temuan",
          detail: `Tidak ada temuan Web Risk untuk ${urlInput}.`,
          sumber: "webrisk.lookup",
          ...toolModeMeta(webRes),
        };
      } else if (out.verdict === "suspicious" || out.verdict === "malicious") {
        webRisk = {
          tingkat: "ada_temuan",
          detail: `${out.verdict}: ${out.threatTypes.join(", ") || "-"}`,
          sumber: "webrisk.lookup",
          ...toolModeMeta(webRes),
        };
      } else {
        webRisk = {
          tingkat: "tidak_tersedia",
          detail: out.error ?? "Web Risk tidak dapat menentukan reputasi URL.",
          sumber: "webrisk.lookup",
          ...toolModeMeta(webRes),
        };
      }
    } else {
      webRisk = {
        tingkat: "tidak_tersedia",
        detail: webRes.error.message,
        sumber: "webrisk.lookup",
        ...toolModeMeta(webRes),
      };
    }
  }

  // --- Laporan search ---
  const lapRes = await executeTool(
    "laporan.search",
    { accounts, phones },
    toolCtx,
  );
  let laporanRekening: NonNullable<Temuan["laporanRekening"]>;
  if (lapRes.ok) {
    const count = lapRes.output.matches.length;
    laporanRekening = {
      jumlahCocok: count,
      sumber: "laporan.search",
      catatan:
        count > 0
          ? `Basis data demo sintetis berlabel; ${count} laporan cocok (indikasi, bukan putusan hukum).`
          : "Tidak ada laporan cocok di basis data demo sintetis.",
      ...toolModeMeta(lapRes),
    };
  } else {
    laporanRekening = {
      jumlahCocok: null,
      sumber: "laporan.search",
      catatan: `laporan.search tidak tersedia: ${lapRes.error.message}`,
      ...toolModeMeta(lapRes),
    };
  }

  let available = 0;
  if (temuanDomain.status === "ok") available += 1;
  if (webRisk.tingkat !== "tidak_tersedia") available += 1;
  if (laporanRekening.jumlahCocok !== null) available += 1;
  const statusRingkas: Temuan["statusRingkas"] =
    available === 3 ? "lengkap" : available === 0 ? "gagal" : "sebagian";
  return {
    domain: temuanDomain,
    webRisk,
    laporanRekening,
    statusRingkas,
  };
}

function temuanSummary(temuan: Temuan): string {
  return `RDAP ${temuan.domain?.status ?? "tidak_tersedia"}; Web Risk ${
    temuan.webRisk?.tingkat ?? "tidak_tersedia"
  }; laporan ${temuan.laporanRekening?.jumlahCocok ?? "?"} cocok`;
}

async function renderDraftDocuments(
  deps: ServiceDeps,
  record: IncidentRecord,
  items: RoutePlanItem[],
  opts: { runId?: string; stepNo?: number } = {},
): Promise<DocumentRecord[]> {
  const nowIso = deps.now().toISOString();
  const oldDocIds = new Set(record.documents.map((d) => d.id));
  const rendered: DocumentRecord[] = [];
  for (const item of items) {
    if (item.selected === false) continue;
    const snapshotHash = computeSnapshotHash(record, item);
    const latest = latestDraftForItem(record, item);
    if (
      latest &&
      latest.snapshotHash === snapshotHash &&
      latest.status === "siap"
    ) {
      continue;
    }
    let maxVersion = 0;
    for (const d of record.documents) {
      if (d.docType === item.docType && d.version > maxVersion) {
        maxVersion = d.version;
      }
    }
    const version = maxVersion + 1;
    const snapshot = buildPdfSnapshot(record, item, { renderedAt: nowIso });
    const res = await executeTool(
      "pdf.render",
      {
        incidentId: record.id,
        docType: item.docType,
        templateVersion: "v1",
        dataSnapshot: snapshot,
        watermark: "DRAFT",
      },
      entryToolCtx(deps, record, {
        runId: opts.runId,
        stepNo: opts.stepNo,
        version,
        documentId: `doc_${randomUUID()}`,
      }),
    );
    if (!res.ok) {
      throw new Error(
        `pdf.render ${item.docType} gagal: ${res.error.message}`,
      );
    }
    const out = res.output;
    const summary = buildDocumentSummary(item.docType, snapshot);
    const effectiveJudul = summary.judul || item.judul;
    for (const d of record.documents) {
      if (
        oldDocIds.has(d.id) &&
        d.watermark === "DRAFT" &&
        d.docType === item.docType &&
        d.judul === effectiveJudul &&
        d.status !== "usang"
      ) {
        d.status = "usang";
      }
    }
    const doc: DocumentRecord = {
      id: out.documentId,
      docType: item.docType,
      judul: effectiveJudul,
      ...(item.rekeningTujuan ? { rekeningTujuan: item.rekeningTujuan } : {}),
      version: out.version,
      watermark: "DRAFT",
      sha256: out.sha256,
      storageKey: out.storageKey,
      pageCount: out.pageCount,
      renderedAt: out.renderedAt,
      status: "siap",
      snapshotHash,
      ringkasanTigaPoin: summary.ringkasanTigaPoin,
      teksWhatsapp: summary.teksWhatsapp,
      ...(item.docType === "form_iasc"
        ? {
            deepLinkIasc:
              item.deepLinkIasc ?? summary.deepLinkIasc ?? IASC_LINK,
          }
        : {}),
      templateVersion: "v1",
    };
    record.documents.push(doc);
    rendered.push(doc);
  }
  if (rendered.length > 0) {
    audit(
      record,
      {
        actorType: "agent",
        actorRef: opts.runId ?? null,
        eventType: "documents.rendered",
        payload: {
          documents: rendered.map((d) => ({
            id: d.id,
            docType: d.docType,
            version: d.version,
            sha256: d.sha256,
            watermark: "DRAFT",
          })),
        },
      },
      deps,
    );
  }
  return rendered;
}

function updateTimerStoppedIfReady(
  record: IncidentRecord,
  deps: ServiceDeps,
): void {
  if (record.timer.stoppedAt) return;
  const laporan = { ...record.reportDraft, incidentStatus: record.status };
  if (laporan.kelengkapan.siapGerbang1 !== true) return;
  if (openHighQuestionCount(record, laporan) > 0) return;
  const selected = record.routePlan.filter((i) => i.selected !== false);
  if (selected.length === 0) return;
  for (const item of selected) {
    const latest = latestDraftForItem(record, item);
    const hash = computeSnapshotHash(record, item);
    if (!latest || latest.snapshotHash !== hash || latest.status === "usang") {
      return;
    }
  }
  record.timer.stoppedAt = deps.now().toISOString();
}

export interface AgentProgressEvent {
  type: "step";
  runId: string;
  stepNo: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  status: "running" | "completed" | "failed";
  summary: string | null;
  ts: string;
}

export interface RunAgentOptions {
  onProgress?: (event: AgentProgressEvent) => void;
}

async function runAgentLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  opts: RunAgentOptions = {},
): Promise<IncidentRecord> {
  if (record.status === "disetujui" || record.status === "terkirim") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Agen tidak dapat dijalankan saat insiden berstatus "${record.status}".`,
    );
  }
  if (record.status !== "menunggu" && record.status !== "memeriksa") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Status insiden tidak mendukung run agen: "${record.status}".`,
    );
  }
  const runRevision = metaNumber(record, "runRevision", 0);
  const lastCompleted = metaNumber(record, "lastCompletedRevision", -1);
  if (record.status === "menunggu") {
    if (lastCompleted === runRevision && docsCoverRoutePlan(record)) {
      return record;
    }
    const nonKtp = record.evidences.filter((e) => e.kind !== "ktp");
    if (nonKtp.length === 0) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Unggah bukti terlebih dahulu sebelum menjalankan agen.",
      );
    }
    applyStatus(
      record,
      "memeriksa",
      { type: "run.started", reason: "run.requested" },
      deps,
    );
    record.subStatus = null;
    record.updatedAt = deps.now().toISOString();
    audit(
      record,
      {
        actorType: "system",
        actorRef: null,
        eventType: "run.started",
        payload: { reason: "run.requested", revision: runRevision },
      },
      deps,
    );
  }

  const nowStart = deps.now().toISOString();
  const run: AgentRunRecord = {
    id: `run_${randomUUID()}`,
    incidentId: record.id,
    status: "running",
    currentStep: 1,
    startedAt: nowStart,
    finishedAt: null,
    error: null,
    createdAt: nowStart,
  };
  record.runs.push(run);
  const steps: AgentStepRecord[] = [1, 2, 3, 4, 5, 6].map((n) => ({
    id: `step_${run.id}_${n}`,
    incidentId: record.id,
    runId: run.id,
    stepNo: n as 1 | 2 | 3 | 4 | 5 | 6,
    name: STEP_NAMES[n],
    status: "pending",
    summary: null,
    startedAt: null,
    finishedAt: null,
  }));
  record.steps.push(...steps);
  await deps.repo.saveIncident(record);

  const getStep = (n: number): AgentStepRecord => {
    const s = steps.find((x) => x.stepNo === n);
    if (!s) throw new Error(`Step ${n} tidak ditemukan`);
    return s;
  };
  let currentStep = 1;
  const emitProgress = (
    stepNo: 1 | 2 | 3 | 4 | 5 | 6,
    name: string,
    status: "running" | "completed" | "failed",
    summary: string | null,
    ts: string,
  ): void => {
    try {
      opts.onProgress?.({
        type: "step",
        runId: run.id,
        stepNo,
        name,
        status,
        summary,
        ts,
      });
    } catch {
      // callback progress tidak boleh menggagalkan orkestrator
    }
  };
  const startStep = (n: number): void => {
    currentStep = n;
    const s = getStep(n);
    s.status = "running";
    s.startedAt = deps.now().toISOString();
    run.currentStep = n;
    record.updatedAt = s.startedAt;
    emitProgress(s.stepNo, s.name, "running", null, s.startedAt);
  };
  const finishStep = (
    n: number,
    status: AgentStepRecord["status"],
    summary: string,
    output?: unknown,
  ): void => {
    const s = getStep(n);
    s.status = status;
    s.finishedAt = deps.now().toISOString();
    s.summary = summary;
    if (output !== undefined) s.output = output;
    emitProgress(
      s.stepNo,
      s.name,
      status === "failed" ? "failed" : "completed",
      summary,
      s.finishedAt,
    );
    audit(
      record,
      {
        actorType: "agent",
        actorRef: run.id,
        eventType: "agent.step",
        payload: {
          runId: run.id,
          stepNo: n,
          name: s.name,
          status,
          summary,
        },
      },
      deps,
    );
  };

  try {
    // --- Langkah 1: Kumpulkan bukti --------------------------------
    startStep(1);
    const nonKtp = record.evidences.filter((e) => e.kind !== "ktp");
    const visionOutputs = new Map<string, VisionExtractOutput>();
    let unreadableCount = 0;
    let toolErrorCount = 0;
    for (const ev of nonKtp) {
      const res = await executeTool(
        "vision.extract",
        buildVisionInput(ev, deps.now()),
        entryToolCtx(deps, record, { runId: run.id, stepNo: 1 }),
      );
      if (res.ok) {
        const out = res.output;
        visionOutputs.set(ev.id, out);
        ev.extractionMode = out.extraction.mode;
        ev.ok = !out.unreadable;
        ev.lineCount = out.rawText
          ? out.rawText.split(/\r?\n/).filter((l) => l.trim().length > 0).length
          : 0;
        if (out.unreadable) {
          unreadableCount += 1;
          ev.error =
            out.extraction.errors.join("; ") ||
            "Bukti tidak terbaca oleh ekstraksi.";
        } else {
          delete ev.error;
        }
      } else {
        toolErrorCount += 1;
        ev.extractionMode = "gagal";
        ev.ok = false;
        ev.error = res.error.message;
      }
    }
    const evidenceInputs: Array<{
      input: VisionExtractInput;
      fileName: string;
      uploadedAt: string;
      output?: VisionExtractOutput;
    }> = nonKtp.map((ev) => ({
      input: buildVisionInput(ev, deps.now()),
      fileName: ev.fileName,
      uploadedAt: ev.uploadedAt,
      ...(visionOutputs.has(ev.id)
        ? { output: visionOutputs.get(ev.id) }
        : {}),
    }));
    finishStep(
      1,
      "completed",
      `${nonKtp.length} bukti diproses (${unreadableCount} tidak terbaca${
        toolErrorCount > 0 ? `, ${toolErrorCount} gagal tool` : ""
      })`,
      {
        evidenceCount: nonKtp.length,
        unreadable: unreadableCount,
        toolErrors: toolErrorCount,
      },
    );

    // --- Langkah 2: Susun kronologi ---------------------------------
    startStep(2);
    const intakeRaw = isRecord(record.meta.intake) ? record.meta.intake : {};
    const victim = {
      ...(typeof intakeRaw.name === "string" ? { name: intakeRaw.name } : {}),
      ...(typeof intakeRaw.phone === "string" ? { phone: intakeRaw.phone } : {}),
      ...(typeof intakeRaw.email === "string" ? { email: intakeRaw.email } : {}),
    };
    const modus = typeof record.meta.modus === "string" ? record.meta.modus : null;
    const built = await buildReportDraft({
      caseId: record.id,
      createdAt: record.createdAt,
      incidentStatus: record.status,
      referenceDate: resolveReferenceDate(deps.now()),
      victim: Object.keys(victim).length > 0 ? victim : undefined,
      modus,
      evidence: evidenceInputs,
      label: record.reportDraft.label,
    });
    const merged = preserveUserFields(record.reportDraft, built);
    let recomputed = recomputeReportDraft(merged);
    recomputed = { ...recomputed, incidentStatus: record.status };
    const validation = validateReportDraft(recomputed);
    if (!validation.ok) {
      throw new Error(`Draft tidak valid: ${validation.errors.join(" ")}`);
    }
    record.reportDraft = recomputed;
    syncQuestions(record, recomputed);
    finishStep(
      2,
      "completed",
      `Kronologi & field tersusun (ekstraksi: ${recomputed.extraction.status})`,
      {
        missingFields: recomputed.missingFields,
        openQuestions: recomputed.openQuestions.length,
      },
    );

    // --- Langkah 3: Periksa lawan transaksi -------------------------
    startStep(3);
    const temuan = await gatherTemuan(deps, record, run.id);
    record.temuan = temuan;
    finishStep(3, "completed", temuanSummary(temuan), { temuan });

    // --- Langkah 4: Pilih jalur laporan -----------------------------
    startStep(4);
    const routePlan = syncRoutePlanForDraft(record);
    finishStep(
      4,
      "completed",
      routePlan.length > 0
        ? `${routePlan.length} dokumen direncanakan`
        : "Belum ada rekening tujuan; jalur dokumen belum dapat dipilih.",
      { routePlan },
    );

    // --- Langkah 5: Rakit dokumen -----------------------------------
    startStep(5);
    const rendered = await renderDraftDocuments(
      deps,
      record,
      routePlan.filter((i) => i.selected !== false),
      { runId: run.id, stepNo: 5 },
    );
    updateTimerStoppedIfReady(record, deps);
    finishStep(
      5,
      "completed",
      rendered.length > 0
        ? `${rendered.length} dokumen DRAFT dirender`
        : "Tidak ada dokumen DRAFT baru yang dirender",
      {
        rendered: rendered.map((d) => ({
          id: d.id,
          docType: d.docType,
          version: d.version,
          sha256: d.sha256,
        })),
      },
    );

    // --- Langkah 6: Berhenti untuk manusia --------------------------
    startStep(6);
    const openHigh = record.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    ).length;
    const belumSiapGerbang1 =
      record.reportDraft.kelengkapan.siapGerbang1 !== true;
    const reason = openHigh > 0 || belumSiapGerbang1 ? "questions" : "review";
    applyStatus(
      record,
      "menunggu",
      { type: "run.waiting_user", reason },
      deps,
    );
    record.lastError = null;
    record.subStatus = computeSubStatus(record);
    const st6 = getStep(6);
    st6.status = "completed";
    st6.finishedAt = deps.now().toISOString();
    st6.summary =
      reason === "questions"
        ? openHigh > 0
          ? `${openHigh} pertanyaan menunggu jawaban`
          : "Fakta wajib belum lengkap; menunggu jawaban/koreksi pengguna"
        : "Menunggu persetujuan pengguna";
    st6.output = { reason, openHigh };
    emitProgress(6, st6.name, "completed", st6.summary, st6.finishedAt);
    audit(
      record,
      {
        actorType: "agent",
        actorRef: run.id,
        eventType: "agent.step",
        payload: {
          runId: run.id,
          stepNo: 6,
          name: st6.name,
          status: "completed",
          summary: st6.summary,
        },
      },
      deps,
    );
    audit(
      record,
      {
        actorType: "agent",
        actorRef: run.id,
        eventType: "berhenti_untuk_manusia",
        payload: { reason, subStatus: record.subStatus, openHigh },
      },
      deps,
    );
    run.status = openHigh > 0 ? "waiting_user" : "done";
    run.currentStep = null;
    run.finishedAt = deps.now().toISOString();
    record.meta.lastCompletedRevision = runRevision;
    record.meta.lastRunId = run.id;
    record.updatedAt = deps.now().toISOString();
    await deps.repo.saveIncident(record);
    return record;
  } catch (err) {
    const nowErr = deps.now().toISOString();
    const code = err instanceof DomainError ? err.code : "RUN_FAILED";
    const message = err instanceof Error ? err.message : String(err);
    const failed = getStep(currentStep);
    failed.status = "failed";
    failed.finishedAt = nowErr;
    failed.summary = message;
    emitProgress(failed.stepNo, failed.name, "failed", message, nowErr);
    for (const s of steps) {
      if (s.status === "pending") {
        s.status = "skipped";
        s.finishedAt = nowErr;
        s.summary = "Dilewati karena langkah sebelumnya gagal";
      }
    }
    run.status = "failed";
    run.currentStep = null;
    run.finishedAt = nowErr;
    run.error = { code, message };
    record.lastError = { code, message, at: nowErr };
    if (record.status === "memeriksa") {
      const tr = transition(record.status, "menunggu", {
        type: "run.waiting_user",
        reason: "error",
      });
      if (tr.ok) {
        record.status = "menunggu";
        record.reportDraft = { ...record.reportDraft, incidentStatus: "menunggu" };
      }
    }
    record.subStatus = "terhenti";
    record.updatedAt = nowErr;
    audit(
      record,
      {
        actorType: "agent",
        actorRef: run.id,
        eventType: "run.failed",
        payload: { runId: run.id, code, message },
      },
      deps,
    );
    await deps.repo.saveIncident(record);
    return record;
  }
}

// ---------------------------------------------------------------------------
// answerQuestions
// ---------------------------------------------------------------------------

export interface IncomingAnswer {
  questionId?: string | null;
  id?: string | null;
  field?: string | null;
  value?: unknown;
  skipped?: boolean | null;
}

async function answerQuestionsLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  answers: IncomingAnswer[],
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  if (record.status !== "menunggu") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Jawaban hanya diterima saat status menunggu (status saat ini: ${record.status}).`,
    );
  }
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Daftar jawaban kosong.");
  }
  const nowIso = deps.now().toISOString();
  let draft = clone(record.reportDraft);
  const questions = clone(record.questions);
  const audits: AppendAuditInput[] = [];
  let appliedCount = 0;
  let ignoredCount = 0;

  for (const ans of answers) {
    const rawId =
      (typeof ans.questionId === "string" && ans.questionId.trim()) ||
      (typeof ans.id === "string" && ans.id.trim()) ||
      "";
    const fieldHint =
      typeof ans.field === "string" && ans.field.trim() ? ans.field.trim() : "";
    const question =
      (rawId ? questions.find((q) => q.id === rawId) : undefined) ??
      (rawId ? questions.find((q) => q.field === rawId) : undefined) ??
      (fieldHint ? questions.find((q) => q.field === fieldHint) : undefined);
    if (!question) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Pertanyaan tidak ditemukan: ${rawId || fieldHint || "(tanpa id)"}.`,
      );
    }
    if (question.status === "antrean") {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Pertanyaan ${question.id} masih dalam antrean (maksimal 3 pertanyaan tinggi aktif); jawab pertanyaan yang sedang tersedia.`,
        { details: { questionId: question.id, field: question.field } },
      );
    }
    if (question.status !== "terbuka") {
      ignoredCount += 1;
      continue;
    }
    appliedCount += 1;

    const value = ans.value;
    const normalizedText = typeof value === "string" ? value.trim() : "";
    const isSkip =
      ans.skipped === true ||
      value === null ||
      value === undefined ||
      (typeof value === "string" &&
        (normalizedText === "" || isRefusalAnswer(normalizedText)));

    if (isSkip) {
      question.status = "dilewati";
      question.jawaban = null;
      question.dijawabPada = nowIso;
      audits.push({
        actorType: "human",
        actorRef: opts.sessionRef ?? null,
        eventType: "answer.received",
        payload: {
          questionId: question.id,
          field: question.field,
          skipped: true,
        },
      });
      continue;
    }

    draft = applyAnswerToField(draft, question, value);
    question.status = "dijawab";
    question.jawaban =
      typeof value === "string" ||
      typeof value === "number" ||
      (value && typeof value === "object" && !Array.isArray(value))
        ? (value as QuestionRecord["jawaban"])
        : String(value);
    question.dijawabPada = nowIso;
    audits.push({
      actorType: "human",
      actorRef: opts.sessionRef ?? null,
      eventType: "answer.received",
      payload: {
        questionId: question.id,
        field: question.field,
        skipped: false,
        valueSummary: auditValueSummary(question.field, value),
      },
    });
  }

  if (appliedCount === 0) {
    // L02-04: jawaban untuk pertanyaan tertutup bukan no-op senyap dan tidak
    // memicu run 6 langkah ulang.
    throw new DomainError(
      "VALIDATION_ERROR",
      "Tidak ada jawaban baru: semua pertanyaan yang dikirim sudah dijawab/dilewati.",
      { details: { ignoredCount } },
    );
  }

  draft = recomputeReportDraft(draft);
  draft = { ...draft, incidentStatus: record.status };
  const validation = validateReportDraft(draft);
  if (!validation.ok) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Draft tidak valid setelah jawaban: ${validation.errors.join(" ")}`,
    );
  }
  record.reportDraft = draft;
  record.questions = questions;
  syncQuestions(record, draft);
  record.meta.runRevision = metaNumber(record, "runRevision", 0) + 1;
  record.updatedAt = nowIso;
  for (const a of audits) audit(record, a, deps);
  syncRoutePlanForDraft(record);

  const remainingOpenHigh = record.questions.filter(
    (q) => q.priority === "tinggi" && q.status === "terbuka",
  ).length;
  if (remainingOpenHigh > 0) {
    record.subStatus = "menunggu_jawaban";
    await deps.repo.saveIncident(record);
    return record;
  }
  return runAgentLocked(deps, record);
}

// ---------------------------------------------------------------------------
// editFact
// ---------------------------------------------------------------------------

export interface EditFactInput {
  value?: unknown;
  optionIndex?: number;
}

async function editFactLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  pathOrFactId: string,
  input: EditFactInput,
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  if (record.status !== "menunggu" && record.status !== "disetujui") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Fakta tidak dapat dikoreksi pada status "${record.status}".`,
    );
  }
  const path = safeDecode(pathOrFactId);
  if (input.value === undefined && input.optionIndex === undefined) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Nilai koreksi (value atau optionIndex) wajib diisi.",
    );
  }
  const parsedPath = parseFieldPath(path);
  void parsedPath;
  const old = readFieldForPath(record.reportDraft, path);
  const oldSummary = auditValueSummary(path, old.value);

  // Validasi & terapkan ke salinan draft terlebih dahulu (atomik).
  const applied = applyUserValueDetailed(record.reportDraft, path, input.value, {
    mode: "edit",
    optionIndex: input.optionIndex,
    rawLabel:
      input.optionIndex !== undefined
        ? `Pilihan pengguna: opsi ${input.optionIndex}`
        : undefined,
  });
  let newDraft = applied.draft;
  const nowIso = deps.now().toISOString();
  const sessionRef = opts.sessionRef ?? "sesi-unknown";

  if (record.status === "disetujui") {
    const approval = activeGate2Approval(record);
    if (!approval) {
      throw new DomainError(
        "APPROVAL_REQUIRED",
        "Persetujuan Gerbang 2 aktif tidak ditemukan.",
      );
    }
    const reason = "Fakta dikoreksi setelah persetujuan";
    approval.revokedAt = nowIso;
    approval.revokeReason = reason;
    applyStatus(
      record,
      "menunggu",
      { type: "approval.revoked", actorId: sessionRef, reason },
      deps,
    );
    for (const d of record.documents) {
      if (d.watermark === "FINAL") d.status = "usang";
    }
    audit(
      record,
      {
        actorType: "human",
        actorRef: sessionRef,
        eventType: "approval.revoked",
        payload: { approvalId: approval.id, reason, path },
      },
      deps,
    );
    newDraft = { ...newDraft, incidentStatus: "menunggu" };
  } else {
    newDraft = { ...newDraft, incidentStatus: "menunggu" };
  }

  record.reportDraft = newDraft;
  syncQuestions(record, newDraft);
  record.meta.runRevision = metaNumber(record, "runRevision", 0) + 1;
  record.updatedAt = nowIso;
  const newValue = readFieldForPath(newDraft, path).value;
  audit(
    record,
    {
      actorType: "human",
      actorRef: sessionRef,
      eventType: "fact.corrected",
      payload: {
        path,
        oldValueSummary: oldSummary,
        newValueSummary: auditValueSummary(path, newValue),
        verification: applied.verification,
      },
    },
    deps,
  );

  syncRoutePlanForDraft(record);
  const items = record.routePlan.filter((i) => i.selected !== false);
  if (items.length > 0) {
    await renderDraftDocuments(deps, record, items, {});
  }
  updateTimerStoppedIfReady(record, deps);
  if (record.status === "menunggu") {
    const openHigh = record.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    ).length;
    record.subStatus =
      openHigh > 0 ? "menunggu_jawaban" : "menunggu_persetujuan";
  }
  record.updatedAt = deps.now().toISOString();
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// renderDrafts
// ---------------------------------------------------------------------------

async function renderDraftsLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  opts: { docTypes?: string[] } = {},
): Promise<IncidentRecord> {
  if (record.status !== "menunggu" && record.status !== "memeriksa") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Dokumen DRAFT hanya dapat dirender pada status menunggu/memeriksa (status: ${record.status}).`,
    );
  }
  const allowedDocTypes: DocumentType[] = [
    "form_iasc",
    "surat_bank",
    "aduan_cekrekening",
  ];
  let filterTypes: Set<DocumentType> | null = null;
  if (opts.docTypes && opts.docTypes.length > 0) {
    filterTypes = new Set();
    for (const t of opts.docTypes) {
      if (!(allowedDocTypes as string[]).includes(t)) {
        throw new DomainError(
          "VALIDATION_ERROR",
          `docType tidak dikenal: "${t}".`,
        );
      }
      filterTypes.add(t as DocumentType);
    }
  }
  syncRoutePlanForDraft(record);
  const items = record.routePlan
    .filter((i) => i.selected !== false)
    .filter((i) => !filterTypes || filterTypes.has(i.docType));
  await renderDraftDocuments(deps, record, items, {});
  updateTimerStoppedIfReady(record, deps);
  if (record.status === "menunggu") {
    const openHigh = record.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    ).length;
    record.subStatus =
      openHigh > 0 ? "menunggu_jawaban" : "menunggu_persetujuan";
  }
  record.updatedAt = deps.now().toISOString();
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// approve / revoke
// ---------------------------------------------------------------------------

async function approveLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: {
    documentHashes?: Array<{ dokumenId: string; sha256: string }>;
  } = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  if (record.status === "disetujui") return record;
  if (record.status !== "menunggu") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Persetujuan hanya dapat diberikan saat status menunggu (status: ${record.status}).`,
    );
  }
  const laporan = { ...record.reportDraft, incidentStatus: record.status };
  const gerbang1 = buildGerbang1(record, laporan);
  const blockers: string[] = [];
  for (const p of gerbang1.wajibKosong) blockers.push(`wajib_kosong:${p}`);
  for (const p of gerbang1.wajibKonflik) blockers.push(`wajib_konflik:${p}`);
  if (gerbang1.pertanyaanTinggiTerbuka > 0) {
    blockers.push(
      `pertanyaan_tinggi_terbuka:${gerbang1.pertanyaanTinggiTerbuka}`,
    );
  }
  for (const p of REQUIRED_FIELD_PATHS) {
    const { field, value } = readFieldForPath(laporan, p);
    const present =
      value !== null &&
      value !== undefined &&
      !(typeof value === "string" && value.trim() === "");
    if (
      present &&
      field &&
      field.confidence < 0.7 &&
      field.verification !== "terkonfirmasi" &&
      field.verification !== "dikoreksi"
    ) {
      blockers.push(`low_confidence:${p}`);
    }
  }
  if (!gerbang1.lulus) {
    throw new DomainError(
      "GATE1_NOT_PASSED",
      "Gerbang 1 belum lulus; lengkapi/koreksi fakta wajib dan jawab pertanyaan tinggi.",
      {
        details: {
          blockers,
          wajibKosong: gerbang1.wajibKosong,
          wajibKonflik: gerbang1.wajibKonflik,
          pertanyaanTinggiTerbuka: gerbang1.pertanyaanTinggiTerbuka,
          fieldSelesai: gerbang1.fieldSelesai,
          totalFieldWajib: gerbang1.totalFieldWajib,
        },
      },
    );
  }
  if (!routePlanMatchesReport(record)) {
    throw new DomainError(
      "GATE1_NOT_PASSED",
      "Rencana jalur dokumen tidak sinkron dengan rekening tujuan saat ini; perbarui dokumen DRAFT sebelum menyetujui.",
      {
        details: {
          blockers: [...blockers, "route_plan_tidak_sinkron"],
        },
      },
    );
  }
  const selectedItems = record.routePlan.filter((i) => i.selected !== false);
  const currentDrafts: Array<{ item: RoutePlanItem; doc: DocumentRecord }> = [];
  const docBlockers: string[] = [];
  for (const item of selectedItems) {
    const latest = latestDraftForItem(record, item);
    const hash = computeSnapshotHash(record, item);
    if (!latest) {
      docBlockers.push(`dokumen_belum_ada:${item.docType}`);
      continue;
    }
    if (latest.snapshotHash !== hash || latest.status === "usang") {
      docBlockers.push(`dokumen_usang:${item.docType}`);
      continue;
    }
    currentDrafts.push({ item, doc: latest });
  }
  if (selectedItems.length === 0 || docBlockers.length > 0 || currentDrafts.length === 0) {
    throw new DomainError(
      "GATE1_NOT_PASSED",
      "Dokumen DRAFT belum siap/dirender; render ulang dokumen sebelum menyetujui.",
      {
        details: {
          blockers: [
            ...blockers,
            ...(selectedItems.length === 0 ? ["dokumen_belum_ada"] : []),
            ...docBlockers,
          ],
        },
      },
    );
  }
  if (input.documentHashes && input.documentHashes.length > 0) {
    const currentById = new Map(currentDrafts.map((d) => [d.doc.id, d.doc.sha256]));
    for (const h of input.documentHashes) {
      const expect = currentById.get(h.dokumenId);
      if (!expect || expect !== h.sha256) {
        throw new DomainError(
          "HASH_MISMATCH",
          `Hash dokumen ${h.dokumenId} tidak cocok dengan dokumen DRAFT saat ini.`,
        );
      }
    }
  }

  const nowIso = deps.now().toISOString();
  const sessionRef = opts.sessionRef ?? "sesi-unknown";
  const approvalId = `apr_${randomUUID()}`;

  // Render FINAL terlebih dahulu agar kegagalan render tidak meninggalkan approval.'
  const finalDocs: DocumentRecord[] = [];
  for (const { item, doc: draftDoc } of currentDrafts) {
    const snapshot = buildPdfSnapshot(record, item, {
      approval: { id: approvalId, approvedAt: nowIso, actorSession: sessionRef },
      renderedAt: nowIso,
    });
    const res = await executeTool(
      "pdf.render",
      {
        incidentId: record.id,
        docType: item.docType,
        templateVersion: "v1",
        dataSnapshot: snapshot,
        watermark: "FINAL",
        approvalId,
      },
      entryToolCtx(deps, record, {
        version: draftDoc.version,
        documentId: `doc_${randomUUID()}`,
      }),
    );
    if (!res.ok) {
      throw new DomainError(
        "INTERNAL_ERROR",
        `Gagal merender dokumen FINAL ${item.docType}: ${res.error.message}`,
      );
    }
    const out = res.output;
    const summary = buildDocumentSummary(item.docType, snapshot);
    finalDocs.push({
      id: out.documentId,
      docType: item.docType,
      judul: summary.judul || draftDoc.judul,
      ...(item.rekeningTujuan ? { rekeningTujuan: item.rekeningTujuan } : {}),
      version: out.version,
      watermark: "FINAL",
      sha256: out.sha256,
      storageKey: out.storageKey,
      pageCount: out.pageCount,
      renderedAt: out.renderedAt,
      approvalId,
      status: "final",
      snapshotHash: computeSnapshotHash(record, item),
      ringkasanTigaPoin: summary.ringkasanTigaPoin,
      teksWhatsapp: summary.teksWhatsapp,
      ...(item.docType === "form_iasc"
        ? { deepLinkIasc: item.deepLinkIasc ?? summary.deepLinkIasc ?? IASC_LINK }
        : {}),
      templateVersion: "v1",
    });
  }
  const documentHashes = finalDocs.map((d) => ({
    dokumenId: d.id,
    version: d.version,
    sha256: d.sha256,
  }));
  const factsSnapshotHash = sha256Hex(
    canonicalJson({
      report: { ...record.reportDraft, incidentStatus: "menunggu" },
      documentHashes,
    }),
  );
  const approval: ApprovalRecord = {
    id: approvalId,
    gate: 2,
    actorSession: sessionRef,
    documentHashes,
    factsSnapshotHash,
    createdAt: nowIso,
    revokedAt: null,
    revokeReason: null,
  };
  record.approvals.push(approval);
  applyStatus(
    record,
    "disetujui",
    {
      type: "gate2.approved",
      actorId: sessionRef,
      documentHashes: documentHashes.map((h) => h.sha256),
    },
    deps,
  );
  record.documents.push(...finalDocs);
  record.subStatus = "siap_dikirim";
  record.updatedAt = nowIso;
  audit(
    record,
    {
      actorType: "human",
      actorRef: sessionRef,
      eventType: "gate2.approved",
      payload: {
        approvalId,
        documentHashes,
        factsSnapshotHash,
      },
    },
    deps,
  );
  audit(
    record,
    {
      actorType: "agent",
      actorRef: null,
      eventType: "documents.final_rendered",
      payload: {
        approvalId,
        documents: finalDocs.map((d) => ({
          id: d.id,
          docType: d.docType,
          version: d.version,
          sha256: d.sha256,
        })),
      },
    },
    deps,
  );
  await deps.repo.saveIncident(record);
  return record;
}

async function revokeLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: { reason?: string } = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  if (record.status !== "disetujui") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Persetujuan hanya dapat dicabut pada status disetujui (status: ${record.status}).`,
    );
  }
  const approval = activeGate2Approval(record);
  if (!approval) {
    throw new DomainError(
      "APPROVAL_REQUIRED",
      "Persetujuan Gerbang 2 aktif tidak ditemukan.",
    );
  }
  const nowIso = deps.now().toISOString();
  const reason =
    sanitizeString(input.reason, 300) ?? "Pengguna membatalkan persetujuan";
  const sessionRef = opts.sessionRef ?? "sesi-unknown";
  approval.revokedAt = nowIso;
  approval.revokeReason = reason;
  applyStatus(
    record,
    "menunggu",
    { type: "approval.revoked", actorId: sessionRef, reason },
    deps,
  );
  for (const d of record.documents) {
    if (d.watermark === "FINAL") d.status = "usang";
  }
  record.subStatus = "menunggu_persetujuan";
  record.updatedAt = nowIso;
  audit(
    record,
    {
      actorType: "human",
      actorRef: sessionRef,
      eventType: "approval.revoked",
      payload: { approvalId: approval.id, reason },
    },
    deps,
  );
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// deliver
// ---------------------------------------------------------------------------

export interface DeliverInput {
  emailBank?: string | null;
  scheduleFollowUp?: boolean;
  followUpAt?: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function deliverLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: DeliverInput = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  if (record.status === "terkirim") return record;
  if (record.status !== "disetujui") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Insiden belum disetujui (status: ${record.status}); setujui dokumen final terlebih dahulu.`,
    );
  }
  const approval = activeGate2Approval(record);
  if (!approval) {
    throw new DomainError(
      "APPROVAL_REQUIRED",
      "Persetujuan Gerbang 2 aktif diperlukan sebelum mengirim.",
    );
  }
  const finalDocs: DocumentRecord[] = [];
  for (const h of approval.documentHashes) {
    const doc = record.documents.find(
      (d) =>
        d.id === h.dokumenId &&
        d.watermark === "FINAL" &&
        d.sha256 === h.sha256 &&
        d.version === h.version,
    );
    if (!doc) {
      throw new DomainError(
        "HASH_MISMATCH",
        `Dokumen FINAL ${h.dokumenId} tidak ditemukan atau hash-nya tidak cocok dengan persetujuan.`,
      );
    }
    finalDocs.push(doc);
  }
  if (finalDocs.length === 0) {
    throw new DomainError(
      "HASH_MISMATCH",
      "Tidak ada dokumen FINAL yang cocok dengan persetujuan aktif.",
    );
  }
  const recipientRaw =
    (typeof input.emailBank === "string" && input.emailBank.trim()) ||
    (typeof record.meta.deliveryEmail === "string" &&
      record.meta.deliveryEmail.trim()) ||
    deps.config.demoBankEmail;
  const recipient = recipientRaw.trim();
  if (!EMAIL_RE.test(recipient)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Format email bank tidak valid: "${recipient}".`,
    );
  }
  const subject = buildDefaultSubject(record);
  const bodyText = buildDefaultEmailBody(
    record,
    finalDocs.map((d) => d.judul),
  );
  const now = deps.now();
  const nowIso = now.toISOString();
  const idempotencyKey = `${record.id}:${approval.id}:smtp_bank`;

  record.subStatus = "sedang_mengirim";
  record.meta.deliveryAttemptAt = nowIso;
  record.updatedAt = nowIso;
  await deps.repo.saveIncident(record);

  const smtpRes = await executeTool(
    "smtp.send",
    {
      incidentId: record.id,
      approvalId: approval.id,
      to: [recipient],
      subject,
      bodyText,
      attachments: finalDocs.map((d) => ({ documentId: d.id, sha256: d.sha256 })),
      idempotencyKey,
    },
    entryToolCtx(deps, record),
  );

  if (!smtpRes.ok) {
    const message = smtpRes.error.message;
    record.lastError = {
      code: "SMTP_FAILED",
      message,
      at: nowIso,
    };
    record.meta.lastDeliveryError = message;
    record.subStatus = "siap_dikirim";
    record.updatedAt = deps.now().toISOString();
    audit(
      record,
      {
        actorType: "system",
        actorRef: opts.sessionRef ?? null,
        eventType: "delivery.failed",
        payload: {
          approvalId: approval.id,
          emailBank: recipient,
          code: smtpRes.error.code,
          message,
        },
      },
      deps,
    );
    await deps.repo.saveIncident(record);
    throw new DomainError("SMTP_FAILED", message, {
      httpStatus: 502,
      details: {
        toolCode: smtpRes.error.code,
        ...(smtpRes.error.details ?? {}),
      },
    });
  }

  const out = smtpRes.output;
  let sentDelivery = record.deliveries.find(
    (d) =>
      d.idempotencyKey === idempotencyKey &&
      d.status === "sent" &&
      d.messageId === out.messageId,
  );
  const smtpToolCalls = record.toolCalls.filter(
    (tc) => tc.tool === "smtp.send" && tc.status === "ok",
  );
  const smtpToolCallId =
    smtpToolCalls[smtpToolCalls.length - 1]?.id ?? "smtp";
  if (!sentDelivery) {
    sentDelivery = {
      id: `del_${randomUUID()}`,
      approvalId: approval.id,
      toolCallId: smtpToolCallId,
      channel: "smtp_bank",
      toAddresses: out.accepted,
      subject,
      documentIds: finalDocs.map((d) => d.id),
      idempotencyKey,
      status: "sent",
      messageId: out.messageId,
      attempt: 1,
      sentAt: out.sentAt,
    };
    record.deliveries.push(sentDelivery);
  } else if (!sentDelivery.toolCallId) {
    sentDelivery.toolCallId = smtpToolCallId;
  }
  record.meta.deliveryEmail = recipient;
  record.meta.deliveredAt = out.sentAt ?? nowIso;
  delete record.meta.lastDeliveryError;

  if (input.scheduleFollowUp !== false) {
    const followUpAt =
      (typeof input.followUpAt === "string" && input.followUpAt.trim()) ||
      new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const title = `Tindak lanjut laporan ${shortIncidentId(record.id)}`;
    const calRes = await executeTool(
      "calendar.schedule",
      {
        incidentId: record.id,
        approvalId: approval.id,
        title,
        scheduledFor: followUpAt,
        channel: deps.config.followupChannel,
      },
      entryToolCtx(deps, record),
    );
    if (calRes.ok) {
      const calOut: CalendarScheduleOutput = calRes.output;
      const followup: FollowupRecord = {
        id: calOut.followupId,
        approvalId: approval.id,
        title,
        scheduledFor: calOut.scheduledFor,
        channel: calOut.channel,
        status: "scheduled",
        icsStorageKey: calOut.icsToken,
        createdAt: deps.now().toISOString(),
      };
      record.followups.push(followup);
      delete record.meta.followUpError;
      audit(
        record,
        {
          actorType: "system",
          actorRef: null,
          eventType: "followup.scheduled",
          payload: {
            followupId: followup.id,
            scheduledFor: followup.scheduledFor,
            channel: followup.channel,
            icsStorageKey: followup.icsStorageKey ?? null,
          },
        },
        deps,
      );
    } else {
      record.meta.followUpError = calRes.error.message;
      audit(
        record,
        {
          actorType: "system",
          actorRef: null,
          eventType: "followup.failed",
          payload: {
            approvalId: approval.id,
            code: calRes.error.code,
            message: calRes.error.message,
          },
        },
        deps,
      );
    }
  }

  applyStatus(
    record,
    "terkirim",
    { type: "delivery.sent", toolCallId: smtpToolCallId, channel: "smtp_bank" },
    deps,
  );
  record.lastError = null;
  record.subStatus = null;
  record.updatedAt = deps.now().toISOString();
  audit(
    record,
    {
      actorType: "system",
      actorRef: opts.sessionRef ?? null,
      eventType: "delivery.sent",
      payload: {
        deliveryId: sentDelivery.id,
        approvalId: approval.id,
        messageId: out.messageId,
        emailBank: recipient,
        toAccepted: out.accepted,
        documentIds: finalDocs.map((d) => d.id),
        toolCallId: smtpToolCallId,
      },
    },
    deps,
  );
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// deleteEvidence (Addendum 2)
// ---------------------------------------------------------------------------

async function deleteEvidenceLocked(
  deps: ServiceDeps,
  record: IncidentRecord,
  evidenceId: string,
): Promise<IncidentRecord> {
  if (record.status === "terkirim") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      "Insiden sudah terkirim; bukti tidak dapat dihapus.",
    );
  }
  if (record.status === "disetujui") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      "Batalkan persetujuan dulu sebelum menghapus bukti.",
    );
  }
  if (record.status !== "menunggu" && record.status !== "memeriksa") {
    throw new DomainError(
      "ILLEGAL_TRANSITION",
      `Bukti tidak dapat dihapus pada status "${record.status}".`,
    );
  }
  const index = record.evidences.findIndex((e) => e.id === evidenceId);
  if (index < 0) {
    throw new DomainError("NOT_FOUND", "Bukti tidak ditemukan.");
  }
  const [ev] = record.evidences.splice(index, 1);
  await deps.storage.delete(ev.storageKey);
  const nowIso = deps.now().toISOString();
  record.meta.runRevision = metaNumber(record, "runRevision", 0) + 1;
  record.updatedAt = nowIso;
  audit(
    record,
    {
      actorType: "human",
      actorRef: null,
      eventType: "evidence.deleted",
      payload: { evidenceId: ev.id, kind: ev.kind, fileName: ev.fileName },
    },
    deps,
  );

  const remainingNonKtp = record.evidences.filter((e) => e.kind !== "ktp");
  if (remainingNonKtp.length > 0) {
    const updated = await runAgentLocked(deps, record);
    if (updated.status === "memeriksa") {
      // Jangan pernah tertinggal stuck di memeriksa.
      const tr = transition(updated.status, "menunggu", {
        type: "run.waiting_user",
        reason: "error",
      });
      if (tr.ok) {
        updated.status = "menunggu";
        updated.reportDraft = { ...updated.reportDraft, incidentStatus: "menunggu" };
      }
      updated.subStatus = "terhenti";
      updated.lastError = {
        code: "DELETE_RERUN_STUCK",
        message: "Run ulang setelah hapus bukti tidak selesai.",
        at: deps.now().toISOString(),
      };
      updated.updatedAt = deps.now().toISOString();
      audit(
        updated,
        {
          actorType: "system",
          actorRef: null,
          eventType: "run.failed",
          payload: {
            code: "DELETE_RERUN_STUCK",
            message: updated.lastError.message,
          },
        },
        deps,
      );
      await deps.repo.saveIncident(updated);
    }
    return updated;
  }

  // Tidak ada bukti non-KTP tersisa -> reset ke draft awal.
  if (record.status === "memeriksa") {
    applyStatus(
      record,
      "menunggu",
      { type: "run.waiting_user", reason: "questions" },
      deps,
    );
  }
  const nowReset = deps.now();
  const intakeRaw = isRecord(record.meta.intake) ? record.meta.intake : {};
  const victim = {
    ...(typeof intakeRaw.name === "string" ? { name: intakeRaw.name } : {}),
    ...(typeof intakeRaw.phone === "string" ? { phone: intakeRaw.phone } : {}),
    ...(typeof intakeRaw.email === "string" ? { email: intakeRaw.email } : {}),
  };
  const modus = typeof record.meta.modus === "string" ? record.meta.modus : null;
  const built = await buildReportDraft({
    caseId: record.id,
    createdAt: record.createdAt,
    incidentStatus: "menunggu",
    referenceDate: resolveReferenceDate(nowReset),
    victim: Object.keys(victim).length > 0 ? victim : undefined,
    modus,
    evidence: [],
  });
  const draft: ReportDraft = {
    ...built,
    openQuestions: [],
    incidentStatus: "menunggu",
  };
  const validation = validateReportDraft(draft);
  if (!validation.ok) {
    throw new DomainError(
      "INTERNAL_ERROR",
      `Draft reset tidak valid: ${validation.errors.join(" ")}`,
    );
  }
  const draftDocs = record.documents.filter((d) => d.watermark === "DRAFT");
  for (const d of draftDocs) {
    await deps.storage.delete(d.storageKey);
  }
  record.documents = record.documents.filter((d) => d.watermark !== "DRAFT");
  record.reportDraft = draft;
  record.questions = [];
  record.temuan = { statusRingkas: "sebagian" };
  record.routePlan = [];
  record.timer = { startedAt: null, stoppedAt: null };
  record.status = "menunggu";
  record.subStatus = "menunggu_bukti";
  record.lastError = null;
  record.updatedAt = nowReset.toISOString();
  const rev = metaNumber(record, "runRevision", 0);
  record.meta.runRevision = rev;
  record.meta.lastCompletedRevision = rev;
  delete record.meta.lastUploadDuplicate;
  audit(
    record,
    {
      actorType: "system",
      actorRef: null,
      eventType: "incident.reset_no_evidence",
      payload: {
        remainingEvidences: record.evidences.length,
        removedDraftDocuments: draftDocs.length,
      },
    },
    deps,
  );
  await deps.repo.saveIncident(record);
  return record;
}

// ---------------------------------------------------------------------------
// Public mutation entrypoints (serialized per incident, L02-01)
// ---------------------------------------------------------------------------

export async function addEvidence(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: AddEvidenceInput,
): Promise<IncidentRecord> {
  return withIncidentMutation(deps, record, "evidence.upload", null, (fresh) =>
    addEvidenceLocked(deps, fresh, input),
  );
}

export async function runAgent(
  deps: ServiceDeps,
  record: IncidentRecord,
  opts?: RunAgentOptions,
): Promise<IncidentRecord> {
  return withIncidentMutation(deps, record, "run", null, (fresh) =>
    runAgentLocked(deps, fresh, opts),
  );
}

export async function answerQuestions(
  deps: ServiceDeps,
  record: IncidentRecord,
  answers: IncomingAnswer[],
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "answers.submit",
    opts.sessionRef ?? null,
    (fresh) => answerQuestionsLocked(deps, fresh, answers, opts),
  );
}

export async function editFact(
  deps: ServiceDeps,
  record: IncidentRecord,
  pathOrFactId: string,
  input: EditFactInput,
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "fact.edit",
    opts.sessionRef ?? null,
    (fresh) => editFactLocked(deps, fresh, pathOrFactId, input, opts),
  );
}

export async function renderDrafts(
  deps: ServiceDeps,
  record: IncidentRecord,
  opts: { docTypes?: string[] } = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(deps, record, "documents.render", null, (fresh) =>
    renderDraftsLocked(deps, fresh, opts),
  );
}

export async function approve(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: {
    documentHashes?: Array<{ dokumenId: string; sha256: string }>;
  } = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "approve",
    opts.sessionRef ?? null,
    (fresh) => approveLocked(deps, fresh, input, opts),
  );
}

export async function revoke(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: { reason?: string } = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "revoke",
    opts.sessionRef ?? null,
    (fresh) => revokeLocked(deps, fresh, input, opts),
  );
}

export async function deliver(
  deps: ServiceDeps,
  record: IncidentRecord,
  input: DeliverInput = {},
  opts: SessionRef = {},
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "deliver",
    opts.sessionRef ?? null,
    (fresh) => deliverLocked(deps, fresh, input, opts),
  );
}

export async function deleteEvidence(
  deps: ServiceDeps,
  record: IncidentRecord,
  evidenceId: string,
): Promise<IncidentRecord> {
  return withIncidentMutation(
    deps,
    record,
    "evidence.delete",
    null,
    (fresh) => deleteEvidenceLocked(deps, fresh, evidenceId),
  );
}

// ---------------------------------------------------------------------------
// delete / expiry / envelope
// ---------------------------------------------------------------------------

export async function deleteIncident(
  deps: ServiceDeps,
  record: IncidentRecord,
): Promise<void> {
  await deps.repo.withIncidentLock(record.id, async () => {
    await deleteIncidentData(deps, record.id);
  });
}

export async function purgeExpired(
  deps: ServiceDeps,
  now?: Date | string,
): Promise<number> {
  return purgeExpiredRecords(
    { repo: deps.repo, storage: deps.storage, now: deps.now },
    now,
  );
}

export async function getIncident(
  deps: ServiceDeps,
  id: string,
): Promise<IncidentRecord> {
  const record = await deps.repo.getIncident(id);
  if (!record) {
    throw new DomainError("NOT_FOUND", "Insiden tidak ditemukan.");
  }
  const expires = Date.parse(record.expiresAt);
  if (!Number.isNaN(expires) && expires < deps.now().getTime()) {
    await deps.repo.withIncidentLock(record.id, async () => {
      const fresh = await deps.repo.getIncident(record.id);
      if (!fresh) return;
      const freshExp = Date.parse(fresh.expiresAt);
      if (Number.isNaN(freshExp) || freshExp < deps.now().getTime()) {
        await deleteIncidentData(deps, record.id);
      }
    });
    throw new DomainError(
      "INCIDENT_EXPIRED",
      "Insiden telah kedaluwarsa (retensi 24 jam) dan telah dihapus.",
    );
  }
  return record;
}

export function buildEnvelope(
  record: IncidentRecord,
  deps: ServiceDeps,
): InsidenEnvelope {
  return buildInsidenEnvelope(record, {
    config: deps.config,
    now: deps.now,
  });
}

export {
  buildDefaultSubject,
  buildDefaultEmailBody,
  buildRoutePlan,
  buildGerbang1,
};
