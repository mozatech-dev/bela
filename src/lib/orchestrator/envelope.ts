/**
 * BELA — pembentuk amplop respons `Insiden` (docs/UX-FLOW.md §10.4) + field
 * ekstra `fakta` untuk QA/klien.
 *
 * Murni/deterministik terhadap record + config; tidak melakukan I/O.
 */

import type {
  BankTarget,
  ExtractedField,
  ReportDraft,
} from "../contracts/report";
import { REQUIRED_FIELD_PATHS } from "../contracts/report";
import type { ToolName } from "../contracts/tools";
import type { BelaConfig } from "../config";
import type {
  AgentStepRecord,
  ApprovalRecord,
  AuditEvent,
  DocumentRecord,
  EvidenceRecord,
  IncidentRecord,
  QuestionRecord,
  SubStatus,
  Temuan,
} from "../domain/types";
import {
  buildDefaultSubject,
  buildRoutePlan,
  computeSnapshotHash,
  findDraftForDocument,
  IASC_LINK,
} from "./documents";
import {
  listReportFacts,
  parseFieldPath,
  type FactEntry,
} from "./field-edit";

export interface EnvelopeContext {
  config: BelaConfig;
  now?: () => Date;
}

export type StatusLangkah =
  | "menunggu"
  | "berjalan"
  | "selesai"
  | "sebagian"
  | "gagal"
  | "dilewati";

export interface EventAgen {
  id: string;
  langkah: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  jenis: "unggah" | "langkah" | "tool" | "tanya" | "jawab" | "gerbang" | "kirim" | "galat";
  judul: string;
  ringkasan: string;
  tool?: ToolName[];
  status: StatusLangkah;
  mulai: string;
  durasiMs: number | null;
  termasukWaktuTungguJawaban?: boolean;
  detail?: string;
}

export interface BuktiUI {
  id: string;
  kind: EvidenceRecord["kind"];
  fileName: string | null;
  uploadedAt: string | null;
  extractionMode?: EvidenceRecord["extractionMode"];
  ok?: boolean;
  lineCount?: number;
  ukuranByte: number;
  mime: string;
  statusUnggah: EvidenceRecord["statusUnggah"];
  thumbnailUrl: string | null;
  diblur: boolean;
  duplikatDari?: string;
  error?: string;
}

export type JenisPertanyaan = "pilihan" | "teks" | "angka" | "tanggal" | "unggah";

export interface PertanyaanUI {
  id: string;
  field: string;
  question: string;
  reason: string;
  priority: QuestionRecord["priority"];
  options?: QuestionRecord["options"];
  jenis: JenisPertanyaan;
  langkahTerkait: 1 | 2 | 3 | 4;
  status: QuestionRecord["status"];
  jawaban: QuestionRecord["jawaban"];
  dijawabPada: string | null;
}

export interface DokumenUI {
  id: string;
  docType: DocumentRecord["docType"];
  judul: string;
  rekeningTujuan?: string;
  status: "belum_ada" | "draft" | "siap" | "usang" | "final";
  watermark: "DRAFT" | "FINAL";
  version: number;
  pratinjauUrl: string | null;
  pdfFinalUrl: string | null;
  pageCount: number | null;
  sha256: string | null;
  renderedAt: string | null;
  ringkasanTigaPoin: [string, string, string];
  teksWhatsapp: string | null;
  deepLinkIasc?: string;
  error?: string;
}

export interface Gerbang1UI {
  totalFieldWajib: number;
  fieldSelesai: number;
  wajibKosong: string[];
  wajibKonflik: string[];
  pertanyaanTinggiTerbuka: number;
  lulus: boolean;
}

export interface Gerbang2UI {
  disetujui: boolean;
  pada: string | null;
  olehSesi: string | null;
  documentHashes: Array<{ dokumenId: string; version: number; sha256: string }>;
  factsSnapshotHash: string | null;
}

