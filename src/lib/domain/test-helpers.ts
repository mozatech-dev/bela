/**
 * BELA — helper fixture sintetis untuk unit test backend (bukan kode produksi).
 */

import path from "node:path";

import { getConfig, type BelaConfig } from "../config";
import type {
  ExtractionMetadata,
  ExtractedField,
  FieldSource,
  ReportDraft,
} from "../contracts/report";
import type { DocumentRecord, IncidentRecord } from "./types";

export const TEST_NOW_ISO = "2026-12-19T12:00:00+07:00";

export function testNow(): Date {
  return new Date(TEST_NOW_ISO);
}

export function field<T>(
  value: T | null,
  raw: string | null,
  overrides: Partial<ExtractedField<T>> = {},
): ExtractedField<T> {
  if (value === null) {
    return {
      value: null,
      raw: null,
      confidence: 0,
      source: null,
      evidenceId: null,
      evidenceIds: [],
      verification: "belum_ada",
      ...overrides,
    };
  }
  const source: FieldSource = overrides.source ?? "screenshot_chat";
  return {
    value,
    raw: raw ?? String(value),
    confidence: 0.92,
    source,
    evidenceId: "ev_01",
    evidenceIds: ["ev_01"],
    verification: "belum_diverifikasi",
    ...overrides,
  };
}

export function makeTestExtraction(): ExtractionMetadata {
  return {
    mode: "mock_vision",
    modesUsed: ["mock_vision"],
    tool: "vision.extract",
    providerLabel: "mock_vision (sintetis untuk test)",
    status: "lengkap",
    attempts: [
      { provider: "mock_vision", evidenceId: "ev_01", ok: true, error: null },
    ],
    errors: [],
    warnings: [],
  };
}

export function makeTestReport(
  overrides: Partial<ReportDraft> = {},
): ReportDraft {
  return {
    schemaVersion: "1.0",
    caseId: "case_sintetis_01",
    createdAt: "2026-12-19T09:00:00+07:00",
    sintetis: true,
    label: "SINTETIS — data buatan untuk uji, bukan data asli",
    incidentStatus: "menunggu",
    extraction: makeTestExtraction(),
    evidence: [
      {
        id: "ev_01",
        kind: "screenshot_chat",
        fileName: "sintetis-01-chat.png",
        uploadedAt: "2026-12-19T08:55:00+07:00",
        extractionMode: "mock_vision",
        ok: true,
        lineCount: 6,
      },
    ],
    victim: {
      name: field("Rina Kartika", "Rina Kartika", { source: "user_input", evidenceId: null, evidenceIds: [] }),
      phone: field("0812-0000-0001", "0812-0000-0001", { source: "user_input", evidenceId: null, evidenceIds: [] }),
      email: field("rina.sintetis@contoh.test", "rina.sintetis@contoh.test", { source: "user_input", evidenceId: null, evidenceIds: [] }),
    },
    incident: {
      occurredAt: field("2026-12-18T14:05:00+07:00", "18 Desember 2026 pukul 14:05 WIB"),
      channel: field("marketplace", "Chat: Toko Sinar Jaya (Shopee)"),
      modus: field("Penipuan belanja online", "Toko Sinar Jaya (Shopee)"),
      lossAmount: field(750000, "Total Rp750.000 ya."),
      paymentMethod: field("transfer_bank", "saya transfer sekarang"),
      referenceNumber: field("9081726354", "No. Ref: 9081726354"),
      bankTargets: field(
        [{ bank: "BCA", accountNumber: "5271048392", accountHolder: "Budi Santoso" }],
        "Silakan transfer ke BCA 5271048392 a.n Budi Santoso.",
      ),
    },
    counterparty: {
      sellerName: field("Toko Sinar Jaya", "Chat: Toko Sinar Jaya (Shopee)"),
      platform: field("Shopee", "Chat: Toko Sinar Jaya (Shopee)"),
      domains: ["toko-style-id.shop"],
      urls: ["https://toko-style-id.shop/produk"],
      phones: ["+6280000000001"],
    },
    timeline: [
      {
        at: "2026-12-18T14:05:00+07:00",
        label: "Transfer dilakukan",
        detail: "Pelapor transfer Rp750.000 ke rekening BCA 5271048392.",
        source: "screenshot_chat",
        evidenceId: "ev_01",
        confidence: 0.9,
      },
      {
        at: null,
        label: "Penjual tidak mengirim barang",
        detail: "Barang tidak pernah diterima pelapor.",
        source: "user_input",
        evidenceId: null,
        confidence: 0.8,
      },
    ],
    missingFields: [],
    openQuestions: [],
    kelengkapan: {
      wajibTerisi: [
        "victim.name",
        "victim.phone",
        "counterparty.sellerName",
        "incident.occurredAt",
        "incident.lossAmount",
        "incident.paymentMethod",
        "incident.bankTargets[0].bank",
        "incident.bankTargets[0].accountNumber",
        "incident.bankTargets[0].accountHolder",
      ],
      wajibKosong: [],
      wajibKonflik: [],
      persenWajib: 100,
      siapGerbang1: true,
    },
    ...overrides,
  };
}

