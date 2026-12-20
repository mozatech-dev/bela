/**
 * BELA — normalisasi respons API /api/incidents/:id ke view-model UI.
 * Toleran terhadap amplop `{ incident, report, ... }` maupun bentuk flat
 * `Insiden` (UX-FLOW §10.4), serta alias snake_case yang lazim.
 *
 * Tidak mengarang data: field yang tidak dikirim server dianggap kosong
 * (belum_ada) dan status/error diteruskan apa adanya.
 */

import type {
  BankTarget,
  ExtractedField,
  FieldOption,
  FieldSource,
  OpenQuestion,
  QuestionPriority,
  ReportDraft,
  ReportEvidence,
  ReportTimelineEntry,
  VerificationStatus,
} from "../contracts/report";
import { isToolName, type ToolName } from "../contracts/tools";
import type {
  BuktiUI,
  DokumenUI,
  EventAgen,
  GerbangUI,
  InsidenUI,
  JenisBuktiUI,
  JenisEventAgen,
  JenisPertanyaan,
  PengirimanUI,
  PertanyaanUI,
  StatusBukti,
  StatusDokumen,
  StatusInsiden,
  StatusKirim,
  StatusLangkah,
  StatusPertanyaan,
  SubStatus,
  TemuanLawanTransaksi,
  TimerUI,
} from "./types";
import { buatDraftKosong, fieldKosong } from "./draft";
import {
  FIELD_DEFS,
  ambilField,
  jenisPertanyaan,
  langkahTerkaitField,
  REQUIRED_PATHS,
} from "./mapping";
import { evaluasiGerbang1, pertanyaanTerbuka } from "./gate";

type Rec = Record<string, unknown>;

function isRec(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asStr(v: unknown): string | null {
  if (typeof v === "string") {
    const t = v.trim();
    return t.length > 0 ? v : null;
  }
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function asBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  return null;
}

function asStrArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.length > 0);
}

function pickStr(r: Rec, keys: string[]): string | null {
  for (const k of keys) {
    const v = asStr(r[k]);
    if (v !== null) return v;
  }
  return null;
}

function pickNum(r: Rec, keys: string[]): number | null {
  for (const k of keys) {
    const v = asNum(r[k]);
    if (v !== null) return v;
  }
  return null;
}

