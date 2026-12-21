import { ArrowRight, FileText } from "lucide-react";
import GateDemo from "./motion/GateDemo";
import VideoDialogButton from "./VideoDialogButton";
import { DEMO_URL, HERO_FACTS, PROPOSAL_URL } from "@/lib/landing/content";

export default function Hero() {
  return (
    <section className="lp-hero" aria-labelledby="hero-title">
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
                <span className="lp-sr"> (PDF 6 halaman, membuka tab baru)</span>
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
