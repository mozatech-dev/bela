import { ArrowRight, FileText } from "lucide-react";
import VideoDialogButton from "./VideoDialogButton";
import { DEMO_URL, PROPOSAL_URL } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function FinalCta() {
  return (
    <section id="mulai" className="lp-section lp-cta" aria-labelledby="cta-title">
      <LandingDecor variant="cta" />
      <div className="lp-container">
        <p className="lp-eyebrow">Mulai</p>
        <h2 id="cta-title" className="lp-cta-title">
          Bukti Anda sudah ada. Mari jadi berkas.
        </h2>
        <p className="lp-lead lp-lead-soft lp-cta-desc">
          Buka ruang insiden di browser ini. Tanpa login, tanpa formulir panjang. Pilih Coba
          dengan data demo sintetis kalau ingin melihat alurnya lebih dulu.
        </p>

        <div className="lp-cta-actions">
          <a className="lp-btn lp-btn-primary" href={DEMO_URL}>
            Mulai buat laporan
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </a>
          <VideoDialogButton className="lp-btn lp-btn-secondary" showIcon>
            Tonton video
          </VideoDialogButton>
          <a
            className="lp-text-link"
            href={PROPOSAL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
            Baca proposal teknis (PDF, 9 halaman)
            <span className="lp-sr"> (membuka tab baru)</span>
          </a>
        </div>

        <p className="lp-cta-micro">
          Data demo sintetis berlabel · sesi terhapus otomatis dalam 24 jam · tidak ada yang
          dikirim tanpa Setujui dan Kirim ke bank.
        </p>
      </div>
    </section>
  );
}
