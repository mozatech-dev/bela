/**
 * BELA — penyusun & merge `ReportDraft` v1.0 dari hasil `extractEvidence`.
 *
 * Fungsi publik:
 *   - `buildReportDraft(input)`: jalankan ekstraksi (bila output belum ada),
 *     gabungkan lintas bukti, deteksi konflik, lalu susun ReportDraft lengkap
 *     (victim, incident, counterparty, timeline, missingFields, openQuestions,
 *     kelengkapan, extraction metadata).
 *   - `recomputeReportDraft(draft)`: hitung ulang derived fields
 *     (timeline, missingFields, openQuestions, kelengkapan) setelah backend
 *     menerapkan jawaban/koreksi Gerbang 1. Field fakta tidak diubah.
 *
 * Tidak ada panggilan jaringan di file ini (kecuali lewat `extractEvidence`
 * bila mode live diaktifkan env).
 */

import type { IncidentStatus } from "../incidents/status";
import type {
  BankTarget,
  CounterpartyFields,
  ExtractedField,
  ExtractionAttempt,
  ExtractionMetadata,
  ExtractionMode,
  ExtractionModeUsed,
  ExtractionStatus,
  FieldOption,
  IncidentFields,
  Kelengkapan,
  OpenQuestion,
  ReportDraft,
  ReportEvidence,
  ReportTimelineEntry,
  VictimFields,
} from "../contracts/report";
import { REQUIRED_FIELD_PATHS } from "../contracts/report";
import type {
  EvidenceKind,
  VisionExtractInput,
  VisionExtractedField,
  VisionExtractOutput,
} from "../contracts/tools";
import {
  ASK_BACK_THRESHOLD,
  USER_INPUT_CONFIDENCE,
  round2,
} from "./confidence";
import {
  extractEvidence,
  type ExtractionOutputExtras,
} from "./extractEvidence";
import { formatIdr, parseLinks, parsePhones, normalizeLine } from "./parsers";

export const DEFAULT_LABEL = "SINTETIS — data buatan untuk uji, bukan data asli";

export interface ReportEvidenceInput {
  input: VisionExtractInput;
  fileName?: string | null;
  uploadedAt?: string | null;
  /** Bila sudah diekstrak backend; bila tidak, `buildReportDraft` memanggil `extractEvidence`. */
  output?: VisionExtractOutput & ExtractionOutputExtras;
}

