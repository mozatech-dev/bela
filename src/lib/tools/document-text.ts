/**
 * BELA — penyusun teks dokumen (Form IASC, Surat Pengaduan Bank, Aduan
 * CekRekening), ringkasan 3 poin, dan teks WhatsApp.
 *
 * Murni/deterministik: tidak ada I/O, tidak ada timestamp acak. Dipakai oleh
 * tool `pdf.render`, orkestrator, dan API ringkasan.
 */

import type {
  BankTarget,
  ReportDraft,
  ReportEvidence,
  ReportTimelineEntry,
} from "../contracts/report";
import type {
  DocumentType,
  DocumentWatermark,
} from "../contracts/tools";
import type { RoutePlanItem, Temuan } from "../domain/types";

/** Bentuk snapshot yang diharapkan oleh pdf.render (toleran terhadap variasi). */
export interface PdfRenderSnapshot {
  incidentId: string;
  caseId: string;
  createdAt: string;
  report: ReportDraft;
  routePlan?: RoutePlanItem[];
  temuan?: Temuan;
  approval?: { id: string; approvedAt: string; actorSession?: string };
  renderedAt?: string;
  documentTitle?: string;
  rekeningTujuan?: string;
  bankTarget?: BankTarget | string;
  rekeningAsal?: string;
  consentAt?: string;
  docsSummary?: unknown;
}

export const DRAFT_WATERMARK_LINE = "DRAF - BELUM DISETUJUI";
export const FINAL_WATERMARK_LINE = "FINAL - DISETUJUI";
export const COMMON_FOOTER =
  "BELA mempercepat dan melengkapi laporan; tidak menjamin hasil.";
export const DRAFT_FOOTER =
  "Dokumen draft untuk diperiksa korban. " + COMMON_FOOTER;
export const FINAL_FOOTER =
  "Dokumen final disetujui; draft untuk diperiksa korban sudah disetujui. " +
  COMMON_FOOTER;
export const IASC_DEEP_LINK = "https://iasc.ojk.go.id";
export const CEKREKENING_URL = "https://cekrekening.id";
export const MISSING = "[BELUM ADA]";
export const NOT_FOUND_LAPORAN =
  "Tidak ada laporan cocok di basis data demo sintetis.";

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

function fieldValue<T>(field: unknown): T | null {
  if (!isRecord(field)) return null;
  const v = field.value;
  return v === undefined || v === null ? null : (v as T);
}

function extractReport(snapshot: Record<string, unknown>): ReportDraft | null {
  const cand = snapshot.report ?? snapshot.reportDraft;
  if (isRecord(cand) && isRecord(cand.victim) && isRecord(cand.incident)) {
    return cand as unknown as ReportDraft;
  }
  if (
    snapshot.schemaVersion === "1.0" &&
    isRecord(snapshot.victim) &&
    isRecord(snapshot.incident)
  ) {
    return snapshot as unknown as ReportDraft;
  }
  return null;
}

function asBankTarget(value: unknown): BankTarget | null {
  if (typeof value === "string") {
    return parseRekeningString(value);
  }
  if (!isRecord(value)) return null;
  if (!("bank" in value || "accountNumber" in value || "accountHolder" in value)) {
    return null;
  }
  return {
    bank: nonEmpty(value.bank),
    accountNumber: nonEmpty(value.accountNumber),
    accountHolder: nonEmpty(value.accountHolder),
  };
}

function parseRekeningString(raw: string): BankTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const full = /^(.+?)[\s,:-]+(\d{5,})(.*)$/.exec(trimmed);
  if (full) {
    let holder = full[3].trim();
    holder = holder
      .replace(/^(a\.?n\.?|atas\s+nama)\s*[:.]?\s*/i, "")
      .trim();
    return {
      bank: full[1].trim() || null,
      accountNumber: full[2],
      accountHolder: holder || null,
    };
  }
  const masked = /^(.+?)[\s,:-]+([0-9•*]{4,})$/.exec(trimmed);
  if (masked) {
    return {
      bank: masked[1].trim() || null,
      accountNumber: masked[2],
      accountHolder: null,
    };
  }
  return { bank: trimmed, accountNumber: null, accountHolder: null };
}

