/**
 * BELA — kontrak draft JSON laporan (Sprint 0, ASUMSI DRAFT).
 *
 * CATATAN: Ini adalah asumsi draft Sprint 0 milik Backend. Kontrak final
 * dimiliki BELA AI di `docs/EXTRACTION-CONTRACT.md`; bila berbeda, kontrak
 * AI yang berlaku dan file ini diperbarui. Nama field dipertahankan sesuai
 * kesepakatan Sprint 0.
 *
 * Validator di sini ringan (tanpa dependensi runtime) dan memeriksa bentuk
 * dasar + rentang confidence (0..1).
 */

export type IncidentStatus = "menunggu" | "memeriksa" | "disetujui" | "terkirim";

export type FieldSource =
  | "screenshot_chat"
  | "bukti_transfer"
  | "mutasi"
  | "user_input"
  | "agent_inference";

export type VerificationStatus =
  | "belum_diverifikasi"
  | "terkonfirmasi"
  | "dikoreksi"
  | "konflik";

export interface ExtractedField<T> {
  value: T | null;
  /** Rentang 0..1. */
  confidence: number;
  source: FieldSource;
  evidenceId: string | null;
  verification: VerificationStatus;
}

export interface BankTarget {
  bank: string;
  accountNumber: string;
  accountHolder: string | null;
}

export type EvidenceKind = "screenshot_chat" | "bukti_transfer" | "mutasi" | "tautan";

export interface ReportTimelineEntry {
  at: string | null;
  label: string;
  detail: string;
  source: FieldSource;
  evidenceId: string | null;
  confidence: number;
}

export interface ReportEvidence {
  id: string;
  kind: EvidenceKind;
  fileName: string;
  uploadedAt: string;
}

export interface OpenQuestion {
  id: string;
  field: string;
  question: string;
  reason: string;
}

export interface ReportDraft {
  schemaVersion: "0.1";
  caseId: string;
  createdAt: string;
  victim: {
    name: ExtractedField<string>;
    phone: ExtractedField<string>;
    email: ExtractedField<string>;
  };
  incident: {
    occurredAt: ExtractedField<string>;
    channel: ExtractedField<string>;
    modus: ExtractedField<string>;
    lossAmount: ExtractedField<number>;
    bankTargets: ExtractedField<BankTarget[]>;
  };
  timeline: ReportTimelineEntry[];
  counterparty: {
    domains: string[];
    urls: string[];
    phones: string[];
  };
  evidence: ReportEvidence[];
  missingFields: string[];
  openQuestions: OpenQuestion[];
}

export const FIELD_SOURCES: readonly FieldSource[] = [
  "screenshot_chat",
  "bukti_transfer",
  "mutasi",
  "user_input",
  "agent_inference",
];

