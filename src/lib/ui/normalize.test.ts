import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { factIdUntukPath, normalisasiInsidenResponse } from "./normalize";

function loadFixtureOutput(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(
      new URL("../../../spikes/chat-to-json/output/case-01-lengkap.json", import.meta.url),
      "utf8",
    ),
  ) as Record<string, unknown>;
}

test("normalisasi bentuk flat Insiden (UX-FLOW §10.4)", () => {
  const laporan = loadFixtureOutput();
  const raw = {
    id: "inc_flat_01",
    status: "menunggu",
    subStatus: "menunggu_persetujuan",
    laporan,
    bukti: [
      {
        id: "ev_01",
        kind: "screenshot_chat",
        fileName: "chat-1.png",
        uploadedAt: "2026-12-19T08:55:00+07:00",
        ukuranByte: 430080,
        mime: "image/png",
        statusUnggah: "selesai",
        thumbnailUrl: "/api/x/thumb",
        diblur: false,
      },
      {
        id: "ev_ktp",
        kind: "ktp",
        fileName: "ktp.png",
        ukuranByte: 655360,
        statusUnggah: "selesai",
        diblur: true,
        thumbnailUrl: "/api/x/ktp-blur",
      },
    ],
    timelineAgen: [
      {
        id: "a1",
        langkah: 1,
        jenis: "langkah",
        judul: "Kumpulkan bukti",
        ringkasan: "1 bukti dibaca",
        tool: ["vision.extract"],
        status: "selesai",
        mulai: "2026-12-19T09:00:00+07:00",
        durasiMs: 12000,
      },
      {
        id: "a2",
        langkah: 3,
        status: "sebagian",
        detail: "RDAP timeout",
        tool: ["rdap.lookup", "webrisk.lookup", "laporan.search", "tool.palsu"],
      },
    ],
    temuan: {
      domain: { nilai: "toko-style-id.shop", umurHari: 2, status: "ok", sumber: "rdap.lookup" },
      webRisk: { tingkat: "tidak_tersedia", detail: "API tidak tersedia", sumber: "webrisk.lookup" },
      laporanRekening: { jumlahCocok: 3, sumber: "laporan.search", catatan: "SINTETIS" },
      statusRingkas: "sebagian",
    },
    pertanyaan: [
      {
        id: "q_01",
        field: "incident.occurredAt",
        question: "Kapan transfer dilakukan?",
        reason: "tanggal relatif",
        priority: "tinggi",
        status: "terbuka",
      },
    ],
    dokumen: [
      {
        id: "doc_1",
        docType: "form_iasc",
        judul: "Form IASC — Rekening BCA 8830••••429",
        rekeningTujuan: "BCA 8830••••429",
        status: "siap",
        watermark: "DRAFT",
        version: 1,
        pageCount: 2,
        sha256: "hash1",
        renderedAt: "2026-12-19T09:01:00+07:00",
        ringkasanTigaPoin: ["satu", "dua", "tiga"],
      },
    ],
    gerbang: {
      gerbang1: { lulus: true },
      gerbang2: { disetujui: false, pada: null, documentHashes: [] },
    },
    pengiriman: {
      status: "belum",
      emailBank: "bank-demo@bela.example.invalid",
      subjek: "Pengaduan transaksi",
      lampiran: ["doc_1"],
      followUp: { dijadwalkan: false, pada: null },
    },
    timer: {
      mulaiPada: "2026-12-19T08:55:00+07:00",
      berhentiPada: "2026-12-19T09:01:00+07:00",
      durasiMs: 360000,
      targetMs: 300000,
    },
    consent: { diberikan: true, pada: "2026-12-19T08:54:00+07:00" },
    modeDemoSintetis: true,
    privasi: { hapusOtomatisPada: "2026-12-20T08:54:00+07:00", bisaDihapusSekarang: true },
    fakta: [
      { id: "fact-uuid-1", path: "incident.lossAmount", value: 750000 },
      { id: "fact-uuid-2", path: "victim.name", value: "Rina Kartika" },
    ],
  };

  const ins = normalisasiInsidenResponse(raw);
  assert.equal(ins.id, "inc_flat_01");
  assert.equal(ins.status, "menunggu");
  assert.equal(ins.subStatus, "menunggu_persetujuan");
  assert.equal(ins.laporan.victim.name.value, "Rina Kartika");
  assert.equal(ins.laporan.incident.lossAmount.value, 750000);
  assert.equal(ins.bukti.length, 2);
  const ktp = ins.bukti.find((b) => b.kind === "ktp");
  assert.ok(ktp);
  assert.equal(ktp.diblur, true);
  assert.equal(ins.timelineAgen.length, 2);
  assert.deepEqual(ins.timelineAgen[0].tool, ["vision.extract"]);
  assert.deepEqual(ins.timelineAgen[1].tool, ["rdap.lookup", "webrisk.lookup", "laporan.search"]);
  assert.equal(ins.timelineAgen[1].status, "sebagian");
  assert.equal(ins.temuan?.domain?.umurHari, 2);
  assert.equal(ins.temuan?.webRisk?.tingkat, "tidak_tersedia");
  assert.equal(ins.temuan?.laporanRekening?.jumlahCocok, 3);
  assert.equal(ins.pertanyaan.length, 1);
  assert.equal(ins.pertanyaan[0].jenis, "tanggal");
  assert.equal(ins.dokumen.length, 1);
  assert.equal(ins.dokumen[0].watermark, "DRAFT");
  assert.deepEqual(ins.dokumen[0].ringkasanTigaPoin, ["satu", "dua", "tiga"]);
  assert.equal(ins.pengiriman.emailBank, "bank-demo@bela.example.invalid");
  assert.equal(ins.timer.durasiMs, 360000);
  assert.equal(ins.timer.sumber, "server");
  assert.equal(ins.gerbang.gerbang2.disetujui, false);
  assert.equal(ins.modeDemoSintetis, true);
  assert.equal(ins.privasi.hapusOtomatisPada, "2026-12-20T08:54:00+07:00");
  assert.equal(factIdUntukPath(ins, "incident.lossAmount"), "incident.lossAmount");
  assert.equal(factIdUntukPath(ins, "incident.bankTargets[0].accountNumber"), "incident.bankTargets[0].accountNumber");
  assert.equal(ins.factIds["incident.lossAmount"], "fact-uuid-1");
});