export interface VictimInput {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface BuildReportDraftInput {
  caseId: string;
  createdAt?: string | null;
  incidentStatus?: IncidentStatus;
  referenceDate?: string;
  victim?: VictimInput;
  modus?: string | null;
  evidence: ReportEvidenceInput[];
  label?: string;
}

const QUESTIONS: Record<string, string> = {
  "victim.name": "Siapa nama lengkap pelapor/korban?",
  "victim.phone": "Nomor telepon aktif pelapor untuk dihubungi bank/IASC?",
  "victim.email": "Email aktif pelapor (opsional bila sudah ada nomor telepon)?",
  "counterparty.sellerName":
    "Siapa nama penjual/akun yang dihubungi (sesuai tampilan chat atau toko)?",
  "incident.occurredAt": "Tanggal dan jam berapa transfer dilakukan? (DD/MM/YYYY HH:MM)",
  "incident.lossAmount": "Berapa nominal rupiah yang benar-benar ditransfer?",
  "incident.paymentMethod":
    "Apa metode pembayaran yang dipakai: transfer bank, e-wallet, atau QRIS?",
  "incident.bankTargets[0].bank": "Ke bank atau e-wallet apa transfer dikirim?",
  "incident.bankTargets[0].accountNumber":
    "Apa nomor rekening/e-wallet tujuan transfer? Tulis persis seperti di bukti.",
  "incident.bankTargets[0].accountHolder":
    "Atas nama siapa rekening/e-wallet tujuan terdaftar?",
  "counterparty.platform": "Di platform apa chat/transaksi dilakukan?",
  "incident.referenceNumber": "Apa nomor referensi transaksi di bukti?",
};

export function emptyField<T>(): ExtractedField<T> {
  return {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_ada",
  };
}

function userField(value: string): ExtractedField<string> {
  return {
    value,
    raw: value,
    confidence: USER_INPUT_CONFIDENCE,
    source: "user_input",
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_diverifikasi",
    note: "diisi sendiri oleh pelapor di formulir intake; belum diverifikasi",
  };
}

function isHumanVerified(field: ExtractedField<unknown>): boolean {
  return field.verification === "terkonfirmasi" || field.verification === "dikoreksi";
}

function valueKey(value: unknown): string {
  return `${typeof value}:${JSON.stringify(value)}`;
}

function uniqueStrings(items: string[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    if (item && !out.includes(item)) out.push(item);
  }
  return out;
}

function conflictField<T>(
  options: FieldOption[],
  warning: string,
): ExtractedField<T> {
  return {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "konflik",
    warning,
    options,
  };
}

// ---------------------------------------------------------------------------
// Merge field lintas bukti
// ---------------------------------------------------------------------------

type AnyVisionField = VisionExtractedField;

function mergeScalar<T extends string | number>(
  path: string,
  candidates: AnyVisionField[],
  allowConflict: boolean,
): ExtractedField<T> {
  if (candidates.length === 0) return emptyField<T>();

  const conflicts = candidates.filter((c) => c.verification === "konflik");
  const valued = candidates.filter(
    (c) => c.verification !== "konflik" && c.value !== null && c.value !== undefined,
  );

  if (conflicts.length > 0) {
    const options: FieldOption[] = [];
    for (const c of conflicts) {
      for (const opt of c.options ?? []) {
        if (!options.some((o) => valueKey(o) === valueKey(opt))) options.push(opt);
      }
    }
    for (const c of valued) {
      if (c.value !== null && !options.some((o) => valueKey(o) === valueKey(c.value))) {
        options.push(c.value as FieldOption);
      }
    }
    if (options.length === 0) options.push(...valued.map((c) => c.value as FieldOption));
    const warning =
      conflicts.find((c) => c.warning)?.warning ?? "konflik nilai di bukti";
    return conflictField<T>(options, warning);
  }
  if (valued.length === 0) return emptyField<T>();

  // kelompokkan per nilai
  const groups = new Map<
    string,
    { value: T; best: AnyVisionField; all: AnyVisionField[] }
  >();
  for (const c of valued) {
    const key = valueKey(c.value);
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { value: c.value as T, best: c, all: [c] });
    } else {
      existing.all.push(c);
      if (c.confidence > existing.best.confidence) existing.best = c;
    }
  }
  const groupList = [...groups.values()].sort(
    (a, b) =>
      b.best.confidence - a.best.confidence ||
      String(a.value).localeCompare(String(b.value)),
  );

  if (groupList.length === 1) {
    const g = groupList[0];
    const evIds = uniqueStrings(
      [g.best.evidenceId ?? "", ...g.all.flatMap((c) => c.evidenceIds)],
    );
    const out: ExtractedField<T> = {
      value: g.value,
      raw: g.best.raw,
      confidence: round2(g.best.confidence),
      source: g.best.source,
      evidenceId: g.best.evidenceId,
      evidenceIds: evIds,
      verification: "belum_diverifikasi",
    };
    const warning =
      g.best.warning ?? g.all.find((c) => c.warning)?.warning ?? undefined;
    if (warning) out.warning = warning;
    if (g.best.note) out.note = g.best.note;
    return out;
  }

  const strong = groupList.filter((g) => g.best.confidence >= ASK_BACK_THRESHOLD);
  if (allowConflict && (strong.length >= 2 || strong.length === 0)) {
    return conflictField<T>(
      groupList.map((g) => g.value as FieldOption),
      `nilai berbeda antar-bukti: ${groupList
        .map((g) => `${g.best.raw ?? String(g.value)} (${g.best.confidence})`)
        .join(" vs ")}`,
    );
  }

  // satu nilai kuat, nilai lain berconfidence rendah -> pakai yang kuat + warning
  const chosen = strong[0] ?? groupList[0];
  const evIds = uniqueStrings(
    [chosen.best.evidenceId ?? "", ...chosen.all.flatMap((c) => c.evidenceIds)],
  );
  const others = groupList.filter((g) => g !== chosen);
  const out: ExtractedField<T> = {
    value: chosen.value,
    raw: chosen.best.raw,
    confidence: round2(chosen.best.confidence),
    source: chosen.best.source,
    evidenceId: chosen.best.evidenceId,
    evidenceIds: evIds,
    verification: "belum_diverifikasi",
  };
  if (others.length > 0) {
    out.warning = `nilai lain berconfidence rendah diabaikan: ${others
      .map((g) => `${g.best.raw} (${g.best.confidence})`)
      .join(", ")}`;
  } else if (chosen.best.warning) {
    out.warning = chosen.best.warning;
  }
  if (chosen.best.note) out.note = chosen.best.note;
  return out;
}

