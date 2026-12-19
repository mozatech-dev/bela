/**
 * BELA — kontrak JSON laporan `ReportDraft` v1.0.
 *
 * Sumber kebenaran: docs/EXTRACTION-CONTRACT.md (BELA AI, v1.0) dan JSON
 * Schema `spikes/chat-to-json/schema/laporan.schema.json`. Semua contoh dan
 * data bersifat SINTETIS.
 *
 * Aturan kunci kontrak v1.0:
 * - Nilai yang tidak ada selalu `null` (bukan "", "-", "TBD").
 * - Field kosong: value null, raw null, confidence 0, source null, evidenceId
 *   null, evidenceIds [], verification "belum_ada".
 * - Field konflik: value null + options, verification "konflik".
 * - Field non-null wajib punya raw non-kosong dan (kecuali user_input)
 *   evidenceId/evidenceIds.
 * - `agent_inference` tidak dipakai untuk field fakta.
 */

import type { IncidentStatus } from "../incidents/status";

export type { IncidentStatus };

export type FieldSource =
  | "screenshot_chat"
  | "bukti_transfer"
  | "mutasi"
  | "user_input";

export type VerificationStatus =
  | "belum_ada"
  | "belum_diverifikasi"
  | "terkonfirmasi"
  | "dikoreksi"
  | "konflik";

export type EvidenceKind =
  | "screenshot_chat"
  | "bukti_transfer"
  | "mutasi"
  | "tautan";

export type ExtractionMode =
  | "vision_llm"
  | "mock_vision"
  | "fallback_deterministic"
  | "gagal";

export type ExtractionModeUsed = Exclude<ExtractionMode, "gagal">;

export type ExtractionStatus = "lengkap" | "sebagian" | "gagal";

export interface BankTarget {
  bank: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
}

/** Nilai opsi konflik: string, number, atau target rekening. */
export type FieldOption = string | number | BankTarget;

/** Nilai field sesuai JSON Schema `$defs.field.value`. */
export type ReportFieldValue = string | number | BankTarget[] | null;

export interface ExtractedField<T> {
  value: T | null;
  raw: string | null;
  /** Rentang 0..1; 0 untuk field kosong. */
  confidence: number;
  source: FieldSource | null;
  evidenceId: string | null;
  evidenceIds: string[];
  verification: VerificationStatus;
  warning?: string | null;
  note?: string | null;
  /** Hanya ada saat verification === "konflik". */
  options?: FieldOption[];
}

export interface ExtractionAttempt {
  provider: string;
  evidenceId: string;
  ok: boolean;
  error: string | null;
}

export interface ExtractionMetadata {
  mode: ExtractionMode;
  modesUsed: ExtractionModeUsed[];
  tool: "vision.extract";
  providerLabel: string;
  status: ExtractionStatus;
  attempts: ExtractionAttempt[];
  errors: string[];
  warnings: string[];
}

export interface ReportEvidence {
  id: string;
  kind: EvidenceKind;
  fileName: string | null;
  uploadedAt: string | null;
  extractionMode: ExtractionMode;
  ok: boolean;
  lineCount: number;
}

export interface VictimFields {
  name: ExtractedField<string>;
  phone: ExtractedField<string>;
  email: ExtractedField<string>;
}

export interface IncidentFields {
  occurredAt: ExtractedField<string>;
  channel: ExtractedField<string>;
  modus: ExtractedField<string>;
  lossAmount: ExtractedField<number>;
  paymentMethod: ExtractedField<string>;
  referenceNumber: ExtractedField<string>;
  bankTargets: ExtractedField<BankTarget[]>;
}

export interface CounterpartyFields {
  sellerName: ExtractedField<string>;
  platform: ExtractedField<string>;
  domains: string[];
  urls: string[];
  phones: string[];
}

export interface ReportTimelineEntry {
  at: string | null;
  label: string;
  detail: string;
  source: FieldSource | null;
  evidenceId: string | null;
  confidence: number;
}

export type QuestionPriority = "tinggi" | "sedang" | "rendah";

export interface OpenQuestion {
  id: string;
  field: string;
  question: string;
  reason: string;
  priority: QuestionPriority;
  options?: FieldOption[];
}

