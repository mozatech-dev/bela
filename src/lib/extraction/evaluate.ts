/**
 * BELA AI — evaluasi 10 kasus uji sintetis (Sprint 2).
 *
 * Menjalankan pipeline nyata: fixture -> extractEvidence -> buildReportDraft ->
 * validateReportDraft, lalu membandingkan hasil dengan `harapan` tiap fixture.
 *
 * Jalankan:
 *   npx tsx src/lib/extraction/evaluation-cli.ts
 */

import { isDeepStrictEqual } from "node:util";

import type {
  BankTarget,
  ExtractedField,
  ReportDraft,
  ValidationResult,
} from "../contracts/report";
import { REQUIRED_FIELD_PATHS, validateReportDraft } from "../contracts/report";
import { confidenceBand, type ConfidenceBand } from "./confidence";
import { buildReportDraft } from "./buildReportDraft";
import { extractEvidence, type ExtractionOutput } from "./extractEvidence";
import {
  buildFixtureInputs,
  getFixtureCase,
  getFixtureFileName,
  loadFixtureCases,
} from "./fixtures";

export interface HarapanFixture {
  extractionStatus?: string;
  siapGerbang1?: boolean;
  mode?: string;
  modesUsed?: string[];
  nilai?: Record<string, unknown>;
  nilaiHarusKosong?: Record<string, null>;
  nilaiHarusBukan?: Record<string, unknown>;
  konflikFields?: string[];
  conflictOptions?: Record<string, unknown[]>;
  missingFields?: string[];
  questionsHigh?: string[];
  totalQuestions?: number;
  fallbackEvidence?: string[];
  unreadableEvidence?: string[];
  warningsInclude?: string[];
  errorsInclude?: string[];
  confidenceMax?: Record<string, number>;
  fieldSources?: Record<string, string>;
}

export type FieldOutcome =
  | "benar"
  | "salah"
  | "kosong_benar"
  | "kosong_tak_terduga";

export interface FieldCheck {
  caseId: string;
  path: string;
  required: boolean;
  expected: unknown;
  actual: unknown;
  outcome: FieldOutcome;
  confidence: number;
  band: ConfidenceBand | null;
  verification: string | null;
  source: string | null;
  asked: boolean;
}

export interface AntiJebakanCheck {
  path: string;
  forbidden: unknown;
  actual: unknown;
  lulus: boolean;
}

export interface EvidenceEvaluation {
  id: string;
  kind: string;
  mode: string;
  unreadable: boolean;
  ok: boolean;
  lineCount: number;
  fieldsCount: number;
  fallback: boolean;
  fallbackMaxFieldConfidence: number | null;
  fallbackCapRespected: boolean;
}

export interface CaseEvaluation {
  caseId: string;
  file: string | null;
  catatan: string;
  passed: boolean;
  validation: ValidationResult;
  extractionStatus: string;
  expectedExtractionStatus: string | null;
  statusMatch: boolean;
  extractionMode: string;
  modesUsed: string[];
  modeMatch: boolean;
  siapGerbang1: boolean;
  expectedSiapGerbang1: boolean | null;
  siapMatch: boolean;
  missingFieldsMatch: boolean;
  questionsHighMatch: boolean;
  totalQuestionsMatch: boolean;
  konflikMatch: boolean;
  fields: FieldCheck[];
  fieldCounts: Record<FieldOutcome, number>;
  requiredFieldCounts: Record<FieldOutcome, number>;
  antiJebakan: AntiJebakanCheck[];
  openQuestions: Array<{
    id: string;
    field: string;
    priority: string;
    reason: string;
    hasOptions: boolean;
  }>;
  conflicts: Array<{ path: string; options: unknown[] }>;
  evidence: EvidenceEvaluation[];
  timelineCount: number;
  kelengkapan: {
    wajibTerisi: number;
    wajibKosong: number;
    wajibKonflik: number;
    persenWajib: number;
    siapGerbang1: boolean;
  };
  warnings: string[];
  errors: string[];
  attempts: number;
}