export interface PengirimanUI {
  status: "belum" | "mengirim" | "terkirim" | "gagal";
  emailBank: string | null;
  subjek: string | null;
  lampiran: string[];
  pesanId: string | null;
  dikirimPada: string | null;
  error: string | null;
  followUp: {
    dijadwalkan: boolean;
    pada: string | null;
    error?: string;
    channel?: "email_reminder" | "ics_download";
    icsUrl?: string | null;
    reminderEmailSent?: boolean;
    catatan?: string;
  };
}

export interface TimerUI {
  mulaiPada: string | null;
  berhentiPada: string | null;
  durasiMs: number | null;
  totalSampaiTerkirimMs?: number | null;
  targetMs: number;
}

export interface InsidenEnvelope {
  id: string;
  status: IncidentRecord["status"];
  subStatus: SubStatus | null;
  laporan: ReportDraft;
  bukti: BuktiUI[];
  timelineAgen: EventAgen[];
  temuan: Temuan;
  pertanyaan: PertanyaanUI[];
  dokumen: DokumenUI[];
  gerbang: { gerbang1: Gerbang1UI; gerbang2: Gerbang2UI };
  pengiriman: PengirimanUI;
  timer: TimerUI;
  consent: { diberikan: boolean; pada: string | null };
  modeDemoSintetis: boolean;
  privasi: { hapusOtomatisPada: string; bisaDihapusSekarang: boolean };
  /** Ekstra QA/klien: daftar field fakta yang dapat dikoreksi. */
  fakta: FactEntry[];
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function activeGate2Approval(record: IncidentRecord): ApprovalRecord | null {
  const active = record.approvals
    .filter((a) => a.gate === 2 && !a.revokedAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return active[active.length - 1] ?? null;
}

export function openHighQuestionCount(
  record: IncidentRecord,
  laporan: ReportDraft,
): number {
  if (record.questions.length > 0) {
    return record.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    ).length;
  }
  return laporan.openQuestions.filter((q) => q.priority === "tinggi").length;
}

function fieldPresentAndDone(
  report: ReportDraft,
  path: string,
): { done: boolean; present: boolean; conflict: boolean } {
  const parsed = parseFieldPath(path);
  let field: ExtractedField<unknown> | null = null;
  let value: unknown = null;
  if (parsed.kind === "scalar") {
    field = (
      report[parsed.section] as unknown as Record<
        string,
        ExtractedField<unknown>
      >
    )[parsed.key];
    value = field?.value ?? null;
  } else {
    field = report.incident.bankTargets as ExtractedField<unknown>;
    if (parsed.kind === "bankTargets") {
      value = field.value ?? null;
    } else {
      const arr = Array.isArray(field.value) ? field.value : [];
      const target = arr[parsed.index] as BankTarget | undefined;
      value = target ? target[parsed.key] ?? null : null;
    }
  }
  if (!field) return { done: false, present: false, conflict: false };
  const conflict = field.verification === "konflik";
  const present =
    typeof value === "string"
      ? value.trim().length > 0
      : value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0);
  if (!present || conflict) {
    return { done: false, present: false, conflict };
  }
  if (field.verification === "belum_ada") {
    return { done: false, present: true, conflict };
  }
  const lowConfidence = field.confidence < 0.7;
  const confirmed =
    field.verification === "terkonfirmasi" || field.verification === "dikoreksi";
  const done = !lowConfidence || confirmed;
  return { done, present: true, conflict };
}

export function buildGerbang1(
  record: IncidentRecord,
  laporan: ReportDraft,
): Gerbang1UI {
  let fieldSelesai = 0;
  for (const path of REQUIRED_FIELD_PATHS) {
    const state = fieldPresentAndDone(laporan, path);
    if (state.done) fieldSelesai += 1;
  }
  const pertanyaanTinggiTerbuka = openHighQuestionCount(record, laporan);
  const wajibKosong = [...laporan.kelengkapan.wajibKosong];
  const wajibKonflik = [...laporan.kelengkapan.wajibKonflik];
  const allDone = REQUIRED_FIELD_PATHS.every(
    (p) => fieldPresentAndDone(laporan, p).done,
  );
  const lulus =
    laporan.kelengkapan.siapGerbang1 === true &&
    pertanyaanTinggiTerbuka === 0 &&
    allDone &&
    wajibKosong.length === 0 &&
    wajibKonflik.length === 0;
  return {
    totalFieldWajib: REQUIRED_FIELD_PATHS.length,
    fieldSelesai,
    wajibKosong,
    wajibKonflik,
    pertanyaanTinggiTerbuka,
    lulus,
  };
}

