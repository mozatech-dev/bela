/**
 * BELA — tool `vision.extract` (adapter tipis ke `src/lib/extraction`).
 *
 * Tidak menduplikasi parser: memanggil `extractEvidence` milik modul BELA AI.
 * Pemetaan fixture sintetis dilakukan di sini berdasarkan nama berkas
 * (`fileName` basename), `storageKey`, atau `sha256` terhadap
 * `fixtures/cases/*.json`, lalu menambahkan hint `fixture:<caseId>:<evidenceId>`.
 */

import { z } from "zod";

import type {
  VisionExtractInput,
  VisionExtractOutput,
} from "../contracts/tools";
import {
  extractEvidence,
  loadFixtureCases,
  type FixtureCase,
} from "../extraction";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

function basename(value: string): string {
  const normalized = value.replace(/\\/g, "/");
  const parts = normalized.split("/");
  return parts[parts.length - 1] ?? value;
}

export interface FixtureResolution {
  caseId: string;
  evidenceId: string;
  hint: string;
}

/**
 * Cari entri fixture sintetis yang cocok untuk input bukti.
 * Urutan: basename fileName -> storageKey -> sha256.
 */
export function resolveFixtureHint(
  input: VisionExtractInput,
  cases: readonly FixtureCase[] = loadFixtureCases(),
): FixtureResolution | null {
  const candidates: FixtureResolution[] = [];
  const wantedBase = input.fileName ? basename(input.fileName).toLowerCase() : null;
  for (const c of cases) {
    if (c.sintetis !== true) continue;
    for (const ev of c.evidence) {
      let matched = false;
      if (wantedBase && typeof ev.file === "string" && ev.file.trim()) {
        if (basename(ev.file).toLowerCase() === wantedBase) matched = true;
      }
      if (
        !matched &&
        input.storageKey &&
        (ev.storageKey === input.storageKey ||
          `fixture://${c.caseId}/${ev.evidence_id}` === input.storageKey)
      ) {
        matched = true;
      }
      if (!matched && input.sha256 && ev.sha256 && ev.sha256 === input.sha256) {
        matched = true;
      }
      if (matched) {
        candidates.push({
          caseId: c.caseId,
          evidenceId: ev.evidence_id,
          hint: `fixture:${c.caseId}:${ev.evidence_id}`,
        });
      }
    }
  }
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const sameKind = candidates.filter((cand) => {
    const fx = cases.find((c) => c.caseId === cand.caseId);
    const ev = fx?.evidence.find((e) => e.evidence_id === cand.evidenceId);
    return ev?.sumber === input.kind;
  });
  return sameKind[0] ?? candidates[0];
}

function todayLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildEffectiveVisionInput(
  input: VisionExtractInput,
  now: Date,
): VisionExtractInput {
  const resolution = resolveFixtureHint(input);
  const hints = [...(input.hints ?? [])];
  if (resolution && !hints.includes(resolution.hint)) {
    hints.push(resolution.hint);
  }
  const envRef = process.env.BELA_REFERENCE_DATE?.trim();
  const referenceDate =
    input.referenceDate ?? (envRef ? envRef : todayLocal(now));
  return {
    ...input,
    hints: hints.length > 0 ? hints : undefined,
    referenceDate,
  };
}

const inputSchema = z.object({
  evidenceId: z.string().min(1),
  kind: z.enum(["screenshot_chat", "bukti_transfer", "mutasi", "tautan"]),
  storageKey: z.string().min(1),
  mimeType: z.string().min(1),
  sha256: z.string().min(1),
  hints: z.array(z.string()).optional(),
  referenceDate: z.string().optional(),
  fileName: z.string().nullable().optional(),
});

export const visionExtractTool: ToolImpl<
  VisionExtractInput,
  VisionExtractOutput
> = {
  id: "vision.extract",
  description:
    "Ekstrak field terstruktur dari screenshot chat, bukti transfer, mutasi, atau tautan.",
  status: "implemented",
  cacheable: false,
  liveCapable: false,
  autoFallback: false,
  inputSchema,
  modeUsedFromOutput(output) {
    const meta = (output as VisionExtractOutput | null)?.extraction;
    return meta?.mode ?? undefined;
  },
  async run(input, ctx) {
    const effective = buildEffectiveVisionInput(input, ctx.now());
    try {
      const output = await extractEvidence(effective);
      return output as VisionExtractOutput;
    } catch (err) {
      throw new ToolError(
        "unavailable",
        `vision.extract gagal dijalankan: ${
          err instanceof Error ? err.message : String(err)
        }`,
        { retryable: true, cause: err },
      );
    }
  },
};
