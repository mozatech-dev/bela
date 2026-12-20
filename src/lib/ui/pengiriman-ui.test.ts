import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ApprovedScreen from "../../components/ApprovedScreen";
import { normalisasiInsidenResponse } from "./normalize";

test("L16-04: setelah refresh saat sedang mengirim, tombol Kirim/Batalkan nonaktif dan label Mengirim…", () => {
  const insiden = normalisasiInsidenResponse({
    id: "inc_kirim",
    status: "disetujui",
    subStatus: "sedang_mengirim",
    pengiriman: {
      status: "mengirim",
      emailBank: "bank-demo@bela.example.invalid",
      subjek: "Pengaduan transaksi",
      lampiran: [],
      followUp: { dijadwalkan: false, pada: null },
    },
    gerbang: { gerbang2: { disetujui: true, pada: "2026-12-20T10:00:00Z" } },
    dokumen: [
      {
        id: "doc_1",
        docType: "form_iasc",
        judul: "Form IASC — Rekening BCA 5271••••392",
        status: "final",
        watermark: "FINAL",
        version: 1,
        sha256: "abc",
      },
    ],
  });
  const html = renderToStaticMarkup(
    createElement(ApprovedScreen, {
      insiden,
      onDeliver: async () => {},
      onRevoke: async () => {},
      onCopyDoc: () => {},
      copyingDocId: null,
      onOpenAudit: () => {},
      onRefresh: async () => {},
      busy: null,
    }),
  );
  assert.match(html, /Email sedang dikirim…/);
  // Tombol Kirim ke bank & Batalkan persetujuan disabled + label Mengirim….
  assert.match(
    html,
    /<button[^>]*disabled=""[^>]*>Mengirim…<\/button>/,
  );
  assert.match(
    html,
    /<button[^>]*disabled=""[^>]*>Batalkan persetujuan<\/button>/,
  );
  assert.doesNotMatch(html, /<button[^>]*>Kirim ke bank<\/button>/);
});

test("L16-04: setelah gagal, tombol Kirim aktif kembali dan banner error jujur tampil", () => {
  const insiden = normalisasiInsidenResponse({
    id: "inc_gagal",
    status: "disetujui",
    subStatus: "siap_dikirim",
    pengiriman: {
      status: "gagal",
      error: "SMTP timeout",
      emailBank: "bank-demo@bela.example.invalid",
      followUp: { dijadwalkan: false, pada: null },
    },
    gerbang: { gerbang2: { disetujui: true, pada: "2026-12-20T10:00:00Z" } },
    dokumen: [],
  });
  const html = renderToStaticMarkup(
    createElement(ApprovedScreen, {
      insiden,
      onDeliver: async () => {},
      onRevoke: async () => {},
      onCopyDoc: () => {},
      copyingDocId: null,
      onOpenAudit: () => {},
      onRefresh: async () => {},
      busy: null,
    }),
  );
  assert.match(html, /Email ke bank belum terkirim: SMTP timeout/);
  assert.match(html, /<button[^>]*>Kirim ke bank<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>Kirim ke bank<\/button>/);
});
