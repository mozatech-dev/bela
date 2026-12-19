/**
 * BELA — pemetaan ReportDraft v1.0 ke baris field UI (UX-FLOW §10.2–§10.3,
 * EXTRACTION-CONTRACT §3.5–§3.6).
 *
 * Aturan mengikat:
 *   - `belum_diverifikasi` SELALU -> `perlu_dicek` untuk semua confidence.
 *   - `terverifikasi` HANYA dari `terkonfirmasi` (ditulis backend setelah Gerbang 1).
 *   - Tinggi >= 0.85 · Sedang 0.70–0.84 · Rendah < 0.70.
 */

import type {
  BankTarget,
  ExtractedField,
  FieldOption,
  FieldSource,
  QuestionPriority,
  ReportDraft,
  VerificationStatus,
} from "../contracts/report";
import type {
  FieldGrup,
  FieldPath,
  FieldTipe,
  JenisPertanyaan,
  OpenQuestion,
  StatusFieldUI,
  TingkatUI,
  BarisField,
} from "./types";
import {
  formatRupiah,
  formatTanggalWaktu,
  maskRekening,
  maskTelepon,
  persenKeyakinan,
} from "./format";

export const AMBANG_TINGGI = 0.85;
export const AMBANG_SEDANG = 0.7;

export const REQUIRED_PATHS: readonly FieldPath[] = [
  "victim.name",
  "victim.phone",
  "counterparty.sellerName",
  "incident.occurredAt",
  "incident.lossAmount",
  "incident.paymentMethod",
  "incident.bankTargets[0].bank",
  "incident.bankTargets[0].accountNumber",
  "incident.bankTargets[0].accountHolder",
];

export interface PilihanDef {
  value: string;
  label: string;
}

export const OPSI_PAYMENT_METHOD: readonly PilihanDef[] = [
  { value: "transfer_bank", label: "Transfer bank" },
  { value: "ewallet", label: "E-wallet" },
  { value: "qris", label: "QRIS" },
];

export const OPSI_CHANNEL: readonly PilihanDef[] = [
  { value: "marketplace", label: "Marketplace" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "telegram", label: "Telegram" },
  { value: "lainnya", label: "Lainnya" },
];

export interface FieldDef {
  path: FieldPath;
  label: string;
  grup: FieldGrup;
  tipe: FieldTipe;
  wajib: boolean;
  pilihan?: readonly PilihanDef[];
}

export const FIELD_DEFS: readonly FieldDef[] = [
  { path: "victim.name", label: "Nama pelapor", grup: "pelapor", tipe: "teks", wajib: true },
  { path: "victim.phone", label: "Nomor telepon pelapor", grup: "pelapor", tipe: "telepon", wajib: true },
  { path: "victim.email", label: "Email pelapor", grup: "pelapor", tipe: "teks", wajib: false },
  { path: "counterparty.sellerName", label: "Nama penjual/akun", grup: "penjual", tipe: "teks", wajib: true },
  { path: "counterparty.platform", label: "Platform", grup: "penjual", tipe: "teks", wajib: false },
  { path: "incident.occurredAt", label: "Tanggal & jam kejadian", grup: "transaksi", tipe: "tanggal", wajib: true },
  { path: "incident.lossAmount", label: "Nominal kerugian", grup: "transaksi", tipe: "nominal", wajib: true },
  {
    path: "incident.paymentMethod",
    label: "Metode pembayaran",
    grup: "transaksi",
    tipe: "pilihan",
    wajib: true,
    pilihan: OPSI_PAYMENT_METHOD,
  },
  {
    path: "incident.channel",
    label: "Kanal penipuan",
    grup: "transaksi",
    tipe: "pilihan",
    wajib: false,
    pilihan: OPSI_CHANNEL,
  },
  { path: "incident.modus", label: "Modus yang dilaporkan", grup: "transaksi", tipe: "teks", wajib: false },
  { path: "incident.referenceNumber", label: "Nomor referensi transaksi", grup: "transaksi", tipe: "teks", wajib: false },
  { path: "incident.bankTargets[0].bank", label: "Bank tujuan", grup: "rekening_tujuan", tipe: "teks", wajib: true },
  {
    path: "incident.bankTargets[0].accountNumber",
    label: "Nomor rekening tujuan",
    grup: "rekening_tujuan",
    tipe: "rekening",
    wajib: true,
  },
  {
    path: "incident.bankTargets[0].accountHolder",
    label: "Nama pemilik rekening",
    grup: "rekening_tujuan",
    tipe: "teks",
    wajib: true,
  },
];

