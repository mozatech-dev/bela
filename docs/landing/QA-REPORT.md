# QA REPORT, Landing Page BELA (`/landing` → kini `/`, `feat/landing`)

> **Catatan rute (21 Des 2026):** landing kini berada di root **`/`** dan ruang insiden di **`/ruang-insiden`** (main `47a5c64`; deploy Railway `da91388f-cde9-48be-9e16-3a857ea92945` SUCCESS 21 Des 2026 20:03 UTC; CI `50887029529` success); `/landing` → `/` redirect permanen 308 exact-path dan `/demo` → `/ruang-insiden` (308). Laporan §1–§5.y di bawah adalah baseline historis saat landing masih di `/landing` dan aplikasi di `/`; bukti verifikasi pemindahan rute ada di **§5.z**.

- **Tanggal:** 20 Desember 2026
- **Pelaksana:** BELA QA (independen)
- **Worktree:** `/opt/data/orca/workspaces/bela/landing`: branch `feat/landing`, base `main` `952f63f`
- **Server uji:** production build lokal `npx next start -H 127.0.0.1 -p 3117` (Next.js 16.5.3)
- **Browser:** Playwright Chromium headless (`/opt/data/.local/pw`, `PLAYWRIGHT_BROWSERS_PATH=/opt/data/.local/pw-browsers`)
- **Batasan dipatuhi:** tidak mengubah source code, `package.json`, aset, atau commit/checkout; tidak membaca `.env`; tidak menyentuh `/opt/data/bela` maupun deployment publik. Satu-satunya file yang ditulis di worktree adalah laporan ini.

## VERDICT: **LULUS**

**0 blocker.** Tidak ada kegagalan fungsi, klaim terlarang, error build/test, overflow, pelanggaran axe critical/serious, atau regresi route `/`. Ada **3 temuan Rendah** (ketidakselarasan dokumen COPY/alt/OG) dan **2 nit aksesibilitas**; semuanya non-blocking dan tidak memerlukan perubahan kode sebelum merge, tetapi layak dirapikan sebelum finalisasi dokumen.

| ID | Severity | Ringkasan | Lokasi utama |
|---|---|---|---|
| F-01 | Rendah | COPY.md tidak sinkron dengan implementasi + screenshot final: keyakinan `90%` vs `92%`, dan caption Bukti C `2 rekening / 5 dokumen` vs `1 rekening / 3 dokumen`. Implementasi & screenshot konsisten; COPY yang usang. | `docs/landing/COPY.md:7,253,337,480`; `src/lib/landing/content.ts:142`; `src/components/landing/ProductTour.tsx:88-89` |
| F-02 | Rendah | `og:image:alt` yang dirender berbeda dari COPY §0. | `src/app/landing/layout.tsx:80`; `docs/landing/COPY.md:19` |
| F-03 | Rendah | Alt text 8 gambar menyimpang dari COPY §14 (versi implementasi lebih singkat; beberapa detail hilang, mis. "panel tiga dokumen draf ber-watermark" dan "kartu dokumen" di ponsel). Alt tetap deskriptif dan tidak kosong. | `GatesSection.tsx:56,66`; `ProductTour.tsx:26,45,66,76,99,118`; `ProblemSection.tsx:40`; `docs/landing/COPY.md:477-489` |
| F-04 | Nit | `<dialog>` native tidak memiliki atribut eksplisit `aria-modal="true"` seperti diminta COPY §14, meski `showModal()` memberi semantik modal (`modal: true` di AX tree; axe 0). | `src/components/landing/VideoDialogButton.tsx:54-60`; `docs/landing/COPY.md:502` |
| F-05 | Nit | `<fieldset disabled>` GateDemo tanpa `<legend>`/`aria-label`; di state `terkirim`, `aria-describedby` tombol "Ulangi simulasi" menunjuk `<p>` helper yang kosong. | `src/components/landing/motion/GateDemo.tsx:272,317,325-327` |

---

## 1. Build & regresi

Dijalankan di `/opt/data/orca/workspaces/bela/landing`:

| Perintah | Hasil | Evidence |
|---|---|---|
| `npm run lint` | **exit 0**: 0 error, 3 warning `@next/next/no-img-element` (disengaja untuk SVG logo): `SiteFooter.tsx:10:13`, `SiteHeader.tsx:9:11`, `StopBand.tsx:7:9` | `/tmp/bela-landing-qa/logs/lint.txt` |
| `npm run typecheck` | **exit 0** | `/tmp/bela-landing-qa/logs/typecheck.txt` |
| `npm run build` | **exit 0**: `✓ Compiled successfully in 3.0s`; route `○ /` dan `○ /landing` keduanya static. 3 warning Turbopack berasal dari `src/lib/extraction/fixtures.ts:99` (kode main, bukan landing). | `/tmp/bela-landing-qa/logs/build.txt` |
| `npm test` | **exit 0, 141 tests, 141 pass, 0 fail**, 0 cancelled/skipped, durasi 3463 ms | `/tmp/bela-landing-qa/logs/test.txt` |

## 2. Server produksi lokal & route

- `/landing` → **HTTP 200**, `text/html`, konten `lang="id"`, tidak ada redirect.
- `/` → **HTTP 200 tanpa `Location`/redirect**; judul `BELA: Ruang insiden penipuan belanja online`; H1 `Mulai dari bukti yang Anda punya`; 0 console/page error. Route IncidentRoom utuh.
- Semua tautan CTA "Buka demo live"/"Demo live" (6 tautan: header, hero, kaki GateDemo, CTA akhir, footer, dll.) memakai `href="/"`.
- Semua anchor internal (`#cara-kerja`, `#dua-gerbang`, `#tiga-dokumen`, `#privasi`, `#faq`, `#atas`, `#konten-utama`) menunjuk target yang ada; section `#masalah`, `#bukti`, `#mulai` juga ada di DOM.
- Log server bersih (tanpa error runtime): `/tmp/bela-landing-qa/logs/server.txt`.
- Evidence: `/tmp/bela-landing-qa/json/functional.json`, `/tmp/bela-landing-qa/json/console-errors.json`, `/tmp/bela-landing-qa/landing.html`, `/tmp/bela-landing-qa/root.html`.

## 3. Aset & jaringan

