/**
 * BELA — parser deterministik ekstraksi bukti (TypeScript, stdlib murni).
 *
 * Port dari spikes/chat-to-json/parsers.py mengikuti docs/EXTRACTION-CONTRACT.md
 * v1.0. Tidak ada panggilan jaringan/LLM di file ini.
 *
 * Prinsip: setiap kandidat membawa `raw` (kutipan baris), `confidence`,
 * `evidenceId`; kandidat ambigu tidak dipaksa menjadi nilai.
 */

import type { FieldSource } from "../contracts/report";
import { capConfidence } from "./confidence";

export interface EvidenceLine {
  text: string;
  evidenceId: string;
  source: FieldSource;
  viaFallback: boolean;
}

export interface BaseCandidate<T = string> {
  value: T;
  raw: string;
  confidence: number;
  evidenceId: string;
  source: FieldSource;
  viaFallback: boolean;
  line: string;
}

export interface NominalCandidate extends BaseCandidate<number> {
  context: "transaksi" | "penawaran" | "umum";
  note: string;
  warning?: string;
}

export interface AmbiguousCandidate {
  raw: string;
  reason: string;
  evidenceId: string;
  source: FieldSource;
  line: string;
}

export interface AccountCandidate extends BaseCandidate {
  jenis: "rekening_bank" | "ewallet";
  bank: string | null;
  pemilik: string | null;
  role: "tujuan" | "sendiri" | "tidak_diketahui";
}

export interface BankCandidate extends BaseCandidate {
  kind: "bank" | "ewallet";
}

export interface DateCandidate extends BaseCandidate {
  relative: boolean;
  rule: string;
  warning?: string;
}

export interface TimeCandidate extends BaseCandidate {
  timezone: string;
}

export interface MethodCandidate extends BaseCandidate {
  warning?: string;
}

export interface LinkCandidate extends BaseCandidate {
  value: string;
}

export function normalizeLine(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Bank & e-wallet
// ---------------------------------------------------------------------------

const BANKS: ReadonlyArray<[string, RegExp]> = [
  ["BCA", /\bBCA\b/i],
  ["BRI", /\bBRI\b/i],
  ["BNI", /\bBNI\b/i],
  ["Mandiri", /\bMandiri\b/i],
  ["BSI", /\bBSI\b/i],
  ["BTN", /\bBTN\b/i],
  ["CIMB", /\bCIMB(?:\s+Niaga)?\b/i],
  ["Permata", /\bPermata(?:Bank)?\b/i],
  ["Danamon", /\bDanamon\b/i],
  ["OCBC", /\bOCBC\b/i],
  ["UOB", /\bUOB\b/i],
  ["Maybank", /\bMaybank\b/i],
  ["Panin", /\bPanin\b/i],
  ["BTPN", /\bBTPN\b/i],
  ["SeaBank", /\bSeaBank\b/i],
  ["Bank Jago", /\bBank\s+Jago\b|\bJago\b/i],
  ["Jenius", /\bJenius\b/i],
  ["Muamalat", /\bMuamalat\b/i],
  ["Bukopin", /\bBukopin\b/i],
];

const EWALLETS: ReadonlyArray<[string, RegExp]> = [
  ["DANA", /\bDANA\b/i],
  ["OVO", /\bOVO\b/i],
  ["GoPay", /\bGoPay\b/i],
  ["ShopeePay", /\bShopeePay\b/i],
  ["LinkAja", /\bLinkAja\b/i],
];

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nop: 11, november: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};

export function findBank(text: string): { name: string | null; kind: "bank" | "ewallet" | "" } {
  for (const [name, rx] of BANKS) {
    if (rx.test(text)) return { name, kind: "bank" };
  }
  for (const [name, rx] of EWALLETS) {
    if (rx.test(text)) return { name, kind: "ewallet" };
  }
  return { name: null, kind: "" };
}

// ---------------------------------------------------------------------------
// Nominal
// ---------------------------------------------------------------------------

