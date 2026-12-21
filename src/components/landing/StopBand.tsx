import { Clock } from "lucide-react";
import LandingDecor from "./LandingDecor";

export default function StopBand() {
  return (
    <section className="lp-stopband" aria-labelledby="stop-title">
      <LandingDecor variant="stopband" />
      <div className="lp-container lp-stopband-inner">
        <img
          className="lp-stopband-logo"
          src="/landing/brand/bela-logo-tile-white.svg"
          alt="BELA"
          width={136}
          height={30}
          loading="lazy"
          decoding="async"
        />
        <p className="lp-eyebrow lp-eyebrow-light">Langkah 6</p>
        <h2 id="stop-title" className="lp-stopband-title">
          Berhenti untuk manusia
          <span className="lp-stopband-dot" aria-hidden="true">
            .
          </span>
        </h2>
        <p className="lp-stopband-body">
          Di titik ini agen selesai. Timer berhenti saat tiga dokumen siap. Belum ada satu pun
          yang dikirim, dan tidak akan, sampai Anda memeriksa lalu menekan Setujui.
        </p>
        <p className="lp-stopband-chip">
          <Clock size={14} strokeWidth={2} aria-hidden="true" />
          Menunggu persetujuan Anda
        </p>
      </div>
    </section>
  );
}
