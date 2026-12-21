import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { DEMO_URL } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function ProductTour() {
  return (
    <section id="bukti" className="lp-section" aria-labelledby="bukti-title">
      <LandingDecor variant="tour" />
      <div className="lp-container">
        <div className="lp-section-head">
          <p className="lp-eyebrow">Bukti produk</p>
          <h2 id="bukti-title" className="lp-h2">
            Tangkapan layar dari demo yang sekarang berjalan.
          </h2>
          <p className="lp-lead lp-lead-soft">
            Semua gambar di bawah diambil dari deployment publik BELA dengan data sintetis
            berlabel. Bukan mockup.
          </p>
        </div>

        <div className="lp-tour">
          <div className="lp-tour-pair">
            <figure className="lp-tour-figure">
              <div className="lp-shot-frame">
                <Image
                  src="/landing/assets/01-mulai.webp"
                  alt='Tangkapan layar halaman mulai BELA: judul "Mulai dari bukti yang Anda punya", tiga contoh bukti, area unggah, dan blok privasi.'
                  width={1200}
                  height={750}
                  sizes="(min-width: 900px) 560px, 100vw"
                  unoptimized
                />
              </div>
              <figcaption className="lp-figcaption">
                <span className="lp-fig-tag">Data sintetis</span>
                <strong>Mulai dan unggah.</strong> Mulai dari bukti yang Anda punya. Consent
                dicentang sendiri, lalu unggah screenshot chat, bukti transfer, atau mutasi.
                Tombol Coba dengan data demo sintetis tersedia tanpa login.
              </figcaption>
            </figure>

            <figure className="lp-tour-figure">
              <div className="lp-shot-frame">
                <Image
                  src="/landing/assets/02-langkah.webp"
                  alt="Tangkapan layar ruang insiden BELA saat agen bekerja: timeline enam langkah dengan status memeriksa."
                  width={1200}
                  height={1042}
                  sizes="(min-width: 900px) 560px, 100vw"
                  unoptimized
                />
              </div>
              <figcaption className="lp-figcaption">
                <span className="lp-fig-tag">Data sintetis</span>
                <strong>Enam langkah.</strong> Enam langkah berjalan di satu timeline. Status
                berubah dari memeriksa menjadi menunggu saat agen butuh jawaban atau sudah
                selesai.
              </figcaption>
            </figure>
          </div>

          <figure className="lp-tour-figure lp-tour-figure-wide">
            <div className="lp-tour-reviewgrid">
              <div className="lp-shot-frame">
                <Image
                  src="/landing/assets/03-review.webp"
                  alt="Tangkapan layar layar review BELA di desktop: panel data laporan dengan tingkat keyakinan, bukti KTP yang diblur, dan tombol Setujui."
                  width={1200}
                  height={1833}
                  sizes="(min-width: 900px) 620px, 100vw"
                  unoptimized
                />
              </div>
              <div className="lp-shot-frame">
                <Image
                  src="/landing/assets/03-review-docs.webp"
                  alt="Potongan layar review: panel dokumen dengan ringkasan tiga poin, tautan pratinjau, dan tombol Salin ke WhatsApp, berlabel Draft siap unggah, belum dikirim."
                  width={680}
                  height={1780}
                  sizes="(min-width: 900px) 360px, 100vw"
                  unoptimized
                />
              </div>
            </div>
            <figcaption className="lp-figcaption">
              <span className="lp-fig-tag">Data sintetis</span>
              <strong>Layar review.</strong> Gerbang 1 dan Gerbang 2 di layar yang sama. Field
              menampilkan keyakinan dan sumber; KTP diblur; dokumen ber-watermark DRAF menunggu
              Setujui. Contoh ini memakai satu rekening tujuan: tiga dokumen draf, Form IASC,
              surat pengaduan bank, dan aduan CekRekening.
            </figcaption>
          </figure>

          <div className="lp-tour-mobile-row">
            <figure className="lp-tour-figure lp-tour-figure-mobile">
              <div className="lp-tour-mobilepair">
                <div className="lp-shot-frame">
                  <Image
                    src="/landing/assets/04-review-ponsel-atas.webp"
                    alt="Tangkapan layar tampilan ponsel 390×844 layar review BELA: satu kolom, blok KTP diblur, dan field laporan."
                    width={780}
                    height={2300}
                    sizes="(min-width: 900px) 300px, 70vw"
                    unoptimized
                  />
                </div>
              </div>
              <figcaption className="lp-figcaption">
                <span className="lp-fig-tag">Data sintetis</span>
                <strong>Ponsel 390×844.</strong> Tampilan ponsel 390×844: satu kolom, tombol
                Setujui menempel di bawah, dengan alasan tertulis saat belum aktif.
              </figcaption>
            </figure>

            <figure className="lp-tour-figure lp-tour-figure-e">
              <div className="lp-shot-frame">
                <Image
                  src="/landing/assets/05-terkirim.webp"
                  alt="Tangkapan layar layar terkirim BELA: status Terkirim, dokumen final siap unduh, ringkasan tiga poin, dan jadwal follow-up."
                  width={1200}
                  height={1359}
                  sizes="(min-width: 900px) 520px, 100vw"
                  unoptimized
                />
              </div>
              <figcaption className="lp-figcaption">
                <span className="lp-fig-tag">Data sintetis</span>
                <strong>Terkirim.</strong> Setelah Setujui lalu Kirim ke bank: dokumen final,
                ringkasan tiga poin siap salin, dan pengingat follow-up terjadwal.
              </figcaption>
            </figure>
          </div>
        </div>

        <div className="lp-tour-foot">
          <p className="lp-fineprint">
            Catatan QA, 20 Des 2026: 10/10 kriteria cakupan T01–T10 terverifikasi lewat
            smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027. 0
            dokumen keluar tanpa Setujui.
          </p>
          <a className="lp-btn lp-btn-primary" href={DEMO_URL}>
            Mulai buat laporan
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
