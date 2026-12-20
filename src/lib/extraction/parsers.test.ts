import test from "node:test";
import assert from "node:assert/strict";

import {
  parseAccounts,
  parseDates,
  parseLinks,
  parseNominals,
  parsePaymentMethod,
  parsePhones,
  parseReferences,
  parseReferenceDate,
  parseSellerAndPlatform,
  parseTimes,
  mapChannel,
  formatIdr,
  type EvidenceLine,
} from "./parsers";
import { confidenceBand, requiresHumanConfirmation, capConfidence } from "./confidence";

function L(
  text: string,
  opts: Partial<EvidenceLine> = {},
): EvidenceLine {
  return {
    text,
    evidenceId: opts.evidenceId ?? "ev_01",
    source: opts.source ?? "screenshot_chat",
    viaFallback: opts.viaFallback ?? false,
  };
}

test("nominal: format rupiah Indonesia dan sufiks", () => {
  const a = parseNominals([L("Transfer Rp750.000")]);
  assert.equal(a.ambiguous.length, 0);
  assert.equal(a.valid[0].value, 750000);
  assert.ok(a.valid[0].confidence >= 0.9);
  assert.equal(a.valid[0].raw, "Rp750.000");

  const b = parseNominals([L("Jumlah transfer Rp 1.500.000,-")]);
  assert.equal(b.valid[0].value, 1500000);

  const c = parseNominals([L("Sudah transfer 1,5jt")]);
  assert.equal(c.valid[0].value, 1500000);
  assert.equal(c.valid[0].confidence, 0.83); // 0.80 + 0.03 konteks transaksi
});

test("nominal: sufiks juta dan ribu", () => {
  const r = parseNominals([L("harga 2jt, dp 500rb")]);
  const vals = r.valid.map((c) => c.value).sort((x, y) => x - y);
  assert.deepEqual(vals, [500000, 2000000]);
});

test("nominal: konteks penawaran dibatasi confidence-nya", () => {
  const r = parseNominals([L("Ada kak, 2jt aja.")]);
  assert.equal(r.valid[0].value, 2000000);
  assert.equal(r.valid[0].context, "penawaran");
  assert.ok(r.valid[0].confidence <= 0.55);
  assert.match(r.valid[0].warning ?? "", /penawaran/);
});

test("nominal: saldo/biaya/admin diabaikan; debit mutasi dipakai; kredit diabaikan", () => {
  const r = parseNominals([
    L("Saldo: Rp250.000", { source: "mutasi" }),
    L("Biaya admin: Rp5.000", { source: "mutasi" }),
    L("Kredit: Rp500.000", { source: "mutasi" }),
    L("Debit: Rp1.500.000", { source: "mutasi" }),
  ]);
  assert.deepEqual(r.valid.map((c) => c.value), [1500000]);
  assert.equal(r.valid[0].source, "mutasi");
});

test("nominal: ambigu tidak dipaksa jadi nilai", () => {
  const a = parseNominals([L("Transfer Rp 1,500")]);
  assert.equal(a.valid.length, 0);
  assert.equal(a.ambiguous.length, 1);
  assert.match(a.ambiguous[0].reason, /ambigu/);

  const b = parseNominals([L("Transfer 1.5jt")]);
  assert.equal(b.valid.length, 0);
  assert.equal(b.ambiguous.length, 1);
});

test("nominal: fallback dibatasi 0,70", () => {
  const r = parseNominals([L("Nominal Transfer: Rp1.500.000", { viaFallback: true })]);
  assert.equal(r.valid[0].value, 1500000);
  assert.ok(r.valid[0].confidence <= 0.7);
});

test("rekening: normalisasi, peran pengirim/penerima, pemilik", () => {
  const a = parseAccounts([L("Silakan transfer ke BCA 5271-0483-92 a.n Budi Santoso.")]);
  assert.equal(a.accounts[0].value, "5271048392");
  assert.equal(a.accounts[0].role, "tujuan");
  assert.equal(a.accounts[0].pemilik, "Budi Santoso");
  assert.equal(a.accounts[0].bank, "BCA");
  assert.equal(a.banks[0].value, "BCA");

  const b = parseAccounts([
    L("Dari Rek: 8801122334 a.n Rina Kartika", { source: "bukti_transfer" }),
    L("Ke Rek: 5271048392 a.n Budi Santoso", { source: "bukti_transfer" }),
  ]);
  const roles: Record<string, string> = {};
  for (const acc of b.accounts) roles[acc.value] = acc.role;
  assert.deepEqual(roles, { "8801122334": "sendiri", "5271048392": "tujuan" });
});