const CURRENCY_RE = /(?:Rp\.?\s*|IDR\s*)(\d[\d.,]*)/gi;
const SUFFIX_RE = /\b(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta|k)\b/gi;
const BARE_THOUSANDS_RE = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+)(?![\d.,])/g;

const EXCLUDE_CTX = /\b(saldo|sisa|biaya\s+admin|biaya|admin|fee|kembalian|limit|diskon)\b/i;
// Mutasi: baris debit/keluar dianggap transaksi; kredit/masuk dikecualikan.
const TRANSFER_CTX =
  /\b(transfer|kirim|bayar|dibayar|tf|nominal|jumlah|mentransfer|total|debit|keluar)\b/i;
const CREDIT_CTX = /\b(kredit|masuk|pemasukan|diterima|menerima)\b/i;
const PRICE_CTX = /\b(harga|aja|saja|nego|ongkos|satuan|\/pcs|per\s*pcs)\b/i;

interface ParsedAmount {
  ok: boolean;
  value?: number;
  confidence?: number;
  note?: string;
  ambiguous?: boolean;
  reason?: string;
}

export function parseAmountToken(numRaw: string, suffix: string | null): ParsedAmount {
  const num = numRaw.trim().replace(/[.,\-]+$/g, "");
  if (!num) return { ok: false, ambiguous: true, reason: "token kosong" };

  if (suffix) {
    const s = suffix.toLowerCase();
    let val: number;
    if (num.includes(".") && num.includes(",")) {
      if (!/^\d{1,3}(?:\.\d{3})+,\d+$/.test(num)) {
        return { ok: false, ambiguous: true, reason: `angka tidak dikenali: ${num}${s}` };
      }
      val = Number(num.replace(/\./g, "").replace(",", "."));
    } else if (num.includes(",")) {
      val = Number(num.replace(",", "."));
    } else if (num.includes(".")) {
      return {
        ok: false,
        ambiguous: true,
        reason: `pemisah desimal tidak lazim: ${num}${s}`,
      };
    } else {
      val = Number(num);
    }
    if (!Number.isFinite(val)) {
      return { ok: false, ambiguous: true, reason: `angka tidak valid: ${num}${s}` };
    }
    let value: number;
    let confidence: number;
    if (s === "jt" || s === "juta") {
      value = val * 1_000_000;
      confidence = 0.8;
    } else if (s === "rb" || s === "ribu") {
      value = val * 1_000;
      confidence = 0.85;
    } else {
      value = val * 1_000;
      confidence = 0.7;
    }
    if (Math.abs(value - Math.round(value)) > 1e-6) {
      return { ok: false, ambiguous: true, reason: "nominal pecahan rupiah tidak didukung" };
    }
    return { ok: true, value: Math.round(value), confidence, note: `sufiks ${s}` };
  }

  if (num.includes(".") && num.includes(",")) {
    if (!/^\d{1,3}(?:\.\d{3})+,\d+$/.test(num)) {
      return { ok: false, ambiguous: true, reason: `pemisah ambigu: ${num}` };
    }
    const value = Number(num.replace(/\./g, "").replace(",", "."));
    return { ok: true, value: Math.round(value), confidence: 0.92, note: "format Indonesia" };
  }
  if (num.includes(".")) {
    if (/^\d{1,3}(?:\.\d{3})+$/.test(num)) {
      return {
        ok: true,
        value: Number(num.replace(/\./g, "")),
        confidence: 0.95,
        note: "titik ribuan",
      };
    }
    return { ok: false, ambiguous: true, reason: `titik tidak membentuk ribuan: ${num}` };
  }
  if (num.includes(",")) {
    return { ok: false, ambiguous: true, reason: `koma tanpa sufiks ambigu: ${num}` };
  }
  if (/^\d+$/.test(num)) {
    return { ok: true, value: Number(num), confidence: 0.75, note: "digit polos" };
  }
  return { ok: false, ambiguous: true, reason: `tidak dikenali: ${num}` };
}