test("normalisasi amplop { incident, report, ... } dan alias snake_case", () => {
  const laporan = loadFixtureOutput();
  const raw = {
    incident: {
      id: "inc_env_02",
      status: "disetujui",
      sub_status: "siap_dikirim",
      consent_at: "2026-12-19T08:54:00+07:00",
    },
    report: laporan,
    documents: [
      {
        documentId: "doc_env_1",
        doc_type: "form_iasc",
        title: "Form IASC",
        status: "final",
        watermark: "FINAL",
        version: 2,
        sha256: "finalhash",
        summaryPoints: ["a", "b", "c"],
        pdfFinalUrl: "/api/incidents/inc_env_02/documents/doc_env_1/download",
      },
    ],
    gerbang2: {
      disetujui: true,
      approved_at: "2026-12-19T10:41:00+07:00",
      document_hashes: [{ document_id: "doc_env_1", version: 2, sha256: "finalhash" }],
    },
    delivery: {
      status: "gagal",
      to_addresses: ["bank-demo@bela.example.invalid"],
      subject: "Pengaduan",
      attachments: [{ documentId: "doc_env_1" }],
      last_error: "SMTP timeout",
      followUp: { scheduled: false },
    },
    timer: {},
    dataDir: "abaikan",
  };
  const ins = normalisasiInsidenResponse(raw);
  assert.equal(ins.id, "inc_env_02");
  assert.equal(ins.status, "disetujui");
  assert.equal(ins.subStatus, "siap_dikirim");
  assert.equal(ins.laporan.caseId, "case_sintetis_01");
  assert.equal(ins.dokumen[0].id, "doc_env_1");
  assert.equal(ins.dokumen[0].watermark, "FINAL");
  assert.equal(ins.dokumen[0].status, "final");
  assert.equal(ins.gerbang.gerbang2.disetujui, true);
  assert.equal(ins.gerbang.gerbang2.pada, "2026-12-19T10:41:00+07:00");
  assert.equal(ins.gerbang.gerbang2.documentHashes[0].sha256, "finalhash");
  assert.equal(ins.pengiriman.status, "gagal");
  assert.equal(ins.pengiriman.error, "SMTP timeout");
  assert.equal(ins.pengiriman.emailBank, "bank-demo@bela.example.invalid");
  assert.deepEqual(ins.pengiriman.lampiran, ["doc_env_1"]);
  assert.equal(ins.consent.diberikan, true);
  assert.equal(ins.gerbang.gerbang2.disetujui, true);
});

