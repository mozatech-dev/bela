import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { ReportDraft } from "../contracts/report";
import type { DocumentType } from "../contracts/tools";
import { createDemoRepository } from "../db/demo-repository";
import {
  field,
  makeTestConfig,
  makeTestSnapshot,
  testNow,
} from "../domain/test-helpers";
import { createLocalStorage } from "../storage/local-storage";
import {
  buildDocumentSummary,
  buildRingkasanTigaPoin,
  buildTeksWhatsapp,
  documentText,
  executeTool,
} from "./index";

const DOC_TYPES: DocumentType[] = [
  "form_iasc",
  "surat_bank",
  "aduan_cekrekening",
];

const FORBIDDEN = [
  "mengembalikan uang",
  "tersambung ke iasc",
  "menggantikan kuasa hukum",
];

function assertNoForbiddenClaims(text: string, label: string): void {
  const lower = text.toLowerCase();
  for (const phrase of FORBIDDEN) {
    assert.equal(
      lower.includes(phrase),
      false,
      `${label} tidak boleh memuat klaim terlarang "${phrase}"`,
    );
  }
}

test("documentText renders all doc types with watermarks, disclaimers, and required fields", () => {
  const snapshot = makeTestSnapshot();

  for (const docType of DOC_TYPES) {
    const draft = documentText(snapshot, docType, "DRAFT");
    assert.ok(draft.includes("DRAF - BELUM DISETUJUI"), `${docType} draft watermark`);
    assert.ok(
      draft.includes("Dokumen draft untuk diperiksa korban."),
      `${docType} draft disclaimer`,
    );
    assert.ok(draft.includes("tidak menjamin hasil"), `${docType} no guarantee`);
    assert.equal(draft.includes("FINAL - DISETUJUI"), false);
    assertNoForbiddenClaims(draft, `${docType} DRAFT`);

    const final = documentText(snapshot, docType, "FINAL", {
      approvalId: "apr_test_1",
    });
    assert.ok(final.includes("FINAL - DISETUJUI"), `${docType} final watermark`);
    assert.ok(final.includes("apr_test_1"), `${docType} approval id`);
    assert.ok(final.includes("tidak menjamin hasil"), `${docType} final disclaimer`);
    assertNoForbiddenClaims(final, `${docType} FINAL`);
  }

  const iasc = documentText(snapshot, "form_iasc", "DRAFT");
  assert.ok(iasc.includes("Form IASC"));
  assert.ok(iasc.includes("BCA"));
  assert.ok(iasc.includes("5271••••392"));
  assert.ok(iasc.includes("Rina Kartika"));
  assert.ok(iasc.includes("Rp750.000"));
  assert.ok(iasc.includes("Budi Santoso"));
  assert.ok(iasc.includes("Kronologi"));
  assert.ok(iasc.includes("Transfer dilakukan"));
  assert.ok(iasc.includes("ev_01"));
  assert.ok(iasc.includes("https://iasc.ojk.go.id"));
  assert.ok(iasc.includes("Pernyataan Kebenaran"));

  const surat = documentText(snapshot, "surat_bank", "DRAFT");
  assert.ok(surat.includes("Surat Pengaduan Bank"));
  assert.ok(surat.includes("Kepada Bank Penerima: BCA"));
  assert.ok(surat.includes("penahanan dana"));
  assert.ok(surat.includes("bukan nasihat hukum"));

  const aduan = documentText(snapshot, "aduan_cekrekening", "DRAFT");
  assert.ok(aduan.includes("Aduan CekRekening"));
  assert.ok(aduan.includes("Jumlah laporan cocok: 1"));
  assert.ok(aduan.includes("indikasi, bukan putusan hukum"));
  assert.ok(aduan.includes("https://cekrekening.id"));

  // Tanpa temuan laporan -> kalimat eksplisit tidak ada laporan cocok.
  const noMatchSnapshot = makeTestSnapshot({
    temuan: {
      laporanRekening: {
        jumlahCocok: 0,
        sumber: "laporan.search",
        catatan: "basis data demo sintetis berlabel",
      },
      statusRingkas: "sebagian",
    },
  });
  const aduanNoMatch = documentText(noMatchSnapshot, "aduan_cekrekening", "DRAFT");
  assert.ok(
    aduanNoMatch.includes("Tidak ada laporan cocok di basis data demo sintetis"),
  );
});

test("documentText renders [BELUM ADA] for missing required fields", () => {
  const emptyReport: ReportDraft = {
    ...makeEmptyReport(),
  };
  const text = documentText(
    { incidentId: "inc_empty", report: emptyReport },
    "form_iasc",
    "DRAFT",
  );
  assert.ok(text.includes("Nama: [BELUM ADA]"));
  assert.ok(text.includes("Nominal kerugian: [BELUM ADA]"));
  assert.ok(text.includes("Bank: [BELUM ADA]"));
  assert.ok(text.includes("Nomor rekening: [BELUM ADA]"));
  assertNoForbiddenClaims(text, "form_iasc empty");
});