export interface Kelengkapan {
  wajibTerisi: string[];
  wajibKosong: string[];
  wajibKonflik: string[];
  persenWajib: number;
  siapGerbang1: boolean;
}

export interface ReportDraft {
  schemaVersion: "1.0";
  caseId: string;
  createdAt: string | null;
  sintetis: true;
  label: string;
  incidentStatus: IncidentStatus;
  extraction: ExtractionMetadata;
  evidence: ReportEvidence[];
  victim: VictimFields;
  incident: IncidentFields;
  counterparty: CounterpartyFields;
  timeline: ReportTimelineEntry[];
  missingFields: string[];
  openQuestions: OpenQuestion[];
  kelengkapan: Kelengkapan;
}

/** Sembilan path field wajib (notasi bracket untuk elemen pertama bankTargets). */
export const REQUIRED_FIELD_PATHS = [
  "victim.name",
  "victim.phone",
  "counterparty.sellerName",
  "incident.occurredAt",
  "incident.lossAmount",
  "incident.paymentMethod",
  "incident.bankTargets[0].bank",
  "incident.bankTargets[0].accountNumber",
  "incident.bankTargets[0].accountHolder",
] as const;

export const FIELD_SOURCES: readonly FieldSource[] = [
  "screenshot_chat",
  "bukti_transfer",
  "mutasi",
  "user_input",
];

export const VERIFICATION_STATUSES: readonly VerificationStatus[] = [
  "belum_ada",
  "belum_diverifikasi",
  "terkonfirmasi",
  "dikoreksi",
  "konflik",
];

export const EVIDENCE_KINDS: readonly EvidenceKind[] = [
  "screenshot_chat",
  "bukti_transfer",
  "mutasi",
  "tautan",
];

export const EXTRACTION_MODES: readonly ExtractionMode[] = [
  "vision_llm",
  "mock_vision",
  "fallback_deterministic",
  "gagal",
];

export const EXTRACTION_MODES_USED: readonly ExtractionModeUsed[] = [
  "vision_llm",
  "mock_vision",
  "fallback_deterministic",
];

export const EXTRACTION_STATUSES: readonly ExtractionStatus[] = [
  "lengkap",
  "sebagian",
  "gagal",
];

export const INCIDENT_CHANNELS = [
  "marketplace",
  "whatsapp",
  "instagram",
  "facebook",
  "telegram",
  "lainnya",
] as const;

export const PAYMENT_METHODS = ["transfer_bank", "ewallet", "qris"] as const;