- **25/25 file** di `public/landing/**` mengembalikan **200**: 13 aset brand (sesuai daftar LOGO-CONCEPT; handoff menyebut 12), 8 screenshot WebP, `bela-demo-720p.mp4`, `bela-demo-poster.webp`, `BELA-Proposal-Teknis.pdf`, `og-cover.png`. Rincian byte/tipe/status: `/tmp/bela-landing-qa/json/assets.json`, `/tmp/bela-landing-qa/logs/assets.txt`.
- Validasi isi:
  - `bela-demo-720p.mp4`: H.264 yuv420p, **1280×720, 151.367 dtk (2:31)**, 5.159.459 B, faststart, **tanpa stream audio**, takarir Bahasa Indonesia terbakar (29 caption). **Catatan 21 Des 2026:** angka disinkronkan dengan aset final (sebelumnya 110.000 dtk / 2.569.441 B); pengukuran jaringan/dialog di laporan ini dilakukan 20 Des 2026 pada aset lama, perilaku pemuatan (`preload="none"`, 0 request MP4 saat initial) tidak diubah kode.
  - `bela-demo-poster.webp`: WebP **1280×720**, 8.628 B.
  - `BELA-Proposal-Teknis.pdf`: PDF 1.4, **6 halaman**, 134.289 B (historis 20 Des 2026; versi final kini 9 halaman MTD, lihat §5.z).
  - `og-cover.png`: PNG **1200×630**, 121.103 B.
  - 8 screenshot WebP valid (RIFF/VP8), ukuran natural sesuai atribut `width/height`.
- **Initial load (1440×900):** 16 request; **0 request `.mp4`**, **0 request `.pdf`**, **0 request eksternal**, **0 status ≥400**, **0 console/page error**, **0 request gagal**. Elemen `<video>` = **0** saat initial.
- Setelah semua gambar di-scroll: 11/11 `<img>` complete dengan dimensi natural benar; 10 gambar below-fold memakai `loading="lazy"`, logo header eager, logo footer/StopBand lazy.
- Dialog video dibuka: `<video>` menjadi 1 dengan `preload="none"`, `poster` termuat (WebP), `readyState=0`, `networkState=1`; **tidak ada request MP4** selama dialog terbuka maupun setelah ditutup (0 request MP4 sepanjang sesi). Saat ditutup, elemen `<video>` dihapus (kembali 0).
- Evidence: `/tmp/bela-landing-qa/json/functional.json` (`initialNet`, `screenshots`, `video`), `/tmp/bela-landing-qa/logs/sections.txt`.

## 4. Copy & klaim

- **H1:** satu `<h1>`, teks `Bukti jadi berkas.` (titik `aria-hidden="true"`); desktop 1440 satu baris; 390 dua baris; 320 tiga baris tanpa clipping.
- **Struktur & section:** Hero → Masalah → Interlude ("Satu ruang insiden. / Enam langkah agen. / Satu tombol manusia.") → Cara kerja (6 langkah) → StopBand "Berhenti untuk manusia." → Dua gerbang → Tiga dokumen → Bukti produk → Privasi & etika → FAQ (7) → CTA akhir → Footer.
- **GateDemo:** seluruh label/status/pengumuman/helper/timer/kaki kartu cocok persis dengan COPY §2.1 untuk ketiga state + jalur batal + reset.
- **FAQ:** 7 `<details><summary>` native; semua jawaban ada di DOM; urutan dan teks sesuai COPY §10.
- **Privasi:** 6 butir "Yang BELA lakukan", 6 butir "Yang tidak BELA lakukan", dan catatan penutup cocok dengan COPY §9. **Footer** cocok dengan COPY §12 (4 kolom, disclaimer, baris data, copyright, tautan).
- **Atribusi angka (persis):**
  - `Rp104,3 T`: `kerugian penipuan digital nasional dalam setahun. (OJK, 2026)`
  - `80%`: `korban baru melapor ke IASC setelah 12 jam. (memo keputusan tim, 2026)`
  - `3%`: `pelapor yang akhirnya melapor ke otoritas. (memo keputusan tim, 2026)`
  - `12%`: `pelapor yang akhirnya menerima uang kembali. (memo keputusan tim, 2026)`
  - `30–60 menit`: `jendela emas: waktu uang berpindah setelah transfer. (memo keputusan tim, 2026)`
  - Footnote menyebut kenaikan `112%` serta angka 80%, 3%, 12%, dan jendela emas mengacu pada memo keputusan tim BELA dan README (sesuai COPY §3; 112% tidak tampil sebagai kartu angka).
- **Metadata/SEO:** `<title>`, `meta description` (135 karakter; COPY menulis label "154 karakter", string-nya sendiri sama persis), canonical `https://web-production-25e004d4.up.railway.app/landing`, OG title/desc/url/type/locale/site_name, Twitter card/title/desc/image, `theme-color #F7F6F3`, robots `index, follow`: semua sesuai COPY kecuali **OG image alt (F-02)**.
- **Audit klaim terlarang** atas teks terender + sumber landing:
  - `mengembalikan uang`: hanya `bukan mengembalikan uang` (FAQ 1).
  - `tersambung ke IASC`: hanya `tidak tersambung ke IASC` (FAQ 2; Approved/Sent screen juga negasi).
  - `terhubung ke IASC`: hanya pertanyaan FAQ 2 yang dijawab "Tidak.".
  - `uang kembali`: hanya teks statistik 12% sesuai COPY (bukan janji BELA).
  - `refund`, `dana dipulihkan`, `terintegrasi dengan IASC`, `menggantikan kuasa hukum`, `100% akurat`, `100% berhasil`, `dijamin`, `pasti kembali`, `tanpa kesalahan`, `auto-submit`/`auto submit`, buzzword (`AI-powered`, `revolusi`, `seamless`, `next-gen`, `game-changer`, `supercharge`, `solver cerdas`), `lorem`, `testimoni`: **0 kemunculan di teks landing**.
  - 0 emoji; tidak ada logo/institusi nyata, testimoni, atau angka tanpa sumber; label "_data sintetis_"/"sintetis" ada di GateDemo, semua figure, dan catatan footer.
  - Catatan: kata `resmi` ada di modul produk `src/lib/tools/document-text.ts` (bukan landing) dan tidak muncul di teks landing.
- **Temuan copy:** F-01 (COPY drift 90/92% & 3/5 dokumen; implementasi cocok dengan screenshot `03-review-field.webp` = 92% dan `03-review.webp`/`03-review-docs.webp` = 1 rekening/3 dokumen), F-02 (OG alt), F-03 (alt figure). `COPY.md:497` juga menyebut label `aria-labelledby` versi pendek, sedangkan `COPY.md:65` dan implementasi memakai versi lengkap, dokumen internal COPY yang tidak konsisten.
- Evidence: `/tmp/bela-landing-qa/landing-text.txt`, `/tmp/bela-landing-qa/landing.html`, `/tmp/bela-landing-qa/json/functional.json` (`desktop.seo`, `desktop.gate`).

## 5. Fungsional

### 5.1 GateDemo (`menunggu → disetujui → terkirim`)
Diuji di **1440×900 dan 390×844** (klik dan keyboard):

