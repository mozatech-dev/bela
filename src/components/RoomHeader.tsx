"use client";

import Link from "next/link";

import type { InsidenUI } from "@/lib/ui/types";
import { NAV_LINKS } from "@/lib/landing/content";
import { formatTimer } from "@/lib/ui/format";
import { timerBeku } from "@/lib/ui/timer";
import { ArrowLeft, Clock, LoaderCircle, Send, ShieldCheck, Timer, Trash2 } from "./icons";

export function statusText(status: InsidenUI["status"]): string {
  switch (status) {
    case "menunggu":
      return "Menunggu";
    case "memeriksa":
      return "Memeriksa";
    case "disetujui":
      return "Disetujui";
    case "terkirim":
      return "Terkirim";
    default:
      return "Menunggu";
  }
}

export function subStatusText(inc: InsidenUI): string {
  if (inc.status === "menunggu") {
    const pendingQ = inc.pertanyaan.filter(
      (q) =>
        q.status === "terbuka" &&
        (q.jawaban === null || q.jawaban === undefined),
    ).length;
    if (inc.subStatus === "menunggu_jawaban" || pendingQ > 0) {
      return "Menunggu jawaban Anda";
    }
    if (inc.subStatus === "terhenti") return "Terhenti, perlu dicoba lagi";
    if (inc.subStatus === "menunggu_persetujuan") return "Menunggu persetujuan Anda";
    const docsReady =
      inc.dokumen.length > 0 &&
      inc.dokumen.every(
        (d) => d.status === "siap" || d.status === "draft" || d.status === "final",
      );
    if (docsReady) return "Menunggu persetujuan Anda";
    if (inc.bukti.length === 0 && inc.laporan.evidence.length === 0) {
      return "Menunggu bukti";
    }
    return inc.subStatus === "menunggu_bukti" ? "Menunggu bukti" : "Menunggu Anda";
  }
  if (inc.status === "memeriksa") {
    const running = inc.timelineAgen.find((e) => e.status === "berjalan");
    if (running && running.langkah >= 1 && running.langkah <= 6) {
      return `Langkah ${running.langkah} dari 6 · ${running.judul}`;
    }
    const maxStep = inc.timelineAgen
      .filter((e) => e.langkah >= 1 && e.langkah <= 6)
      .reduce((m, e) => Math.max(m, e.langkah), 0);
    if (maxStep > 0) return `Langkah ${maxStep} dari 6`;
    return "Sedang memeriksa bukti";
  }
  if (inc.status === "disetujui") {
    if (inc.subStatus === "sedang_mengirim" || inc.pengiriman.status === "mengirim") {
      return "Sedang mengirim…";
    }
    return "Siap dikirim";
  }
  return "Terkirim";
}

function StatusIcon({ status }: { status: InsidenUI["status"] }) {
  if (status === "memeriksa") return <LoaderCircle size={16} className="spin" />;
  if (status === "disetujui") return <ShieldCheck size={16} />;
  if (status === "terkirim") return <Send size={16} />;
  return <Clock size={16} />;
}

export interface RoomHeaderProps {
  insiden: InsidenUI | null;
  timerMs: number;
  onDelete?: () => void;
  sedangMengirim?: boolean;
}

export default function RoomHeader({
  insiden,
  timerMs,
  onDelete,
  sedangMengirim = false,
}: RoomHeaderProps) {
  const frozen = insiden ? timerBeku(insiden.timer) : false;
  const docsSiap = insiden
    ? insiden.dokumen.filter(
        (d) => d.status === "siap" || d.status === "draft" || d.status === "final",
      ).length
    : 0;
  const timerStarted = Boolean(insiden?.timer.mulaiPada);
  const timerLabel = frozen
    ? `${formatTimer(timerMs)} · ${docsSiap > 0 ? `${docsSiap} dokumen siap` : "dokumen siap"}`
    : formatTimer(timerMs);

  return (
    <header className="room-header">
      <div className="room-header-inner">
        <Link className="wordmark" href="/" aria-label="BELA: kembali ke landing">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="wordmark-logo"
            src="/landing/brand/bela-logo-tile.svg"
            alt="BELA"
            width={118}
            height={26}
            decoding="async"
          />
        </Link>
        <div className="header-context">
          {insiden ? (
            <>
              <span className="incident-id" title={`Insiden #${insiden.id}`}>
                Insiden #{insiden.id}
              </span>
              {insiden.modeDemoSintetis ? (
                <span className="chip chip-demo">Data sintetis</span>
              ) : null}
            </>
          ) : (
            <span className="chip chip-demo">Data sintetis</span>
          )}
        </div>

        <nav className="room-nav" aria-label="Navigasi ke landing BELA">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={`/${link.href}`}>
              {link.label}
            </a>
          ))}
        </nav>

        {insiden ? (
          <div className="header-right">
            <div className="header-status-wrap">
              <span
                className={`chip chip-status status-${insiden.status}`}
                aria-live="polite"
                role="status"
              >
                <StatusIcon status={insiden.status} />
                <span>{statusText(insiden.status)}</span>
              </span>
              <span className="header-sub">
                {sedangMengirim ? "Sedang mengirim…" : subStatusText(insiden)}
              </span>
            </div>
            <span
              className="chip chip-timer"
              role="timer"
              aria-live="off"
              title={
                timerStarted
                  ? frozen
                    ? "Timer berhenti saat dokumen siap"
                    : "Timer berjalan sejak bukti pertama diunggah"
                  : "Timer mulai saat bukti pertama diunggah"
              }
            >
              <Timer size={16} />
              <span className="tabular">{timerLabel}</span>
            </span>
            {onDelete ? (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label="Hapus insiden"
                title="Hapus insiden"
                onClick={onDelete}
              >
                <Trash2 size={20} />
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="header-cta-wrap">
          <Link className="btn btn-primary btn-sm room-header-cta" href="/">
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            Kembali ke landing
          </Link>
        </div>
      </div>
    </header>
  );
}
