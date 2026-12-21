import { ArrowRight, FileText } from "lucide-react";
import GateDemo from "./motion/GateDemo";
import VideoDialogButton from "./VideoDialogButton";
import { DEMO_URL, HERO_FACTS, PROPOSAL_URL } from "@/lib/landing/content";

export default function Hero() {
  return (
    <section className="lp-hero" aria-labelledby="hero-title">     
      <HeroBackdrop />
      <div className="lp-container">
        <div className="lp-hero-grid">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow lp-eyebrow-hero">
              Agen tanggap darurat penipuan belanja online
            </p>

            <h1 id="hero-title" className="lp-hero-title">
              Bukti jadi berkas
              <span className="lp-hero-dot" aria-hidden="true">
                .
              </span>
            </h1>

            <p className="lp-lead">
              BELA mengubah screenshot chat, bukti transfer, dan mutasi yang berserakan
              menjadi tiga dokumen siap kirim. Agen bekerja sampai gerbang terakhir, lalu
              berhenti. Anda yang memeriksa. Anda yang mengirim.
            </p>

            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-primary" href={DEMO_URL}>
                Buka demo live
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </a>
              <VideoDialogButton className="lp-btn lp-btn-secondary" showIcon>
                Tonton video · 151 detik
              </VideoDialogButton>
            </div>

            <p className="lp-hero-tertiary">
              <a href={PROPOSAL_URL} target="_blank" rel="noopener noreferrer">
                <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                Baca proposal teknis
                <span className="lp-sr"> (PDF 9 halaman, membuka tab baru)</span>
              </a>
            </p>

            <p className="lp-hero-micro">
              Tanpa login · data demo sintetis · sesi terhapus otomatis dalam 24 jam
            </p>
          </div>

          <div className="lp-hero-demo">
            <GateDemo />
          </div>
        </div>

        <dl className="lp-factstrip" aria-label="Fakta singkat BELA">
          {HERO_FACTS.map((fact) => (
            <div key={fact.value} className="lp-factstrip-cell">
              <dt className="lp-factstrip-label">{fact.label}</dt>
              <dd className="lp-factstrip-value tabular">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function HeroBackdrop() {
  return (
    <div className="lp-hero-backdrop" aria-hidden="true">
      <svg
        className="lp-hero-contours"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g fill="none" stroke="#0B4F55" strokeWidth="1.25">
          <path d="M-90 790 C170 690 300 845 560 765 C760 705 900 790 1130 725 C1290 680 1390 745 1530 700" />
          <path d="M-90 740 C160 645 310 795 555 718 C750 660 895 742 1125 678 C1285 635 1395 695 1530 652" />
          <path d="M-90 690 C150 600 320 745 550 672 C740 615 890 695 1120 632 C1280 590 1400 645 1530 605" />
          <path d="M-90 640 C145 558 330 698 545 628 C735 575 885 650 1115 588 C1275 548 1405 598 1530 560" />
          <path d="M980 -70 C1110 55 1260 35 1530 165" />
          <path d="M945 -35 C1085 100 1255 85 1530 225" />
          <path d="M910 5 C1060 150 1250 140 1530 290" />
          <path d="M880 50 C1040 205 1245 200 1530 360" />
          <path d="M-70 120 C120 210 260 150 430 245" />
          <path d="M-70 75 C115 160 270 105 445 195" />
        </g>
      </svg>
    </div>
  );
}

