/**
 * BELA — mutasi field ReportDraft v1.0 untuk Gerbang 1 dan jawaban ask-back.
 *
 * Semua path divalidasi ketat; hasil selalu dihitung ulang dengan
 * `recomputeReportDraft` dan divalidasi dengan `validateReportDraft`.
 */

import type {
  BankTarget,
  ExtractedField,
  FieldOption,
  IncidentFields,
  ReportDraft,
} from "../contracts/report";
import {
  INCIDENT_CHANNELS,
  PAYMENT_METHODS,
  validateReportDraft,
} from "../contracts/report";
import { recomputeReportDraft } from "../extraction";
import type {
  IncidentRecord,
  QuestionRecord,
} from "../domain/types";
import { DomainError } from "./errors";

export type ScalarSection = "victim" | "incident" | "counterparty";

export type ParsedPath =
  | { kind: "scalar"; section: ScalarSection; key: string; path: string }
  | { kind: "bankTargets"; path: "incident.bankTargets" }
  | {
      kind: "bankTargetSub";
      index: number;
      key: "bank" | "accountNumber" | "accountHolder";
      path: string;
    };

const SCALAR_PATHS: Record<string, { section: ScalarSection; key: string }> = {
  "victim.name": { section: "victim", key: "name" },
  "victim.phone": { section: "victim", key: "phone" },
  "victim.email": { section: "victim", key: "email" },
  "counterparty.sellerName": { section: "counterparty", key: "sellerName" },
  "counterparty.platform": { section: "counterparty", key: "platform" },
  "incident.occurredAt": { section: "incident", key: "occurredAt" },
  "incident.channel": { section: "incident", key: "channel" },
  "incident.modus": { section: "incident", key: "modus" },
  "incident.lossAmount": { section: "incident", key: "lossAmount" },
  "incident.paymentMethod": { section: "incident", key: "paymentMethod" },
  "incident.referenceNumber": { section: "incident", key: "referenceNumber" },
};

const SUBFIELD_RE =
  /^incident\.bankTargets\[(\d+)\]\.(bank|accountNumber|accountHolder)$/;
const ISO_DATE_OR_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