| Transisi | Hasil terverifikasi |
|---|---|
| Initial `menunggu` | Chip `Menunggu persetujuan Anda`; stamp `DRAF: BELUM DISETUJUI` terlihat; stamp FINAL & hash tersembunyi; status `Belum ada yang dikirim.`; tombol `Setujui`; helper persis COPY; `role="timer"` `03:12`, `aria-live="off"`, `aria-label` persis COPY; `role="group"` `aria-label="Contoh dokumen Form IASC berstatus draf"`. |
| Setujui → `disetujui` | Chip `Disetujui · berkas terkunci`; DRAF opacity 0/aria-hidden; `FINAL · Berkas terkunci` terlihat; hash `sha256 9f2c…c41e (contoh)` terlihat; label `final` pada 3 item; status `Berkas dikunci. Belum ada yang dikirim.`; tombol `Kirim ke bank` + `Batalkan persetujuan`; helper persis COPY; **fokus pindah ke `Kirim ke bank`**; live region `role="status"` `aria-live="polite"` `aria-atomic="true"` mengumumkan teks persis COPY. |
| Batalkan persetujuan → `menunggu` | Kembali ke DRAF; FINAL/hash tersembunyi; tombol `Setujui`; **fokus kembali ke `Setujui`**; pengumuman `Persetujuan dibatalkan. Dokumen kembali menjadi draf ber-watermark.` |
| Setujui → Kirim ke bank → `terkirim` | Chip `Terkirim`; status `Email ke bank terkirim (simulasi). Pengingat follow-up dijadwalkan.`; baris `Contoh total sampai terkirim: 04:05` terlihat; tetap FINAL; tombol `Ulangi simulasi`; **fokus pindah ke `Ulangi simulasi`**; pengumuman `Simulasi selesai. Status Terkirim. Pengingat follow-up dijadwalkan.` |
| Ulangi simulasi → `menunggu` | Kembali ke state awal; **fokus ke `Setujui`**; pengumuman `Simulasi diulang. Status Menunggu persetujuan Anda.` |

- Timer tetap `03:12` dan statis di semua state; baris sekunder hanya terlihat di `terkirim`.
- Klik di desktop & mobile identik; keyboard Enter pada `Setujui`/`Kirim ke bank`/`Ulangi simulasi` menghasilkan state dan perpindahan fokus yang sama.
- **Tanpa JavaScript** (`javaScriptEnabled:false`): chip `Menunggu persetujuan Anda`, stamp DRAF terlihat, `<fieldset disabled>` + tombol `Setujui disabled`, alasan `Aktifkan JavaScript untuk mencoba simulasi ini, atau buka demo live.` (tautan `/`) terlihat, helper state awal ada, live region kosong. Screenshot: `/tmp/bela-landing-qa/screens/1440-nojs.png`.

### 5.2 StepsProgress
- **1440:** mode `active`; saat `#langkah-03` di tengah viewport rail menampilkan `Langkah 3 dari 6 · Periksa lawan transaksi` dan `article#langkah-03` memiliki `aria-current="step"`; `#langkah-06` → `Langkah 6 dari 6 · Berhenti untuk manusia` + `aria-current="step"` di `#langkah-06`. Sebelum langkah pertama masuk: `Memeriksa…`, tanpa `aria-current`. Tidak ada scroll-jacking (`scrollY` delta 0 ms selama 900 ms idle).
- **768, 390, dan 1440 + `prefers-reduced-motion: reduce`:** mode `static`; rail `Enam langkah agen`; **tidak ada** `aria-current="step"`; konten reveal langsung `opacity: 1`.
- Rail visual `aria-hidden="true"` (duplikat); status aksesibel ada di `aria-current="step"` pada daftar langkah `<ol>`.

### 5.3 Dialog video
- Trigger hero, footer, dan CTA akhir membuka dialog yang sama-sama berfungsi; fokus awal masuk ke tombol `Tutup dialog video`; `aria-labelledby` menunjuk judul `Demo BELA · alur lengkap dalam 151 detik`; role `dialog`; AX tree Chrome: `modal: true` (judul diperbarui 21 Des 2026 mengikuti kode `VideoDialogButton.tsx`; pengukuran dialog 20 Des 2026).
- Tutup via **Esc**, **klik backdrop**, dan **tombol Tutup** semuanya menutup dialog, menghapus `<video>`, dan **mengembalikan fokus ke tombol pemicu masing-masing** (hero dan footer diuji).
- Trap fokus: Tab hanya berputar di kontrol dialog (Chromium headless sesekali melaporkan `activeElement=BODY` di antara siklus kontrol video, tetapi tidak pernah mencapai kontrol halaman di belakang; kontrol latar tidak dapat difokus/diklik). Tidak ada autoplay.
- Isi dialog (caption, 4 poin ringkasan `<ol>`, catatan `Video dengan takarir Bahasa Indonesia (tanpa audio). Semua data sintetis.`) mengikuti COPY §13. **Catatan sinkronisasi 21 Des 2026:** caption dan dua poin pertama ringkasan di `VideoDialogButton.tsx`/`src/lib/landing/content.ts` sudah disinkronkan dengan take final 151 dtk (dua bukti case-03, dua pertanyaan balik identitas); verifikasi ulang visual dialog tetap dianjurkan saat deploy final.

### 5.4 FAQ, skip link, keyboard
- FAQ native `<details>`: 7 item, awalnya tertutup; klik dan Enter pada `summary` membuka jawaban; tinggi `summary` 56,6 px desktop, 56,6–105,9 px di 390/320 (≥48 px).
- Skip link: Tab pertama memfokus `Lewati ke konten utama`, setelah transisi 120 ms terlihat di `top: 12px`, outline `2px solid rgb(11,85,99)`; Enter → URL `#konten-utama` dan fokus berpindah ke `<main id="konten-utama">`; Tab berikutnya masuk ke konten utama. Screenshot: `/tmp/bela-landing-qa/screens/1440-focus-skiplink.png`.
- Seluruh halaman: 32 perhentian Tab berurutan (skip → logo → nav → CTA → GateDemo → .. → FAQ → CTA akhir → footer); semua kontrol fokus-visible dengan outline `solid 2px`; tidak ada kontrol focusable di dalam `aria-hidden="true"` (`hiddenFocusable: []`).
- Evidence: `/tmp/bela-landing-qa/json/functional.json`, `/tmp/bela-landing-qa/json/keyboard.json`, `/tmp/bela-landing-qa/logs/focus.txt`, `/tmp/bela-landing-qa/logs/kbdgate.txt`.

## 6. Visual & responsif

Screenshot evidence di `/tmp/bela-landing-qa/screens/`:
- `1440-fold.png`, `1440-full.png`, `390-fold.png`, `390-full.png`, `768-fold.png`, `768-full.png`, `320-full.png`, `1024-full.png`
- `1440-reduced-motion-fold.png`, `1440-focus-skiplink.png`, `1440-nojs.png`, `1440-video-dialog.png`, `1440-steps.png`, `zoom200-720x450-fold.png`
- Section per-viewport: `sec-{d,m,s}-*.png` dan versi ringkas `view/*.jpg`.

