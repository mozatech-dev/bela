/**
 * BELA — antarmuka repository backend.
 *
 * Implementasi:
 * - demo-repository.ts  : store JSON lokal (default, deterministik, tanpa DB)
 * - postgres-repository.ts : Postgres via `pg` (lazy pool, build-safe)
 */

import type { IncidentRecord } from "../domain/types";
import type {
  LaporanSearchInput,
  LaporanSearchMatch,
} from "../contracts/tools";

export interface OutboxMessage {
  id: string;
  incidentId: string;
  approvalId: string;
  to: string[];
  subject: string;
  bodyText: string;
  attachments: string[];
  messageId: string;
  createdAt: string;
}

export interface BelaRepository {
  /** Pemeriksaan readiness ringan (DB SELECT 1 / demo writable). */
  ping(): Promise<void>;
  /**
   * Serialisasi mutasi per insiden (mutex in-process + advisory lock DB untuk
   * Postgres). Wajib membungkus baca-ubah-tulis agar approve/deliver/revoke/
   * editFact bersamaan tidak saling menimpa (L02-01).
   */
  withIncidentLock<T>(incidentId: string, fn: () => Promise<T>): Promise<T>;
  createIncident(rec: IncidentRecord): Promise<void>;
  getIncident(id: string): Promise<IncidentRecord | null>;
  saveIncident(rec: IncidentRecord): Promise<void>;
  deleteIncident(id: string): Promise<void>;
  listExpiredIncidentIds(nowIso: string): Promise<string[]>;

  searchLaporan(input: LaporanSearchInput): Promise<LaporanSearchMatch[]>;

  getToolCache(key: string, tool: string): Promise<unknown | null>;
  setToolCache(
    key: string,
    tool: string,
    payload: unknown,
    expiresAtIso: string,
    incidentId?: string | null,
  ): Promise<void>;
  /** Hapus cache tool kedaluwarsa secara global (tanpa akses insiden). */
  purgeExpiredToolCache(nowIso: string): Promise<number>;

  appendOutbox(msg: OutboxMessage): Promise<void>;
  listOutbox(): Promise<OutboxMessage[]>;
  getOutbox(id: string): Promise<OutboxMessage | null>;
}

/** Baris basis data laporan sintetis (selaras tabel `laporan`). */
export interface LaporanSeedRow {
  id: string;
  kind: "account" | "phone";
  bank: string | null;
  accountNumber: string | null;
  phone: string | null;
  reportCount: number;
  firstReportedAt: string | null;
  lastReportedAt: string | null;
  categories: string[];
  source: string;
  isSynthetic: true;
  note: string;
}

/**
 * Seed sintetis default, sama dengan db/seed/laporan_demo.sql
 * (5 rekening + 1 telepon, semua berlabel SINTETIS/DEMO).
 */
