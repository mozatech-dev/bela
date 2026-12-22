"use client";

import Link from "next/link";
import {
  CircleAlert,
  Clock,
  FileSearch,
  RotateCw,
  ShieldAlert,
} from "./icons";

export function LoadingRoom() {
  return (
    <div className="loading-room" aria-busy="true" aria-live="polite">
      <p className="room-eyebrow">Ruang insiden · memuat</p>
      <p className="small muted loading-status">
        <RotateCw size={16} className="spin" aria-hidden="true" /> Memuat insiden…
      </p>
      <div className="layout-two-col">
        <div className="stack">
          <div className="skeleton skeleton-line-short" style={{ height: 28 }} />
          <div className="skeleton skeleton-line-mid" />
          <div className="skeleton-card">
            <div className="skeleton skeleton-line-mid" />
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton skeleton-line-short" />
          </div>
          <div className="skeleton-card">
            <div className="skeleton skeleton-line-short" />
            <div className="skeleton" />
            <div className="skeleton skeleton-line-mid" />
          </div>
        </div>
        <div className="stack">
          <div className="skeleton-card">
            <div className="skeleton skeleton-line-mid" />
            <div className="skeleton" />
            <div className="skeleton skeleton-line-short" />
          </div>
          <div className="skeleton-card">
            <div className="skeleton skeleton-line-mid" />
            <div className="skeleton" />
            <div className="skeleton" />
          </div>
        </div>
      </div>
    </div>
  );
}

export type JenisErrorHalaman = "not_found" | "expired" | "general" | "session_invalid";

export interface ErrorScreenProps {
  jenis: JenisErrorHalaman;
  pesan?: string | null;
  onMulaiBaru: () => void;
  onMuatUlang?: () => void;
}

const KONTEKS = {
  not_found: {
    eyebrow: "Ruang insiden · tautan tidak ditemukan",
    title: "Ruang insiden tidak ditemukan",
    lead: "Tautan mungkin sudah kedaluwarsa atau insiden sudah dihapus.",
    Icon: FileSearch,
    bantuan: [
      "Setiap insiden dibuka lewat tautan acaknya sendiri. Tautan yang salah atau sudah dihapus tidak dapat dipulihkan.",
      "Data insiden dihapus otomatis setelah 24 jam.",
      "Mulai insiden baru untuk mengunggah bukti dan menyusun laporan baru.",
    ],
    aksiUtama: "Buka ruang insiden baru",
  },
  session_invalid: {
    eyebrow: "Ruang insiden · sesi tidak berlaku",
    title: "Sesi tidak berlaku",
    lead: "Sesi Anda tidak dikenali. Insiden mungkin masih tersimpan sampai 24 jam, tetapi ruang ini hanya bisa dibuka dengan sesi yang sama.",
    Icon: ShieldAlert,
    bantuan: [
      "Ruang insiden hanya terbuka dengan cookie sesi yang sama seperti saat insiden dibuat.",
      "Membuka tautan di browser atau perangkat lain membuat sesi tidak dikenali.",
      "Insiden dihapus otomatis setelah 24 jam. Data demo memakai data sintetis berlabel.",
    ],
    aksiUtama: "Buka ruang insiden baru",
  },
  expired: {
    eyebrow: "Ruang insiden · sesi berakhir",
    title: "Sesi ini sudah berakhir",
    lead: "Data dihapus otomatis setelah 24 jam. Dokumen yang sudah Anda unduh tetap milik Anda.",
    Icon: Clock,
    bantuan: [
      "Sesi berakhir setelah 24 jam dan data insiden dihapus otomatis.",
      "Dokumen yang sudah Anda unduh tetap tersimpan di perangkat Anda.",
      "Mulai insiden baru untuk menyiapkan laporan baru.",
    ],
    aksiUtama: "Mulai insiden baru",
  },
  general: {
    eyebrow: "Ruang insiden · gangguan sementara",
    title: "Ada gangguan di layar ini",
    lead: "Data insiden Anda tidak hilang. Muat ulang untuk mencoba lagi.",
    Icon: CircleAlert,
    bantuan: [
      "Data insiden Anda tidak hilang; state terakhir tetap dapat dimuat ulang.",
      "Muat ulang untuk mencoba lagi. Tidak ada dokumen yang dikirim otomatis.",
      "Bila gangguan berlanjut, mulai insiden baru. Data demo memakai data sintetis berlabel.",
    ],
    aksiUtama: "Mulai insiden baru",
  },
} as const;

export default function ErrorScreen({
  jenis,
  pesan,
  onMulaiBaru,
  onMuatUlang,
}: ErrorScreenProps) {
  const konteks = KONTEKS[jenis];
  const { Icon } = konteks;
  const lead = jenis === "general" && pesan ? pesan : konteks.lead;
  const detail = jenis !== "general" && pesan && pesan !== konteks.lead ? pesan : null;

  return (
    <section className="error-screen" aria-labelledby="error-screen-title">
      <div className="error-screen-main">
        <span className="error-screen-tile" aria-hidden="true">
          <Icon size={40} strokeWidth={1.75} />
        </span>
        <p className="room-eyebrow">{konteks.eyebrow}</p>
        <h1 id="error-screen-title" className="room-page-title">
          {konteks.title}
        </h1>
        <p className="error-screen-lead room-lead">{lead}</p>
        {detail ? <p className="error-screen-detail small muted">{detail}</p> : null}

        <div className="error-screen-actions">
          {jenis === "general" && onMuatUlang ? (
            <button type="button" className="btn btn-primary" onClick={onMuatUlang}>
              <RotateCw size={16} aria-hidden="true" /> Muat ulang
            </button>
          ) : null}
          {jenis === "general" ? (
            <button type="button" className="btn btn-secondary" onClick={onMulaiBaru}>
              {konteks.aksiUtama}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onMulaiBaru}>
              {konteks.aksiUtama}
            </button>
          )}
          <Link className="btn btn-secondary" href="/">
            Kembali ke landing
          </Link>
        </div>
      </div>

      <aside className="error-screen-help" aria-label="Yang perlu Anda tahu">
        <p className="room-eyebrow">Yang perlu Anda tahu</p>
        <ul>
          {konteks.bantuan.map((butir) => (
            <li key={butir}>{butir}</li>
          ))}
        </ul>
        <p className="error-screen-help-note caption muted">
          BELA: draft untuk diperiksa sebelum lapor. Berkas siap kirim, Anda yang
          mengirim.
        </p>
      </aside>
    </section>
  );
}
