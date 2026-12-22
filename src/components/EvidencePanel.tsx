"use client";

import { useMemo, useState } from "react";
import type { BuktiUI, InsidenUI } from "@/lib/ui/types";
import {
  buildFieldRows,
  formatNilaiField,
  labelKeyakinan,
  labelSumber,
} from "@/lib/ui/mapping";
import { formatTanggalWaktuPendek, formatUkuran } from "@/lib/ui/format";
import {
  ArrowLeftRight,
  CircleAlert,
  CircleCheck,
  EyeOff,
  FileSearch,
  FileText,
  IdCard,
  Landmark,
  Link as LinkIcon,
  LoaderCircle,
  MessageSquare,
  Trash2,
} from "./icons";

const LABEL_KIND: Record<string, string> = {
  screenshot_chat: "Screenshot chat",
  bukti_transfer: "Bukti transfer",
  mutasi: "Mutasi rekening",
  tautan: "Tautan",
  ktp: "KTP",
  lainnya: "Bukti lain",
};

export function KindIcon({ kind, size = 16 }: { kind: string; size?: number }) {
  if (kind === "screenshot_chat") return <MessageSquare size={size} />;
  if (kind === "bukti_transfer") return <ArrowLeftRight size={size} />;
  if (kind === "mutasi") return <Landmark size={size} />;
  if (kind === "tautan") return <LinkIcon size={size} />;
  if (kind === "ktp") return <IdCard size={size} />;
  return <FileText size={size} />;
}

function statusLabel(status: BuktiUI["statusUnggah"]): string {
  switch (status) {
    case "mengunggah":
      return "Mengunggah";
    case "diproses":
      return "Diproses";
    case "selesai":
      return "Selesai";
    case "gagal":
      return "Gagal";
    case "duplikat":
      return "Duplikat";
    default:
      return "Diproses";
  }
}

function StatusIcon({ status }: { status: BuktiUI["statusUnggah"] }) {
  if (status === "selesai") return <CircleCheck size={16} />;
  if (status === "mengunggah" || status === "diproses") {
    return <LoaderCircle size={16} className="spin" />;
  }
  return <CircleAlert size={16} />;
}

