/**
 * BELA — tipe view-model UI ruang insiden (UX-FLOW §10.4).
 * Diturunkan dari respons API / laporan ReportDraft v1.0. Tidak menyimpan
 * salinan field laporan terpisah: semua baris field diturunkan dari `laporan`.
 */

import type {
  ExtractedField,
  FieldOption,
  FieldSource,
  OpenQuestion,
  ReportDraft,
  ReportTimelineEntry,
  VerificationStatus,
  IncidentStatus,
} from "../contracts/report";
import type { ToolName } from "../contracts/tools";

export type FieldPath =
  | "victim.name"
  | "victim.phone"
  | "victim.email"
  | "counterparty.sellerName"
  | "counterparty.platform"
  | "incident.occurredAt"
  | "incident.lossAmount"
  | "incident.paymentMethod"
  | "incident.bankTargets[0].bank"
  | "incident.bankTargets[0].accountNumber"
  | "incident.bankTargets[0].accountHolder"
  | "incident.channel"
  | "incident.modus"
  | "incident.referenceNumber";

export type StatusInsiden = IncidentStatus;

export type SubStatus =
  | "menunggu_bukti"
  | "menunggu_jawaban"
  | "menunggu_persetujuan"
  | "terhenti"
  | "siap_dikirim"
  | "sedang_mengirim";

export type StatusFieldUI =
  | "belum_ada"
  | "perlu_dicek"
  | "konflik"
  | "terverifikasi"
  | "dikoreksi_manusia";

export type TingkatUI = "tinggi" | "sedang" | "rendah" | null;

export type FieldTipe =
  | "teks"
  | "nominal"
  | "rekening"
  | "tanggal"
  | "telepon"
  | "pilihan"
  | "url";

export type FieldGrup =
  | "pelapor"
  | "penjual"
  | "transaksi"
  | "rekening_tujuan"
  | "opsional";

export interface BarisField {
  path: FieldPath;
  label: string;
  grup: FieldGrup;
  tipe: FieldTipe;
  wajib: boolean;
  field: ExtractedField<unknown>;
  tingkat: TingkatUI;
  statusUI: StatusFieldUI;
  badgeKeyakinan: "terbaca_otomatis" | null;
  options?: FieldOption[];
}

export type JenisBuktiUI =
  | "screenshot_chat"
  | "bukti_transfer"
  | "mutasi"
  | "tautan"
  | "ktp"
  | "lainnya";

export type StatusBukti =
  | "mengunggah"
  | "diproses"
  | "selesai"
  | "gagal"
  | "duplikat";

export interface BuktiUI {
  id: string;
  kind: JenisBuktiUI;
  fileName: string | null;
  uploadedAt: string | null;
  ukuranByte: number;
  mime: string;
  statusUnggah: StatusBukti;
  thumbnailUrl: string | null;
  diblur: boolean;
  extractionMode?: string;
  ok?: boolean;
  lineCount?: number;
  duplikatDari?: string;
  error?: string;
}

export type StatusLangkah =
  | "menunggu"
  | "berjalan"
  | "selesai"
  | "sebagian"
  | "gagal"
  | "dilewati";

export type JenisEventAgen =
  | "unggah"
  | "langkah"
  | "tool"
  | "tanya"
  | "jawab"
  | "gerbang"
  | "kirim"
  | "galat";

export interface EventAgen {
  id: string;
  langkah: number;
  jenis: JenisEventAgen;
  judul: string;
  ringkasan: string;
  tool?: ToolName[];
  status: StatusLangkah;
  mulai: string | null;
  durasiMs: number | null;
  termasukWaktuTungguJawaban?: boolean;
  detail?: string;
}

export interface TemuanDomain {
  nilai: string;
  umurHari: number | null;
  status: "ok" | "tidak_tersedia";
  sumber: string;
  catatan?: string;
  modeUsed?: string;
  fallback?: boolean;
  warning?: string;
}

export interface TemuanWebRisk {
  tingkat: "tidak_ada_temuan" | "ada_temuan" | "tidak_tersedia";
  detail?: string;
  sumber: string;
  modeUsed?: string;
  fallback?: boolean;
  warning?: string;
}