function mergeBankTargets(candidates: AnyVisionField[]): ExtractedField<BankTarget[]> {
  if (candidates.length === 0) return emptyField<BankTarget[]>();

  const conflicts = candidates.filter((c) => c.verification === "konflik");
  const valued = candidates.filter(
    (c) => c.verification !== "konflik" && Array.isArray(c.value) && c.value.length > 0,
  );

  if (valued.length === 0 && conflicts.length > 0) {
    const options: FieldOption[] = [];
    for (const c of conflicts) {
      for (const opt of c.options ?? []) {
        if (!options.some((o) => valueKey(o) === valueKey(opt))) options.push(opt);
      }
    }
    return conflictField<BankTarget[]>(
      options,
      conflicts.find((c) => c.warning)?.warning ?? "konflik rekening tujuan",
    );
  }
  if (valued.length === 0) return emptyField<BankTarget[]>();

  interface Entry {
    target: BankTarget;
    field: AnyVisionField;
  }
  const entries: Entry[] = [];
  for (const field of valued) {
    for (const target of field.value as BankTarget[]) {
      entries.push({ target, field });
    }
  }

  // deteksi konflik untuk accountNumber yang sama tetapi bank/pemilik berbeda
  const byNumber = new Map<string, Entry[]>();
  const order: string[] = [];
  for (const e of entries) {
    const num = e.target.accountNumber ?? "";
    if (!byNumber.has(num)) {
      byNumber.set(num, []);
      order.push(num);
    }
    byNumber.get(num)!.push(e);
  }
  for (const num of order) {
    const group = byNumber.get(num)!;
    const variants = new Map<string, Entry>();
    for (const e of group) {
      const key = `${e.target.bank ?? ""}|${e.target.accountHolder ?? ""}`;
      if (!variants.has(key)) variants.set(key, e);
    }
    if (variants.size > 1) {
      const options: FieldOption[] = [...variants.values()].map((e) => e.target);
      const allOptions: FieldOption[] = [...options];
      for (const c of conflicts) {
        for (const opt of c.options ?? []) {
          if (!allOptions.some((o) => valueKey(o) === valueKey(opt))) allOptions.push(opt);
        }
      }
      return conflictField<BankTarget[]>(
        allOptions,
        `rekening tujuan ${num} memiliki bank/pemilik berbeda antar-bukti`,
      );
    }
  }
  if (conflicts.length > 0) {
    const options: FieldOption[] = [];
    for (const c of conflicts) {
      for (const opt of c.options ?? []) {
        if (!options.some((o) => valueKey(o) === valueKey(opt))) options.push(opt);
      }
    }
    for (const num of order) {
      const e = byNumber.get(num)![0];
      if (!options.some((o) => valueKey(o) === valueKey(e.target))) options.push(e.target);
    }
    return conflictField<BankTarget[]>(options, conflicts[0].warning ?? "konflik rekening tujuan");
  }

  // merge duplikat accountNumber dengan bank/pemilik sama
  const merged: BankTarget[] = [];
  const mergedEntries: Entry[] = [];
  for (const num of order) {
    const group = byNumber.get(num)!;
    const best = [...group].sort(
      (a, b) => b.field.confidence - a.field.confidence,
    )[0];
    merged.push({
      bank: best.target.bank,
      accountNumber: best.target.accountNumber,
      accountHolder: best.target.accountHolder,
    });
    mergedEntries.push(best);
  }

  const bestField = [...valued].sort((a, b) => b.confidence - a.confidence)[0];
  const evIds = uniqueStrings(valued.flatMap((c) => c.evidenceIds));
  const raws = uniqueStrings(valued.map((c) => c.raw ?? "").filter(Boolean));
  const minConf = Math.min(...mergedEntries.map((e) => e.field.confidence));
  const out: ExtractedField<BankTarget[]> = {
    value: merged,
    raw: raws.join(" | "),
    confidence: round2(minConf),
    source: bestField.source,
    evidenceId: evIds[0] ?? bestField.evidenceId,
    evidenceIds: evIds,
    verification: "belum_diverifikasi",
    note: "setiap rekening tujuan unik menjadi satu Form IASC",
  };
  return out;
}