test("rekening: nominal, nomor referensi, placeholder, dan telepon tidak salah dikira rekening", () => {
  const r = parseAccounts([
    L("Nominal Transfer: Rp12.500.000"),
    L("No. Referensi: 9081726354"),
    L("Nominal Transfer: Rp12.500.000"),
    L("Ke Rek: 3170098765 a.n Siti Aminah"),
  ]);
  assert.deepEqual(r.accounts.map((a) => a.value), ["3170098765"]);

  const p = parseAccounts([L("Ke Rek: 0000000000 a.n X")]);
  assert.equal(p.accounts.length, 0);
  assert.ok(p.warnings.some((w) => w.includes("placeholder")));

  const phone = parseAccounts([L("Hubungi 0812-0000-0001 ya kak")]);
  assert.equal(phone.accounts.length, 0);
  assert.equal(parsePhones([L("Hubungi 0812-0000-0001 ya kak")])[0].value, "081200000001");
});

test("rekening: e-wallet DANA jadi rekening tujuan jenis ewallet", () => {
  const r = parseAccounts([L("Transfer ke DANA 0812-0000-0001 a.n Budi Santoso")]);
  assert.equal(r.accounts.length, 1);
  assert.equal(r.accounts[0].jenis, "ewallet");
  assert.equal(r.accounts[0].value, "081200000001");
  assert.equal(r.accounts[0].role, "tujuan");
  assert.equal(r.accounts[0].pemilik, "Budi Santoso");
});

test("rekening: kata 'an' di dalam kata lain tidak dianggap a.n", () => {
  const r = parseAccounts([L("Penjual: Silakan transfer ke BCA 5271048392 ya kak.")]);
  assert.equal(r.accounts[0].value, "5271048392");
  assert.equal(r.accounts[0].pemilik, null);
});

test("tanggal: nama bulan, numerik, ISO, tahun 2 digit", () => {
  const ref = parseReferenceDate("2026-12-19");
  assert.equal(
    parseDates([L("Sudah transfer tanggal 18 Desember 2026")], ref).valid[0].value,
    "2026-12-18",
  );
  assert.equal(
    parseDates([L("Tanggal: 18/12/2026 14:05 WIB")], ref).valid[0].value,
    "2026-12-18",
  );
  assert.equal(
    parseDates([L("2026-12-18 transfer")], ref).valid[0].value,
    "2026-12-18",
  );
  assert.equal(
    parseDates([L("Tanggal 19-12-26")], ref).valid[0].value,
    "2026-12-19",
  );
});

test("tanggal: relatif kemarin, tanpa referenceDate ambigu, masa depan turun confidence", () => {
  const ref = parseReferenceDate("2026-12-19");
  const rel = parseDates([L("Sudah transfer 1,5jt kemarin.")], ref);
  assert.equal(rel.valid[0].value, "2026-12-18");
  assert.equal(rel.valid[0].relative, true);
  assert.ok(rel.valid[0].confidence <= 0.6);

  const noRef = parseDates([L("kemarin udah bayar")], null);
  assert.equal(noRef.valid.length, 0);
  assert.equal(noRef.ambiguous.length, 1);

  const future = parseDates([L("Tanggal 25/12/2026")], ref);
  assert.ok(future.valid[0].confidence <= 0.3);

  const ambiguousDmy = parseDates([L("Tanggal 05/06/2026")], ref);
  assert.equal(ambiguousDmy.valid[0].value, "2026-06-05");
  assert.ok(ambiguousDmy.valid[0].confidence < 0.8);
});

test("waktu hanya diparse dengan konteks waktu", () => {
  const a = parseTimes([L("Pembeli: Sudah transfer pukul 14:05 WIB")]);
  assert.equal(a[0].value, "14:05");
  assert.equal(a[0].timezone, "WIB");

  const b = parseTimes([L("Tanggal: 18/12/2026 14:05 WIB")]);
  assert.equal(b[0].value, "14:05");

  assert.equal(parseTimes([L("rasio 12:30")]).length, 0);
});

test("metode pembayaran: qris, ewallet, transfer bank, dan fallback lemah", () => {
  assert.equal(parsePaymentMethod([L("Pembayaran QRIS Rp500.000")])?.value, "qris");

  const ew = parsePaymentMethod([L("Transfer ke DANA 0812-0000-0001 a.n Budi Santoso")]);
  assert.equal(ew?.value, "ewallet");
  assert.equal(ew?.confidence, 0.8);

  const tb = parsePaymentMethod([
    L("Pembeli: Sudah transfer Rp500.000 ke BCA 5271048392 a.n Budi Santoso."),
  ]);
  assert.equal(tb?.value, "transfer_bank");
  assert.ok((tb?.confidence ?? 0) >= 0.88);

  const weak = parsePaymentMethod([L("Pembeli: Oke saya transfer sekarang")]);
  assert.equal(weak?.value, "transfer_bank");
  assert.ok((weak?.confidence ?? 1) < 0.7);
  assert.match(weak?.warning ?? "", /diasumsikan/);
});

