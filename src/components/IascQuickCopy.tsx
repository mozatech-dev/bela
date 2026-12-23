"use client";

import { useState } from "react";
import type { InsidenUI } from "@/lib/ui/types";
import { formatRupiah, formatTanggalPukul } from "@/lib/ui/format";
import { Check, Copy } from "./icons";

interface BankContact {
  match: RegExp;
  label: string;
  callCenter: string;
  email: string;
  portal: string;
}

const BANK_CONTACTS: BankContact[] = [
  {
    match: /\bbca\b/i,
    label: "Bank BCA",
    callCenter: "Halo BCA 1500888",
    email: "halobca@bca.co.id",
    portal: "https://www.bca.co.id/id/bantuan",
  },
  {
    match: /\bbri\b/i,
    label: "Bank BRI",
    callCenter: "Contact BRI 1500017",
    email: "callbri@bri.co.id",
    portal: "https://bri.co.id/hubungi-kami",
  },
  {
    match: /\bmandiri\b/i,
    label: "Bank Mandiri",
    callCenter: "Mandiri Call 14000",
    email: "mandiricare@bankmandiri.co.id",
    portal: "https://www.bankmandiri.co.id/hubungi-kami",
  },
  {
    match: /\bbni\b/i,
    label: "Bank BNI",
    callCenter: "BNI Call 1500046",
    email: "bnicall@bni.co.id",
    portal: "https://www.bni.co.id/id-id/kontak",
  },
  {
    match: /\bbsi\b|syariah indonesia/i,
    label: "Bank Syariah Indonesia (BSI)",
    callCenter: "BSI Call 14040",
    email: "contactus@bankbsi.co.id",
    portal: "https://www.bankbsi.co.id/hubungi-kami",
  },
  {
    match: /\bdana\b/i,
    label: "DANA Indonesia",
    callCenter: "DANA Care 1500445",
    email: "help@dana.id",
    portal: "https://www.dana.id/help-center",
  },
  {
    match: /\bovo\b/i,
    label: "OVO",
    callCenter: "OVO 1500696",
    email: "cs@ovo.id",
    portal: "https://www.ovo.id/help",
  },
  {
    match: /\bgopay\b/i,
    label: "GoPay",
    callCenter: "GoPay / Gojek 021-50849000",
    email: "customerservice@gopay.co.id",
    portal: "https://gopay.co.id/bantuan",
  },
  {
    match: /\bseabank\b/i,
    label: "SeaBank Indonesia",
    callCenter: "SeaBank 1500130",
    email: "cs@seabank.co.id",
    portal: "https://www.seabank.co.id/bantuan",
  },
  {
    match: /\bcimb\b/i,
    label: "CIMB Niaga",
    callCenter: "CIMB Niaga 14041",
    email: "14041@cimbniaga.co.id",
    portal: "https://www.cimbniaga.co.id/id/personal/hubungi-kami",
  },
];

async function copyText(value: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fallback di bawah
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export interface IascQuickCopyProps {
  insiden: InsidenUI;
  defaultOpen?: boolean;
}

export default function IascQuickCopy({
  insiden,
  defaultOpen = false,
}: IascQuickCopyProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const report = insiden.laporan;
  const targets = Array.isArray(report.incident.bankTargets.value)
    ? report.incident.bankTargets.value
    : [];
  const primaryTarget = targets[0];

  const kronologiText =
    report.timeline.length > 0
      ? report.timeline
          .map((t) => {
            const when = t.at ? formatTanggalPukul(t.at) : "Waktu tidak tercatat";
            return `- ${when}: ${t.label}${t.detail ? ` (${t.detail})` : ""}`;
          })
          .join("\n")
      : "";

  const rows: Array<{ key: string; label: string; value: string }> = [
    {
      key: "nama",
      label: "Nama pelapor",
      value: String(report.victim.name.value ?? "").trim(),
    },
    {
      key: "kontak",
      label: "Telepon / email pelapor",
      value: [report.victim.phone.value, report.victim.email.value]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" · "),
    },
    {
      key: "waktu",
      label: "Tanggal & jam transaksi",
      value: report.incident.occurredAt.value
        ? formatTanggalPukul(String(report.incident.occurredAt.value))
        : "",
    },
    {
      key: "nominal",
      label: "Nominal kerugian",
      value:
        typeof report.incident.lossAmount.value === "number"
          ? formatRupiah(report.incident.lossAmount.value)
          : "",
    },
    {
      key: "bank",
      label: "Bank / e-wallet tujuan",
      value: targets
        .map((t) => t.bank)
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(", "),
    },
    {
      key: "rekening",
      label: "Nomor rekening tujuan",
      value: targets
        .map((t) => t.accountNumber)
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(", "),
    },
    {
      key: "pemilik",
      label: "Atas nama rekening tujuan",
      value: primaryTarget?.accountHolder?.trim() ?? "",
    },
    {
      key: "penjual",
      label: "Penjual / platform",
      value: [report.counterparty.sellerName.value, report.counterparty.platform.value]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" · "),
    },
    {
      key: "kronologi",
      label: "Ringkasan kronologi",
      value: kronologiText,
    },
  ].filter((r) => r.value.length > 0);

  const matchedContacts = BANK_CONTACTS.filter((bc) =>
    targets.some((t) => typeof t.bank === "string" && bc.match.test(t.bank)),
  );

  if (rows.length === 0 && matchedContacts.length === 0) return null;

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    }
  };

  return (
    <details className="disclosure" open={defaultOpen} style={{ marginTop: 12 }}>
      <summary>
        Salin cepat per field untuk isi formulir IASC / CekRekening ({rows.length} data siap salin)
      </summary>
      <div className="card" style={{ marginTop: 8, display: "grid", gap: 10 }}>
        <p className="caption muted" style={{ margin: 0 }}>
          Gunakan tombol Salin di tiap baris untuk menempel cepat ke formulir resmi di situs
          IASC atau CekRekening. Periksa kembali sebelum Anda mengirim.
        </p>

        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((r) => (
            <div
              key={r.key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 10,
                padding: "8px 10px",
                borderRadius: 8,
                background: "var(--surface-soft, rgba(11, 79, 85, 0.04))",
                border: "1px solid var(--border, #d8e5e2)",
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="caption muted">{r.label}</div>
                <div
                  className="small"
                  style={{
                    whiteSpace: r.key === "kronologi" ? "pre-line" : "normal",
                    wordBreak: "break-word",
                    fontWeight: 500,
                  }}
                >
                  {r.value}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0 }}
                onClick={() => void handleCopy(r.key, r.value)}
              >
                {copiedKey === r.key ? (
                  <>
                    <Check size={14} aria-hidden="true" /> Disalin
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" /> Salin
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

        {matchedContacts.length > 0 ? (
          <div
            style={{
              paddingTop: 10,
              borderTop: "1px solid var(--border, #d8e5e2)",
              display: "grid",
              gap: 6,
            }}
          >
            <div className="caption muted">
              <strong>Referensi kanal pengaduan publik bank/e-wallet terkait</strong> (cek
              ulang di situs resmi bank; BELA tidak berafiliasi dengan bank/OJK):
            </div>
            {matchedContacts.map((bc) => (
              <div key={bc.label} className="small">
                <strong>{bc.label}</strong>: {bc.callCenter} · {bc.email} ·{" "}
                <a href={bc.portal} target="_blank" rel="noopener noreferrer">
                  Pusat bantuan
                </a>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </details>
  );
}