// ---------------------------------------------------------------------------
// Derived: timeline, missingFields, openQuestions, kelengkapan
// ---------------------------------------------------------------------------

function buildTimeline(
  incident: IncidentFields,
  counterparty: CounterpartyFields,
): ReportTimelineEntry[] {
  const events: ReportTimelineEntry[] = [];
  const occ = incident.occurredAt;
  const loss = incident.lossAmount;
  const bankTargets = incident.bankTargets;

  if (occ.value !== null) {
    const target: BankTarget | null =
      Array.isArray(bankTargets.value) && bankTargets.value.length > 0
        ? bankTargets.value[0]
        : null;
    const parts: string[] = [];
    if (loss.value !== null && typeof loss.value === "number") {
      const treatedAsReal =
        isHumanVerified(loss) ||
        (loss.confidence >= ASK_BACK_THRESHOLD &&
          !(loss.warning ?? "").includes("penawaran"));
      if (treatedAsReal) parts.push(`Transfer ${formatIdr(loss.value)}`);
      else
        parts.push(
          `Klaim pembayaran ${formatIdr(loss.value)} (nominal belum terverifikasi)`,
        );
    } else {
      parts.push("Klaim pembayaran (nominal belum terverifikasi)");
    }
    if (target) {
      const bank = target.bank ?? "bank/e-wallet belum diketahui";
      const acct = target.accountNumber ?? "rekening belum diketahui";
      parts.push(
        `ke ${bank} ${acct}${target.accountHolder ? ` a.n ${target.accountHolder}` : ""}`,
      );
    }
    const confs: number[] = [occ.confidence];
    if (loss.value !== null) confs.push(loss.confidence);
    if (target && bankTargets.value !== null) confs.push(bankTargets.confidence);
    events.push({
      at: occ.value,
      label: "Transaksi / pembayaran",
      detail: `${parts.join(" ")}.`,
      source: occ.source,
      evidenceId: occ.evidenceId,
      confidence: round2(Math.min(...confs)),
    });
  }

  const seller = counterparty.sellerName;
  const platform = counterparty.platform;
  if (seller.value !== null || platform.value !== null) {
    let detail = "Chat dengan penjual";
    if (seller.value !== null) detail += ` ${seller.value}`;
    if (platform.value !== null) detail += ` via ${platform.value}`;
    detail += ". Waktu komunikasi belum ada di bukti.";
    const ref = seller.value !== null ? seller : platform;
    events.push({
      at: null,
      label: "Komunikasi dengan penjual",
      detail,
      source: ref.source,
      evidenceId: ref.evidenceId,
      confidence: round2(ref.confidence),
    });
  }

  events.sort((a, b) => {
    if (a.at === null && b.at === null) return 0;
    if (a.at === null) return 1;
    if (b.at === null) return -1;
    return a.at.localeCompare(b.at);
  });
  return events;
}