function EvidenceCard({
  bukti,
  insiden,
  onHapus,
}: {
  bukti: BuktiUI;
  insiden: InsidenUI;
  onHapus?: (b: BuktiUI) => void;
}) {
  const [detailOpen, setDetailOpen] = useState(false);
  const isKtp = bukti.kind === "ktp" || bukti.diblur;

  const relatedRows = useMemo(() => {
    if (isKtp) return [];
    const rows = buildFieldRows(insiden.laporan);
    return rows.filter((r) => {
      const f = r.field;
      if (f.evidenceId === bukti.id) return true;
      return Array.isArray(f.evidenceIds) && f.evidenceIds.includes(bukti.id);
    });
  }, [bukti.id, insiden.laporan, isKtp]);

  const ringkasan =
    relatedRows.length > 0
      ? relatedRows
          .filter((r) => r.field.value !== null && r.field.value !== undefined)
          .slice(0, 2)
          .map((r) => `${r.label}: ${formatNilaiField(r.path, r.tipe, r.field.value)}`)
          .join(" · ")
      : "";

  const lowest = relatedRows
    .filter((r) => r.field.value !== null && r.field.confidence > 0)
    .sort((a, b) => a.field.confidence - b.field.confidence)[0];

  const labelKind = LABEL_KIND[bukti.kind] ?? "Bukti lain";
  const metaParts = [
    bukti.fileName ?? bukti.id,
    bukti.ukuranByte > 0 ? formatUkuran(bukti.ukuranByte) : null,
    bukti.uploadedAt ? formatTanggalWaktuPendek(bukti.uploadedAt) : null,
  ].filter(Boolean);

  return (
    <li className="evidence-card">
      <div className={`evidence-thumb${isKtp ? " is-ktp" : ""}`}>
        {bukti.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bukti.thumbnailUrl}
            alt={isKtp ? "Pratinjau KTP diblur" : `${labelKind} ${bukti.fileName ?? ""}`.trim()}
            loading="lazy"
            draggable={false}
          />
        ) : isKtp ? (
          <EyeOff size={22} aria-hidden="true" />
        ) : (
          <KindIcon kind={bukti.kind} size={22} />
        )}
      </div>

      <div className="evidence-body">
        <div className="evidence-title-row">
          <KindIcon kind={bukti.kind} size={16} />
          <span>{labelKind}</span>
        </div>
        <div className="evidence-meta">{metaParts.join(" · ")}</div>

        {isKtp ? (
          <div className="ktp-label">
            <EyeOff size={14} aria-hidden="true" />
            <span>KTP diblur, hanya field yang perlu masuk berkas</span>
          </div>
        ) : null}

        <div className={`evidence-status st-${bukti.statusUnggah}`}>
          <StatusIcon status={bukti.statusUnggah} />
          <span>{statusLabel(bukti.statusUnggah)}</span>
          {bukti.error ? <span>: {bukti.error}</span> : null}
        </div>

        {!isKtp && ringkasan ? (
          <p className="evidence-summary">Terbaca: {ringkasan}</p>
        ) : null}
        {!isKtp && !ringkasan && bukti.statusUnggah === "selesai" ? (
          <p className="evidence-summary muted">Belum ada field terbaca dari bukti ini.</p>
        ) : null}
        {lowest ? (
          <p className="caption muted" style={{ margin: "4px 0 0" }}>
            {labelKeyakinan(lowest.field.confidence)}
          </p>
        ) : null}

        <div className="evidence-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={detailOpen}
            onClick={() => setDetailOpen((v) => !v)}
          >
            <FileSearch size={16} />
            {detailOpen ? "Tutup detail" : "Lihat detail"}
          </button>
          {onHapus ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onHapus(bukti)}
              aria-label={`Hapus bukti ${bukti.fileName ?? bukti.id}`}
            >
              <Trash2 size={16} />
              Hapus bukti
            </button>
          ) : null}
        </div>

        {detailOpen ? (
          <div className="evidence-detail">
            <p style={{ margin: "0 0 4px" }}>
              ID bukti: <span className="mono">{bukti.id}</span>
            </p>
            {bukti.extractionMode ? (
              <p style={{ margin: "0 0 4px" }}>Mode baca: {bukti.extractionMode}</p>
            ) : null}
            {typeof bukti.lineCount === "number" ? (
              <p style={{ margin: "0 0 4px" }}>Baris terbaca: {bukti.lineCount}</p>
            ) : null}
            {isKtp ? (
              <p style={{ margin: "0 0 4px" }}>
                Gambar KTP tidak ditampilkan tajam dan tidak dilampirkan otomatis ke dokumen.
              </p>
            ) : relatedRows.length > 0 ? (
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {relatedRows.map((r) => (
                  <li key={r.path}>
                    <strong>{r.label}</strong>, {labelSumber(r.field.source)}
                    {r.field.raw ? (
                      <>
                        {" "}
                        · kutipan: <span className="mono">{r.field.raw}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0 }}>Tidak ada field laporan yang bersumber dari bukti ini.</p>
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export interface EvidencePanelProps {
  insiden: InsidenUI;
  onTambahBukti?: () => void;
  showTambah?: boolean;
  onHapusBukti?: (b: BuktiUI) => void;
}

export default function EvidencePanel({
  insiden,
  onTambahBukti,
  showTambah = false,
  onHapusBukti,
}: EvidencePanelProps) {
  return (
    <section className="section evidence-panel" aria-labelledby="bukti-title">
      <p className="room-eyebrow">Berkas terlampir</p>
      <div className="row-wrap" style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <h2 id="bukti-title" style={{ margin: 0 }}>
          Bukti · {insiden.bukti.length} berkas
        </h2>
        {showTambah && onTambahBukti ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onTambahBukti}>
            + Tambah bukti
          </button>
        ) : null}
      </div>
      {insiden.bukti.length === 0 ? (
        <p className="muted small">
          Belum ada berkas. Gunakan panel unggah untuk menambahkan bukti.
        </p>
      ) : (
        <ul className="evidence-list">
          {insiden.bukti.map((b) => (
            <EvidenceCard key={b.id} bukti={b} insiden={insiden} onHapus={onHapusBukti} />
          ))}
        </ul>
      )}
    </section>
  );
}
