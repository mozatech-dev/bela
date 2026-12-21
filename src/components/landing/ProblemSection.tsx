import { STATS } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function ProblemSection() {
  return (
    <section id="masalah" className="lp-section" aria-labelledby="masalah-title">
      <LandingDecor variant="problem" />
      <div className="lp-container">
        <div className="lp-split">
          <div className="lp-split-aside">
            <p className="lp-eyebrow">Masalah</p>
            <h2 id="masalah-title" className="lp-h2">
              Uang berpindah dalam 30–60 menit. Laporan baru datang setelah 12 jam.
            </h2>
            <p className="lp-lead lp-lead-soft">
              Korban penipuan belanja online sudah memegang buktinya. Yang belum ada: satu
              tempat yang merapikan bukti itu menjadi berkas yang bisa segera dikirim.
            </p>
          </div>

          <div className="lp-split-body">
            <dl className="lp-stats">
              {STATS.map((stat) => (
                <div key={stat.value} className="lp-stat">
                  <dt className="lp-stat-label">
                    {stat.text}{" "}
                    <span className="lp-stat-source">{stat.source}</span>
                  </dt>
                  <dd className="lp-stat-value tabular">{stat.value}</dd>
                </div>
              ))}
            </dl>

            <figure className="lp-golden">
              <div className="lp-golden-labels" aria-hidden="true">
                <span className="lp-golden-label-gold">Jendela emas · 30–60 menit</span>
                <span className="lp-golden-label-end">12 jam</span>
              </div>
              <div
                className="lp-golden-track"
                role="img"
                aria-label="Diagram garis waktu 12 jam sejak transfer. Segmen jendela emas 30–60 menit ditandai di bagian paling awal dan diperlebar agar terbaca; bagian lain mewakili sisa waktu hingga 12 jam."
              >
                <span className="lp-golden-segment" />
              </div>
              <figcaption className="lp-figcaption">
                Garis waktu 12 jam sejak transfer. Jendela emas 30–60 menit ada di bagian
                paling awal, segmennya diperlebar agar terbaca, skalanya tetap 12 jam.
              </figcaption>
            </figure>

            <p className="lp-compare">
              <strong>Target BELA:</strong> &lt; 5 menit dari unggah bukti ke tiga dokumen
              siap. Ini waktu merapikan berkas, bukan waktu Anda melapor ke bank.
            </p>

            <p className="lp-pivot">
              Korban tidak kekurangan informasi. Yang kurang adalah alat untuk mengubah
              bukti berserakan menjadi laporan siap kirim.
            </p>

            <p className="lp-fineprint">
              Sumber: GASA State of Scams in Indonesia 2026 (rilis 17 Nov 2026; Bisnis.com,
              Katadata, Liputan6) untuk Rp104,3 T, 112%, 3%, dan 12%; IASC/OJK via Kontan
              (17 Nov 2026) untuk 80%; Satgas PASTI OJK via Kontan (17 Nov 2026) untuk 30–60
              menit.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