export const VERIFICATION_STATUSES: readonly VerificationStatus[] = [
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

export const REQUIRED_EXTRACTED_FIELDS = [
  "victim.name",
  "incident.occurredAt",
  "incident.channel",
  "incident.modus",
  "incident.lossAmount",
  "incident.bankTargets",
] as const;

/**
 * Kontak korban minimal salah satu: phone ATAU email (lihat docs/SPEC.md).
 * Gunakan `hasMinimalContact` untuk memeriksa syarat ini.
 */
export const REQUIRED_CONTACT_FIELDS = [
  "victim.phone",
  "victim.email",
] as const;

/**
 * Helper "minimal salah satu": true bila phone atau email korban terisi
 * (bukan null dan bukan string kosong/spasi).
 */
export function hasMinimalContact(victim: ReportDraft["victim"]): boolean {
  const filled = (field: ExtractedField<string>): boolean =>
    typeof field.value === "string" && field.value.trim().length > 0;
  return filled(victim.phone) || filled(victim.email);
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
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

function validateExtractedField(
  value: unknown,
  path: string,
  errors: string[],
  validateValue: (v: unknown, p: string, e: string[]) => void,
): void {
  if (!isRecord(value)) {
    errors.push(`${path} harus berupa objek ExtractedField.`);
    return;
  }
  checkConfidence(value.confidence, path, errors);
  if (!FIELD_SOURCES.includes(value.source as FieldSource)) {
    errors.push(`${path}.source tidak dikenal: ${String(value.source)}.`);
  }
  if (value.evidenceId !== null && !isString(value.evidenceId)) {
    errors.push(`${path}.evidenceId harus string atau null.`);
  }
  if (!VERIFICATION_STATUSES.includes(value.verification as VerificationStatus)) {
    errors.push(
      `${path}.verification tidak dikenal: ${String(value.verification)}.`,
    );
  }
  if (value.value !== null && value.value !== undefined) {
    validateValue(value.value, `${path}.value`, errors);
  }
}

/**
 * Validasi ringan kontrak ReportDraft.
 * Mengembalikan `{ ok: true }` atau daftar error berbahasa Indonesia.
 */
export function validateReportDraft(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ["ReportDraft harus berupa objek."] };
  }

  if (input.schemaVersion !== "0.1") {
    errors.push('schemaVersion harus "0.1".');
  }
  if (!isString(input.caseId) || input.caseId.trim() === "") {
    errors.push("caseId wajib berupa string tidak kosong.");
  }
  if (!isString(input.createdAt) || Number.isNaN(Date.parse(input.createdAt))) {
    errors.push("createdAt harus string tanggal ISO yang valid.");
  }

  const victim = input.victim;
  if (!isRecord(victim)) {
    errors.push("victim harus berupa objek.");
  } else {
    const expectString = (v: unknown, p: string, e: string[]) => {
      if (!isString(v)) e.push(`${p} harus string.`);
    };
    validateExtractedField(victim.name, "victim.name", errors, expectString);
    validateExtractedField(victim.phone, "victim.phone", errors, expectString);
    validateExtractedField(victim.email, "victim.email", errors, expectString);
  }

  const incident = input.incident;
  if (!isRecord(incident)) {
    errors.push("incident harus berupa objek.");
  } else {
    const expectString = (v: unknown, p: string, e: string[]) => {
      if (!isString(v)) e.push(`${p} harus string.`);
    };
    const expectNumber = (v: unknown, p: string, e: string[]) => {
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
        e.push(`${p} harus angka >= 0.`);
      }
    };
    const expectBankTargets = (v: unknown, p: string, e: string[]) => {
      if (!Array.isArray(v)) {
        e.push(`${p} harus array bank target.`);
        return;
      }
      v.forEach((target, i) => {
        if (!isRecord(target)) {
          e.push(`${p}[${i}] harus berupa objek.`);
          return;
        }
        if (!isString(target.bank) || target.bank.trim() === "") {
          e.push(`${p}[${i}].bank wajib string tidak kosong.`);
        }
        if (
          !isString(target.accountNumber) ||
          target.accountNumber.trim() === ""
        ) {
          e.push(`${p}[${i}].accountNumber wajib string tidak kosong.`);
        }
        if (
          target.accountHolder !== null &&
          !isString(target.accountHolder)
        ) {
          e.push(`${p}[${i}].accountHolder harus string atau null.`);
        }
      });
    };

    validateExtractedField(
      incident.occurredAt,
      "incident.occurredAt",
      errors,
      expectString,
    );
    validateExtractedField(
      incident.channel,
      "incident.channel",
      errors,
      expectString,
    );
    validateExtractedField(
      incident.modus,
      "incident.modus",
      errors,
      expectString,
    );
    validateExtractedField(
      incident.lossAmount,
      "incident.lossAmount",
      errors,
      expectNumber,
    );
    validateExtractedField(
      incident.bankTargets,
      "incident.bankTargets",
      errors,
      expectBankTargets,
    );
  }

  if (!Array.isArray(input.timeline)) {
    errors.push("timeline harus berupa array.");
  } else {
    input.timeline.forEach((entry, i) => {
      const p = `timeline[${i}]`;
      if (!isRecord(entry)) {
        errors.push(`${p} harus berupa objek.`);
        return;
      }
      if (entry.at !== null && !isString(entry.at)) {
        errors.push(`${p}.at harus string atau null.`);
      }
      if (!isString(entry.label)) errors.push(`${p}.label harus string.`);
      if (!isString(entry.detail)) errors.push(`${p}.detail harus string.`);
      if (!FIELD_SOURCES.includes(entry.source as FieldSource)) {
        errors.push(`${p}.source tidak dikenal: ${String(entry.source)}.`);
      }
      if (entry.evidenceId !== null && !isString(entry.evidenceId)) {
        errors.push(`${p}.evidenceId harus string atau null.`);
      }
      checkConfidence(entry.confidence, p, errors);
    });
  }

  const counterparty = input.counterparty;
  if (!isRecord(counterparty)) {
    errors.push("counterparty harus berupa objek.");
  } else {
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

  if (!Array.isArray(input.evidence)) {
    errors.push("evidence harus berupa array.");
  } else {
    input.evidence.forEach((item, i) => {
      const p = `evidence[${i}]`;
      if (!isRecord(item)) {
        errors.push(`${p} harus berupa objek.`);
        return;
      }
      if (!isString(item.id)) errors.push(`${p}.id harus string.`);
      if (!EVIDENCE_KINDS.includes(item.kind as EvidenceKind)) {
        errors.push(`${p}.kind tidak dikenal: ${String(item.kind)}.`);
      }
      if (!isString(item.fileName)) errors.push(`${p}.fileName harus string.`);
      if (!isString(item.uploadedAt)) {
        errors.push(`${p}.uploadedAt harus string.`);
      }
    });
  }

  if (!isStringArray(input.missingFields)) {
    errors.push("missingFields harus array string.");
  }

  if (!Array.isArray(input.openQuestions)) {
    errors.push("openQuestions harus berupa array.");
  } else {
    input.openQuestions.forEach((q, i) => {
      const p = `openQuestions[${i}]`;
      if (!isRecord(q)) {
        errors.push(`${p} harus berupa objek.`);
        return;
      }
      for (const key of ["id", "field", "question", "reason"] as const) {
        if (!isString(q[key])) {
          errors.push(`${p}.${key} harus string.`);
        }
      }
    });
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
