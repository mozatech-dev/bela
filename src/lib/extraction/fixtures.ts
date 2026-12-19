/**
 * BELA — pemuat fixture sintetis untuk mode fixture ekstraksi.
 *
 * Fixture dibaca dari `fixtures/cases/*.json` (dapat diarahkan lewat env
 * `BELA_FIXTURE_CASES_DIR`). Setiap fixture wajib `sintetis: true`.
 * Tidak ada data pribadi asli; semua nama/nomor/email fiktif.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import type { EvidenceKind, VisionExtractInput } from "../contracts/tools";

export interface FixtureMockVision {
  status?: "ok" | "error";
  lines?: string[];
  error?: string;
}

export interface FixtureEvidence {
  evidence_id: string;
  sumber: EvidenceKind;
  storageKey?: string;
  mimeType?: string;
  sha256?: string;
  file?: string | null;
  uploadedAt?: string | null;
  mock_vision?: FixtureMockVision;
  ocr_text?: string[];
  hints?: string[];
}

export interface FixtureCase {
  sintetis: boolean;
  label: string;
  catatan?: string;
  caseId: string;
  createdAt?: string | null;
  referenceDate?: string;
  konteks_pelapor?: {
    nama?: string;
    telepon?: string;
    email?: string;
  };
  evidence: FixtureEvidence[];
  harapan?: Record<string, unknown>;
}

export interface FixtureMatch {
  fixtureCase: FixtureCase;
  evidence: FixtureEvidence;
}

export function getFixtureCasesDir(): string {
  const fromEnv = process.env.BELA_FIXTURE_CASES_DIR;
  if (fromEnv && fromEnv.trim()) return path.resolve(fromEnv);
  return path.resolve(process.cwd(), "fixtures", "cases");
}

let cacheDir: string | null = null;
let cacheMtime = 0;
let cacheCases: FixtureCase[] = [];
let cacheFileByCaseId: Record<string, string> = {};

function dirMtime(dir: string): number {
  try {
    const entries = readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => {
        const st = statSync(path.join(dir, name));
        return `${name}:${st.size}:${st.mtimeMs}`;
      });
    let acc = 0;
    for (const s of entries) acc = (acc + s.length) % 1000000007;
    return acc;
  } catch {
    return 0;
  }
}

export function loadFixtureCases(): FixtureCase[] {
  const dir = getFixtureCasesDir();
  const mt = dirMtime(dir);
  if (cacheDir === dir && cacheMtime === mt && cacheCases.length > 0) {
    return cacheCases;
  }
  let files: string[];
  try {
    files = readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .sort();
  } catch {
    files = [];
  }
  const cases: FixtureCase[] = [];
  const fileByCaseId: Record<string, string> = {};
  for (const file of files) {
    const raw = readFileSync(path.join(dir, file), "utf-8");
    const parsed = JSON.parse(raw) as FixtureCase;
    if (!parsed || !Array.isArray(parsed.evidence)) continue;
    cases.push(parsed);
    if (typeof parsed.caseId === "string") fileByCaseId[parsed.caseId] = file;
  }
  cacheDir = dir;
  cacheMtime = mt;
  cacheCases = cases;
  cacheFileByCaseId = fileByCaseId;
  return cases;
}

export function clearFixtureCache(): void {
  cacheDir = null;
  cacheMtime = 0;
  cacheCases = [];
  cacheFileByCaseId = {};
}

export function getFixtureCase(caseId: string): FixtureCase | null {
  return loadFixtureCases().find((c) => c.caseId === caseId) ?? null;
}

/** Nama file fixture (mis. "case-01-lengkap.json") untuk caseId. */
export function getFixtureFileName(caseId: string): string | null {
  loadFixtureCases();
  return cacheFileByCaseId[caseId] ?? null;
}

export function listFixtureCaseIds(): string[] {
  return loadFixtureCases().map((c) => c.caseId);
}

interface HintInfo {
  caseId?: string;
  evidenceId?: string;
}

