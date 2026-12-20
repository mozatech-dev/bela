import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";

import {
  buildReportDraft,
  buildFixtureInputs,
  formatReferenceDate,
  resolveReferenceTimeZone,
  clearFixtureCache,
  extractEvidence,
  getFixtureCase,
  listFixtureCaseIds,
  loadFixtureCases,
  recomputeReportDraft,
  resolveFixtureEvidence,
} from "./index";
import type { ExtractionOutput } from "./extractEvidence";
import type {
  BankTarget,
  ExtractedField,
  ReportDraft,
} from "../contracts/report";
import type { VisionExtractedField } from "../contracts/tools";
import { validateReportDraft } from "../contracts/report";

const ENV_KEYS = [
  "BELA_VISION_MODE",
  "BELA_VISION_ENDPOINT",
  "BELA_VISION_API_KEY",
  "BELA_VISION_MODEL",
  "BELA_VISION_TIMEOUT_MS",
  "BELA_FIXTURE_CASES_DIR",
] as const;

type EnvSnapshot = Record<string, string | undefined>;

function snapshotEnv(): EnvSnapshot {
  const snap: EnvSnapshot = {};
  for (const k of ENV_KEYS) snap[k] = process.env[k];
  return snap;
}

function restoreEnv(snap: EnvSnapshot): void {
  for (const k of ENV_KEYS) {
    const v = snap[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  clearFixtureCache();
}

function getField(report: ReportDraft, fieldPath: string): ExtractedField<unknown> {
  const [sec, key] = fieldPath.split(".");
  const bag =
    sec === "victim"
      ? (report.victim as unknown as Record<string, ExtractedField<unknown>>)
      : sec === "incident"
        ? (report.incident as unknown as Record<string, ExtractedField<unknown>>)
        : (report.counterparty as unknown as Record<string, ExtractedField<unknown>>);
  return bag[key];
}

function getValue(report: ReportDraft, fieldPath: string): unknown {
  const m = /^incident\.bankTargets\[(\d+)\]\.(bank|accountNumber|accountHolder)$/.exec(
    fieldPath,
  );
  if (m) {
    const val = report.incident.bankTargets.value;
    if (!Array.isArray(val)) return undefined;
    const item = val[Number(m[1])] as BankTarget | undefined;
    return item ? item[m[2] as keyof BankTarget] : undefined;
  }
  return getField(report, fieldPath).value;
}

function listConflictFields(report: ReportDraft): string[] {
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

interface Harapan {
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

async function draftForCase(caseId: string): Promise<{
  draft: ReportDraft;
  outputs: ExtractionOutput[];
}> {
  const fx = getFixtureCase(caseId);
  assert.ok(fx, `fixture ${caseId} harus ada`);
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
  return { draft, outputs };
}

test("fixtures/cases: 10 kasus sintetis berlabel dan unik", () => {
  const cases = loadFixtureCases();
  assert.equal(cases.length, 10);
  assert.equal(new Set(cases.map((c) => c.caseId)).size, 10);
  for (const c of cases) {
    assert.equal(c.sintetis, true);
    assert.match(c.label, /SINTETIS/);
    assert.ok(c.evidence.length >= 1);
  }
  const ids = listFixtureCaseIds();
  assert.ok(ids.includes("case_sintetis_01"));
  assert.ok(ids.includes("case_sintetis_10"));
});

test("setiap bukti fixture punya file sintetis unik yang ada di repo (lookup basename upload)", () => {
  const cases = loadFixtureCases();
  const seen = new Map<string, string>();
  for (const c of cases) {
    for (const ev of c.evidence) {
      assert.ok(
        typeof ev.file === "string" && ev.file.trim().length > 0,
        `${c.caseId}/${ev.evidence_id}: file wajib diisi`,
      );
      const file = ev.file as string;
      const base = path.basename(file);
      assert.match(base, /^sintetis-/, `${c.caseId}/${ev.evidence_id}: basename harus berlabel sintetis`);
      assert.equal(
        seen.has(base),
        false,
        `basename ganda ${base}: ${seen.get(base)} vs ${c.caseId}/${ev.evidence_id}`,
      );
      seen.set(base, `${c.caseId}/${ev.evidence_id}`);
      assert.equal(
        existsSync(path.resolve(process.cwd(), file)),
        true,
        `file fixture tidak ada di repo: ${file}`,
      );
    }
  }
  assert.equal(seen.size, 17);
});

test("10 fixture sintetis: extractEvidence -> buildReportDraft sesuai harapan & valid schema", async () => {
  for (const fx of loadFixtureCases()) {
    const harapan = (fx.harapan ?? {}) as Harapan;
    const { draft, outputs } = await draftForCase(fx.caseId);

    // validasi kontrak ReportDraft v1.0
    const validation = validateReportDraft(draft);
    assert.deepEqual(validation, { ok: true }, `validateReportDraft gagal untuk ${fx.caseId}`);

    // metadata
    assert.equal(draft.schemaVersion, "1.0");
    assert.equal(draft.sintetis, true);
    assert.equal(draft.caseId, fx.caseId);
    assert.equal(draft.incidentStatus, "menunggu");
    assert.equal(draft.extraction.tool, "vision.extract");
    assert.equal(draft.extraction.status, harapan.extractionStatus);
    assert.equal(draft.kelengkapan.siapGerbang1, harapan.siapGerbang1);
    if (harapan.mode !== undefined) {
      assert.equal(draft.extraction.mode, harapan.mode, `${fx.caseId}: mode`);
    }
    if (harapan.modesUsed !== undefined) {
      assert.deepEqual(draft.extraction.modesUsed, harapan.modesUsed, `${fx.caseId}: modesUsed`);
    }

    // per-evidence extraction checks
    assert.equal(outputs.length, fx.evidence.length);
    outputs.forEach((out, i) => {
      const ev = fx.evidence[i];
      assert.equal(out.evidenceId, ev.evidence_id);
      assert.ok(["vision", "deterministic_parser"].includes(out.engine));
      assert.ok(out.extraction.status);
      for (const f of out.fields as VisionExtractedField[]) {
        assert.ok(f.confidence >= 0 && f.confidence <= 0.98, `${fx.caseId}: confidence ${f.confidence} harus <= 0.98`);
        if (f.value === null) {
          assert.equal(f.source, null);
          assert.equal(f.raw, null);
          assert.equal(f.confidence, 0);
          assert.equal(f.evidenceId, null);
          assert.deepEqual(f.evidenceIds, []);
          assert.ok(
            f.verification === "belum_ada" || f.verification === "konflik",
            `${fx.caseId}: verification null field`,
          );
          if (f.verification === "konflik") {
            assert.ok(Array.isArray(f.options) && f.options.length > 0);
          }
        } else {
          assert.equal(f.verification, "belum_diverifikasi");
          assert.ok(typeof f.raw === "string" && f.raw.length > 0);
          assert.ok(f.source !== null);
          assert.ok(f.evidenceId !== null);
          assert.ok(f.evidenceIds.length > 0);
        }
      }
      if (harapan.fallbackEvidence?.includes(ev.evidence_id)) {
        assert.equal(out.extraction.mode, "fallback_deterministic");
        assert.equal(out.engine, "deterministic_parser");
        assert.equal(out.unreadable, false);
        for (const f of out.fields) assert.ok(f.confidence <= 0.7);
        assert.ok(out.extraction.warnings.some((w) => w.includes("fallback deterministik")));
        assert.ok(out.extraction.errors.some((e) => e.includes("vision gagal")));
      }
      if (harapan.unreadableEvidence?.includes(ev.evidence_id)) {
        assert.equal(out.unreadable, true);
        assert.equal(out.extraction.mode, "gagal");
        assert.equal(out.extraction.status, "gagal");
        assert.equal(out.fields.length, 0);
        assert.equal(out.engine, "deterministic_parser");
      }
    });

    // nilai yang diharapkan
    for (const [fieldPath, expected] of Object.entries(harapan.nilai ?? {})) {
      const actual = getValue(draft, fieldPath);
      assert.deepEqual(actual, expected, `${fx.caseId}: nilai ${fieldPath}`);
      if (!fieldPath.includes("[") && !fieldPath.startsWith("victim.")) {
        const f = getField(draft, fieldPath);
        assert.equal(f.verification, "belum_diverifikasi", `${fx.caseId}: ${fieldPath}`);
        assert.ok(f.source !== null);
        assert.ok(f.raw && f.raw.length > 0);
        assert.ok(f.confidence > 0 && f.confidence <= 0.98);
        assert.ok(f.evidenceId !== null);
        assert.ok(f.evidenceIds.length > 0);
      }
      if (fieldPath.startsWith("victim.")) {
        const f = getField(draft, fieldPath);
        assert.equal(f.source, "user_input");
        assert.equal(f.confidence, 0.95);
        assert.deepEqual(f.evidenceIds, []);
      }
    }

    for (const fieldPath of Object.keys(harapan.nilaiHarusKosong ?? {})) {
      const f = getField(draft, fieldPath);
      assert.equal(f.value, null, `${fx.caseId}: ${fieldPath} harus null`);
      assert.ok(
        f.verification === "belum_ada" || f.verification === "konflik",
        `${fx.caseId}: ${fieldPath} verification`,
      );
      assert.equal(f.confidence, 0);
      assert.equal(f.source, null);
      assert.equal(f.raw, null);
      assert.equal(f.evidenceId, null);
      assert.deepEqual(f.evidenceIds, []);
    }

    for (const [fieldPath, forbidden] of Object.entries(harapan.nilaiHarusBukan ?? {})) {
      assert.notDeepEqual(getValue(draft, fieldPath), forbidden, `${fx.caseId}: ${fieldPath}`);
    }

    if (harapan.missingFields !== undefined) {
      assert.deepEqual(draft.missingFields, harapan.missingFields, `${fx.caseId}: missingFields`);
    }
    if (harapan.totalQuestions !== undefined) {
      assert.equal(draft.openQuestions.length, harapan.totalQuestions, `${fx.caseId}: openQuestions`);
    }
    if (harapan.questionsHigh !== undefined) {
      const got = draft.openQuestions
        .filter((q) => q.priority === "tinggi")
        .map((q) => q.field)
        .sort();
      assert.deepEqual(got, [...harapan.questionsHigh].sort(), `${fx.caseId}: questionsHigh`);
    }
    // pertanyaan: id unik berurutan, teks tidak kosong
    draft.openQuestions.forEach((q, i) => {
      assert.equal(q.id, `q_${String(i + 1).padStart(2, "0")}`);
      assert.ok(q.question.trim().length > 0);
      assert.ok(q.reason.trim().length > 0);
      assert.ok(["tinggi", "sedang", "rendah"].includes(q.priority));
    });

    if (harapan.konflikFields !== undefined) {
      assert.deepEqual(listConflictFields(draft), [...harapan.konflikFields].sort(), `${fx.caseId}: konflikFields`);
    }
    for (const [fieldPath, options] of Object.entries(harapan.conflictOptions ?? {})) {
      const f = getField(draft, fieldPath);
      assert.equal(f.verification, "konflik");
      assert.equal(f.value, null);
      assert.deepEqual(f.options, options);
      const q = draft.openQuestions.find((x) => x.field === fieldPath);
      assert.ok(q, `${fx.caseId}: pertanyaan konflik ${fieldPath} wajib ada`);
      assert.deepEqual(q.options, options);
      assert.equal(q.priority, "tinggi");
    }

    for (const sub of harapan.warningsInclude ?? []) {
      assert.ok(
        draft.extraction.warnings.some((w) => w.includes(sub)),
        `${fx.caseId}: warnings harus memuat '${sub}'`,
      );
    }
    for (const sub of harapan.errorsInclude ?? []) {
      assert.ok(
        draft.extraction.errors.some((e) => e.includes(sub)),
        `${fx.caseId}: errors harus memuat '${sub}'`,
      );
    }
    for (const [fieldPath, maxConf] of Object.entries(harapan.confidenceMax ?? {})) {
      const f = getField(draft, fieldPath);
      assert.ok(f.confidence <= maxConf, `${fx.caseId}: ${fieldPath} confidence ${f.confidence} > ${maxConf}`);
    }
    for (const [fieldPath, expectedSource] of Object.entries(harapan.fieldSources ?? {})) {
      const f = getField(draft, fieldPath);
      assert.equal(f.source, expectedSource, `${fx.caseId}: source ${fieldPath}`);
    }

    // timeline: bentuk persis + urutan null di akhir
    let sawNull = false;
    for (const ev of draft.timeline) {
      assert.deepEqual(
        Object.keys(ev).sort(),
        ["at", "confidence", "detail", "evidenceId", "label", "source"],
      );
      assert.ok(ev.detail.length > 0);
      assert.ok(ev.confidence > 0 && ev.confidence <= 0.98);
      if (ev.at === null) {
        sawNull = true;
      } else {
        assert.equal(sawNull, false, "event ber-at harus sebelum event null");
        assert.match(ev.at, /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:00\+\d{2}:\d{2})?$/);
      }
    }
    if (harapan.extractionStatus === "gagal") {
      assert.equal(draft.timeline.length, 0);
    }

    // evidence cards
    assert.equal(draft.evidence.length, fx.evidence.length);
    draft.evidence.forEach((card, i) => {
      const ev = fx.evidence[i];
      assert.equal(card.id, ev.evidence_id);
      assert.equal(card.kind, ev.sumber);
      assert.equal(card.ok, !outputs[i].unreadable);
      assert.equal(card.extractionMode, outputs[i].extraction.mode);
    });

    // ekstraktor tidak mengarang modus
    assert.equal(draft.incident.modus.value, null);
    assert.equal(draft.incident.modus.verification, "belum_ada");
  }
});

test("kasus 01: timeline dan field detail sesuai kontrak", async () => {
  const { draft } = await draftForCase("case_sintetis_01");
  assert.equal(draft.timeline.length, 2);
  assert.equal(draft.timeline[0].at, "2026-12-18T14:05:00+07:00");
  assert.match(draft.timeline[0].detail, /Rp750\.000/);
  assert.equal(draft.timeline[0].source, "screenshot_chat");
  assert.equal(draft.timeline[1].at, null);
  assert.equal(draft.victim.name.source, "user_input");
  assert.equal(draft.incident.lossAmount.confidence, 0.98);
});

test("buildReportDraft memakai output yang sudah diekstrak backend", async () => {
  const fx = getFixtureCase("case_sintetis_01")!;
  const inputs = buildFixtureInputs(fx.caseId);
  const outputs: ExtractionOutput[] = [];
  for (const inp of inputs) outputs.push(await extractEvidence(inp));
  const draft = await buildReportDraft({
    caseId: fx.caseId,
    createdAt: fx.createdAt ?? null,
    victim: {
      name: fx.konteks_pelapor?.nama,
      phone: fx.konteks_pelapor?.telepon,
      email: fx.konteks_pelapor?.email,
    },
    evidence: inputs.map((inp, i) => ({
      input: inp,
      output: outputs[i],
      fileName: fx.evidence[i].file ?? null,
      uploadedAt: fx.evidence[i].uploadedAt ?? null,
    })),
  });
  assert.deepEqual(validateReportDraft(draft), { ok: true });
  assert.equal(draft.extraction.mode, "mock_vision");
  assert.equal(draft.evidence[0].lineCount, 6);
});

test("recomputeReportDraft: jawaban/koreksi Gerbang 1 memperbarui derived fields", async () => {
  const fx = getFixtureCase("case_sintetis_10")!;
  const { draft: original } = await draftForCase(fx.caseId);
  assert.equal(original.kelengkapan.siapGerbang1, false);
  assert.deepEqual(original.missingFields, ["incident.bankTargets[0].accountHolder"]);

  const clone = structuredClone(original);
  const targets = clone.incident.bankTargets.value!;
  targets[0].accountHolder = "Budi Santoso";
  clone.incident.bankTargets.confidence = 0.95;
  clone.incident.bankTargets.verification = "terkonfirmasi";
  const updated = recomputeReportDraft(clone);
  assert.deepEqual(validateReportDraft(updated), { ok: true });
  assert.deepEqual(updated.missingFields, []);
  assert.equal(updated.openQuestions.length, 0);
  assert.equal(updated.kelengkapan.siapGerbang1, true);
  assert.match(updated.timeline[0].detail, /a\.n Budi Santoso/);
  // draft asli tidak berubah
  assert.equal(original.kelengkapan.siapGerbang1, false);
  assert.equal(original.openQuestions.length, 1);

  // field terkonfirmasi manusia tidak lagi ditanya walau confidence < 0,70
  const f2 = getFixtureCase("case_sintetis_08")!;
  const { draft: d8 } = await draftForCase(f2.caseId);
  assert.equal(d8.openQuestions.filter((q) => q.priority === "tinggi").length, 1);
  const c8 = structuredClone(d8);
  c8.incident.occurredAt.verification = "terkonfirmasi";
  const r8 = recomputeReportDraft(c8);
  assert.equal(r8.openQuestions.some((q) => q.field === "incident.occurredAt"), false);
  assert.equal(r8.kelengkapan.siapGerbang1, true);
  assert.deepEqual(validateReportDraft(r8), { ok: true });
});

test("metadata URL/domain/telepon diturunkan bila output tidak membawa extras", async () => {
  const fx = getFixtureCase("case_sintetis_01")!;
  const inputs = buildFixtureInputs(fx.caseId);
  const out = await extractEvidence(inputs[0]);
  const stripped = { ...out, counterparty: undefined };
  const fakeOut = {
    ...stripped,
    evidenceId: "ev_tautan",
    rawText: "Kunjungi https://contoh.test/toko\nHubungi 0812-0000-0001",
    fields: [],
  };
  const draft = await buildReportDraft({
    caseId: "case_sintetis_tautan",
    evidence: [
      {
        input: { ...inputs[0], evidenceId: "ev_tautan", kind: "tautan" },
        output: fakeOut,
      },
    ],
  });
  assert.deepEqual(validateReportDraft(draft), { ok: true });
  assert.deepEqual(draft.counterparty.urls, ["https://contoh.test/toko"]);
  assert.deepEqual(draft.counterparty.domains, ["contoh.test"]);
  assert.deepEqual(draft.counterparty.phones, ["081200000001"]);
  // bukti tautan tidak menghasilkan ExtractedField fakta
  assert.equal(draft.incident.lossAmount.value, null);
});

test("mode fixture mengabaikan env live dan tidak memanggil jaringan", async () => {
  const snap = snapshotEnv();
  try {
    process.env.BELA_VISION_MODE = "fixture";
    process.env.BELA_VISION_ENDPOINT = "http://127.0.0.1:1/never";
    const [inp] = buildFixtureInputs("case_sintetis_01");
    const out = await extractEvidence(inp);
    assert.equal(out.extraction.mode, "mock_vision");
    assert.equal(out.unreadable, false);
    assert.equal(out.extraction.attempts.length, 1);
    assert.equal(out.extraction.attempts[0].provider, "mock_vision");
  } finally {
    restoreEnv(snap);
  }
});

test("live vision: sukses lewat endpoint HTTP (env), tanpa membocorkan secret", async () => {
  const snap = snapshotEnv();
  const requests: Array<{ headers: http.IncomingHttpHeaders; body: Record<string, unknown> }> = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      requests.push({ headers: req.headers, body: JSON.parse(body) as Record<string, unknown> });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          lines: [
            "Chat: Toko Live (WhatsApp)",
            "Penjual: Transfer ke BCA 5271048392 a.n Budi Santoso ya kak.",
            "Pembeli: Sudah transfer Rp123.000 tanggal 18/12/2026 pukul 10:15 WIB.",
          ],
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    process.env.BELA_VISION_MODE = "live";
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${port}/extract`;
    process.env.BELA_VISION_API_KEY = "test-key-bukan-secret";
    process.env.BELA_VISION_MODEL = "uji-model";
    const out = await extractEvidence({
      evidenceId: "ev_live",
      kind: "screenshot_chat",
      storageKey: "live/key.png",
      mimeType: "image/png",
      sha256: "abc123",
      referenceDate: "2026-12-19",
    });
    assert.equal(out.extraction.mode, "vision_llm");
    assert.deepEqual(out.extraction.modesUsed, ["vision_llm"]);
    assert.equal(out.engine, "vision");
    assert.equal(out.unreadable, false);
    assert.equal(out.extraction.providerLabel, "live_vision:uji-model");
    assert.equal(requests.length, 1);
    assert.equal(requests[0].headers.authorization, "Bearer test-key-bukan-secret");
    assert.equal(requests[0].body.model, "uji-model");
    assert.match(String(requests[0].body.prompt), /JSON/);
    assert.equal(out.extraction.attempts.length, 1);
    assert.equal(out.extraction.attempts[0].ok, true);
    // secret/endpoint tidak boleh muncul di metadata output
    assert.equal(JSON.stringify(out.extraction).includes("test-key-bukan-secret"), false);
    const fields = Object.fromEntries(out.fields.map((f) => [f.path, f]));
    assert.equal(fields["incident.lossAmount"].value, 123000);
    assert.equal(fields["incident.occurredAt"].value, "2026-12-18T10:15:00+07:00");
    assert.equal(fields["incident.channel"].value, "whatsapp");
    assert.equal(fields["counterparty.sellerName"].value, "Toko Live");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreEnv(snap);
  }
});

test("live vision gagal (HTTP 500) -> fallback deterministik ocr_text, retry 1x, conf <= 0,70", async () => {
  const snap = snapshotEnv();
  let hits = 0;
  const server = http.createServer((_req, res) => {
    hits += 1;
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "boom" }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    process.env.BELA_VISION_MODE = "live";
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${port}/extract`;
    const inputs = buildFixtureInputs("case_sintetis_03");
    const ev2 = inputs[1];
    const out = await extractEvidence(ev2);
    assert.equal(hits, 2, "live harus retry 1x (total 2 request)");
    assert.equal(out.unreadable, false);
    assert.equal(out.extraction.mode, "fallback_deterministic");
    assert.deepEqual(out.extraction.modesUsed, ["fallback_deterministic"]);
    assert.equal(out.engine, "deterministic_parser");
    assert.ok(out.extraction.errors.some((e) => e.includes("vision live gagal")));
    assert.ok(out.extraction.warnings.some((w) => w.includes("fallback deterministik")));
    assert.ok(out.fields.length > 0);
    for (const f of out.fields) assert.ok(f.confidence <= 0.7);
    const fields = Object.fromEntries(out.fields.map((f) => [f.path, f]));
    assert.equal(fields["incident.lossAmount"].value, 1500000);
    const bt = fields["incident.bankTargets"].value;
    assert.ok(Array.isArray(bt));
    assert.equal(bt[0].accountNumber, "5271048392");
    assert.equal(out.extraction.attempts.filter((a) => a.provider === "live_vision").length, 2);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreEnv(snap);
  }
});

test("live vision gagal tanpa ocr_text -> unreadable + mode gagal (tidak mengarang)", async () => {
  const snap = snapshotEnv();
  const server = http.createServer((_req, res) => {
    res.writeHead(500);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    process.env.BELA_VISION_MODE = "live";
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${port}/extract`;
    const [inp] = buildFixtureInputs("case_sintetis_07");
    const out = await extractEvidence(inp);
    assert.equal(out.unreadable, true);
    assert.equal(out.extraction.mode, "gagal");
    assert.equal(out.extraction.status, "gagal");
    assert.equal(out.fields.length, 0);
    assert.ok(out.extraction.errors.some((e) => e.includes("vision live gagal")));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreEnv(snap);
  }
});

test("live vision belum dikonfigurasi -> error jujur, bukti tidak terbaca", async () => {
  const snap = snapshotEnv();
  try {
    process.env.BELA_VISION_MODE = "live";
    delete process.env.BELA_VISION_ENDPOINT;
    const out = await extractEvidence({
      evidenceId: "ev_tanpa_fixture",
      kind: "screenshot_chat",
      storageKey: "tidak/ada",
      mimeType: "image/png",
      sha256: "tidak-ada",
    });
    assert.equal(out.unreadable, true);
    assert.equal(out.extraction.mode, "gagal");
    assert.ok(out.extraction.errors.some((e) => e.includes("BELA_VISION_ENDPOINT")));
  } finally {
    restoreEnv(snap);
  }
});

test("mode auto: live gagal -> memakai fixture mock berlabel mock_vision + warning", async () => {
  const snap = snapshotEnv();
  const server = http.createServer((_req, res) => {
    res.writeHead(500);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    process.env.BELA_VISION_MODE = "auto";
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${port}/extract`;
    const [inp] = buildFixtureInputs("case_sintetis_01");
    const out = await extractEvidence(inp);
    assert.equal(out.extraction.mode, "mock_vision");
    assert.equal(out.unreadable, false);
    assert.ok(out.extraction.warnings.some((w) => w.includes("live vision gagal")));
    assert.ok(out.extraction.errors.some((e) => e.includes("vision live gagal")));
    assert.ok(out.extraction.attempts.some((a) => a.provider === "mock_vision" && a.ok));
    assert.ok(out.fields.some((f) => f.path === "incident.lossAmount"));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreEnv(snap);
  }
});

test("fixture tidak berlabel sintetis ditolak / tidak dipakai", () => {
  const snap = snapshotEnv();
  const dir = mkdtempSync(path.join(tmpdir(), "bela-fx-"));
  try {
    writeFileSync(
      path.join(dir, "case-99-palsu.json"),
      JSON.stringify({
        sintetis: false,
        label: "bukan sintetis",
        caseId: "case_palsu",
        evidence: [
          {
            evidence_id: "ev_01",
            sumber: "screenshot_chat",
            storageKey: "fixture://case_palsu/ev_01",
            mock_vision: { status: "ok", lines: ["Chat: X (Shopee)"] },
          },
        ],
      }),
    );
    process.env.BELA_FIXTURE_CASES_DIR = dir;
    clearFixtureCache();
    assert.equal(getFixtureCase("case_palsu")?.sintetis, false);
    assert.throws(() => buildFixtureInputs("case_palsu"), /sintetis/);
    const match = resolveFixtureEvidence({
      evidenceId: "ev_01",
      kind: "screenshot_chat",
      storageKey: "fixture://case_palsu/ev_01",
      mimeType: "image/png",
      sha256: "x",
    });
    assert.equal(match, null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    restoreEnv(snap);
  }
});

test("L3-01: evidenceId berurut saja tidak memetakan upload arbitrer ke fixture", async () => {
  const snap = snapshotEnv();
  try {
    process.env.BELA_VISION_MODE = "fixture";
    const probes: Array<[string, "screenshot_chat" | "bukti_transfer" | "mutasi"]> = [
      ["ev_01", "screenshot_chat"],
      ["ev_02", "bukti_transfer"],
      ["ev_03", "screenshot_chat"],
      ["ev_01", "mutasi"],
    ];
    for (const [evidenceId, kind] of probes) {
      const input = {
        evidenceId,
        kind,
        storageKey: `incidents/inc-random/evidence/${evidenceId}`,
        mimeType: "image/png",
        sha256: "sha256-acak-tidak-cocok",
        fileName: "foto-bukti-saya.png",
      };
      assert.equal(resolveFixtureEvidence(input), null, `evidenceId ${evidenceId} tidak boleh cocok`);
      const out = await extractEvidence(input);
      assert.equal(out.unreadable, true);
      assert.equal(out.extraction.mode, "gagal");
      assert.equal(out.fields.length, 0);
      assert.ok(out.extraction.errors.some((e) => e.includes("fixture bukti tidak ditemukan")));
    }

    // Teks biasa bernama .png sebagai ev_01: laporan gagal jujur, 0 field karangan
    const randomInput = {
      evidenceId: "ev_01",
      kind: "screenshot_chat" as const,
      storageKey: "incidents/inc/evidence/ev_01",
      mimeType: "image/png",
      sha256: "sha-acak",
      fileName: "catatan-random.png",
      referenceDate: "2026-12-19",
    };
    const draft = await buildReportDraft({
      caseId: "case_upload_arbitrer",
      evidence: [{ input: randomInput }],
    });
    assert.equal(draft.extraction.mode, "gagal");
    assert.equal(draft.extraction.status, "gagal");
    assert.equal(draft.incident.lossAmount.value, null);
    assert.equal(draft.incident.bankTargets.value, null);
    assert.equal(draft.incident.occurredAt.value, null);
    assert.equal(draft.counterparty.sellerName.value, null);
    assert.ok(
      draft.openQuestions.some(
        (q) => q.field === "incident.lossAmount" && q.priority === "tinggi",
      ),
    );
    assert.deepEqual(validateReportDraft(draft), { ok: true });

    // Cocok eksplisit lewat basename fileName tetap berjalan (case-01)
    const byFile = resolveFixtureEvidence({
      evidenceId: "ev_upload_99",
      kind: "screenshot_chat",
      storageKey: "incidents/x/evidence/ev_upload_99",
      mimeType: "image/png",
      sha256: "acak",
      fileName: "fixtures/screenshots/sintetis-01-chat.png",
    });
    assert.equal(byFile?.fixtureCase.caseId, "case_sintetis_01");
    assert.equal(byFile?.evidence.evidence_id, "ev_01");

    // Cocok eksplisit lewat hint fixture:<caseId>:<evidenceId>
    const byHint = resolveFixtureEvidence({
      evidenceId: "ev_upload_99",
      kind: "bukti_transfer",
      storageKey: "incidents/x/evidence/ev_upload_99",
      mimeType: "image/png",
      sha256: "acak",
      hints: ["fixture:case_sintetis_05:ev_03"],
    });
    assert.equal(byHint?.fixtureCase.caseId, "case_sintetis_05");
    assert.equal(byHint?.evidence.evidence_id, "ev_03");

    // Hint caseId saja yang ambigu (case-05 punya dua screenshot_chat) -> null
    const ambiguous = resolveFixtureEvidence({
      evidenceId: "ev_01",
      kind: "screenshot_chat",
      storageKey: "incidents/x/evidence/ev_01",
      mimeType: "image/png",
      sha256: "acak",
      hints: ["fixture:case_sintetis_05"],
    });
    assert.equal(ambiguous, null);

    // Hint caseId saja dengan satu bukti berjenis sama (case-03 bukti_transfer) -> cocok
    const byCase = resolveFixtureEvidence({
      evidenceId: "ev_02",
      kind: "bukti_transfer",
      storageKey: "incidents/x/evidence/ev_02",
      mimeType: "image/png",
      sha256: "acak",
      hints: ["fixture:case_sintetis_03"],
    });
    assert.equal(byCase?.fixtureCase.caseId, "case_sintetis_03");
    assert.equal(byCase?.evidence.evidence_id, "ev_02");
  } finally {
    restoreEnv(snap);
  }
});

test("L3-01: live/auto gagal tidak mengganti OCR fixture untuk upload arbitrer", async () => {
  const snap = snapshotEnv();
  const server = http.createServer((_req, res) => {
    res.writeHead(500);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${port}/extract`;
    const input = {
      evidenceId: "ev_02",
      kind: "bukti_transfer" as const,
      storageKey: "incidents/x/evidence/ev_02",
      mimeType: "image/png",
      sha256: "sha-acak",
      fileName: "random.png",
    };
    for (const mode of ["live", "auto"] as const) {
      process.env.BELA_VISION_MODE = mode;
      const out = await extractEvidence(input);
      assert.equal(out.unreadable, true, `mode ${mode}`);
      assert.equal(out.extraction.mode, "gagal", `mode ${mode}`);
      assert.equal(out.fields.length, 0, `mode ${mode}`);
      assert.equal(out.extraction.modesUsed.includes("fallback_deterministic"), false);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreEnv(snap);
  }
});


test("L3-11: formatReferenceDate default Asia/Jakarta dengan boundary pergantian hari UTC", () => {
  // 16:59 UTC = 23:59 WIB (20 Des); 17:00 UTC = 00:00 WIB (21 Des).
  assert.equal(formatReferenceDate(new Date("2026-12-20T16:59:59Z")), "2026-12-20");
  assert.equal(formatReferenceDate(new Date("2026-12-20T17:00:00Z")), "2026-12-21");
  assert.equal(formatReferenceDate(new Date("2026-12-20T17:57:00Z")), "2026-12-21");
  // Override timezone eksplisit (mis. host UTC) mengikuti timezone itu.
  assert.equal(formatReferenceDate(new Date("2026-12-20T17:57:00Z"), "UTC"), "2026-12-20");
  assert.equal(resolveReferenceTimeZone("UTC"), "UTC");
});

test("L3-11: env BELA_REFERENCE_TIMEZONE valid dipakai; tidak valid fallback Asia/Jakarta", () => {
  const prev = process.env.BELA_REFERENCE_TIMEZONE;
  try {
    process.env.BELA_REFERENCE_TIMEZONE = "UTC";
    assert.equal(resolveReferenceTimeZone(), "UTC");
    assert.equal(formatReferenceDate(new Date("2026-12-20T17:57:00Z")), "2026-12-20");
    process.env.BELA_REFERENCE_TIMEZONE = "Bukan/Timezone";
    assert.equal(resolveReferenceTimeZone(), "Asia/Jakarta");
    assert.equal(formatReferenceDate(new Date("2026-12-20T17:57:00Z")), "2026-12-21");
  } finally {
    if (prev === undefined) delete process.env.BELA_REFERENCE_TIMEZONE;
    else process.env.BELA_REFERENCE_TIMEZONE = prev;
  }
});

test("L3-02: bukti text/plain atau text/uri-list (kind tautan) jujur unreadable, bukan mock_vision ok", async () => {
  const snap = snapshotEnv();
  const prevTz = process.env.BELA_REFERENCE_DATE;
  try {
    process.env.BELA_VISION_MODE = "fixture";
    process.env.BELA_FIXTURE_CASES_DIR = path.resolve(process.cwd(), "fixtures", "cases");
    clearFixtureCache();
    const out = await extractEvidence({
      evidenceId: "ev_01",
      kind: "tautan",
      fileName: "sintetis-01-chat.png",
      mimeType: "text/uri-list",
      storageKey: "fixture://case_sintetis_01/ev_01",
      sha256: "0".repeat(64),
      hints: ["fixture:case_sintetis_01:ev_01"],
    });
    assert.equal(out.unreadable, true);
    assert.deepEqual(out.fields, []);
    assert.equal(out.extraction.mode, "gagal");
    assert.equal(out.extraction.status, "gagal");
    assert.ok(out.extraction.attempts.every((a) => a.provider !== "mock_vision" || !a.ok));
    assert.ok(out.extraction.errors.some((e) => /teks|tautan/i.test(e)));
    const card = out.extraction.attempts.find((a) => a.provider === "text_evidence");
    assert.ok(card && card.ok === false);
  } finally {
    restoreEnv(snap);
    if (prevTz === undefined) delete process.env.BELA_REFERENCE_DATE;
    else process.env.BELA_REFERENCE_DATE = prevTz;
  }
});
