"use client";

import { useRef, useState } from "react";
import type { DokumenUI, InsidenUI } from "@/lib/ui/types";
import { formatJamWib, formatRupiah, maskRekening } from "@/lib/ui/format";
import { ApiError, petakanErrorApi } from "@/lib/ui/api";
import { sedangMengirimServer } from "@/lib/ui/pengiriman";
import Banner from "./Banner";
import Dialog from "./Dialog";
import IascQuickCopy from "./IascQuickCopy";
import { DocCard } from "./ReviewScreen";
import {
  CircleCheck,
  ExternalLink,
  FileText,
  Lock,
  RotateCw,
  Send,
  ShieldCheck,
} from "./icons";

const IASC_URL = "https://iasc.ojk.go.id/";

export interface ApprovedScreenProps {
  insiden: InsidenUI;
  onDeliver: () => Promise<void>;
  onRevoke: (reason?: string) => Promise<void>;
  onCopyDoc: (doc: DokumenUI) => void;
  copyingDocId: string | null;
  onOpenAudit: () => void;
  onRefresh: () => Promise<void>;
  busy: "deliver" | "revoke" | null;
}

function alasanSingkat(err: unknown): string {
  if (err instanceof ApiError && err.message) {
    const code = String(err.code).toUpperCase();
    if (err.message !== code && err.message !== "UNKNOWN") return err.message;
  }
  const mapped = petakanErrorApi(err);
  return mapped.pesan.split(".")[0] || mapped.judul;
}

