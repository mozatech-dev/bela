/**
 * BELA — API publik modul ekstraksi bukti (`src/lib/extraction`).
 *
 * Untuk Backend (tool `vision.extract` + penyusun ReportDraft):
 *   - `extractEvidence(input: VisionExtractInput): Promise<ExtractionOutput>`
 *       (assignable ke `VisionExtractOutput`).
 *   - `extractEvidenceBatch(inputs)` untuk banyak bukti.
 *   - `buildReportDraft(input)` -> `ReportDraft` v1.0 lengkap (kelengkapan,
 *     openQuestions, missingFields, timeline).
 *   - `recomputeReportDraft(draft)` -> hitung ulang derived fields setelah
 *     jawaban/koreksi Gerbang 1.
 *
 * Lihat `src/lib/extraction/README.md` untuk detail integrasi.
 */

export {
  extractEvidence,
  extractEvidenceBatch,
  MOCK_PROVIDER_LABEL,
  FALLBACK_PROVIDER_LABEL,
  UNREADABLE_PROVIDER_LABEL,
  TEXT_EVIDENCE_PROVIDER_LABEL,
} from "./extractEvidence";
export type { ExtractionOutput, ExtractionOutputExtras } from "./extractEvidence";

export {
  buildReportDraft,
  recomputeReportDraft,
  emptyField,
  DEFAULT_LABEL,
} from "./buildReportDraft";
export type {
  BuildReportDraftInput,
  ReportEvidenceInput,
  VictimInput,
} from "./buildReportDraft";

export {
  CONFIDENCE_HIGH_MIN,
  CONFIDENCE_MEDIUM_MIN,
  ASK_BACK_THRESHOLD,
  MAX_AUTO_CONFIDENCE,
  USER_INPUT_CONFIDENCE,
  FALLBACK_CONFIDENCE_CAP,
  confidenceBand,
  requiresHumanConfirmation,
  capConfidence,
  round2,
} from "./confidence";
export type { ConfidenceBand } from "./confidence";

export {
  buildFixtureInputs,
  clearFixtureCache,
  getFixtureCase,
  getFixtureFileName,
  getFixtureCasesDir,
  listFixtureCaseIds,
  loadFixtureCases,
  resolveFixtureEvidence,
} from "./fixtures";
export type {
  FixtureCase,
  FixtureEvidence,
  FixtureMatch,
  FixtureMockVision,
} from "./fixtures";

export {
  DEFAULT_REFERENCE_TIMEZONE,
  formatReferenceDate,
  resolveReferenceTimeZone,
} from "./time";

export { isLiveVisionConfigured, liveVisionProviderLabel } from "./liveProvider";
export { VISION_SYSTEM_PROMPT, buildVisionPrompt } from "./prompt";