export function formatRupiah(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return MISSING;
  const negative = amount < 0;
  const digits = String(Math.round(Math.abs(amount)));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}Rp${grouped}`;
}

export function maskAccount(accountNumber: string | null | undefined): string {
  if (!accountNumber) return MISSING;
  const d = accountNumber.replace(/\D+/g, "");
  if (d.length === 0) return accountNumber;
  if (d.length <= 4) return "••••";
  if (d.length <= 6) return `${d.slice(0, 2)}••••${d.slice(-2)}`;
  return `${d.slice(0, 4)}••••${d.slice(-3)}`;
}

export function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return MISSING;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const d = Number(dateOnly[3]);
    if (m >= 1 && m <= 12) {
      return `${d} ${MONTHS_ID[m - 1]} ${y}`;
    }
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const wib = new Date(parsed.getTime() + 7 * 60 * 60 * 1000);
  const hasTime = /T\d{2}:\d{2}/.test(iso);
  const base = `${wib.getUTCDate()} ${MONTHS_ID[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
  if (!hasTime) return base;
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${base}, ${hh}:${mm} WIB`;
}

export function paymentMethodLabel(method: string | null): string {
  if (!method) return MISSING;
  switch (method) {
    case "transfer_bank":
      return "Transfer bank";
    case "ewallet":
      return "E-wallet";
    case "qris":
      return "QRIS";
    default:
      return method;
  }
}

export function channelLabel(channel: string | null): string {
  if (!channel) return MISSING;
  switch (channel) {
    case "marketplace":
      return "Marketplace";
    case "whatsapp":
      return "WhatsApp";
    case "instagram":
      return "Instagram";
    case "facebook":
      return "Facebook";
    case "telegram":
      return "Telegram";
    case "lainnya":
      return "Lainnya";
    default:
      return channel;
  }
}

/** Ganti karakter non-ASCII umum agar aman untuk font standar PDF (Helvetica). */
export function asciiSafe(input: string): string {
  const mapped = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u2014|\u2013/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\u00D7/g, "x")
    .replace(/\u2192/g, "->")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/\u00A0/g, " ");
  let out = "";
  for (const ch of mapped) {
    const code = ch.codePointAt(0) ?? 32;
    if (ch === "\n" || ch === "\t") {
      out += ch;
    } else if (code >= 32 && code <= 126) {
      out += ch;
    } else {
      out += "?";
    }
  }
  return out;
}

export interface ResolvedSnapshot {
  incidentId: string;
  caseId: string;
  createdAt: string | null;
  renderedAt: string | null;
  report: ReportDraft | null;
  victim: { name: string | null; phone: string | null; email: string | null };
  incident: {
    occurredAt: string | null;
    channel: string | null;
    modus: string | null;
    lossAmount: number | null;
    paymentMethod: string | null;
    referenceNumber: string | null;
    bankTargets: BankTarget[];
  };
  counterparty: {
    sellerName: string | null;
    platform: string | null;
    domains: string[];
    urls: string[];
    phones: string[];
  };
  timeline: ReportTimelineEntry[];
  evidence: Array<{
    id: string;
    kind: string;
    fileName: string | null;
    ok?: boolean;
  }>;
  temuan?: Temuan;
  routePlan: RoutePlanItem[];
  approval: { id: string; approvedAt: string; actorSession?: string } | null;
  target: BankTarget | null;
  rekeningAsal: string | null;
  consentAt: string | null;
  documentTitle: string | null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v)).filter(Boolean);
}

export function resolvePdfSnapshot(
  rawSnapshot: Record<string, unknown>,
  fallbackIncidentId = "",
): ResolvedSnapshot {
  const snap = isRecord(rawSnapshot) ? rawSnapshot : {};
  const report = extractReport(snap);

  const victimRaw = report?.victim as unknown;
  const victimRec = isRecord(victimRaw) ? victimRaw : {};
  const incidentRaw = report?.incident as unknown;
  const incidentRec = isRecord(incidentRaw) ? incidentRaw : {};
  const cpRaw = report?.counterparty as unknown;
  const cpRec = isRecord(cpRaw) ? cpRaw : {};

  const bankTargets = (
    fieldValue<Array<Record<string, unknown>>>(incidentRec.bankTargets) ?? []
  )
    .filter(isRecord)
    .map((t) => ({
      bank: nonEmpty(t.bank),
      accountNumber: nonEmpty(t.accountNumber),
      accountHolder: nonEmpty(t.accountHolder),
    }));

  const routePlan = Array.isArray(snap.routePlan)
    ? (snap.routePlan as unknown[])
        .filter(isRecord)
        .map((item) => ({
          docType: item.docType as DocumentType,
          judul: String(item.judul ?? ""),
          rekeningTujuan:
            typeof item.rekeningTujuan === "string"
              ? item.rekeningTujuan
              : undefined,
          deepLinkIasc:
            typeof item.deepLinkIasc === "string"
              ? item.deepLinkIasc
              : undefined,
          selected: Boolean(item.selected),
        }))
    : [];

  const approvalRaw = snap.approval;
  const approval =
    isRecord(approvalRaw) && nonEmpty(approvalRaw.id)
      ? {
          id: String(approvalRaw.id),
          approvedAt:
            nonEmpty(approvalRaw.approvedAt) ??
            nonEmpty(approvalRaw.approved_at) ??
            "",
          actorSession: nonEmpty(approvalRaw.actorSession) ?? undefined,
        }
      : null;

  let target: BankTarget | null = null;
  if (snap.bankTarget !== undefined) {
    target = asBankTarget(snap.bankTarget);
  }
  if (!target) {
    const rek = nonEmpty(snap.rekeningTujuan);
    if (rek) target = parseRekeningString(rek);
  }
  if (!target) {
    const routeMatch = routePlan.find((r) => r.rekeningTujuan);
    if (routeMatch?.rekeningTujuan) {
      target = parseRekeningString(routeMatch.rekeningTujuan);
    }
  }
  if (!target) {
    const bank = nonEmpty(snap.bank);
    const accountNumber = nonEmpty(
      snap.accountNumber ?? snap.nomorRekening ?? snap.rekening,
    );
    if (bank || accountNumber || nonEmpty(snap.accountHolder)) {
      target = {
        bank,
        accountNumber,
        accountHolder: nonEmpty(snap.accountHolder),
      };
    }
  }
  if (!target && bankTargets.length > 0) {
    target = bankTargets[0];
  }

  const temuanRaw = snap.temuan;
  const temuan = isRecord(temuanRaw)
    ? (temuanRaw as unknown as Temuan)
    : undefined;

  const reportEvidence = Array.isArray(report?.evidence)
    ? report.evidence
    : [];
  const evidence = reportEvidence.map((e: ReportEvidence) => ({
    id: e.id,
    kind: e.kind,
    fileName: e.fileName,
    ok: e.ok,
  }));

  return {
    incidentId:
      nonEmpty(snap.incidentId) ??
      nonEmpty(report?.caseId) ??
      (fallbackIncidentId || MISSING),
    caseId:
      nonEmpty(snap.caseId) ?? nonEmpty(report?.caseId) ?? (fallbackIncidentId || MISSING),
    createdAt: nonEmpty(snap.createdAt) ?? nonEmpty(report?.createdAt) ?? null,
    renderedAt: nonEmpty(snap.renderedAt) ?? null,
    report,
    victim: {
      name: fieldValue<string>(victimRec.name),
      phone: fieldValue<string>(victimRec.phone),
      email: fieldValue<string>(victimRec.email),
    },
    incident: {
      occurredAt: fieldValue<string>(incidentRec.occurredAt),
      channel: fieldValue<string>(incidentRec.channel),
      modus: fieldValue<string>(incidentRec.modus),
      lossAmount: fieldValue<number>(incidentRec.lossAmount),
      paymentMethod: fieldValue<string>(incidentRec.paymentMethod),
      referenceNumber: fieldValue<string>(incidentRec.referenceNumber),
      bankTargets,
    },
    counterparty: {
      sellerName: fieldValue<string>(cpRec.sellerName),
      platform: fieldValue<string>(cpRec.platform),
      domains: stringArray(cpRec.domains),
      urls: stringArray(cpRec.urls),
      phones: stringArray(cpRec.phones),
    },
    timeline: Array.isArray(report?.timeline) ? report.timeline : [],
    evidence,
    temuan,
    routePlan,
    approval,
    target,
    rekeningAsal:
      nonEmpty(snap.rekeningAsal) ?? nonEmpty(snap.sourceAccount) ?? null,
    consentAt: nonEmpty(snap.consentAt) ?? null,
    documentTitle: nonEmpty(snap.documentTitle),
  };
}

export function buildDocumentTitle(
  docType: DocumentType,
  resolved: ResolvedSnapshot,
): string {
  if (resolved.documentTitle) return resolved.documentTitle;
  const bank = resolved.target?.bank ?? MISSING;
  const masked = maskAccount(resolved.target?.accountNumber);
  switch (docType) {
    case "form_iasc":
      return `Form IASC — Rekening ${bank} ${masked}`;
    case "surat_bank":
      return `Surat Pengaduan Bank — ${bank}`;
    case "aduan_cekrekening":
      return `Aduan CekRekening — Rekening ${bank} ${masked}`;
  }
}

function orMissing(value: string | null | undefined): string {
  return nonEmpty(value) ?? MISSING;
}

function timelineLines(timeline: ReportTimelineEntry[]): string[] {
  if (timeline.length === 0) return ["Belum ada kronologi tercatat."];
  return timeline.map((entry) => {
    const when = entry.at ? formatTanggal(entry.at) : "Waktu tidak diketahui";
    const label = orMissing(entry.label);
    const detail = nonEmpty(entry.detail) ?? "";
    return `- ${when}: ${label}${detail ? ` — ${detail}` : ""}`;
  });
}

function evidenceLines(evidence: ResolvedSnapshot["evidence"]): string[] {
  if (evidence.length === 0) return ["Belum ada bukti terlampir."];
  return evidence.map(
    (ev) =>
      `- ${ev.id}: ${ev.kind} — ${orMissing(ev.fileName)}${
        ev.ok === false ? " (gagal diekstrak)" : ""
      }`,
  );
}

function temuanLines(temuan: Temuan | undefined): string[] {
  if (!temuan) return ["Belum ada temuan tool."];
  const lines: string[] = [];
  if (temuan.domain) {
    const d = temuan.domain;
    lines.push(
      `- Domain ${d.nilai}: umur ${d.umurHari === null ? "tidak tersedia" : `${d.umurHari} hari`}, status ${d.status}, sumber ${d.sumber}${
        d.catatan ? ` (${d.catatan})` : ""
      }.`,
    );
  }
  if (temuan.webRisk) {
    const w = temuan.webRisk;
    lines.push(
      `- Web Risk: tingkat ${w.tingkat}, sumber ${w.sumber}${
        w.detail ? ` — ${w.detail}` : ""
      }.`,
    );
  }
  if (temuan.laporanRekening) {
    const l = temuan.laporanRekening;
    if (l.jumlahCocok === null || l.jumlahCocok === 0) {
      lines.push(`- Laporan rekening: ${NOT_FOUND_LAPORAN}`);
    } else {
      lines.push(
        `- Laporan rekening: ${l.jumlahCocok} laporan cocok, sumber ${l.sumber} (data demo sintetis).`,
      );
    }
    if (l.catatan) lines.push(`  Catatan: ${l.catatan}`);
  }
  if (lines.length === 0) lines.push("Belum ada temuan tool.");
  lines.push("Temuan adalah indikasi untuk membantu pemeriksaan, bukan putusan hukum.");
  return lines;
}

export interface DocumentTextSection {
  heading: string;
  lines: string[];
}

export interface DocumentTextContent {
  title: string;
  docType: DocumentType;
  watermark: DocumentWatermark;
  watermarkLine: string;
  approvalLine: string | null;
  footerLine: string;
  sections: DocumentTextSection[];
  text: string;
}

export interface DocumentTextExtras {
  approvalId?: string;
  approvedAt?: string;
  renderedAt?: string;
  version?: number;
}

export function buildDocumentContent(
  dataSnapshot: Record<string, unknown>,
  docType: DocumentType,
  watermark: DocumentWatermark,
  extras: DocumentTextExtras = {},
): DocumentTextContent {
  const resolved = resolvePdfSnapshot(dataSnapshot);
  const title = buildDocumentTitle(docType, resolved);
  const target = resolved.target;
  const bank = orMissing(target?.bank);
  const account = orMissing(target?.accountNumber);
  const holder = orMissing(target?.accountHolder);
  const masked = maskAccount(target?.accountNumber);

  const sections: DocumentTextSection[] = [];

  const commonIdentity: DocumentTextSection = {
    heading: "Identitas Pelapor",
    lines: [
      `Nama: ${orMissing(resolved.victim.name)}`,
      `Telepon: ${orMissing(resolved.victim.phone)}`,
      `Email: ${orMissing(resolved.victim.email)}`,
    ],
  };

  const commonIncident: DocumentTextSection = {
    heading: "Ringkasan Insiden",
    lines: [
      `Kanal: ${channelLabel(resolved.incident.channel)}`,
      `Modus: ${orMissing(resolved.incident.modus)}`,
      `Waktu kejadian: ${formatTanggal(resolved.incident.occurredAt)}`,
      `Nominal kerugian: ${formatRupiah(resolved.incident.lossAmount)}`,
      `Metode pembayaran: ${paymentMethodLabel(resolved.incident.paymentMethod)}`,
      `Nomor referensi: ${orMissing(resolved.incident.referenceNumber)}`,
      `Lawan transaksi: ${orMissing(resolved.counterparty.sellerName)}`,
      `Platform: ${orMissing(resolved.counterparty.platform)}`,
    ],
  };

  if (docType === "form_iasc") {
    sections.push(commonIdentity);
    sections.push(commonIncident);
    sections.push({
      heading: "Data Rekening Tujuan",
      lines: [
        `Bank: ${bank}`,
        `Nomor rekening: ${account}`,
        `Nama pemilik rekening: ${holder}`,
      ],
    });
    sections.push({
      heading: "Kronologi",
      lines: timelineLines(resolved.timeline),
    });
    sections.push({
      heading: "Daftar Bukti Terlampir",
      lines: evidenceLines(resolved.evidence),
    });
    sections.push({
      heading: "Temuan Lawan Transaksi (Indikatif)",
      lines: temuanLines(resolved.temuan),
    });
    sections.push({
      heading: "Pernyataan Kebenaran dan Persetujuan",
      lines: [
        "Saya menyatakan data di atas benar sesuai bukti yang saya unggah.",
        "Saya menyetujui pemrosesan data untuk penyusunan laporan ini.",
        resolved.consentAt
          ? `Persetujuan (consent) tercatat pada: ${formatTanggal(resolved.consentAt)}.`
          : "Persetujuan (consent) pelapor tercatat di sistem BELA.",
      ],
    });
    sections.push({
      heading: "Tautan Resmi dan Catatan Pengiriman",
      lines: [
        `Tautan resmi Form IASC: ${IASC_DEEP_LINK}`,
        "Label tautan resmi (bukan autofill); korban membuka dan mengirim sendiri.",
      ],
    });
  } else if (docType === "surat_bank") {
    sections.push({
      heading: "Tujuan Surat",
      lines: [
        `Kepada Bank Penerima: ${bank}`,
        "Catatan demo: data bank bersifat sintetis (DEMO) dan pengiriman hanya lewat mode sandbox/allowlist.",
      ],
    });
    sections.push(commonIdentity);
    sections.push({
      heading: "Kronologi",
      lines: timelineLines(resolved.timeline),
    });
    sections.push({
      heading: "Data Transaksi",
      lines: [
        `Waktu transaksi: ${formatTanggal(resolved.incident.occurredAt)}`,
        `Nominal: ${formatRupiah(resolved.incident.lossAmount)}`,
        `Rekening asal: ${orMissing(resolved.rekeningAsal)}`,
        `Rekening tujuan: ${bank} ${account} a.n ${holder}`,
        `Metode pembayaran: ${paymentMethodLabel(resolved.incident.paymentMethod)}`,
        `Nomor referensi: ${orMissing(resolved.incident.referenceNumber)}`,
      ],
    });
    sections.push({
      heading: "Permohonan",
      lines: [
        "Mohon dilakukan pemeriksaan atas transaksi di atas dan penahanan dana sesuai prosedur bank yang berlaku.",
      ],
    });
    sections.push({
      heading: "Lampiran Bukti",
      lines: evidenceLines(resolved.evidence),
    });
    sections.push({
      heading: "Catatan",
      lines: [
        "Dokumen ini bukan nasihat hukum / tidak menjamin hasil.",
        "Dokumen draft untuk diperiksa korban sebelum dikirim.",
      ],
    });
  } else {
    // aduan_cekrekening
    sections.push({
      heading: "Data Rekening Lawan",
      lines: [
        `Bank: ${bank}`,
        `Nomor rekening: ${account}`,
        `Nama pemilik: ${holder}`,
        `Nomor rekening tersamar: ${masked}`,
      ],
    });
    sections.push({
      heading: "Dugaan Modus",
      lines: [
        `Modus: ${orMissing(resolved.incident.modus)}`,
        `Kanal: ${channelLabel(resolved.incident.channel)}`,
        `Lawan transaksi: ${orMissing(resolved.counterparty.sellerName)}`,
        `Platform: ${orMissing(resolved.counterparty.platform)}`,
      ],
    });
    sections.push({
      heading: "Kronologi Singkat",
      lines: timelineLines(resolved.timeline),
    });
    sections.push({
      heading: "Temuan Laporan",
      lines: (() => {
        const lap = resolved.temuan?.laporanRekening;
        if (!lap || lap.jumlahCocok === null || lap.jumlahCocok === 0) {
          return [
            NOT_FOUND_LAPORAN,
            "Temuan adalah indikasi, bukan putusan hukum.",
          ];
        }
        return [
          `Jumlah laporan cocok: ${lap.jumlahCocok}`,
          `Sumber: ${lap.sumber} (basis data demo sintetis berlabel).`,
          lap.catatan ? `Catatan: ${lap.catatan}` : "Catatan: data sintetis.",
          "Temuan adalah indikasi, bukan putusan hukum.",
        ];
      })(),
    });
    sections.push({
      heading: "Tautan Resmi",
      lines: [
        `Tautan resmi CekRekening: ${CEKREKENING_URL}`,
        "Label tautan resmi; bukan pengiriman otomatis.",
      ],
    });
  }

  const watermarkLine =
    watermark === "DRAFT" ? DRAFT_WATERMARK_LINE : FINAL_WATERMARK_LINE;
  const approvalId = extras.approvalId ?? resolved.approval?.id ?? null;
  const approvedAt =
    extras.approvedAt ?? resolved.approval?.approvedAt ?? null;
  const approvalLine =
    watermark === "FINAL"
      ? `Approval: ${approvalId ?? MISSING} | Disetujui: ${
          approvedAt ? formatTanggal(approvedAt) : MISSING
        }`
      : null;
  const footerLine =
    watermark === "DRAFT"
      ? DRAFT_FOOTER
      : `${FINAL_FOOTER}${approvalLine ? ` ${approvalLine}.` : ""}`;

  const textParts: string[] = [title, watermarkLine];
  if (approvalLine) textParts.push(approvalLine);
  for (const section of sections) {
    textParts.push("", section.heading, ...section.lines);
  }
  textParts.push("", footerLine);
  const text = textParts.join("\n");

  return {
    title,
    docType,
    watermark,
    watermarkLine,
    approvalLine,
    footerLine,
    sections,
    text,
  };
}

export function documentText(
  dataSnapshot: Record<string, unknown>,
  docType: DocumentType,
  watermark: DocumentWatermark = "DRAFT",
  extras: DocumentTextExtras = {},
): string {
  return buildDocumentContent(dataSnapshot, docType, watermark, extras).text;
}

export interface DocumentSummary {
  judul: string;
  ringkasanTigaPoin: [string, string, string];
  teksWhatsapp: string;
  deepLinkIasc?: string;
}

export function buildRingkasanTigaPoin(
  docType: DocumentType,
  dataSnapshot: Record<string, unknown>,
): [string, string, string] {
  const resolved = resolvePdfSnapshot(dataSnapshot);
  const title = buildDocumentTitle(docType, resolved);
  const bank = orMissing(resolved.target?.bank);
  const holder = orMissing(resolved.target?.accountHolder);
  const masked = maskAccount(resolved.target?.accountNumber);
  const nominal = formatRupiah(resolved.incident.lossAmount);
  const waktu = formatTanggal(resolved.incident.occurredAt);

  let point1: string;
  let point3: string;
  if (docType === "form_iasc") {
    point1 = `${title}: laporan untuk rekening ${bank} ${masked} a.n ${holder}.`;
    point3 =
      "Draft untuk diperiksa korban; buka tautan resmi Form IASC sendiri dan kirim manual, bukan autofill.";
  } else if (docType === "surat_bank") {
    point1 = `${title}: permohonan pemeriksaan dan penahanan dana sesuai prosedur bank.`;
    point3 =
      "Draft untuk diperiksa korban; bukan nasihat hukum dan tidak menjamin hasil.";
  } else {
    const lap = resolved.temuan?.laporanRekening;
    point1 = `${title}: aduan indikasi rekening ${bank} ${masked} a.n ${holder}.`;
    point3 =
      !lap || lap.jumlahCocok === null || lap.jumlahCocok === 0
        ? `Draft untuk diperiksa korban; ${NOT_FOUND_LAPORAN}`
        : `Draft untuk diperiksa korban; ${lap.jumlahCocok} laporan cocok di basis data demo sintetis (indikasi, bukan putusan hukum).`;
  }

  const point2 = `Nominal ${nominal}, waktu ${waktu}, kanal ${channelLabel(
    resolved.incident.channel,
  )}, modus ${orMissing(resolved.incident.modus)}; lawan transaksi ${orMissing(
    resolved.counterparty.sellerName,
  )}; ${resolved.evidence.length} bukti terlampir.`;

  return [point1, point2, point3];
}

export function buildTeksWhatsapp(
  docType: DocumentType,
  dataSnapshot: Record<string, unknown>,
): string {
  const resolved = resolvePdfSnapshot(dataSnapshot);
  const title = buildDocumentTitle(docType, resolved);
  const bank = orMissing(resolved.target?.bank);
  const holder = orMissing(resolved.target?.accountHolder);
  const masked = maskAccount(resolved.target?.accountNumber);
  const nominal = formatRupiah(resolved.incident.lossAmount);
  const waktu = formatTanggal(resolved.incident.occurredAt);
  const lines = [
    "Draft untuk diperiksa - BELA (data sintetis/demo)",
    title,
    `Pelapor: ${orMissing(resolved.victim.name)} (${orMissing(resolved.victim.phone)})`,
    `Rekening tujuan: ${bank} ${masked} a.n ${holder}`,
    `Nominal: ${nominal}`,
    `Waktu kejadian: ${waktu}`,
    `Kanal: ${channelLabel(resolved.incident.channel)} | Modus: ${orMissing(resolved.incident.modus)}`,
    `Lawan transaksi: ${orMissing(resolved.counterparty.sellerName)} (${orMissing(resolved.counterparty.platform)})`,
    `Bukti terlampir: ${resolved.evidence.length}`,
  ];
  if (docType === "form_iasc") {
    lines.push(`Tautan resmi Form IASC: ${IASC_DEEP_LINK} (dibuka dan dikirim sendiri oleh pelapor).`);
  } else if (docType === "aduan_cekrekening") {
    lines.push(`Tautan resmi CekRekening: ${CEKREKENING_URL} (label tautan resmi, bukan pengiriman otomatis).`);
  }
  lines.push(
    "Temuan adalah indikasi untuk membantu pemeriksaan, bukan putusan hukum.",
    "BELA mempercepat dan melengkapi laporan; tidak menjamin hasil.",
  );
  return lines.join("\n");
}

export function buildDocumentSummary(
  docType: DocumentType,
  dataSnapshot: Record<string, unknown>,
): DocumentSummary {
  const resolved = resolvePdfSnapshot(dataSnapshot);
  return {
    judul: buildDocumentTitle(docType, resolved),
    ringkasanTigaPoin: buildRingkasanTigaPoin(docType, dataSnapshot),
    teksWhatsapp: buildTeksWhatsapp(docType, dataSnapshot),
    ...(docType === "form_iasc"
      ? { deepLinkIasc: IASC_DEEP_LINK }
      : {}),
  };
}