export interface EvaluationSummary {
  totalCases: number;
  passedCases: number;
  fieldOutcomes: Record<FieldOutcome, number>;
  requiredFieldOutcomes: Record<FieldOutcome, number>;
  optionalFieldOutcomes: Record<FieldOutcome, number>;
  confidenceBandsNonEmptyChecks: Record<ConfidenceBand, number>;
  antiJebakanTotal: number;
  antiJebakanLulus: number;
  evidenceTotal: number;
  evidenceByMode: {
    vision_llm: number;
    mock_vision: number;
    fallback_deterministic: number;
    gagal: number;
  };
  fallbackEvidenceCount: number;
  fallbackCapRespected: boolean;
  unreadableEvidenceCount: number;
  conflictCases: number;
  conflictFields: number;
  askBackCases: number;
  askBackHighPriorityFields: number;
  askBackMediumPriorityFields: number;
  totalOpenQuestions: number;
  casesSiapGerbang1: number;
  casesBelumSiap: number;
  lowConfidenceRequiredFields: FieldCheck[];
  statusCounts: Record<string, number>;
  modeCounts: Record<string, number>;
  totalWarnings: number;
  totalErrors: number;
  timelineEvents: number;
  validationFailures: number;
}

export interface EvaluationResult {
  generatedBy: string;
  mode: "fixture";
  note: string;
  summary: EvaluationSummary;
  cases: CaseEvaluation[];
}

function emptyOutcomeCounts(): Record<FieldOutcome, number> {
  return {
    benar: 0,
    salah: 0,
    kosong_benar: 0,
    kosong_tak_terduga: 0,
  };
}

function getFieldObject(
  report: ReportDraft,
  fieldPath: string,
): ExtractedField<unknown> | null {
  if (/^incident\.bankTargets\[\d+\]\./.test(fieldPath)) {
    return report.incident.bankTargets as ExtractedField<unknown>;
  }
  const [sec, key] = fieldPath.split(".");
  if (sec === "victim") {
    return (report.victim as unknown as Record<string, ExtractedField<unknown>>)[key];
  }
  if (sec === "incident") {
    return (report.incident as unknown as Record<string, ExtractedField<unknown>>)[key];
  }
  if (sec === "counterparty") {
    const bag = report.counterparty as unknown as Record<
      string,
      ExtractedField<unknown>
    >;
    return bag[key] ?? null;
  }
  return null;
}

export function getReportValue(report: ReportDraft, fieldPath: string): unknown {
  const m = /^incident\.bankTargets\[(\d+)\]\.(bank|accountNumber|accountHolder)$/.exec(
    fieldPath,
  );
  if (m) {
    const val = report.incident.bankTargets.value;
    if (!Array.isArray(val)) return null;
    const item = val[Number(m[1])] as BankTarget | undefined;
    if (!item) return null;
    return item[m[2] as keyof BankTarget] ?? null;
  }
  const field = getFieldObject(report, fieldPath);
  return field ? field.value : undefined;
}

function listConflictPaths(report: ReportDraft): string[] {
  const out: string[] = [];
  const scan = (prefix: string, obj: object): void => {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v && typeof v === "object" && "verification" in v) {
        if ((v as ExtractedField<unknown>).verification === "konflik") {
          out.push(`${prefix}.${k}`);
        }
      }
    }
  };
  scan("victim", report.victim);
  scan("incident", report.incident);
  scan("counterparty", report.counterparty);
  return out.sort();
}

const REQUIRED_SET = new Set<string>(REQUIRED_FIELD_PATHS);

function requiredFlag(path: string): boolean {
  return REQUIRED_SET.has(path);
}

