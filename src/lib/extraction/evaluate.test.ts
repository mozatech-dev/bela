import test from "node:test";
import assert from "node:assert/strict";

import { runEvaluation } from "./evaluate";

test("evaluasi 10 kasus sintetis: semua lulus, tanpa field salah/terlewat", async () => {
  const result = await runEvaluation();
  const s = result.summary;

  assert.equal(s.totalCases, 10);
  assert.equal(s.passedCases, 10);
  assert.equal(s.validationFailures, 0);

  // Tidak ada field salah (false positive) atau wajib yang terlewat (false negative)
  assert.equal(s.fieldOutcomes.salah, 0);
  assert.equal(s.fieldOutcomes.kosong_tak_terduga, 0);
  assert.equal(s.fieldOutcomes.benar, 107);
  assert.equal(s.fieldOutcomes.kosong_benar, 16);
  assert.equal(s.requiredFieldOutcomes.salah, 0);
  assert.equal(s.requiredFieldOutcomes.kosong_tak_terduga, 0);
  assert.equal(s.requiredFieldOutcomes.benar, 75);
  assert.equal(s.requiredFieldOutcomes.kosong_benar, 15);

  // Anti-jebakan lolos semua
  assert.equal(s.antiJebakanTotal, 3);
  assert.equal(s.antiJebakanLulus, 3);

  // Bukti: 17 total, 15 mock, 1 fallback, 1 gagal; cap fallback <= 0,70 dipatuhi
  assert.equal(s.evidenceTotal, 17);
  assert.equal(s.evidenceByMode.mock_vision, 15);
  assert.equal(s.evidenceByMode.fallback_deterministic, 1);
  assert.equal(s.evidenceByMode.gagal, 1);
  assert.equal(s.evidenceByMode.vision_llm, 0);
  assert.equal(s.fallbackEvidenceCount, 1);
  assert.equal(s.fallbackCapRespected, true);
  assert.equal(s.unreadableEvidenceCount, 1);

  // Konflik dan ask-back
  assert.equal(s.conflictCases, 1);
  assert.equal(s.conflictFields, 1);
  assert.equal(s.askBackCases, 5);
  assert.equal(s.totalOpenQuestions, 18);
  assert.equal(s.askBackHighPriorityFields, 18);
  assert.equal(s.casesSiapGerbang1, 5);
  assert.equal(s.casesBelumSiap, 5);

  // Tiga field wajib berconfidence rendah semuanya ditanyakan (ask-back)
  assert.equal(s.lowConfidenceRequiredFields.length, 3);
  for (const f of s.lowConfidenceRequiredFields) {
    assert.equal(f.band, "rendah");
    assert.ok(f.confidence < 0.7);
    assert.equal(f.asked, true);
  }

  // Status & mode
  assert.deepEqual(s.statusCounts, { lengkap: 6, sebagian: 3, gagal: 1 });
  assert.deepEqual(s.modeCounts, { mock_vision: 9, gagal: 1 });

  // Pita confidence field non-kosong konsisten dengan jumlah field benar
  assert.equal(
    s.confidenceBandsNonEmptyChecks.tinggi +
      s.confidenceBandsNonEmptyChecks.sedang +
      s.confidenceBandsNonEmptyChecks.rendah,
    s.fieldOutcomes.benar,
  );

  // Kasus 02 (bukti kurang) tidak mengarang: 6 wajib kosong, 8 pertanyaan tinggi
  const c02 = result.cases.find((c) => c.caseId === "case_sintetis_02");
  assert.ok(c02);
  assert.equal(c02.siapGerbang1, false);
  assert.equal(c02.kelengkapan.wajibKosong, 6);
  assert.equal(c02.openQuestions.length, 8);
  assert.equal(c02.fieldCounts.salah, 0);

  // Kasus 06 (konflik) tidak memilih otomatis
  const c06 = result.cases.find((c) => c.caseId === "case_sintetis_06");
  assert.ok(c06);
  assert.deepEqual(c06.conflicts, [
    { path: "incident.lossAmount", options: [1700000, 1500000] },
  ]);
  assert.equal(c06.siapGerbang1, false);

  // Kasus 07 (tidak terbaca) jujur: mode gagal, semua field bukti kosong
  const c07 = result.cases.find((c) => c.caseId === "case_sintetis_07");
  assert.ok(c07);
  assert.equal(c07.extractionStatus, "gagal");
  assert.equal(c07.evidence[0].unreadable, true);
  assert.equal(c07.evidence[0].mode, "gagal");

  // Kasus 03 (fallback) mematuhi cap 0,70 pada bukti fallback
  const c03 = result.cases.find((c) => c.caseId === "case_sintetis_03");
  assert.ok(c03);
  const fb = c03.evidence.find((e) => e.fallback);
  assert.ok(fb);
  assert.equal(fb.fallbackCapRespected, true);
  assert.ok((fb.fallbackMaxFieldConfidence ?? 1) <= 0.7);
  assert.ok(c03.warnings.some((w) => w.includes("fallback deterministik")));
});
