/**
 * BELA — ReportDraft kosong (sebelum ekstraksi) untuk fallback UI yang jujur.
 * Bentuk mengikuti kontrak ReportDraft v1.0; semua nilai null, bukan string kosong.
 */

import type { ExtractedField, ReportDraft } from "../contracts/report";
import { REQUIRED_PATHS } from "./mapping";

export function fieldKosong<T>(): ExtractedField<T> {
  return {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_ada",
  };
}

export function buatDraftKosong(caseId: string, createdAt: string | null = null): ReportDraft {
  return {
    schemaVersion: "1.0",
    caseId,
    createdAt,
    sintetis: true,
    label: "SINTETIS — data buatan untuk uji, bukan data asli",
    incidentStatus: "menunggu",
    extraction: {
      mode: "gagal",
      modesUsed: [],
      tool: "vision.extract",
      providerLabel: "Belum ada bukti yang dibaca",
      status: "gagal",
      attempts: [],
      errors: [],
      warnings: [],
    },
    evidence: [],
    victim: {
      name: fieldKosong<string>(),
      phone: fieldKosong<string>(),
      email: fieldKosong<string>(),
    },
    incident: {
      occurredAt: fieldKosong<string>(),
      channel: fieldKosong<string>(),
      modus: fieldKosong<string>(),
      lossAmount: fieldKosong<number>(),
      paymentMethod: fieldKosong<string>(),
      referenceNumber: fieldKosong<string>(),
      bankTargets: fieldKosong(),
    },
    counterparty: {
      sellerName: fieldKosong<string>(),
      platform: fieldKosong<string>(),
      domains: [],
      urls: [],
      phones: [],
    },
    timeline: [],
    missingFields: [...REQUIRED_PATHS],
    openQuestions: [],
    kelengkapan: {
      wajibTerisi: [],
      wajibKosong: [...REQUIRED_PATHS],
      wajibKonflik: [],
      persenWajib: 0,
      siapGerbang1: false,
    },
  };
}
