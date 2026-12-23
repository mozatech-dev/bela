/**
 * BELA: `extractEvidence(input)` : adapter tool `vision.extract`.
 *
 * Kontrak: `VisionExtractInput` -> `VisionExtractOutput` (src/lib/contracts/tools.ts)
 * dan docs/EXTRACTION-CONTRACT.md v1.0.
 *
 * Provider:
 *   - `fixture` (default): deterministik dari transkrip fixture sintetis
 *     (`fixtures/cases/**`). Tidak ada jaringan.
 *   - `live` / `auto` (env `BELA_VISION_MODE`): adapter HTTP opsional via
 *     `BELA_VISION_ENDPOINT` (+ `BELA_VISION_API_KEY` dari env, tanpa secret di repo).
 *     Gagal/tidak tersedia -> fallback deterministik ke ocr_text (confidence <= 0.70,
 *     warning) atau bukti ditandai `unreadable` + mode `gagal`. Tidak mengarang nilai.
 */

import type {
  ExtractionAttempt,
  ExtractionMetadata,
  ExtractionModeUsed,
  ExtractionStatus,
  FieldSource,
} from "../contracts/report";
import type {
  EvidenceKind,
  VisionExtractInput,
  VisionExtractOutput,
} from "../contracts/tools";
import { extractFieldsFromLines, type CounterpartyEvidenceMeta } from "./fields";
import { resolveFixtureEvidence, type FixtureCase, type FixtureEvidence, type FixtureMatch } from "./fixtures";
import { callLiveVision, isLiveVisionConfigured } from "./liveProvider";
import { parseReferenceDate } from "./parsers";

export interface ExtractionOutputExtras {
  counterparty?: CounterpartyEvidenceMeta;
}

export type ExtractionOutput = VisionExtractOutput & ExtractionOutputExtras;

export const MOCK_PROVIDER_LABEL =
  "mock_vision (bukan OCR/vision asli; membaca fixture/transkrip sintetis)";
export const FALLBACK_PROVIDER_LABEL =
  "deterministic_parser (fallback ocr_text; confidence <= 0.70)";
export const UNREADABLE_PROVIDER_LABEL =
  "vision_extract (bukti tidak terbaca; tidak ada nilai dikarang)";
export const TEXT_EVIDENCE_PROVIDER_LABEL =
  "text_evidence (belum didukung; konten teks tidak diteruskan ke vision.extract)";

function sourceForKind(kind: EvidenceKind): FieldSource {
  if (kind === "screenshot_chat") return "screenshot_chat";
  if (kind === "bukti_transfer") return "bukti_transfer";
  if (kind === "mutasi") return "mutasi";
  // `tautan` tidak punya FieldSource; hanya dipakai untuk metadata URL/telepon.
  return "screenshot_chat";
}