export async function evaluateCase(
  caseId: string,
): Promise<CaseEvaluation> {
  const fx = getFixtureCase(caseId);
  if (!fx) throw new Error(`Fixture tidak ditemukan: ${caseId}`);
  const harapan = (fx.harapan ?? {}) as HarapanFixture;
  const inputs = buildFixtureInputs(caseId);

  const outputs: ExtractionOutput[] = [];
  for (const inp of inputs) outputs.push(await extractEvidence(inp));

  const draft = await buildReportDraft({
    caseId: fx.caseId,
    createdAt: fx.createdAt ?? null,
    referenceDate: fx.referenceDate,
    victim: fx.konteks_pelapor
      ? {
          name: fx.konteks_pelapor.nama,
          phone: fx.konteks_pelapor.telepon,
          email: fx.konteks_pelapor.email,
        }
      : undefined,
    evidence: fx.evidence.map((e, i) => ({
      input: inputs[i],
      fileName: e.file ?? null,
      uploadedAt: e.uploadedAt ?? null,
    })),
  });

  const validation = validateReportDraft(draft);
  const fields: FieldCheck[] = [];
  const seenPaths = new Set<string>();

  const addFieldCheck = (path: string, expected: unknown): void => {
    if (seenPaths.has(path)) return;
    seenPaths.add(path);
    const actual = getReportValue(draft, path);
    const field = getFieldObject(draft, path);
    const confidence = field?.confidence ?? 0;
    const actualIsNull = actual === null || actual === undefined;
    const expectedIsNull = expected === null || expected === undefined;
    let outcome: FieldOutcome;
    if (actualIsNull) {
      outcome = expectedIsNull ? "kosong_benar" : "kosong_tak_terduga";
    } else if (isDeepStrictEqual(actual, expected)) {
      outcome = "benar";
    } else {
      outcome = "salah";
    }
    fields.push({
      caseId: fx.caseId,
      path,
      required: requiredFlag(path),
      expected: expected ?? null,
      actual: actual ?? null,
      outcome,
      confidence: actualIsNull ? 0 : confidence,
      band: actualIsNull ? null : confidenceBand(confidence),
      verification: actualIsNull ? null : (field?.verification ?? null),
      source: actualIsNull ? null : (field?.source ?? null),
      asked: draft.openQuestions.some((q) => q.field === path),
    });
  };

  const addBankTargetChecks = (expectedValue: unknown): void => {
    if (Array.isArray(expectedValue)) {
      // cek seluruh array (menangkap multi-rekening / urutan / jumlah entri)
      addFieldCheck("incident.bankTargets", expectedValue);
      const first = expectedValue[0] as BankTarget | undefined;
      for (const sub of ["bank", "accountNumber", "accountHolder"] as const) {
        addFieldCheck(
          `incident.bankTargets[0].${sub}`,
          first ? (first[sub] ?? null) : null,
        );
      }
    } else {
      for (const sub of ["bank", "accountNumber", "accountHolder"] as const) {
        addFieldCheck(`incident.bankTargets[0].${sub}`, null);
      }
    }
  };

  for (const [path, expected] of Object.entries(harapan.nilai ?? {})) {
    if (path === "incident.bankTargets") addBankTargetChecks(expected);
    else addFieldCheck(path, expected);
  }
  for (const path of Object.keys(harapan.nilaiHarusKosong ?? {})) {
    if (path === "incident.bankTargets") addBankTargetChecks(null);
    else addFieldCheck(path, null);
  }
  // lengkapi path wajib yang belum tercakup ekspektasi eksplisit
  for (const path of REQUIRED_FIELD_PATHS) {
    if (seenPaths.has(path)) continue;
    if (draft.missingFields.includes(path)) addFieldCheck(path, null);
  }

  const antiJebakan: AntiJebakanCheck[] = Object.entries(
    harapan.nilaiHarusBukan ?? {},
  ).map(([path, forbidden]) => {
    const actual = getReportValue(draft, path) ?? null;
    return {
      path,
      forbidden,
      actual,
      lulus: !isDeepStrictEqual(actual, forbidden),
    };
  });

  const conflicts = listConflictPaths(draft).map((path) => {
    const f = getFieldObject(draft, path);
    return { path, options: (f?.options ?? []) as unknown[] };
  });
  const conflictPathsSorted = conflicts.map((c) => c.path);
  const konflikMatch =
    harapan.konflikFields === undefined
      ? conflicts.length === 0
      : isDeepStrictEqual(
          conflictPathsSorted,
          [...harapan.konflikFields].sort(),
        ) &&
        Object.entries(harapan.conflictOptions ?? {}).every(([path, opts]) => {
          const f = getFieldObject(draft, path);
          return isDeepStrictEqual(f?.options ?? [], opts);
        });

  const questionsHigh = draft.openQuestions
    .filter((q) => q.priority === "tinggi")
    .map((q) => q.field)
    .sort();
  const questionsHighMatch =
    harapan.questionsHigh === undefined
      ? true
      : isDeepStrictEqual(questionsHigh, [...harapan.questionsHigh].sort());
  const totalQuestionsMatch =
    harapan.totalQuestions === undefined ||
    draft.openQuestions.length === harapan.totalQuestions;
  const missingFieldsMatch =
    harapan.missingFields === undefined ||
    isDeepStrictEqual(draft.missingFields, harapan.missingFields);

  const evidence: EvidenceEvaluation[] = outputs.map((out, i) => {
    const ev = fx.evidence[i];
    const fallback = out.extraction.mode === "fallback_deterministic";
    const confs = out.fields.map((f) => f.confidence);
    const maxConf = confs.length > 0 ? Math.max(...confs) : null;
    const capRespected = fallback ? (maxConf ?? 0) <= 0.7 : true;
    const rawLines = out.rawText
      ? out.rawText.split(/\r?\n/).filter((l) => l.trim().length > 0).length
      : 0;
    return {
      id: ev.evidence_id,
      kind: ev.sumber,
      mode: out.extraction.mode,
      unreadable: out.unreadable,
      ok: !out.unreadable,
      lineCount: rawLines,
      fieldsCount: out.fields.length,
      fallback,
      fallbackMaxFieldConfidence: fallback ? maxConf : null,
      fallbackCapRespected: capRespected,
    };
  });

  const fieldCounts = emptyOutcomeCounts();
  const requiredFieldCounts = emptyOutcomeCounts();
  for (const c of fields) {
    fieldCounts[c.outcome] += 1;
    if (c.required) requiredFieldCounts[c.outcome] += 1;
  }

  const statusMatch =
    harapan.extractionStatus === undefined ||
    draft.extraction.status === harapan.extractionStatus;
  const modeMatch =
    (harapan.mode === undefined || draft.extraction.mode === harapan.mode) &&
    (harapan.modesUsed === undefined ||
      isDeepStrictEqual(draft.extraction.modesUsed, harapan.modesUsed));
  const siapMatch =
    harapan.siapGerbang1 === undefined ||
    draft.kelengkapan.siapGerbang1 === harapan.siapGerbang1;

  const fallbackCapOk = evidence.every((e) => e.fallbackCapRespected);
  const passed =
    validation.ok &&
    statusMatch &&
    modeMatch &&
    siapMatch &&
    missingFieldsMatch &&
    questionsHighMatch &&
    totalQuestionsMatch &&
    konflikMatch &&
    fields.every((f) => f.outcome === "benar" || f.outcome === "kosong_benar") &&
    antiJebakan.every((a) => a.lulus) &&
    fallbackCapOk;

  return {
    caseId: fx.caseId,
    file: getFixtureFileName(fx.caseId),
    catatan: fx.catatan ?? "",
    passed,
    validation,
    extractionStatus: draft.extraction.status,
    expectedExtractionStatus: harapan.extractionStatus ?? null,
    statusMatch,
    extractionMode: draft.extraction.mode,
    modesUsed: draft.extraction.modesUsed,
    modeMatch,
    siapGerbang1: draft.kelengkapan.siapGerbang1,
    expectedSiapGerbang1: harapan.siapGerbang1 ?? null,
    siapMatch,
    missingFieldsMatch,
    questionsHighMatch,
    totalQuestionsMatch,
    konflikMatch,
    fields,
    fieldCounts,
    requiredFieldCounts,
    antiJebakan,
    openQuestions: draft.openQuestions.map((q) => ({
      id: q.id,
      field: q.field,
      priority: q.priority,
      reason: q.reason,
      hasOptions: Array.isArray(q.options),
    })),
    conflicts,
    evidence,
    timelineCount: draft.timeline.length,
    kelengkapan: {
      wajibTerisi: draft.kelengkapan.wajibTerisi.length,
      wajibKosong: draft.kelengkapan.wajibKosong.length,
      wajibKonflik: draft.kelengkapan.wajibKonflik.length,
      persenWajib: draft.kelengkapan.persenWajib,
      siapGerbang1: draft.kelengkapan.siapGerbang1,
    },
    warnings: draft.extraction.warnings,
    errors: draft.extraction.errors,
    attempts: draft.extraction.attempts.length,
  };
}