export function parseNominals(lines: EvidenceLine[]): {
  valid: NominalCandidate[];
  ambiguous: AmbiguousCandidate[];
} {
  const valid: NominalCandidate[] = [];
  const ambiguous: AmbiguousCandidate[] = [];

  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    const low = text.toLowerCase();
    const isCredit = CREDIT_CTX.test(low) && !/\b(debit|keluar|transfer\s+keluar)\b/i.test(low);
    if (isCredit) continue;
    const excluded = EXCLUDE_CTX.test(low) && !TRANSFER_CTX.test(low);
    if (excluded) continue;

    let ctx: NominalCandidate["context"];
    if (PRICE_CTX.test(low) && !TRANSFER_CTX.test(low)) ctx = "penawaran";
    else if (TRANSFER_CTX.test(low)) ctx = "transaksi";
    else ctx = "umum";

    const spans: Array<[number, number]> = [];
    const found: Array<{ num: string; suffix: string | null; raw: string }> = [];
    const overlaps = (a: number, b: number): boolean =>
      spans.some(([x, y]) => !(b <= x || a >= y));

    CURRENCY_RE.lastIndex = 0;
    for (let m = CURRENCY_RE.exec(text); m; m = CURRENCY_RE.exec(text)) {
      found.push({ num: m[1], suffix: null, raw: m[0] });
      spans.push([m.index, m.index + m[0].length]);
    }
    SUFFIX_RE.lastIndex = 0;
    for (let m = SUFFIX_RE.exec(text); m; m = SUFFIX_RE.exec(text)) {
      const a = m.index;
      const b = a + m[0].length;
      if (overlaps(a, b)) continue;
      found.push({ num: m[1], suffix: m[2], raw: m[0] });
      spans.push([a, b]);
    }
    BARE_THOUSANDS_RE.lastIndex = 0;
    for (let m = BARE_THOUSANDS_RE.exec(text); m; m = BARE_THOUSANDS_RE.exec(text)) {
      const a = m.index;
      const b = a + m[0].length;
      if (overlaps(a, b)) continue;
      if (ctx === "transaksi" || ctx === "penawaran") {
        found.push({ num: m[1], suffix: null, raw: m[0] });
        spans.push([a, b]);
      }
    }

    for (const item of found) {
      const parsed = parseAmountToken(item.num, item.suffix);
      if (parsed.ok && parsed.value !== undefined) {
        let conf = parsed.confidence ?? 0.75;
        if (ctx === "transaksi") conf += 0.03;
        else if (ctx === "penawaran") conf = Math.min(conf, 0.55);
        const cand: NominalCandidate = {
          value: parsed.value,
          raw: item.raw.trim(),
          confidence: capConfidence(conf, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
          context: ctx,
          note: parsed.note ?? "",
        };
        if (ctx === "penawaran") {
          cand.warning = "nominal berasal dari konteks harga/penawaran, bukan bukti transfer";
        }
        valid.push(cand);
      } else {
        ambiguous.push({
          raw: item.raw.trim(),
          reason: parsed.reason ?? "ambigu",
          evidenceId: ln.evidenceId,
          source: ln.source,
          line: text,
        });
      }
    }
  }
  return { valid, ambiguous };
}

// ---------------------------------------------------------------------------
// Nomor rekening, bank, nama pemilik
// ---------------------------------------------------------------------------

const ACCOUNT_TOKEN_RE =
  /(?<![\w+])(\+?62[\d\s-]{7,17}\d|\d[\d .\-]{5,25}\d)/g;
const HOLDER_KEYWORD =
  String.raw`(?:(?<![A-Za-z])[aA]\.\s*[nN]\.?|(?<![A-Za-z])[aA]/[nN]\.?|(?<![A-Za-z])[aA][nN]\.|(?<![A-Za-z])[aA]\.[nN]\.?|[aA][tT][aA][sS]\s+[nN][aA][mM][aA])`;