export const DEFAULT_LAPORAN_SEED: readonly LaporanSeedRow[] = [
  {
    id: "lap_demo_01",
    kind: "account",
    bank: "Bank Sintetis Nusantara (DEMO)",
    accountNumber: "000000000001",
    phone: null,
    reportCount: 7,
    firstReportedAt: "2026-11-02T03:10:00+07:00",
    lastReportedAt: "2026-12-17T08:45:00+07:00",
    categories: ["penipuan_belanja_online", "transfer_rekening"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan",
  },
  {
    id: "lap_demo_02",
    kind: "account",
    bank: "Bank Sintetis Nusantara (DEMO)",
    accountNumber: "000000000002",
    phone: null,
    reportCount: 3,
    firstReportedAt: "2026-11-20T01:20:00+07:00",
    lastReportedAt: "2026-12-15T14:05:00+07:00",
    categories: ["penipuan_belanja_online"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan",
  },
  {
    id: "lap_demo_03",
    kind: "account",
    bank: "Bank Contoh Makmur (DEMO)",
    accountNumber: "100000000003",
    phone: null,
    reportCount: 12,
    firstReportedAt: "2026-10-11T06:30:00+07:00",
    lastReportedAt: "2026-12-18T09:15:00+07:00",
    categories: ["penipuan_belanja_online", "barang_tidak_dikirim"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan",
  },
  {
    id: "lap_demo_04",
    kind: "account",
    bank: "Bank Contoh Makmur (DEMO)",
    accountNumber: "100000000004",
    phone: null,
    reportCount: 1,
    firstReportedAt: "2026-12-18T11:40:00+07:00",
    lastReportedAt: "2026-12-18T11:40:00+07:00",
    categories: ["penipuan_belanja_online"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan",
  },
  {
    id: "lap_demo_05",
    kind: "account",
    bank: "Koperasi Simulasi Sejahtera (DEMO)",
    accountNumber: "200000000005",
    phone: null,
    reportCount: 5,
    firstReportedAt: "2026-11-05T02:00:00+07:00",
    lastReportedAt: "2026-12-16T16:30:00+07:00",
    categories: ["penipuan_belanja_online", "transfer_rekening"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan",
  },
  {
    id: "lap_demo_06",
    kind: "phone",
    bank: null,
    accountNumber: null,
    phone: "+6280000000001",
    reportCount: 4,
    firstReportedAt: "2026-11-10T05:00:00+07:00",
    lastReportedAt: "2026-12-18T10:20:00+07:00",
    categories: ["penipuan_belanja_online", "kontak_pelaku"],
    source: "synthetic_demo_db",
    isSynthetic: true,
    note: "SINTETIS/DEMO — nomor telepon palsu untuk demo pencarian laporan",
  },
];

/** Hanya digit. */
export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

/** Normalisasi nomor telepon Indonesia ke format lokal `0...`. */
export function normalizePhone(value: string): string {
  let d = digitsOnly(value);
  if (d.startsWith("62")) d = `0${d.slice(2)}`;
  return d;
}

/** Samarkan nomor: 4 digit awal + •••• + 3 digit akhir. */
export function maskNumber(value: string): string {
  const d = digitsOnly(value);
  if (d.length === 0) return "";
  if (d.length <= 4) return "••••";
  if (d.length <= 6) return `${d.slice(0, 2)}••••${d.slice(-2)}`;
  return `${d.slice(0, 4)}••••${d.slice(-3)}`;
}

function normalizeBank(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Cocokkan input pencarian dengan baris laporan sintetis. Pencocokan nomor
 * rekening: digit exact (+ bank bila keduanya diisi). Telepon: dinormalkan
 * ke format lokal lalu exact.
 */
export function matchLaporanRows(
  rows: readonly LaporanSeedRow[],
  input: LaporanSearchInput,
): LaporanSearchMatch[] {
  const matches: LaporanSearchMatch[] = [];
  const seen = new Set<string>();

  for (const account of input.accounts ?? []) {
    const accountDigits = digitsOnly(account.accountNumber ?? "");
    if (!accountDigits) continue;
    const bankFilter = normalizeBank(account.bank);
    for (const row of rows) {
      if (row.kind !== "account" || !row.accountNumber) continue;
      if (digitsOnly(row.accountNumber) !== accountDigits) continue;
      if (bankFilter && normalizeBank(row.bank) !== bankFilter) continue;
      const key = `account:${row.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({
        kind: "account",
        bank: row.bank,
        accountNumberMasked: maskNumber(row.accountNumber),
        reportCount: row.reportCount,
        lastReportedAt: row.lastReportedAt,
        categories: [...row.categories],
        source: row.source,
        synthetic: true,
      });
    }
  }

  for (const phone of input.phones ?? []) {
    const norm = normalizePhone(phone);
    if (!norm) continue;
    for (const row of rows) {
      if (row.kind !== "phone" || !row.phone) continue;
      if (normalizePhone(row.phone) !== norm) continue;
      const key = `phone:${row.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({
        kind: "phone",
        bank: null,
        accountNumberMasked: null,
        phoneMasked: maskNumber(norm),
        reportCount: row.reportCount,
        lastReportedAt: row.lastReportedAt,
        categories: [...row.categories],
        source: row.source,
        synthetic: true,
      });
    }
  }

  return matches;
}