export default function ApprovedScreen({
  insiden,
  onDeliver,
  onRevoke,
  onCopyDoc,
  copyingDocId,
  onOpenAudit,
  onRefresh,
  busy,
}: ApprovedScreenProps) {
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [deliverError, setDeliverError] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"deliver" | "revoke" | null>(null);
  const submitLockRef = useRef(false);
  const sedangMengirim = sedangMengirimServer(insiden);
  const sibuk = Boolean(busy || submitting || sedangMengirim);

  const waktuSetuju = insiden.gerbang.gerbang2.pada;
  const jamSetuju = formatJamWib(waktuSetuju);
  const docsFinal = insiden.dokumen.filter(
    (d) => d.status === "final" || d.watermark === "FINAL",
  );
  const semuaFinal =
    insiden.dokumen.length > 0 && docsFinal.length === insiden.dokumen.length;

  const emailBank =
    insiden.pengiriman.emailBank ??
    (insiden.modeDemoSintetis ? "bank-demo@bela.example.invalid" : null);
  const emailLabel = insiden.pengiriman.emailBank
    ? insiden.pengiriman.emailBank
    : emailBank
      ? `${emailBank} (email uji demo)`
      : "Alamat email bank belum tersedia dari server";
  const subjek =
    insiden.pengiriman.subjek ??
    (insiden.modeDemoSintetis ? "Pengaduan transaksi (subjek dibuat server)" : null);
  const lampiranIds =
    insiden.pengiriman.lampiran.length > 0
      ? insiden.pengiriman.lampiran
      : insiden.dokumen.map((d) => d.id);
  const lampiranJudul =
    lampiranIds.length > 0
      ? lampiranIds.map((id) => {
          const d = insiden.dokumen.find((x) => x.id === id);
          return d?.judul ?? id;
        })
      : insiden.dokumen.map((d) => d.judul);

  const rekeningTarget = (() => {
    const bt = insiden.laporan.incident.bankTargets.value;
    if (!Array.isArray(bt)) return "";
    return bt
      .map(
        (t) =>
          `${t.bank ?? "Bank"} ${t.accountNumber ? maskRekening(t.accountNumber) : ""}${t.accountHolder ? ` a.n ${t.accountHolder}` : ""}`,
      )
      .join("; ");
  })();

  const kirim = async () => {
    if (submitLockRef.current || submitting || busy || sedangMengirim) return;
    submitLockRef.current = true;
    setSubmitting("deliver");
    setDeliverError(null);
    try {
      await onDeliver();
      setDeliverOpen(false);
    } catch (err) {
      const alasan = alasanSingkat(err);
      setDeliverError(
        `Email ke bank belum terkirim: ${alasan}. Berkas tetap tersimpan dan berstatus disetujui.`,
      );
      setDeliverOpen(false);
    } finally {
      submitLockRef.current = false;
      setSubmitting(null);
    }
  };

  const batalkan = async () => {
    if (submitLockRef.current || submitting || busy || sedangMengirim) return;
    submitLockRef.current = true;
    setSubmitting("revoke");
    setRevokeError(null);
    try {
      await onRevoke("Dibatalkan oleh pelapor");
      setRevokeOpen(false);
    } catch (err) {
      setRevokeError(petakanErrorApi(err).pesan);
    } finally {
      submitLockRef.current = false;
      setSubmitting(null);
    }
  };

  const galatKirimState =
    insiden.pengiriman.status === "gagal"
      ? `Email ke bank belum terkirim: ${
          insiden.pengiriman.error || "pengiriman gagal"
        }. Berkas tetap tersimpan dan berstatus disetujui.`
      : null;
  const galatKirim = deliverError ?? galatKirimState;
  const labelKirim =
    busy === "deliver" || submitting === "deliver" || sedangMengirim
      ? "Mengirim…"
      : "Kirim ke bank";

  const docIasc = insiden.dokumen.find((d) => d.docType === "form_iasc");
  const deepLinkIasc = docIasc?.deepLinkIasc ?? IASC_URL;

  return (
    <>
      <div className="banner-success-lg" role="status">
        <CircleCheck size={24} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>
            Berkas disetujui{jamSetuju !== "-" ? ` pukul ${jamSetuju}` : ""}. Field terkunci.
            {sedangMengirim ? " Pengiriman sedang berjalan…" : " Belum ada yang dikirim ke bank."}
          </strong>
          <span className="small">
            {sedangMengirim
              ? "Email ke bank sedang dikirim. Halaman diperbarui otomatis; jangan kirim ulang."
              : "Anda masih perlu menekan “Kirim ke bank” secara terpisah."}
          </span>
        </div>
      </div>

      {sedangMengirim ? (
        <Banner variant="info" title="Email sedang dikirim…">
          Pengiriman sedang berjalan di server. Halaman diperbarui otomatis sampai status
          terkirim atau gagal; tombol Kirim dan Batalkan persetujuan dinonaktifkan.
        </Banner>
      ) : null}

      <div className="layout-two-col approved-layout">
        <div>
          <p className="room-eyebrow">Ruang insiden · gerbang 2</p>
          <h1 className="room-page-title">Berkas siap. Anda yang menentukan kapan dikirim.</h1>
          <p className="prose room-lead">
            Dokumen terkunci dengan data yang sudah Anda setujui. Melihat atau mengunduh
            berkas tidak mengirim apa pun.
          </p>

          {!semuaFinal ? (
            <Banner
              variant="warning"
              title="Berkas final sedang disiapkan"
              actions={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void onRefresh()}
                >
                  <RotateCw size={16} /> Muat ulang status
                </button>
              }
            >
              Sebagian dokumen belum ditandai final oleh server. Muat ulang status sebelum
              mengirim.
            </Banner>
          ) : null}

          <section className="section" aria-labelledby="dok-locked-title">
            <p className="room-eyebrow">Berkas final</p>
            <h2 id="dok-locked-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Lock size={20} aria-hidden="true" /> Dokumen terkunci
            </h2>
            <div className="doc-list">
              {insiden.dokumen.map((doc) => (
                <DocCard
                  key={doc.id}
                  insiden={insiden}
                  doc={doc}
                  mode={
                    doc.status === "final" || doc.watermark === "FINAL" ? "final" : "draft"
                  }
                  onCopyDoc={onCopyDoc}
                  copying={copyingDocId === doc.id}
                />
              ))}
            </div>
            <p className="field-help">
              Semua dokumen adalah draft untuk diperiksa sebelum lapor. Berkas final dapat
              diunduh dan disalin ke WhatsApp.
            </p>
          </section>

          <section className="section" aria-labelledby="iasc-info-title">
            <p className="room-eyebrow">Kanal mandiri</p>
            <h2 id="iasc-info-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ExternalLink size={20} aria-hidden="true" /> Kirim sendiri via IASC
            </h2>
            <div className="card">
              <p className="small" style={{ marginBottom: 8 }}>
                Formulir IASC diisi dan dikirim sendiri oleh Anda lewat tautan IASC. BELA
                tidak tersambung ke IASC dan tidak mengirim apa pun ke IASC.
              </p>
              <a
                className="btn btn-secondary btn-sm"
                href={deepLinkIasc}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} aria-hidden="true" /> Buka formulir IASC (Anda yang
                mengirim)
              </a>
              <IascQuickCopy insiden={insiden} />
            </div>
          </section>

          <details className="disclosure">
            <summary>
              <ShieldCheck size={16} aria-hidden="true" /> Jejak audit persetujuan
            </summary>
            <div className="card" style={{ marginTop: 8 }}>
              <p className="small" style={{ marginBottom: 8 }}>
                Jejak audit mencatat siapa yang menyetujui, kapan, versi berkas, dan hash
                dokumen.
              </p>
              {insiden.gerbang.gerbang2.documentHashes.length > 0 ? (
                <ul className="small" style={{ paddingLeft: 18, marginBottom: 8 }}>
                  {insiden.gerbang.gerbang2.documentHashes.map((h, i) => (
                    <li key={`${h.dokumenId}-${i}`}>
                      {h.dokumenId || "dokumen"} · v{h.version} ·{" "}
                      <span className="hash-text">{h.sha256}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">Hash dokumen tersedia di jejak audit lengkap.</p>
              )}
              <button type="button" className="link-button" onClick={onOpenAudit}>
                Lihat jejak audit lengkap
              </button>
            </div>
          </details>
        </div>

        <aside className="aside-sticky" aria-label="Kirim ke bank">
          <section className="card kirim-card" aria-labelledby="kirim-title">
            <p className="room-eyebrow">Langkah terpisah</p>
            <h2 id="kirim-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Send size={20} aria-hidden="true" /> KIRIM KE BANK
            </h2>
            <p className="small muted" style={{ marginTop: 0 }}>
              Belum ada yang dikirim. Pengiriman hanya terjadi setelah Anda menekan tombol
              di bawah dan mengonfirmasi.
            </p>

            {galatKirim ? (
              <Banner
                variant="error"
                title={galatKirim}
                actions={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void kirim()}
                    disabled={sibuk}
                  >
                    {labelKirim === "Mengirim…" ? labelKirim : "Coba kirim lagi"}
                  </button>
                }
              >
                Tekan &ldquo;Coba kirim lagi&rdquo; untuk mencoba ulang. Tidak ada klaim
                terkirim sampai email benar-benar terkirim.
              </Banner>
            ) : null}

            <div className="deliver-recipient">
              <span className="caption muted" style={{ flexShrink: 0 }}>
                Ke:
              </span>
              <span>
                <strong>{emailLabel}</strong>
                {subjek ? (
                  <>
                    <br />
                    <span className="muted">Subjek: {subjek}</span>
                  </>
                ) : null}
                <br />
                <span className="muted">
                  Lampiran: {lampiranIds.length} dokumen PDF
                </span>
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => {
                if (sibuk) return;
                setDeliverError(null);
                setDeliverOpen(true);
              }}
              disabled={sibuk}
              aria-disabled={sibuk}
              aria-describedby="kirim-help"
            >
              {labelKirim}
            </button>
            <p id="kirim-help" className="field-help">
              {insiden.pengiriman.emailBank
                ? `Email dikirim atas persetujuan Anda ke ${insiden.pengiriman.emailBank}.`
                : "Alamat tujuan memakai penerima demo bawaan server sampai alamat bank tersedia di state."}
            </p>

            {revokeError ? (
              <Banner variant="error" title="Persetujuan belum bisa dibatalkan">
                {revokeError}
              </Banner>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary btn-block"
              style={{ marginTop: 8 }}
              onClick={() => {
                if (sibuk) return;
                setRevokeError(null);
                setRevokeOpen(true);
              }}
              disabled={sibuk}
              aria-disabled={sibuk}
            >
              {submitting === "revoke" || busy === "revoke" ? "Membatalkan…" : "Batalkan persetujuan"}
            </button>
            <p className="caption muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Batalkan persetujuan hanya tersedia selama belum terkirim.
            </p>
          </section>

          <section className="card" aria-labelledby="ringkas-title">
            <h2 id="ringkas-title" className="small" style={{ marginBottom: 8 }}>
              Ringkasan berkas terkunci
            </h2>
            <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
              {insiden.dokumen.map((d) => (
                <li key={d.id}>
                  <FileText size={12} aria-hidden="true" /> {d.judul}
                </li>
              ))}
            </ul>
            {rekeningTarget ? (
              <p className="small" style={{ marginTop: 8, marginBottom: 0 }}>
                Rekening tujuan: <strong>{rekeningTarget}</strong>
              </p>
            ) : null}
            {(insiden.laporan.incident.lossAmount.value ?? null) !== null ? (
              <p className="small" style={{ marginTop: 4, marginBottom: 0 }}>
                Nominal: <strong>{formatRupiah(insiden.laporan.incident.lossAmount.value)}</strong>
              </p>
            ) : null}
          </section>
        </aside>
      </div>

      {deliverOpen ? (
        <Dialog
          title="Kirim berkas ke bank?"
          onClose={() => {
            if (!sibuk) setDeliverOpen(false);
          }}
          disableClose={sibuk}
        >
          <div className="dialog-body">
            <p style={{ marginBottom: 8 }}>Yang akan dikirim:</p>
            <ul className="approval-dialog-list">
              <li>
                <Send size={16} aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }} />
                <span>
                  Email ke: <strong>{emailLabel}</strong>
                </span>
              </li>
              <li>
                <FileText size={16} aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }} />
                <span>
                  Subjek: <strong>{subjek ?? "Subjek dibuat oleh server"}</strong>
                </span>
              </li>
              <li>
                <FileText size={16} aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }} />
                <span>
                  Lampiran ({lampiranJudul.length} PDF): {lampiranJudul.join(", ") || "3 dokumen"}
                </span>
              </li>
            </ul>
            <p>
              Email dikirim atas persetujuan Anda{jamSetuju !== "-" ? ` pukul ${jamSetuju}` : ""}.
              Tidak dikirim ke IASC atau pihak lain. Dokumen tetap draft untuk diperiksa.
            </p>
            {galatKirim ? (
              <Banner variant="error" title="Pengiriman sebelumnya gagal">
                {galatKirim}
              </Banner>
            ) : null}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-autofocus
                onClick={() => setDeliverOpen(false)}
                disabled={sibuk}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void kirim()}
                disabled={sibuk}
                aria-disabled={sibuk}
              >
                {labelKirim}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {revokeOpen ? (
        <Dialog
          title="Batalkan persetujuan?"
          onClose={() => {
            if (!sibuk) setRevokeOpen(false);
          }}
          disableClose={sibuk}
        >
          <div className="dialog-body">
            <p>
              Field akan bisa diedit lagi. Belum ada yang terkirim. Dokumen final tidak
              berlaku dan Anda perlu menekan Setujui ulang.
            </p>
            {revokeError ? (
              <Banner variant="error" title="Persetujuan belum bisa dibatalkan">
                {revokeError}
              </Banner>
            ) : null}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-autofocus
                onClick={() => setRevokeOpen(false)}
                disabled={sibuk}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => void batalkan()}
                disabled={sibuk}
              >
                {submitting === "revoke" || busy === "revoke"
                  ? "Membatalkan…"
                  : "Batalkan persetujuan"}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
