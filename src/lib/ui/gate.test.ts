import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatDraftKosong } from "./draft";
import { normalisasiDraft } from "./normalize";
import { dapatMenyetujui, evaluasiDokumenSiap, evaluasiGerbang1, pertanyaanTerbuka } from "./gate";
import type { DokumenUI, PertanyaanUI, ReportDraft } from "./types";

function fixtureDraft(): ReportDraft {
  const raw = JSON.parse(
    readFileSync(
      new URL("../../../spikes/chat-to-json/output/case-01-lengkap.json", import.meta.url),
      "utf8",
    ),
  ) as unknown;
  return normalisasiDraft(raw, "case_sintetis_01");
}

function q(overrides: Partial<PertanyaanUI>): PertanyaanUI {
  return {
    id: "q_01",
    field: "incident.lossAmount",
    question: "Berapa nominalnya?",
    reason: "tidak ditemukan",
    priority: "tinggi",
    jenis: "angka",
    langkahTerkait: 2,
    status: "terbuka",
    jawaban: null,
    dijawabPada: null,
    ...overrides,
  };
}

function doc(overrides: Partial<DokumenUI> = {}): DokumenUI {
  return {
    id: "doc_1",
    docType: "form_iasc",
    judul: "Form IASC",
    status: "siap",
    watermark: "DRAFT",
    version: 1,
    storageKey: "k",
    pratinjauUrl: null,
    pdfFinalUrl: null,
    pageCount: 2,
    sha256: "abc",
    renderedAt: "2026-12-19T10:00:00+07:00",
    ringkasanTigaPoin: ["a", "b", "c"],
    teksWhatsapp: null,
    ...overrides,
  };
}

test("fixture lengkap lulus Gerbang 1 walau field belum_diverifikasi", () => {
  const draft = fixtureDraft();
  assert.equal(draft.kelengkapan.siapGerbang1, true);
  const ev = evaluasiGerbang1({ draft });
  assert.equal(ev.lulus, true);
  assert.equal(ev.totalFieldWajib, 9);
  assert.equal(ev.fieldSelesai, 9);
  assert.equal(ev.pertanyaanTinggiTerbuka, 0);
  assert.equal(ev.wajibKosong.length, 0);
  assert.match(ev.teksProgres, /9 dari 9 field wajib siap/);
});

test("field perlu_dicek Tinggi/Sedang tidak memblokir Gerbang 1", () => {
  const draft = fixtureDraft();
  // sellerName fixture berconfidence 0.72 (Sedang) & belum_diverifikasi.
  const seller = draft.counterparty.sellerName;
  assert.equal(seller.verification, "belum_diverifikasi");
  assert.equal(seller.confidence, 0.72);
  const ev = evaluasiGerbang1({ draft });
  assert.equal(ev.lulus, true);
  assert.equal(ev.fieldSelesai, 9);
});

test("pertanyaan prioritas tinggi terbuka memblokir Gerbang 1", () => {
  const draft = fixtureDraft();
  const ev = evaluasiGerbang1({
    draft,
    pertanyaan: [q({ priority: "tinggi", status: "terbuka" })],
  });
  assert.equal(ev.lulus, false);
  assert.equal(ev.pertanyaanTinggiTerbuka, 1);
  assert.ok(ev.blockers.some((b) => b.alasan === "pertanyaan_tinggi"));
});

test("pertanyaan tinggi yang sudah dijawab/dilewati tidak memblokir (kecuali field kosong)", () => {
  assert.equal(pertanyaanTerbuka(q({ status: "dijawab" })), false);
  assert.equal(pertanyaanTerbuka(q({ status: "dilewati" })), false);
  assert.equal(pertanyaanTerbuka(q({ status: "terbuka", jawaban: "18500000" })), false);
  assert.equal(pertanyaanTerbuka(q({ status: "terbuka" })), true);
  const draft = fixtureDraft();
  const ev = evaluasiGerbang1({
    draft,
    pertanyaan: [q({ priority: "tinggi", status: "dijawab", jawaban: "18500000" })],
  });
  assert.equal(ev.lulus, true);
});

