import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatDurasi,
  formatJamWib,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  formatTimer,
  formatUkuran,
  maskRekening,
  maskTelepon,
  parseRupiahInput,
  persenKeyakinan,
  pisahTanggalJam,
  susunTanggalJam,
} from "./format";

test("formatRupiah memakai titik ribuan tanpa spasi", () => {
  assert.equal(formatRupiah(18500000), "Rp18.500.000");
  assert.equal(formatRupiah(750000), "Rp750.000");
  assert.equal(formatRupiah(0), "Rp0");
  assert.equal(formatRupiah(null), "—");
});

test("parseRupiahInput menerima format Indonesia dan menolak sampah", () => {
  assert.equal(parseRupiahInput("Rp18.500.000"), 18500000);
  assert.equal(parseRupiahInput("18.500.000"), 18500000);
  assert.equal(parseRupiahInput(" 18500000 "), 18500000);
  assert.equal(parseRupiahInput(""), null);
  assert.equal(parseRupiahInput("abc"), null);
  assert.equal(parseRupiahInput("Rp0"), null);
  assert.equal(parseRupiahInput("-5000"), null);
});

test("format tanggal & waktu WIB", () => {
  assert.equal(formatTanggalWaktu("2026-12-18T14:05:00+07:00"), "18 Des 2026 · 14:05 WIB");
  assert.equal(formatTanggalWaktu("2026-12-18"), "18 Des 2026");
  assert.equal(formatTanggal("2026-12-18T14:05:00+07:00"), "18 Des 2026");
  assert.equal(formatJamWib("2026-12-18T14:05:00+07:00"), "14:05 WIB");
  // UTC 12:05 = 19:05 WIB
  assert.equal(formatTanggalWaktu("2026-12-18T12:05:00Z"), "18 Des 2026 · 19:05 WIB");
  assert.equal(formatTanggalWaktu("2026-12-14T19:42:00+07:00"), "14 Des 2026 · 19:42 WIB");
});

test("pisah dan susun tanggal/jam", () => {
  assert.deepEqual(pisahTanggalJam("2026-12-18T14:05:00+07:00"), {
    date: "2026-12-18",
    time: "14:05",
  });
  assert.deepEqual(pisahTanggalJam("2026-12-18"), { date: "2026-12-18", time: "" });
  assert.equal(susunTanggalJam("2026-12-18", "14:05"), "2026-12-18T14:05:00+07:00");
  assert.equal(susunTanggalJam("2026-12-18", ""), "2026-12-18");
  assert.equal(susunTanggalJam("2026-02-31", ""), null);
  assert.equal(susunTanggalJam("2026-12-18", "25:00"), null);
});

test("format timer MM:SS dan H:MM:SS", () => {
  assert.equal(formatTimer(0), "00:00");
  assert.equal(formatTimer(192000), "03:12");
  assert.equal(formatTimer(41200), "00:41");
  assert.equal(formatTimer(3661000), "1:01:01");
  assert.equal(formatTimer(-5), "00:00");
  assert.equal(formatDurasi(12000), "0:12");
  assert.equal(formatDurasi(null), "—");
});

test("masking rekening, telepon, ukuran, persen", () => {
  assert.equal(maskRekening("88300000429"), "8830••••429");
  assert.equal(maskRekening("5271048392"), "5271••••392");
  assert.equal(maskRekening("123"), "••••");
  assert.equal(maskRekening(null), "—");
  assert.equal(maskTelepon("0812-0000-0001"), "0812••••0001");
  assert.equal(formatUkuran(420 * 1024), "420 KB");
  assert.equal(formatUkuran(1258291), "1,2 MB");
  assert.equal(persenKeyakinan(0.92), 92);
  assert.equal(persenKeyakinan(0.98), 98);
  assert.equal(persenKeyakinan(null), 0);
});