const HOLDER_RE = new RegExp(
  HOLDER_KEYWORD +
    String.raw`\s*[:.]?\s*` +
    String.raw`([A-Z][A-Za-z.'\-]*(?:\s+[A-Z][A-Za-z.'\-]*){0,4})`,
);
// fallback nama huruf kecil semua (mis. "budi santoso") bila pola huruf besar gagal
const HOLDER_LOWER_RE = new RegExp(
  HOLDER_KEYWORD +
    String.raw`\s*[:.]?\s*` +
    String.raw`([a-z][A-Za-z.'\-]*(?:\s+[a-z][A-Za-z.'\-]*){0,4})`,
);
const HOLDER_STOP = new Set([
  "ya", "kak", "kakak", "segera", "ditunggu", "tolong", "terima", "kasih",
  "dan", "dengan", "sebelum", "paling", "lambat", "sudah", "udah", "buat",
  "untuk", "via", "di", "ke", "dari", "halaman", "ini",
]);
const THOUSANDS_ONLY = /^\d{1,3}(?:\.\d{3})+$/;

// Audit L3-03: tanggal/waktu ISO (dan DMY berstrip) tidak boleh masuk tokenisasi rekening.
const ISO_DATE_SPAN_RE =
  /\b(?:19|20)\d{2}-\d{1,2}-\d{1,2}(?:(?:\s+|T)\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s*(?:WIB|WITA|WIT|Z|[+-]\d{2}:?\d{2}))?)?\b/gi;
const DMY_DASH_DATE_SPAN_RE =
  /\b\d{1,2}-\d{1,2}-(?:19|20)\d{2}(?:(?:\s+|T)\d{1,2}[:.]\d{2}(?::\d{2})?)?\b/gi;

/** Ganti span tanggal/waktu dengan spasi (panjang sama, indeks tetap). */
function maskDateSpans(text: string): string {
  let out = text;
  for (const rx of [ISO_DATE_SPAN_RE, DMY_DASH_DATE_SPAN_RE]) {
    rx.lastIndex = 0;
    out = out.replace(rx, (m) => " ".repeat(m.length));
  }
  return out;
}

function looksLikeDateOrTimeToken(token: string): boolean {
  const t = token.trim();
  if (/^(?:19|20)\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/.test(t)) return true;
  if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/.test(t)) return true;
  // tanggal ringkas 8 digit YYYYMMDD yang valid (mis. 20261218)
  if (/^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(t)) return true;
  return false;
}
const ROLE_SELF = /\b(dari|rek(?:ening)?\s+saya|sumber|pengirim|akun\s+saya)\b/i;
const ROLE_TARGET = /\b(ke|tujuan|penerima|kirim\s+ke|transfer\s+ke|bank\s+tujuan)\b/i;
const REF_CTX =
  /\b(no\.?\s*ref|referensi|no\.?\s*transaksi|id\.?\s*transaksi|order\s*id|invoice)\b/i;

function cleanHolder(raw: string): string {
  const words = raw.replace(/\s+/g, " ").replace(/^[\s.,:;-]+|[\s.,:;-]+$/g, "").split(" ");
  while (words.length > 1 && HOLDER_STOP.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }
  return words.join(" ").replace(/^[\s.,:;-]+|[\s.,:;-]+$/g, "");
}

export function findHolder(text: string): string | null {
  const m = HOLDER_RE.exec(text);
  if (m && m[1]) {
    const clean = cleanHolder(m[1]);
    if (clean) return clean;
  }
  const ml = HOLDER_LOWER_RE.exec(text);
  if (ml && ml[1]) {
    const clean = cleanHolder(ml[1]);
    if (clean) return clean;
  }
  return null;
}

