"use client";

import { useId, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { Play, X } from "lucide-react";
import { VIDEO_POSTER_URL, VIDEO_SUMMARY, VIDEO_URL } from "@/lib/landing/content";

type VideoDialogButtonProps = {
  children: ReactNode;
  className?: string;
  showIcon?: boolean;
};

export default function VideoDialogButton({
  children,
  className = "",
  showIcon = false,
}: VideoDialogButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const titleId = useId();

  function openDialog() {
    setVideoError(false);
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function handleClose() {
    setOpen(false);
    setVideoError(false);
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) closeDialog();
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={openDialog}
        aria-haspopup="dialog"
      >
        {showIcon ? <Play size={16} aria-hidden="true" /> : null}
        {children}
      </button>

      <dialog
        ref={dialogRef}
        className="lp-dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClose={handleClose}
        onClick={handleBackdropClick}
      >
        <div className="lp-dialog-panel">
          <div className="lp-dialog-head">
            <h2 id={titleId} className="lp-dialog-title">
              Demo BELA · alur lengkap dalam 151 detik
            </h2>
            <button
              type="button"
              className="lp-btn lp-btn-secondary lp-btn-sm lp-dialog-close"
              onClick={closeDialog}
              aria-label="Tutup dialog video"
            >
              <X size={16} aria-hidden="true" />
              Tutup
            </button>
          </div>

          {videoError ? (
            <p className="lp-dialog-error" role="alert">
              Video belum bisa dimuat.{" "}
              <a href={VIDEO_URL} target="_blank" rel="noopener noreferrer">
                Buka berkas video langsung
              </a>
              .
            </p>
          ) : null}

          {open ? (
            <video
              className="lp-video"
              controls
              preload="none"
              poster={VIDEO_POSTER_URL}
              width={1280}
              height={720}
              playsInline
              onError={() => setVideoError(true)}
            >
              <source src={VIDEO_URL} type="video/mp4" />
              <p>
                Video belum bisa dimuat.{" "}
                <a href={VIDEO_URL}>Buka berkas video langsung</a>.
              </p>
            </video>
          ) : null}

          <p className="lp-dialog-caption">
            Rekaman satu kali jalan tanpa potongan (server lokal mode demo/fixture/sandbox,
            build main yang sama; URL publik tampil di penutup): consent, dua bukti sintetis
            case-03, dua pertanyaan balik, enam langkah agen, koreksi Gerbang 1, tiga dokumen
            draf, Setujui, Kirim ke bank, layar terkirim, follow-up. Tanpa audio; takarir
            Bahasa Indonesia terbakar.
          </p>

          <div className="lp-dialog-summary">
            <p className="lp-dialog-summary-title">Yang terlihat di video:</p>
            <ol>
              {VIDEO_SUMMARY.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>

          <p className="lp-dialog-note">Video dengan takarir Bahasa Indonesia (tanpa audio). Semua data sintetis.</p>
        </div>
      </dialog>
    </>
  );
}
