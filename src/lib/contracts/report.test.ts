import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  FIELD_SOURCES,
  REQUIRED_FIELD_PATHS,
  VERIFICATION_STATUSES,
  validateReportDraft,
  type ExtractedField,
  type ReportDraft,
  type VerificationStatus,
} from "./report";

function emptyField<T>(): ExtractedField<T> {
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

function extracted<T>(
  value: T,
  raw: string,
  overrides: Partial<ExtractedField<T>> = {},
): ExtractedField<T> {
  return {
    value,
    raw,
    confidence: 0.9,
    source: "screenshot_chat",
    evidenceId: "ev_01",
    evidenceIds: ["ev_01"],
    verification: "belum_diverifikasi",
    ...overrides,
  };
}

function userField(value: string): ExtractedField<string> {
  return {
    value,
    raw: value,
    confidence: 0.95,
    source: "user_input",
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_diverifikasi",
    note: "diisi sendiri oleh pelapor di formulir intake; belum diverifikasi",
  };
}

function validDraft(): ReportDraft {
  return {
    schemaVersion: "1.0",
    caseId: "case_sintetis_01",
    createdAt: "2026-12-19T09:00:00+07:00",
    sintetis: true,
    label: "SINTETIS — data buatan untuk uji, bukan data asli",
    incidentStatus: "menunggu",
    extraction: {
      mode: "mock_vision",
      modesUsed: ["mock_vision"],
      tool: "vision.extract",
      providerLabel: "mock_vision (bukan OCR/vision asli; membaca transkrip fixture)",
      status: "lengkap",
      attempts: [
        { provider: "mock_vision", evidenceId: "ev_01", ok: true, error: null },
      ],
      errors: [],
      warnings: [],
    },
    evidence: [
      {
        id: "ev_01",
        kind: "screenshot_chat",
        fileName: "fixtures/screenshots/sintetis-01-chat.png",
        uploadedAt: "2026-12-19T08:55:00+07:00",
        extractionMode: "mock_vision",
        ok: true,
        lineCount: 6,
      },
    ],
    victim: {
      name: userField("Rina Kartika"),
      phone: userField("0812-0000-0001"),
      email: userField("rina.sintetis@contoh.test"),
    },
    incident: {
      occurredAt: extracted("2026-12-18T14:05:00+07:00", "18 Desember 2026 14:05 WIB"),
      channel: extracted("marketplace", "Chat: Toko Sinar Jaya (Shopee)", {
        confidence: 0.75,
        note: "dipetakan dari platform 'Shopee'",
      }),
      modus: emptyField<string>(),
      lossAmount: extracted(750000, "Rp750.000", { confidence: 0.98 }),
      paymentMethod: extracted(
        "transfer_bank",
        "Penjual: Silakan transfer ke BCA 5271048392 a.n Budi Santoso.",
        { confidence: 0.88 },
      ),
      referenceNumber: emptyField<string>(),
      bankTargets: extracted(
        [
          {
            bank: "BCA",
            accountNumber: "5271048392",
            accountHolder: "Budi Santoso",
          },
        ],
        "Penjual: Silakan transfer ke BCA 5271048392 a.n Budi Santoso.",
        { confidence: 0.94 },
      ),
    },
    counterparty: {
      sellerName: extracted("Toko Sinar Jaya", "Chat: Toko Sinar Jaya (Shopee)", {
        confidence: 0.72,
        warning: "nama dari tampilan chat, bukan verifikasi identitas",
      }),
      platform: extracted("Shopee", "Chat: Toko Sinar Jaya (Shopee)", {
        confidence: 0.75,
      }),
      domains: [],
      urls: [],
      phones: [],
    },
    timeline: [
      {
        at: "2026-12-18T14:05:00+07:00",
        label: "Transaksi / pembayaran",
        detail: "Transfer Rp750.000 ke BCA 5271048392 a.n Budi Santoso.",
        source: "screenshot_chat",
        evidenceId: "ev_01",
        confidence: 0.9,
      },
      {
        at: null,
        label: "Komunikasi dengan penjual",
        detail:
          "Chat dengan penjual Toko Sinar Jaya via Shopee. Waktu komunikasi belum ada di bukti.",
        source: "screenshot_chat",
        evidenceId: "ev_01",
        confidence: 0.72,
      },
    ],
    missingFields: [],
    openQuestions: [],
    kelengkapan: {
      wajibTerisi: [...REQUIRED_FIELD_PATHS],
      wajibKosong: [],
      wajibKonflik: [],
      persenWajib: 100,
      siapGerbang1: true,
    },
  };
}

function expectInvalid(input: unknown, needle?: string): void {
  const result = validateReportDraft(input);
  assert.equal(result.ok, false);
  if (!result.ok && needle) {
    assert.ok(
      result.errors.some((e) => e.includes(needle)),
      `expected error containing "${needle}", got: ${JSON.stringify(result.errors)}`,
    );
  }
}

test("valid v1.0 draft passes validation", () => {
  assert.deepEqual(validateReportDraft(validDraft()), { ok: true });
});

test("rejects non-object, wrong schemaVersion, missing top-level fields", () => {
  expectInvalid(null);
  expectInvalid([], "objek");

  const old = validDraft() as unknown as Record<string, unknown>;
  old.schemaVersion = "0.1";
  expectInvalid(old, "schemaVersion");

  const notSynthetic = validDraft() as unknown as Record<string, unknown>;
  notSynthetic.sintetis = false;
  expectInvalid(notSynthetic, "sintetis");

  const badStatus = validDraft();
  badStatus.incidentStatus = "selesai" as never;
  expectInvalid(badStatus, "incidentStatus");

  const noKelengkapan = validDraft() as unknown as Record<string, unknown>;
  delete noKelengkapan.kelengkapan;
  expectInvalid(noKelengkapan, "kelengkapan");

  const nullCreatedAt = validDraft();
  nullCreatedAt.createdAt = null;
  assert.deepEqual(validateReportDraft(nullCreatedAt), { ok: true });
});

test("REQUIRED_FIELD_PATHS lists the 9 contract paths", () => {
  assert.deepEqual([...REQUIRED_FIELD_PATHS], [
    "victim.name",
    "victim.phone",
    "counterparty.sellerName",
    "incident.occurredAt",
    "incident.lossAmount",
    "incident.paymentMethod",
    "incident.bankTargets[0].bank",
    "incident.bankTargets[0].accountNumber",
    "incident.bankTargets[0].accountHolder",
  ]);
  assert.equal(FIELD_SOURCES.includes("agent_inference" as never), false);
  assert.deepEqual([...VERIFICATION_STATUSES], [
    "belum_ada",
    "belum_diverifikasi",
    "terkonfirmasi",
    "dikoreksi",
    "konflik",
  ]);
});

test("null-value rule: value null requires empty metadata and belum_ada", () => {
  const ok = validDraft();
  ok.incident.modus = emptyField<string>();
  assert.deepEqual(validateReportDraft(ok), { ok: true });

  const wrongVerification = validDraft();
  wrongVerification.incident.modus = {
    ...emptyField<string>(),
    verification: "belum_diverifikasi",
  };
  expectInvalid(wrongVerification, "belum_ada");

  for (const mutate of [
    (d: ReportDraft) => {
      d.incident.modus.source = "user_input";
    },
    (d: ReportDraft) => {
      d.incident.modus.confidence = 0.5;
    },
    (d: ReportDraft) => {
      d.incident.modus.raw = "x";
    },
    (d: ReportDraft) => {
      d.incident.modus.evidenceId = "ev_01";
    },
    (d: ReportDraft) => {
      d.incident.modus.evidenceIds = ["ev_01"];
    },
    (d: ReportDraft) => {
      d.incident.modus.verification = "belum_diverifikasi";
    },
  ]) {
    const draft = validDraft();
    draft.incident.modus = emptyField<string>();
    mutate(draft);
    expectInvalid(draft);
  }
});

test("non-null rule: raw, source, evidence, and no belum_ada", () => {
  const userNoEvidence = validDraft();
  userNoEvidence.victim.name = userField("Rina Kartika");
  assert.deepEqual(validateReportDraft(userNoEvidence), { ok: true });

  const missingRaw = validDraft();
  missingRaw.incident.lossAmount.raw = "";
  expectInvalid(missingRaw, "raw");

  const nullRaw = validDraft();
  nullRaw.incident.lossAmount.raw = null;
  expectInvalid(nullRaw, "raw");

  const nullSource = validDraft();
  nullSource.incident.lossAmount.source = null;
  expectInvalid(nullSource, "source");

  const agentInference = validDraft();
  agentInference.incident.lossAmount.source = "agent_inference" as never;
  expectInvalid(agentInference, "source");

  const evidenceSourceWithoutEvidence = validDraft();
  evidenceSourceWithoutEvidence.incident.lossAmount.evidenceId = null;
  evidenceSourceWithoutEvidence.incident.lossAmount.evidenceIds = [];
  expectInvalid(evidenceSourceWithoutEvidence, "evidence");

  const evidenceIdsOnly = validDraft();
  evidenceIdsOnly.incident.lossAmount.evidenceId = null;
  evidenceIdsOnly.incident.lossAmount.evidenceIds = ["ev_01"];
  assert.deepEqual(validateReportDraft(evidenceIdsOnly), { ok: true });

  const nonNullBelumAda = validDraft();
  nonNullBelumAda.incident.lossAmount.verification = "belum_ada";
  expectInvalid(nonNullBelumAda, "belum_ada");
});

test("conflict rule: only konflik may carry options, and konflik has value null", () => {
  const conflict = validDraft();
  conflict.incident.paymentMethod = {
    ...emptyField<string>(),
    verification: "konflik",
    options: ["transfer_bank", "ewallet"],
  };
  assert.deepEqual(validateReportDraft(conflict), { ok: true });

  const objectOption = validDraft();
  objectOption.incident.bankTargets = {
    ...emptyField(),
    verification: "konflik",
    options: [
      { bank: "BCA", accountNumber: "5271048392", accountHolder: "Budi Santoso" },
    ],
  };
  assert.deepEqual(validateReportDraft(objectOption), { ok: true });

  const conflictWithValue = validDraft();
  conflictWithValue.incident.paymentMethod = {
    ...extracted("transfer_bank", "transfer"),
    verification: "konflik",
    options: ["transfer_bank", "ewallet"],
  };
  expectInvalid(conflictWithValue, "konflik");

  const conflictWithoutOptions = validDraft();
  conflictWithoutOptions.incident.paymentMethod = {
    ...emptyField<string>(),
    verification: "konflik",
  };
  expectInvalid(conflictWithoutOptions, "options");

  const optionsWithoutConflict = validDraft();
  optionsWithoutConflict.incident.paymentMethod.options = ["transfer_bank"];
  expectInvalid(optionsWithoutConflict, "options");

  const badOptionType = validDraft();
  badOptionType.incident.paymentMethod = {
    ...emptyField<string>(),
    verification: "konflik",
    options: [true as never],
  };
  expectInvalid(badOptionType, "options");
});

test("rejects bad confidence and enum values across the draft", () => {
  const highConfidence = validDraft();
  highConfidence.incident.lossAmount.confidence = 1.2;
  expectInvalid(highConfidence, "confidence");

  const negativeConfidence = validDraft();
  negativeConfidence.counterparty.sellerName.confidence = -0.1;
  expectInvalid(negativeConfidence, "confidence");

  const badVerification = validDraft();
  badVerification.victim.name.verification = "pasti" as VerificationStatus;
  expectInvalid(badVerification, "verification");

  const badTimelineConfidence = validDraft();
  badTimelineConfidence.timeline[0].confidence = 2;
  expectInvalid(badTimelineConfidence, "confidence");

  const badTimelineSource = validDraft();
  badTimelineSource.timeline[0].source = "agent_inference" as never;
  expectInvalid(badTimelineSource, "source");

  const badEvidence = validDraft();
  badEvidence.evidence[0].kind = "lainnya" as never;
  expectInvalid(badEvidence, "kind");

  const badEvidenceMode = validDraft();
  badEvidenceMode.evidence[0].extractionMode = "ocr" as never;
  expectInvalid(badEvidenceMode, "extractionMode");

  const badLineCount = validDraft();
  badLineCount.evidence[0].lineCount = -1;
  expectInvalid(badLineCount, "lineCount");

  const badExtraction = validDraft();
  badExtraction.extraction.mode = "agent" as never;
  expectInvalid(badExtraction, "extraction.mode");

  const badExtractionStatus = validDraft();
  badExtractionStatus.extraction.status = "selesai" as never;
  expectInvalid(badExtractionStatus, "extraction.status");

  const duplicateModes = validDraft();
  duplicateModes.extraction.modesUsed = ["mock_vision", "mock_vision"];
  expectInvalid(duplicateModes, "duplikat");

  const badPriority = validDraft();
  badPriority.openQuestions = [
    {
      id: "q_01",
      field: "victim.name",
      question: "Siapa nama?",
      reason: "kosong",
      priority: "urgent" as never,
    },
  ];
  expectInvalid(badPriority, "priority");
});

test("rejects invalid field value shapes per contract mappings", () => {
  const badChannel = validDraft();
  badChannel.incident.channel = extracted("tiktok", "Chat", { confidence: 0.8 });
  expectInvalid(badChannel, "incident.channel.value");

  const badPayment = validDraft();
  badPayment.incident.paymentMethod = extracted("cash", "cash", {
    confidence: 0.8,
  });
  expectInvalid(badPayment, "incident.paymentMethod.value");

  const floatLoss = validDraft();
  floatLoss.incident.lossAmount = extracted(750000.5, "Rp750.000,50", {
    confidence: 0.9,
  });
  expectInvalid(floatLoss, "lossAmount.value");

  const negativeLoss = validDraft();
  negativeLoss.incident.lossAmount = extracted(-1, "-1", { confidence: 0.9 });
  expectInvalid(negativeLoss, "lossAmount.value");

  const badDate = validDraft();
  badDate.incident.occurredAt = extracted("kemarin", "kemarin", {
    confidence: 0.6,
  });
  expectInvalid(badDate, "occurredAt.value");

  const dateOnly = validDraft();
  dateOnly.incident.occurredAt = extracted("2026-12-18", "kemarin", {
    confidence: 0.6,
    warning: "tanggal relatif",
  });
  assert.deepEqual(validateReportDraft(dateOnly), { ok: true });

  const badBankTarget = validDraft();
  badBankTarget.incident.bankTargets = extracted(
    [{ bank: "BCA", accountNumber: null, accountHolder: null }],
    "BCA",
  );
  assert.deepEqual(validateReportDraft(badBankTarget), { ok: true });

  const emptyBankString = validDraft();
  emptyBankString.incident.bankTargets = extracted(
    [{ bank: "BCA", accountNumber: "", accountHolder: null }],
    "BCA",
  );
  expectInvalid(emptyBankString, "bankTargets.value[0].accountNumber");

  const badSeller = validDraft();
  badSeller.counterparty.sellerName = extracted("   ", "   ");
  expectInvalid(badSeller, "sellerName.value");

  const badKelengkapan = validDraft();
  badKelengkapan.kelengkapan.persenWajib = 120;
  expectInvalid(badKelengkapan, "persenWajib");

  const badQuestionOptions = validDraft();
  badQuestionOptions.openQuestions = [
    {
      id: "q_01",
      field: "incident.paymentMethod",
      question: "Metode?",
      reason: "konflik nilai di bukti",
      priority: "tinggi",
      options: [{ nope: true } as never],
    },
  ];
  expectInvalid(badQuestionOptions, "options[0]");
});

test("contract sample outputs validate when spikes directory is present", {
  skip: !existsSync(path.resolve(process.cwd(), "spikes/chat-to-json/output"))
    ? "spikes/chat-to-json/output tidak ada di branch ini"
    : false,
}, () => {
  const dir = path.resolve(process.cwd(), "spikes/chat-to-json/output");
  for (const name of [
    "case-01-lengkap.json",
    "case-02-bukti-kurang.json",
    "case-03-fallback-ambigu.json",
  ]) {
    const raw = readFileSync(path.join(dir, name), "utf8");
    const result = validateReportDraft(JSON.parse(raw));
    assert.deepEqual(result, { ok: true }, `${name} harus valid`);
  }
});