export function parseAccounts(lines: EvidenceLine[]): {
  accounts: AccountCandidate[];
  banks: BankCandidate[];
  warnings: string[];
} {
  const accounts: AccountCandidate[] = [];
  const banks: BankCandidate[] = [];
  const warnings: string[] = [];
  const seenBank = new Set<string>();

  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    const low = text.toLowerCase();
    const { name: bankName, kind: bankKind } = findBank(text);

    if (bankName && !REF_CTX.test(low)) {
      if (/\b(bank|rek(?:ening)?|transfer|kirim|tujuan|ke)\b/i.test(low)) {
        const key = `${bankName}|${ln.evidenceId}`;
        if (!seenBank.has(key)) {
          seenBank.add(key);
          const strong = new RegExp(
            `\\b(bank\\s+tujuan|transfer\\s+ke|ke\\s+${bankName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|rek(?:ening)?)\\b`,
            "i",
          ).test(low);
          banks.push({
            value: bankName,
            raw: bankName,
            confidence: capConfidence(strong ? 0.9 : 0.8, ln.viaFallback),
            evidenceId: ln.evidenceId,
            source: ln.source,
            viaFallback: ln.viaFallback,
            line: text,
            kind: bankKind === "ewallet" ? "ewallet" : "bank",
          });
        }
      }
    }

    // Masking span tanggal/waktu agar token rekening tidak menelan tanggal ISO
    // (mis. "2026-12-18 14:05" -> "2026121814") atau menggabungkan tanggal+rekening.
    const scanText = maskDateSpans(text);
    ACCOUNT_TOKEN_RE.lastIndex = 0;
    for (let m = ACCOUNT_TOKEN_RE.exec(scanText); m; m = ACCOUNT_TOKEN_RE.exec(scanText)) {
      const token = m[1].trim();
      const before = scanText.slice(0, m.index).toLowerCase();
      const after = scanText.slice(m.index + m[0].length).toLowerCase();
      if (/(?:rp\.?|idr)\s*$/.test(before)) continue;
      if (/^\s*(rb|ribu|jt|juta|k)\b/.test(after)) continue;
      if (looksLikeDateOrTimeToken(token)) continue;
      const digits = token.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 16) continue;
      if (THOUSANDS_ONLY.test(token)) continue;
      if (new Set(digits).size === 1) {
        warnings.push(`${ln.evidenceId}: deret angka '${token}' tampak placeholder, diabaikan`);
        continue;
      }
      if (REF_CTX.test(low) && !/\b(rek(?:ening)?|a\.?n\.?|bank)\b/i.test(low)) continue;

      const isPhone =
        token.startsWith("+62") || digits.startsWith("62") || digits.startsWith("08");
      const holder = findHolder(text);

      if (isPhone) {
        if (bankKind === "ewallet") {
          const role: AccountCandidate["role"] =
            ROLE_TARGET.test(low) && !ROLE_SELF.test(low)
              ? "tujuan"
              : ROLE_SELF.test(low)
                ? "sendiri"
                : "tidak_diketahui";
          accounts.push({
            value: digits,
            raw: token,
            confidence: capConfidence(0.85, ln.viaFallback),
            evidenceId: ln.evidenceId,
            source: ln.source,
            viaFallback: ln.viaFallback,
            line: text,
            jenis: "ewallet",
            bank: bankName,
            pemilik: holder,
            role,
          });
        }
        continue;
      }

      let role: AccountCandidate["role"];
      if (ROLE_SELF.test(low) && !ROLE_TARGET.test(low)) role = "sendiri";
      else if (ROLE_TARGET.test(low)) role = "tujuan";
      else role = "tidak_diketahui";

      let conf = 0.88;
      if (/\b(rek(?:ening)?|a\.?n\.?|atas\s+nama)\b/i.test(low)) conf = 0.92;
      if (role === "tidak_diketahui") conf = 0.75;
      if (bankName) conf += 0.02;

      accounts.push({
        value: digits,
        raw: token,
        confidence: capConfidence(conf, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
        jenis: "rekening_bank",
        bank: bankName,
        pemilik: holder,
        role,
      });
    }
  }
  return { accounts, banks, warnings };
}

// ---------------------------------------------------------------------------
// Tanggal & waktu
// ---------------------------------------------------------------------------