const FIELD_DEF_MAP = new Map<string, FieldDef>(FIELD_DEFS.map((d) => [d.path, d]));

export function getFieldDef(path: string): FieldDef | undefined {
  return FIELD_DEF_MAP.get(path);
}

export function labelField(path: string): string {
  return FIELD_DEF_MAP.get(path)?.label ?? path;
}

export const GRUP_LABELS: Record<FieldGrup, string> = {
  pelapor: "Pelapor",
  penjual: "Penjual / lawan transaksi",
  transaksi: "Transaksi",
  rekening_tujuan: "Rekening tujuan",
  opsional: "Opsional",
};

export const GRUP_URUTAN: readonly FieldGrup[] = [
  "pelapor",
  "penjual",
  "transaksi",
  "rekening_tujuan",
  "opsional",
];

/** Pemetaan status verifikasi kontrak -> status UI (EXTRACTION-CONTRACT §3.6). */
export function petakanStatusVerifikasi(verification: VerificationStatus): StatusFieldUI {
  switch (verification) {
    case "belum_ada":
      return "belum_ada";
    case "belum_diverifikasi":
      return "perlu_dicek";
    case "terkonfirmasi":
      return "terverifikasi";
    case "dikoreksi":
      return "dikoreksi_manusia";
    case "konflik":
      return "konflik";
    default:
      return "perlu_dicek";
  }
}

/** Label tingkat keyakinan dari confidence mentah (mengikat). */
export function tingkatDariConfidence(confidence: number): "tinggi" | "sedang" | "rendah" {
  if (!Number.isFinite(confidence)) return "rendah";
  if (confidence >= AMBANG_TINGGI) return "tinggi";
  if (confidence >= AMBANG_SEDANG) return "sedang";
  return "rendah";
}

/** Tingkat untuk baris field; null untuk belum_ada/konflik/tanpa nilai. */
export function tingkatField(field: ExtractedField<unknown>): TingkatUI {
  if (field.verification === "belum_ada" || field.verification === "konflik") return null;
  if (field.value === null || field.value === undefined) return null;
  return tingkatDariConfidence(field.confidence);
}

export const LABEL_TINGKAT: Record<"tinggi" | "sedang" | "rendah", string> = {
  tinggi: "Tinggi",
  sedang: "Sedang",
  rendah: "Rendah",
};

export function labelKeyakinan(confidence: number): string {
  return `Keyakinan ${persenKeyakinan(confidence)}% (${LABEL_TINGKAT[tingkatDariConfidence(confidence)]})`;
}

export function labelStatusField(statusUI: StatusFieldUI, tingkat: TingkatUI): string {
  switch (statusUI) {
    case "belum_ada":
      return "Belum ada";
    case "perlu_dicek":
      return tingkat === "rendah" ? "Perlu dikonfirmasi" : "Perlu dicek";
    case "konflik":
      return "Perlu Anda pilih";
    case "terverifikasi":
      return "Sudah Anda konfirmasi";
    case "dikoreksi_manusia":
      return "Anda koreksi";
    default:
      return "Perlu dicek";
  }
}

export const LABEL_SUMBER: Record<FieldSource, string> = {
  screenshot_chat: "Screenshot chat",
  bukti_transfer: "Bukti transfer",
  mutasi: "Mutasi rekening",
  user_input: "Isian Anda",
};

export function labelSumber(source: FieldSource | null | undefined): string {
  if (!source) return "Tanpa sumber bukti";
  return LABEL_SUMBER[source] ?? source;
}

export const LABEL_JENIS_BUKTI: Record<string, string> = {
  screenshot_chat: "Screenshot chat",
  bukti_transfer: "Bukti transfer",
  mutasi: "Mutasi rekening",
  tautan: "Tautan",
  ktp: "KTP",
  lainnya: "Bukti lain",
};

export const LABEL_PRIORITAS: Record<QuestionPriority, string> = {
  tinggi: "Wajib dijawab",
  sedang: "Disarankan",
  rendah: "Opsional",
};

const PARSER_PATHS = new Set<string>([
  "incident.lossAmount",
  "incident.occurredAt",
  "incident.bankTargets[0].bank",
  "incident.bankTargets[0].accountNumber",
  "victim.phone",
  "incident.referenceNumber",
]);