export function parseFieldPath(rawPath: string): ParsedPath {
  const path = rawPath.trim();
  if (path === "incident.bankTargets") {
    return { kind: "bankTargets", path };
  }
  const scalar = SCALAR_PATHS[path];
  if (scalar) {
    return { kind: "scalar", section: scalar.section, key: scalar.key, path };
  }
  const m = SUBFIELD_RE.exec(path);
  if (m) {
    return {
      kind: "bankTargetSub",
      index: Number.parseInt(m[1], 10),
      key: m[2] as "bank" | "accountNumber" | "accountHolder",
      path,
    };
  }
  throw new DomainError("VALIDATION_ERROR", `Path field tidak dikenal: "${rawPath}".`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function emptyExtractedField<T>(): ExtractedField<T> {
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

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === "object") {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const ak = Object.keys(ao).sort();
    const bk = Object.keys(bo).sort();
    if (ak.length !== bk.length) return false;
    return ak.every((k, i) => k === bk[i] && deepEqual(ao[k], bo[k]));
  }
  return false;
}

const MAX_LOSS_AMOUNT = 1_000_000_000_000_000; // 1 kuadriliun rupiah
const MAX_TEXT_LENGTH = 100;
const MAX_ACCOUNT_TARGETS = 10;
const MARKUP_RE = /[<>]|javascript\s*:|data\s*:\s*text\/html|on\w+\s*=/i;
const REFUSAL_PHRASES = new Set([
  "tidak tahu",
  "tidak tau",
  "gak tahu",
  "ga tahu",
  "nggak tahu",
  "enggak tahu",
  "tidak yakin",
  "gak yakin",
  "ga yakin",
  "tidak ada",
  "gak ada",
  "tidak punya",
  "gak punya",
  "lupa",
  "tidak ingat",
  "gak ingat",
  "tidak bisa",
  "tidak mau",
  "skip",
  "lewati",
]);

/** Normalisasi penolakan/panik ("tidak tahu.", "gak tahu", dll.) -> skip. */
export function isRefusalAnswer(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return value.trim().length > 0;
  if (REFUSAL_PHRASES.has(normalized)) return true;
  // Varian dengan awalan sopan: "saya tidak tahu", "maaf gak tahu", dll.
  for (const phrase of REFUSAL_PHRASES) {
    if (normalized === phrase) return true;
    if (
      normalized.endsWith(` ${phrase}`) &&
      /^(saya|aku|maaf|mohon|kurang|belum)\b/.test(normalized)
    ) {
      return true;
    }
  }
  return false;
}

function assertNotRefusal(path: string, value: unknown): void {
  if (isRefusalAnswer(value)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Jawaban penolakan ("tidak tahu"/sejenisnya) tidak dapat dijadikan fakta untuk ${path}; gunakan lewati atau isi nilai valid.`,
    );
  }
}

function assertSafeText(
  path: string,
  value: unknown,
  opts: { max?: number; requireLetter?: boolean } = {},
): string {
  if (typeof value !== "string") {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} harus berupa teks.`,
    );
  }
  const max = opts.max ?? MAX_TEXT_LENGTH;
  const trimmed = value.trim();
  if (!trimmed) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} tidak boleh kosong.`,
    );
  }
  if (trimmed.length > max) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} terlalu panjang (maksimal ${max} karakter).`,
    );
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} mengandung karakter kontrol yang tidak valid.`,
    );
  }
  if (MARKUP_RE.test(trimmed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} mengandung markup/HTML yang tidak diizinkan.`,
    );
  }
  assertNotRefusal(path, trimmed);
  if (opts.requireLetter && !/\p{L}/u.test(trimmed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} harus memuat huruf.`,
    );
  }
  return trimmed;
}

function normalizePhoneValue(path: string, raw: unknown): string {
  const text = assertNotRefusal(path, raw) ?? "";
  void text;
  if (typeof raw !== "string" && typeof raw !== "number") {
    throw new DomainError("VALIDATION_ERROR", `Nilai ${path} harus berupa nomor telepon.`);
  }
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > 30) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nomor telepon ${path} tidak valid (panjang wajar 8–15 digit).`,
    );
  }
  if (!/^\+?[0-9()\s.-]+$/.test(trimmed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nomor telepon ${path} hanya boleh berisi angka, spasi, +, -, tanda kurung.`,
    );
  }
  const digits = trimmed.replace(/\D+/g, "");
  if (digits.length < 8 || digits.length > 15) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nomor telepon ${path} harus 8–15 digit.`,
    );
  }
  if (!/^(?:0|62|8)/.test(digits)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Format nomor telepon ${path} tidak dikenali (awali 0, 62, atau 8).`,
    );
  }
  return trimmed;
}

function normalizeEmailValue(path: string, raw: unknown): string {
  if (typeof raw !== "string") {
    throw new DomainError("VALIDATION_ERROR", `Nilai ${path} harus berupa email.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Format email ${path} tidak valid.`,
    );
  }
  assertNotRefusal(path, trimmed);
  return trimmed;
}

function normalizeDateValue(path: string, raw: unknown): string {
  if (typeof raw !== "string") {
    throw new DomainError("VALIDATION_ERROR", "Waktu kejadian harus string ISO-8601.");
  }
  const v = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(v);
  if (!match || !ISO_DATE_OR_DATETIME_RE.test(v)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Waktu kejadian harus tanggal ISO-8601 (YYYY-MM-DD atau YYYY-MM-DDTHH:MM:SS+07:00); didapat "${raw}".`,
    );
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const hour = match[4] ? Number.parseInt(match[4], 10) : 0;
  const minute = match[5] ? Number.parseInt(match[5], 10) : 0;
  const second = match[6] ? Number.parseInt(match[6], 10) : 0;
  if (
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Waktu kejadian tidak valid: "${raw}".`,
    );
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Tanggal kejadian tidak ada di kalender: "${raw}".`,
    );
  }
  const parsed = Date.parse(v);
  if (Number.isNaN(parsed)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Waktu kejadian tidak dapat diparse: "${raw}".`,
    );
  }
  // Tanggal mustahil di masa depan (beri toleransi 1 hari untuk zona waktu).
  if (parsed > Date.now() + 24 * 60 * 60 * 1000) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Waktu kejadian tidak boleh di masa depan: "${raw}".`,
    );
  }
  assertNotRefusal(path, v);
  return v;
}