export function anonymizeSessionRef(actorSession: string): string {
  if (actorSession.startsWith("sesi-")) return actorSession;
  return `sesi-${actorSession.slice(0, 8).padEnd(8, "0")}`;
}

export function buildGerbang2(record: IncidentRecord): Gerbang2UI {
  const approval = activeGate2Approval(record);
  const approvedStatus =
    record.status === "disetujui" || record.status === "terkirim";
  if (!approval || !approvedStatus) {
    return {
      disetujui: false,
      pada: null,
      olehSesi: null,
      documentHashes: [],
      factsSnapshotHash: null,
    };
  }
  return {
    disetujui: true,
    pada: approval.createdAt,
    olehSesi: anonymizeSessionRef(approval.actorSession),
    documentHashes: approval.documentHashes.map((h) => ({
      dokumenId: h.dokumenId,
      version: h.version,
      sha256: h.sha256,
    })),
    factsSnapshotHash: approval.factsSnapshotHash,
  };
}

export function computeSubStatus(record: IncidentRecord): SubStatus | null {
  switch (record.status) {
    case "memeriksa":
      return null;
    case "terkirim":
      return null;
    case "disetujui":
      return record.subStatus === "sedang_mengirim"
        ? "sedang_mengirim"
        : "siap_dikirim";
    case "menunggu": {
      const nonKtp = record.evidences.filter((e) => e.kind !== "ktp");
      if (nonKtp.length === 0) return "menunggu_bukti";
      const laporan = record.reportDraft;
      const lastRun = record.runs[record.runs.length - 1];
      if (
        record.lastError &&
        (!lastRun || lastRun.status === "failed" || record.subStatus === "terhenti")
      ) {
        return "terhenti";
      }
      if (
        openHighQuestionCount(record, laporan) > 0 ||
        laporan.kelengkapan.siapGerbang1 !== true
      ) {
        return "menunggu_jawaban";
      }
      return "menunggu_persetujuan";
    }
  }
}

function buildBukti(record: IncidentRecord): BuktiUI[] {
  return record.evidences.map((ev) => {
    const isImageOrPdf =
      ev.mimeType.startsWith("image/") || ev.mimeType === "application/pdf";
    const thumbnailUrl =
      ev.kind !== "tautan" && isImageOrPdf
        ? `/api/incidents/${record.id}/evidence/${ev.id}/preview`
        : null;
    const duplicates = record.meta.evidenceDuplicates;
    const duplikatDari =
      duplicates &&
      typeof duplicates === "object" &&
      typeof (duplicates as Record<string, unknown>)[ev.id] === "string"
        ? String((duplicates as Record<string, unknown>)[ev.id])
        : undefined;
    return {
      id: ev.id,
      kind: ev.kind,
      fileName: ev.fileName ?? null,
      uploadedAt: ev.uploadedAt ?? null,
      ...(ev.extractionMode ? { extractionMode: ev.extractionMode } : {}),
      ...(typeof ev.ok === "boolean" ? { ok: ev.ok } : {}),
      ...(typeof ev.lineCount === "number" ? { lineCount: ev.lineCount } : {}),
      ukuranByte: ev.sizeBytes,
      mime: ev.mimeType,
      statusUnggah: ev.statusUnggah ?? "selesai",
      thumbnailUrl,
      diblur: ev.kind === "ktp" ? true : ev.diblur,
      ...(duplikatDari ? { duplikatDari } : {}),
      ...(ev.error ? { error: ev.error } : {}),
    };
  });
}

