/**
 * BELA — helper dokumen orkestrator: route plan deterministik, snapshot
 * PDF, hash snapshot, dan subjek/body email default (sintetis).
 */

import { createHash } from "node:crypto";

import type { BankTarget, ReportDraft } from "../contracts/report";
import type {
  DocumentRecord,
  IncidentRecord,
  RoutePlanItem,
} from "../domain/types";
import { canonicalJson } from "../tools/canonical";
import { maskAccount } from "../tools/document-text";

export const IASC_LINK = "https://iasc.ojk.go.id/";

export function sha256Hex(data: string | Buffer | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function maskRekening(accountNumber: string | null | undefined): string {
  return maskAccount(accountNumber ?? null);
}

function bankLabel(bank: string | null | undefined): string {
  const b = bank?.trim();
  return b && b.length > 0 ? b : "Bank tidak diketahui";
}

function bankTargetsFromReport(report: ReportDraft): BankTarget[] {
  const value = report.incident.bankTargets.value;
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is BankTarget => typeof t === "object" && t !== null)
    .map((t) => ({
      bank: t.bank ?? null,
      accountNumber: t.accountNumber ?? null,
      accountHolder: t.accountHolder ?? null,
    }));
}

/** Route plan deterministik dari laporan (Form IASC per rekening, surat per bank, aduan). */
export function buildRoutePlan(report: ReportDraft): RoutePlanItem[] {
  const targets = bankTargetsFromReport(report);
  if (targets.length === 0) return [];
  const items: RoutePlanItem[] = [];
  const seenAccounts = new Set<string>();
  for (const t of targets) {
    const bank = bankLabel(t.bank);
    const account = t.accountNumber ?? "";
    const key = `${(t.bank ?? "").trim().toLowerCase()}|${account}`;
    if (seenAccounts.has(key)) continue;
    seenAccounts.add(key);
    const masked = maskRekening(account);
    items.push({
      docType: "form_iasc",
      judul: `Form IASC — Rekening ${bank} ${masked}`,
      rekeningTujuan: `${bank} ${masked}`,
      deepLinkIasc: IASC_LINK,
      selected: true,
    });
  }
  const seenBanks = new Set<string>();
  for (const t of targets) {
    const bank = bankLabel(t.bank);
    const key = (t.bank ?? "").trim().toLowerCase() || bank.toLowerCase();
    if (seenBanks.has(key)) continue;
    seenBanks.add(key);
    items.push({
      docType: "surat_bank",
      judul: `Surat Pengaduan Bank — ${bank}`,
      rekeningTujuan: bank,
      selected: true,
    });
  }
  if (targets.length > 0) {
    items.push({
      docType: "aduan_cekrekening",
      judul: "Aduan CekRekening",
      rekeningTujuan: items[0]?.rekeningTujuan,
      selected: true,
    });
  }
  return items;
}

export interface SnapshotExtra {
  approval?: { id: string; approvedAt: string; actorSession?: string };
  renderedAt?: string;
}

/** Cari target rekening yang cocok untuk sebuah route plan item. */
export function resolveTargetForRouteItem(
  record: IncidentRecord,
  item: RoutePlanItem,
): BankTarget | null {
  const targets = bankTargetsFromReport(record.reportDraft);
  if (targets.length === 0) return null;
  if (item.docType === "form_iasc") {
    const ref = item.rekeningTujuan ?? "";
    const match = targets.find((t) => {
      const masked = maskRekening(t.accountNumber);
      return ref.includes(masked) || (t.accountNumber && ref.includes(t.accountNumber));
    });
    return match ?? targets[0];
  }
  if (item.docType === "surat_bank") {
    const ref = item.rekeningTujuan ?? "";
    const match = targets.find((t) => {
      const bank = bankLabel(t.bank);
      return ref === bank || item.judul.endsWith(bank);
    });
    return match ?? targets[0];
  }
  return targets[0];
}

/** Bentuk `dataSnapshot` untuk pdf.render / ringkasan dari insiden + route item. */
export function buildPdfSnapshot(
  record: IncidentRecord,
  item: RoutePlanItem,
  extra: SnapshotExtra = {},
): Record<string, unknown> {
  const target = resolveTargetForRouteItem(record, item);
  const rekeningAsal =
    typeof record.meta.rekeningAsal === "string"
      ? record.meta.rekeningAsal
      : undefined;
  return {
    incidentId: record.id,
    caseId: record.caseId,
    createdAt: record.createdAt,
    report: { ...record.reportDraft, incidentStatus: record.status },
    routePlan: record.routePlan,
    temuan: record.temuan,
    consentAt: record.consentAt,
    documentTitle: item.judul,
    bankTarget: target ?? undefined,
    rekeningTujuan: item.rekeningTujuan,
    rekeningAsal,
    approval: extra.approval,
    renderedAt: extra.renderedAt,
  };
}

/** Hash snapshot kanonik yang diikat ke approval/dokumen (stabil lintas status). */
export function computeSnapshotHash(
  record: IncidentRecord,
  item: RoutePlanItem,
): string {
  const reportForHash = { ...record.reportDraft, incidentStatus: "menunggu" };
  return sha256Hex(
    canonicalJson({
      docType: item.docType,
      judul: item.judul,
      rekeningTujuan: item.rekeningTujuan ?? null,
      deepLinkIasc: item.deepLinkIasc ?? null,
      report: reportForHash,
      temuan: record.temuan,
    }),
  );
}

/** Cari dokumen DRAFT terbaru yang cocok dengan dokumen FINAL (docType/judul/version). */
export function findDraftForDocument(
  documents: DocumentRecord[],
  finalDoc: DocumentRecord,
): DocumentRecord | null {
  const drafts = documents
    .filter(
      (d) =>
        d.watermark === "DRAFT" &&
        d.docType === finalDoc.docType &&
        d.judul === finalDoc.judul,
    )
    .sort((a, b) => b.version - a.version || b.renderedAt.localeCompare(a.renderedAt));
  const sameVersion = drafts.find((d) => d.version === finalDoc.version);
  return sameVersion ?? drafts[0] ?? null;
}

export function shortIncidentId(id: string): string {
  const compact = id.replace(/-/g, "");
  return compact.slice(0, 8);
}

export function buildDefaultSubject(record: IncidentRecord): string {
  return `Pengaduan penipuan belanja online — Insiden ${shortIncidentId(record.id)}`;
}

export function buildDefaultEmailBody(
  record: IncidentRecord,
  docTitles: string[],
): string {
  const victimName =
    record.reportDraft.victim.name.value &&
    record.reportDraft.victim.name.value.trim()
      ? record.reportDraft.victim.name.value.trim()
      : "Pelapor";
  const victimPhone = record.reportDraft.victim.phone.value ?? "";
  const lines = [
    "Kepada Bank Penerima,",
    "",
    `Saya, ${victimName}${victimPhone ? ` (${victimPhone})` : ""}, melaporkan dugaan penipuan transaksi dengan ringkasan sebagai berikut.`,
    "",
    "Dokumen terlampir:",
    ...docTitles.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Mohon dilakukan pemeriksaan atas transaksi dan penahanan dana sesuai prosedur bank yang berlaku.",
    "",
    "Catatan: dokumen ini adalah draft untuk diperiksa korban dan dikirim melalui mode demo/sandbox BELA. BELA mempercepat dan melengkapi laporan; tidak menjamin hasil. Data bersifat sintetis/demo.",
  ];
  return lines.join("\n");
}