function pickBool(r: Rec, keys: string[]): boolean | null {
  for (const k of keys) {
    const v = asBool(r[k]);
    if (v !== null) return v;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Draft / field
// ---------------------------------------------------------------------------

const VERIFICATIONS: readonly VerificationStatus[] = [
  "belum_ada",
  "belum_diverifikasi",
  "terkonfirmasi",
  "dikoreksi",
  "konflik",
];

function normalisasiOptions(v: unknown): FieldOption[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: FieldOption[] = [];
  for (const item of v) {
    if (typeof item === "string" || typeof item === "number") {
      out.push(item);
    } else if (isRec(item)) {
      out.push({
        bank: asStr(item.bank) ?? "",
        accountNumber: asStr(item.accountNumber) ?? "",
        accountHolder: asStr(item.accountHolder),
      } as BankTarget);
    }
  }
  return out;
}

function normalisasiField<T = unknown>(input: unknown): ExtractedField<T> {
  if (!isRec(input)) return { ...fieldKosong<T>() };
  const rawValue = input.value === "" ? null : input.value;
  let verification: VerificationStatus = VERIFICATIONS.includes(input.verification as VerificationStatus)
    ? (input.verification as VerificationStatus)
    : rawValue === null || rawValue === undefined
      ? "belum_ada"
      : "belum_diverifikasi";
  if ((rawValue === null || rawValue === undefined) && verification !== "konflik") {
    verification = "belum_ada";
  }
  const value = rawValue === undefined ? null : rawValue;
  const confidence = value === null ? 0 : Math.max(0, Math.min(1, asNum(input.confidence) ?? 0));
  const sourceRaw = input.source;
  const source =
    sourceRaw === "screenshot_chat" ||
    sourceRaw === "bukti_transfer" ||
    sourceRaw === "mutasi" ||
    sourceRaw === "user_input"
      ? (sourceRaw as FieldSource)
      : null;
  const options = normalisasiOptions(input.options);
  const field: ExtractedField<unknown> = {
    value,
    raw: asStr(input.raw),
    confidence,
    source: value === null ? null : source,
    evidenceId: asStr(input.evidenceId) ?? asStr(input.evidence_id),
    evidenceIds: asStrArray(input.evidenceIds ?? input.evidence_ids),
    verification,
  };
  const warning = asStr(input.warning);
  if (warning) field.warning = warning;
  const note = asStr(input.note);
  if (note) field.note = note;
  if (options && options.length > 0) field.options = options;
  return field as ExtractedField<T>;
}

function normalisasiBankTargetsField(input: unknown): ExtractedField<BankTarget[]> {
  const base = normalisasiField<BankTarget[]>(input);
  if (base.value === null) {
    return { ...base, value: null };
  }
  const arr = Array.isArray(base.value) ? base.value : [];
  const targets: BankTarget[] = arr.filter(isRec).map((t) => {
    const rec = t as unknown as Record<string, unknown>;
    return {
      bank: asStr(rec.bank),
      accountNumber:
        asStr(rec.accountNumber) ??
        asStr(rec.account_number) ??
        (typeof rec.accountNumber === "number" ? String(rec.accountNumber) : null),
      accountHolder: asStr(rec.accountHolder) ?? asStr(rec.account_holder),
    };
  });
  const options = base.options?.map((o) => {
    if (isRec(o)) {
      const rec = o as Record<string, unknown>;
      return {
        bank: asStr(rec.bank) ?? "",
        accountNumber: asStr(rec.accountNumber) ?? asStr(rec.account_number) ?? "",
        accountHolder: asStr(rec.accountHolder) ?? asStr(rec.account_holder),
      } as BankTarget;
    }
    return o;
  });
  return {
    ...base,
    value: targets.length > 0 ? targets : null,
    verification: targets.length > 0 ? base.verification : base.verification === "konflik" ? "konflik" : "belum_ada",
    ...(options ? { options } : {}),
  } as ExtractedField<BankTarget[]>;
}

const JENIS_BUKTI: readonly JenisBuktiUI[] = [
  "screenshot_chat",
  "bukti_transfer",
  "mutasi",
  "tautan",
  "ktp",
  "lainnya",
];

function normalisasiEvidenceDraft(input: unknown): ReportEvidence[] {
  if (!Array.isArray(input)) return [];
  return input.map((item, i) => {
    const r = isRec(item) ? item : {};
    const kindRaw = r.kind;
    const kind: ReportEvidence["kind"] =
      kindRaw === "screenshot_chat" ||
      kindRaw === "bukti_transfer" ||
      kindRaw === "mutasi" ||
      kindRaw === "tautan"
        ? kindRaw
        : "screenshot_chat";
    const extractionMode = r.extractionMode ?? r.extraction_mode;
    return {
      id: pickStr(r, ["id", "evidenceId", "evidence_id"]) ?? `ev_${String(i + 1).padStart(2, "0")}`,
      kind,
      fileName: pickStr(r, ["fileName", "file_name", "name"]),
      uploadedAt: pickStr(r, ["uploadedAt", "uploaded_at", "createdAt"]),
      extractionMode:
        extractionMode === "vision_llm" ||
        extractionMode === "mock_vision" ||
        extractionMode === "fallback_deterministic" ||
        extractionMode === "gagal"
          ? extractionMode
          : "mock_vision",
      ok: pickBool(r, ["ok", "berhasil"]) ?? true,
      lineCount: pickNum(r, ["lineCount", "line_count"]) ?? 0,
    };
  });
}

function normalisasiTimelineKronologi(input: unknown): ReportTimelineEntry[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(isRec)
    .map((r) => {
      const source = r.source;
      return {
        at: asStr(r.at),
        label: asStr(r.label) ?? "",
        detail: asStr(r.detail) ?? "",
        source:
          source === "screenshot_chat" ||
          source === "bukti_transfer" ||
          source === "mutasi" ||
          source === "user_input"
            ? (source as FieldSource)
            : null,
        evidenceId: asStr(r.evidenceId) ?? asStr(r.evidence_id),
        confidence: Math.max(0, Math.min(1, asNum(r.confidence) ?? 0)),
      };
    });
}

function normalisasiOpenQuestions(input: unknown): OpenQuestion[] {
  if (!Array.isArray(input)) return [];
  return input.filter(isRec).map((r, i) => {
    const priority: QuestionPriority =
      r.priority === "tinggi" || r.priority === "sedang" || r.priority === "rendah"
        ? r.priority
        : "tinggi";
    const q: OpenQuestion = {
      id: pickStr(r, ["id"]) ?? `q_${String(i + 1).padStart(2, "0")}`,
      field: pickStr(r, ["field", "path", "fieldPath"]) ?? "",
      question: pickStr(r, ["question", "teks"]) ?? "",
      reason: pickStr(r, ["reason", "alasan"]) ?? "",
      priority,
    };
    const opts = normalisasiOptions(r.options);
    if (opts && opts.length > 0) q.options = opts;
    return q;
  });
}

function hitungKelengkapanFallback(
  draft: ReportDraft,
  questions: OpenQuestion[],
): ReportDraft["kelengkapan"] {
  const wajibTerisi: string[] = [];
  const wajibKosong: string[] = [];
  const wajibKonflik: string[] = [];
  let rendah = false;
  for (const path of REQUIRED_PATHS) {
    const f = ambilField(draft, path);
    if (f.verification === "konflik") {
      wajibKonflik.push(path);
    } else if (f.value === null || f.value === undefined) {
      wajibKosong.push(path);
    } else {
      wajibTerisi.push(path);
      if (
        f.verification === "belum_diverifikasi" &&
        f.confidence < 0.7
      ) {
        rendah = true;
      }
    }
  }
  const tinggiTerbuka = questions.some(
    (q) => q.priority === "tinggi" && pertanyaanTerbuka({ ...q, status: "terbuka" }),
  );
  const persen = (wajibTerisi.length / REQUIRED_PATHS.length) * 100;
  return {
    wajibTerisi,
    wajibKosong,
    wajibKonflik,
    persenWajib: Math.round(persen),
    siapGerbang1: wajibKosong.length === 0 && wajibKonflik.length === 0 && !tinggiTerbuka && !rendah,
  };
}

export function normalisasiDraft(
  input: unknown,
  caseId: string,
  createdAtFallback: string | null = null,
): ReportDraft {
  const base = buatDraftKosong(caseId, createdAtFallback);
  if (!isRec(input)) return base;
  const r = input;

  const createdAt = asStr(r.createdAt) ?? asStr(r.created_at) ?? base.createdAt;
  const status = r.incidentStatus;
  const incidentStatus: StatusInsiden =
    status === "menunggu" || status === "memeriksa" || status === "disetujui" || status === "terkirim"
      ? status
      : "menunggu";

  const victim = isRec(r.victim) ? r.victim : {};
  const inc = isRec(r.incident) ? r.incident : {};
  const counter = isRec(r.counterparty) ? r.counterparty : {};
  const extractionRaw = isRec(r.extraction) ? r.extraction : {};
  const extractionModeRaw = extractionRaw.mode;
  const extraction = {
    mode:
      extractionModeRaw === "vision_llm" ||
      extractionModeRaw === "mock_vision" ||
      extractionModeRaw === "fallback_deterministic" ||
      extractionModeRaw === "gagal"
        ? extractionModeRaw
        : base.extraction.mode,
    modesUsed: Array.isArray(extractionRaw.modesUsed)
      ? extractionRaw.modesUsed.filter(
          (m): m is "vision_llm" | "mock_vision" | "fallback_deterministic" =>
            m === "vision_llm" || m === "mock_vision" || m === "fallback_deterministic",
        )
      : [],
    tool: "vision.extract" as const,
    providerLabel: asStr(extractionRaw.providerLabel) ?? base.extraction.providerLabel,
    status:
      extractionRaw.status === "lengkap" ||
      extractionRaw.status === "sebagian" ||
      extractionRaw.status === "gagal"
        ? extractionRaw.status
        : base.extraction.status,
    attempts: Array.isArray(extractionRaw.attempts) ? extractionRaw.attempts : [],
    errors: asStrArray(extractionRaw.errors),
    warnings: asStrArray(extractionRaw.warnings),
  };

  const openQuestions = normalisasiOpenQuestions(r.openQuestions ?? r.open_questions ?? r.questions);
  const evidence = normalisasiEvidenceDraft(r.evidence);

  const draft: ReportDraft = {
    schemaVersion: "1.0",
    caseId: asStr(r.caseId) ?? asStr(r.case_id) ?? caseId,
    createdAt,
    sintetis: true,
    label: asStr(r.label) ?? base.label,
    incidentStatus,
    extraction,
    evidence,
    victim: {
      name: normalisasiField<string>(victim.name),
      phone: normalisasiField<string>(victim.phone),
      email: normalisasiField<string>(victim.email),
    },
    incident: {
      occurredAt: normalisasiField<string>(inc.occurredAt ?? inc.occurred_at),
      channel: normalisasiField<string>(inc.channel),
      modus: normalisasiField<string>(inc.modus),
      lossAmount: normalisasiField<number>(inc.lossAmount ?? inc.loss_amount),
      paymentMethod: normalisasiField<string>(inc.paymentMethod ?? inc.payment_method),
      referenceNumber: normalisasiField<string>(inc.referenceNumber ?? inc.reference_number),
      bankTargets: normalisasiBankTargetsField(inc.bankTargets ?? inc.bank_targets),
    },
    counterparty: {
      sellerName: normalisasiField<string>(counter.sellerName ?? counter.seller_name),
      platform: normalisasiField<string>(counter.platform),
      domains: asStrArray(counter.domains),
      urls: asStrArray(counter.urls),
      phones: asStrArray(counter.phones),
    },
    timeline: normalisasiTimelineKronologi(r.timeline),
    missingFields: asStrArray(r.missingFields ?? r.missing_fields),
    openQuestions,
    kelengkapan: base.kelengkapan,
  };

  // Perbaiki bankTargets.load: base fields that were absent become null; fix if value array is empty.
  if (draft.incident.bankTargets.verification === "belum_ada") {
    draft.incident.bankTargets.value = null;
  }

  const kelRaw = isRec(r.kelengkapan) ? r.kelengkapan : null;
  if (kelRaw) {
    const computed = hitungKelengkapanFallback(draft, openQuestions);
    draft.kelengkapan = {
      wajibTerisi: Array.isArray(kelRaw.wajibTerisi)
        ? asStrArray(kelRaw.wajibTerisi)
        : computed.wajibTerisi,
      wajibKosong: Array.isArray(kelRaw.wajibKosong)
        ? asStrArray(kelRaw.wajibKosong)
        : computed.wajibKosong,
      wajibKonflik: Array.isArray(kelRaw.wajibKonflik)
        ? asStrArray(kelRaw.wajibKonflik)
        : computed.wajibKonflik,
      persenWajib:
        asNum(kelRaw.persenWajib) ?? asNum(kelRaw.persen_wajib) ?? computed.persenWajib,
      siapGerbang1:
        asBool(kelRaw.siapGerbang1) ??
        asBool(kelRaw.siap_gerbang1) ??
        computed.siapGerbang1,
    };
  } else {
    draft.kelengkapan = hitungKelengkapanFallback(draft, openQuestions);
  }
  if (draft.missingFields.length === 0) {
    draft.missingFields = [...draft.kelengkapan.wajibKosong, ...draft.kelengkapan.wajibKonflik];
  }

  return draft;
}

// ---------------------------------------------------------------------------
// Bukti
// ---------------------------------------------------------------------------

const STATUS_BUKTI: readonly StatusBukti[] = [
  "mengunggah",
  "diproses",
  "selesai",
  "gagal",
  "duplikat",
];

function normalisasiStatusBukti(v: unknown, r: Rec): StatusBukti {
  const s = String(v ?? "").toLowerCase();
  if (["mengunggah", "uploading", "upload"].includes(s)) return "mengunggah";
  if (["diproses", "processing", "pending", "queued"].includes(s)) return "diproses";
  if (["gagal", "failed", "error"].includes(s)) return "gagal";
  if (["duplikat", "duplicate", "duplicated"].includes(s)) return "duplikat";
  if (["selesai", "done", "ok", "ready", "uploaded", "complete", "completed"].includes(s)) return "selesai";
  if (STATUS_BUKTI.includes(v as StatusBukti)) return v as StatusBukti;
  if (r.ok === false || r.extractionMode === "gagal" || r.extraction_mode === "gagal") return "gagal";
  if (r.ok === true) return "selesai";
  return "selesai";
}

function normalisasiBuktiItem(r: Rec, i: number): BuktiUI {
  const kindRaw = r.kind ?? r.jenis;
  const kind: JenisBuktiUI = JENIS_BUKTI.includes(kindRaw as JenisBuktiUI)
    ? (kindRaw as JenisBuktiUI)
    : "lainnya";
  const fileName = pickStr(r, ["fileName", "file_name", "name"]);
  const diblurRaw = pickBool(r, ["diblur", "blurred"]);
  return {
    id: pickStr(r, ["id", "evidenceId", "evidence_id"]) ?? `ev_${String(i + 1).padStart(2, "0")}`,
    kind,
    fileName,
    uploadedAt: pickStr(r, ["uploadedAt", "uploaded_at", "createdAt"]),
    ukuranByte: pickNum(r, ["ukuranByte", "sizeBytes", "size_bytes", "ukuran", "size"]) ?? 0,
    mime: pickStr(r, ["mime", "mimeType", "mime_type"]) ?? "",
    statusUnggah: normalisasiStatusBukti(r.statusUnggah ?? r.uploadStatus ?? r.status, r),
    thumbnailUrl: pickStr(r, ["thumbnailUrl", "thumbnail_url", "thumbnail", "pratinjauUrl"]),
    diblur: kind === "ktp" ? true : diblurRaw ?? false,
    extractionMode: pickStr(r, ["extractionMode", "extraction_mode"]) ?? undefined,
    ok: pickBool(r, ["ok"]) ?? undefined,
    lineCount: pickNum(r, ["lineCount", "line_count"]) ?? undefined,
    duplikatDari: pickStr(r, ["duplikatDari", "duplicateOf"]) ?? undefined,
    error: pickStr(r, ["error", "errorMessage"]) ?? undefined,
  };
}

function normalisasiBukti(inc: Rec, draft: ReportDraft): BuktiUI[] {
  const list: Rec[] = Array.isArray(inc.bukti)
    ? inc.bukti.filter(isRec)
    : Array.isArray(inc.buktiList)
      ? inc.buktiList.filter(isRec)
      : [];
  const fromDraft: BuktiUI[] = draft.evidence.map((e) => ({
    id: e.id,
    kind: e.kind as JenisBuktiUI,
    fileName: e.fileName,
    uploadedAt: e.uploadedAt,
    ukuranByte: 0,
    mime: "",
    statusUnggah: e.ok ? "selesai" : "gagal",
    thumbnailUrl: null,
    diblur: false,
    extractionMode: e.extractionMode,
    ok: e.ok,
    lineCount: e.lineCount,
  }));
  if (list.length === 0) return fromDraft;

  const map = new Map<string, BuktiUI>();
  for (const e of fromDraft) map.set(e.id, e);
  const order: string[] = [];
  for (let i = 0; i < list.length; i++) {
    const item = normalisasiBuktiItem(list[i], i);
    const existing = map.get(item.id);
    if (existing) {
      map.set(item.id, {
        ...existing,
        ...item,
        fileName: item.fileName ?? existing.fileName,
        uploadedAt: item.uploadedAt ?? existing.uploadedAt,
        ukuranByte: item.ukuranByte || existing.ukuranByte,
        mime: item.mime || existing.mime,
        extractionMode: item.extractionMode ?? existing.extractionMode,
        ok: item.ok ?? existing.ok,
        lineCount: item.lineCount ?? existing.lineCount,
        thumbnailUrl: item.thumbnailUrl ?? existing.thumbnailUrl,
        diblur: item.diblur || existing.diblur || item.kind === "ktp",
      });
    } else {
      map.set(item.id, item);
    }
    if (!order.includes(item.id)) order.push(item.id);
  }
  for (const e of fromDraft) {
    if (!order.includes(e.id)) order.push(e.id);
  }
  return order.map((id) => map.get(id)).filter((x): x is BuktiUI => !!x);
}

// ---------------------------------------------------------------------------
// Timeline agen
// ---------------------------------------------------------------------------

const EVENT_JENIS: readonly JenisEventAgen[] = [
  "unggah",
  "langkah",
  "tool",
  "tanya",
  "jawab",
  "gerbang",
  "kirim",
  "galat",
];

function normalisasiStatusLangkah(v: unknown, r: Rec): StatusLangkah {
  const s = String(v ?? "").toLowerCase();
  if (["selesai", "done", "completed", "complete", "success", "ok"].includes(s)) return "selesai";
  if (["berjalan", "running", "in_progress", "active", "processing"].includes(s)) return "berjalan";
  if (["sebagian", "partial", "partially_done"].includes(s)) return "sebagian";
  if (["gagal", "failed", "error"].includes(s)) return "gagal";
  if (["dilewati", "skipped", "skip"].includes(s)) return "dilewati";
  if (["menunggu", "pending", "waiting", "queued", "todo"].includes(s)) return "menunggu";
  if (r.finishedAt || r.finished_at) return "selesai";
  if (r.error) return "gagal";
  if (r.startedAt || r.started_at) return "berjalan";
  return "menunggu";
}

const JUDUL_LANGKAH_DEFAULT: Record<number, string> = {
  0: "Unggah bukti",
  1: "Kumpulkan bukti",
  2: "Susun kronologi",
  3: "Periksa lawan transaksi",
  4: "Pilih jalur laporan",
  5: "Rakit dokumen",
  6: "Berhenti untuk manusia",
  7: "Gerbang & pengiriman",
};

function normalisasiEventAgen(input: unknown, i: number): EventAgen {
  const r = isRec(input) ? input : {};
  const langkahRaw = pickNum(r, ["langkah", "stepNo", "step_no", "step"]);
  const langkah = langkahRaw !== null && Number.isInteger(langkahRaw) ? Math.max(0, Math.min(7, langkahRaw)) : 0;
  const jenisRaw = r.jenis;
  const jenis: JenisEventAgen = EVENT_JENIS.includes(jenisRaw as JenisEventAgen)
    ? (jenisRaw as JenisEventAgen)
    : langkah === 0
      ? "unggah"
      : langkah >= 1 && langkah <= 6
        ? "langkah"
        : "gerbang";
  const toolRaw = Array.isArray(r.tool) ? r.tool : Array.isArray(r.tools) ? r.tools : [];
  const tool = toolRaw.filter((t): t is ToolName => typeof t === "string" && isToolName(t));
  const mulai = pickStr(r, ["mulai", "startedAt", "started_at", "started", "createdAt"]);
  const selesai = pickStr(r, ["selesai", "finishedAt", "finished_at", "finished"]);
  let durasiMs = pickNum(r, ["durasiMs", "durationMs", "duration_ms"]);
  if (durasiMs === null && mulai && selesai) {
    const a = Date.parse(mulai);
    const b = Date.parse(selesai);
    if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) durasiMs = b - a;
  }
  const ev: EventAgen = {
    id: pickStr(r, ["id"]) ?? `ag_${i + 1}`,
    langkah,
    jenis,
    judul: pickStr(r, ["judul", "name", "title"]) ?? JUDUL_LANGKAH_DEFAULT[langkah] ?? "Langkah agen",
    ringkasan: pickStr(r, ["ringkasan", "summary", "description"]) ?? "",
    status: normalisasiStatusLangkah(r.status ?? r.state, r),
    mulai,
    durasiMs,
  };
  if (tool.length > 0) ev.tool = tool;
  const termasuk = pickBool(r, ["termasukWaktuTungguJawaban", "termasuk_waktu_tunggu_jawaban"]);
  if (termasuk !== null) ev.termasukWaktuTungguJawaban = termasuk;
  const detail = pickStr(r, ["detail", "error", "errorMessage", "note"]);
  if (detail) ev.detail = detail;
  return ev;
}

function normalisasiTimelineAgen(inc: Rec): EventAgen[] {
  const candidates = [
    inc.timelineAgen,
    inc.timeline_agen,
    inc.agentSteps,
    inc.agent_steps,
    inc.steps,
    inc.events,
  ];
  const list = candidates.find((c): c is unknown[] => Array.isArray(c));
  if (!list) return [];
  return list
    .filter(isRec)
    .map((r, i) => normalisasiEventAgen(r, i))
    .sort((a, b) => {
      const ta = a.mulai ? Date.parse(a.mulai) : NaN;
      const tb = b.mulai ? Date.parse(b.mulai) : NaN;
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return ta - tb;
    });
}

// ---------------------------------------------------------------------------
// Temuan
// ---------------------------------------------------------------------------

function normalisasiTemuan(input: unknown): TemuanLawanTransaksi | null {
  if (!isRec(input)) return null;
  const r = input;
  const domRaw = isRec(r.domain) ? r.domain : isRec(r.domains) ? r.domains : null;
  const wrRaw = isRec(r.webRisk)
    ? r.webRisk
    : isRec(r.webrisk)
      ? r.webrisk
      : isRec(r.web_risk)
        ? r.web_risk
        : null;
  const lapRaw = isRec(r.laporanRekening)
    ? r.laporanRekening
    : isRec(r.laporan_rekening)
      ? r.laporan_rekening
      : isRec(r.laporan) && !Array.isArray(r.laporan)
        ? r.laporan
        : null;
  if (!domRaw && !wrRaw && !lapRaw) return null;

  const temuan: TemuanLawanTransaksi = {
    statusRingkas:
      r.statusRingkas === "lengkap" || r.statusRingkas === "sebagian" || r.statusRingkas === "gagal"
        ? r.statusRingkas
        : "sebagian",
  };

  if (domRaw) {
    const nilai = pickStr(domRaw, ["nilai", "domain"]) ?? "";
    const umur = pickNum(domRaw, ["umurHari", "ageDays", "age_days"]);
    const statusRaw = domRaw.status;
    const gagal =
      statusRaw === "tidak_tersedia" ||
      statusRaw === "unavailable" ||
      domRaw.error === "unavailable" ||
      domRaw.error === "not_found";
    temuan.domain = {
      nilai,
      umurHari: umur,
      status: gagal ? "tidak_tersedia" : "ok",
      sumber: pickStr(domRaw, ["sumber", "source"]) ?? "rdap.lookup",
      catatan: pickStr(domRaw, ["catatan", "note", "error"]) ?? undefined,
      ...(pickStr(domRaw, ["modeUsed", "mode_used", "mode"])
        ? { modeUsed: pickStr(domRaw, ["modeUsed", "mode_used", "mode"])! }
        : {}),
      ...(typeof domRaw.fallback === "boolean" ? { fallback: domRaw.fallback } : {}),
      ...(pickStr(domRaw, ["warning", "peringatan"])
        ? { warning: pickStr(domRaw, ["warning", "peringatan"])! }
        : {}),
    };
  }
  if (wrRaw) {
    const v = String(wrRaw.tingkat ?? wrRaw.verdict ?? "").toLowerCase();
    let tingkat: TemuanLawanTemuanWR = "tidak_tersedia";
    if (v === "tidak_ada_temuan" || v === "safe" || v === "clean") tingkat = "tidak_ada_temuan";
    else if (v === "ada_temuan" || v === "suspicious" || v === "malicious") tingkat = "ada_temuan";
    else tingkat = "tidak_tersedia";
    temuan.webRisk = {
      tingkat,
      detail: pickStr(wrRaw, ["detail", "catatan", "note", "error"]) ?? undefined,
      sumber: pickStr(wrRaw, ["sumber", "source"]) ?? "webrisk.lookup",
      ...(pickStr(wrRaw, ["modeUsed", "mode_used", "mode"])
        ? { modeUsed: pickStr(wrRaw, ["modeUsed", "mode_used", "mode"])! }
        : {}),
      ...(typeof wrRaw.fallback === "boolean" ? { fallback: wrRaw.fallback } : {}),
      ...(pickStr(wrRaw, ["warning", "peringatan"])
        ? { warning: pickStr(wrRaw, ["warning", "peringatan"])! }
        : {}),
    };
  }
  if (lapRaw) {
    let jumlah = pickNum(lapRaw, ["jumlahCocok", "jumlah_cocok", "reportCount", "count"]);
    if (jumlah === null && Array.isArray(lapRaw.matches)) jumlah = lapRaw.matches.length;
    const statusUnavailable =
      lapRaw.status === "unavailable" || lapRaw.status === "tidak_tersedia" || lapRaw.error;
    if (statusUnavailable) jumlah = null;
    temuan.laporanRekening = {
      jumlahCocok: jumlah,
      sumber: pickStr(lapRaw, ["sumber", "source"]) ?? "laporan.search",
      catatan:
        pickStr(lapRaw, ["catatan", "note", "disclaimer"]) ??
        "Basis data laporan sintetis — temuan adalah indikasi, bukan putusan hukum.",
      ...(pickStr(lapRaw, ["modeUsed", "mode_used", "mode"])
        ? { modeUsed: pickStr(lapRaw, ["modeUsed", "mode_used", "mode"])! }
        : {}),
      ...(typeof lapRaw.fallback === "boolean" ? { fallback: lapRaw.fallback } : {}),
      ...(pickStr(lapRaw, ["warning", "peringatan"])
        ? { warning: pickStr(lapRaw, ["warning", "peringatan"])! }
        : {}),
    };
  }
  return temuan;
}
type TemuanLawanTemuanWR = "tidak_ada_temuan" | "ada_temuan" | "tidak_tersedia";

// ---------------------------------------------------------------------------
// Pertanyaan
// ---------------------------------------------------------------------------

function normalisasiPertanyaan(
  inc: Rec,
  draft: ReportDraft,
): PertanyaanUI[] {
  const listRaw: unknown[] | null = Array.isArray(inc.pertanyaan)
    ? inc.pertanyaan
    : Array.isArray(inc.questions)
      ? inc.questions
      : Array.isArray(inc.openQuestions)
        ? inc.openQuestions
        : null;
  if (listRaw === null) {
    return draft.openQuestions.map((q) => {
      const jenis: JenisPertanyaan = jenisPertanyaan(q);
      return {
        ...q,
        jenis,
        langkahTerkait: langkahTerkaitField(q.field),
        status: "terbuka",
        jawaban: null,
        dijawabPada: null,
      } satisfies PertanyaanUI;
    });
  }
  if (listRaw.length === 0) return [];
  const sourceList = listRaw;
  return sourceList.filter(isRec).map((r, i) => {
    const options = normalisasiOptions(r.options);
    const field = pickStr(r, ["field", "path", "fieldPath"]) ?? "";
    const question = pickStr(r, ["question", "teks"])
      ?? (pickStr(r, ["judul", "title"]) ?? "");
    const baseOpen: OpenQuestion = {
      id: pickStr(r, ["id", "questionId"]) ?? `q_${String(i + 1).padStart(2, "0")}`,
      field,
      question,
      reason: pickStr(r, ["reason", "alasan"]) ?? "",
      priority:
        r.priority === "tinggi" || r.priority === "sedang" || r.priority === "rendah"
          ? r.priority
          : "tinggi",
      ...(options && options.length > 0 ? { options } : {}),
    };
    const jenisRaw = r.jenis ?? r.type;
    let jenis: JenisPertanyaan;
    if (
      jenisRaw === "pilihan" ||
      jenisRaw === "teks" ||
      jenisRaw === "angka" ||
      jenisRaw === "tanggal" ||
      jenisRaw === "unggah"
    ) {
      jenis = jenisRaw;
    } else {
      jenis = jenisPertanyaan(baseOpen);
    }
    const jawabanRaw = r.jawaban ?? r.answer ?? r.answerValue ?? r.answer_value ?? null;
    const statusRaw = String(r.status ?? "").toLowerCase();
    let status: StatusPertanyaan;
    if (["dijawab", "answered", "closed"].includes(statusRaw)) status = "dijawab";
    else if (["dilewati", "skipped"].includes(statusRaw)) status = "dilewati";
    else if (["terbuka", "open", "pending", ""].includes(statusRaw)) {
      status = jawabanRaw !== null && jawabanRaw !== undefined ? "dijawab" : "terbuka";
    } else status = "terbuka";
    if (status !== "dijawab" && jawabanRaw !== null && jawabanRaw !== undefined) status = "dijawab";
    return {
      ...baseOpen,
      jenis,
      langkahTerkait: pickNum(r, ["langkahTerkait", "langkah_terkait"]) ?? langkahTerkaitField(field),
      status,
      jawaban:
        typeof jawabanRaw === "string" ||
        typeof jawabanRaw === "number" ||
        (isRec(jawabanRaw) && typeof jawabanRaw.buktiId === "string")
          ? (jawabanRaw as string | number | { buktiId: string })
          : null,
      dijawabPada: pickStr(r, ["dijawabPada", "answeredAt", "dijawab_pada"]),
    };
  });
}

// ---------------------------------------------------------------------------
// Dokumen
// ---------------------------------------------------------------------------

const DOCTYPE_VALID = new Set(["form_iasc", "surat_bank", "aduan_cekrekening", "draft_lp"]);

function labelDocDefault(docType: string, rekening: string | null): string {
  if (docType === "form_iasc") {
    return rekening ? `Form IASC — Rekening ${rekening}` : "Form IASC";
  }
  if (docType === "surat_bank") return "Surat pengaduan bank";
  if (docType === "aduan_cekrekening") return "Aduan CekRekening";
  return "Draf laporan";
}

function normalisasiStatusDokumen(v: unknown, watermark: "DRAFT" | "FINAL"): StatusDokumen {
  const s = String(v ?? "").toLowerCase();
  if (s === "belum_ada" || s === "missing" || s === "pending") return "belum_ada";
  if (s === "draft" || s === "draf") return "draft";
  if (s === "siap" || s === "ready" || s === "rendered") return "siap";
  if (s === "usang" || s === "stale" || s === "outdated") return "usang";
  if (s === "final" || s === "locked") return "final";
  return watermark === "FINAL" ? "final" : "siap";
}

function normalisasiDokumenItem(r: Rec, i: number): DokumenUI {
  const docTypeRaw = pickStr(r, ["docType", "doc_type", "type"]) ?? "draft_lp";
  const docType = DOCTYPE_VALID.has(docTypeRaw) ? docTypeRaw : "draft_lp";
  const watermarkRaw = String(r.watermark ?? "").toUpperCase();
  const statusRawStr = String(r.status ?? "").toLowerCase();
  const watermark: "DRAFT" | "FINAL" =
    watermarkRaw === "FINAL" || statusRawStr === "final" ? "FINAL" : "DRAFT";
  const rekeningTujuan = pickStr(r, ["rekeningTujuan", "rekening_tujuan", "rekening", "account"]);
  const ringkasanRaw =
    r.ringkasanTigaPoin ?? r.ringkasan_tiga_poin ?? r.ringkasan ?? r.summaryPoints ?? r.summary;
  const ringkasan = Array.isArray(ringkasanRaw)
    ? ringkasanRaw.filter((x): x is string => typeof x === "string")
    : [];
  const doc: DokumenUI = {
    id: pickStr(r, ["id", "documentId", "document_id", "docId"]) ?? `doc_${i + 1}`,
    docType: docType as DokumenUI["docType"],
    judul: pickStr(r, ["judul", "title", "name"]) ?? labelDocDefault(docType, rekeningTujuan),
    status: normalisasiStatusDokumen(r.status, watermark),
    watermark,
    version: pickNum(r, ["version", "versi"]) ?? 1,
    pratinjauUrl: pickStr(r, ["pratinjauUrl", "previewUrl", "preview_url"]),
    pdfFinalUrl: pickStr(r, ["pdfFinalUrl", "finalUrl", "final_url"]),
    pageCount: pickNum(r, ["pageCount", "page_count", "pages"]),
    sha256: pickStr(r, ["sha256", "hash", "sha"]),
    renderedAt: pickStr(r, ["renderedAt", "rendered_at", "createdAt", "created_at"]),
    ringkasanTigaPoin: ringkasan,
    teksWhatsapp: pickStr(r, ["teksWhatsapp", "teksWhatsApp", "teks_whatsapp", "whatsappText"]),
  };
  if (rekeningTujuan) doc.rekeningTujuan = rekeningTujuan;
  const deep = pickStr(r, ["deepLinkIasc", "deepLink", "iascUrl", "iasc_url"]);
  if (deep) doc.deepLinkIasc = deep;
  const deepCek = pickStr(r, ["deepLinkCekrekening", "cekrekeningUrl", "cekrekening_url"]);
  if (deepCek) doc.deepLinkCekrekening = deepCek;
  const err = pickStr(r, ["error", "errorMessage"]);
  if (err) doc.error = err;
  return doc;
}

function normalisasiDokumen(inc: Rec): DokumenUI[] {
  const list = inc.dokumen ?? inc.documents ?? inc.docs;
  if (!Array.isArray(list)) return [];
  return list.filter(isRec).map((r, i) => normalisasiDokumenItem(r, i));
}

// ---------------------------------------------------------------------------
// Gerbang, pengiriman, timer, consent, privasi
// ---------------------------------------------------------------------------

function normalisasiGerbang2(inc: Rec, status: StatusInsiden): GerbangUI["gerbang2"] {
  const gerbang = isRec(inc.gerbang) ? inc.gerbang : {};
  let g2: Rec | null = isRec(gerbang.gerbang2)
    ? gerbang.gerbang2
    : isRec(inc.gerbang2)
      ? inc.gerbang2
      : isRec(inc.approval)
        ? inc.approval
        : isRec(inc.persetujuan)
          ? inc.persetujuan
          : null;
  if (!g2 && Array.isArray(inc.approvals)) {
    const active = inc.approvals.filter(isRec).filter((a) => !a.revokedAt && !a.revoked_at && !a.dicabut);
    if (active.length > 0) g2 = active[active.length - 1];
  }
  const disetujuiRaw = g2 ? pickBool(g2, ["disetujui", "approved", "active"]) : null;
  const revoked = g2 ? pickBool(g2, ["dicabut", "revoked"]) : null;
  const revokedAt = g2 ? pickStr(g2, ["revokedAt", "revoked_at"]) : null;
  let disetujui = disetujuiRaw ?? null;
  if (disetujui === null) {
    disetujui = status === "disetujui" || status === "terkirim";
  }
  if (revoked === true || revokedAt) disetujui = false;
  const hashesRaw = g2 ? g2.documentHashes ?? g2.document_hashes ?? g2.document_hashes_list : [];
  const documentHashes = Array.isArray(hashesRaw)
    ? hashesRaw.map((h) => {
        if (typeof h === "string") return { dokumenId: "", version: 0, sha256: h };
        if (isRec(h)) {
          return {
            dokumenId: pickStr(h, ["dokumenId", "documentId", "document_id", "id"]) ?? "",
            version: pickNum(h, ["version", "versi"]) ?? 0,
            sha256: pickStr(h, ["sha256", "hash", "sha"]) ?? "",
          };
        }
        return { dokumenId: "", version: 0, sha256: "" };
      })
    : [];
  return {
    disetujui,
    pada: g2 ? pickStr(g2, ["pada", "approvedAt", "approved_at", "createdAt", "created_at"]) : null,
    olehSesi: g2 ? pickStr(g2, ["olehSesi", "actorSession", "actor_session", "actor", "actorId"]) : null,
    documentHashes,
    factsSnapshotHash: g2
      ? pickStr(g2, ["factsSnapshotHash", "facts_snapshot_hash", "snapshotHash", "snapshot_hash"])
      : null,
  };
}

function normalisasiPengiriman(inc: Rec, status: StatusInsiden): PengirimanUI {
  const raw = isRec(inc.pengiriman)
    ? inc.pengiriman
    : isRec(inc.delivery)
      ? inc.delivery
      : isRec(inc.pengiriman_email)
        ? inc.pengiriman_email
        : {};
  const statusRaw = String(raw.status ?? "").toLowerCase();
  let statusKirim: StatusKirim = "belum";
  if (["terkirim", "sent", "delivered", "success"].includes(statusRaw)) statusKirim = "terkirim";
  else if (["gagal", "failed", "error"].includes(statusRaw)) statusKirim = "gagal";
  else if (["mengirim", "sending", "processing"].includes(statusRaw)) statusKirim = "mengirim";
  else if (["belum", "pending", "idle", ""].includes(statusRaw)) {
    if (status === "terkirim") statusKirim = "terkirim";
    else if (pickStr(raw, ["error", "lastError", "last_error"])) statusKirim = "gagal";
  }
  const emailRaw = raw.emailBank ?? raw.email_bank ?? raw.to ?? raw.to_addresses ?? raw.toAddresses;
  let emailBank: string | null = null;
  if (typeof emailRaw === "string") emailBank = asStr(emailRaw);
  else if (Array.isArray(emailRaw)) {
    const first = emailRaw.find((x) => typeof x === "string" && x.length > 0);
    if (typeof first === "string") emailBank = first;
  }
  const lampiranRaw = raw.lampiran ?? raw.attachments ?? raw.documentIds ?? raw.document_ids;
  const lampiran: string[] = Array.isArray(lampiranRaw)
    ? lampiranRaw
        .map((x) => {
          if (typeof x === "string") return x;
          if (isRec(x)) return pickStr(x, ["dokumenId", "documentId", "document_id", "id"]) ?? "";
          return "";
        })
        .filter((x) => x.length > 0)
    : [];
  const fuRaw = isRec(raw.followUp)
    ? raw.followUp
    : isRec(raw.followup)
      ? raw.followup
      : isRec(inc.followUp)
        ? inc.followUp
        : isRec(inc.followup)
          ? inc.followup
          : {};
  const fuScheduledRaw = fuRaw.dijadwalkan ?? fuRaw.scheduled ?? fuRaw.dijadwalkanPada;
  const dijadwalkan =
    typeof fuScheduledRaw === "boolean"
      ? fuScheduledRaw
      : fuRaw.status === "scheduled" || !!fuRaw.pada || !!fuRaw.scheduledFor;
  return {
    status: statusKirim,
    emailBank,
    subjek: pickStr(raw, ["subjek", "subject"]),
    lampiran,
    pesanId: pickStr(raw, ["pesanId", "pesan_id", "messageId", "message_id"]),
    dikirimPada: pickStr(raw, ["dikirimPada", "dikirim_pada", "sentAt", "sent_at"]),
    error: pickStr(raw, ["error", "lastError", "last_error"]),
    followUp: {
      dijadwalkan,
      pada: pickStr(fuRaw, ["pada", "scheduledFor", "scheduled_for", "at", "tanggal"]),
      ...(pickStr(fuRaw, ["error", "pesanError"]) ? { error: pickStr(fuRaw, ["error", "pesanError"]) ?? undefined } : {}),
      ...(pickStr(fuRaw, ["channel", "kanal"])
        ? { channel: pickStr(fuRaw, ["channel", "kanal"]) as "email_reminder" | "ics_download" }
        : {}),
      ...("icsUrl" in fuRaw || "ics_url" in fuRaw
        ? { icsUrl: pickStr(fuRaw, ["icsUrl", "ics_url", "url"]) }
        : {}),
      ...(typeof fuRaw.reminderEmailSent === "boolean"
        ? { reminderEmailSent: fuRaw.reminderEmailSent }
        : {}),
      ...(pickStr(fuRaw, ["catatan", "note"])
        ? { catatan: pickStr(fuRaw, ["catatan", "note"]) ?? undefined }
        : {}),
    },
  };
}

function normalisasiTimer(
  inc: Rec,
  status: StatusInsiden,
  bukti: BuktiUI[],
  docs: DokumenUI[],
  pengiriman: PengirimanUI,
): TimerUI {
  const raw = isRec(inc.timer) ? inc.timer : {};
  const serverStart = pickStr(raw, ["mulaiPada", "mulai_pada", "startedAt", "started_at", "startAt"]);
  const serverStop = pickStr(raw, ["berhentiPada", "berhenti_pada", "stoppedAt", "stopped_at", "endAt"]);
  const serverDurasi = pickNum(raw, ["durasiMs", "durasi_ms", "durationMs", "duration_ms"]);
  const serverTotal = pickNum(raw, ["totalSampaiTerkirimMs", "total_sampai_terkirim_ms", "totalMs"]);
  const targetMs = pickNum(raw, ["targetMs", "target_ms"]) ?? 300000;

  const buktiTimes = bukti
    .map((b) => (b.uploadedAt ? Date.parse(b.uploadedAt) : NaN))
    .filter((t) => !Number.isNaN(t));
  const derivedStartMs = buktiTimes.length > 0 ? Math.min(...buktiTimes) : null;
  const derivedStart = derivedStartMs !== null ? new Date(derivedStartMs).toISOString() : null;
  const mulaiPada = serverStart ?? derivedStart;

  const docsSiap =
    docs.length > 0 &&
    docs.every((d) => !d.error && (d.status === "siap" || d.status === "draft" || d.status === "final"));
  let derivedStop: string | null = null;
  if (docsSiap) {
    const renderedTimes = docs
      .map((d) => (d.renderedAt ? Date.parse(d.renderedAt) : NaN))
      .filter((t) => !Number.isNaN(t));
    if (renderedTimes.length > 0) {
      derivedStop = new Date(Math.max(...renderedTimes)).toISOString();
    } else if (docs[0]?.renderedAt === null) {
      derivedStop = null;
    }
  }
  const berhentiPada =
    serverStop ??
    (status === "menunggu" || status === "disetujui" || status === "terkirim" ? derivedStop : null);

  let durasiMs = serverDurasi;
  if (durasiMs === null && mulaiPada && berhentiPada) {
    const a = Date.parse(mulaiPada);
    const b = Date.parse(berhentiPada);
    if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) durasiMs = b - a;
  }
  let totalSampaiTerkirimMs = serverTotal;
  if (totalSampaiTerkirimMs === null && mulaiPada && pengiriman.dikirimPada) {
    const a = Date.parse(mulaiPada);
    const b = Date.parse(pengiriman.dikirimPada);
    if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) totalSampaiTerkirimMs = b - a;
  }
  const sumber: TimerUI["sumber"] =
    serverStart || serverStop || serverDurasi !== null
      ? "server"
      : derivedStart || derivedStop
        ? "turunan"
        : "belum";
  return {
    mulaiPada,
    berhentiPada,
    durasiMs,
    totalSampaiTerkirimMs,
    targetMs,
    sumber,
  };
}