test("penjual, platform, channel, URL, telepon, referensi", () => {
  const lines = [
    L("Chat: Toko Sinar Jaya (Shopee)"),
    L("Kunjungi https://contoh.test/toko."),
    L("Hubungi 0812-0000-0001"),
    L("No. Ref: 9081726354"),
  ];
  const sp = parseSellerAndPlatform(lines);
  assert.equal(sp.seller?.value, "Toko Sinar Jaya");
  assert.equal(sp.seller?.confidence, 0.72);
  assert.equal(sp.platform?.value, "Shopee");
  assert.equal(mapChannel("Shopee"), "marketplace");
  assert.equal(mapChannel("WhatsApp"), "whatsapp");
  assert.equal(mapChannel("Entah"), "lainnya");
  assert.deepEqual(parseLinks(lines).map((l) => l.value), ["https://contoh.test/toko"]);
  assert.deepEqual(parsePhones(lines).map((p) => p.value), ["081200000001"]);
  assert.deepEqual(parseReferences(lines).map((r) => r.value), ["9081726354"]);
});

test("confidence: pita Tinggi >=0,85, Sedang 0,70-0,84, Rendah <0,70", () => {
  assert.equal(confidenceBand(0.85), "tinggi");
  assert.equal(confidenceBand(0.98), "tinggi");
  assert.equal(confidenceBand(0.84), "sedang");
  assert.equal(confidenceBand(0.7), "sedang");
  assert.equal(confidenceBand(0.69), "rendah");
  assert.equal(confidenceBand(0), "rendah");
  assert.equal(requiresHumanConfirmation(0.69), true);
  assert.equal(requiresHumanConfirmation(0.7), false);
  assert.equal(capConfidence(0.99, false), 0.98);
  assert.equal(capConfidence(0.95, true), 0.7);
  assert.equal(formatIdr(1500000), "Rp1.500.000");
});

test("L3-03: tanggal ISO (dan DMY berstrip) tidak diparse sebagai nomor rekening", () => {
  // (a) ISO date saja + nominal -> tidak ada rekening/bank palsu
  const a = parseAccounts([L("Tanggal: 2026-12-18"), L("Nominal: Rp500.000")]);
  assert.equal(a.accounts.length, 0);
  assert.equal(a.banks.length, 0);

  // (b) ISO date+time di baris yang sama dengan rekening asli -> hanya rekening asli
  const b = parseAccounts([
    L("Tanggal 2026-12-18 14:05 WIB transfer Rp500.000 ke BCA 5271048392 a.n Budi Santoso"),
  ]);
  assert.deepEqual(b.accounts.map((x) => x.value), ["5271048392"]);
  assert.equal(b.accounts[0].role, "tujuan");
  assert.equal(b.accounts[0].bank, "BCA");
  assert.equal(b.accounts[0].pemilik, "Budi Santoso");
  assert.ok(b.accounts[0].confidence <= 0.98);
  assert.ok(b.accounts.every((x) => !x.value.includes("20261218")));

  // (c) tanggal ISO di antara bank dan rekening -> rekening asli tetap terdeteksi
  const c = parseAccounts([L("Transfer ke BCA 2026-12-18 5271048392 a.n Budi Santoso")]);
  assert.deepEqual(c.accounts.map((x) => x.value), ["5271048392"]);
  assert.equal(c.accounts[0].role, "tujuan");
  assert.equal(c.accounts[0].pemilik, "Budi Santoso");

  // (d) format DD/MM/YYYY existing dan DMY berstrip tetap aman
  const d = parseAccounts([
    L("Tanggal: 18/12/2026 14:05 WIB"),
    L("Transfer ke BCA 5271048392 a.n Budi Santoso"),
  ]);
  assert.deepEqual(d.accounts.map((x) => x.value), ["5271048392"]);

  const e = parseAccounts([
    L("Tanggal: 18-12-2026 14:05 WIB"),
    L("Transfer ke BCA 5271048392 a.n Budi Santoso"),
  ]);
  assert.deepEqual(e.accounts.map((x) => x.value), ["5271048392"]);

  // (e) ISO dengan huruf T + zona waktu tidak menelan rekening
  const f = parseAccounts([
    L("Transfer ke BCA 2026-12-18T14:05:00+07:00 5271048392 a.n Budi Santoso"),
  ]);
  assert.deepEqual(f.accounts.map((x) => x.value), ["5271048392"]);
});