Hasil:
- **Overflow horizontal 0** di 320, 360, 390, 768, 1024, 1440, 1920: `documentElement.scrollWidth === clientWidth` dan `body.scrollWidth === clientWidth`; 0 elemen keluar viewport (di luar klip dekoratif). Semua lebar: `/tmp/bela-landing-qa/logs/layout.txt`, `/tmp/bela-landing-qa/json/functional.json` (`overflow`).
- **Zoom 200%** (emulasi viewport CSS 720×450 untuk 1440×900 @2×): `scrollWidth=720`, tanpa overflow; screenshot `zoom200-720x450-fold.png`.
- **Logo & tinggi header terukur:**
  - Header logo: **26 px** (106,4×26) di ≥768; **24 px** (98,2×24) di ponsel 390; nav tersembunyi <1024, tampil ≥1024.
  - Footer logo: **30 px** (122,7×30), `margin-bottom: 14px` (≥ clear space 12,4 px).
  - StopBand logo putih: **30 px** (122,7×30), jarak ke eyebrow 58 px, `margin-bottom: 28px`; latar teal, kontras sesuai token.
  - Header inner height: **72 px** desktop (≥1024) / **64 px** ponsel; outer 73/65 px karena border-bottom 1 px. Stabil saat sticky.
- **Favicon metadata:** 3 file (`bela-favicon.svg` SVG, `bela-favicon-32.png` 32×32, `apple-touch-icon` `bela-favicon-512.png` 512×512); ketiganya 200.
- **Pemeriksaan visual manual:** screenshot 1440, 1024, 768, 390, 320, stopband, gerbang, dokumen, bukti produk, privasi, FAQ, CTA, footer, dialog, no-JS, reduced-motion diperiksa. Tidak ditemukan teks terpotong/tumpang tindih, gambar gepeng, atau logo terdistorsi. Di 320 lebar, tautan proposal pada CTA akhir membungkus 2 baris (masih terbaca utuh); H1 3 baris; GateDemo bertumpuk satu kolom.
- Tidak ada gradien/glass/shadow berlebih; palet tervalidasi lewat script kontras (lihat §7).

## 7. Aksesibilitas

- **axe-core** (disuntik dari `/opt/data/.local/lib/node_modules/@oh-my-pi/pi-coding-agent/node_modules/axe-core/axe.min.js`, tanpa menambah dependensi proyek):

| Konteks | Violations | Critical/Serious | Passes rules | Incomplete |
|---|---:|---:|---:|---|
| Desktop 1440×900 | **0** | **0** | 45 | 1 (`color-contrast` pada panah `↓` dekoratif `aria-hidden`, konten non-teks) |
| Mobile 390×844 | **0** | **0** | 45 | 1 (sama) |
| Dialog video terbuka | **0** | **0** |, | 2 (`color-contrast` note tertutup sebagian; `video-caption` pada `<video>`) |
| GateDemo state `disetujui` | **0** | **0** |, | 1 (`color-contrast` elemen ter-overlap saat transisi/fokus) |

  JSON: `/tmp/bela-landing-qa/json/axe-desktop.json`, `axe-mobile.json`, `axe-dialog-open.json`, `axe-gate-approved.json`; ringkasan `/tmp/bela-landing-qa/logs/axe.txt`.
- **Kontras token manual:** 246 text node terlihat dihitung terhadap latar efektif; **0 gagal** ambang WCAG AA (normal ≥4,5:1; large ≥3:1). Rasio terendah terukur **5,75:1** (`Jendela emas · 30–60 menit`, 12 px), 5,78:1 chip `Terkirim`, 5,93:1 `--muted` pada `--bg`. JSON: `/tmp/bela-landing-qa/json/contrast.json`.
- **Struktur:** satu `<h1>`; urutan heading logis (h2 per section → h3 subbagian; dialog h2 di dalam `<dialog>` tertutup tidak masuk AX tree saat tertutup); landmark `header`, `nav[aria-label="Navigasi utama"]`, `main`, `footer`, `nav[aria-label="Produk"]`; setiap section `aria-labelledby`; alt semua gambar terisi; ikon dekoratif Lucide `aria-hidden="true"`; `aria-hidden` pada focusable: **0**.
- **Dialog:** role `dialog`, nama dari `aria-labelledby`, AX `modal: true`, fokus awal tombol Tutup, fokus kembali ke pemicu. Atribut eksplisit `aria-modal` tidak ada (F-04).
- **GateDemo:** `role="timer"` + `aria-live="off"`, `role="status"` `aria-live="polite"` `aria-atomic="true"`, `aria-describedby` helper. Nit: fieldset tanpa nama & helper kosong di state terkirim (F-05).
- **Tanpa JavaScript:** alasan tertulis tersedia dan kontrol `disabled`; `role="note"` (Fungsional §5.1).

## 8. SEO & performa

- **SEO:** title `BELA: Bukti jadi berkas. Agen tanggap darurat penipuan belanja online`; description 135 karakter (string COPY sama; label "(154 karakter)" di COPY keliru hitung); canonical `https://web-production-25e004d4.up.railway.app/landing`; robots `index, follow`; OG `type=website`, `locale=id_ID`, title/description/url/site_name, image 1200×630 (`og-cover.png` → 200); Twitter `summary_large_image`; **JSON-LD valid** satu blok `@graph` berisi `WebPage`, `SoftwareApplication`, `FAQPage` dengan 7 `Question`/`Answer`.
- **Metode LCP/CLS:** Playwright Chromium, context baru tanpa cache, `Network.setCacheDisabled`, `PerformanceObserver` (`largest-contentful-paint` buffered, `layout-shift` dengan filter `hadRecentInput`, `paint`, `longtask`) dipasang via `addInitScript` sebelum navigasi, tunggu 3 detik setelah `load`; ukuran transfer dari CDP `Network.loadingFinished` + `PerformanceResourceTiming` (encoded/gzip). Server lokal tanpa throttle jaringan/CPU, angka bukan pengganti Lighthouse lapangan.

| Metrik | Desktop 1440×900 | Mobile 390×844 |
|---|---|---|
| LCP | **164 ms**, elemen **`H1#hero-title`** teks `Bukti jadi berkas.` (size 100.889) | **144 ms**, elemen `P.lp-lead` (paragraf lead hero; H1 di ponsel hanya 2 baris sehingga area lead lebih besar) |
| CLS | **0,0060** (1 layout-shift pada 177,6 ms: blok hero bergeser 14 px saat font/hydration; di bawah ambang 0,02) | **0** |
| FCP / load | 164 ms / 145 ms | 144 ms / 137 ms |
| Long tasks | 0 | 0 |
| Initial transfer (compressed) | **433.616 B**, 16 request | sama (433.616 B, 16 request) |
| Rincian transfer | HTML 25.870 B; CSS 13.969 B; JS 153.583 B (7 chunk; chunk route landing `1p74d1tziah0d.js` = 13.203 B gzip); font 4 TTF 238.222 B gzip (≈129 KB decoded per bobot); logo SVG 1.207 B; **0 gambar screenshot/MP4/PDF** | sama |
| Font | Plus Jakarta Sans lokal, 4 bobot (400/500/600/700), `display: swap`, `document.fonts.status=loaded`, semua 4 loaded | sama |
| Gambar | 1/11 termuat saat load tanpa scroll (logo header); 10 below-fold lazy | sama |

