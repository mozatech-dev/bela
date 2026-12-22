"use client";

import type { EventAgen, InsidenUI, StatusLangkah } from "@/lib/ui/types";
import { formatDurasi, formatJamWib } from "@/lib/ui/format";
import {
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  FileSearch,
  LoaderCircle,
  Minus,
  Send,
  ShieldCheck,
  Upload,
} from "./icons";

interface BaseStep {
  n: number;
  judul: string;
  deskripsi: string;
  tools: string[];
}

export const BASE_STEPS: readonly BaseStep[] = [
  {
    n: 1,
    judul: "Kumpulkan bukti",
    deskripsi: "Baca bukti yang diunggah dan ambil fakta penting.",
    tools: ["vision.extract"],
  },
  {
    n: 2,
    judul: "Susun kronologi",
    deskripsi: "Urutkan kejadian dan tandai fakta yang belum ada.",
    tools: [],
  },
  {
    n: 3,
    judul: "Periksa lawan transaksi",
    deskripsi: "Cek domain, tautan, dan riwayat laporan rekening.",
    tools: ["rdap.lookup", "webrisk.lookup", "laporan.search"],
  },
  {
    n: 4,
    judul: "Pilih jalur laporan",
    deskripsi: "Tentukan dokumen yang perlu disiapkan untuk kasus ini.",
    tools: [],
  },
  {
    n: 5,
    judul: "Rakit dokumen",
    deskripsi: "Susun tiga dokumen draf untuk Anda periksa.",
    tools: ["pdf.render"],
  },
  {
    n: 6,
    judul: "Berhenti untuk manusia",
    deskripsi: "Tunggu Anda memeriksa fakta dan menekan Setujui.",
    tools: [],
  },
];

function StatusIcon({ status }: { status: StatusLangkah }) {
  if (status === "selesai") return <CircleCheck size={20} />;
  if (status === "berjalan") return <LoaderCircle size={20} className="spin" />;
  if (status === "sebagian" || status === "gagal") return <CircleAlert size={20} />;
  if (status === "dilewati") return <Minus size={20} />;
  return <Circle size={20} />;
}

function labelStatus(status: StatusLangkah): string {
  switch (status) {
    case "selesai":
      return "Selesai";
    case "berjalan":
      return "Sedang memeriksa…";
    case "sebagian":
      return "Sebagian";
    case "gagal":
      return "Gagal";
    case "dilewati":
      return "Dilewati";
    default:
      return "Menunggu";
  }
}

function EventIcon({ event }: { event: EventAgen }) {
  if (event.jenis === "tanya") return <CircleHelp size={16} />;
  if (event.jenis === "jawab") return <Check size={16} />;
  if (event.jenis === "gerbang") return <ShieldCheck size={16} />;
  if (event.jenis === "kirim") return <Send size={16} />;
  if (event.jenis === "galat") return <CircleAlert size={16} />;
  if (event.jenis === "unggah") return <Upload size={16} />;
  if (event.jenis === "tool") return <FileSearch size={16} />;
  return <StatusIcon status={event.status} />;
}

function durasiBerjalan(ev: EventAgen | undefined, nowMs: number): number | null {
  if (!ev) return null;
  if (ev.durasiMs !== null && ev.durasiMs !== undefined) return ev.durasiMs;
  if (ev.status === "berjalan" && ev.mulai) {
    const start = Date.parse(ev.mulai);
    if (!Number.isNaN(start)) return Math.max(0, nowMs - start);
  }
  return null;
}

function teksGerbang(insiden: InsidenUI): string {
  if (insiden.status === "disetujui") {
    const jam = formatJamWib(insiden.gerbang.gerbang2.pada);
    return jam !== "-" ? `Disetujui ${jam}` : "Disetujui";
  }
  if (insiden.status === "terkirim") {
    const jam = formatJamWib(insiden.pengiriman.dikirimPada);
    return jam !== "-" ? `Terkirim ${jam}` : "Terkirim";
  }
  if (insiden.status === "menunggu") {
    const adaPertanyaan = insiden.pertanyaan.some((q) => q.status === "terbuka");
    if (adaPertanyaan) return "Menunggu Anda menjawab pertanyaan";
    const docsSiap = insiden.dokumen.some(
      (d) => d.status === "siap" || d.status === "draft" || d.status === "final",
    );
    if (docsSiap) return "Menunggu Anda memeriksa fakta dan menekan Setujui";
  }
  return "Belum berjalan";
}

export interface TimelineAgenProps {
  insiden: InsidenUI;
  nowMs: number;
}

