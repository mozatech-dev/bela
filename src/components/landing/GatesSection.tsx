import Image from "next/image";
import { Clock, Gauge, Send, ShieldCheck } from "lucide-react";
import { GATE1_CALLOUTS, GATE_FLOW } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

const CHIP_ICON = {
  waiting: Clock,
  approved: ShieldCheck,
  sent: Send,
} as const;

export default function GatesSection() {
  return (
    <section id="dua-gerbang" className="lp-section" aria-labelledby="gerbang-title">
      <LandingDecor variant="gates" />
      <div className="lp-container">
        <div className="lp-split">
          <div className="lp-split-aside">
            <p className="lp-eyebrow">Dua gerbang manusia</p>
            <h2 id="gerbang-title" className="lp-h2">
              Setujui mengunci berkas. Mengirim adalah keputusan kedua.
            </h2>
            <p className="lp-lead lp-lead-soft">
              Dua gerbang ini ditegakkan di server, bukan sekadar tombol di layar. Tidak ada
              jalur pintas.
            </p>

            <div className="lp-zero">
              <p className="lp-zero-value tabular">0</p>
              <p className="lp-zero-title">dokumen keluar tanpa Setujui.</p>
              <p className="lp-zero-body">
                Sebelum Gerbang 2 lulus, unduhan final dan email ke bank ditolak server. Yang
                bisa dilihat hanya pratinjau ber-watermark DRAF: BELUM DISETUJUI.
              </p>
            </div>
          </div>

          <div className="lp-split-body lp-gates">
            <article className="lp-gate" aria-labelledby="gerbang1-title">
              <p className="lp-gate-label">
                <Gauge size={18} strokeWidth={1.75} aria-hidden="true" />
                Gerbang 1 · Validasi fakta
              </p>
              <h3 id="gerbang1-title" className="lp-gate-title">
                Anda memeriksa setiap fakta sebelum berkas dianggap siap.
              </h3>
              <p className="lp-gate-body">
                Setiap field tampil dengan nilai, sumber bukti, dan tingkat keyakinan: Tinggi
                (≥ 85%), Sedang (70–84%), Rendah (&lt; 70%). Semua field bisa dikoreksi. Setiap
                koreksi merender ulang dokumen dan tercatat di jejak audit. Field berkeyakinan
                rendah atau berkonflik wajib Anda selesaikan sebelum lanjut.
              </p>

              <figure className="lp-gate1-figure">
                <div className="lp-shot-frame">
                  <Image
                    src="/landing/assets/03-review-field.webp"
                    alt="Potongan layar review: baris field dengan keyakinan 92% Sedang dan sumber bukti Teks chat · 18 Des 2026 13:10."
                    width={830}
                    height={1030}
                    sizes="(min-width: 1024px) 420px, 100vw"
                    unoptimized
                  />
                </div>
                <div className="lp-shot-frame lp-gate1-ktp">
                  <Image
                    src="/landing/assets/03-review-ktp.webp"
                    alt="Potongan layar review: pratinjau KTP diblur dengan label KTP diblur, hanya field yang perlu masuk berkas."
                    width={620}
                    height={330}
                    sizes="(min-width: 1024px) 420px, 100vw"
                    unoptimized
                  />
                </div>
                <figcaption className="lp-figcaption">
                  <span className="lp-fig-tag">Data sintetis</span>
                  Baris field dengan keyakinan dan chip sumber bukti; di bawahnya pratinjau KTP
                  diblur dengan labelnya.
                </figcaption>
              </figure>

              <ol className="lp-callouts">
                {GATE1_CALLOUTS.map((callout, index) => (
                  <li key={callout}>
                    <span className="lp-callout-num tabular" aria-hidden="true">
                      0{index + 1}
                    </span>
                    <span>{callout}</span>
                  </li>
                ))}
              </ol>
            </article>

            <article className="lp-gate" aria-labelledby="gerbang2-title">
              <p className="lp-gate-label">
                <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                Gerbang 2 · Persetujuan kirim
              </p>
              <h3 id="gerbang2-title" className="lp-gate-title">
                Setujui tidak mengirim otomatis.
              </h3>
              <p className="lp-gate-body">
                Tombol Setujui mengunci tiga dokumen dengan hash dan snapshot fakta. Setelah
                itu belum ada yang dikirim: dialog konfirmasi menyatakan jelas bahwa Anda masih
                perlu menekan Kirim ke bank. Kalau satu fakta diubah setelah Setujui,
                persetujuan dicabut dan Anda wajib menyetujui ulang.
              </p>

              <figure className="lp-flow-figure">
                <ol className="lp-flow" aria-label="Alur tiga keadaan Gerbang 2">
                  {GATE_FLOW.map((item, index) => {
                    if (item.kind === "arrow") {
                      return (
                        <li key={`arrow-${index}`} className="lp-flow-arrow">
                          <span aria-hidden="true" className="lp-flow-arrow-line" />
                          <span className="lp-flow-arrow-label">
                            <span aria-hidden="true" className="lp-flow-arrow-down">
                              ↓
                            </span>
                            {item.label}
                          </span>
                        </li>
                      );
                    }
                    const Icon = CHIP_ICON[item.chipTone];
                    return (
                      <li key={item.chip} className="lp-flow-state">
                        <span className={`lp-chip-status lp-chip-${item.chipTone}`}>
                          <Icon size={14} strokeWidth={2} aria-hidden="true" />
                          {item.chip}
                        </span>
                        <p className="lp-flow-text">{item.text}</p>
                        {item.action ? (
                          <span className="lp-flow-btn" aria-hidden="true">
                            {item.action}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
                <figcaption className="lp-sr">
                  Alur tiga keadaan: Menunggu persetujuan Anda, lalu Anda menekan Setujui
                  menjadi Disetujui dan berkas terkunci, belum ada yang dikirim; lalu Anda
                  menekan Kirim ke bank menjadi Terkirim.
                </figcaption>
              </figure>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
