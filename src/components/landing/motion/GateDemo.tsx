"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  Clock,
  FileText,
  Lock,
  RotateCw,
  Send,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { DEMO_URL } from "@/lib/landing/content";
import styles from "./GateDemo.module.css";

type DemoState = "menunggu" | "disetujui" | "terkirim";
type FocusTarget = "primary" | "repeat";

const hydrateSubscribe = () => () => {};

const DOC_ITEMS = [
  "Form IASC — Rekening BCA 8830••••429",
  "Surat pengaduan bank — BCA",
  "Aduan CekRekening",
] as const;

const META_ROWS = [
  { label: "Pelapor", value: "Rina W. (sintetis)", tabular: false },
  { label: "Nominal", value: "Rp18.500.000", tabular: true },
  { label: "Waktu", value: "14 Des 2026 · 19:42 WIB", tabular: true },
  {
    label: "Rekening tujuan",
    value: "BCA 8830••••429 · Budi S. (sintetis)",
    tabular: true,
  },
] as const;

const STATUS: Record<
  DemoState,
  { label: string; icon: typeof Clock; chipClass: string }
> = {
  menunggu: {
    label: "Menunggu persetujuan Anda",
    icon: Clock,
    chipClass: "chipWaiting",
  },
  disetujui: {
    label: "Disetujui · berkas terkunci",
    icon: ShieldCheck,
    chipClass: "chipApproved",
  },
  terkirim: {
    label: "Terkirim",
    icon: Send,
    chipClass: "chipSent",
  },
};

const SHEET_STATUS: Record<DemoState, string> = {
  menunggu: "Belum ada yang dikirim.",
  disetujui: "Berkas dikunci. Belum ada yang dikirim.",
  terkirim:
    "Email ke bank terkirim (simulasi). Pengingat follow-up dijadwalkan.",
};

const HELPER_TEXT: Record<DemoState, string> = {
  menunggu:
    "Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan Kirim ke bank.",
  disetujui:
    "Ini aksi eksplisit kedua. Email ke bank baru terkirim setelah Anda menekan tombol ini.",
  terkirim: "",
};

const ANNOUNCEMENT = {
  approved:
    "Status berubah menjadi Disetujui. Berkas terkunci. Belum ada yang dikirim. Tekan Kirim ke bank untuk mengirim.",
  sent: "Simulasi selesai. Status Terkirim. Pengingat follow-up dijadwalkan.",
  cancelled:
    "Persetujuan dibatalkan. Dokumen kembali menjadi draf ber-watermark.",
  reset: "Simulasi diulang. Status Menunggu persetujuan Anda.",
} as const;

export type GateDemoProps = {
  /**
   * Tujuan tautan "Buka demo live" / "Mulai buat laporan".
   * Default DEMO_URL ("/ruang-insiden"); berikan URL absolut bila perlu.
   */
  demoHref?: string;
  className?: string;
};