- **JS budget:** total JS initial 153,6 KB gzip termasuk runtime React/Next; chunk aplikasi route landing 13,2 KB gzip, jauh di bawah anggaran tambahan ≤90 KB gzip.
- **Lighthouse:** tidak tersedia (`which lighthouse` → tidak ada) dan tidak dipasang sesuai instruksi tanpa instalasi berat; tidak ada skor Lighthouse yang diklaim.
- Evidence: `/tmp/bela-landing-qa/json/perf-desktop.json`, `/tmp/bela-landing-qa/json/perf-mobile.json`, `/tmp/bela-landing-qa/logs/perf.txt`.

## 9. Logo & identitas

- Header dan footer memakai `<img src="/landing/brand/bela-logo-primary.svg" alt="BELA">`; StopBand memakai `bela-logo-white.svg` `alt="BELA"`; tidak ada wordmark teks lama di header/footer (tidak ada teks "BELA" sebagai wordmark; teks footer hanya atribusi Tim BELA/lisensi).
- `src/app/landing/icon.svg` **tidak ada**; favicon memakai 3 file di `public/landing/brand/`.
- 13 aset brand: 11 SVG + 2 PNG; semua SVG hanya berisi path/geometri, tanpa `<style>`, `<script>`, `href` eksternal, atau `font-family`; warna isi hanya token: `#0B5563` (`--primary`), `#1A1D21` (`--ink`), `#E3F2EF` (`--primary-tint`), putih `#FFF` (ekuivalen token `#FFFFFF`).
- Tidak ada emoji atau klaim terlarang pada aset/landing (lihat §4).

## 10. Risiko residual & catatan

1. **Pengukuran performa lokal tanpa throttle**: LCP 164/144 ms dan transfer 433,6 KB adalah angka server lokal; performa di 4G/mid-tier nyata belum diukur (Lighthouse tidak tersedia). Komponen transfer terbesar adalah 4 bobot TTF Plus Jakarta Sans (~238 KB gzip / ~516 KB decoded); jika ingin lebih ramping di produksi, subset/woff2 dapat dipertimbangkan (bukan syarat lolos saat ini).
2. **CLS desktop 0,0060** berasal dari satu pergeseran hero 14 px pada ~178 ms (font swap/hydration); masih jauh di bawah 0,02 dan CLS mobile 0.
3. **LCP mobile adalah paragraf lead, bukan H1**: karakteristik layout 390 px, bukan kesalahan fungsional; LCP tetap <2 dtk. Desktop LCP adalah teks H1 sesuai target.
4. **COPY drift (F-01/F-02/F-03)** perlu disinkronkan sebelum dokumen final dikumpulkan: rekomendasi perbarui COPY.md mengikuti screenshot final (92%, 1 rekening/3 dokumen, alt aktual) atau selaraskan `layout.tsx`/alt bila COPY yang dianggap final. Tidak ada klaim palsu di halaman.
5. **`aria-modal` eksplisit (F-04)** tidak wajib untuk `<dialog>` native `showModal()` dan tidak menimbulkan pelanggaran axe; menambahkannya menyelaraskan dengan COPY §14.
6. **Perilaku fokus native dialog** di Chromium headless sesekali melaporkan `BODY` di antara siklus kontrol `<video>` sebelum kembali ke tombol Tutup; kontrol latar tetap tidak dapat dijangkau. Disarankan spot-check Safari/Firefox saat UAT manual.
7. **URL kanonik/OG** memakai default `https://web-production-25e004d4.up.railway.app`; jika landing dipreview di host lain, set `NEXT_PUBLIC_SITE_URL` agar canonical/OG tidak menunjuk host produksi.
8. **Build warning Turbopack** (`src/lib/extraction/fixtures.ts:99`, tracing seluruh proyek) berasal dari kode main, bukan landing; tidak memengaruhi build landing yang statis.
9. **Server uji** dihentikan setelah QA; artefak `/tmp/bela-landing-qa/` dipertahankan sebagai evidence. Worktree tidak di-commit/di-checkout.

---

**Kesimpulan:** Landing `/landing` memenuhi seluruh kriteria fungsional, visual, aksesibilitas, SEO, performa lokal, dan identitas merek; **LULUS** untuk merge/deploy dengan 0 blocker. Tindak lanjut non-blocking: sinkronkan COPY.md/OG alt/alt gambar (F-01–F-03) dan pertimbangkan nit `aria-modal`/fieldset (F-04–F-05).

### 5.x Koreksi jarak hero atas (21 Des 2026)

Koreksi owner: di desktop lebar, `padding-top: 96px` + `align-items: center` pada grid hero membuat eyebrow turun ke y≈285px (gap navbar→eyebrow ±212px dari bawah navbar y=73px) karena kolom teks dipusatkan terhadap kartu `GateDemo` setinggi ±796px. Perbaikan di `src/app/landing/landing.css`: mobile `padding-top: 40px` (sebelumnya 48px); desktop `padding-top: 72px`, grid `align-items: start`, kolom teks `padding-top: 24px` → gap navbar→eyebrow **96px**; tablet tetap 72px. Diverifikasi dengan Playwright pada build lokal: 1920×959 & 1440×900 (eyebrow y=169, kartu y=145, CTA 595–643, microcopy 711–733), 1366×768 (semua teks + microcopy terlihat tanpa scroll), 1280×720 (dua CTA 585–633, tautan proposal 649–693; microcopy 701–723), 1024×768 (eyebrow 169, microcopy 697–719), 390×844 (eyebrow y=105, CTA 419–527, microcopy 595–639), 320×720 (tanpa overflow horizontal); 0 console error; focus/keyboard terlihat. Tidak ada elemen lain yang diubah.

### 5.y Revisi logo navbar/footer/pita, lockup ubin teal (21 Des 2026)

Koreksi owner atas lockup lama (`B` polos + `BELA.` terbaca "B BELA", terlalu hitam): Pilihan 1 diterapkan. `SiteHeader` dan `SiteFooter` memakai `bela-logo-tile.svg` (ubin teal rx 9 + `B` putih proporsi favicon + wordmark `BELA.` + titik akhir teal diperbesar r 5,6); `StopBand` memakai `bela-logo-tile-white.svg` (ubin putih + `B` teal + wordmark putih + titik tint). Dimensi: nav 26px/118px desktop, 24px/109px ponsel, footer & pita 30px/136px; header ≤359px memakai gap 12px. Diverifikasi Playwright build lokal: 320×720 (logo 109px + CTA 155px muat, tanpa overflow), 390×844, 768×900, 1440×900, 1920×959, semua gambar termuat, 0 console error, header tetap 64/72px; screenshot header/footer/pita diperiksa visual; fokus `.lp-brand` tetap outline `--primary`. Favicon tidak diubah. Aturan brand dicatat di `brand/LOGO-CONCEPT.md` §10 dan `docs/landing/CONCEPT.md` §4.7.