function normalizeBankField(
  key: "bank" | "accountNumber" | "accountHolder",
  value: unknown,
  path: string,
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  if (key === "accountNumber") {
    if (typeof value !== "string" && typeof value !== "number") {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Nilai ${path} harus berupa nomor rekening atau null.`,
      );
    }
    const raw = String(value).trim();
    if (!raw) return null;
    assertNotRefusal(path, raw);
    if (!/^[0-9\s-]+$/.test(raw)) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Nomor rekening ${path} hanya boleh berisi angka.`,
      );
    }
    const digits = raw.replace(/\D+/g, "");
    if (digits.length < 6 || digits.length > 20) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Nomor rekening ${path} harus 6–20 digit.`,
      );
    }
    return digits;
  }
  if (key === "bank") {
    return assertSafeText(path, String(value), { max: 80, requireLetter: true });
  }
  return assertSafeText(path, String(value), { max: MAX_TEXT_LENGTH, requireLetter: true });
}

/** Validasi/normalisasi nilai input pengguna untuk field skalar (dipakai juga createIncident). */
export function normalizeUserScalarValue(
  fieldPath: string,
  rawValue: unknown,
): unknown {
  return normalizeScalarValue(fieldPath, rawValue);
}

export function normalizeBankTarget(
  raw: unknown,
  path = "incident.bankTargets",
): BankTarget {
  if (!isRecord(raw)) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Nilai ${path} harus berupa objek { bank, accountNumber, accountHolder }.`,
    );
  }
  return {
    bank: normalizeBankField("bank", raw.bank, `${path}.bank`),
    accountNumber: normalizeBankField(
      "accountNumber",
      raw.accountNumber,
      `${path}.accountNumber`,
    ),
    accountHolder: normalizeBankField(
      "accountHolder",
      raw.accountHolder,
      `${path}.accountHolder`,
    ),
  };
}