function questionJenis(q: QuestionRecord): JenisPertanyaan {
  if (q.options && q.options.length > 0) return "pilihan";
  if (q.field === "incident.occurredAt") return "tanggal";
  if (q.field === "incident.lossAmount") return "angka";
  return "teks";
}

function questionLangkah(field: string): 1 | 2 | 3 | 4 {
  if (field.startsWith("evidence") || field.startsWith("bukti")) return 1;
  return 2;
}

function buildPertanyaan(record: IncidentRecord): PertanyaanUI[] {
  const nonKtp = record.evidences.filter((e) => e.kind !== "ktp");
  if (nonKtp.length === 0 && record.runs.length === 0) return [];
  const questions = record.questions.filter((q) => q.status !== "antrean");
  // Batas tampilan: maksimal 3 pertanyaan prioritas tinggi berstatus terbuka.
  const openHighIds = new Set(
    questions
      .filter((q) => q.priority === "tinggi" && q.status === "terbuka")
      .slice(0, 3)
      .map((q) => q.id),
  );
  return questions
    .filter(
      (q) =>
        !(q.priority === "tinggi" && q.status === "terbuka") ||
        openHighIds.has(q.id),
    )
    .map((q) => ({
      id: q.id,
      field: q.field,
      question: q.question,
      reason: q.reason,
      priority: q.priority,
      ...(q.options ? { options: deepClone(q.options) } : {}),
      jenis: questionJenis(q),
      langkahTerkait: questionLangkah(q.field),
      status: q.status,
      jawaban: deepClone(q.jawaban),
      dijawabPada: q.dijawabPada,
    }));
}

function routeItemForDoc(
  record: IncidentRecord,
  doc: DocumentRecord,
  routePlan: ReturnType<typeof buildRoutePlan>,
) {
  const exact = routePlan.find(
    (r) => r.docType === doc.docType && r.judul === doc.judul,
  );
  if (exact) return exact;
  const byType = routePlan.find((r) => r.docType === doc.docType);
  if (byType) return byType;
  return {
    docType: doc.docType,
    judul: doc.judul,
    rekeningTujuan: doc.rekeningTujuan,
    deepLinkIasc: doc.docType === "form_iasc" ? IASC_LINK : undefined,
    selected: true,
  };
}

function sortDocsByRoute(
  docs: DocumentRecord[],
  routePlan: ReturnType<typeof buildRoutePlan>,
): DocumentRecord[] {
  const order = new Map<string, number>();
  routePlan.forEach((r, i) => order.set(`${r.docType}|${r.judul}`, i));
  return [...docs].sort((a, b) => {
    const ai = order.get(`${a.docType}|${a.judul}`) ?? 999;
    const bi = order.get(`${b.docType}|${b.judul}`) ?? 999;
    return ai - bi || a.judul.localeCompare(b.judul);
  });
}

const DOC_TYPE_ORDER: Record<DocumentRecord["docType"], number> = {
  form_iasc: 0,
  surat_bank: 1,
  aduan_cekrekening: 2,
};

function latestByGroup(docs: DocumentRecord[]): DocumentRecord[] {
  const map = new Map<string, DocumentRecord>();
  for (const d of docs) {
    const key = `${d.docType}|${d.judul}`;
    const prev = map.get(key);
    if (
      !prev ||
      d.version > prev.version ||
      (d.version === prev.version && d.renderedAt > prev.renderedAt)
    ) {
      map.set(key, d);
    }
  }
  return [...map.values()].sort(
    (a, b) =>
      DOC_TYPE_ORDER[a.docType] - DOC_TYPE_ORDER[b.docType] ||
      a.judul.localeCompare(b.judul),
  );
}

