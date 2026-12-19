/**
 * BELA — format angka, tanggal, rekening, durasi, dan timer (Bahasa Indonesia).
 * Tidak bergantung pada locale mesin agar keluaran deterministik di server & browser.
 */

const BULAN_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Format rupiah bulat: 18500000 -> "Rp18.500.000". */
export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp${digits}`;
}

/** Uraikan masukan nominal pengguna (boleh "Rp", titik, spasi) menjadi integer rupiah. */
export function parseRupiahInput(input: string): number | null {
  const cleaned = input.trim().replace(/^rp\.?/i, "").replace(/[\s.]/g, "");
  if (!cleaned) return null;
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

interface WibParts {
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number | null;
  hasTime: boolean;
}

function parseWibParts(iso: string | null | undefined): WibParts | null {
  if (!iso || typeof iso !== "string") return null;
  const trimmed = iso.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year, month, day, hour: null, minute: null, hasTime: false };
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms + WIB_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    hasTime: /\d{2}:\d{2}/.test(trimmed),
  };
}

/** "14 Des 2026" */
export function formatTanggal(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p) return iso ? String(iso) : "—";
  return `${p.day} ${BULAN_ID[p.month - 1]} ${p.year}`;
}

/** "14 Des 2026 · 19:42 WIB" (atau tanggal saja bila jam tidak ada). */
export function formatTanggalWaktu(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p) return iso ? String(iso) : "—";
  const tanggal = `${p.day} ${BULAN_ID[p.month - 1]} ${p.year}`;
  if (!p.hasTime || p.hour === null || p.minute === null) return tanggal;
  return `${tanggal} · ${pad2(p.hour)}:${pad2(p.minute)} WIB`;
}

/** "14 Des 2026 19:42" (untuk chip sumber, tanpa WIB). */
export function formatTanggalWaktuPendek(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p) return iso ? String(iso) : "—";
  const tanggal = `${p.day} ${BULAN_ID[p.month - 1]} ${p.year}`;
  if (!p.hasTime || p.hour === null || p.minute === null) return tanggal;
  return `${tanggal} ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "19:42 WIB" */
export function formatJamWib(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p || !p.hasTime || p.hour === null || p.minute === null) return "—";
  return `${pad2(p.hour)}:${pad2(p.minute)} WIB`;
}

/** "19:42" */
export function formatJam(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p || !p.hasTime || p.hour === null || p.minute === null) return "—";
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "20 Des 2026 pukul 10:42 WIB" */
export function formatTanggalPukul(iso: string | null | undefined): string {
  const p = parseWibParts(iso);
  if (!p) return "—";
  const tanggal = `${p.day} ${BULAN_ID[p.month - 1]} ${p.year}`;
  if (!p.hasTime || p.hour === null || p.minute === null) return tanggal;
  return `${tanggal} pukul ${pad2(p.hour)}:${pad2(p.minute)} WIB`;
}

/** Pisahkan nilai ISO menjadi input date & time (WIB) untuk form edit. */
export function pisahTanggalJam(iso: string | null | undefined): { date: string; time: string } {
  const p = parseWibParts(iso);
  if (!p) return { date: "", time: "" };
  const date = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  if (!p.hasTime || p.hour === null || p.minute === null) return { date, time: "" };
  return { date, time: `${pad2(p.hour)}:${pad2(p.minute)}` };
}

/** Susun ISO-8601 (+07:00) dari input date & time; null bila tanggal tidak valid. */
export function susunTanggalJam(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  if (!time) return date;
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [hh, mm] = time.split(":").map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${date}T${pad2(hh)}:${pad2(mm)}:00+07:00`;
}

/** Timer: "MM:SS" atau "H:MM:SS" bila ≥ 1 jam. */
export function formatTimer(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "00:00";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
  return `${pad2(m)}:${pad2(s)}`;
}

/** Durasi langkah ringkas: "0:12" / "1:02:03". */
export function formatDurasi(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
  return `${m}:${pad2(s)}`;
}

/** "420 KB" / "1,2 MB" */
export function formatUkuran(byte: number | null | undefined): string {
  if (byte === null || byte === undefined || !Number.isFinite(byte) || byte <= 0) return "";
  if (byte < 1024) return `${Math.round(byte)} B`;
  if (byte < 1024 * 1024) return `${Math.round(byte / 1024)} KB`;
  const mb = byte / (1024 * 1024);
  return `${mb.toFixed(1).replace(".", ",")} MB`;
}

/** "8830••••429" */
export function maskRekening(nomor: string | null | undefined): string {
  if (!nomor) return "—";
  const digits = String(nomor).replace(/\D/g, "");
  if (!digits) return "—";
  if (digits.length <= 4) return "••••";
  if (digits.length <= 7) {
    return `${digits.slice(0, 2)}${"•".repeat(4)}${digits.slice(-2)}`;
  }
  return `${digits.slice(0, 4)}••••${digits.slice(-3)}`;
}

/** "0812••••0001" (tampilan; nomor lengkap hanya di input edit). */
export function maskTelepon(nomor: string | null | undefined): string {
  if (!nomor) return "—";
  const digits = String(nomor).replace(/\D/g, "");
  if (digits.length < 8) return String(nomor);
  return `${digits.slice(0, 4)}••••${digits.slice(-4)}`;
}

export function persenKeyakinan(confidence: number | null | undefined): number {
  if (confidence === null || confidence === undefined || !Number.isFinite(confidence)) return 0;
  return Math.round(Math.max(0, Math.min(1, confidence)) * 100);
}

/** Sisa waktu auto-hapus 24 jam (dipakai hanya di teks info, bukan hitung mundur). */
export function formatDurasiPanjang(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h} jam ${m} menit`;
  return `${m} menit`;
}