function safeReferenceDate(input: VisionExtractInput): { date: Date | null; warning: string | null } {
  try {
    return { date: parseReferenceDate(input.referenceDate), warning: null };
  } catch (err) {
    return {
      date: null,
      warning: `referenceDate tidak valid: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

interface BuildFromLinesParams {
  input: VisionExtractInput;
  lines: string[];
  mode: ExtractionModeUsed;
  providerLabel: string;
  attempts: ExtractionAttempt[];
  errors: string[];
  warnings: string[];
}

function readableLines(lines: string[]): string[] {
  const cleaned = lines.filter((l) => typeof l === "string" && l.trim().length > 0);
  return cleaned.length > 0 ? cleaned : lines.filter((l) => typeof l === "string");
}

function buildFromLines(params: BuildFromLinesParams): ExtractionOutput {
  const { input, mode, providerLabel, attempts, errors } = params;
  const lines = readableLines(params.lines);
  const warnings = [...params.warnings];
  const ref = safeReferenceDate(input);
  if (ref.warning) warnings.push(ref.warning);

  const source = sourceForKind(input.kind);
  const viaFallback = mode === "fallback_deterministic";
  const evidenceLines = lines.map((text) => ({
    text,
    evidenceId: input.evidenceId,
    source,
    viaFallback,
  }));
  const extracted = extractFieldsFromLines(evidenceLines, ref.date);
  warnings.push(...extracted.warnings);

  const fields = input.kind === "tautan" ? [] : extracted.fields;
  const counterparty: CounterpartyEvidenceMeta = extracted.counterparty;
  const hasCounterpartyMeta =
    counterparty.urls.length > 0 ||
    counterparty.domains.length > 0 ||
    counterparty.phones.length > 0;
  const status: ExtractionStatus =
    fields.length > 0 || (input.kind === "tautan" && hasCounterpartyMeta)
      ? "lengkap"
      : "sebagian";
  const extraction: ExtractionMetadata = {
    mode,
    modesUsed: [mode],
    tool: "vision.extract",
    providerLabel,
    status,
    attempts,
    errors,
    warnings,
  };
  return {
    evidenceId: input.evidenceId,
    fields,
    rawText: lines.join("\n"),
    extraction,
    engine: mode === "fallback_deterministic" ? "deterministic_parser" : "vision",
    unreadable: false,
    counterparty,
  };
}

function unreadableOutput(params: {
  input: VisionExtractInput;
  attempts: ExtractionAttempt[];
  errors: string[];
  warnings: string[];
  providerLabel?: string;
}): ExtractionOutput {
  const extraction: ExtractionMetadata = {
    mode: "gagal",
    modesUsed: [],
    tool: "vision.extract",
    providerLabel: params.providerLabel ?? UNREADABLE_PROVIDER_LABEL,
    status: "gagal",
    attempts: params.attempts,
    errors: params.errors,
    warnings: params.warnings,
  };
  return {
    evidenceId: params.input.evidenceId,
    fields: [],
    extraction,
    engine: "deterministic_parser",
    unreadable: true,
    counterparty: { urls: [], domains: [], phones: [] },
  };
}

function ocrLinesOf(ev: FixtureEvidence): string[] {
  return (ev.ocr_text ?? []).filter((l) => typeof l === "string" && l.trim().length > 0);
}

function mockLinesOf(ev: FixtureEvidence): string[] {
  const mv = ev.mock_vision;
  if (!mv || mv.status === "error") return [];
  return (mv.lines ?? []).filter((l) => typeof l === "string" && l.trim().length > 0);
}

function runFixture(input: VisionExtractInput, match: FixtureMatch): ExtractionOutput {
  const { fixtureCase, evidence } = match;
  if (fixtureCase.sintetis !== true) {
    return unreadableOutput({
      input,
      attempts: [
        {
          provider: "mock_vision",
          evidenceId: input.evidenceId,
          ok: false,
          error: "fixture tidak berlabel sintetis: true",
        },
      ],
      errors: [`${input.evidenceId}: fixture ${fixtureCase.caseId} tidak berlabel sintetis`],
      warnings: [],
      providerLabel: MOCK_PROVIDER_LABEL,
    });
  }

  const mv = evidence.mock_vision;
  const mockLines = mockLinesOf(evidence);
  const ocr = ocrLinesOf(evidence);

  if (mv && mv.status === "error") {
    const errMsg = mv.error ?? "mock_vision error (simulasi)";
    const visionAttempt: ExtractionAttempt = {
      provider: "mock_vision",
      evidenceId: input.evidenceId,
      ok: false,
      error: errMsg,
    };
    const errors = [`${input.evidenceId}: vision gagal, ${errMsg}`];
    if (ocr.length > 0) {
      return buildFromLines({
        input,
        lines: ocr,
        mode: "fallback_deterministic",
        providerLabel: FALLBACK_PROVIDER_LABEL,
        attempts: [
          visionAttempt,
          {
            provider: "deterministic_parser",
            evidenceId: input.evidenceId,
            ok: true,
            error: null,
          },
        ],
        errors,
        warnings: [
          `${input.evidenceId}: memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70`,
        ],
      });
    }
    return unreadableOutput({
      input,
      attempts: [visionAttempt],
      errors,
      warnings: [
        `${input.evidenceId}: tidak ada ocr_text untuk fallback; bukti ditandai tidak terbaca`,
      ],
      providerLabel: MOCK_PROVIDER_LABEL,
    });
  }

  if (mockLines.length > 0) {
    return buildFromLines({
      input,
      lines: mockLines,
      mode: "mock_vision",
      providerLabel: MOCK_PROVIDER_LABEL,
      attempts: [
        { provider: "mock_vision", evidenceId: input.evidenceId, ok: true, error: null },
      ],
      errors: [],
      warnings: [],
    });
  }

  if (ocr.length > 0) {
    return buildFromLines({
      input,
      lines: ocr,
      mode: "fallback_deterministic",
      providerLabel: FALLBACK_PROVIDER_LABEL,
      attempts: [
        {
          provider: "mock_vision",
          evidenceId: input.evidenceId,
          ok: false,
          error: "tidak ada baris mock_vision",
        },
        {
          provider: "deterministic_parser",
          evidenceId: input.evidenceId,
          ok: true,
          error: null,
        },
      ],
      errors: [],
      warnings: [
        `${input.evidenceId}: mock_vision kosong; memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70`,
      ],
    });
  }

  return unreadableOutput({
    input,
    attempts: [
      {
        provider: "mock_vision",
        evidenceId: input.evidenceId,
        ok: false,
        error: "fixture tidak memiliki mock_vision.lines maupun ocr_text",
      },
    ],
    errors: [`${input.evidenceId}: fixture tidak memiliki baris teks terbaca`],
    warnings: [],
    providerLabel: MOCK_PROVIDER_LABEL,
  });
}

function resolveVisionMode(): "fixture" | "live" | "auto" {
  const raw = (process.env.BELA_VISION_MODE ?? "").trim().toLowerCase();
  if (raw === "fixture") return "fixture";
  if (raw === "live" || raw === "auto") return raw;
  // Bila GEMINI_API_KEY diisi tanpa override BELA_VISION_MODE, aktifkan mode auto (Gemini Vision + fallback aman).
  if (process.env.GEMINI_API_KEY?.trim()) return "auto";
  return "fixture";
}

/**
 * Ekstrak satu bukti menjadi `VisionExtractOutput` sesuai kontrak.
 * Tidak pernah melempar untuk kegagalan provider; kegagalan dilaporkan jujur
 * di `extraction.errors/warnings` dan `unreadable`.
 */
export async function extractEvidence(input: VisionExtractInput): Promise<ExtractionOutput> {
  // Bukti teks / tautan: bila `textContent` diteruskan oleh tool adapter dari storage,
  // ekstrak secara deterministik (URL, domain, telepon, serta field chat/transfer untuk teks non-tautan).
  if (typeof input.textContent === "string") {
    const textLines = input.textContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (textLines.length === 0) {
      return unreadableOutput({
        input,
        attempts: [
          {
            provider: "text_evidence",
            evidenceId: input.evidenceId,
            ok: false,
            error: "berkas teks/tautan kosong",
          },
        ],
        errors: [`${input.evidenceId}: berkas teks/tautan kosong; tidak ada data untuk diekstrak`],
        warnings: [],
        providerLabel: FALLBACK_PROVIDER_LABEL,
      });
    }
    return buildFromLines({
      input,
      lines: textLines,
      mode: "fallback_deterministic",
      providerLabel: "deterministic_parser (ekstraksi langsung dari teks/tautan)",
      attempts: [
        {
          provider: "text_evidence",
          evidenceId: input.evidenceId,
          ok: true,
          error: null,
        },
      ],
      errors: [],
      warnings: [],
    });
  }

  // L3-02: bukti teks/tautan tanpa `textContent` tetap ditandai tidak terbaca secara jujur.
  if (input.kind === "tautan") {
    return unreadableOutput({
      input,
      attempts: [
        {
          provider: "text_evidence",
          evidenceId: input.evidenceId,
          ok: false,
          error: "konten teks/tautan tidak tersedia di VisionExtractInput",
        },
      ],
      errors: [
        `${input.evidenceId}: bukti teks/tautan belum didukung oleh vision.extract (konten teks tidak dibaca; tidak ada field dikarang)`,
      ],
      warnings: [
        `${input.evidenceId}: unggah teks/tautan ditandai tidak terbaca; diperlukan pembacaan konten teks di service/route (lihat README integrasi)`,
      ],
      providerLabel: TEXT_EVIDENCE_PROVIDER_LABEL,
    });
  }

  const modeEnv = resolveVisionMode();

  if (modeEnv === "fixture") {
    const match = resolveFixtureEvidence(input);
    if (!match) {
      return unreadableOutput({
        input,
        attempts: [
          {
            provider: "mock_vision",
            evidenceId: input.evidenceId,
            ok: false,
            error: "fixture bukti tidak ditemukan",
          },
        ],
        errors: [`${input.evidenceId}: fixture bukti tidak ditemukan`],
        warnings: [
          `${input.evidenceId}: tambahkan storageKey/sha256 fixture atau hints ["fixture:<caseId>:<evidenceId>"]`,
        ],
        providerLabel: MOCK_PROVIDER_LABEL,
      });
    }
    return runFixture(input, match);
  }

  if (modeEnv === "auto" && !isLiveVisionConfigured()) {
    const match = resolveFixtureEvidence(input);
    if (!match) {
      return unreadableOutput({
        input,
        attempts: [
          {
            provider: "live_vision",
            evidenceId: input.evidenceId,
            ok: false,
            error: "BELA_VISION_ENDPOINT belum dikonfigurasi",
          },
        ],
        errors: [`${input.evidenceId}: live vision tidak tersedia dan fixture bukti tidak ditemukan`],
        warnings: [],
      });
    }
    return runFixture(input, match);
  }

  // live atau auto dengan endpoint terkonfigurasi
  const live = await callLiveVision(input);
  const liveAttempts = live.attempts;
  const liveOkLines = live.ok ? readableLines(live.lines).filter((l) => l.trim().length > 0) : [];
  if (live.ok && liveOkLines.length > 0) {
    return buildFromLines({
      input,
      lines: liveOkLines,
      mode: "vision_llm",
      providerLabel: live.providerLabel,
      attempts: liveAttempts,
      errors: [],
      warnings: [],
    });
  }

  const liveError =
    live.ok && liveOkLines.length === 0
      ? "provider live tidak mengembalikan baris teks"
      : (live.error ?? "vision live gagal");
  const adjustedAttempts: ExtractionAttempt[] =
    live.ok && liveOkLines.length === 0
      ? [
          ...liveAttempts.slice(0, -1),
          {
            provider: "live_vision",
            evidenceId: input.evidenceId,
            ok: false,
            error: liveError,
          },
        ]
      : liveAttempts;
  const liveErrors = [`${input.evidenceId}: vision live gagal, ${liveError}`];
  const match = resolveFixtureEvidence(input);

  if (modeEnv === "auto" && match) {
    const mockLines = mockLinesOf(match.evidence);
    if (mockLines.length > 0) {
      const m = runFixture(input, match);
      return {
        ...m,
        extraction: {
          ...m.extraction,
          mode: "mock_vision",
          modesUsed: ["mock_vision"],
          attempts: [...adjustedAttempts, ...m.extraction.attempts],
          errors: [...liveErrors, ...m.extraction.errors],
          warnings: [
            `${input.evidenceId}: live vision gagal; memakai fixture mock sintetis`,
            ...m.extraction.warnings,
          ],
          providerLabel: `${live.providerLabel} -> ${m.extraction.providerLabel}`,
        },
      };
    }
    const ocr = ocrLinesOf(match.evidence);
    if (ocr.length > 0) {
      return buildFromLines({
        input,
        lines: ocr,
        mode: "fallback_deterministic",
        providerLabel: FALLBACK_PROVIDER_LABEL,
        attempts: [
          ...adjustedAttempts,
          {
            provider: "deterministic_parser",
            evidenceId: input.evidenceId,
            ok: true,
            error: null,
          },
        ],
        errors: liveErrors,
        warnings: [
          `${input.evidenceId}: live vision gagal; memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70`,
        ],
      });
    }
  }

  if (match) {
    const ocr = ocrLinesOf(match.evidence);
    if (ocr.length > 0) {
      return buildFromLines({
        input,
        lines: ocr,
        mode: "fallback_deterministic",
        providerLabel: FALLBACK_PROVIDER_LABEL,
        attempts: [
          ...adjustedAttempts,
          {
            provider: "deterministic_parser",
            evidenceId: input.evidenceId,
            ok: true,
            error: null,
          },
        ],
        errors: liveErrors,
        warnings: [
          `${input.evidenceId}: memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70`,
        ],
      });
    }
  }

  return unreadableOutput({
    input,
    attempts: adjustedAttempts,
    errors: liveErrors,
    warnings: [
      `${input.evidenceId}: tidak ada ocr_text untuk fallback; bukti ditandai tidak terbaca`,
    ],
    providerLabel: live.providerLabel,
  });
}

/** Ekstrak banyak bukti berurutan (deterministik; tidak paralel ke provider live). */
export async function extractEvidenceBatch(
  inputs: VisionExtractInput[],
): Promise<ExtractionOutput[]> {
  const out: ExtractionOutput[] = [];
  for (const input of inputs) {
    out.push(await extractEvidence(input));
  }
  return out;
}

export type { FixtureCase, FixtureEvidence };