test("field wajib kosong memblokir Gerbang 1", () => {
  const draft = fixtureDraft();
  draft.victim.name = {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_ada",
  };
  const ev = evaluasiGerbang1({ draft });
  assert.equal(ev.lulus, false);
  assert.ok(ev.wajibKosong.includes("victim.name"));
  assert.equal(ev.fieldSelesai, 8);
});

test("field wajib konflik memblokir sampai dipilih/dikoreksi", () => {
  const draft = fixtureDraft();
  draft.incident.lossAmount = {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "konflik",
    options: [750000, 700000],
  };
  const ev = evaluasiGerbang1({ draft });
  assert.equal(ev.lulus, false);
  assert.ok(ev.wajibKonflik.includes("incident.lossAmount"));
  assert.ok(!ev.wajibKosong.includes("incident.lossAmount"));
});

test("field wajib berkeyakinan Rendah wajib dikonfirmasi/dikoreksi", () => {
  const draft = fixtureDraft();
  draft.incident.bankTargets = {
    ...draft.incident.bankTargets,
    confidence: 0.58,
    verification: "belum_diverifikasi",
  };
  const sebelum = evaluasiGerbang1({ draft });
  assert.equal(sebelum.lulus, false);
  assert.ok(sebelum.blockers.some((b) => b.alasan === "rendah"));
  assert.equal(sebelum.fieldSelesai, 6);

  // Setelah dikonfirmasi manusia (verification dikoreksi), lulus kembali.
  draft.incident.bankTargets = { ...draft.incident.bankTargets, verification: "dikoreksi", confidence: 1 };
  draft.kelengkapan = { ...draft.kelengkapan, siapGerbang1: true };
  const sesudah = evaluasiGerbang1({ draft });
  assert.equal(sesudah.lulus, true);
  assert.equal(sesudah.fieldSelesai, 9);
});

test("draft kosong tidak lulus", () => {
  const ev = evaluasiGerbang1({ draft: buatDraftKosong("case_kosong") });
  assert.equal(ev.lulus, false);
  assert.equal(ev.fieldSelesai, 0);
});

test("dokumen siap/usang/belum ada dan gerbang 2", () => {
  assert.equal(evaluasiDokumenSiap([]).siap, false);
  assert.equal(evaluasiDokumenSiap([doc(), doc({ id: "doc_2" })]).siap, true);
  assert.equal(evaluasiDokumenSiap([doc(), doc({ id: "doc_2", status: "usang" })]).siap, false);
  assert.equal(evaluasiDokumenSiap([doc({ status: "belum_ada" })]).siap, false);

  const draft = fixtureDraft();
  const gate = evaluasiGerbang1({ draft });
  assert.equal(dapatMenyetujui(gate, [doc(), doc({ id: "doc_2", status: "usang" })]).boleh, false);
  assert.equal(dapatMenyetujui(gate, [doc(), doc({ id: "doc_2" })]).boleh, true);
});

test("ringkasan Gerbang 1 server dipakai saat daftar pertanyaan terbuka dibatasi", () => {
  const draft = fixtureDraft();
  draft.kelengkapan = { ...draft.kelengkapan, siapGerbang1: false };
  const ev = evaluasiGerbang1({
    draft,
    pertanyaan: [q({ priority: "tinggi", status: "terbuka" })],
    gerbangServer: { lulus: false, pertanyaanTinggiTerbuka: 8, fieldSelesai: 6 },
  });
  assert.equal(ev.pertanyaanTinggiTerbuka, 8);
  assert.equal(ev.lulus, false);
  assert.ok(
    ev.blockers.some(
      (b) => b.alasan === "pertanyaan_tinggi" && b.label.includes("8"),
    ),
  );
});