interface Derived {
  timeline: ReportTimelineEntry[];
  missingFields: string[];
  openQuestions: OpenQuestion[];
  kelengkapan: Kelengkapan;
}

function computeDerived(
  victim: VictimFields,
  incident: IncidentFields,
  counterparty: CounterpartyFields,
): Derived {
  const wajibTerisi: string[] = [];
  const wajibKosong: string[] = [];
  const wajibKonflik: string[] = [];
  const missingFields: string[] = [];
  const openQuestions: OpenQuestion[] = [];
  const seenQuestionFields = new Set<string>();

  const addQuestion = (
    field: string,
    question: string,
    reason: string,
    priority: OpenQuestion["priority"],
    options?: FieldOption[],
  ): void => {
    if (seenQuestionFields.has(field)) return;
    seenQuestionFields.add(field);
    const q: OpenQuestion = {
      id: `q_${String(openQuestions.length + 1).padStart(2, "0")}`,
      field,
      question,
      reason,
      priority,
    };
    if (options !== undefined) q.options = options;
    openQuestions.push(q);
  };

  const getField = (path: string): ExtractedField<unknown> | null => {
    if (path.startsWith("victim.")) {
      const key = path.split(".")[1] as keyof VictimFields;
      return victim[key] as ExtractedField<unknown>;
    }
    if (path.startsWith("incident.") && !path.startsWith("incident.bankTargets")) {
      const key = path.split(".")[1] as keyof IncidentFields;
      return incident[key] as ExtractedField<unknown>;
    }
    if (path.startsWith("counterparty.")) {
      const key = path.split(".")[1] as keyof CounterpartyFields;
      if (key === "domains" || key === "urls" || key === "phones") return null;
      return counterparty[key] as ExtractedField<unknown>;
    }
    return null;
  };

  const bankTargets = incident.bankTargets;
  const bankConflict = bankTargets.verification === "konflik";

  if (bankConflict) {
    wajibKonflik.push("incident.bankTargets");
    missingFields.push("incident.bankTargets");
    addQuestion(
      "incident.bankTargets",
      "Ada lebih dari satu versi rekening tujuan di bukti. Mana yang benar?",
      bankTargets.warning ?? "konflik nilai di bukti",
      "tinggi",
      bankTargets.options,
    );
  }

  const bankSubkeys: Record<string, keyof BankTarget> = {
    "incident.bankTargets[0].bank": "bank",
    "incident.bankTargets[0].accountNumber": "accountNumber",
    "incident.bankTargets[0].accountHolder": "accountHolder",
  };

  for (const path of REQUIRED_FIELD_PATHS) {
    if (path.startsWith("incident.bankTargets[0].")) {
      if (bankConflict) continue;
      const sub = bankSubkeys[path];
      const value = bankTargets.value;
      const item: BankTarget | null =
        Array.isArray(value) && value.length > 0 ? value[0] : null;
      const rawVal = item ? item[sub] : null;
      const filled = typeof rawVal === "string" && rawVal.trim().length > 0;
      if (!filled) {
        wajibKosong.push(path);
        missingFields.push(path);
        addQuestion(path, QUESTIONS[path], "tidak ditemukan di bukti", "tinggi");
      } else {
        wajibTerisi.push(path);
        if (
          bankTargets.confidence < ASK_BACK_THRESHOLD &&
          !isHumanVerified(bankTargets)
        ) {
          addQuestion(
            path,
            `${QUESTIONS[path]} Mohon konfirmasi nilai yang diekstrak.`,
            `confidence ${bankTargets.confidence.toFixed(2)} di bawah 0,70`,
            "tinggi",
          );
        }
      }
      continue;
    }

    const field = getField(path);
    if (!field) continue;
    if (field.verification === "konflik") {
      wajibKonflik.push(path);
      missingFields.push(path);
      addQuestion(
        path,
        QUESTIONS[path],
        "konflik nilai di bukti",
        "tinggi",
        field.options,
      );
    } else if (field.value === null) {
      wajibKosong.push(path);
      missingFields.push(path);
      addQuestion(path, QUESTIONS[path], "tidak ditemukan di bukti", "tinggi");
    } else {
      wajibTerisi.push(path);
      if (
        field.confidence < ASK_BACK_THRESHOLD &&
        !isHumanVerified(field) &&
        !seenQuestionFields.has(path)
      ) {
        const warn = field.warning ?? "";
        let question = `${QUESTIONS[path]} Mohon konfirmasi nilai yang diekstrak.`;
        let reason = `confidence ${field.confidence.toFixed(2)} di bawah 0,70`;
        if (path === "incident.lossAmount" && warn.includes("penawaran")) {
          question = `Bukti menyebut ${field.raw ?? ""} sebagai harga. Berapa nominal yang benar-benar ditransfer?`;
          reason =
            "nominal hanya disebut dalam konteks harga/penawaran, bukan bukti transfer";
        } else if (path === "incident.occurredAt" && warn.includes("relatif")) {
          question = `Bukti menyebut '${field.raw ?? ""}' (${String(field.value)}). Mohon konfirmasi tanggal transfer sebenarnya.`;
          reason = "tanggal relatif diselesaikan terhadap referenceDate";
        }
        addQuestion(path, question, reason, "tinggi");
      }
    }
  }

  // field opsional berconfidence rendah -> pertanyaan prioritas sedang
  const optionalFields: Array<[string, ExtractedField<string>]> = [
    ["victim.email", victim.email],
    ["counterparty.platform", counterparty.platform],
    ["incident.referenceNumber", incident.referenceNumber],
  ];
  for (const [path, field] of optionalFields) {
    if (
      field.value !== null &&
      field.confidence < ASK_BACK_THRESHOLD &&
      !isHumanVerified(field) &&
      !seenQuestionFields.has(path)
    ) {
      addQuestion(
        path,
        QUESTIONS[path] ?? `Mohon konfirmasi ${path}.`,
        `confidence ${field.confidence.toFixed(2)} di bawah 0,70`,
        "sedang",
      );
    }
  }

  const hasHigh = openQuestions.some((q) => q.priority === "tinggi");
  const siapGerbang1 =
    wajibKosong.length === 0 && wajibKonflik.length === 0 && !hasHigh;
  const persenWajib = round2(
    (100 * wajibTerisi.length) / REQUIRED_FIELD_PATHS.length,
  );
  return {
    timeline: buildTimeline(incident, counterparty),
    missingFields,
    openQuestions,
    kelengkapan: {
      wajibTerisi,
      wajibKosong,
      wajibKonflik,
      persenWajib,
      siapGerbang1,
    },
  };
}

