"use client";

import type { DokumenUI, InsidenUI } from "@/lib/ui/types";
import {
  formatJamWib,
  formatTanggal,
  formatTanggalPukul,
  formatTimer,
} from "@/lib/ui/format";
import { DocCard } from "./ReviewScreen";
import IascQuickCopy from "./IascQuickCopy";
import {
  CAPTION_WAKTU_LAPOR,
  FOLLOWUP_INFO_DENGAN_ICS,
  FOLLOWUP_INFO_TANPA_ICS,
} from "@/lib/ui/sent";
import {
  CircleAlert,
  CircleCheck,
  Download,
  ExternalLink,
  FileText,
  Minus,
  ShieldCheck,
  Trash2,
} from "./icons";

const IASC_URL = "https://iasc.ojk.go.id/";

export interface SentScreenProps {
  insiden: InsidenUI;
  onCopyDoc: (doc: DokumenUI) => void;
  copyingDocId: string | null;
  onOpenAudit: () => void;
  onDeleteRequest: () => void;
}

export default function SentScreen({
  insiden,
  onCopyDoc,
  copyingDocId,
  onOpenAudit,
  onDeleteRequest,
}: SentScreenProps) {
  const pengiriman = insiden.pengiriman;
  const tujuan = pengiriman.emailBank ?? "email bank";
  const jamKirim = formatJamWib(pengiriman.dikirimPada);
  const durasiUtama = insiden.timer.durasiMs;
  const totalKirim = insiden.timer.totalSampaiTerkirimMs;
  const followUp = pengiriman.followUp;
  const docs = insiden.dokumen;
  const docIasc = docs.find((d) => d.docType === "form_iasc");
  const deepLinkIasc = docIasc?.deepLinkIasc ?? IASC_URL;

  return (
    <>
      <div className="sent-hero">
        <CircleCheck size={40} aria-hidden="true" className="sent-hero-icon" />
        <div>
          <p className="room-eyebrow">Ruang insiden · laporan terkirim</p>
          <h1 className="room-page-title">Terkirim</h1>
          <p className="prose" style={{ marginBottom: 4 }}>
            Surat pengaduan dikirim ke <strong>{tujuan}</strong>
            {jamKirim !== "-" ? ` pukul ${jamKirim}` : ""}.
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>
            Dokumen tetap draft untuk diperiksa sebelum lapor.
          </p>
        </div>
      </div>

      <div className="recap-grid">
        <section className="card" aria-labelledby="waktu-title">
          <p className="room-eyebrow">Ringkasan waktu</p>
          <h2 id="waktu-title">Waktu</h2>
          <div className="time-stat">
            <span>Unggah → 3 dokumen siap</span>
            <strong>{formatTimer(durasiUtama)}</strong>
          </div>
          <div className="time-stat">
            <span>Total sampai terkirim</span>
            <strong>{totalKirim !== null ? formatTimer(totalKirim) : "-"}</strong>
          </div>
          <div className="time-stat">
            <span>Pembanding: lapor ke IASC</span>
            <strong>12 jam</strong>
          </div>
          <p className="caption muted" style={{ margin: "8px 0 0" }}>
            {CAPTION_WAKTU_LAPOR}
          </p>
        </section>

        <section className="card" aria-labelledby="kejadian-title">
          <p className="room-eyebrow">Yang terjadi</p>
          <h2 id="kejadian-title">Apa yang terjadi</h2>
          <ul className="recap-list">
            <li className="recap-item">
              <span className="ok">
                <CircleCheck size={18} />
              </span>
              <span>
                Email ke bank terkirim{jamKirim !== "-" ? ` (${jamKirim})` : ""}
                {pengiriman.pesanId ? (
                  <>
                    <br />
                    <span className="caption muted">ID pesan: {pengiriman.pesanId}</span>
                  </>
                ) : null}
              </span>
            </li>
            {followUp.dijadwalkan ? (
              <li className="recap-item">
                <span className="ok">
                  <CircleCheck size={18} />
                </span>
                <span>
                  Pengingat follow-up{" "}
                  {followUp.pada
                    ? `dijadwalkan ${formatTanggal(followUp.pada)}`
                    : "sudah dijadwalkan"}
                  <br />
                  <span className="caption muted">
                    {followUp.icsUrl ? FOLLOWUP_INFO_DENGAN_ICS : FOLLOWUP_INFO_TANPA_ICS}
                  </span>
                  {followUp.icsUrl ? (
                    <span style={{ display: "block", marginTop: 8 }}>
                      <a
                        className="btn btn-secondary btn-sm"
                        href={followUp.icsUrl}
                        download
                      >
                        <Download size={16} aria-hidden="true" /> Unduh kalender (.ics)
                      </a>
                    </span>
                  ) : null}
                </span>
              </li>
            ) : (
              <li className="recap-item">
                <span className="warn">
                  <CircleAlert size={18} />
                </span>
                <span>
                  Pengingat follow-up belum terjadwal.
                  {followUp.error ? ` ${followUp.error}` : ""}
                  <br />
                  <span className="caption muted">
                    Email ke bank tetap terkirim. Anda dapat mencatat pengingat sendiri
                    di kalender Anda.
                  </span>
                </span>
              </li>
            )}
            <li className="recap-item">
              <span className="muted-icon">
                <Minus size={18} />
              </span>
              <span>
                IASC: tidak dikirim otomatis. Buka formulir IASC dan kirim sendiri.
              </span>
            </li>
          </ul>
        </section>
      </div>

      <section className="section" aria-labelledby="dokumen-anda-title">
        <p className="room-eyebrow">Berkas final</p>
        <h2 id="dokumen-anda-title">Dokumen Anda ({docs.length})</h2>
        <div className="doc-list">
          {docs.map((doc) => (
            <DocCard
              key={doc.id}
              insiden={insiden}
              doc={doc}
              mode={doc.status === "final" || doc.watermark === "FINAL" ? "final" : "draft"}
              onCopyDoc={onCopyDoc}
              copying={copyingDocId === doc.id}
            />
          ))}
        </div>
      </section>

      <div className="card" style={{ marginBottom: 20 }}>
        <p className="small" style={{ marginBottom: 8 }}>
          <ExternalLink size={16} aria-hidden="true" /> Formulir IASC diisi dan dikirim
          sendiri oleh Anda lewat tautan IASC. BELA tidak tersambung ke IASC.
        </p>
        <div className="btn-row">
          <a
            className="btn btn-secondary btn-sm"
            href={deepLinkIasc}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} aria-hidden="true" /> Buka formulir IASC di situs IASC
          </a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenAudit}>
            <ShieldCheck size={16} aria-hidden="true" /> Lihat jejak audit lengkap
          </button>
        </div>
        <IascQuickCopy insiden={insiden} defaultOpen />
      </div>

      <section className="card" aria-labelledby="hapus-title">
        <p className="room-eyebrow">Retensi data</p>
        <h2 id="hapus-title" className="small">
          Data insiden
        </h2>
        <p className="small muted">
          {insiden.privasi.hapusOtomatisPada
            ? `Data dihapus otomatis pada ${formatTanggalPukul(insiden.privasi.hapusOtomatisPada)}.`
            : "Data akan dihapus otomatis setelah 24 jam."}
        </p>
        {insiden.privasi.bisaDihapusSekarang ? (
          <button type="button" className="btn btn-danger-outline" onClick={onDeleteRequest}>
            <Trash2 size={16} aria-hidden="true" /> Hapus insiden sekarang
          </button>
        ) : null}
        <p className="field-help">
          <FileText size={12} aria-hidden="true" /> File yang sudah Anda unduh tetap ada di
          perangkat Anda.
        </p>
      </section>
    </>
  );
}
