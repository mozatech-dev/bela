"use client";

import { useState } from "react";
import Banner from "./Banner";
import {
  ArrowLeftRight,
  EyeOff,
  IdCard,
  Landmark,
  MessageSquare,
  ShieldCheck,
  Timer,
  Upload,
} from "./icons";
import {
  bersihkanPelapor,
  validasiPelapor,
  type PelaporInput,
} from "@/lib/ui/pelapor";

export interface StartPanelProps {
  consent: boolean;
  onConsentChange: (v: boolean) => void;
  onStart: (pelapor?: PelaporInput) => void;
  creating: boolean;
  error: string | null;
}

const LANGKAH = [
  "Kumpulkan bukti, screenshot chat, bukti transfer, mutasi, tautan.",
  "Susun kronologi, tandai fakta yang belum ada, lalu tanyakan spesifik.",
  "Periksa lawan transaksi, umur domain, tautan, riwayat laporan sintetis.",
  "Pilih jalur laporan, Form IASC, surat bank, aduan CekRekening.",
  "Rakit dokumen, tiga dokumen draf untuk Anda periksa.",
  "Berhenti untuk manusia, Anda yang memeriksa dan menekan Setujui.",
];

export default function StartPanel({
  consent,
  onConsentChange,
  onStart,
  creating,
  error,
}: StartPanelProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [namaPelapor, setNamaPelapor] = useState("");
  const [teleponPelapor, setTeleponPelapor] = useState("");
  const [emailPelapor, setEmailPelapor] = useState("");
  const pelapor: PelaporInput = {
    name: namaPelapor,
    phone: teleponPelapor,
    email: emailPelapor,
  };
  const galatPelapor = validasiPelapor(pelapor);
  const adaGalatPelapor = Object.keys(galatPelapor).length > 0;

  return (
    <div className="start-panel">
      <section className="start-hero">
        <p className="room-eyebrow">Ruang insiden · tanpa login</p>
        <h1 className="room-page-title">Mulai dari bukti yang Anda punya</h1>
        <p className="prose room-lead">
          Unggah screenshot chat, bukti transfer, dan mutasi rekening. Agen merapikan
          bukti menjadi draft laporan; Anda yang memeriksa fakta dan menyetujui.
        </p>
        <div className="row-wrap" style={{ marginTop: 12 }}>
          <span className="chip chip-timer" role="timer" aria-live="off">
            <Timer size={16} aria-hidden="true" /> <span className="tabular">00:00</span>
          </span>
          <span className="caption muted">Timer mulai saat bukti pertama diunggah.</span>
        </div>
      </section>

      <div className="start-layout">
        <div>
          <div className="card start-upload-card">
            <div className="dropzone" aria-disabled="true" role="group" aria-label="Panel unggah belum aktif">
              <Upload size={24} aria-hidden="true" />
              <span className="dropzone-title">Tarik file ke sini atau pilih dari perangkat</span>
              <span className="small muted">
                JPG · PNG · WEBP · PDF · maks. 10 MB/file · 20 berkas per kasus
              </span>
              <span className="caption muted">
                Panel unggah aktif setelah Anda mencentang persetujuan dan menekan
                &ldquo;Mulai unggah&rdquo;.
              </span>
            </div>

            <p className="room-eyebrow start-card-eyebrow">Contoh bukti</p>
            <h2 className="small" style={{ marginBottom: 8 }}>
              Yang bisa diunggah
            </h2>
            <ul className="evidence-types">
              <li>
                <MessageSquare size={20} aria-hidden="true" />
                <span>Screenshot chat dengan penjual</span>
              </li>
              <li>
                <ArrowLeftRight size={20} aria-hidden="true" />
                <span>Bukti transfer</span>
              </li>
              <li>
                <Landmark size={20} aria-hidden="true" />
                <span>Mutasi rekening</span>
              </li>
              <li>
                <IdCard size={20} aria-hidden="true" />
                <span>KTP, hanya field yang perlu yang masuk berkas; gambarnya diblur</span>
              </li>
            </ul>
            <p className="field-help">
              Bukti tautan dapat diunggah sebagai tangkapan layar atau file teks gambar.
            </p>
          </div>

          <div className="section" style={{ marginTop: 28 }}>
            <p className="room-eyebrow">Alur agen</p>
            <h2>Langkah setelah Anda unggah</h2>
            <ol className="steps-preview">
              {LANGKAH.map((step, i) => (
                <li key={step}>
                  <span className="step-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <aside className="card card-pad-lg consent-card" aria-labelledby="privacy-title">
          <p className="room-eyebrow">Sebelum mulai</p>
          <h2 id="privacy-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={20} aria-hidden="true" />
            Privasi &amp; persetujuan
          </h2>
          <ul className="privacy-list">
            <li>
              <span aria-hidden="true">·</span>
              <span>Data diproses hanya untuk menyusun draft laporan.</span>
            </li>
            <li>
              <span aria-hidden="true">·</span>
              <span>Dihapus otomatis setelah 24 jam; bisa dihapus sekarang kapan pun.</span>
            </li>
            <li>
              <span aria-hidden="true">·</span>
              <span>
                <EyeOff size={16} aria-hidden="true" /> KTP diblur di semua layar; hanya
                field yang perlu masuk berkas.
              </span>
            </li>
          </ul>

          <div className="pelapor-fields">
            <h3 className="small" style={{ marginTop: 16, marginBottom: 4 }}>
              Data pelapor (opsional)
            </h3>
            <p id="pelapor-help" className="field-help" style={{ marginTop: 0 }}>
              Semua opsional. Bila diisi, agen memakainya untuk melengkapi laporan dan
              tidak perlu bertanya ulang. Tidak wajib untuk persetujuan.
            </p>
            <div className="field-label-row">
              <label className="field-label" htmlFor="pelapor-name">
                Nama pelapor
              </label>
            </div>
            <input
              id="pelapor-name"
              className="input"
              type="text"
              autoComplete="name"
              value={namaPelapor}
              onChange={(ev) => setNamaPelapor(ev.target.value)}
              aria-describedby={galatPelapor.name ? "pelapor-name-error" : "pelapor-help"}
              aria-invalid={galatPelapor.name ? true : undefined}
              disabled={creating}
              placeholder="Opsional"
            />
            {galatPelapor.name ? (
              <p id="pelapor-name-error" className="field-help field-error" role="alert">
                {galatPelapor.name}
              </p>
            ) : null}

            <div className="field-label-row">
              <label className="field-label" htmlFor="pelapor-phone">
                Nomor telepon
              </label>
            </div>
            <input
              id="pelapor-phone"
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={teleponPelapor}
              onChange={(ev) => setTeleponPelapor(ev.target.value)}
              aria-describedby={galatPelapor.phone ? "pelapor-phone-error" : "pelapor-help"}
              aria-invalid={galatPelapor.phone ? true : undefined}
              disabled={creating}
              placeholder="Opsional, mis. 0812-0000-0001"
            />
            {galatPelapor.phone ? (
              <p id="pelapor-phone-error" className="field-help field-error" role="alert">
                {galatPelapor.phone}
              </p>
            ) : null}

            <div className="field-label-row">
              <label className="field-label" htmlFor="pelapor-email">
                Email
              </label>
            </div>
            <input
              id="pelapor-email"
              className="input"
              type="email"
              autoComplete="email"
              value={emailPelapor}
              onChange={(ev) => setEmailPelapor(ev.target.value)}
              aria-describedby={galatPelapor.email ? "pelapor-email-error" : "pelapor-help"}
              aria-invalid={galatPelapor.email ? true : undefined}
              disabled={creating}
              placeholder="Opsional, mis. nama@contoh.id"
            />
            {galatPelapor.email ? (
              <p id="pelapor-email-error" className="field-help field-error" role="alert">
                {galatPelapor.email}
              </p>
            ) : null}
          </div>

          <div className="checkbox-row">
            <input
              id="consent-checkbox"
              type="checkbox"
              checked={consent}
              onChange={(ev) => onConsentChange(ev.target.checked)}
              aria-describedby="consent-help"
            />
            <label htmlFor="consent-checkbox" className="small">
              Saya setuju bukti ini diproses untuk menyusun draft laporan. Data dihapus
              otomatis setelah 24 jam.
            </label>
          </div>

          <button
            type="button"
            className="link-button small"
            onClick={() => setPrivacyOpen((v) => !v)}
            aria-expanded={privacyOpen}
            aria-controls="privacy-detail"
          >
            Apa yang terjadi dengan data saya?
          </button>
          {privacyOpen ? (
            <div id="privacy-detail" className="card privacy-detail">
              <p className="small" style={{ marginBottom: 8 }}>
                Bukti dan jawaban Anda hanya dipakai untuk menyusun tiga dokumen draft di
                ruang insiden ini. Agen tidak mengirim apa pun ke bank atau portal luar
                tanpa tindakan eksplisit Anda.
              </p>
              <p className="small" style={{ marginBottom: 8 }}>
                Setelah 24 jam, insiden dihapus otomatis. Anda juga dapat menekan
                &ldquo;Hapus insiden&rdquo; kapan pun. File yang sudah Anda unduh tetap
                milik Anda.
              </p>
              <p className="small" style={{ marginBottom: 0 }}>
                Gambar KTP selalu ditampilkan dalam versi terblur; berkas KTP tidak
                dilampirkan otomatis ke dokumen.
              </p>
            </div>
          ) : null}

          {error ? (
            <div style={{ marginTop: 12 }}>
              <Banner variant="error" title="Ruang insiden belum bisa dibuat">
                {error}
              </Banner>
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ marginTop: 12 }}
            disabled={!consent || creating || adaGalatPelapor}
            aria-disabled={!consent || creating || adaGalatPelapor}
            aria-describedby="consent-help"
            onClick={() => {
              if (adaGalatPelapor) return;
              onStart(bersihkanPelapor(pelapor));
            }}
          >
            {creating ? "Menyiapkan ruang insiden…" : "Mulai unggah"}
          </button>
          <p id="consent-help" className="field-help" aria-live="polite">
            {!consent
              ? "Centang persetujuan dulu sebelum mengunggah. Tombol aktif setelah kotak persetujuan dicentang."
              : adaGalatPelapor
                ? "Perbaiki isian data pelapor yang ditandai, atau kosongkan field opsional tersebut."
                : creating
                  ? "Menyiapkan ruang insiden Anda…"
                  : "Ruang insiden akan dibuat, lalu panel unggah aktif."}
          </p>
        </aside>
      </div>

      <p className="footer-note">
        Semua dokumen adalah draft untuk diperiksa sebelum lapor. Berkas siap kirim,
        Anda yang mengirim sendiri.
      </p>
    </div>
  );
}