### 5.z Verifikasi perubahan rute landing ke root `/` (21 Des 2026)

- **Lingkungan:** worktree `/opt/data/orca/workspaces/bela/route-landing`, branch `feat/landing-at-root` basis `5fb6490`, di-rebase ke main `47a5c64` di atas `43afe0f` sebelum deploy, Next.js 16.5.3, production build lokal `npx next start -H 127.0.0.1 -p 3216` mode demo/fixture/sandbox (`BELA_REFERENCE_DATE=2026-12-19`), Playwright Chromium headless (`/opt/data/.local/pw`, `/opt/data/.local/pw-browsers`). Tidak mengubah video/poster/audit; tidak commit/push.
- **Perubahan rute:** `src/app/page.tsx` = landing (CSS `src/app/landing.css`, font `src/app/fonts/`, metadata title/description/OG/canonical root, JSON-LD `#webpage`/`#faq` root + `SoftwareApplication` `/ruang-insiden`); `src/app/ruang-insiden/{page,layout}.tsx` = ruang insiden (title `Ruang Insiden, BELA`, canonical `/ruang-insiden`, robots `noindex`, `<noscript>` dengan tautan `/`); `next.config.ts` redirect `{ source: "/landing", destination: "/", permanent: true }` + `{ source: "/demo", destination: "/ruang-insiden", permanent: true }` (exact-path); `robots.ts` Allow `/` + Disallow `/ruang-insiden`, `/api/`, `/*?id=`; `sitemap.ts` hanya `/`.
- **Build & tes:** `npm run lint` **0 error, 3 warning** (`no-img-element` di `SiteFooter.tsx:10`, `SiteHeader.tsx:9`, `StopBand.tsx:7`); `npm run typecheck` lulus; `npm test` **226/226** (ekstraksi 44/44, UI 79/79, statis 4/4; tambahan R01–R03: redirect config, metadata root/ruang insiden, CTA/`DEMO_URL`); `npm run build` lulus (`○ /`, `○ /ruang-insiden`; CSS landing hanya dimuat di `/`, ruang insiden hanya memuat `globals.css`).
- **Status HTTP (curl, lokal):**
  - `GET /` → **200**, HTML memuat `Bukti jadi berkas.` dan CTA `Mulai buat laporan` → `/ruang-insiden` (7 tautan `href="/ruang-insiden"`, 0 `href="/landing"`); title landing, `meta description`, canonical `https://web-production-25e004d4.up.railway.app`, `og:url` root, OG image `/landing/og-cover.png`, `theme-color #F7F6F3`; JSON-LD root + `/ruang-insiden`.
  - `GET /landing` → **308** `location: /`; `GET /landing?x=1` → **308** `location: /?x=1`; `GET /landing/` → 308 `/landing` → 308 `/`.
  - `GET /ruang-insiden` → **200**, memuat `Mulai dari bukti yang Anda punya`, title `Ruang Insiden, BELA`, canonical `https://web-production-25e004d4.up.railway.app/ruang-insiden`, form consent + identitas opsional + tombol `Mulai unggah` (disabled sebelum consent), logo + footer `Kembali ke landing BELA` → `/`.
  - `GET /demo` → **308** `location: /ruang-insiden`.
  - Aset: `/landing/brand/bela-logo-tile.svg` 200, `/landing/brand/bela-logo-tile-white.svg` 200, `/landing/bela-demo-720p.mp4` 200, `/landing/BELA-Proposal-Teknis.pdf` 200, `/landing/og-cover.png` 200.
  - `/api/health` 200, `/api/health?deep=1` 200 (`db=ok`, `storage=ok`).
- **Playwright, pengukuran 6 viewport** (screenshot di `/tmp/route-landing/landing-*.png` dan `/tmp/route-landing/ruang-insiden-*.png`, laporan `/tmp/route-landing/report.json`; tidak di-commit; semua screenshot dibuka & diperiksa visual):

| Viewport | Header bottom | Eyebrow top (gap) | Primary rect | Secondary rect | Header CTA rect | Overflow X | CTA dalam viewport tanpa scroll | Konsol/page error |
|---|---:|---:|---|---|---|---|---|---|---|
| 1920×959 | 73 | 169 (96) | y 595–643, 198×48 | y 595–643, 160×48 | y 14–58, 156×44 | 0 (1920=1920) | ya (primary, secondary, header CTA) | 0 |
| 1366×768 | 73 | 169 (96) | y 595–643, 198×48 | y 595–643, 160×48 | y 14–58, 156×44 | 0 | ya | 0 |
| 1280×720 | 73 | 169 (96) | y 585–633, 198×48 | y 585–633, 160×48 | y 14–58, 156×44 | 0 | ya | 0 |
| 768×1024 | 65 | 137 (72) | y 381–429, 198×48 | y 381–429, 160×48 | y 10–54, 156×44 | 0 | ya | 0 |
| 390×844 | 65 | 105 (40) | y 419–467, 350×48 | y 479–527, 350×48 | y 10–54, 156×44 | 0 | ya | 0 |
| 320×720 | 65 | 105 (40) | y 518–566, 280×48 | y 578–626, 280×48 | y 10–54, 156×44 | 0 | ya | 0 |

  - Hero spacing tidak regresi dari commit `2131bc7` (desktop gap 96 px; tablet 72 px; ponsel 40 px; grid `align-items: start`; copy `padding-top: 24px` desktop; `.lp-hero` padding 40/72). Di 320px logo + header CTA muat tanpa overflow dan label `Mulai buat laporan`/`Tonton video` tidak pecah merusak layout (satu baris, tinggi 48px).
  - Interaksi (1280×720): klik primary → `http://127.0.0.1:3216/ruang-insiden`; secondary membuka `<dialog>` (`Demo BELA · alur lengkap dalam 151 detik`, `<video>` dengan `<source src="/landing/bela-demo-720p.mp4">`, fokus awal `Tutup dialog video`), Escape menutup; header CTA → `/ruang-insiden`; link `Kembali ke landing BELA` dan logo `.wordmark` → `/`.
  - Keyboard: Tab mencapai skip link, logo, nav, header CTA, primary (`Mulai buat laporan`), secondary (`Tonton video`) berurutan; semua `:focus-visible` outline `solid 2px` (putih di primary, `--primary` di secondary/tautan). Hover primary mengubah bg `#0B5563`→`#094450`; hover secondary mengubah border `--line-strong`→`--ink`; `transitionProperty` hanya `background-color, color, border-color, transform` (tanpa `all`).
  - Reduced motion (`prefers-reduced-motion: reduce`): `transition-duration`/`animation-duration` 0,01 ms, `scroll-behavior: auto`, 0 animasi berjalan; tidak ada error.