export async function runEvaluation(): Promise<EvaluationResult> {
  const cases: CaseEvaluation[] = [];
  for (const fx of loadFixtureCases()) {
    cases.push(await evaluateCase(fx.caseId));
  }

  const fieldOutcomes = emptyOutcomeCounts();
  const requiredFieldOutcomes = emptyOutcomeCounts();
  const optionalFieldOutcomes = emptyOutcomeCounts();
  const confidenceBandsNonEmptyChecks: Record<ConfidenceBand, number> = {
    tinggi: 0,
    sedang: 0,
    rendah: 0,
  };
  const evidenceByMode = {
    vision_llm: 0,
    mock_vision: 0,
    fallback_deterministic: 0,
    gagal: 0,
  };
  const statusCounts: Record<string, number> = {};
  const modeCounts: Record<string, number> = {};
  const lowConfidenceRequiredFields: FieldCheck[] = [];

  let antiJebakanTotal = 0;
  let antiJebakanLulus = 0;
  let evidenceTotal = 0;
  let fallbackEvidenceCount = 0;
  let unreadableEvidenceCount = 0;
  let fallbackCapRespected = true;
  let conflictFields = 0;
  let askBackHigh = 0;
  let askBackMedium = 0;
  let totalQuestions = 0;
  let totalWarnings = 0;
  let totalErrors = 0;
  let timelineEvents = 0;
  let validationFailures = 0;

  for (const c of cases) {
    for (const k of Object.keys(fieldOutcomes) as FieldOutcome[]) {
      fieldOutcomes[k] += c.fieldCounts[k];
      requiredFieldOutcomes[k] += c.requiredFieldCounts[k];
      const optional = c.fieldCounts[k] - c.requiredFieldCounts[k];
      optionalFieldOutcomes[k] += optional;
    }
    for (const f of c.fields) {
      if (f.actual !== null && f.band) {
        confidenceBandsNonEmptyChecks[f.band] += 1;
        if (f.required && f.band === "rendah") lowConfidenceRequiredFields.push(f);
      }
    }
    antiJebakanTotal += c.antiJebakan.length;
    antiJebakanLulus += c.antiJebakan.filter((a) => a.lulus).length;
    for (const ev of c.evidence) {
      evidenceTotal += 1;
      evidenceByMode[ev.mode as keyof typeof evidenceByMode] += 1;
      if (ev.fallback) fallbackEvidenceCount += 1;
      if (ev.unreadable) unreadableEvidenceCount += 1;
      if (!ev.fallbackCapRespected) fallbackCapRespected = false;
    }
    if (c.conflicts.length > 0) conflictFields += c.conflicts.length;
    for (const q of c.openQuestions) {
      totalQuestions += 1;
      if (q.priority === "tinggi") askBackHigh += 1;
      if (q.priority === "sedang") askBackMedium += 1;
    }
    statusCounts[c.extractionStatus] = (statusCounts[c.extractionStatus] ?? 0) + 1;
    modeCounts[c.extractionMode] = (modeCounts[c.extractionMode] ?? 0) + 1;
    totalWarnings += c.warnings.length;
    totalErrors += c.errors.length;
    timelineEvents += c.timelineCount;
    if (!c.validation.ok) validationFailures += 1;
  }

  const summary: EvaluationSummary = {
    totalCases: cases.length,
    passedCases: cases.filter((c) => c.passed).length,
    fieldOutcomes,
    requiredFieldOutcomes,
    optionalFieldOutcomes,
    confidenceBandsNonEmptyChecks,
    antiJebakanTotal,
    antiJebakanLulus,
    evidenceTotal,
    evidenceByMode,
    fallbackEvidenceCount,
    fallbackCapRespected,
    unreadableEvidenceCount,
    conflictCases: cases.filter((c) => c.conflicts.length > 0).length,
    conflictFields,
    askBackCases: cases.filter((c) => c.openQuestions.length > 0).length,
    askBackHighPriorityFields: askBackHigh,
    askBackMediumPriorityFields: askBackMedium,
    totalOpenQuestions: totalQuestions,
    casesSiapGerbang1: cases.filter((c) => c.siapGerbang1).length,
    casesBelumSiap: cases.filter((c) => !c.siapGerbang1).length,
    lowConfidenceRequiredFields,
    statusCounts,
    modeCounts,
    totalWarnings,
    totalErrors,
    timelineEvents,
    validationFailures,
  };

  return {
    generatedBy: "src/lib/extraction/evaluate.ts",
    mode: "fixture",
    note: "Evaluasi deterministik atas 10 fixture sintetis memakai provider mock_vision (transkrip fixture). Tidak memanggil OCR/LLM vision asli.",
    summary,
    cases,
  };
}
