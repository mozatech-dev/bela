/**
 * BELA — pemilihan field per bukti dari baris teks (vision/OCR).
 *
 * Mengubah baris terlihat menjadi `VisionExtractedField[]` sesuai kontrak
 * ReportDraft v1.0. Satu bukti bisa menghasilkan beberapa field; konflik
 * intra-bukti ditandai `verification: "konflik"` + `options` (value null).
 */

import type {
  BankTarget,
  FieldOption,
  FieldSource,
  ReportFieldValue,
} from "../contracts/report";
import type { VisionExtractedField } from "../contracts/tools";
import { mapChannel, parseAccounts, parseDates, parseLinks, parseNominals, parsePaymentMethod, parsePhones, parseReferences, parseSellerAndPlatform, parseTimes, type AccountCandidate, type BankCandidate, type EvidenceLine } from "./parsers";

export interface CounterpartyEvidenceMeta {
  urls: string[];
  domains: string[];
  phones: string[];
}

export interface PerEvidenceExtraction {
  fields: VisionExtractedField[];
  warnings: string[];
  counterparty: CounterpartyEvidenceMeta;
}

export interface FieldInput {
  path: string;
  value: ReportFieldValue;
  raw: string | null;
  confidence: number;
  source: FieldSource | null;
  evidenceId: string | null;
  evidenceIds: string[];
  warning?: string;
  note?: string;
  options?: FieldOption[];
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function emptyField(path: string): VisionExtractedField {
  return {
    path,
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "belum_ada",
  };
}

function makeField(path: string, input: Omit<FieldInput, "path">): VisionExtractedField {
  const evIds = input.evidenceIds.filter((id) => id.length > 0);
  const field: VisionExtractedField = {
    path,
    value: input.value,
    raw: input.raw,
    confidence: round2(input.confidence),
    source: input.source,
    evidenceId: evIds[0] ?? input.evidenceId,
    evidenceIds: evIds,
    verification: "belum_diverifikasi",
  };
  if (input.warning) field.warning = input.warning;
  if (input.note) field.note = input.note;
  return field;
}

export function makeConflictField(
  path: string,
  options: FieldOption[],
  warning: string,
): VisionExtractedField {
  return {
    path,
    value: null,
    raw: null,
    confidence: 0,
    source: null,
    evidenceId: null,
    evidenceIds: [],
    verification: "konflik",
    warning,
    options,
  };
}

function valueKey(value: string | number): string {
  return `${typeof value}:${String(value)}`;
}

function bestByValue<T extends { value: string | number; confidence: number }>(
  candidates: T[],
): T[] {
  const best = new Map<string, T>();
  for (const c of candidates) {
    const key = valueKey(c.value);
    const prev = best.get(key);
    if (!prev || c.confidence > prev.confidence) best.set(key, c);
  }
  return [...best.values()].sort(
    (a, b) => b.confidence - a.confidence || String(a.value).localeCompare(String(b.value)),
  );
}

export function extractFieldsFromLines(
  lines: EvidenceLine[],
  referenceDate: Date | null = null,
): PerEvidenceExtraction {
  const fields: VisionExtractedField[] = [];
  const warnings: string[] = [];

  // --- lossAmount ---------------------------------------------------------
  const { valid: nominalValid, ambiguous: nominalAmb } = parseNominals(lines);
  if (nominalValid.length > 0) {
    const groups = bestByValue(nominalValid);
    const transaksi = groups.filter((c) => c.context === "transaksi");
    let chosen: (typeof groups)[number] | null = null;
    if (groups.length === 1) {
      chosen = groups[0];
    } else if (transaksi.length === 1) {
      chosen = transaksi[0];
      const others = groups.filter((c) => c.value !== chosen!.value);
      warnings.push(
        "nominal lain diabaikan karena konteks harga/saldo: " +
          others.map((c) => `${c.value} (${c.raw})`).join(", "),
      );
    } else if (transaksi.length > 1) {
      fields.push(
        makeConflictField(
          "incident.lossAmount",
          transaksi.map((c) => c.value),
          "beberapa nominal transaksi berbeda ditemukan",
        ),
      );
    } else {
      chosen = groups[0];
    }
    if (chosen) {
      fields.push(
        makeField("incident.lossAmount", {
          value: chosen.value,
          raw: chosen.raw,
          confidence: chosen.confidence,
          source: chosen.source,
          evidenceId: chosen.evidenceId,
          evidenceIds: [chosen.evidenceId],
          warning: chosen.warning,
        }),
      );
      if (chosen.context === "penawaran") {
        warnings.push(`nominal ${chosen.raw} berasal dari konteks penawaran harga`);
      }
    }
  } else if (nominalAmb.length > 0) {
    const amb = nominalAmb[0];
    warnings.push(`nominal ambigu diabaikan: ${amb.raw} (${amb.reason})`);
  }

  // --- bankTargets --------------------------------------------------------
  const { accounts, banks, warnings: accWarnings } = parseAccounts(lines);
  warnings.push(...accWarnings);
  const targetAccounts = accounts.filter((a) => a.role === "tujuan");
  const otherAccounts = accounts.filter((a) => a.role !== "tujuan");
  const pool: AccountCandidate[] =
    targetAccounts.length > 0
      ? targetAccounts
      : otherAccounts.filter((a) => a.role === "tidak_diketahui");
  const bankGroups = bestByValue<BankCandidate>(banks);
  const explicitBank = bankGroups.length === 1 ? bankGroups[0] : null;

  if (pool.length > 0) {
    // dedupe per accountNumber, urutan pertama dipertahankan
    const byNumber = new Map<string, AccountCandidate[]>();
    const order: string[] = [];
    for (const acc of pool) {
      if (!byNumber.has(acc.value)) {
        byNumber.set(acc.value, []);
        order.push(acc.value);
      }
      byNumber.get(acc.value)!.push(acc);
    }

    const targets: BankTarget[] = [];
    let conflictOptions: FieldOption[] | null = null;
    let conflictWarning = "";
    const evidenceIds: string[] = [];
    const linesUsed: string[] = [];
    let minConf = 1;

    for (const number of order) {
      const group = byNumber.get(number)!;
      const sorted = [...group].sort((a, b) => b.confidence - a.confidence);
      const acc = sorted[0];
      const holders = sorted
        .map((c) => c.pemilik)
        .filter((p): p is string => Boolean(p));
      const uniqueHolders = [...new Set(holders)];
      if (uniqueHolders.length > 1) {
        conflictOptions = group.map((c) => ({
          bank: c.bank,
          accountNumber: c.value,
          accountHolder: c.pemilik,
        }));
        conflictWarning = "nama pemilik rekening berbeda untuk nomor yang sama";
        break;
      }
      const holder = uniqueHolders[0] ?? null;
      let bank: string | null = acc.bank;
      if (!bank && explicitBank) bank = explicitBank.value;
      if (explicitBank && acc.bank && explicitBank.value !== acc.bank) {
        conflictOptions = group.map((c) => ({
          bank: c.bank,
          accountNumber: c.value,
          accountHolder: c.pemilik,
        }));
        conflictWarning = "bank dari rekening dan bank tujuan berbeda";
        break;
      }
      targets.push({ bank, accountNumber: acc.value, accountHolder: holder });
      if (!evidenceIds.includes(acc.evidenceId)) evidenceIds.push(acc.evidenceId);
      if (!linesUsed.includes(acc.line)) linesUsed.push(acc.line);
      minConf = Math.min(minConf, acc.confidence);
    }

    if (conflictOptions) {
      fields.push(
        makeConflictField("incident.bankTargets", conflictOptions, conflictWarning),
      );
    } else if (targets.length > 0) {
      fields.push(
        makeField("incident.bankTargets", {
          value: targets,
          raw: linesUsed.join(" | "),
          confidence: minConf,
          source: sortedSource(pool),
          evidenceId: evidenceIds[0] ?? pool[0].evidenceId,
          evidenceIds,
          note: "setiap rekening tujuan unik menjadi satu Form IASC",
        }),
      );
    }
  }
  const selfAccounts = otherAccounts.filter((a) => a.role === "sendiri");
  if (selfAccounts.length > 0 && targetAccounts.length > 0) {
    const own = [...new Set(selfAccounts.map((c) => c.value))].sort();
    warnings.push(`rekening pengirim/pribadi diabaikan sebagai tujuan: ${own.join(", ")}`);
  }

  // --- occurredAt (tanggal + waktu) --------------------------------------
  const { valid: dates, ambiguous: dateAmb } = parseDates(lines, referenceDate);
  const explicitDates = dates.filter((d) => !d.relative);
  const relativeDates = dates.filter((d) => d.relative);
  let chosenDate: (typeof dates)[number] | null = null;
  let dateConflict = false;
  if (explicitDates.length > 0) {
    const groups = bestByValue(explicitDates);
    if (groups.length === 1) {
      chosenDate = groups[0];
    } else {
      dateConflict = true;
      fields.push(
        makeConflictField(
          "incident.occurredAt",
          groups.map((g) => g.value),
          "beberapa tanggal eksplisit berbeda ditemukan",
        ),
      );
    }
    if (chosenDate && relativeDates.length > 0) {
      const diff = relativeDates.filter((r) => r.value !== chosenDate!.value);
      if (diff.length > 0) {
        warnings.push(
          `tanggal relatif ${diff[0].raw} (${diff[0].value}) berbeda dari tanggal eksplisit ${chosenDate.value}; tanggal eksplisit dipakai`,
        );
      }
    }
  } else if (relativeDates.length > 0) {
    const groups = bestByValue(relativeDates);
    if (groups.length === 1) {
      chosenDate = groups[0];
    } else {
      dateConflict = true;
      fields.push(
        makeConflictField(
          "incident.occurredAt",
          groups.map((g) => g.value),
          "beberapa tanggal relatif berbeda ditemukan",
        ),
      );
    }
  } else if (dateAmb.length > 0) {
    warnings.push(
      `tanggal ambigu tidak bisa diselesaikan: ${dateAmb[0].raw} (${dateAmb[0].reason})`,
    );
  }

  const times = parseTimes(lines);
  const timeGroups = bestByValue(times);
  let chosenTime: (typeof times)[number] | null = null;
  if (timeGroups.length === 1) chosenTime = timeGroups[0];
  else if (timeGroups.length > 1) {
    warnings.push("waktu berbeda ditemukan di beberapa bukti; waktu tidak dimasukkan ke occurredAt");
  }

  if (chosenDate && !dateConflict) {
    let value: string = chosenDate.value;
    let conf = chosenDate.confidence;
    const evIds = [chosenDate.evidenceId];
    let raw = chosenDate.raw;
    const warnParts: string[] = [];
    if (chosenDate.warning) warnParts.push(chosenDate.warning);
    if (chosenTime) {
      value = `${chosenDate.value}T${chosenTime.value}:00${TIMEZONE_SUFFIX(chosenTime.timezone)}`;
      conf = Math.min(conf, chosenTime.confidence);
      if (!evIds.includes(chosenTime.evidenceId)) evIds.push(chosenTime.evidenceId);
      raw = `${raw} ${chosenTime.raw}`.trim();
    }
    if (chosenDate.warning) warnings.push(`tanggal: ${chosenDate.warning}`);
    fields.push(
      makeField("incident.occurredAt", {
        value,
        raw,
        confidence: conf,
        source: chosenDate.source,
        evidenceId: chosenDate.evidenceId,
        evidenceIds: evIds,
        warning: warnParts.length > 0 ? warnParts.join("; ") : undefined,
      }),
    );
  }

  // --- paymentMethod, referenceNumber ------------------------------------
  const method = parsePaymentMethod(lines);
  if (method) {
    fields.push(
      makeField("incident.paymentMethod", {
        value: method.value,
        raw: method.raw,
        confidence: method.confidence,
        source: method.source,
        evidenceId: method.evidenceId,
        evidenceIds: [method.evidenceId],
        warning: method.warning,
      }),
    );
    if (method.warning) warnings.push(`metode: ${method.warning}`);
  }
  const refs = bestByValue(parseReferences(lines));
  if (refs.length > 0) {
    const r = refs[0];
    fields.push(
      makeField("incident.referenceNumber", {
        value: r.value,
        raw: r.raw,
        confidence: r.confidence,
        source: r.source,
        evidenceId: r.evidenceId,
        evidenceIds: [r.evidenceId],
      }),
    );
  }

  // --- counterparty -------------------------------------------------------
  const {
    seller,
    platform,
    sellerOptions,
    platformOptions,
    warnings: sellerWarnings,
  } = parseSellerAndPlatform(lines);
  warnings.push(...sellerWarnings);

  if (sellerOptions.length > 1) {
    fields.push(
      makeConflictField(
        "counterparty.sellerName",
        sellerOptions,
        `beberapa header Chat menunjukkan penjual berbeda: ${sellerOptions.join(" vs ")}`,
      ),
    );
  } else if (seller) {
    fields.push(
      makeField("counterparty.sellerName", {
        value: seller.value,
        raw: seller.raw,
        confidence: seller.confidence,
        source: seller.source,
        evidenceId: seller.evidenceId,
        evidenceIds: [seller.evidenceId],
        warning: "nama dari tampilan chat, bukan verifikasi identitas",
      }),
    );
  }

  if (platformOptions.length > 1) {
    fields.push(
      makeConflictField(
        "counterparty.platform",
        platformOptions,
        `beberapa header Chat menunjukkan platform berbeda: ${platformOptions.join(" vs ")}`,
      ),
    );
    const channelOptions = [...new Set(platformOptions.map((p) => mapChannel(p)))];
    fields.push(
      makeConflictField(
        "incident.channel",
        channelOptions,
        `platform berbeda antar-header Chat: ${platformOptions.join(" vs ")}`,
      ),
    );
  } else if (platform) {
    fields.push(
      makeField("counterparty.platform", {
        value: platform.value,
        raw: platform.raw,
        confidence: platform.confidence,
        source: platform.source,
        evidenceId: platform.evidenceId,
        evidenceIds: [platform.evidenceId],
      }),
    );
    fields.push(
      makeField("incident.channel", {
        value: mapChannel(platform.value),
        raw: platform.raw,
        confidence: platform.confidence,
        source: platform.source,
        evidenceId: platform.evidenceId,
        evidenceIds: [platform.evidenceId],
        note: `dipetakan dari platform '${platform.value}'`,
      }),
    );
  }

  const links = parseLinks(lines);
  const urls: string[] = [];
  const domains: string[] = [];
  for (const l of links) {
    if (!urls.includes(l.value)) urls.push(l.value);
    try {
      const host = new URL(l.value).hostname.toLowerCase().replace(/^www\./, "");
      if (host && !domains.includes(host)) domains.push(host);
    } catch {
      // URL tidak valid untuk `new URL` — tetap masuk urls, domain dilewati
    }
  }
  const phones: string[] = [];
  for (const p of parsePhones(lines)) {
    if (!phones.includes(p.value)) phones.push(p.value);
  }

  return {
    fields,
    warnings,
    counterparty: { urls, domains, phones },
  };
}

function TIMEZONE_SUFFIX(tz: string): string {
  const t = tz.toUpperCase();
  if (t === "WITA") return "+08:00";
  if (t === "WIT") return "+09:00";
  return "+07:00";
}

function sortedSource(cands: AccountCandidate[]): FieldSource {
  const sorted = [...cands].sort((a, b) => b.confidence - a.confidence);
  return sorted[0].source;
}