- **Cek hardcode URL ruang insiden:** `IncidentRoom.tsx` sebelumnya memakai `window.history.replaceState(null, "", "/?id=...")` dan `"/"`; diperbaiki ke `const ROOM_PATH = "/ruang-insiden"` (dan ditambah asersi regresi R03). Playwright: setelah consent + `Mulai unggah`, URL menjadi `http://127.0.0.1:3216/ruang-insiden?id=<uuid>`; reload tetap di `/ruang-insiden?id=<uuid>` dengan heading `Ruang insiden`, 0 console/page error. Adapter API tetap memakai path relatif `/api/*` same-origin.
- **Smoke end-to-end lokal (rute baru):** `node scripts/smoke.mjs --base-url http://127.0.0.1:3216` → **15/15 PASS** (timer server 215 ms, client 1251 ms); `--scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png` → **15/15 PASS** (timer server 2113 ms, client 3150 ms); `node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3216` → lulus (2 bukti case-03 → `menunggu/menunggu_persetujuan`, 3 dokumen DRAF, 2 ask-back identitas). `scripts/record-demo.mjs` diperbarui (`/` → klik `Mulai buat laporan` → `/ruang-insiden`; `node --check` lulus; video tidak direkam ulang).
- **Proposal PDF final:** versi **9 halaman (≤10) MTD owner** (commit remote `mozatech-dev` 21 Des 2026, termasuk `43afe0f`), identitas tim terisi (MozaTech-Dev (MTD): Jasson 4342611015, Shalahuddin Al-Ayyubi/Awang 4332311020, Zhafran An-Nawawi 4342611001, Ammar 4342611026); `docs/BELA-Proposal-Teknis.pdf` = `public/landing/BELA-Proposal-Teknis.pdf`, sha256 **`06b8ef9e09df2f0c0ef3e16b9ff4abf2d88a32c36e65b3e76c55fdbf1af307e5`** (233.105 B), metadata Title `BELA - Proposal Teknis | MozaTech-Dev (MTD)`. PDF menyebut URL deployment root `https://web-production-25e004d4.up.railway.app` (kini landing); rute demo `/ruang-insiden` tercantum di README & landing. Regenerasi 6 halaman worker dibuang saat rebase (digantikan versi MTD owner).
- **QR/poster & video:** poster tidak diubah; `poster/src/config.json` `url` = `https://web-production-25e004d4.up.railway.app` (root), sejak rute baru root menampilkan landing lalu satu klik ke `/ruang-insiden`, QR tetap valid tanpa cetak ulang. Video final & evidence historis tidak diubah (video lama mulai di landing → demo, tetap masuk akal; skrip perekam sudah mengikuti rute baru).
- **Live pasca-deploy (Vibe coder, 21 Des 2026 20:04–20:08 UTC):** main `47a5c64` (rebase route change di atas `43afe0f` = backdrop hero kontur teal + proposal MTD 9 halaman), deploy Railway `da91388f-cde9-48be-9e16-3a857ea92945` **SUCCESS**, CI GitHub `50887029529` **success**. HTTP live: `/` 200 (landing; 16 tautan `/ruang-insiden`, 9 `Mulai buat laporan`, 0 `href="/landing"`), `/ruang-insiden` 200 (title `Ruang Insiden, BELA`, `noindex`, `Kembali ke landing BELA`), `/landing` 308 → `/`, `/landing?x=1` 308 → `/?x=1`, `/demo` 308 → `/ruang-insiden`, aset `/landing/**` 200, `/api/health?deep=1` 200 (`db/storage ok`), PDF live sha256 `06b8ef9e…f307e5`. Playwright live 6 viewport (`/tmp/route-live/landing-*.png`, `ruang-insiden-*.png`, `video-dialog.png`, `report.json`; tidak di-commit): 0 overflow (`docW=winW`), 0 console/page error; gap header→eyebrow 96 px di 1920/1366/1280, 72 px di 768, 40 px di 390/320; primary `Mulai buat laporan` above-the-fold di semua viewport (y 595–643 / 585–633 / 381–429 / 419–467 / 490–538), secondary `Tonton video` juga terlihat; header CTA `Buka demo live` → `/ruang-insiden`; klik primary → `/ruang-insiden` (heading `Mulai dari bukti yang Anda punya`), wordmark ruang insiden → `/`; secondary membuka `<dialog>` dengan `<source src="/landing/bela-demo-720p.mp4">` dan Escape menutup; navigasi `/landing` berakhir di `/`; focus-visible primary outline solid 2 px putih (inset -4 px); backdrop kontur teal `43afe0f` tampil halus tanpa mengganggu kontras. Tidak ada blocker deploy tersisa.

## 11. Verifikasi corak artistik landing (21 Des 2026)

- **Lingkungan:** worktree `/opt/data/orca/workspaces/bela/landing-art`, branch `feat/landing-art-patterns`, basis `main` `628a91f`; Next.js 16.5.3; production build lokal `npx next start -H 127.0.0.1 -p 3217`; Playwright Chromium headless (`/opt/data/.local/pw`, `PLAYWRIGHT_BROWSERS_PATH=/opt/data/.local/pw-browsers`). Tidak mengubah `/opt/data/bela`, `public/landing/**`, `docs/audit/**`, video/poster/QR, API/database, atau isi proposal PDF; tidak commit/push.
- **Perubahan:** lapisan dekoratif latar untuk seluruh landing dari header sampai footer melalui token lokal `.lp` dan blok CSS baru di `src/app/landing.css`, komponen server `src/components/landing/LandingDecor.tsx` (SVG kontur inline `aria-hidden="true"`, `pointer-events: none`, `position: absolute`), warna teks footer diperterang, dan `StepsProgress.module.css` rail diberi latar gradien halus. Semua perubahan copy = 0; tidak ada em dash baru; struktur grid, urutan seksi, tinggi/posisi CTA, dan aturan jarak header ke eyebrow tidak berubah.
- **Build & tes:** `npm run lint` **exit 0, 0 error, 3 warning** (`@next/next/no-img-element` untuk SVG logo di `SiteFooter.tsx:12`, `SiteHeader.tsx:9`, `StopBand.tsx:9`; sama seperti baseline); `npm run typecheck` lulus; `npm test` **226/226 lulus** (0 fail/skip); `node --test tests/qa-static.test.mjs` **4/4 lulus**; `npm run build` lulus (`○ /`, `○ /ruang-insiden`).
- **Screenshot evidence (semua dibuka dan diperiksa visual; tidak di-commit):** `/tmp/landing-art/{1920x959,1366x768,1280x720,768x1024,390x844,320x720}-fold.png` dan `-full.png`; per-seksi `/tmp/landing-art/sec-{1366,390,320}-*.png`; hover/focus `/tmp/landing-art/1366-primary-hover.png`, `1366-primary-focus.png`, `1366-secondary-hover.png`; reduced-motion `/tmp/landing-art/1366-reduced-motion-fold.png`; ruang insiden `/tmp/landing-art/ruang-insiden-1366-fold.png`; data `/tmp/landing-art/metrics.json`, `capture-final.json`, `contrast-results.json`, `interactions.json`.
- **Pengukuran Playwright 6 viewport:**