export default function TimelineAgen({ insiden, nowMs }: TimelineAgenProps) {
  const events = insiden.timelineAgen;
  const extraAwal = events.filter(
    (e) => e.jenis === "unggah" || (e.langkah === 0 && e.jenis !== "langkah"),
  );
  const extraAkhir = events.filter(
    (e) =>
      e.langkah > 6 &&
      e.jenis !== "langkah" &&
      !extraAwal.includes(e),
  );
  const extraLain = events.filter(
    (e) =>
      !extraAwal.includes(e) &&
      !extraAkhir.includes(e) &&
      !(e.langkah >= 1 && e.langkah <= 6 && e.jenis === "langkah") &&
      !(e.langkah >= 1 && e.langkah <= 6),
  );

  const renderEventRow = (ev: EventAgen, key: string) => (
    <li key={key} className="tl-item">
      <div className={`tl-rail tl-rail-${ev.status}`}>
        <EventIcon event={ev} />
      </div>
      <div>
        <div className="tl-head">
          <p className="tl-title">{ev.judul}</p>
          {durasiBerjalan(ev, nowMs) !== null ? (
            <span className="tl-duration">{formatDurasi(durasiBerjalan(ev, nowMs))}</span>
          ) : null}
        </div>
        {ev.ringkasan ? <p className="tl-summary">{ev.ringkasan}</p> : null}
        <span className={`tl-status-label ${ev.status}`}>{labelStatus(ev.status)}</span>
        {ev.tool && ev.tool.length > 0 ? (
          <div className="tl-tools">
            {ev.tool.map((t) => (
              <span key={t} className="chip-tool">
                {t}
              </span>
            ))}
          </div>
        ) : null}
        {ev.detail ? <p className="tl-detail">{ev.detail}</p> : null}
      </div>
    </li>
  );

  return (
    <section className="timeline-wrap" aria-labelledby="timeline-title">
      <p className="room-eyebrow">Jejak agen</p>
      <div className="row-wrap" style={{ justifyContent: "space-between", marginBottom: 4 }}>
        <h2 id="timeline-title" style={{ margin: 0 }}>
          Timeline agen
        </h2>
        <span className="caption muted">6 langkah · jejak audit</span>
      </div>
      <ol className="timeline">
        {extraAwal.map((e, i) => renderEventRow(e, e.id || `awal-${i}`))}

        {BASE_STEPS.map((step) => {
          const stepEvents = events.filter((e) => e.langkah === step.n);
          const primary =
            stepEvents.find((e) => e.jenis === "langkah") ?? stepEvents[0] ?? undefined;
          const subEvents = stepEvents.filter((e) => e !== primary);
          const status: StatusLangkah = primary?.status ?? "menunggu";
          const durasi = durasiBerjalan(primary, nowMs);
          let ringkasan = primary?.ringkasan ?? "";
          if (!ringkasan) {
            if (step.n === 6) ringkasan = teksGerbang(insiden);
            else if (status === "berjalan") ringkasan = "Sedang memeriksa…";
            else if (status === "selesai") ringkasan = "Selesai";
            else if (status === "gagal" || status === "sebagian") {
              ringkasan = primary?.detail ?? "Langkah tidak selesai penuh.";
            } else ringkasan = "Belum berjalan";
          }
          const tools =
            primary?.tool && primary.tool.length > 0
              ? primary.tool
              : status !== "menunggu" && status !== "dilewati"
                ? step.tools
                : [];
          return (
            <li key={step.n} className="tl-item">
              <div className={`tl-rail tl-rail-${status}`} aria-hidden="true">
                <StatusIcon status={status} />
              </div>
              <div>
                <div className="tl-head">
                  <p className="tl-title">
                    <span className="tl-num">{step.n}</span>
                    {primary?.judul || step.judul}
                  </p>
                  {durasi !== null ? (
                    <span className="tl-duration" aria-label={`Durasi ${formatDurasi(durasi)}`}>
                      {formatDurasi(durasi)}
                    </span>
                  ) : null}
                </div>
                <p className="tl-summary">{ringkasan}</p>
                <span className={`tl-status-label ${status}`}>
                  <StatusIcon status={status} />
                  <span>{labelStatus(status)}</span>
                </span>
                {status === "menunggu" && step.deskripsi ? (
                  <p className="tl-summary muted">{step.deskripsi}</p>
                ) : null}
                {tools.length > 0 ? (
                  <div className="tl-tools">
                    {tools.map((t) => (
                      <span key={t} className="chip-tool">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
                {primary?.detail ? <p className="tl-detail">{primary.detail}</p> : null}
                {primary?.termasukWaktuTungguJawaban ? (
                  <p className="caption muted" style={{ margin: "4px 0 0" }}>
                    Termasuk waktu tunggu jawaban Anda.
                  </p>
                ) : null}

                {subEvents.length > 0 ? (
                  <ul className="tl-sub-events">
                    {subEvents.map((ev, i) => (
                      <li key={ev.id || `${step.n}-sub-${i}`} className="tl-sub-event">
                        <span aria-hidden="true" style={{ marginTop: 3 }}>
                          <EventIcon event={ev} />
                        </span>
                        <span>
                          <strong>{ev.judul}</strong>
                          {ev.ringkasan ? `: ${ev.ringkasan}` : ""}
                          {ev.jenis === "tanya" || ev.jenis === "jawab" ? (
                            <span className="caption muted"> · {labelStatus(ev.status)}</span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </li>
          );
        })}

        {extraLain.map((e, i) => renderEventRow(e, e.id || `lain-${i}`))}
        {extraAkhir.map((e, i) => renderEventRow(e, e.id || `akhir-${i}`))}
      </ol>
    </section>
  );
}