function fieldKosong<T>(options?: T): ExtractedField<T> {
  return {
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_ada",
    ...(options !== undefined ? { options: options as never } : {}),
  };
}

function tampakKonflik(field: ExtractedField<unknown>): boolean {
  return field.verification === "konflik";
}

/**
 * Ambil ExtractedField untuk sebuah path dari ReportDraft.
 * Untuk subfield bankTargets[0].*, diturunkan dari elemen pertama
 * `incident.bankTargets` (atau dari `options` saat konflik).
 */
export function ambilField(draft: ReportDraft, path: FieldPath): ExtractedField<unknown> {
  if (path.startsWith("incident.bankTargets[0].")) {
    const prop = path.slice("incident.bankTargets[0].".length) as keyof BankTarget;
    const parent = draft.incident.bankTargets;
    if (tampakKonflik(parent)) {
      const opts: unknown[] = Array.isArray(parent.options) ? parent.options : [];
      const mapped = opts
        .map((o) => {
          if (o && typeof o === "object" && !Array.isArray(o)) {
            const t = o as unknown as Record<string, unknown>;
            return t[prop];
          }
          return undefined;
        })
        .filter((v) => v !== undefined && v !== null);
      return {
        value: null,
        raw: parent.raw,
        confidence: 0,
        source: parent.source,
        evidenceId: parent.evidenceId,
        evidenceIds: parent.evidenceIds ?? [],
        verification: "konflik",
        warning: parent.warning,
        note: parent.note,
        options: mapped as FieldOption[],
      };
    }
    const targets = Array.isArray(parent.value) ? parent.value : null;
    const target = targets && targets.length > 0 ? targets[0] : null;
    const sub = target ? target[prop] : null;
    if (sub === null || sub === undefined) return fieldKosong();
    const verification: VerificationStatus =
      parent.verification === "belum_ada" ? "belum_diverifikasi" : parent.verification;
    return {
      value: sub,
      raw: parent.raw,
      confidence: parent.confidence,
      source: parent.source,
      evidenceId: parent.evidenceId,
      evidenceIds: parent.evidenceIds ?? [],
      verification,
      warning: parent.warning,
      note: parent.note,
    };
  }

  switch (path) {
    case "victim.name":
      return draft.victim.name;
    case "victim.phone":
      return draft.victim.phone;
    case "victim.email":
      return draft.victim.email;
    case "counterparty.sellerName":
      return draft.counterparty.sellerName;
    case "counterparty.platform":
      return draft.counterparty.platform;
    case "incident.occurredAt":
      return draft.incident.occurredAt;
    case "incident.lossAmount":
      return draft.incident.lossAmount;
    case "incident.paymentMethod":
      return draft.incident.paymentMethod;
    case "incident.channel":
      return draft.incident.channel;
    case "incident.modus":
      return draft.incident.modus;
    case "incident.referenceNumber":
      return draft.incident.referenceNumber;
    default:
      return fieldKosong();
  }
}

export function buatBarisField(draft: ReportDraft, def: FieldDef): BarisField {
  const field = ambilField(draft, def.path);
  const statusUI = petakanStatusVerifikasi(field.verification);
  const tingkat = tingkatField(field);
  const parserBadge =
    field.verification === "belum_diverifikasi" &&
    PARSER_PATHS.has(def.path) &&
    field.confidence >= AMBANG_TINGGI
      ? "terbaca_otomatis"
      : null;
  return {
    path: def.path as FieldPath,
    label: def.label,
    grup: def.grup,
    tipe: def.tipe,
    wajib: def.wajib,
    field,
    tingkat,
    statusUI,
    badgeKeyakinan: parserBadge,
    options: field.options,
  };
}

/** Semua baris field untuk layar review, urut sesuai FIELD_DEFS. */
export function buildFieldRows(draft: ReportDraft): BarisField[] {
  return FIELD_DEFS.map((def) => buatBarisField(draft, def));
}

export function barisPerGrup(rows: BarisField[]): Array<{ grup: FieldGrup; label: string; rows: BarisField[] }> {
  return GRUP_URUTAN.map((grup) => ({
    grup,
    label: GRUP_LABELS[grup],
    rows: rows.filter((r) => r.grup === grup),
  })).filter((g) => g.rows.length > 0);
}

export function labelPilihan(options: readonly PilihanDef[], value: unknown): string | null {
  if (typeof value !== "string") return null;
  return options.find((o) => o.value === value)?.label ?? null;
}