// ---------------------------------------------------------------------------
// buildReportDraft
// ---------------------------------------------------------------------------

function deriveCounterpartyFromRawText(
  output: VisionExtractOutput & ExtractionOutputExtras,
): ExtractionOutputExtras["counterparty"] {
  if (output.counterparty) return output.counterparty;
  if (!output.rawText) return { urls: [], domains: [], phones: [] };
  const lines = output.rawText
    .split(/\r?\n/)
    .map((text) => ({
      text: normalizeLine(text),
      evidenceId: output.evidenceId,
      source: "screenshot_chat" as const,
      viaFallback: output.extraction.mode === "fallback_deterministic",
    }))
    .filter((l) => l.text.length > 0);
  const urls = uniqueStrings(parseLinks(lines).map((l) => l.value));
  const domains: string[] = [];
  for (const u of urls) {
    try {
      const host = new URL(u).hostname.toLowerCase().replace(/^www\./, "");
      if (host && !domains.includes(host)) domains.push(host);
    } catch {
      // abaikan URL tidak valid
    }
  }
  const phones = uniqueStrings(parsePhones(lines).map((p) => p.value));
  return { urls, domains, phones };
}

function emptyVictim(): VictimFields {
  return {
    name: emptyField<string>(),
    phone: emptyField<string>(),
    email: emptyField<string>(),
  };
}