const ISO_DATE_RE = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g;
const DMY_DATE_RE = /(?<![\d./-])(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})(?![\d./-])/g;
const NAMED_DATE_RE = /\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{2,4})\b/g;
const REL_DATE_RE =
  /\b(hari\s+ini|kemarin|tadi\s+(?:pagi|siang|sore|malam)|(?:(\d+)\s+)?hari\s+lalu)\b/gi;
const TIME_RE =
  /(?<![\d./:])(\d{1,2})[:.](\d{2})(?::\d{2})?(?![\d./])(?:\s*(WIB|WITA|WIT))?/gi;
const TIME_CTX = /\b(pukul|jam|wib|wita|wit)\b/i;

export function parseReferenceDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) throw new Error(`referenceDate harus YYYY-MM-DD, dapat: ${value}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new Error(`referenceDate tidak valid: ${value}`);
  }
  return dt;
}

function utcDate(y: number, m: number, d: number): Date | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function isoDate(dt: Date): string {
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDates(
  lines: EvidenceLine[],
  referenceDate: Date | null,
): { valid: DateCandidate[]; ambiguous: AmbiguousCandidate[] } {
  const valid: DateCandidate[] = [];
  const ambiguous: AmbiguousCandidate[] = [];

  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    const spans: Array<[number, number]> = [];
    const overlaps = (a: number, b: number): boolean =>
      spans.some(([x, y]) => !(b <= x || a >= y));

    ISO_DATE_RE.lastIndex = 0;
    for (let m = ISO_DATE_RE.exec(text); m; m = ISO_DATE_RE.exec(text)) {
      const dt = utcDate(Number(m[1]), Number(m[2]), Number(m[3]));
      if (dt) {
        spans.push([m.index, m.index + m[0].length]);
        valid.push({
          value: isoDate(dt),
          raw: m[0],
          confidence: capConfidence(0.95, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
          relative: false,
          rule: "iso",
        });
      }
    }

    DMY_DATE_RE.lastIndex = 0;
    for (let m = DMY_DATE_RE.exec(text); m; m = DMY_DATE_RE.exec(text)) {
      const a = m.index;
      const b = a + m[0].length;
      if (overlaps(a, b)) continue;
      const first = Number(m[1]);
      const second = Number(m[2]);
      const yRaw = m[3];
      const y = yRaw.length === 2 ? 2000 + Number(yRaw) : Number(yRaw);
      if (y < 1990 || y > 2100) continue;
      let dt: Date | null = null;
      let conf = 0;
      let warning: string | undefined;
      if (first > 12 && second <= 12) {
        dt = utcDate(y, second, first);
        conf = 0.95;
      } else if (second > 12 && first <= 12) {
        dt = utcDate(y, first, second);
        conf = 0.55;
        warning = "urutan tanggal diasumsikan MM/DD karena angka kedua > 12";
      } else if (first <= 12 && second <= 12) {
        dt = utcDate(y, second, first);
        conf = 0.75;
        warning = "urutan DD/MM diasumsikan (Indonesia); mohon dikonfirmasi";
      }
      if (dt) {
        spans.push([a, b]);
        valid.push({
          value: isoDate(dt),
          raw: m[0],
          confidence: capConfidence(conf, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
          relative: false,
          rule: "numerik",
          warning,
        });
      }
    }

    NAMED_DATE_RE.lastIndex = 0;
    for (let m = NAMED_DATE_RE.exec(text); m; m = NAMED_DATE_RE.exec(text)) {
      const a = m.index;
      const b = a + m[0].length;
      if (overlaps(a, b)) continue;
      const mon = MONTHS[m[2].toLowerCase()];
      if (!mon) continue;
      const yRaw = m[3];
      const y = yRaw.length === 2 ? 2000 + Number(yRaw) : Number(yRaw);
      const dt = utcDate(y, mon, Number(m[1]));
      if (dt) {
        spans.push([a, b]);
        valid.push({
          value: isoDate(dt),
          raw: m[0],
          confidence: capConfidence(0.95, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
          relative: false,
          rule: "nama_bulan",
        });
      }
    }

    REL_DATE_RE.lastIndex = 0;
    for (let m = REL_DATE_RE.exec(text); m; m = REL_DATE_RE.exec(text)) {
      const a = m.index;
      const b = a + m[0].length;
      if (overlaps(a, b)) continue;
      const phrase = m[1].toLowerCase();
      if (!referenceDate) {
        ambiguous.push({
          raw: m[0],
          reason: "tanggal relatif butuh referenceDate",
          evidenceId: ln.evidenceId,
          source: ln.source,
          line: text,
        });
        continue;
      }
      let delta = 0;
      if (phrase.startsWith("kemarin")) delta = 1;
      else if (phrase.includes("hari lalu")) delta = m[2] ? Number(m[2]) : 1;
      const dt = new Date(referenceDate.getTime() - delta * 86400000);
      valid.push({
        value: isoDate(dt),
        raw: m[0],
        confidence: capConfidence(0.6, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
        relative: true,
        rule: "relatif",
        warning: `tanggal relatif '${m[0]}' diselesaikan terhadap referenceDate ${isoDate(referenceDate)}`,
      });
    }
  }

  if (referenceDate) {
    const limit = referenceDate.getTime() + 86400000;
    for (const c of valid) {
      const dt = Date.parse(`${c.value}T00:00:00Z`);
      if (dt > limit) {
        c.confidence = Math.min(c.confidence, 0.3);
        c.warning = "tanggal berada di masa depan relatif terhadap referenceDate";
      }
    }
  }
  return { valid, ambiguous };
}

export function parseTimes(lines: EvidenceLine[]): TimeCandidate[] {
  const valid: TimeCandidate[] = [];
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    if (!TIME_CTX.test(text)) continue;
    TIME_RE.lastIndex = 0;
    for (let m = TIME_RE.exec(text); m; m = TIME_RE.exec(text)) {
      const h = Number(m[1]);
      const mi = Number(m[2]);
      if (h < 0 || h >= 24 || mi < 0 || mi >= 60) continue;
      const tz = (m[3] ?? "WIB").toUpperCase();
      const strong = Boolean(m[3]) || /\bpukul\b/i.test(text);
      valid.push({
        value: `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`,
        raw: m[0].trim(),
        confidence: capConfidence(strong ? 0.9 : 0.75, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
        timezone: tz,
      });
    }
  }
  return valid;
}

// ---------------------------------------------------------------------------
// Metode, penjual/platform, tautan, telepon, nomor referensi
// ---------------------------------------------------------------------------

export function parsePaymentMethod(lines: EvidenceLine[]): MethodCandidate | null {
  let best: MethodCandidate | null = null;
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    const low = text.toLowerCase();
    const { name: bankName, kind: bankKind } = findBank(text);
    let value: string | null = null;
    let conf = 0;
    if (bankKind === "ewallet" && /\b(transfer|kirim|bayar|rek|a\.?n\.?)\b/i.test(low)) {
      value = "ewallet";
      conf = 0.8;
    } else if (/\bqris\b/i.test(low)) {
      value = "qris";
      conf = 0.85;
    } else if (
      /\b(transfer\s+bank|transfer\s+ke|kirim\s+ke)\b/i.test(low) &&
      (bankName || /\b(rek(?:ening)?|a\.?n\.?)\b/i.test(low))
    ) {
      value = "transfer_bank";
      conf = 0.88;
    } else if (
      /\b(transfer|kirim)\b/i.test(low) &&
      (bankName || /\b(rek(?:ening)?|a\.?n\.?|ke)\b/i.test(low))
    ) {
      // "transfer ... ke BCA ... a.n ..." (kata tidak harus berdampingan)
      value = "transfer_bank";
      conf = 0.88;
    } else if (/\b(transfer|kirim\s+uang|tf)\b/i.test(low)) {
      value = "transfer_bank";
      conf = 0.65;
    }
    if (value) {
      const cand: MethodCandidate = {
        value,
        raw: text.slice(0, 120),
        confidence: capConfidence(conf, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
      };
      if (value === "transfer_bank" && !bankName) {
        cand.warning = "metode transfer bank diasumsikan dari kata 'transfer' tanpa nama bank";
      }
      if (!best || cand.confidence > best.confidence) best = cand;
    }
  }
  return best;
}

export function mapChannel(platform: string): string {
  const p = platform.trim().toLowerCase();
  const map: Record<string, string> = {
    shopee: "marketplace",
    tokopedia: "marketplace",
    lazada: "marketplace",
    bukalapak: "marketplace",
    "tiktok shop": "marketplace",
    tiktokshop: "marketplace",
    blibli: "marketplace",
    whatsapp: "whatsapp",
    wa: "whatsapp",
    instagram: "instagram",
    facebook: "facebook",
    telegram: "telegram",
  };
  return map[p] ?? "lainnya";
}

export function parseSellerAndPlatform(lines: EvidenceLine[]): {
  seller: BaseCandidate | null;
  platform: BaseCandidate | null;
} {
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    const m = /^Chat\s*:\s*(.+?)(?:\s*\(([^)]+)\))?\s*$/i.exec(text);
    if (!m) continue;
    const name = m[1].replace(/^[\s.,-]+|[\s.,-]+$/g, "");
    const plat = (m[2] ?? "").trim();
    const seller: BaseCandidate | null = name
      ? {
          value: name,
          raw: text,
          confidence: capConfidence(0.72, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
        }
      : null;
    const platform: BaseCandidate | null = plat
      ? {
          value: plat,
          raw: text,
          confidence: capConfidence(0.75, ln.viaFallback),
          evidenceId: ln.evidenceId,
          source: ln.source,
          viaFallback: ln.viaFallback,
          line: text,
        }
      : null;
    if (seller) return { seller, platform };
  }
  return { seller: null, platform: null };
}

export function parseLinks(lines: EvidenceLine[]): LinkCandidate[] {
  const out: LinkCandidate[] = [];
  const rx = /https?:\/\/[^\s<>"']+/gi;
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    rx.lastIndex = 0;
    for (let m = rx.exec(text); m; m = rx.exec(text)) {
      const url = m[0].replace(/[.,);\]]+$/g, "");
      out.push({
        value: url,
        raw: url,
        confidence: capConfidence(0.9, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
      });
    }
  }
  return out;
}

export function parsePhones(lines: EvidenceLine[]): BaseCandidate[] {
  const out: BaseCandidate[] = [];
  const rx = /(?<![\d+])(?:\+62|62|0)8[\d\- ]{7,13}\d/g;
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    rx.lastIndex = 0;
    for (let m = rx.exec(text); m; m = rx.exec(text)) {
      const raw = m[0].trim();
      let digits = raw.replace(/\D/g, "");
      if (digits.startsWith("62")) digits = `0${digits.slice(2)}`;
      if (digits.length < 10 || digits.length > 14) continue;
      out.push({
        value: digits,
        raw,
        confidence: capConfidence(0.8, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
      });
    }
  }
  return out;
}

export function parseReferences(lines: EvidenceLine[]): BaseCandidate[] {
  const out: BaseCandidate[] = [];
  const rx =
    /(?:no\.?\s*ref(?:erensi)?|no\.?\s*transaksi|id\.?\s*transaksi)\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9-]{5,})/gi;
  for (const ln of lines) {
    const text = normalizeLine(ln.text);
    rx.lastIndex = 0;
    for (let m = rx.exec(text); m; m = rx.exec(text)) {
      out.push({
        value: m[1],
        raw: m[0],
        confidence: capConfidence(0.85, ln.viaFallback),
        evidenceId: ln.evidenceId,
        source: ln.source,
        viaFallback: ln.viaFallback,
        line: text,
      });
    }
  }
  return out;
}

export function formatIdr(value: number): string {
  return `Rp${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
