import { DEMO_URL, FOOTER_PRODUCT_LINKS, PROPOSAL_URL } from "@/lib/landing/content";
import VideoDialogButton from "./VideoDialogButton";
import LandingDecor from "./LandingDecor";

export default function SiteFooter() {
  return (
    <footer className="lp-footer">
      <LandingDecor variant="footer" />
      <div className="lp-container">
        <div className="lp-footer-grid">
          <div className="lp-footer-brand">
            <img
              className="lp-footer-logo"
              src="/landing/brand/bela-logo-tile-white.svg"
              alt="BELA"
              width={136}
              height={30}
              loading="lazy"
              decoding="async"
            />
            <p className="lp-footer-tag">Agen tanggap darurat penipuan belanja online</p>
          </div>

          <nav className="lp-footer-col" aria-label="Produk">
            <p className="lp-footer-coltitle">Produk</p>
            <ul>
              {FOOTER_PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lp-footer-col">
            <p className="lp-footer-coltitle">Coba</p>
            <ul>
              <li>
                <a href={DEMO_URL}>Mulai buat laporan</a>
              </li>
              <li>
                <VideoDialogButton className="lp-footer-linkbtn" showIcon>
                  Video demo · 151 detik, takarir Indonesia
                </VideoDialogButton>
              </li>
              <li>
                <a href={PROPOSAL_URL} target="_blank" rel="noopener noreferrer">
                  Proposal teknis · PDF, 9 halaman
                </a>
              </li>
            </ul>
          </div>

          <div className="lp-footer-col">
            <p className="lp-footer-coltitle">Tentang &amp; lisensi</p>
            <ul>
              <li>Tim BELA · Tech League 2026</li>
              <li>Kode: lisensi MIT</li>
              <li>Ikon: Lucide (ISC)</li>
              <li>Font: Plus Jakarta Sans (OFL)</li>
            </ul>
          </div>
        </div>

        <p className="lp-footer-disclaimer">
          Semua dokumen adalah draft untuk diperiksa sebelum lapor. BELA mempercepat dan
          melengkapi laporan, berkas siap kirim, Anda yang mengirim. Tidak ada janji hasil.
        </p>

        <p className="lp-footer-meta">
          Data demo sintetis berlabel. Tidak ada data pribadi asli. Demo publik direncanakan
          hidup sampai 19 Jan 2027.
        </p>

        <p className="lp-footer-copy">© 2026 Tim BELA.</p>
      </div>
    </footer>
  );
}