function parseLossAmount(value: unknown): number {
  const validate = (n: number): number => {
    if (
      !Number.isFinite(n) ||
      !Number.isInteger(n) ||
      n <= 0 ||
      n > MAX_LOSS_AMOUNT
    ) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Nominal kerugian harus integer rupiah > 0 dan dalam batas wajar.",
      );
    }
    return n;
  };
  if (typeof value === "number") return validate(value);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new DomainError("VALIDATION_ERROR", "Nominal kerugian kosong.");
    }
    assertNotRefusal("incident.lossAmount", trimmed);
    const plain = /^\d+$/.test(trimmed);
    const rupiah = /^(?:rp\.?\s*)?\d{1,3}(?:\.\d{3})+$/i.test(trimmed);
    if (!plain && !rupiah) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Nominal kerugian tidak valid: "${value}".`,
      );
    }
    const digits = trimmed.replace(/[^0-9]/g, "");
    if (digits.length > 16) {
      throw new DomainError("VALIDATION_ERROR", "Nominal kerugian terlalu besar.");
    }
    const n = Number.parseInt(digits, 10);
    return validate(n);
  }
  throw new DomainError(
    "VALIDATION_ERROR",
    "Nominal kerugian harus berupa angka rupiah.",
  );
}

function normalizeScalarValue(
  fieldPath: string,
  rawValue: unknown,
): unknown {
  if (fieldPath === "incident.lossAmount") {
    if (typeof rawValue === "boolean") {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Nominal kerugian harus berupa angka rupiah.",
      );
    }
    return parseLossAmount(rawValue);
  }
  if (fieldPath === "incident.channel") {
    if (typeof rawValue !== "string") {
      throw new DomainError("VALIDATION_ERROR", "Kanal insiden harus string.");
    }
    const v = rawValue.trim().toLowerCase();
    if (!(INCIDENT_CHANNELS as readonly string[]).includes(v)) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Kanal tidak dikenal: "${rawValue}". Pilihan: ${INCIDENT_CHANNELS.join(", ")}.`,
      );
    }
    return v;
  }
  if (fieldPath === "incident.paymentMethod") {
    if (typeof rawValue !== "string") {
      throw new DomainError("VALIDATION_ERROR", "Metode pembayaran harus string.");
    }
    const v = rawValue.trim().toLowerCase();
    if (!(PAYMENT_METHODS as readonly string[]).includes(v)) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Metode pembayaran tidak dikenal: "${rawValue}". Pilihan: ${PAYMENT_METHODS.join(", ")}.`,
      );
    }
    return v;
  }
  if (fieldPath === "incident.occurredAt") {
    return normalizeDateValue(fieldPath, rawValue);
  }
  if (fieldPath === "victim.phone") {
    return normalizePhoneValue(fieldPath, rawValue);
  }
  if (fieldPath === "victim.email") {
    return normalizeEmailValue(fieldPath, rawValue);
  }
  if (fieldPath === "victim.name" || fieldPath === "counterparty.sellerName") {
    if (typeof rawValue === "number") {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Nilai ${fieldPath} harus berupa nama (teks), bukan angka.`,
      );
    }
    return assertSafeText(fieldPath, rawValue, {
      max: MAX_TEXT_LENGTH,
      requireLetter: true,
    });
  }
  if (fieldPath === "counterparty.platform") {
    return assertSafeText(fieldPath, rawValue, { max: 80 });
  }
  if (fieldPath === "incident.referenceNumber") {
    if (typeof rawValue === "number") return String(rawValue);
    return assertSafeText(fieldPath, rawValue, { max: MAX_TEXT_LENGTH });
  }
  if (fieldPath === "incident.modus") {
    return assertSafeText(fieldPath, rawValue, { max: 120 });
  }
  // String fields fallback
  return assertSafeText(fieldPath, rawValue, { max: MAX_TEXT_LENGTH });
}

function normalizeBankTargetsValue(rawValue: unknown): BankTarget[] {
  let list: unknown;
  if (Array.isArray(rawValue)) {
    list = rawValue;
  } else if (isRecord(rawValue)) {
    list = [rawValue];
  } else {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Nilai incident.bankTargets harus array/objek rekening tujuan.",
    );
  }
  const arr = list as unknown[];
  if (arr.length === 0) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "incident.bankTargets tidak boleh kosong; gunakan null untuk mengosongkan.",
    );
  }
  if (arr.length > MAX_ACCOUNT_TARGETS) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `incident.bankTargets maksimal ${MAX_ACCOUNT_TARGETS} rekening.`,
    );
  }
  return arr.map((item, i) =>
    normalizeBankTarget(item, `incident.bankTargets[${i}]`),
  );
}

function normalizeForPath(path: ParsedPath, rawValue: unknown): unknown {
  if (path.kind === "scalar") {
    return normalizeScalarValue(path.path, rawValue);
  }
  if (path.kind === "bankTargets") {
    return normalizeBankTargetsValue(rawValue);
  }
  if (rawValue === null || rawValue === undefined) return null;
  return normalizeBankField(path.key, rawValue, path.path);
}

function matchOption(
  option: FieldOption,
  normalizedValue: unknown,
  path: ParsedPath,
): boolean {
  if (path.kind === "bankTargets") {
    if (Array.isArray(option)) {
      return deepEqual(option, normalizedValue);
    }
    if (Array.isArray(normalizedValue) && normalizedValue.length === 1) {
      return deepEqual(option, normalizedValue[0]);
    }
    return deepEqual(option, normalizedValue);
  }
  if (path.kind === "bankTargetSub") {
    if (Array.isArray(normalizedValue) && normalizedValue.length === 1) {
      return deepEqual(option, normalizedValue[0]);
    }
    return false;
  }
  return deepEqual(option, normalizedValue);
}