test("respons kosong/rusak tidak mengarang data", () => {
  const ins = normalisasiInsidenResponse({ id: "inc_kosong" }, "inc_kosong");
  assert.equal(ins.status, "menunggu");
  assert.equal(ins.subStatus, "menunggu_bukti");
  assert.equal(ins.bukti.length, 0);
  assert.equal(ins.dokumen.length, 0);
  assert.equal(ins.laporan.victim.name.verification, "belum_ada");
  assert.equal(ins.laporan.victim.name.value, null);
  assert.equal(ins.laporan.kelengkapan.siapGerbang1, false);
  assert.equal(ins.timer.mulaiPada, null);
  assert.equal(ins.timer.durasiMs, null);
  assert.equal(ins.timer.sumber, "belum");
  assert.equal(ins.pengiriman.emailBank, null);
  assert.equal(ins.modeDemoSintetis, true);
});

test("timer diturunkan jujur dari timestamp bukti/dokumen bila server tidak mengirim timer", () => {
  const laporan = loadFixtureOutput();
  const ins = normalisasiInsidenResponse({
    id: "inc_timer",
    status: "menunggu",
    laporan,
    bukti: [
      {
        id: "ev_01",
        kind: "screenshot_chat",
        uploadedAt: "2026-12-19T08:55:00+07:00",
      },
    ],
    dokumen: [
      {
        id: "d1",
        docType: "form_iasc",
        status: "siap",
        watermark: "DRAFT",
        renderedAt: "2026-12-19T09:01:00+07:00",
      },
    ],
  });
  assert.equal(ins.timer.mulaiPada, "2026-12-19T01:55:00.000Z");
  assert.equal(ins.timer.berhentiPada, "2026-12-19T02:01:00.000Z");
  assert.equal(ins.timer.durasiMs, 360000);
  assert.equal(ins.timer.sumber, "turunan");
});

test("KTP selalu diblur walau server lupa menandai", () => {
  const ins = normalisasiInsidenResponse({
    id: "inc_ktp",
    status: "menunggu",
    bukti: [{ id: "ev_ktp", kind: "ktp", fileName: "ktp.jpg", diblur: false }],
  });
  assert.equal(ins.bukti[0].diblur, true);
});

test("pertanyaan dari openQuestions draft bila pertanyaan tidak dikirim", () => {
  const laporan = loadFixtureOutput();
  (laporan as Record<string, unknown>).openQuestions = [
    {
      id: "q_x",
      field: "victim.name",
      question: "Siapa nama Anda?",
      reason: "tidak ditemukan",
      priority: "tinggi",
    },
  ];
  const ins = normalisasiInsidenResponse({ id: "inc_q", status: "menunggu", laporan });
  assert.equal(ins.pertanyaan.length, 1);
  assert.equal(ins.pertanyaan[0].status, "terbuka");
  assert.equal(ins.pertanyaan[0].jenis, "teks");
  assert.equal(ins.gerbang.gerbang1.pertanyaanTinggiTerbuka, 1);
  assert.equal(ins.gerbang.gerbang1.lulus, false);
});

test("ringkasan gerbang1 server dipertahankan saat pertanyaan terbuka dibatasi", () => {
  const laporan = loadFixtureOutput() as Record<string, unknown>;
  const kel = (laporan.kelengkapan ?? {}) as Record<string, unknown>;
  const raw = {
    id: "inc_gate_server",
    status: "menunggu",
    laporan: { ...laporan, kelengkapan: { ...kel, siapGerbang1: false } },
    pertanyaan: [
      {
        id: "q_01",
        field: "victim.name",
        question: "Siapa nama pelapor?",
        reason: "tidak ditemukan",
        priority: "tinggi",
        status: "terbuka",
      },
    ],
    gerbang: {
      gerbang1: {
        lulus: false,
        fieldSelesai: 1,
        totalFieldWajib: 9,
        wajibKosong: [],
        wajibKonflik: [],
        pertanyaanTinggiTerbuka: 8,
      },
      gerbang2: { disetujui: false, documentHashes: [] },
    },
  };
  const ins = normalisasiInsidenResponse(raw);
  assert.equal(ins.gerbang.gerbang1.pertanyaanTinggiTerbuka, 8);
  assert.equal(ins.gerbang.gerbang1.lulus, false);
  assert.equal(ins.gerbang.gerbang1.sumber, "server");
});