| Viewport | Overflow X | Gap header ke eyebrow | Header height | Header CTA | Primary CTA | Secondary CTA | Console/page error |
|---|---:|---:|---:|---|---|---|---:|
| 1920×959 | 0 (`1920=1920`) | 96 px | 72 px | above-the-fold | above-the-fold (y 594–642) | above-the-fold | 0 |
| 1366×768 | 0 | 96 px | 72 px | above-the-fold | above-the-fold (y 594–642) | above-the-fold | 0 |
| 1280×720 | 0 | 96 px | 72 px | above-the-fold | above-the-fold (y 584–632) | above-the-fold | 0 |
| 768×1024 | 0 | 72 px | 64 px | above-the-fold | above-the-fold (y 380–428) | above-the-fold | 0 |
| 390×844 | 0 | 40 px | 64 px | above-the-fold | above-the-fold (y 418–466) | above-the-fold | 0 |
| 320×720 | 0 | 40 px | 64 px | above-the-fold | above-the-fold (y 489–537) | above-the-fold | 0 |

  - Header 320 px: logo ubin 109,09×24 px (x 20–129), CTA `Buka demo live` 155 px (x 145–300), gap 16 px, tanpa overlap/pecah; 0 overflow horizontal.
  - Semua seksi terlihat mendapat perlakuan visual yang koheren: header gradien krem + hairline gradien; hero gradien seafoam + kontur + titik halus; Masalah ledger + kartu statistik; Interlude gradien + pulau kontur; Enam langkah watermark angka + ikon gradien; pita Berhenti gradien teal gelap + kontur; Dua gerbang kartu berbayangan + kartu 0; Tiga dokumen lembar bergaris atas gradien; Bukti produk bingkai lembut + pita catatan; Privasi dua panel ledger; FAQ kartu putih bergaris atas teal; CTA akhir gradien krem-seafoam + kontur; footer teal gelap + kontur + logo `bela-logo-tile-white.svg`.
- **Kontras efektif (sampling piksel latar screenshot dengan teks disembunyikan sementara, dihitung terhadap warna teks terhitung):** minimum keseluruhan **4,87:1** pada 390 px (`.lp-factstrip-label` muted di gradien hero) dan **5,00:1** pada 1366 px; per seksi minimum 1366 px: header 7,59, hero 5,00, Masalah 5,75, Interlude 7,36, Enam langkah 5,95, StopBand 5,56, Dua gerbang 5,94, Tiga dokumen 6,03, Bukti produk 5,68, Privasi 5,90, FAQ 7,27, CTA akhir 5,71, footer 5,17. Semua teks body ≥ 4,5:1 dan heading ≥ 3:1 di latar efektif.
- **Interaksi & keyboard:** hover primary mengubah gradien `#0F5F6F/#0B5563/#0A4B58` → `#0D5462/#094450`; focus-visible primary outline putih `2px solid`, offset `-4px`; FAQ `Enter` membuka `<details>`; navigasi anchor `#cara-kerja` menggulir ke seksi (hash benar); primary klik menuju `http://127.0.0.1:3217/ruang-insiden` (heading `Mulai dari bukti yang Anda punya`, 0 console/page error); dialog video hero terbuka dengan fokus awal `Tutup dialog video`, Escape menutup dan mengembalikan fokus ke `Tonton video`.
- **Reduced motion (`prefers-reduced-motion: reduce`):** `.lp-decor-lines` `animation-name: none`, `animation-duration: 0s`, `document.getAnimations()` 0, tidak ada animasi berjalan; transisi global 0,01 ms; screenshot fold diperiksa.
- **Halaman `/ruang-insiden`:** HTTP 200, title `Ruang Insiden, BELA`, heading `Mulai dari bukti yang Anda punya`, 0 console/page error, 0 overflow horizontal, tampilan tetap memakai `globals.css` (screenshot `/tmp/landing-art/ruang-insiden-1366-fold.png`).
- **Smoke lokal:** `node scripts/smoke.mjs --base-url http://127.0.0.1:3217 --timeout 60000 --poll 500` → **15/15 PASS** (ask-back=3, dokumen 3 DRAF, unggah ke 3 dokumen server 216 ms/client 746 ms).
- **Yang sengaja tidak diubah:** copy/klaim, urutan seksi, grid, aturan jarak hero (96/72/40), header dan logo lockup yang disetujui, aset `public/landing/**`, halaman `/ruang-insiden`, video/poster/QR, API/database, proposal PDF, dan `docs/audit/**`.
- **Risiko/deviasi:** gradien latar dan patterned background menambah sedikit kerja paint/compositing tetapi hanya CSS (tanpa blur baru, tanpa gambar/dependensi baru); animasi drift kontur hanya transform 10 px, 28 detik, aktif hanya di desktop dan mati total saat reduced motion. Footer kini blok gelap kedua yang disengaja (sesuai permintaan owner dan CONCEPT §4.2 diperbarui); kontras footer diukur ulang minimal 5,17:1.
- **Live pasca-deploy (Vibe coder, 21 Des 2026 21:36 UTC):** main `9aea563` (di atas `628a91f`), deploy Railway `f549afc1-1930-454f-8cdd-0d3a9fd754f2` **SUCCESS**, CI GitHub run `50904736369` **success** (1m9s). HTTP live: `/` 200 (11 lapisan `.lp-decor-*` ter-render, 0 em dash di HTML), `/ruang-insiden` 200, `/api/health?deep=1` 200, `/landing` 308 → `/`. Playwright live 6 viewport (`/tmp/landing-live-art/*.png`, `report.json`; tidak di-commit): 0 overflow (`docW=winW`), 0 console/page error, 11 dekorasi; gap header→eyebrow 96 px (1920/1366/1280), 72 px (768), 40 px (390/320); primary above-the-fold y 594–642 / 584–632 / 380–428 / 418–466 / 489–537; klik primary → `/ruang-insiden` (h1 `Mulai dari bukti yang Anda punya`), dialog video `<source src="/landing/bela-demo-720p.mp4">` buka/Escape tutup, focus-visible primary outline putih `2px solid` offset `-4px`, reduced-motion 0 animasi berjalan, logo footer `bela-logo-tile-white.svg`. Commit `9aea563` juga membersihkan sisa penanda konflik di `docs/landing/CONCEPT.md` + `QA-REPORT.md` yang terbawa commit copy `628a91f`.