export function makeTestSnapshot(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    incidentId: "inc_test_1",
    caseId: "inc_test_1",
    createdAt: "2026-12-19T09:00:00+07:00",
    report: makeTestReport(),
    routePlan: [
      {
        docType: "form_iasc",
        judul: "Form IASC — Rekening BCA 5271••••392",
        rekeningTujuan: "BCA 5271048392 a.n Budi Santoso",
        deepLinkIasc: "https://iasc.ojk.go.id",
        selected: true,
      },
      {
        docType: "surat_bank",
        judul: "Surat Pengaduan Bank — BCA",
        rekeningTujuan: "BCA 5271048392 a.n Budi Santoso",
        selected: true,
      },
      {
        docType: "aduan_cekrekening",
        judul: "Aduan CekRekening — Rekening BCA 5271••••392",
        rekeningTujuan: "BCA 5271048392 a.n Budi Santoso",
        selected: true,
      },
    ],
    rekeningAsal: "8801122334 a.n Rina Kartika",
    consentAt: "2026-12-19T09:00:00+07:00",
    temuan: {
      domain: {
        nilai: "toko-style-id.shop",
        umurHari: 2,
        status: "ok",
        sumber: "rdap.lookup",
        catatan: "domain sintetis",
      },
      webRisk: {
        tingkat: "ada_temuan",
        detail: "SOCIAL_ENGINEERING",
        sumber: "webrisk.lookup",
      },
      laporanRekening: {
        jumlahCocok: 1,
        sumber: "laporan.search",
        catatan: "basis data demo sintetis berlabel",
      },
      statusRingkas: "lengkap",
    },
    approval: {
      id: "apr_test_1",
      approvedAt: "2026-12-19T11:30:00+07:00",
      actorSession: "sesi_sintetis_1",
    },
    ...overrides,
  };
}

export function makeTestDocument(
  overrides: Partial<DocumentRecord> = {},
): DocumentRecord {
  return {
    id: "doc_test_1",
    docType: "form_iasc",
    judul: "Form IASC — Rekening BCA 5271••••392",
    rekeningTujuan: "BCA 5271048392",
    version: 1,
    watermark: "FINAL",
    sha256: "a".repeat(64),
    storageKey: "incidents/inc_test_1/documents/doc_test_1-FINAL.pdf",
    pageCount: 1,
    renderedAt: "2026-12-19T11:31:00+07:00",
    approvalId: "apr_test_1",
    status: "final",
    snapshotHash: "b".repeat(64),
    ringkasanTigaPoin: ["poin 1", "poin 2", "poin 3"],
    teksWhatsapp: "Draft untuk diperiksa",
    deepLinkIasc: "https://iasc.ojk.go.id",
    templateVersion: "v1",
    ...overrides,
  };
}

export function makeTestIncident(
  overrides: Partial<IncidentRecord> = {},
): IncidentRecord {
  return {
    id: "inc_test_1",
    caseId: "inc_test_1",
    status: "menunggu",
    subStatus: "menunggu_bukti",
    sessionHash: "sesi_hash_sintetis",
    consentAt: "2026-12-19T09:00:00+07:00",
    createdAt: "2026-12-19T09:00:00+07:00",
    updatedAt: "2026-12-19T09:00:00+07:00",
    expiresAt: "2026-12-20T09:00:00+07:00",
    reportDraft: makeTestReport({ caseId: "inc_test_1" }),
    evidences: [],
    questions: [],
    routePlan: [],
    documents: [],
    approvals: [],
    deliveries: [],
    followups: [],
    temuan: { statusRingkas: "gagal" },
    timer: { startedAt: null, stoppedAt: null },
    auditEvents: [],
    toolCalls: [],
    runs: [],
    steps: [],
    lastError: null,
    modeDemoSintetis: true,
    meta: {},
    ...overrides,
  };
}

export function makeTestConfig(
  env: Record<string, string | undefined> = {},
): BelaConfig {
  return getConfig({
    BELA_DATA_DIR: path.join("/tmp", "bela-test-default-data"),
    BELA_TOOL_MODE: "fixture",
    BELA_DELIVERY_MODE: "sandbox",
    ...env,
  });
}