export default function GateDemo({
  demoHref = DEMO_URL,
  className,
}: GateDemoProps) {
  const [state, setState] = useState<DemoState>("menunggu");
  const [announcement, setAnnouncement] = useState("");

  // SSR + render hidrasi pertama: false (fieldset disabled + alasan tampil).
  // Tanpa JavaScript, nilai server tetap false; setelah hidrasi menjadi true.
  const hydrated = useSyncExternalStore(
    hydrateSubscribe,
    () => true,
    () => false
  );

  const uid = useId();
  const titleId = `${uid}-title`;
  const helperId = `${uid}-helper`;

  const primaryRef = useRef<HTMLButtonElement>(null);
  const repeatRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<FocusTarget | null>(null);

  // Fokus berpindah setelah perubahan state yang dipicu pengguna.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const node = target === "primary" ? primaryRef.current : repeatRef.current;
    node?.focus();
  }, [state]);

  const isDraft = state === "menunggu";
  const status = STATUS[state];
  const StatusIcon = status.icon;
  const chipClass =
    status.chipClass === "chipApproved"
      ? styles.chipApproved
      : status.chipClass === "chipSent"
        ? styles.chipSent
        : styles.chipWaiting;

  function approve() {
    pendingFocus.current = "primary";
    setState("disetujui");
    setAnnouncement(ANNOUNCEMENT.approved);
  }

  function sendToBank() {
    pendingFocus.current = "repeat";
    setState("terkirim");
    setAnnouncement(ANNOUNCEMENT.sent);
  }

  function cancelApproval() {
    pendingFocus.current = "primary";
    setState("menunggu");
    setAnnouncement(ANNOUNCEMENT.cancelled);
  }

  function resetSimulation() {
    pendingFocus.current = "primary";
    setState("menunggu");
    setAnnouncement(ANNOUNCEMENT.reset);
  }

  const sheetLabel = isDraft
    ? "Contoh dokumen Form IASC berstatus draf"
    : "Contoh dokumen Form IASC berstatus final terkunci";

  return (
    <section
      className={`${styles.card}${className ? ` ${className}` : ""}`}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className={styles.srOnly}>
        Simulasi Gerbang 2 dengan data sintetis: contoh alur Setujui dan Kirim ke
        bank.
      </h2>

      <div className={styles.head}>
        <p className={styles.eyebrow} aria-hidden="true">
          Simulasi Gerbang 2 · data sintetis
        </p>
        <span key={state} className={`${styles.chip} ${chipClass}`}>
          <StatusIcon size={14} strokeWidth={2} aria-hidden="true" />
          {status.label}
        </span>
      </div>

      <div className={styles.metaBar}>
        <div className={styles.timerWrap}>
          <p
            className={styles.timer}
            role="timer"
            aria-live="off"
            aria-label="Contoh timer: 3 menit 12 detik. Berhenti saat tiga dokumen siap."
          >
            <Timer size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.tabular}>03:12</span>
          </p>
          <p
            className={`${styles.timerSecondary} ${
              state === "terkirim" ? "" : styles.reserveHidden
            }`}
          >
            Contoh total sampai terkirim: 04:05
          </p>
          <p className={styles.timerCaption}>
            Contoh timer · berhenti saat 3 dokumen siap
          </p>
        </div>
      </div>

      <div className={styles.docs}>
        <p className={styles.docsHead}>Dokumen · 3 siap</p>
        <ul className={styles.docList} aria-label="Contoh daftar tiga dokumen">
          {DOC_ITEMS.map((item) => (
            <li key={item} className={styles.docItem}>
              <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className={styles.docText}>
                {item}
                {!isDraft ? (
                  <span className={styles.finalMini}>final</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.sheet} role="group" aria-label={sheetLabel}>
        <p className={styles.sheetTitle}>
          Form IASC — Rekening BCA 8830••••429
        </p>
        <dl className={styles.meta}>
          {META_ROWS.map((row) => (
            <div key={row.label} className={styles.metaRow}>
              <dt className={styles.metaLabel}>{row.label}</dt>
              <dd
                className={`${styles.metaValue}${
                  row.tabular ? ` ${styles.tabular}` : ""
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <div className={styles.formRules} aria-hidden="true">
          <span />
          <span />
        </div>
        <div className={styles.stampSlot}>
          <span
            className={`${styles.stamp} ${styles.stampDraft} ${
              isDraft ? styles.stampOn : styles.stampOff
            }`}
            aria-hidden={!isDraft}
          >
            DRAF — BELUM DISETUJUI
          </span>
          <span
            className={`${styles.stamp} ${styles.stampFinal} ${
              isDraft ? styles.stampOff : styles.stampOn
            }`}
            aria-hidden={isDraft}
          >
            <Lock size={13} strokeWidth={2} aria-hidden="true" />
            FINAL · Berkas terkunci
          </span>
        </div>
        <p className={styles.sheetStatus}>{SHEET_STATUS[state]}</p>
        <p
          className={`${styles.hash} ${isDraft ? styles.hashHidden : ""}`}
          aria-hidden={isDraft}
        >
          sha256 9f2c…c41e (contoh)
        </p>
      </div>

      <fieldset className={styles.actionsFieldset} disabled={!hydrated}>
        <legend className={styles.srOnly}>Aksi Gerbang 2</legend>
        <div className={styles.actions}>
          {state === "menunggu" ? (
            <button
              ref={primaryRef}
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={approve}
              aria-describedby={helperId}
              disabled={!hydrated}
            >
              Setujui
            </button>
          ) : null}

          {state === "disetujui" ? (
            <>
              <button
                ref={primaryRef}
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={sendToBank}
                aria-describedby={helperId}
                disabled={!hydrated}
              >
                <Send size={16} strokeWidth={1.75} aria-hidden="true" />
                Kirim ke bank
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnGhost}`}
                onClick={cancelApproval}
                disabled={!hydrated}
              >
                Batalkan persetujuan
              </button>
            </>
          ) : null}

          {state === "terkirim" ? (
            <button
              ref={repeatRef}
              type="button"
              className={`${styles.btn} ${styles.btnGhost}`}
              onClick={resetSimulation}
              disabled={!hydrated}
            >
              <RotateCw size={16} strokeWidth={1.75} aria-hidden="true" />
              Ulangi simulasi
            </button>
          ) : null}
        </div>
        <p id={helperId} className={styles.helper}>
          {HELPER_TEXT[state]}
        </p>
        {!hydrated ? (
          <p className={styles.noJs} role="note">
            Aktifkan JavaScript untuk mencoba simulasi ini, atau{" "}
            <a className={styles.link} href={demoHref}>
              buka ruang insiden
            </a>
            .
          </p>
        ) : null}
      </fieldset>

      <p className={styles.foot}>
        Simulasi dengan data sintetis. Alur lengkapnya ada di ruang insiden.{" "}
        <a className={styles.link} href={demoHref}>
          Mulai buat laporan
        </a>
      </p>

      <p
        className={styles.srOnly}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>
    </section>
  );
}