function deriveSubStatus(
  status: StatusInsiden,
  bukti: BuktiUI[],
  pertanyaan: PertanyaanUI[],
  docs: DokumenUI[],
  timeline: EventAgen[],
  pengiriman: PengirimanUI,
  draft: ReportDraft,
): SubStatus | null {
  const pendingQ = pertanyaan.filter((q) => pertanyaanTerbuka(q)).length;
  const docsReady =
    docs.length > 0 && docs.every((d) => d.status === "siap" || d.status === "draft" || d.status === "final");
  if (status === "menunggu") {
    if (pendingQ > 0) return "menunggu_jawaban";
    if (docsReady) return "menunggu_persetujuan";
    if (timeline.some((e) => e.status === "gagal")) return "terhenti";
    if (bukti.length === 0 && draft.evidence.length === 0) return "menunggu_bukti";
    return "menunggu_bukti";
  }
  if (status === "disetujui") {
    return pengiriman.status === "mengirim" ? "sedang_mengirim" : "siap_dikirim";
  }
  return null;
}

const SUBS: readonly SubStatus[] = [
  "menunggu_bukti",
  "menunggu_jawaban",
  "menunggu_persetujuan",
  "terhenti",
  "siap_dikirim",
  "sedang_mengirim",
];

// ---------------------------------------------------------------------------
// Fact IDs untuk PATCH /facts/:factId
// ---------------------------------------------------------------------------