function parseHints(hints: string[] | undefined): HintInfo {
  const info: HintInfo = {};
  if (!hints) return info;
  const cases = loadFixtureCases();
  for (const raw of hints) {
    const token = raw.trim();
    if (!token) continue;
    const m = /^(?:fixture|case)[:=]([^:\s]+)(?::([^\s]+))?$/i.exec(token);
    if (m) {
      info.caseId = m[1];
      if (m[2]) info.evidenceId = m[2];
      continue;
    }
    const eq = /^caseId=([^\s]+)$/i.exec(token);
    if (eq) {
      info.caseId = eq[1];
      continue;
    }
    if (cases.some((c) => c.caseId === token)) {
      info.caseId = token;
      continue;
    }
    if (cases.some((c) => c.evidence.some((e) => e.evidence_id === token))) {
      info.evidenceId = token;
    }
  }
  return info;
}

function fixtureKey(c: FixtureCase, e: FixtureEvidence): string {
  return e.storageKey ?? `fixture://${c.caseId}/${e.evidence_id}`;
}

function matches(
  c: FixtureCase,
  e: FixtureEvidence,
  input: VisionExtractInput,
  hint: HintInfo,
): boolean {
  const key = fixtureKey(c, e);
  if (input.storageKey && (key === input.storageKey || e.file === input.storageKey)) return true;
  if (input.sha256 && e.sha256 && e.sha256 === input.sha256) return true;
  if (hint.caseId && hint.caseId !== c.caseId) return false;
  if (hint.evidenceId && hint.evidenceId !== e.evidence_id) return false;
  if (hint.caseId) {
    return (
      e.evidence_id === input.evidenceId ||
      e.sumber === input.kind ||
      Boolean(hint.evidenceId && hint.evidenceId === e.evidence_id)
    );
  }
  if (hint.evidenceId) return e.evidence_id === hint.evidenceId;
  if (input.evidenceId && e.evidence_id === input.evidenceId) return true;
  return false;
}

/**
 * Cari entri fixture untuk input tool vision.extract.
 *
 * Urutan pencocokan: storageKey `fixture://caseId/evidenceId` atau storageKey
 * fixture, sha256 fixture, lalu hints (`fixture:<caseId>[:<evidenceId>]`,
 * `case:<caseId>`, atau caseId langsung) + evidenceId/kind.
 */
export function resolveFixtureEvidence(input: VisionExtractInput): FixtureMatch | null {
  const cases = loadFixtureCases();
  const hint = parseHints(input.hints);

  const candidates: FixtureMatch[] = [];
  for (const c of cases) {
    if (c.sintetis !== true) continue;
    for (const e of c.evidence) {
      if (matches(c, e, input, hint)) candidates.push({ fixtureCase: c, evidence: e });
    }
  }
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const sameKind = candidates.filter((m) => m.evidence.sumber === input.kind);
  if (sameKind.length === 1) return sameKind[0];
  if (sameKind.length > 1) return sameKind[0];
  return candidates[0];
}

/** Bentuk VisionExtractInput untuk seluruh bukti dalam satu fixture kasus. */
export function buildFixtureInputs(caseId: string): VisionExtractInput[] {
  const c = getFixtureCase(caseId);
  if (!c) throw new Error(`Fixture kasus tidak ditemukan: ${caseId}`);
  if (c.sintetis !== true) throw new Error(`Fixture ${caseId} tidak berlabel sintetis: true`);
  return c.evidence.map((e, i) => ({
    evidenceId: e.evidence_id || `ev_${String(i + 1).padStart(2, "0")}`,
    kind: e.sumber,
    storageKey: fixtureKey(c, e),
    mimeType: e.mimeType ?? (e.sumber === "mutasi" || e.sumber === "tautan" ? "text/plain" : "image/png"),
    sha256: e.sha256 ?? `synthetic-sha256-${c.caseId}-${e.evidence_id}`,
    hints: [...(e.hints ?? []), `fixture:${c.caseId}:${e.evidence_id}`],
    referenceDate: c.referenceDate,
  }));
}