export function optionFieldLabel(path: string, tipe: FieldTipe, option: FieldOption): string {
  if (option && typeof option === "object" && !Array.isArray(option)) {
    const t = option as BankTarget;
    const bank = t.bank ?? "Bank belum jelas";
    const rek = t.accountNumber ? maskRekening(t.accountNumber) : "rekening belum jelas";
    const holder = t.accountHolder ? ` a.n ${t.accountHolder}` : "";
    return `${bank} ${rek}${holder}`;
  }
  if (tipe === "nominal" && typeof option === "number") return formatRupiah(option);
  if (tipe === "rekening") return maskRekening(String(option));
  if (path === "incident.paymentMethod") {
    return labelPilihan(OPSI_PAYMENT_METHOD, option) ?? String(option);
  }
  if (path === "incident.channel") {
    return labelPilihan(OPSI_CHANNEL, option) ?? String(option);
  }
  return String(option);
}

/** Format nilai field untuk tampilan (termask untuk rekening/telepon). */
export function formatNilaiField(path: string, tipe: FieldTipe, value: unknown): string {
  if (value === null || value === undefined) return "—";
  switch (tipe) {
    case "nominal":
      return typeof value === "number" ? formatRupiah(value) : formatRupiah(Number(value));
    case "rekening":
      return maskRekening(String(value));
    case "telepon":
      return maskTelepon(String(value));
    case "tanggal":
      return formatTanggalWaktu(String(value));
    case "pilihan": {
      if (path === "incident.paymentMethod") {
        return labelPilihan(OPSI_PAYMENT_METHOD, value) ?? String(value);
      }
      if (path === "incident.channel") {
        return labelPilihan(OPSI_CHANNEL, value) ?? String(value);
      }
      return String(value);
    }
    default:
      if (typeof value === "object") {
        return JSON.stringify(value);
      }
      return String(value);
  }
}

/** Nilai teks untuk input edit (tanpa masking, bukan format tampilan). */
export function nilaiMentahUntukEdit(path: string, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (path === "incident.lossAmount") {
    return typeof value === "number" ? String(value) : String(value).replace(/[^\d]/g, "");
  }
  if (path === "incident.bankTargets[0].accountNumber") {
    return String(value).replace(/\D/g, "");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function jenisPertanyaan(q: OpenQuestion): JenisPertanyaan {
  const explicit = (q as { jenis?: string }).jenis;
  if (
    explicit === "pilihan" ||
    explicit === "teks" ||
    explicit === "angka" ||
    explicit === "tanggal" ||
    explicit === "unggah"
  ) {
    return explicit;
  }
  if (Array.isArray(q.options) && q.options.length > 0) return "pilihan";
  const field = String(q.field ?? "");
  if (field === "incident.lossAmount") return "angka";
  if (field === "incident.occurredAt") return "tanggal";
  if (/bukti|evidence|file|unggah/i.test(field) || /unggah bukti|bukti transfer/i.test(q.question ?? "")) {
    return "unggah";
  }
  return "teks";
}

export function langkahTerkaitField(field: string | null | undefined): number {
  const f = String(field ?? "");
  if (f.startsWith("incident.bankTargets") || f === "incident.paymentMethod") return 1;
  if (f.startsWith("counterparty.domains") || f.startsWith("counterparty.urls") || f.startsWith("counterparty.phones")) {
    return 3;
  }
  return 2;
}

/** Label pilihan untuk pertanyaan (termasuk opsi cepat Tidak tahu/Tidak yakin). */
export function opsiPertanyaan(q: OpenQuestion): Array<{ label: string; value: FieldOption }> {
  const raw = (q.options ?? []).map((o) => ({
    label: optionFieldLabel(q.field, tipeUntukPath(q.field), o),
    value: o,
  }));
  for (const cepat of ["Tidak tahu", "Tidak yakin"]) {
    const sudahAda = raw.some(
      (o) => o.label.toLowerCase() === cepat.toLowerCase() || o.value === cepat,
    );
    if (!sudahAda) raw.push({ label: cepat, value: cepat });
  }
  return raw;
}

export function tipeUntukPath(path: string): FieldTipe {
  const def = FIELD_DEF_MAP.get(path);
  if (def) return def.tipe;
  if (path === "incident.bankTargets") return "teks";
  if (path === "incident.bankTargets[0].accountNumber") return "rekening";
  return "teks";
}