function kumpulkanFakta(inc: Rec, rawRoot: unknown, out: Record<string, string>): void {
  const lists: unknown[][] = [];
  for (const key of ["fakta", "facts", "fields", "fieldList"]) {
    if (Array.isArray(inc[key])) lists.push(inc[key] as unknown[]);
  }
  if (isRec(inc.laporan) && Array.isArray(inc.laporan.fakta)) {
    lists.push(inc.laporan.fakta as unknown[]);
  }
  for (const arr of lists) {
    for (const item of arr) {
      if (!isRec(item)) continue;
      const path = pickStr(item, ["path", "field", "fieldPath", "field_path"]);
      const id = pickStr(item, ["factId", "fact_id", "id"]);
      if (path && id) out[path] = id;
    }
  }
  // Telusuri objek bersarang yang punya path + id/factId (seperti smoke test QA).
  const walk = (v: unknown, depth: number): void => {
    if (depth > 4 || v === null || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1);
      return;
    }
    const r = v as Rec;
    const path = pickStr(r, ["path", "field", "fieldPath", "field_path"]);
    const id = pickStr(r, ["factId", "fact_id", "id"]);
    if (path && id && (r.factId || r.fact_id || path.includes("."))) {
      if (!out[path]) out[path] = id;
    }
    for (const val of Object.values(r)) walk(val, depth + 1);
  };
  walk(rawRoot, 0);
}