export function buildDokumen(
  record: IncidentRecord,
  gerbang2: Gerbang2UI,
  routePlan: ReturnType<typeof buildRoutePlan>,
): DokumenUI[] {
  const approvedActive =
    (record.status === "disetujui" || record.status === "terkirim") &&
    gerbang2.disetujui;
  const docs = record.documents ?? [];
  if (approvedActive) {
    const finals = sortDocsByRoute(
      latestByGroup(docs.filter((d) => d.watermark === "FINAL")),
      routePlan,
    );
    const approvedHashes = new Map(
      gerbang2.documentHashes.map((h) => [h.dokumenId, h.sha256]),
    );
    return finals.map((d) => {
      const draft = findDraftForDocument(docs, d);
      const hashMatches = approvedHashes.get(d.id) === d.sha256;
      const status: DokumenUI["status"] = hashMatches ? "final" : "usang";
      const routeItem = routeItemForDoc(record, d, routePlan);
      return {
        id: d.id,
        docType: d.docType,
        judul: d.judul,
        ...(d.rekeningTujuan ? { rekeningTujuan: d.rekeningTujuan } : {}),
        status,
        watermark: "FINAL",
        version: d.version,
        pratinjauUrl: `/api/incidents/${record.id}/documents/${
          draft?.id ?? d.id
        }/download?version=draft`,
        pdfFinalUrl:
          status === "final"
            ? `/api/incidents/${record.id}/documents/${d.id}/download?version=final`
            : null,
        pageCount: d.pageCount,
        sha256: d.sha256,
        renderedAt: d.renderedAt,
        ringkasanTigaPoin: d.ringkasanTigaPoin,
        teksWhatsapp: d.teksWhatsapp,
        ...(d.docType === "form_iasc"
          ? {
              deepLinkIasc:
                d.deepLinkIasc ?? routeItem.deepLinkIasc ?? IASC_LINK,
            }
          : {}),
      };
    });
  }
  const drafts = sortDocsByRoute(
    latestByGroup(docs.filter((d) => d.watermark === "DRAFT")),
    routePlan,
  );
  return drafts.map((d) => {
    const routeItem = routeItemForDoc(record, d, routePlan);
    const expectedHash = computeSnapshotHash(record, routeItem);
    const current = d.snapshotHash === expectedHash && d.status !== "draft";
    return {
      id: d.id,
      docType: d.docType,
      judul: d.judul,
      ...(d.rekeningTujuan ? { rekeningTujuan: d.rekeningTujuan } : {}),
      status: current ? "siap" : "usang",
      watermark: "DRAFT",
      version: d.version,
      pratinjauUrl: `/api/incidents/${record.id}/documents/${d.id}/download?version=draft`,
      pdfFinalUrl: null,
      pageCount: d.pageCount,
      sha256: d.sha256,
      renderedAt: d.renderedAt,
      ringkasanTigaPoin: d.ringkasanTigaPoin,
      teksWhatsapp: d.teksWhatsapp,
      ...(d.docType === "form_iasc"
        ? { deepLinkIasc: d.deepLinkIasc ?? routeItem.deepLinkIasc ?? IASC_LINK }
        : {}),
    };
  });
}

const STEP_TITLES: Record<number, string> = {
  1: "Kumpulkan bukti",
  2: "Susun kronologi",
  3: "Periksa lawan transaksi",
  4: "Pilih jalur laporan",
  5: "Rakit dokumen",
  6: "Berhenti untuk manusia",
};