export interface TemuanLaporanRekening {
  jumlahCocok: number | null;
  sumber: string;
  catatan: string;
  modeUsed?: string;
  fallback?: boolean;
  warning?: string;
}

export interface TemuanLawanTransaksi {
  domain?: TemuanDomain | null;
  webRisk?: TemuanWebRisk | null;
  laporanRekening?: TemuanLaporanRekening | null;
  statusRingkas: "lengkap" | "sebagian" | "gagal";
}

export type JenisPertanyaan = "pilihan" | "teks" | "angka" | "tanggal" | "unggah";
export type StatusPertanyaan = "terbuka" | "dijawab" | "dilewati" | "antrean";

export interface PertanyaanUI extends Omit<OpenQuestion, "options"> {
  options?: FieldOption[];
  jenis: JenisPertanyaan;
  langkahTerkait: number;
  status: StatusPertanyaan;
  jawaban: string | number | { buktiId: string } | null;
  dijawabPada: string | null;
}

export type DocType = "form_iasc" | "surat_bank" | "aduan_cekrekening" | "draft_lp";
export type StatusDokumen = "belum_ada" | "draft" | "siap" | "usang" | "final";

export interface DokumenUI {
  id: string;
  docType: DocType;
  judul: string;
  rekeningTujuan?: string;
  status: StatusDokumen;
  watermark: "DRAFT" | "FINAL";
  version: number;
  pratinjauUrl: string | null;
  pdfFinalUrl: string | null;
  pageCount: number | null;
  sha256: string | null;
  renderedAt: string | null;
  ringkasanTigaPoin: string[];
  teksWhatsapp: string | null;
  deepLinkIasc?: string;
  deepLinkCekrekening?: string;
  error?: string;
}

export interface GerbangUI {
  gerbang1: {
    totalFieldWajib: number;
    fieldSelesai: number;
    wajibKosong: string[];
    wajibKonflik: string[];
    pertanyaanTinggiTerbuka: number;
    lulus: boolean;
    sumber: "server" | "turunan";
  };
  gerbang2: {
    disetujui: boolean;
    pada: string | null;
    olehSesi: string | null;
    documentHashes: Array<{ dokumenId: string; version: number; sha256: string }>;
    factsSnapshotHash: string | null;
  };
}

export type StatusKirim = "belum" | "mengirim" | "terkirim" | "gagal";

export interface PengirimanUI {
  status: StatusKirim;
  emailBank: string | null;
  subjek: string | null;
  lampiran: string[];
  pesanId: string | null;
  dikirimPada: string | null;
  error: string | null;
  followUp: {
    dijadwalkan: boolean;
    pada: string | null;
    error?: string;
    channel?: "email_reminder" | "ics_download";
    icsUrl?: string | null;
    reminderEmailSent?: boolean;
    catatan?: string;
  };
}

export interface TimerUI {
  mulaiPada: string | null;
  berhentiPada: string | null;
  durasiMs: number | null;
  totalSampaiTerkirimMs: number | null;
  targetMs: number;
  /** Asal timestamp, untuk transparansi laporan/jujur. */
  sumber: "server" | "turunan" | "belum";
}

export interface InsidenUI {
  id: string;
  status: StatusInsiden;
  subStatus: SubStatus | null;
  laporan: ReportDraft;
  bukti: BuktiUI[];
  timelineAgen: EventAgen[];
  kronologi: ReportTimelineEntry[];
  temuan: TemuanLawanTransaksi | null;
  pertanyaan: PertanyaanUI[];
  dokumen: DokumenUI[];
  gerbang: GerbangUI;
  pengiriman: PengirimanUI;
  timer: TimerUI;
  consent: { diberikan: boolean; pada: string | null };
  modeDemoSintetis: boolean;
  privasi: { hapusOtomatisPada: string | null; bisaDihapusSekarang: boolean };
  factIds: Record<string, string>;
  /** Peta nilai mentah dari server untuk audit/error; bukan sumber field UI. */
  raw?: unknown;
}

export type { ExtractedField, FieldOption, FieldSource, OpenQuestion, ReportDraft, VerificationStatus };
