"use client";

import { CircleAlert, Clock, FileSearch, RotateCw, ShieldAlert } from "./icons";

export function LoadingRoom() {
  return (
    <div aria-busy="true" aria-live="polite">
      <p className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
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

export default function ErrorScreen({
  jenis,
  pesan,
  onMulaiBaru,
  onMuatUlang,
}: ErrorScreenProps) {
  if (jenis === "not_found") {
    return (
      <div className="error-screen">
        <FileSearch size={28} className="error-screen-icon" aria-hidden="true" />
        <h1>Ruang insiden tidak ditemukan</h1>
        <p className="muted">
          Tautan mungkin sudah kedaluwarsa atau insiden sudah dihapus.
        </p>
        <button type="button" className="btn btn-primary" onClick={onMulaiBaru}>
          Buka ruang insiden baru
        </button>
      </div>
    );
  }
  if (jenis === "session_invalid") {
    return (
      <div className="error-screen">
        <ShieldAlert size={28} className="error-screen-icon" aria-hidden="true" />
        <h1>Sesi tidak berlaku</h1>
        <p className="muted">
          Sesi Anda tidak dikenali. Insiden mungkin masih tersimpan sampai 24 jam, tetapi
          ruang ini hanya bisa dibuka dengan sesi yang sama.
        </p>
        <button type="button" className="btn btn-primary" onClick={onMulaiBaru}>
          Buka ruang insiden baru
        </button>
      </div>
    );
  }
  if (jenis === "expired") {
    return (
      <div className="error-screen">
        <Clock size={28} className="error-screen-icon" aria-hidden="true" />
        <h1>Sesi ini sudah berakhir</h1>
        <p className="muted">
          Data dihapus otomatis setelah 24 jam. Dokumen yang sudah Anda unduh tetap milik
          Anda.
        </p>
        <button type="button" className="btn btn-primary" onClick={onMulaiBaru}>
          Mulai insiden baru
        </button>
      </div>
    );
  }
  return (
    <div className="error-screen">
      <CircleAlert size={28} className="error-screen-icon" aria-hidden="true" />
      <h1>Ada gangguan di layar ini</h1>
      <p className="muted">
        {pesan ?? "Data insiden Anda tidak hilang. Muat ulang untuk mencoba lagi."}
      </p>
      <div className="btn-row">
        {onMuatUlang ? (
          <button type="button" className="btn btn-primary" onClick={onMuatUlang}>
            <RotateCw size={16} aria-hidden="true" /> Muat ulang
          </button>
        ) : null}
        <button type="button" className="btn btn-secondary" onClick={onMulaiBaru}>
          Mulai insiden baru
        </button>
      </div>
    </div>
  );
}
