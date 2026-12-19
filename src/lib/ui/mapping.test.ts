import { test } from "node:test";
import assert from "node:assert/strict";
import { buatDraftKosong } from "./draft";
import {
  AMBANG_SEDANG,
  AMBANG_TINGGI,
  ambilField,
  buildFieldRows,
  formatNilaiField,
  labelKeyakinan,
  labelStatusField,
  petakanStatusVerifikasi,
  tingkatDariConfidence,
  tingkatField,
  type FieldDef,
} from "./mapping";
import type { ExtractedField, ReportDraft } from "../contracts/report";
import { FIELD_DEFS, REQUIRED_PATHS } from "./mapping";

function field<T>(overrides: Partial<ExtractedField<T>>): ExtractedField<T> {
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

function draftLengkap(): ReportDraft {
  const d = buatDraftKosong("case_test");
  d.victim.name = field({
    value: "Rina W.",
    raw: "Rina W.",
    confidence: 0.95,
    source: "user_input",
    verification: "belum_diverifikasi",
  });
  d.victim.phone = field({
    value: "081200003456",
    raw: "081200003456",
    confidence: 0.95,
    source: "user_input",
    verification: "belum_diverifikasi",
  });
  d.counterparty.sellerName = field({
    value: "toko-style-id",
    raw: "Chat: toko-style-id",
    confidence: 0.72,
    source: "screenshot_chat",
    evidenceId: "ev_01",
    evidenceIds: ["ev_01"],
    verification: "belum_diverifikasi",
  });
  d.incident.occurredAt = field({
    value: "2026-12-14T19:42:00+07:00",
    raw: "14 Des 2026 19:42",
    confidence: 0.9,
    source: "bukti_transfer",
    evidenceId: "ev_02",
    evidenceIds: ["ev_02"],
    verification: "belum_diverifikasi",
  });
  d.incident.lossAmount = field({
    value: 18500000,
    raw: "Rp18.500.000",
    confidence: 0.98,
    source: "bukti_transfer",
    evidenceId: "ev_02",
    evidenceIds: ["ev_02"],
    verification: "belum_diverifikasi",
  });
  d.incident.paymentMethod = field({
    value: "transfer_bank",
    raw: "transfer",
    confidence: 0.88,
    source: "bukti_transfer",
    evidenceId: "ev_02",
    evidenceIds: ["ev_02"],
    verification: "belum_diverifikasi",
  });
  d.incident.bankTargets = field({
    value: [{ bank: "BCA", accountNumber: "88300000429", accountHolder: "Budi S." }],
    raw: "BCA 88300000429 a.n Budi S.",
    confidence: 0.94,
    source: "bukti_transfer",
    evidenceId: "ev_02",
    evidenceIds: ["ev_02"],
    verification: "belum_diverifikasi",
  });
  d.kelengkapan = {
    wajibTerisi: [...REQUIRED_PATHS],
    wajibKosong: [],
    wajibKonflik: [],
    persenWajib: 100,
    siapGerbang1: true,
  };
  return d;
}

test("pemetaan status verifikasi §3.6 mengikat", () => {
  assert.equal(petakanStatusVerifikasi("belum_ada"), "belum_ada");
  assert.equal(petakanStatusVerifikasi("belum_diverifikasi"), "perlu_dicek");
  assert.equal(petakanStatusVerifikasi("terkonfirmasi"), "terverifikasi");
  assert.equal(petakanStatusVerifikasi("dikoreksi"), "dikoreksi_manusia");
  assert.equal(petakanStatusVerifikasi("konflik"), "konflik");
});

test("belum_diverifikasi tidak pernah menjadi terverifikasi walau confidence >= 0.85", () => {
  const d = draftLengkap();
  const rows = buildFieldRows(d);
  const nominal = rows.find((r) => r.path === "incident.lossAmount");
  assert.ok(nominal);
  assert.equal(nominal.field.verification, "belum_diverifikasi");
  assert.equal(nominal.field.confidence, 0.98);
  assert.equal(nominal.statusUI, "perlu_dicek");
  assert.notEqual(nominal.statusUI, "terverifikasi");
  assert.equal(nominal.tingkat, "tinggi");
  assert.equal(nominal.badgeKeyakinan, "terbaca_otomatis");
  assert.equal(labelStatusField(nominal.statusUI, nominal.tingkat), "Perlu dicek");
});

test("ambang keyakinan Tinggi >= 0.85, Sedang 0.70-0.84, Rendah < 0.70", () => {
  assert.equal(AMBANG_TINGGI, 0.85);
  assert.equal(AMBANG_SEDANG, 0.7);
  assert.equal(tingkatDariConfidence(0.85), "tinggi");
  assert.equal(tingkatDariConfidence(0.98), "tinggi");
  assert.equal(tingkatDariConfidence(0.84), "sedang");
  assert.equal(tingkatDariConfidence(0.7), "sedang");
  assert.equal(tingkatDariConfidence(0.69), "rendah");
  assert.equal(tingkatDariConfidence(0), "rendah");
  assert.equal(labelKeyakinan(0.92), "Keyakinan 92% (Tinggi)");
  assert.equal(labelKeyakinan(0.72), "Keyakinan 72% (Sedang)");
  assert.equal(labelKeyakinan(0.58), "Keyakinan 58% (Rendah)");
});

test("tingkatField null untuk belum_ada/konflik, nilai kosong", () => {
  assert.equal(tingkatField(field({ verification: "belum_ada" })), null);
  assert.equal(tingkatField(field({ verification: "konflik", options: ["a", "b"] })), null);
  const f = field({ value: "x", confidence: 0.95, verification: "terkonfirmasi", source: "user_input" });
  assert.equal(tingkatField(f), "tinggi");
});

test("terkonfirmasi -> terverifikasi, dikoreksi -> dikoreksi_manusia", () => {
  const d = draftLengkap();
  d.victim.name = field({
    value: "Rina W.",
    confidence: 1,
    source: "user_input",
    verification: "terkonfirmasi",
  });
  d.victim.phone = field({
    value: "081299990000",
    confidence: 1,
    source: "user_input",
    verification: "dikoreksi",
  });
  const rows = buildFieldRows(d);
  const nama = rows.find((r) => r.path === "victim.name")!;
  const telp = rows.find((r) => r.path === "victim.phone")!;
  assert.equal(nama.statusUI, "terverifikasi");
  assert.equal(nama.tingkat, "tinggi");
  assert.equal(telp.statusUI, "dikoreksi_manusia");
  assert.equal(labelStatusField(telp.statusUI, telp.tingkat), "Anda koreksi");
});

test("field konflik menampilkan options dan belum_ada tetap belum_ada", () => {
  const d = draftLengkap();
  d.incident.lossAmount = field({
    verification: "konflik",
    options: [18500000, 18000000],
  });
  d.incident.modus = field({ verification: "belum_ada" });
  const rows = buildFieldRows(d);
  const nominal = rows.find((r) => r.path === "incident.lossAmount")!;
  assert.equal(nominal.statusUI, "konflik");
  assert.equal(nominal.tingkat, null);
  assert.deepEqual(nominal.options, [18500000, 18000000]);
  assert.equal(labelStatusField(nominal.statusUI, nominal.tingkat), "Perlu Anda pilih");
  const modus = rows.find((r) => r.path === "incident.modus")!;
  assert.equal(modus.statusUI, "belum_ada");
});

test("subfield bankTargets[0] diturunkan dari elemen pertama", () => {
  const d = draftLengkap();
  const rek = ambilField(d, "incident.bankTargets[0].accountNumber");
  assert.equal(rek.value, "88300000429");
  assert.equal(rek.verification, "belum_diverifikasi");
  const holder = ambilField(d, "incident.bankTargets[0].accountHolder");
  assert.equal(holder.value, "Budi S.");
});

test("subfield bankTargets kosong -> belum_ada; konflik -> options per subfield", () => {
  const d = draftLengkap();
  d.incident.bankTargets = field({ verification: "konflik", options: [
    { bank: "BCA", accountNumber: "88300000429", accountHolder: "Budi S." },
    { bank: "BRI", accountNumber: "1111222233", accountHolder: "Siti" },
  ] });
  const bank = ambilField(d, "incident.bankTargets[0].bank");
  assert.equal(bank.verification, "konflik");
  assert.deepEqual(bank.options, ["BCA", "BRI"]);

  const d2 = draftLengkap();
  d2.incident.bankTargets = field({ verification: "belum_diverifikasi", value: [
    { bank: "BCA", accountNumber: "88300000429", accountHolder: null },
  ] });
  const holder = ambilField(d2, "incident.bankTargets[0].accountHolder");
  assert.equal(holder.verification, "belum_ada");
  assert.equal(holder.value, null);
});

test("format nilai field termask untuk rekening dan telepon", () => {
  assert.equal(formatNilaiField("incident.lossAmount", "nominal", 18500000), "Rp18.500.000");
  assert.equal(formatNilaiField("incident.bankTargets[0].accountNumber", "rekening", "88300000429"), "8830••••429");
  assert.equal(formatNilaiField("victim.phone", "telepon", "081200003456"), "0812••••3456");
  assert.equal(formatNilaiField("incident.occurredAt", "tanggal", "2026-12-14T19:42:00+07:00"), "14 Des 2026 · 19:42 WIB");
  assert.equal(formatNilaiField("incident.paymentMethod", "pilihan", "transfer_bank"), "Transfer bank");
});

test("FIELD_DEFS memuat 9 field wajib + opsional, unik", () => {
  const wajib = FIELD_DEFS.filter((d: FieldDef) => d.wajib).map((d) => d.path);
  assert.deepEqual(wajib, [...REQUIRED_PATHS]);
  assert.equal(new Set(FIELD_DEFS.map((d) => d.path)).size, FIELD_DEFS.length);
});