function rawLabelFor(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

export interface ApplyUserValueOptions {
  /** "edit" (Gerbang 1) default; "confirm" untuk jawaban ask-back. */
  mode?: "edit" | "confirm";
  /** Pilih opsi konflik berdasarkan indeks. */
  optionIndex?: number;
  /** Opsi eksplisit yang dipilih (mis. objek jawaban). */
  chosenOption?: unknown;
  rawLabel?: string;
  note?: string;
}

export interface ApplyUserValueResult {
  draft: ReportDraft;
  verification: "dikoreksi" | "terkonfirmasi" | "belum_ada";
}

export function applyUserValueDetailed(
  draft: ReportDraft,
  fieldPath: string,
  rawValue: unknown,
  opts: ApplyUserValueOptions = {},
): ApplyUserValueResult {
  const parsed = parseFieldPath(fieldPath);
  const next = JSON.parse(JSON.stringify(draft)) as ReportDraft;
  const mode = opts.mode ?? "edit";

  const getExistingField = (): ExtractedField<unknown> | null => {
    if (parsed.kind === "scalar") {
      const bag = next[parsed.section] as unknown as Record<
        string,
        ExtractedField<unknown>
      >;
      return bag[parsed.key] ?? null;
    }
    return next.incident.bankTargets as ExtractedField<unknown>;
  };

  const existing = getExistingField();
  let chosenOption = opts.chosenOption;
  let valueInput = rawValue;

  if (
    opts.optionIndex !== undefined &&
    opts.optionIndex !== null &&
    existing?.options
  ) {
    if (
      !Number.isInteger(opts.optionIndex) ||
      opts.optionIndex < 0 ||
      opts.optionIndex >= existing.options.length
    ) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `optionIndex ${opts.optionIndex} tidak tersedia untuk ${fieldPath}.`,
      );
    }
    chosenOption = existing.options[opts.optionIndex];
    valueInput = chosenOption;
  }

  // Nilai null / string kosong -> kosongkan field (kecuali subfield null tetap ditangani).
  const isEmptyInput =
    valueInput === null ||
    valueInput === undefined ||
    (typeof valueInput === "string" && valueInput.trim() === "");

  if (parsed.kind === "bankTargetSub") {
    let normalized: string | null;
    if (isEmptyInput) {
      normalized = null;
    } else {
      normalized = normalizeForPath(parsed, valueInput) as string | null;
    }
    const currentField = next.incident.bankTargets;
    const existingTargets: BankTarget[] = Array.isArray(currentField.value)
      ? currentField.value.map((t) => ({
          bank: t.bank ?? null,
          accountNumber: t.accountNumber ?? null,
          accountHolder: t.accountHolder ?? null,
        }))
      : [];
    while (existingTargets.length <= parsed.index) {
      existingTargets.push({
        bank: null,
        accountNumber: null,
        accountHolder: null,
      });
    }
    existingTargets[parsed.index] = {
      ...existingTargets[parsed.index],
      [parsed.key]: normalized,
    };
    const conflictOptions = currentField.options ?? [];
    const optionMatch = conflictOptions.some((opt) =>
      deepEqual(opt, existingTargets[parsed.index]),
    );
    let verification: "dikoreksi" | "terkonfirmasi" = "dikoreksi";
    if (currentField.verification === "konflik" && optionMatch) {
      verification = "terkonfirmasi";
    } else if (mode === "confirm" && optionMatch) {
      verification = "terkonfirmasi";
    }
    const raw =
      opts.rawLabel ??
      `Koreksi pengguna pada rekening tujuan: ${parsed.key} = ${
        normalized === null ? "(kosong)" : normalized
      }`;
    const newField: ExtractedField<BankTarget[]> = {
      value: existingTargets,
      raw,
      confidence: 1.0,
      source: "user_input",
      evidenceId: null,
      evidenceIds: [],
      verification,
      ...(opts.note ? { note: opts.note } : {}),
    };
    next.incident.bankTargets = newField;
  } else if (parsed.kind === "bankTargets") {
    if (isEmptyInput) {
      next.incident.bankTargets =
        emptyExtractedField<BankTarget[]>() as IncidentFields["bankTargets"];
    } else {
      const normalized = normalizeForPath(parsed, valueInput);
      const conflictOptions = existing?.options ?? [];
      const optionMatch = conflictOptions.some((opt) =>
        matchOption(opt, normalized, parsed),
      );
      let verification: "dikoreksi" | "terkonfirmasi" = "dikoreksi";
      if (chosenOption !== undefined) {
        const chosenMatch = conflictOptions.some((opt) =>
          matchOption(opt, normalized, parsed) ||
          matchOption(opt, valueInput, parsed),
        );
        if (chosenMatch || existing?.verification === "konflik") {
          verification = "terkonfirmasi";
        }
      } else if (existing?.verification === "konflik" && optionMatch) {
        verification = "terkonfirmasi";
      } else if (mode === "confirm") {
        if (!existing?.value || deepEqual(existing.value, normalized)) {
          verification = "terkonfirmasi";
        } else if (optionMatch) {
          verification = "terkonfirmasi";
        }
      }
      const raw =
        opts.rawLabel ?? `Koreksi pengguna: ${rawLabelFor(normalized)}`;
      next.incident.bankTargets = {
        value: normalized as BankTarget[],
        raw,
        confidence: 1.0,
        source: "user_input",
        evidenceId: null,
        evidenceIds: [],
        verification,
        ...(opts.note ? { note: opts.note } : {}),
      };
    }
  } else {
    // scalar
    const bag = next[parsed.section] as unknown as Record<
      string,
      ExtractedField<unknown>
    >;
    if (isEmptyInput) {
      bag[parsed.key] = emptyExtractedField<unknown>();
    } else {
      const normalized = normalizeForPath(parsed, valueInput);
      const conflictOptions = existing?.options ?? [];
      const optionMatch = conflictOptions.some((opt) =>
        deepEqual(opt, normalized),
      );
      let verification: "dikoreksi" | "terkonfirmasi" = "dikoreksi";
      if (existing?.verification === "konflik" && optionMatch) {
        verification = "terkonfirmasi";
      } else if (chosenOption !== undefined) {
        if (optionMatch || deepEqual(chosenOption, normalized)) {
          verification = "terkonfirmasi";
        }
      } else if (mode === "confirm") {
        if (!existing?.value || deepEqual(existing.value, normalized)) {
          verification = "terkonfirmasi";
        } else if (optionMatch) {
          verification = "terkonfirmasi";
        }
      }
      const raw =
        opts.rawLabel ?? `Koreksi pengguna: ${rawLabelFor(normalized)}`;
      bag[parsed.key] = {
        value: normalized,
        raw,
        confidence: 1.0,
        source: "user_input",
        evidenceId: null,
        evidenceIds: [],
        verification,
        ...(opts.note ? { note: opts.note } : {}),
      };
    }
  }

  let recomputed = recomputeReportDraft(next);
  // Pastikan incidentStatus tidak berubah oleh mutasi ini.
  recomputed = { ...recomputed, incidentStatus: draft.incidentStatus };
  const validation = validateReportDraft(recomputed);
  if (!validation.ok) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Draft tidak valid setelah perubahan ${fieldPath}: ${validation.errors.join(" ")}`,
      { details: { errors: validation.errors } },
    );
  }

  let verification: "dikoreksi" | "terkonfirmasi" | "belum_ada" = "belum_ada";
  if (parsed.kind === "scalar") {
    verification = (
      recomputed[parsed.section] as unknown as Record<
        string,
        ExtractedField<unknown>
      >
    )[parsed.key].verification as "dikoreksi" | "terkonfirmasi" | "belum_ada";
  } else if (parsed.kind === "bankTargets") {
    verification = recomputed.incident.bankTargets
      .verification as "dikoreksi" | "terkonfirmasi" | "belum_ada";
  } else {
    verification = recomputed.incident.bankTargets
      .verification as "dikoreksi" | "terkonfirmasi" | "belum_ada";
  }
  return { draft: recomputed, verification };
}

export function applyUserValue(
  draft: ReportDraft,
  fieldPath: string,
  rawValue: unknown,
  opts: ApplyUserValueOptions = {},
): ReportDraft {
  return applyUserValueDetailed(draft, fieldPath, rawValue, opts).draft;
}

export interface AnswerTargetQuestion {
  field: string;
  options?: FieldOption[];
}

export function applyAnswerToField(
  draft: ReportDraft,
  question: AnswerTargetQuestion,
  answerValue: unknown,
): ReportDraft {
  return applyUserValue(draft, question.field, answerValue, {
    mode: "confirm",
    rawLabel: `Jawaban pengguna untuk ${question.field}: ${rawLabelFor(answerValue)}`,
  });
}

/**
 * Sinkronkan daftar pertanyaan draft ke record.questions:
 * - mempertahankan status/jawaban/dijawabPada/id pertanyaan yang sama field-nya,
 * - pertanyaan baru default `terbuka`,
 * - pertanyaan `terbuka` yang sudah tidak ada di openQuestions (terselesaikan) dibuang,
 * - pertanyaan yang sudah `dijawab`/`dilewati` tetap ditampilkan (riwayat).
 */
export function syncQuestions(
  record: IncidentRecord,
  draft: ReportDraft,
): QuestionRecord[] {
  const existing = Array.isArray(record.questions) ? record.questions : [];
  const byField = new Map<string, QuestionRecord>();
  for (const q of existing) {
    if (!byField.has(q.field)) byField.set(q.field, q);
  }
  const openFields = new Set(draft.openQuestions.map((q) => q.field));
  const usedIds = new Set<string>();
  for (const q of draft.openQuestions) {
    const prev = byField.get(q.field);
    if (prev) usedIds.add(prev.id);
  }
  let maxId = 0;
  for (const q of existing) {
    const m = /^q_(\d+)$/.exec(q.id);
    if (m) maxId = Math.max(maxId, Number.parseInt(m[1], 10));
  }
  const freshId = (): string => {
    maxId += 1;
    let id = `q_${String(maxId).padStart(2, "0")}`;
    while (usedIds.has(id)) {
      maxId += 1;
      id = `q_${String(maxId).padStart(2, "0")}`;
    }
    usedIds.add(id);
    return id;
  };

  const next: QuestionRecord[] = [];
  for (const q of draft.openQuestions) {
    const prev = byField.get(q.field);
    if (prev) {
      next.push({
        id: prev.id,
        field: q.field,
        question: q.question,
        reason: q.reason,
        priority: q.priority,
        options: q.options ? [...q.options] : undefined,
        status: prev.status,
        jawaban: prev.jawaban,
        dijawabPada: prev.dijawabPada,
      });
      usedIds.add(prev.id);
    } else {
      let id = q.id?.trim() ? q.id : freshId();
      if (usedIds.has(id)) id = freshId();
      usedIds.add(id);
      next.push({
        id,
        field: q.field,
        question: q.question,
        reason: q.reason,
        priority: q.priority,
        options: q.options ? [...q.options] : undefined,
        status: "terbuka",
        jawaban: null,
        dijawabPada: null,
      });
    }
  }
  for (const prev of existing) {
    if (openFields.has(prev.field)) continue;
    if (prev.status === "dijawab" || prev.status === "dilewati") {
      if (!next.some((q) => q.id === prev.id)) {
        next.push(prev);
      }
    }
  }
  // L02-03: tegakkan maksimal 3 pertanyaan prioritas tinggi berstatus terbuka
  // sekaligus. Sisanya tetap tersimpan sebagai antrean dan dipromosikan saat
  // batch aktif dijawab/dilewati.
  let activeHigh = 0;
  for (const q of next) {
    if (q.priority !== "tinggi") continue;
    if (q.status !== "terbuka" && q.status !== "antrean") continue;
    if (activeHigh < 3) {
      q.status = "terbuka";
      activeHigh += 1;
    } else {
      q.status = "antrean";
    }
  }
  record.questions = next;
  return next;
}

export interface FactEntry {
  id: string;
  factId: string;
  path: string;
  value: unknown;
  confidence: number;
  source: string | null;
  evidenceId: string | null;
  evidenceIds: string[];
  verification: string;
  raw: string | null;
}

const FACT_SCALAR_PATHS: Array<{ path: string; section: ScalarSection; key: string }> = [
  { path: "victim.name", section: "victim", key: "name" },
  { path: "victim.phone", section: "victim", key: "phone" },
  { path: "victim.email", section: "victim", key: "email" },
  { path: "counterparty.sellerName", section: "counterparty", key: "sellerName" },
  { path: "counterparty.platform", section: "counterparty", key: "platform" },
  { path: "incident.occurredAt", section: "incident", key: "occurredAt" },
  { path: "incident.channel", section: "incident", key: "channel" },
  { path: "incident.modus", section: "incident", key: "modus" },
  { path: "incident.lossAmount", section: "incident", key: "lossAmount" },
  { path: "incident.paymentMethod", section: "incident", key: "paymentMethod" },
  { path: "incident.referenceNumber", section: "incident", key: "referenceNumber" },
];

/** Daftar field ReportDraft yang dapat dikoreksi untuk amplop `fakta`. */
export function listReportFacts(report: ReportDraft): FactEntry[] {
  const facts: FactEntry[] = [];
  for (const { path, section, key } of FACT_SCALAR_PATHS) {
    const field = (
      report[section] as unknown as Record<string, ExtractedField<unknown>>
    )[key];
    if (!field) continue;
    facts.push({
      id: path,
      factId: path,
      path,
      value: field.value,
      confidence: field.confidence,
      source: field.source,
      evidenceId: field.evidenceId,
      evidenceIds: [...field.evidenceIds],
      verification: field.verification,
      raw: field.raw,
    });
  }
  const bt = report.incident.bankTargets;
  const targets = Array.isArray(bt.value) ? bt.value : [];
  const count = Math.max(targets.length, 1);
  for (let i = 0; i < count; i++) {
    const target = targets[i] ?? {
      bank: null,
      accountNumber: null,
      accountHolder: null,
    };
    for (const key of ["bank", "accountNumber", "accountHolder"] as const) {
      const path = `incident.bankTargets[${i}].${key}`;
      facts.push({
        id: path,
        factId: path,
        path,
        value: target[key] ?? null,
        confidence: bt.confidence,
        source: bt.source,
        evidenceId: bt.evidenceId,
        evidenceIds: [...bt.evidenceIds],
        verification: bt.verification,
        raw: bt.raw,
      });
    }
  }
  return facts;
}

export function readFieldForPath(
  report: ReportDraft,
  path: string,
): { field: ExtractedField<unknown>; value: unknown } {
  const parsed = parseFieldPath(path);
  if (parsed.kind === "scalar") {
    const field = (
      report[parsed.section] as unknown as Record<
        string,
        ExtractedField<unknown>
      >
    )[parsed.key];
    return { field, value: field?.value ?? null };
  }
  const field = report.incident.bankTargets as ExtractedField<unknown>;
  if (parsed.kind === "bankTargets") {
    return { field, value: field.value ?? null };
  }
  const arr = Array.isArray(field.value) ? field.value : [];
  const target = arr[parsed.index] as BankTarget | undefined;
  return { field, value: target ? (target[parsed.key] ?? null) : null };
}