export const QUESTION_PRIORITIES: readonly QuestionPriority[] = [
  "tinggi",
  "sedang",
  "rendah",
];

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNonEmptyString(value: unknown): value is string {
  return isString(value) && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

const ISO_DATE_OR_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function isIsoDateOrDateTime(value: unknown): value is string {
  return (
    isString(value) &&
    ISO_DATE_OR_DATETIME_RE.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

function checkConfidence(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${path}.confidence harus berupa angka.`);
    return;
  }
  if (value < 0 || value > 1) {
    errors.push(`${path}.confidence harus di rentang 0..1 (didapat ${value}).`);
  }
}

function isValidBankTargetOption(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    isNullableString(value.bank) &&
    isNullableString(value.accountNumber) &&
    isNullableString(value.accountHolder)
  );
}

function validateOptions(
  options: unknown,
  path: string,
  errors: string[],
): void {
  if (!Array.isArray(options)) {
    errors.push(`${path}.options harus berupa array.`);
    return;
  }
  options.forEach((option, i) => {
    const valid =
      isString(option) ||
      (typeof option === "number" && Number.isFinite(option)) ||
      isValidBankTargetOption(option);
    if (!valid) {
      errors.push(
        `${path}.options[${i}] harus string, number, atau objek { bank, accountNumber, accountHolder }.`,
      );
    }
  });
}

type ValueValidator = (
  value: unknown,
  path: string,
  errors: string[],
) => void;

function expectNonEmptyString(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (!isNonEmptyString(value)) {
    errors.push(`${path} harus string tidak kosong.`);
  }
}

function expectBankTargets(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (!Array.isArray(value)) {
    errors.push(`${path} harus array bank target.`);
    return;
  }
  value.forEach((target, i) => {
    const p = `${path}[${i}]`;
    if (!isRecord(target)) {
      errors.push(`${p} harus berupa objek { bank, accountNumber, accountHolder }.`);
      return;
    }
    for (const key of ["bank", "accountNumber", "accountHolder"] as const) {
      if (!(key in target)) {
        errors.push(`${p}.${key} wajib ada (string atau null).`);
        continue;
      }
      const v = target[key];
      if (v !== null && !isString(v)) {
        errors.push(`${p}.${key} harus string atau null.`);
      } else if (isString(v) && v.trim() === "") {
        errors.push(`${p}.${key} tidak boleh string kosong (pakai null).`);
      }
    }
  });
}

function validateExtractedField(
  field: unknown,
  path: string,
  errors: string[],
  validateValue: ValueValidator,
): void {
  if (!isRecord(field)) {
    errors.push(`${path} harus berupa objek ExtractedField.`);
    return;
  }

  if (!("value" in field)) {
    errors.push(`${path}.value wajib ada (boleh null).`);
  }

  checkConfidence(field.confidence, path, errors);

  const verification = field.verification;
  const verificationKnown = VERIFICATION_STATUSES.includes(
    verification as VerificationStatus,
  );
  if (!verificationKnown) {
    errors.push(`${path}.verification tidak dikenal: ${String(verification)}.`);
  }

  if (field.source !== null && !FIELD_SOURCES.includes(field.source as FieldSource)) {
    errors.push(`${path}.source tidak dikenal: ${String(field.source)}.`);
  }
  if (!isNullableString(field.raw)) {
    errors.push(`${path}.raw harus string atau null.`);
  }
  if (!isNullableString(field.evidenceId)) {
    errors.push(`${path}.evidenceId harus string atau null.`);
  }
  if (!isStringArray(field.evidenceIds)) {
    errors.push(`${path}.evidenceIds harus array string.`);
  }
  if (
    field.warning !== undefined &&
    field.warning !== null &&
    !isString(field.warning)
  ) {
    errors.push(`${path}.warning harus string atau null.`);
  }
  if (field.note !== undefined && field.note !== null && !isString(field.note)) {
    errors.push(`${path}.note harus string atau null.`);
  }
  if (field.options !== undefined) {
    validateOptions(field.options, path, errors);
    if (verification !== "konflik") {
      errors.push(`${path}.options hanya boleh ada saat verification "konflik".`);
    }
  }

  const value = field.value;
  const isConflict = verification === "konflik";

  if (value === null) {
    // Bentuk field kosong/konflik: semua metadata grounding harus kosong.
    if (verificationKnown && !isConflict && verification !== "belum_ada") {
      errors.push(
        `${path}: value null harus memakai verification "belum_ada" (atau "konflik" untuk konflik).`,
      );
    }
    if (field.source !== null) {
      errors.push(`${path}: value null harus memakai source null.`);
    }
    if (field.confidence !== 0) {
      errors.push(`${path}: value null harus memakai confidence 0.`);
    }
    if (field.raw !== null) {
      errors.push(`${path}: value null harus memakai raw null.`);
    }
    if (field.evidenceId !== null) {
      errors.push(`${path}: value null harus memakai evidenceId null.`);
    }
    if (Array.isArray(field.evidenceIds) && field.evidenceIds.length > 0) {
      errors.push(`${path}: value null harus memakai evidenceIds [].`);
    }
    if (isConflict) {
      if (!Array.isArray(field.options) || field.options.length === 0) {
        errors.push(`${path}: verification "konflik" wajib memiliki options.`);
      }
    }
    return;
  }

  // value non-null
  if (verificationKnown && verification === "belum_ada") {
    errors.push(`${path}: value non-null tidak boleh memakai verification "belum_ada".`);
  }
  if (isConflict) {
    errors.push(`${path}: verification "konflik" harus memakai value null.`);
  }
  if (!FIELD_SOURCES.includes(field.source as FieldSource)) {
    errors.push(
      `${path}: value non-null wajib memakai source FieldSource (bukan null).`,
    );
  }
  if (!isNonEmptyString(field.raw)) {
    errors.push(`${path}: value non-null wajib memakai raw string tidak kosong.`);
  }
  if (field.evidenceId !== null && !isNonEmptyString(field.evidenceId)) {
    errors.push(`${path}: evidenceId harus string tidak kosong atau null.`);
  }
  const hasEvidenceId = isNonEmptyString(field.evidenceId);
  const hasEvidenceIds =
    Array.isArray(field.evidenceIds) &&
    field.evidenceIds.some((id) => isNonEmptyString(id));
  // Isian formulir pelapor (user_input) sah tanpa bukti; sumber bukti lain wajib grounding.
  if (
    FIELD_SOURCES.includes(field.source as FieldSource) &&
    field.source !== "user_input" &&
    !hasEvidenceId &&
    !hasEvidenceIds
  ) {
    errors.push(
      `${path}: value non-null dari bukti wajib punya evidenceId atau evidenceIds tidak kosong.`,
    );
  }

  validateValue(value, `${path}.value`, errors);
}

function validateExtraction(
  extraction: unknown,
  errors: string[],
): void {
  const path = "extraction";
  if (!isRecord(extraction)) {
    errors.push(`${path} harus berupa objek.`);
    return;
  }

  if (!EXTRACTION_MODES.includes(extraction.mode as ExtractionMode)) {
    errors.push(`${path}.mode tidak dikenal: ${String(extraction.mode)}.`);
  }
  if (!Array.isArray(extraction.modesUsed)) {
    errors.push(`${path}.modesUsed harus berupa array.`);
  } else {
    const seen = new Set<string>();
    extraction.modesUsed.forEach((mode, i) => {
      if (!EXTRACTION_MODES_USED.includes(mode as ExtractionModeUsed)) {
        errors.push(`${path}.modesUsed[${i}] tidak dikenal: ${String(mode)}.`);
      } else if (seen.has(mode as string)) {
        errors.push(`${path}.modesUsed[${i}] duplikat: ${String(mode)}.`);
      } else {
        seen.add(mode as string);
      }
    });
  }
  if (extraction.tool !== "vision.extract") {
    errors.push(`${path}.tool harus "vision.extract".`);
  }
  if (!isString(extraction.providerLabel)) {
    errors.push(`${path}.providerLabel harus string.`);
  }
  if (!EXTRACTION_STATUSES.includes(extraction.status as ExtractionStatus)) {
    errors.push(`${path}.status tidak dikenal: ${String(extraction.status)}.`);
  }
  if (!Array.isArray(extraction.attempts)) {
    errors.push(`${path}.attempts harus berupa array.`);
  } else {
    extraction.attempts.forEach((attempt, i) => {
      const p = `${path}.attempts[${i}]`;
      if (!isRecord(attempt)) {
        errors.push(`${p} harus berupa objek.`);
        return;
      }
      if (!isString(attempt.provider)) errors.push(`${p}.provider harus string.`);
      if (!isString(attempt.evidenceId)) {
        errors.push(`${p}.evidenceId harus string.`);
      }
      if (typeof attempt.ok !== "boolean") {
        errors.push(`${p}.ok harus boolean.`);
      }
      if (!isNullableString(attempt.error)) {
        errors.push(`${p}.error harus string atau null.`);
      }
    });
  }
  if (!isStringArray(extraction.errors)) {
    errors.push(`${path}.errors harus array string.`);
  }
  if (!isStringArray(extraction.warnings)) {
    errors.push(`${path}.warnings harus array string.`);
  }
}

function validateEvidenceItem(item: unknown, index: number, errors: string[]): void {
  const path = `evidence[${index}]`;
  if (!isRecord(item)) {
    errors.push(`${path} harus berupa objek.`);
    return;
  }
  if (!isNonEmptyString(item.id)) errors.push(`${path}.id harus string tidak kosong.`);
  if (!EVIDENCE_KINDS.includes(item.kind as EvidenceKind)) {
    errors.push(`${path}.kind tidak dikenal: ${String(item.kind)}.`);
  }
  if (!isNullableString(item.fileName)) {
    errors.push(`${path}.fileName harus string atau null.`);
  }
  if (!isNullableString(item.uploadedAt)) {
    errors.push(`${path}.uploadedAt harus string atau null.`);
  }
  if (!EXTRACTION_MODES.includes(item.extractionMode as ExtractionMode)) {
    errors.push(
      `${path}.extractionMode tidak dikenal: ${String(item.extractionMode)}.`,
    );
  }
  if (typeof item.ok !== "boolean") errors.push(`${path}.ok harus boolean.`);
  if (!isInteger(item.lineCount) || item.lineCount < 0) {
    errors.push(`${path}.lineCount harus integer >= 0.`);
  }
}

function validateTimelineEntry(entry: unknown, index: number, errors: string[]): void {
  const path = `timeline[${index}]`;
  if (!isRecord(entry)) {
    errors.push(`${path} harus berupa objek.`);
    return;
  }
  if (!isNullableString(entry.at)) errors.push(`${path}.at harus string atau null.`);
  if (!isString(entry.label)) errors.push(`${path}.label harus string.`);
  if (!isString(entry.detail)) errors.push(`${path}.detail harus string.`);
  if (
    entry.source !== null &&
    !FIELD_SOURCES.includes(entry.source as FieldSource)
  ) {
    errors.push(`${path}.source tidak dikenal: ${String(entry.source)}.`);
  }
  if (!isNullableString(entry.evidenceId)) {
    errors.push(`${path}.evidenceId harus string atau null.`);
  }
  checkConfidence(entry.confidence, path, errors);
}

function validateOpenQuestion(q: unknown, index: number, errors: string[]): void {
  const path = `openQuestions[${index}]`;
  if (!isRecord(q)) {
    errors.push(`${path} harus berupa objek.`);
    return;
  }
  for (const key of ["id", "field", "question", "reason"] as const) {
    if (!isString(q[key])) {
      errors.push(`${path}.${key} harus string.`);
    }
  }
  if (!QUESTION_PRIORITIES.includes(q.priority as QuestionPriority)) {
    errors.push(`${path}.priority tidak dikenal: ${String(q.priority)}.`);
  }
  if (q.options !== undefined) {
    validateOptions(q.options, path, errors);
  }
}

function validateKelengkapan(kelengkapan: unknown, errors: string[]): void {
  const path = "kelengkapan";
  if (!isRecord(kelengkapan)) {
    errors.push(`${path} harus berupa objek.`);
    return;
  }
  for (const key of ["wajibTerisi", "wajibKosong", "wajibKonflik"] as const) {
    if (!isStringArray(kelengkapan[key])) {
      errors.push(`${path}.${key} harus array string.`);
    }
  }
  if (
    typeof kelengkapan.persenWajib !== "number" ||
    !Number.isFinite(kelengkapan.persenWajib) ||
    kelengkapan.persenWajib < 0 ||
    kelengkapan.persenWajib > 100
  ) {
    errors.push(`${path}.persenWajib harus angka di rentang 0..100.`);
  }
  if (typeof kelengkapan.siapGerbang1 !== "boolean") {
    errors.push(`${path}.siapGerbang1 harus boolean.`);
  }
}

/**
 * Validasi struktural `ReportDraft` v1.0.
 * Mengembalikan `{ ok: true }` atau daftar error berbahasa Indonesia.
 */
export function validateReportDraft(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ["ReportDraft harus berupa objek."] };
  }

  if (input.schemaVersion !== "1.0") {
    errors.push('schemaVersion harus "1.0".');
  }
  if (!isNonEmptyString(input.caseId)) {
    errors.push("caseId wajib berupa string tidak kosong.");
  }
  if (!isNullableString(input.createdAt)) {
    errors.push("createdAt harus string atau null.");
  }
  if (input.sintetis !== true) {
    errors.push("sintetis harus bernilai true.");
  }
  if (!isString(input.label)) {
    errors.push("label harus string.");
  }
  if (
    typeof input.incidentStatus !== "string" ||
    !["menunggu", "memeriksa", "disetujui", "terkirim"].includes(
      input.incidentStatus,
    )
  ) {
    errors.push(
      `incidentStatus tidak dikenal: ${String(input.incidentStatus)}.`,
    );
  }

  validateExtraction(input.extraction, errors);

  if (!Array.isArray(input.evidence)) {
    errors.push("evidence harus berupa array.");
  } else {
    input.evidence.forEach((item, i) => validateEvidenceItem(item, i, errors));
  }

  const victim = input.victim;
  if (!isRecord(victim)) {
    errors.push("victim harus berupa objek.");
  } else {
    validateExtractedField(
      victim.name,
      "victim.name",
      errors,
      expectNonEmptyString,
    );
    validateExtractedField(
      victim.phone,
      "victim.phone",
      errors,
      expectNonEmptyString,
    );
    validateExtractedField(
      victim.email,
      "victim.email",
      errors,
      expectNonEmptyString,
    );
  }

  const incident = input.incident;
  if (!isRecord(incident)) {
    errors.push("incident harus berupa objek.");
  } else {
    validateExtractedField(
      incident.occurredAt,
      "incident.occurredAt",
      errors,
      (value, path, errs) => {
        if (!isIsoDateOrDateTime(value)) {
          errs.push(`${path} harus tanggal ISO-8601 (YYYY-MM-DD atau YYYY-MM-DDTHH:MM:00+07:00).`);
        }
      },
    );
    validateExtractedField(
      incident.channel,
      "incident.channel",
      errors,
      (value, path, errs) => {
        if (!INCIDENT_CHANNELS.includes(value as (typeof INCIDENT_CHANNELS)[number])) {
          errs.push(
            `${path} harus salah satu: ${INCIDENT_CHANNELS.join(", ")} (didapat ${String(value)}).`,
          );
        }
      },
    );
    validateExtractedField(
      incident.modus,
      "incident.modus",
      errors,
      expectNonEmptyString,
    );
    validateExtractedField(
      incident.lossAmount,
      "incident.lossAmount",
      errors,
      (value, path, errs) => {
        if (!isInteger(value) || value < 0) {
          errs.push(`${path} harus integer rupiah >= 0.`);
        }
      },
    );
    validateExtractedField(
      incident.paymentMethod,
      "incident.paymentMethod",
      errors,
      (value, path, errs) => {
        if (!PAYMENT_METHODS.includes(value as (typeof PAYMENT_METHODS)[number])) {
          errs.push(
            `${path} harus salah satu: ${PAYMENT_METHODS.join(", ")} (didapat ${String(value)}).`,
          );
        }
      },
    );
    validateExtractedField(
      incident.referenceNumber,
      "incident.referenceNumber",
      errors,
      expectNonEmptyString,
    );
    validateExtractedField(
      incident.bankTargets,
      "incident.bankTargets",
      errors,
      expectBankTargets,
    );
  }

  const counterparty = input.counterparty;
  if (!isRecord(counterparty)) {
    errors.push("counterparty harus berupa objek.");
  } else {
    validateExtractedField(
      counterparty.sellerName,
      "counterparty.sellerName",
      errors,
      expectNonEmptyString,
    );
    validateExtractedField(
      counterparty.platform,
      "counterparty.platform",
      errors,
      expectNonEmptyString,
    );
    if (!isStringArray(counterparty.domains)) {
      errors.push("counterparty.domains harus array string.");
    }
    if (!isStringArray(counterparty.urls)) {
      errors.push("counterparty.urls harus array string.");
    }
    if (!isStringArray(counterparty.phones)) {
      errors.push("counterparty.phones harus array string.");
    }
  }

  if (!Array.isArray(input.timeline)) {
    errors.push("timeline harus berupa array.");
  } else {
    input.timeline.forEach((entry, i) => validateTimelineEntry(entry, i, errors));
  }

  if (!isStringArray(input.missingFields)) {
    errors.push("missingFields harus array string.");
  }

  if (!Array.isArray(input.openQuestions)) {
    errors.push("openQuestions harus berupa array.");
  } else {
    input.openQuestions.forEach((q, i) => validateOpenQuestion(q, i, errors));
  }

  validateKelengkapan(input.kelengkapan, errors);

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