// ---------------------------------------------------------------------------
// API utama
// ---------------------------------------------------------------------------

function looksLikeDraftObject(o: unknown): boolean {
  if (!isRec(o)) return false;
  if (isRec(o.victim) || isRec(o.kelengkapan) || isRec(o.counterparty)) return true;
  if (isRec(o.incident) && !("status" in o.incident) && ("occurredAt" in o.incident || "lossAmount" in o.incident || "bankTargets" in o.incident)) {
    return true;
  }
  return false;
}

function unwrapEnvelope(raw: unknown): Rec {
  let r: unknown = raw;
  if (isRec(r) && isRec(r.data) && !looksLikeDraftObject(r) && !("status" in r) && !("laporan" in r) && !("report" in r)) {
    r = r.data;
  }
  return isRec(r) ? r : {};
}

export function normalisasiInsidenResponse(rawInput: unknown, fallbackId = ""): InsidenUI {
  const root = unwrapEnvelope(rawInput);
  const rootDraftLike = looksLikeDraftObject(root);
  let inc: Rec = root;
  if (!rootDraftLike && isRec(root.incident)) {
    const inner = root.incident;
    const innerEnvelopeLike =
      "status" in inner ||
      "laporan" in inner ||
      "report" in inner ||
      "dokumen" in inner ||
      "documents" in inner ||
      "timer" in inner ||
      "id" in inner;
    if (innerEnvelopeLike && !looksLikeDraftObject(inner)) {
      inc = { ...root, ...inner };
    }
  }

  const id =
    pickStr(inc, ["id", "incidentId", "incident_id"]) ??
    pickStr(root, ["id", "incidentId", "incident_id"]) ??
    fallbackId;

  const statusRaw = inc.status ?? (isRec(inc.incident) ? (inc.incident as Rec).status : null);
  const draftCandidate =
    (isRec(inc.laporan) ? inc.laporan : null) ??
    (isRec(inc.report) ? inc.report : null) ??
    (isRec(inc.laporanDraft) ? inc.laporanDraft : null) ??
    (isRec(inc.draft) ? inc.draft : null) ??
    (isRec(root.report) ? root.report : null) ??
    (rootDraftLike ? root : null);

  const draftRawStatus = isRec(draftCandidate) ? draftCandidate.incidentStatus : null;
  const status: StatusInsiden =
    statusRaw === "menunggu" ||
    statusRaw === "memeriksa" ||
    statusRaw === "disetujui" ||
    statusRaw === "terkirim"
      ? statusRaw
      : draftRawStatus === "menunggu" ||
          draftRawStatus === "memeriksa" ||
          draftRawStatus === "disetujui" ||
          draftRawStatus === "terkirim"
        ? draftRawStatus
        : "menunggu";

  const draft = normalisasiDraft(draftCandidate, id, pickStr(inc, ["createdAt", "created_at"]));
  draft.incidentStatus = status;

  const bukti = normalisasiBukti(inc, draft);
  const timelineAgen = normalisasiTimelineAgen(inc);
  const temuan = normalisasiTemuan(inc.temuan ?? inc.findings ?? inc.temuanLawanTransaksi ?? null);
  const pertanyaan = normalisasiPertanyaan(inc, draft);
  draft.openQuestions = pertanyaan
    .filter((q) => q.status === "terbuka")
    .map((q) => ({
      id: q.id,
      field: q.field,
      question: q.question,
      reason: q.reason,
      priority: q.priority,
      ...(q.options ? { options: q.options } : {}),
    }));
  const dokumen = normalisasiDokumen(inc);
  const pengiriman = normalisasiPengiriman(inc, status);
  const timer = normalisasiTimer(inc, status, bukti, dokumen, pengiriman);
  const gerbang2 = normalisasiGerbang2(inc, status);
  const gerbang1Raw = isRec(inc.gerbang) && isRec(inc.gerbang.gerbang1)
    ? inc.gerbang.gerbang1
    : isRec(inc.gerbang1)
      ? inc.gerbang1
      : null;
  const gerbangServerHint = gerbang1Raw
    ? {
        totalFieldWajib: pickNum(gerbang1Raw, ["totalFieldWajib", "total_field_wajib"]) ?? undefined,
        fieldSelesai: pickNum(gerbang1Raw, ["fieldSelesai", "field_selesai"]) ?? undefined,
        wajibKosong: Array.isArray(gerbang1Raw.wajibKosong)
          ? asStrArray(gerbang1Raw.wajibKosong)
          : undefined,
        wajibKonflik: Array.isArray(gerbang1Raw.wajibKonflik)
          ? asStrArray(gerbang1Raw.wajibKonflik)
          : undefined,
        pertanyaanTinggiTerbuka:
          pickNum(gerbang1Raw, [
            "pertanyaanTinggiTerbuka",
            "pertanyaan_tinggi_terbuka",
          ]) ?? undefined,
        lulus: pickBool(gerbang1Raw, ["lulus"]) ?? undefined,
      }
    : null;
  const evalGate = evaluasiGerbang1({
    draft,
    pertanyaan,
    gerbangServer: gerbangServerHint,
  });
  const gerbang: GerbangUI = {
    gerbang1: {
      totalFieldWajib: evalGate.totalFieldWajib,
      fieldSelesai: evalGate.fieldSelesai,
      wajibKosong: evalGate.wajibKosong,
      wajibKonflik: evalGate.wajibKonflik,
      pertanyaanTinggiTerbuka: evalGate.pertanyaanTinggiTerbuka,
      lulus: evalGate.lulus,
      sumber: gerbangServerHint ? "server" : "turunan",
    },
    gerbang2,
  };

  const rawSub = inc.subStatus ?? inc.sub_status;
  const subStatus: SubStatus | null = SUBS.includes(rawSub as SubStatus)
    ? (rawSub as SubStatus)
    : deriveSubStatus(status, bukti, pertanyaan, dokumen, timelineAgen, pengiriman, draft);

  const consentRaw = inc.consent;
  const consent =
    isRec(consentRaw)
      ? {
          diberikan: pickBool(consentRaw, ["diberikan", "given", "granted"]) ?? true,
          pada: pickStr(consentRaw, ["pada", "at", "createdAt"]),
        }
      : {
          diberikan:
            pickBool(inc, ["consent"]) ??
            (pickStr(inc, ["consentAt", "consent_at"]) ? true : false),
          pada: pickStr(inc, ["consentAt", "consent_at"]),
        };

  const privasiRaw = isRec(inc.privasi) ? inc.privasi : {};
  const createdMs = draft.createdAt ? Date.parse(draft.createdAt) : NaN;
  const defaultDelete =
    !Number.isNaN(createdMs) ? new Date(createdMs + 24 * 60 * 60 * 1000).toISOString() : null;
  const privasi = {
    hapusOtomatisPada:
      pickStr(privasiRaw, ["hapusOtomatisPada", "hapus_otomatis_pada", "expiresAt", "expires_at"]) ??
      pickStr(inc, ["expiresAt", "expires_at"]) ??
      defaultDelete,
    bisaDihapusSekarang:
      pickBool(privasiRaw, ["bisaDihapusSekarang", "bisa_dihapus_sekarang", "canDelete"]) ?? true,
  };

  const modeDemoSintetis =
    pickBool(inc, ["modeDemoSintetis", "mode_demo_sintetis", "demoSintetis", "sintetis", "demo"]) ??
    draft.sintetis === true;

  const factIds: Record<string, string> = {};
  kumpulkanFakta(inc, rawInput, factIds);

  return {
    id: id || draft.caseId,
    status,
    subStatus,
    laporan: draft,
    bukti,
    timelineAgen,
    kronologi: draft.timeline,
    temuan,
    pertanyaan,
    dokumen,
    gerbang,
    pengiriman,
    timer,
    consent,
    modeDemoSintetis,
    privasi,
    factIds,
  };
}

/**
 * factId untuk PATCH /facts/:factId mengikuti kontrak terkunci: path field
 * ReportDraft (URL-encoded di lapisan API). Peta `factIds` server tetap
 * disimpan di view-model untuk kompatibilitas/debug, tetapi tidak mengganti
 * path sebagai kunci baku.
 */
export function factIdUntukPath(_insiden: InsidenUI, path: string): string {
  return path;
}

/** Pastikan 9 field wajib memiliki entri definisi (helper untuk UI/tests). */
export function pathFieldWajib(): string[] {
  return FIELD_DEFS.filter((d) => d.wajib).map((d) => d.path);
}