function emptyIncident(): IncidentFields {
  return {
    occurredAt: emptyField<string>(),
    channel: emptyField<string>(),
    modus: emptyField<string>(),
    lossAmount: emptyField<number>(),
    paymentMethod: emptyField<string>(),
    referenceNumber: emptyField<string>(),
    bankTargets: emptyField<BankTarget[]>(),
  };
}

function emptyCounterparty(): CounterpartyFields {
  return {
    sellerName: emptyField<string>(),
    platform: emptyField<string>(),
    domains: [],
    urls: [],
    phones: [],
  };
}

function buildExtractionMetadata(
  outputs: Array<VisionExtractOutput & ExtractionOutputExtras>,
  evidenceDerived: boolean,
  missingFields: string[],
  wajibKonflik: string[],
): ExtractionMetadata {
  const modesUsed: ExtractionModeUsed[] = [];
  const attempts: ExtractionAttempt[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const labels: string[] = [];

  for (const out of outputs) {
    for (const m of out.extraction.modesUsed) {
      if (!modesUsed.includes(m)) modesUsed.push(m);
    }
    attempts.push(...out.extraction.attempts);
    errors.push(...out.extraction.errors);
    warnings.push(...out.extraction.warnings);
    if (out.extraction.providerLabel && !labels.includes(out.extraction.providerLabel)) {
      labels.push(out.extraction.providerLabel);
    }
  }

  let mode: ExtractionMode;
  const anyReadable = outputs.some((o) => !o.unreadable);
  if (!evidenceDerived || !anyReadable) {
    mode = "gagal";
  } else if (modesUsed.includes("vision_llm")) {
    mode = "vision_llm";
  } else if (modesUsed.includes("mock_vision")) {
    mode = "mock_vision";
  } else if (modesUsed.includes("fallback_deterministic")) {
    mode = "fallback_deterministic";
  } else {
    mode = "gagal";
  }

  let status: ExtractionStatus;
  if (mode === "gagal") {
    status = "gagal";
  } else if (missingFields.length === 0 && wajibKonflik.length === 0) {
    status = "lengkap";
  } else {
    status = "sebagian";
  }

  return {
    mode,
    modesUsed,
    tool: "vision.extract",
    providerLabel: uniqueStrings(labels).join(" + ") || "vision_extract",
    status,
    attempts,
    errors: uniqueStrings(errors),
    warnings: uniqueStrings(warnings),
  };
}

/**
 * Susun `ReportDraft` v1.0 lengkap dari daftar bukti (output extractEvidence
 * atau input yang akan diekstrak) + data pelapor/intake.
 */
export async function buildReportDraft(
  input: BuildReportDraftInput,
): Promise<ReportDraft> {
  const outputs: Array<VisionExtractOutput & ExtractionOutputExtras> = [];
  const evidenceCards: ReportEvidence[] = [];

  for (const entry of input.evidence) {
    const effectiveInput: VisionExtractInput = {
      ...entry.input,
      referenceDate: entry.input.referenceDate ?? input.referenceDate,
    };
    const output =
      entry.output ??
      (await extractEvidence(effectiveInput));
    outputs.push(output);
    const lineCount = output.rawText
      ? output.rawText.split(/\r?\n/).filter((l) => l.trim().length > 0).length
      : 0;
    evidenceCards.push({
      id: effectiveInput.evidenceId,
      kind: effectiveInput.kind as EvidenceKind,
      fileName: entry.fileName ?? null,
      uploadedAt: entry.uploadedAt ?? null,
      extractionMode: output.extraction.mode,
      ok: !output.unreadable,
      lineCount,
    });
  }

  // --- kumpulkan field per path -------------------------------------------
  const byPath = new Map<string, VisionExtractedField[]>();
  for (const out of outputs) {
    for (const f of out.fields) {
      if (!byPath.has(f.path)) byPath.set(f.path, []);
      byPath.get(f.path)!.push(f);
    }
  }
  const pathCandidates = (path: string): VisionExtractedField[] =>
    byPath.get(path) ?? [];

  const victim = emptyVictim();
  if (input.victim?.name && input.victim.name.trim()) {
    victim.name = userField(input.victim.name.trim());
  }
  if (input.victim?.phone && input.victim.phone.trim()) {
    victim.phone = userField(input.victim.phone.trim());
  }
  if (input.victim?.email && input.victim.email.trim()) {
    victim.email = userField(input.victim.email.trim());
  }

  const incident = emptyIncident();
  incident.occurredAt = mergeScalar<string>(
    "incident.occurredAt",
    pathCandidates("incident.occurredAt"),
    true,
  );
  incident.channel = mergeScalar<string>(
    "incident.channel",
    pathCandidates("incident.channel"),
    true,
  );
  incident.lossAmount = mergeScalar<number>(
    "incident.lossAmount",
    pathCandidates("incident.lossAmount"),
    true,
  );
  incident.paymentMethod = mergeScalar<string>(
    "incident.paymentMethod",
    pathCandidates("incident.paymentMethod"),
    true,
  );
  incident.referenceNumber = mergeScalar<string>(
    "incident.referenceNumber",
    pathCandidates("incident.referenceNumber"),
    false,
  );
  incident.bankTargets = mergeBankTargets(pathCandidates("incident.bankTargets"));
  if (input.modus && input.modus.trim()) {
    incident.modus = {
      value: input.modus.trim(),
      raw: input.modus.trim(),
      confidence: 0.8,
      source: "user_input",
      evidenceId: null,
      evidenceIds: [],
      verification: "belum_diverifikasi",
      note: "diisi orkestrator/langkah 2 atau Gerbang 1; bukan hasil tebakan ekstraktor",
    };
  }

  const counterparty = emptyCounterparty();
  counterparty.sellerName = mergeScalar<string>(
    "counterparty.sellerName",
    pathCandidates("counterparty.sellerName"),
    true,
  );
  counterparty.platform = mergeScalar<string>(
    "counterparty.platform",
    pathCandidates("counterparty.platform"),
    true,
  );
  const urls: string[] = [];
  const domains: string[] = [];
  const phones: string[] = [];
  for (const out of outputs) {
    const meta = deriveCounterpartyFromRawText(out);
    if (!meta) continue;
    for (const u of meta.urls) if (!urls.includes(u)) urls.push(u);
    for (const d of meta.domains) if (!domains.includes(d)) domains.push(d);
    for (const p of meta.phones) if (!phones.includes(p)) phones.push(p);
  }
  counterparty.urls = urls;
  counterparty.domains = domains;
  counterparty.phones = phones;

  const derived = computeDerived(victim, incident, counterparty);
  const extraction = buildExtractionMetadata(
    outputs,
    outputs.length > 0,
    derived.missingFields,
    derived.kelengkapan.wajibKonflik,
  );

  return {
    schemaVersion: "1.0",
    caseId: input.caseId,
    createdAt: input.createdAt ?? null,
    sintetis: true,
    label: input.label ?? DEFAULT_LABEL,
    incidentStatus: input.incidentStatus ?? "menunggu",
    extraction,
    evidence: evidenceCards,
    victim,
    incident,
    counterparty,
    timeline: derived.timeline,
    missingFields: derived.missingFields,
    openQuestions: derived.openQuestions,
    kelengkapan: derived.kelengkapan,
  };
}

/**
 * Hitung ulang `timeline`, `missingFields`, `openQuestions`, dan `kelengkapan`
 * dari field yang sudah ada (mis. setelah korban menjawab ask-back atau
 * mengoreksi field di Gerbang 1). Field fakta & extraction metadata tidak diubah.
 */
export function recomputeReportDraft(draft: ReportDraft): ReportDraft {
  const derived = computeDerived(draft.victim, draft.incident, draft.counterparty);
  return {
    ...draft,
    timeline: derived.timeline,
    missingFields: derived.missingFields,
    openQuestions: derived.openQuestions,
    kelengkapan: derived.kelengkapan,
  };
}

export type { ExtractionOutputExtras };
