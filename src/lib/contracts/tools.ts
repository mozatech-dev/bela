/**
 * BELA: registry stub 7 tool (Sprint 0, selaras docs/ARCHITECTURE.md §4.2–4.8).
 *
 * Implementasi nyata (panggilan jaringan, penyimpanan, PDF, SMTP, kalender)
 * menyusul di Sprint 1. File ini hanya tipe + metadata deterministik; TIDAK
 * ada panggilan jaringan dan semua stub menolak eksekusi untuk sementara.
 */

import type {
  ExtractionMetadata,
  FieldOption,
  FieldSource,
  ReportFieldValue,
  VerificationStatus,
} from "./report";

export const TOOL_NAMES = [
  "vision.extract",
  "rdap.lookup",
  "webrisk.lookup",
  "laporan.search",
  "pdf.render",
  "smtp.send",
  "calendar.schedule",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export type EvidenceKind =
  | "screenshot_chat"
  | "bukti_transfer"
  | "mutasi"
  | "tautan";

export type DocumentType = "form_iasc" | "surat_bank" | "aduan_cekrekening";
export type DocumentWatermark = "DRAFT" | "FINAL";
export type FollowupChannel = "email_reminder" | "ics_download";

// --- 4.2 vision.extract ----------------------------------------------------

export interface VisionExtractInput {
  evidenceId: string;
  kind: EvidenceKind;
  storageKey: string;
  mimeType: string;
  sha256: string;
  hints?: string[];
  /** Tanggal acuan ISO untuk menyelesaikan tanggal relatif (mis. "kemarin"). */
  referenceDate?: string;
  /** Opsional: nama berkas asli untuk pemetaan fixture sintetis di tool adapter. */
  fileName?: string | null;
  /** Opsional (runtime, tidak dicatat di audit): isi gambar base64 untuk adapter Vision LLM live. */
  imageBase64?: string;
  /** Opsional (runtime, tidak dicatat di audit): isi teks UTF-8 untuk bukti teks/tautan. */
  textContent?: string;
}

export interface VisionExtractedField {
  path: string;
  value: ReportFieldValue;
  raw: string | null;
  confidence: number;
  source: FieldSource | null;
  evidenceId: string | null;
  evidenceIds: string[];
  verification: VerificationStatus;
  warning?: string | null;
  note?: string | null;
  /** Hanya ada saat verification === "konflik". */
  options?: FieldOption[];
}

export interface VisionExtractOutput {
  evidenceId: string;
  fields: VisionExtractedField[];
  rawText?: string;
  extraction: ExtractionMetadata;
  engine: "vision" | "deterministic_parser";
  unreadable: boolean;
}

// --- 4.3 rdap.lookup -------------------------------------------------------

export interface RdapLookupInput {
  domain: string;
}

export interface RdapLookupOutput {
  domain: string;
  registeredAt: string | null;
  registrar: string | null;
  statuses: string[];
  fetchedAt: string;
  ageDays: number | null;
  error?: "unavailable" | "not_found" | "not_configured";
}

// --- 4.4 webrisk.lookup ----------------------------------------------------

export interface WebriskLookupInput {
  url: string;
}

export interface WebriskLookupOutput {
  url: string;
  verdict: "safe" | "suspicious" | "malicious" | "unknown";
  source: "webrisk";
  checkedAt: string;
  threatTypes: string[];
  error?: string;
}

// --- 4.5 laporan.search ----------------------------------------------------

export interface LaporanSearchAccountInput {
  bank?: string;
  accountNumber: string;
}

export interface LaporanSearchInput {
  accounts?: LaporanSearchAccountInput[];
  phones?: string[];
}

export interface LaporanSearchMatch {
  kind: "account" | "phone";
  bank: string | null;
  accountNumberMasked: string | null;
  phoneMasked?: string | null;
  reportCount: number;
  lastReportedAt: string | null;
  categories: string[];
  source: string;
  synthetic: boolean;
}

export interface LaporanSearchOutput {
  checkedAt: string;
  matches: LaporanSearchMatch[];
  disclaimer: string;
}

// --- 4.6 pdf.render --------------------------------------------------------

export interface PdfRenderInput {
  incidentId: string;
  docType: DocumentType;
  templateVersion: string;
  dataSnapshot: Record<string, unknown>;
  watermark: DocumentWatermark;
  approvalId?: string;
}

export interface PdfRenderOutput {
  documentId: string;
  docType: DocumentType;
  version: number;
  sha256: string;
  pageCount: number;
  storageKey: string;
  watermark: DocumentWatermark;
  renderedAt: string;
}

// --- 4.7 smtp.send ---------------------------------------------------------

export interface SmtpSendInput {
  incidentId: string;
  approvalId: string;
  to: string[];
  subject: string;
  bodyText: string;
  attachments: Array<{ documentId: string; sha256: string }>;
  idempotencyKey: string;
}

export interface SmtpSendOutput {
  messageId: string;
  accepted: string[];
  rejected: string[];
  sentAt: string;
}

// --- 4.8 calendar.schedule -------------------------------------------------

export interface CalendarScheduleInput {
  incidentId: string;
  approvalId: string;
  title: string;
  scheduledFor: string;
  channel: FollowupChannel;
  note?: string;
}

export interface CalendarScheduleOutput {
  followupId: string;
  scheduledFor: string;
  channel: FollowupChannel;
  status: "scheduled";
  icsToken?: string;
}

// --- Registry --------------------------------------------------------------

export interface ToolContract<I, O> {
  id: ToolName;
  description: string;
  input: I;
  output: O;
}

export interface ToolDefinition<I = unknown, O = unknown> {
  id: ToolName;
  description: string;
  /**
   * "stub": implementasi nyata baru ada di Sprint 1. Jangan dipanggil
   * sebagai tool produksi sebelum diganti.
   * "implemented": implementasi nyata tersedia di src/lib/tools.
   */
  status: "stub" | "implemented";
  execute: (input: I) => Promise<O>;
}

function stubTool<I, O>(id: ToolName, description: string): ToolDefinition<I, O> {
  return {
    id,
    description,
    status: "stub",
    execute: async () => {
      throw new Error(
        `Tool ${id} belum diimplementasikan (stub Sprint 0; implementasi di Sprint 1).`,
      );
    },
  };
}

export const TOOLS: Record<ToolName, ToolDefinition<never, unknown>> = {
  "vision.extract": stubTool<VisionExtractInput, VisionExtractOutput>(
    "vision.extract",
    "Ekstrak field terstruktur dari screenshot chat, bukti transfer, mutasi, atau tautan.",
  ),
  "rdap.lookup": stubTool<RdapLookupInput, RdapLookupOutput>(
    "rdap.lookup",
    "Cek umur dan registrar domain lawan transaksi via RDAP.",
  ),
  "webrisk.lookup": stubTool<WebriskLookupInput, WebriskLookupOutput>(
    "webrisk.lookup",
    "Cek reputasi URL berbahaya via Web Risk.",
  ),
  "laporan.search": stubTool<LaporanSearchInput, LaporanSearchOutput>(
    "laporan.search",
    "Cari riwayat laporan sintetis untuk rekening atau telepon tujuan.",
  ),
  "pdf.render": stubTool<PdfRenderInput, PdfRenderOutput>(
    "pdf.render",
    "Render dokumen laporan (DRAFT/FINAL) menjadi PDF dan hash SHA-256.",
  ),
  "smtp.send": stubTool<SmtpSendInput, SmtpSendOutput>(
    "smtp.send",
    "Kirim dokumen yang sudah disetujui Gerbang 2 ke email bank (hanya setelah approval).",
  ),
  "calendar.schedule": stubTool<CalendarScheduleInput, CalendarScheduleOutput>(
    "calendar.schedule",
    "Jadwalkan follow up tindak lanjut laporan.",
  ),
};

export const TOOL_LIST: readonly ToolDefinition<never, unknown>[] = TOOL_NAMES.map(
  (name) => TOOLS[name],
);

export function isToolName(value: string): value is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(value);
}