function makeEmptyReport(): ReportDraft {
  return {
    schemaVersion: "1.0",
    caseId: "inc_empty",
    createdAt: null,
    sintetis: true,
    label: "SINTETIS",
    incidentStatus: "menunggu",
    extraction: {
      mode: "mock_vision",
      modesUsed: ["mock_vision"],
      tool: "vision.extract",
      providerLabel: "test",
      status: "sebagian",
      attempts: [],
      errors: [],
      warnings: [],
    },
    evidence: [],
    victim: {
      name: field<string>(null, null),
      phone: field<string>(null, null),
      email: field<string>(null, null),
    },
    incident: {
      occurredAt: field<string>(null, null),
      channel: field<string>(null, null),
      modus: field<string>(null, null),
      lossAmount: field<number>(null, null),
      paymentMethod: field<string>(null, null),
      referenceNumber: field<string>(null, null),
      bankTargets: field<
        Array<{ bank: string; accountNumber: string; accountHolder: string | null }>
      >(null, null),
    },
    counterparty: {
      sellerName: field<string>(null, null),
      platform: field<string>(null, null),
      domains: [],
      urls: [],
      phones: [],
    },
    timeline: [],
    missingFields: [],
    openQuestions: [],
    kelengkapan: {
      wajibTerisi: [],
      wajibKosong: [],
      wajibKonflik: [],
      persenWajib: 0,
      siapGerbang1: false,
    },
  };
}

test("summary helpers: 3 points, WhatsApp text, deep link, no forbidden claims", () => {
  const snapshot = makeTestSnapshot();
  for (const docType of DOC_TYPES) {
    const points = buildRingkasanTigaPoin(docType, snapshot);
    assert.equal(points.length, 3);
    for (const p of points) {
      assert.ok(p.trim().length > 0);
      assertNoForbiddenClaims(p, `${docType} ringkasan`);
    }
    const joined = points.join(" ");
    assert.match(joined, /Draft untuk diperiksa/);
    assert.ok(joined.includes("Rp750.000"));

    const wa = buildTeksWhatsapp(docType, snapshot);
    assert.ok(wa.includes("Draft untuk diperiksa"));
    assert.ok(wa.includes("Rp750.000"));
    assert.ok(wa.includes("Rina Kartika"));
    assertNoForbiddenClaims(wa, `${docType} whatsapp`);

    const summary = buildDocumentSummary(docType, snapshot);
    assert.ok(summary.judul.length > 0);
    assert.equal(summary.ringkasanTigaPoin.length, 3);
    if (docType === "form_iasc") {
      assert.equal(summary.deepLinkIasc, "https://iasc.ojk.go.id");
    } else {
      assert.equal(summary.deepLinkIasc, undefined);
    }
  }
});

test("pdf.render produces valid stored PDFs for DRAFT and FINAL, deterministic, final guard", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-pdf-"));
  try {
    const repo = createDemoRepository({ filePath: null });
    const storage = createLocalStorage(path.join(dir, "storage"));
    const config = makeTestConfig({ BELA_DATA_DIR: dir });
    const now = testNow();
    const snapshot = makeTestSnapshot();

    for (const docType of DOC_TYPES) {
      for (const watermark of ["DRAFT", "FINAL"] as const) {
        const documentId = `doc_${docType}_${watermark.toLowerCase()}`;
        const res = await executeTool(
          "pdf.render",
          {
            incidentId: "inc_test_1",
            docType,
            templateVersion: "v1",
            dataSnapshot: snapshot,
            watermark,
            ...(watermark === "FINAL" ? { approvalId: "apr_test_1" } : {}),
          },
          { repo, storage, config, now: () => now, documentId, version: 1 },
        );
        assert.equal(res.ok, true, `${docType} ${watermark}: ${JSON.stringify(res)}`);
        if (!res.ok) continue;
        const out = res.output;
        assert.equal(out.documentId, documentId);
        assert.equal(out.docType, docType);
        assert.equal(out.watermark, watermark);
        assert.equal(out.version, 1);
        assert.equal(out.renderedAt, now.toISOString());
        assert.equal(
          out.storageKey,
          `incidents/inc_test_1/documents/${documentId}-${watermark}.pdf`,
        );
        assert.ok(out.pageCount >= 1);

        const bytes = await storage.get(out.storageKey);
        assert.ok(bytes, `storage harus berisi ${out.storageKey}`);
        assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
        assert.ok(bytes.length > 500);
        const sha = createHash("sha256").update(bytes).digest("hex");
        assert.equal(out.sha256, sha);
        assert.equal(res.modeUsed, "fixture");
      }
    }

    // Determinisme byte untuk snapshot + now + dokumen sama.
    const detA = await executeTool(
      "pdf.render",
      {
        incidentId: "inc_det",
        docType: "form_iasc",
        templateVersion: "v1",
        dataSnapshot: snapshot,
        watermark: "DRAFT",
      },
      { repo, storage, config, now: () => now, documentId: "doc_det_a", version: 1 },
    );
    const detB = await executeTool(
      "pdf.render",
      {
        incidentId: "inc_det",
        docType: "form_iasc",
        templateVersion: "v1",
        dataSnapshot: snapshot,
        watermark: "DRAFT",
      },
      { repo, storage, config, now: () => now, documentId: "doc_det_b", version: 1 },
    );
    assert.equal(detA.ok, true);
    assert.equal(detB.ok, true);
    if (detA.ok && detB.ok) {
      assert.equal(detA.output.sha256, detB.output.sha256);
    }

    // FINAL tanpa approvalId ditolak (defense in depth), tidak menulis storage.
    const before = (await storage.list("incidents/inc_nofinal/")).length;
    const noApproval = await executeTool(
      "pdf.render",
      {
        incidentId: "inc_nofinal",
        docType: "surat_bank",
        templateVersion: "v1",
        dataSnapshot: snapshot,
        watermark: "FINAL",
      },
      { repo, storage, config, now: () => now },
    );
    assert.equal(noApproval.ok, false);
    if (!noApproval.ok) {
      assert.equal(noApproval.error.code, "approval_required");
    }
    assert.equal(
      (await storage.list("incidents/inc_nofinal/")).length,
      before,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