function durationBetween(startIso: string | null | undefined, endIso: string | null | undefined): number | null {
  if (!startIso || !endIso) return null;
  const a = Date.parse(startIso);
  const b = Date.parse(endIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(0, b - a);
}

function stepStatus(
  step: AgentStepRecord,
  record: IncidentRecord,
): StatusLangkah {
  switch (step.status) {
    case "pending":
      return "menunggu";
    case "running":
      return "berjalan";
    case "failed":
      return "gagal";
    case "skipped":
      return "dilewati";
    case "completed": {
      if (
        step.stepNo === 1 &&
        record.evidences.some((e) => e.ok === false)
      ) {
        return "sebagian";
      }
      if (step.stepNo === 3 && record.temuan.statusRingkas === "sebagian") {
        return "sebagian";
      }
      return "selesai";
    }
  }
}

export function buildTimelineAgen(
  record: IncidentRecord,
  gerbang1: Gerbang1UI,
): EventAgen[] {
  const events: Array<{ seq: number; event: EventAgen }> = [];
  let seq = 0;
  const push = (event: EventAgen): void => {
    events.push({ seq: seq++, event });
  };

  // Langkah 0: unggah bukti
  if (record.evidences.length > 0) {
    const firstUpload = [...record.evidences]
      .map((e) => e.uploadedAt)
      .filter(Boolean)
      .sort()[0] ?? record.createdAt;
    push({
      id: "unggah-0",
      langkah: 0,
      jenis: "unggah",
      judul: "Unggah bukti",
      ringkasan: `${record.evidences.length} bukti diunggah`,
      status: "selesai",
      mulai: firstUpload,
      durasiMs: null,
    });
  }

  // Langkah 1..6 dari AgentStepRecord
  const steps = [...record.steps].sort((a, b) => {
    const byRun = a.runId.localeCompare(b.runId);
    return byRun || a.stepNo - b.stepNo;
  });
  for (const step of steps) {
    const run = record.runs.find((r) => r.id === step.runId);
    const toolCalls = record.toolCalls.filter(
      (tc) => tc.runId === run?.id && tc.stepNo === step.stepNo,
    );
    const tools = toolCalls.map((tc) => tc.tool);
    const starts = step.startedAt ?? run?.startedAt ?? record.createdAt;
    const dur = durationBetween(step.startedAt, step.finishedAt) ??
      durationBetween(run?.startedAt, run?.finishedAt);
    const status = stepStatus(step, record);
    push({
      id: `langkah-${step.runId}-${step.stepNo}`,
      langkah: step.stepNo,
      jenis: "langkah",
      judul: STEP_TITLES[step.stepNo] ?? `Langkah ${step.stepNo}`,
      ringkasan: step.summary ?? `Langkah ${step.stepNo}`,
      ...(tools.length > 0 ? { tool: tools } : {}),
      status,
      mulai: starts,
      durasiMs: dur,
      ...(status === "gagal" && step.summary ? { detail: step.summary } : {}),
    });
  }

  // Pertanyaan & jawaban
  const lastRun = record.runs[record.runs.length - 1];
  const askTime = lastRun?.finishedAt ?? lastRun?.startedAt ?? record.updatedAt;
  for (const q of record.questions) {
    const l = questionLangkah(q.field);
    const openHigh = q.priority === "tinggi" && q.status === "terbuka";
    push({
      id: `tanya-${q.id}`,
      langkah: l,
      jenis: "tanya",
      judul: "Pertanyaan balik",
      ringkasan: q.question,
      status: openHigh ? "menunggu" : "selesai",
      mulai: askTime,
      durasiMs: null,
      detail: `Field ${q.field} (prioritas ${q.priority})`,
    });
    if (q.status !== "terbuka") {
      push({
        id: `jawab-${q.id}`,
        langkah: l,
        jenis: "jawab",
        judul: q.status === "dilewati" ? "Pertanyaan dilewati" : "Jawaban diterima",
        ringkasan: `Field ${q.field}: ${q.status}`,
        status: "selesai",
        mulai: q.dijawabPada ?? askTime,
        durasiMs: null,
      });
    }
  }

  // Gerbang 1 lulus
  if (gerbang1.lulus) {
    push({
      id: "gerbang1",
      langkah: 7,
      jenis: "gerbang",
      judul: "Gerbang 1 lulus",
      ringkasan: "Fakta wajib lengkap; tidak ada pertanyaan tinggi terbuka",
      status: "selesai",
      mulai: lastRun?.finishedAt ?? record.timer.stoppedAt ?? record.updatedAt,
      durasiMs: null,
    });
  }

  // Gerbang 2 approval / revoke
  for (const appr of record.approvals) {
    if (appr.gate !== 2) continue;
    push({
      id: `gerbang2-${appr.id}-approve`,
      langkah: 7,
      jenis: "gerbang",
      judul: "Gerbang 2 disetujui",
      ringkasan: `${appr.documentHashes.length} dokumen final disetujui`,
      status: "selesai",
      mulai: appr.createdAt,
      durasiMs: null,
      detail: `Oleh ${anonymizeSessionRef(appr.actorSession)}`,
    });
    if (appr.revokedAt) {
      push({
        id: `gerbang2-${appr.id}-revoke`,
        langkah: 7,
        jenis: "gerbang",
        judul: "Persetujuan dicabut",
        ringkasan: appr.revokeReason ?? "Persetujuan dibatalkan",
        status: "dilewati",
        mulai: appr.revokedAt,
        durasiMs: null,
      });
    }
  }

  // Pengiriman
  const deliveryAttemptAt =
    typeof record.meta.deliveryAttemptAt === "string"
      ? record.meta.deliveryAttemptAt
      : record.updatedAt;
  for (const d of record.deliveries) {
    if (d.status === "sent") {
      push({
        id: `kirim-${d.id}`,
        langkah: 7,
        jenis: "kirim",
        judul: "Laporan dikirim",
        ringkasan: `Dikirim ke ${d.toAddresses.join(", ")} (${d.messageId ?? "tanpa messageId"})`,
        status: "selesai",
        mulai: d.sentAt ?? deliveryAttemptAt,
        durasiMs: null,
      });
    } else {
      push({
        id: `kirim-${d.id}`,
        langkah: 7,
        jenis: "kirim",
        judul: "Pengiriman gagal",
        ringkasan: d.error ?? "Pengiriman gagal",
        status: "gagal",
        mulai: deliveryAttemptAt,
        durasiMs: null,
        detail: d.error ?? undefined,
      });
    }
  }

  // Galat run
  for (const run of record.runs) {
    if (run.status !== "failed") continue;
    push({
      id: `galat-${run.id}`,
      langkah: 2,
      jenis: "galat",
      judul: "Agen gagal",
      ringkasan: run.error?.message ?? record.lastError?.message ?? "Run agen gagal",
      status: "gagal",
      mulai: run.finishedAt ?? run.createdAt,
      durasiMs: durationBetween(run.startedAt, run.finishedAt),
      detail: run.error?.message ?? record.lastError?.message,
    });
  }

  events.sort((a, b) => {
    const ta = Date.parse(a.event.mulai);
    const tb = Date.parse(b.event.mulai);
    if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return ta - tb;
    return a.seq - b.seq;
  });
  return events.map((e) => e.event);
}

function buildPengiriman(
  record: IncidentRecord,
  config: BelaConfig,
  dokumen: DokumenUI[],
  subStatus: SubStatus | null,
): PengirimanUI {
  const emailBank =
    typeof record.meta.deliveryEmail === "string" &&
    record.meta.deliveryEmail.trim()
      ? record.meta.deliveryEmail.trim()
      : config.demoBankEmail;
  const sent = [...record.deliveries]
    .filter((d) => d.status === "sent")
    .sort((a, b) => (a.sentAt ?? "").localeCompare(b.sentAt ?? ""));
  const sentDelivery = sent[sent.length - 1] ?? null;
  const lastDelivery =
    record.deliveries[record.deliveries.length - 1] ?? null;
  const followups = [...record.followups].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const lastFollowup = followups[followups.length - 1] ?? null;
  const followUpError =
    typeof record.meta.followUpError === "string"
      ? record.meta.followUpError
      : undefined;

  let status: PengirimanUI["status"] = "belum";
  let pesanId: string | null = null;
  let dikirimPada: string | null = null;
  let error: string | null = null;
  if (record.status === "terkirim" || sentDelivery) {
    status = "terkirim";
    pesanId = sentDelivery?.messageId ?? null;
    dikirimPada =
      sentDelivery?.sentAt ??
      (typeof record.meta.deliveredAt === "string"
        ? record.meta.deliveredAt
        : null);
  } else if (subStatus === "sedang_mengirim") {
    status = "mengirim";
  } else if (lastDelivery && lastDelivery.status === "failed") {
    status = "gagal";
    error =
      lastDelivery.error ??
      record.lastError?.message ??
      (typeof record.meta.lastDeliveryError === "string"
        ? record.meta.lastDeliveryError
        : "Pengiriman gagal");
  }

  const icsUrl = lastFollowup?.icsStorageKey
    ? `/api/incidents/${record.id}/follow-up.ics`
    : null;
  const followUpNote = lastFollowup
    ? lastFollowup.channel === "email_reminder"
      ? "Pengingat email belum dikirim otomatis; unduh berkas .ics untuk menambahkan ke kalender Anda."
      : "Berkas .ics tersedia untuk diunduh dan ditambahkan ke kalender Anda."
    : undefined;
  const followUp: PengirimanUI["followUp"] = lastFollowup
    ? {
        dijadwalkan: lastFollowup.status !== "cancelled",
        pada: lastFollowup.scheduledFor,
        channel: lastFollowup.channel,
        icsUrl,
        reminderEmailSent: false,
        ...(followUpNote ? { catatan: followUpNote } : {}),
        ...(followUpError ? { error: followUpError } : {}),
      }
    : {
        dijadwalkan: false,
        pada: null,
        ...(followUpError ? { error: followUpError } : {}),
      };

  return {
    status,
    emailBank,
    subjek: sentDelivery?.subject ?? buildDefaultSubject(record),
    lampiran: dokumen.map((d) => d.id),
    pesanId,
    dikirimPada,
    error,
    followUp,
  };
}

function buildTimer(record: IncidentRecord): TimerUI {
  const mulaiPada = record.timer.startedAt ?? null;
  const berhentiPada = record.timer.stoppedAt ?? null;
  const durasiMs =
    mulaiPada && berhentiPada ? durationBetween(mulaiPada, berhentiPada) : null;
  const deliveredAt =
    typeof record.meta.deliveredAt === "string"
      ? record.meta.deliveredAt
      : [...record.deliveries]
          .filter((d) => d.status === "sent")
          .map((d) => d.sentAt)
          .filter((v): v is string => typeof v === "string")
          .sort()
          .pop() ?? null;
  const totalSampaiTerkirimMs =
    mulaiPada && deliveredAt ? durationBetween(mulaiPada, deliveredAt) : null;
  return {
    mulaiPada,
    berhentiPada,
    durasiMs,
    ...(totalSampaiTerkirimMs !== null ? { totalSampaiTerkirimMs } : {}),
    targetMs: 300000,
  };
}

export function buildInsidenEnvelope(
  record: IncidentRecord,
  ctx: EnvelopeContext,
): InsidenEnvelope {
  const laporan = deepClone(record.reportDraft);
  laporan.incidentStatus = record.status;
  const routePlan =
    record.routePlan.length > 0 ? record.routePlan : buildRoutePlan(laporan);
  const gerbang1 = buildGerbang1(record, laporan);
  const gerbang2 = buildGerbang2(record);
  const dokumen = buildDokumen(record, gerbang2, routePlan);
  const subStatus = computeSubStatus(record);
  const modeDemoSintetis =
    ctx.config.repoDriver === "demo" ||
    ctx.config.toolMode !== "live" ||
    ctx.config.deliveryMode === "sandbox";
  return {
    id: record.id,
    status: record.status,
    subStatus,
    laporan,
    bukti: buildBukti(record),
    timelineAgen: buildTimelineAgen(record, gerbang1),
    temuan: deepClone(record.temuan),
    pertanyaan: buildPertanyaan(record),
    dokumen,
    gerbang: { gerbang1, gerbang2 },
    pengiriman: buildPengiriman(record, ctx.config, dokumen, subStatus),
    timer: buildTimer(record),
    consent: { diberikan: true, pada: record.consentAt },
    modeDemoSintetis,
    privasi: { hapusOtomatisPada: record.expiresAt, bisaDihapusSekarang: true },
    fakta: listReportFacts(laporan),
  };
}

export type { AuditEvent, EvidenceRecord };
