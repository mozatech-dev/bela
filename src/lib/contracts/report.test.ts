import test from "node:test";
import assert from "node:assert/strict";

import {
  REQUIRED_CONTACT_FIELDS,
  REQUIRED_EXTRACTED_FIELDS,
  hasMinimalContact,
  validateReportDraft,
  type ExtractedField,
  type ReportDraft,
} from "./report";

function field<T>(value: T | null): ExtractedField<T> {
  return {
    value,
    confidence: 0.9,
    source: "user_input",
    evidenceId: null,
    verification: "belum_diverifikasi",
  };
}

function validDraft(): ReportDraft {
  return {
    schemaVersion: "0.1",
    caseId: "kasus-sintetis-001",
    createdAt: "2026-12-19T10:00:00.000Z",
    victim: {
      name: field("Korban Sintetis"),
      phone: field("+628000000000"),
      email: field("korban@example.invalid"),
    },
    incident: {
      occurredAt: field("2026-12-18T09:00:00.000Z"),
      channel: field("whatsapp"),
      modus: field("penipuan belanja online"),
      lossAmount: field(1500000),
      bankTargets: field([
        {
          bank: "Bank Sintetis",
          accountNumber: "000000000001",
          accountHolder: "Penerima Sintetis",
        },
      ]),
    },
    timeline: [
      {
        at: "2026-12-18T09:00:00.000Z",
        label: "Transfer",
        detail: "Transfer sintetis ke rekening tujuan.",
        source: "bukti_transfer",
        evidenceId: "ev-1",
        confidence: 0.85,
      },
    ],
    counterparty: {
      domains: ["toko-sintetis.example.invalid"],
      urls: ["https://toko-sintetis.example.invalid/"],
      phones: ["+628000000000"],
    },
    evidence: [
      {
        id: "ev-1",
        kind: "bukti_transfer",
        fileName: "bukti-transfer-sintetis.png",
        uploadedAt: "2026-12-19T09:00:00.000Z",
      },
    ],
    missingFields: [],
    openQuestions: [],
  };
}

test("valid draft passes validation", () => {
  assert.deepEqual(validateReportDraft(validDraft()), { ok: true });
});

test("rejects non-object and wrong schemaVersion", () => {
  const nonObject = validateReportDraft(null);
  assert.equal(nonObject.ok, false);

  const draft = validDraft() as unknown as Record<string, unknown>;
  draft.schemaVersion = "1.0";
  const result = validateReportDraft(draft);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("schemaVersion")));
  }
});

test("rejects confidence outside 0..1 and unknown source/verification", () => {
  const draft = validDraft();
  draft.victim.name.confidence = 1.2;
  draft.victim.phone.confidence = -0.1;
  draft.victim.email.source = "tebakan" as never;
  draft.incident.modus.verification = "pasti" as never;

  const result = validateReportDraft(draft);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("victim.name.confidence")));
    assert.ok(result.errors.some((e) => e.includes("victim.phone.confidence")));
    assert.ok(result.errors.some((e) => e.includes("victim.email.source")));
    assert.ok(result.errors.some((e) => e.includes("incident.modus.verification")));
  }
});

test("validates nested bank targets and timeline confidence", () => {
  const draft = validDraft();
  draft.incident.bankTargets.value = [
    { bank: "", accountNumber: "123", accountHolder: null },
  ];
  draft.timeline[0].confidence = 2;
  draft.evidence[0].kind = "lainnya" as never;

  const result = validateReportDraft(draft);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("bankTargets.value[0].bank")));
    assert.ok(result.errors.some((e) => e.includes("timeline[0].confidence")));
    assert.ok(result.errors.some((e) => e.includes("evidence[0].kind")));
  }
});

test("allows null extracted values for missing fields", () => {
  const draft = validDraft();
  draft.victim.email = field<string>(null);
  draft.missingFields = ["victim.email"];
  assert.deepEqual(validateReportDraft(draft), { ok: true });
});

test("required field lists split contact fields (minimal salah satu)", () => {
  assert.deepEqual([...REQUIRED_EXTRACTED_FIELDS], [
    "victim.name",
    "incident.occurredAt",
    "incident.channel",
    "incident.modus",
    "incident.lossAmount",
    "incident.bankTargets",
  ]);
  assert.deepEqual([...REQUIRED_CONTACT_FIELDS], [
    "victim.phone",
    "victim.email",
  ]);

  const draft = validDraft();
  assert.equal(hasMinimalContact(draft.victim), true);

  const phoneOnly = validDraft();
  phoneOnly.victim.email = field<string>(null);
  assert.equal(hasMinimalContact(phoneOnly.victim), true);

  const emailOnly = validDraft();
  emailOnly.victim.phone = field<string>(null);
  assert.equal(hasMinimalContact(emailOnly.victim), true);

  const neither = validDraft();
  neither.victim.phone = field<string>("  ");
  neither.victim.email = field<string>(null);
  assert.equal(hasMinimalContact(neither.victim), false);
});
