/**
 * BELA — registry stub 7 tool (Sprint 0).
 *
 * Implementasi nyata (panggilan jaringan, penyimpanan, PDF, SMTP, kalender)
 * menyusul di Sprint 1. File ini hanya tipe + metadata deterministik; TIDAK
 * ada panggilan jaringan dan semua stub menolak eksekusi untuk sementara.
 */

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

export interface VisionExtractInput {
  evidenceId: string;
  kind: "screenshot_chat" | "bukti_transfer" | "mutasi" | "tautan";
  fileName: string;
  /** URL/objek storage internal (disetel pada Sprint 1). */
  sourceRef: string;
}

export interface VisionExtractOutput {
  evidenceId: string;
  fields: Record<string, { value: unknown; confidence: number }>;
  rawText?: string;
}

export interface RdapLookupInput {
  domain: string;
}

export interface RdapLookupOutput {
  domain: string;
  registeredAt: string | null;
  registrar: string | null;
  statuses: string[];
}

export interface WebriskLookupInput {
  url: string;
}

export interface WebriskLookupOutput {
  url: string;
  threatTypes: string[];
  verdict: "aman" | "berbahaya" | "tidak_diketahui";
}

export interface LaporanSearchInput {
  bank: string;
  accountNumber: string;
}

export interface LaporanSearchOutput {
  found: boolean;
  reportCount: number;
  lastReportedAt: string | null;
  synthetic: true;
}

export interface PdfRenderInput {
  incidentId: string;
  documentId: string;
  documentType: "form_iasc" | "surat_pengaduan_bank" | "aduan_cekrekening";
  templateData: Record<string, unknown>;
}

export interface PdfRenderOutput {
  documentId: string;
  fileName: string;
  sha256: string;
  byteLength: number;
}

export interface SmtpSendInput {
  incidentId: string;
  approvalId: string;
  documentIds: string[];
  to: string[];
  subject: string;
  body: string;
}

export interface SmtpSendOutput {
  toolCallId: string;
  channel: "email";
  messageId: string;
  sentAt: string;
}

export interface CalendarScheduleInput {
  incidentId: string;
  dueAt: string;
  title: string;
  note?: string;
}

export interface CalendarScheduleOutput {
  followupId: string;
  scheduledAt: string;
  status: "dijadwalkan";
}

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
   */
  status: "stub";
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
    "Ekstrak field terstruktur dari screenshot chat, bukti transfer, atau mutasi.",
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
    "Cari riwayat laporan sintetis untuk rekening tujuan di tabel laporan.",
  ),
  "pdf.render": stubTool<PdfRenderInput, PdfRenderOutput>(
    "pdf.render",
    "Render dokumen laporan siap unggah menjadi PDF dan hash SHA-256.",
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
