# LOGO-CONCEPT — Identitas Logo BELA

> Sprint Landing 0 · 20 Des 2026 · Pemilik: **BELA Brand Designer** · Untuk: Vibe coder, Landing Engineer, BELA Landing Art Director
> Acuan: [`docs/landing/CONCEPT.md`](../docs/landing/CONCEPT.md) §4 (Meja Periksa), [`docs/landing/COPY.md`](../docs/landing/COPY.md) §1 & §12, [`docs/DESIGN.md`](../docs/DESIGN.md) §1–§2 & §4, [`src/app/landing/landing.css`](../src/app/landing/landing.css).
> Status: konsep + aset final siap integrasi. `src/**` tidak disentuh; Landing Engineer mengintegrasikan sendiri sesuai §8.

> **Revisi rute 21 Des 2026:** landing kini di `/` (`src/app/page.tsx`, `src/app/landing.css`, `src/app/fonts/`); `/landing` hanya redirect permanen → `/`; aset brand tetap di `public/landing/brand/`.

**Revisi 21 Des 2026 — Pilihan 1 owner (diterapkan di landing):** setelah review owner (keterbacaan 9/10, kerapian 8/10, kekhasan 5,5/10, daya tarik emosional 5/10; lockup lama terasa mengulang "B BELA" dan terlalu hitam), navbar/footer/pita beralih ke **lockup ubin**: monogram `B` putih di dalam ubin teal membulat (geometri favicon, rx 9 pada tinggi 48) + wordmark `BELA.` ink + **titik akhir teal diperbesar** (`r 5.6` vs `4.51`; Ø 0,233X vs 0,188X). Varian pita teal invers: ubin putih, `B` teal, wordmark putih, titik `--primary-tint`. Aset: `bela-logo-tile.svg` (nav 26/24px, footer 30px) dan `bela-logo-tile-white.svg` (pita 30px). Dokumen §1–§9 dipertahankan sebagai arsip Arah B awal; lockup lama `bela-logo-primary.svg`/`bela-logo-white.svg` tetap ada untuk cetak/brand sheet, tidak dipakai di landing. Lihat §10.

---

## 1. Ringkasan strategi

**Satu kalimat.** Logo BELA adalah **monogram `B.`** — huruf B yang disusun seperti lembar berkas/formulir — yang berpasangan dengan wordmark **BELA.** yang ditutup **titik akhir teal** yang sama dengan H1 landing.

**Mengapa ini evolusi Meja Periksa, bukan tempelan.**

- Meja Periksa sudah punya tanda tangan visual yang paling khas di seluruh halaman: **titik akhir `--primary #0B5563` pada H1 “Bukti jadi berkas.”** dan stempel yang berubah dari `DRAF — BELUM DISETUJUI` menjadi `FINAL`. Logo mengambil satu elemen itu — titik akhir —dan menjadikannya milik brand, bukan hanya milik H1.
- Big idea **“Berkas yang menunggu satu tanda tangan.”** diterjemahkan tanpa gambar harfiah: monogram B dibentuk dari bidang berkas dengan sudut formulir, lalu ditutup satu titik. Tanpa perisai, centang, timbangan, kunci, atau ikon Lucide — semua yang dilarang di brief.
- Monogram `B.` berdiri sendiri sebagai kalimat: **“Berkas.”** Dalam lockup, `B` menjadi inisial/paraf dan `BELA.` adalah nama lengkap yang ditandatangani. Titik selalu di ujung — seperti akhir kalimat, akhir berkas, akhir proses yang berhenti untuk manusia.
- Nada: tenang, editorial, presisi dokumen, manusiawi. Bidang rata, satu warna per elemen, tanpa gradien/bayangan/3D. Font tetap Plus Jakarta Sans (OFL) — wordmark di-outline dari Bold dan memakai tracking −0,02em yang sama dengan spesifikasi CONCEPT §4.3.
- Tanpa warna baru: hanya `--ink #1A1D21`, `--primary #0B5563`, `--surface #FFFFFF`, `--primary-tint #E3F2EF`, dan `--bg #F7F6F3` untuk latar uji.

**Aturan 16–48px yang dipegang.** Bentuk B dibuat dari batang 10/48 dan counter 10 unit agar tetap terbuka di 16px; sudut luar 7/8 (bukan lingkaran penuh) memberi ketegasan formulir dan keterbacaan kecil; titik pada lockup berukuran 0,188X sehingga tetap terbaca sebagai titik akhir di 16px.

---

## 2. Tiga arah eksplorasi & keputusan

Ketiga arah benar-benar berbeda (bukan variasi kecil), diuji pada 16/24/32/48px dengan Playwright Chromium dan dump piksel. File eksplorasi tersimpan di [`brand/source/eksplorasi/`](source/eksplorasi/).

| Kriteria | A · **Titik Akhir** (wordmark + titik teal) | B · **Monogram B. Berkas** (B dari lembar berkas + titik) | C · **Tanda Tangan** (wordmark + garis paraf dari kaki L) |
|---|---|---|---|
| Bentuk | `BELA.` — Plus Jakarta Sans Bold, titik teal diperbesar | `B.` monogram geometris grid 48 + wordmark `BELA.` | `BELA.` dengan garis paraf tipis yang keluar dari kaki L ke bawah A, lalu titik |
| Keterbacaan 16–48px | Sangat baik (hanya teks + titik) | Sangat baik; B + counter tetap terbaca di 16px | **Gagal di ≤20px**: garis paraf menabrak kaki huruf, titik menjauh dari A |
| Kekhasan | Sedang — banyak brand bisa mengetik ulang `BELA.` | **Tinggi** — monogram punya bentuk sendiri, ikut menjadi favicon/app icon | Sedang–tinggi di ukuran besar; mendekati klise garis bawah logo |
| Hubungan konsep | Paling langsung ke H1, tetapi tanpa “berkas” | Monogram = lembar berkas; titik = tanda tangan/akhir berkas | “Paraf” manusiawi, tetapi tidak bicara dokumen |
| Satu warna | Baik | Baik — semua varian bisa satu tinta | Baik, tetapi garis paraf menyatu dengan huruf saat dicetak satu warna |
| Favicon | Tidak punya bentuk ringkas | **Kuat** — B putih di ubin teal, terbaca 16px | Detail hilang |

**Keputusan: Arah B — Monogram `B.` Berkas + wordmark `BELA.`**

Alasan:

1. Hanya arah B yang memberi **bentuk milik sendiri** untuk ruang sempit (favicon, app icon, avatar) sekaligus wordmark yang setia pada Meja Periksa.
2. Arah A dipertahankan sebagai bagian dari B: wordmark `BELA.` dan titik akhir teal-nya persis gagasan A.
3. Arah C diuji nyata dan ditolak karena detail mati di 16–20px — bertentangan dengan syarat keterbacaan.
4. Varian yang diuji dalam perjalanan dan dipilih/ditolak secara sadar:
   - **Titik di dalam counter A** (menggantikan fungsi titik akhir): ditolak — di kecil A terbaca seperti huruf berlubang/tanda mata, dan titik kehilangan posisi “akhir kalimat”.
   - **Titik kotak (cap stempel)** vs titik bulat: kotak terasa seperti tombol “stop”/notifikasi; bulat selaras dengan titik H1 dan PJS.
   - **B bulat penuh (r 12)** vs **B sudut formulir (r 7/8)**: r 7/8 dipilih karena lebih khas, lebih presisi dokumen, dan counter lebih terbuka di 16px.
   - **Favicon bertitik** vs **tanpa titik**: tanpa titik dipilih; di 16px B putih lebih besar dan tegas, sedangkan identitas titik sudah dibawa lockup/mark.

---

## 3. Konstruksi logo

Satuan dasar: **X = tinggi kapital wordmark = 48 unit** (di SVG lockup, 1 unit = 1/48 X; viewBox `-2 -8 237.27 58`).

### 3.1 Wordmark `BELA.`

- Sumber huruf: **Plus Jakarta Sans Bold** (OFL), sudah di-outline menjadi path — tidak ada dependensi font saat render.
- Tracking **−20/1000 em = −0,02em** (sama dengan CONCEPT §4.3).
- Lebar tinta `BELA` = 3,22X (154,50 unit); tinggi 1X (48 unit); cap atas di y=0, baseline di y=48.
- **Titik akhir**: lingkaran **Ø 0,188X** (r = 4,51 unit; 140 unit font, sedikit lebih besar dari periode font 132 unit untuk keseimbangan optis). Jarak dari tepi kanan A ke tepi kiri titik **0,086X** (64 unit font). Dasar titik menempel baseline.

### 3.2 Monogram `B.`

Grid 37 × 48 (satuan unit logo, cap 48):

- Batang kiri **10** (0,208X).
- Mangkuk atas lebar **33**, mangkuk bawah lebar **37**; tinggi masing-masing 24; pinggang di y=24 dengan lekukan 3 unit.
- Sudut luar: **r 7** (atas) dan **r 8** (bawah) — sudut formulir; mana yang lebih tajam terasa seperti formulir/ledger, bukan ikon aplikasi bulat.
- Counter: atas **13 × 10** (x 10–23, y 9–19), bawah **17 × 10** (x 10–27, y 29–39), ujung kapsul r 5.
- Titik (hanya pada mark berdiri sendiri `bela-mark.svg`): lingkaran **Ø 12** (0,25 × tinggi B), jarak **8** dari tepi kanan B, pusat di (51, 42) sehingga dasar menempel baseline y=48. Total lebar mark 57 unit.

### 3.3 Lockup horizontal utama

- Monogram (tanpa titik) diskalakan ke **1,125X = 54 unit**, dasar di baseline wordmark (menonjol 6 unit di atas cap height — proporsi optis yang seimbang).
- Jarak monogram → wordmark **0,5X = 24 unit**.
- Wordmark `BELA.` dimulai di x = 41,625 + 24 = 65,625; titik akhir di pusat x = 228,76, y = 43,49, r = 4,51.
- Bounding box tinta: **233,27 × 54 unit** (rasio 4,32:1); viewBox dengan padding 2 unit: **237,27 × 58** (rasio 4,09:1).
- File SVG memuat `width`/`height` intrinsik + `viewBox`; `aria-label="BELA"`.

### 3.4 Favicon / app icon

- Ubin bujur sangkar membulat **32 × 32**, `rx = 6` (18,75%), `--primary #0B5563`; sudut transparan di luar ubin.
- Monogram **B tanpa titik**, putih `#FFFFFF`, tinggi **18/32** (56,25%), dipusatkan (x 9,06–22,94; y 7–25). Pada 16px: batang ±1,9px, counter ±1,9px — tetap terbuka (diverifikasi dengan dump piksel 16px).
- Kontras putih di teal **8,42:1** (WCAG AAA untuk teks; non-teks jauh di atas 3:1).
- `bela-favicon.svg` (32×32) dan `bela-app-icon.svg` (viewBox sama, atribut 512×512) berbagi geometri yang sama; PNG 32px & 512px dirender dari SVG yang sama dengan latar transparan.

---

## 4. Clear space & ukuran minimum

### 4.1 Clear space

- **Minimum: X/2 di semua sisi** (X = tinggi kapital wordmark).
- Untuk lockup, X = 0,828 × tinggi berkas SVG → clear space ≈ **0,414 × tinggi gambar lockup**.
- Tidak ada teks, garis, ikon, tombol, atau tepi kontainer lain di dalam bidang ini.
- Verifikasi navbar: header 72px (desktop) dengan logo 26px menyisakan 23px atas/bawah > X/2 = 10,8px. Footer: logo 30px, beri jarak 14px ke tagline (≥ X/2 = 12,4px). Di ponsel (nav 64px, logo 24px) sisa 20px > X/2 = 9,9px.
- Catatan: padding 2 unit di dalam viewBox SVG hanya pengaman anti-clipping, **bukan** clear space. Pengintegrasi tetap memberi margin sesuai aturan X/2.

### 4.2 Ukuran minimum

| Bentuk | Minimum digital | Minimum cetak | Catatan |
|---|---|---|---|
| Lockup horizontal | tinggi **16px** (lebar 65,4px) | lebar 28mm | Diuji 1x & 2x; di bawah 16px counter B mulai menutup |
| Wordmark `BELA.` | tinggi **16px** (lebar 52,8px) | lebar 22mm | Titik akhir selalu ikut; jangan dipotong |
| Monogram `B.` | tinggi **16px** (lebar 18,8px) | tinggi 6mm | Di bawah 16px pakai ubin favicon |
| Favicon / app icon | **16 × 16px** | — | Ubin teal dengan B putih |

Ukuran render aktual (rasio viewBox): lockup 16→65,4×16 · 24→98,2×24 · 32→130,9×32 · 48→196,4×48; wordmark 16→52,8×16 · 48→158,4×48; mark 16→18,8×16 · 48→56,3×48.

---

## 5. Varian warna

Hanya token DESIGN §1. Kontras dihitung dengan rumus WCAG 2.x.

| Varian | File | Isi warna | Latar yang sah | Kontras |
|---|---|---|---|---|
| **Primary** | `bela-logo-primary.svg` | monogram + wordmark `#1A1D21`; titik `#0B5563` | kertas `#F7F6F3`, permukaan `#FFFFFF` | ink/kertas **15,65:1** · ink/putih **16,91:1** · titik teal/kertas **7,79:1** · titik teal/putih **8,42:1** |
| **Teal** | `bela-logo-teal.svg` | semua `#0B5563` | kertas/putih | **7,79:1** di kertas · **8,42:1** di putih |
| **White (pita teal)** | `bela-logo-white.svg` | monogram + wordmark `#FFFFFF`; titik `#E3F2EF` | teal `#0B5563` atau latar gelap | putih/teal **8,42:1** · titik tint/teal **7,30:1** |
| **Monokrom · ink** | `bela-logo-mono.svg` | semua `#1A1D21` | kertas/putih | **15,65:1** / **16,91:1** |
| **Monokrom · putih** | `bela-logo-mono-white.svg` | semua `#FFFFFF` | teal/gelap | **8,42:1** |

Varian turunan: `bela-wordmark.svg` / `bela-wordmark-white.svg`, `bela-mark.svg` / `bela-mark-white.svg`, `bela-favicon.svg`, `bela-app-icon.svg`, `bela-favicon-32.png`, `bela-favicon-512.png`.

Aturan pemilihan:

- Kertas/putih → **Primary** (default) atau **Teal** (satu warna).
- Pita teal **“Berhenti untuk manusia.”** / latar gelap → **White** (putih + titik `--primary-tint`, mengikuti aturan CONCEPT §4.2 & F5: teks putih, titik `--primary-tint`).
- Cetak/fax/bordir satu tinta → **Monokrom**.
- Tidak ada gradien, opacity, blend, atau warna di luar daftar ini.

---

## 6. Aturan “jangan”

1. **Jangan ketik ulang wordmark** dengan font lain atau teks CSS. `BELA` sudah di-outline dari Plus Jakarta Sans Bold; jangan ubah bobot, tracking, atau bentuk huruf.
2. **Jangan ubah titik akhir**: ukuran (Ø 0,188X di lockup, Ø 12 di mark), posisi di baseline, bentuk bulat, atau warnanya. Jangan pindahkan ke dalam huruf/A, jadikan kotak, atau hilangkan.
3. **Jangan tambah efek**: gradien, bayangan, glow, 3D/bevel, garis luar (outline), tekstur, atau opacity.
4. **Jangan putar, miringkan, regangkan, atau ubah rasio** lockup/mark/wordmark. Skala selalu proporsional.
5. **Jangan bungkus logo** dengan bingkai, kartu, kapsul, lencana, atau bentuk latar tambahan. Satu-satunya latar resmi adalah ubin favicon/app icon.
6. **Jangan tambah simbol lain**: perisai, centang, gelembung chat, timbangan, robot, globe, kunci, koper, huruf B kedua, atau ikon Lucide sebagai bagian logo.
7. **Jangan salah latar**: varian ink/teal jangan di atas pita teal/gelap (teal di atas teal 1:1, ink di atas teal 2,01:1 — gagal); varian putih jangan di atas kertas/putih.
8. **Jangan langgar clear space & ukuran minimum**, dan jangan memakai logo di bawah 16px digital (kecuali ubin favicon pada 16px).

Diuji visual di brand sheet §06 (regang, putar, bayangan, varian ink di atas teal — semuanya ditandai ×).

---

## 7. Perilaku navbar, footer, favicon

**Navbar (`SiteHeader.tsx` + `landing.css`)**

- Ganti `<span className="lp-brand-mark">BELA</span>` dengan `<img className="lp-brand-logo" src="/landing/brand/bela-logo-primary.svg" alt="BELA" width={106} height={26}>` di dalam tautan `.lp-brand` yang sudah ada (pertahankan `aria-label="BELA — kembali ke atas"` dan `min-height: 44px`).
- Tinggi logo: **26px desktop** (≥768px; lebar 106,4px), **24px ponsel** (lebar 98,2px). Tinggi tinta 24,2px — sejajar dengan tinggi baris lama (24px), tidak menambah tinggi header 72/64px.
- Logo tidak berubah warna saat sticky/scroll; header tetap `--surface` + hairline `--line`. Fokus keyboard memakai outline 2px `--primary` milik tautan `.lp-brand` (bawaan `landing.css`).
- Tanpa animasi pada logo; `prefers-reduced-motion` tidak terpengaruh.

**Footer (`SiteFooter.tsx` + `landing.css`)**

- Ganti `<p className="lp-footer-mark">BELA</p>` dengan `<img className="lp-footer-logo" src="/landing/brand/bela-logo-primary.svg" alt="BELA" width={123} height={30} loading="lazy" decoding="async">`.
- Tinggi logo **30px** (lebar 122,7px), `margin-bottom: 14px` (≥ X/2 = 12,4px), lalu tagline `.lp-footer-tag` tetap di bawahnya. Latar footer `--bg #F7F6F3` → varian primary aman (15,65:1).
- Sembunyikan `.lp-footer-mark` bila masih ada di DOM; jangan duplikasi wordmark teks + gambar.

**Favicon & app icon**

- `<link rel="icon" href="/landing/brand/bela-favicon.svg" type="image/svg+xml">` + PNG 32px fallback; `apple-touch-icon` → `bela-favicon-512.png`. Di Next.js: `metadata.icons` (lihat §8) — atau Landing Engineer menyalin ke `app/icon.svg` bila lebih sesuai.
- Bentuk: ubin teal `#0B5563` rx 6/32 + B putih 18/32, tanpa titik. Sudut transparan; tetap terbaca di tab terang maupun gelap karena ubin solid.
- Di brand sheet §07 ditampilkan pada tab browser mock 16px dan ukuran 16/24/32/48.

**Pita teal / latar gelap**

- Pakai `bela-logo-white.svg` (putih + titik `--primary-tint`), tinggi 30px pada pita F5. Kontras putih 8,42:1 dan tint 7,30:1.

**Di luar halaman**

- Dokumen cetak/kop: varian teal atau mono ink, clear space X/2, minimum lebar 28mm (lockup) / 22mm (wordmark).
- Media sosial/avatar: ubin app icon (`bela-favicon-512.png`).
- Jangan memakai logo untuk mengesankan afiliasi dengan bank/IASC/OJK; logo bukan pengganti kuasa hukum.

---

## 8. Rekomendasi integrasi untuk Landing Engineer

Semua aset ada di `public/landing/brand/` (total ±17 KB). Tidak ada dependensi baru; tidak perlu mengubah token di `landing.css`.

### 8.1 Daftar file siap pakai

| File | Ukuran | Pakai di |
|---|---|---|
| `bela-logo-primary.svg` | 902 B | Header (26px) & footer (30px) di permukaan/kertas |
| `bela-logo-white.svg` | 896 B | Pita teal / latar gelap |
| `bela-logo-teal.svg` | 902 B | Satu warna teal di kertas/putih |
| `bela-logo-mono.svg` | 902 B | Monokrom gelap |
| `bela-logo-mono-white.svg` | 893 B | Monokrom terang |
| `bela-wordmark.svg` / `bela-wordmark-white.svg` | 668 B / 665 B | Wordmark saja |
| `bela-mark.svg` / `bela-mark-white.svg` | 300 B / 297 B | Monogram `B.` saja |
| `bela-favicon.svg` | 371 B | Favicon vektor 32×32 |
| `bela-app-icon.svg` | 373 B | App icon vektor (atribut 512×512, viewBox 32) |
| `bela-favicon-32.png` | 656 B | Favicon PNG 32×32 (RGBA, sudut transparan) |
| `bela-favicon-512.png` | 9,8 KB | Apple touch / app icon 512×512 |

Semua SVG sudah dioptimasi **SVGO 3 (multipass, presisi 2 desimal)** dengan `removeViewBox` dimatikan; isi hanya `<path>`, `<circle>`, `<rect>` — tanpa font, `<style>`, `<script>`, atau referensi eksternal. Total isi folder ±17,6 KB.

### 8.2 Perubahan kode yang disarankan (belum diterapkan)

`src/components/landing/SiteHeader.tsx`:

```tsx
<a className="lp-brand" href="#atas" aria-label="BELA — kembali ke atas">
  <img
    className="lp-brand-logo"
    src="/landing/brand/bela-logo-primary.svg"
    alt="BELA"
    width={106}
    height={26}
    decoding="async"
  />
</a>
```

`src/components/landing/SiteFooter.tsx`:

```tsx
<div className="lp-footer-brand">
  <img
    className="lp-footer-logo"
    src="/landing/brand/bela-logo-primary.svg"
    alt="BELA"
    width={123}
    height={30}
    loading="lazy"
    decoding="async"
  />
  <p className="lp-footer-tag">Agen tanggap darurat penipuan belanja online</p>
</div>
```

`src/app/landing.css` (tambahan; `.lp-brand-mark` / `.lp-footer-mark` lama boleh dihapus bila tak dipakai):

```css
.lp-brand-logo { display: block; height: 24px; width: auto; }
@media (min-width: 768px) { .lp-brand-logo { height: 26px; } }
.lp-footer-logo { display: block; height: 30px; width: auto; margin-bottom: 14px; }
```

Metadata ikon (di `src/app/page.tsx`, route landing `/`):

```ts
icons: {
  icon: [
    { url: "/landing/brand/bela-favicon.svg", type: "image/svg+xml" },
    { url: "/landing/brand/bela-favicon-32.png", sizes: "32x32", type: "image/png" },
  ],
  apple: "/landing/brand/bela-favicon-512.png",
}
```

Catatan:

- `alt="BELA"` + `aria-label` tautan yang sudah ada: tautan berlabel tetap terbaca “BELA — kembali ke atas”; gambar tidak perlu dekorasi tambahan.
- `width`/`height` menjaga rasio dan mencegah CLS; CSS `height` + `width:auto` mempertahankan rasio viewBox 4,09:1 (lockup).
- Jangan gunakan `next/image` untuk SVG (optimizer Next tidak mengoptimasi SVG); `<img>` statis cukup, 902 B, tanpa request font.
- Bila Landing Engineer memindahkan pita teal menjadi komponen, pakai `bela-logo-white.svg` untuk logo di dalamnya.
- Untuk Art Director: usulan pembaruan CONCEPT §4.3 baris “Wordmark BELA” → “Logo BELA: lockup `bela-logo-primary.svg` (monogram B. + wordmark BELA. + titik akhir `--primary`); nav 26/24px, footer 30px”, dan §4.6 catatan bahwa monogram/logo bukan ikon Lucide melainkan aset brand di `public/landing/brand/`.

---

## 9. Verifikasi (bukti, bukan klaim)

Semua diuji di **Playwright Chromium** (headless, `/opt/data/.local/pw`), skrip [`brand/source/render_assets.cjs`](source/render_assets.cjs), output di `brand/renders/`.

| Uji | Metode | Hasil |
|---|---|---|
| Render ukuran 16/24/32/48px (lockup, mark, wordmark), DPR 2 & DPR 1 | Tangkapan bagian `#ukuran` pada `brand-sheet.html` | `brand/renders/03-ukuran-16-48.png` (2x), `03b-ukuran-1x.png` (1x, piksel nyata). Terukur: lockup 65,4×16 · 98,2×24 · 130,9×32 · 196,4×48; mark 18,8×16 · 56,3×48; wordmark 52,8×16 · 158,4×48. 16px terbaca “B BELA.” dan “B.” |
| Dump piksel 16px (pra-render) | Raster 16px → ASCII bitmask | Counter B tetap terbuka; titik akhir terbaca sebagai 2–3 px teal; lockup tidak menutup antar huruf |
| Navbar, ponsel, footer, pita teal | Mock dengan token & tipografi aktual di brand sheet §04 | `brand/renders/04-navbar-footer-pita.png`; logo 106,4×26 (desktop), 98,2×24 (ponsel), 122,7×30 (footer); tidak ada overflow (scrollWidth = clientWidth 1102) |
| Favicon & app icon | Tab browser mock 16px + ukuran 16/24/32/48 + PNG 32/512 transparan | `brand/renders/07-favicon.png`; PNG 32 = RGBA 32×32, sudut (0,0,0,0), tengah putih; 512×512 9,8 KB |
| Kontras | Rumus WCAG 2.x | ink/kertas 15,65:1 · ink/putih 16,91:1 · teal/kertas 7,79:1 · teal/putih 8,42:1 · putih/teal 8,42:1 · tint/teal 7,30:1 — semua lolos AA/AAA untuk teks dan ≥3:1 non-teks |
| Kebersihan aset | grep di `public/landing/brand/` | Hanya warna token (#1A1D21, #0B5563, #FFF, #E3F2EF); tag hanya `svg`, `path`, `circle`, `rect`; tanpa font/gambar/script/URL; tanpa emoji di seluruh `brand/` |
| Brand sheet utuh | Render full-page 1440 DPR 2 | `brand/brand-sheet.png` (2880 × 20396); `scrollWidth = clientWidth = 1440`; 0 error konsol; 4 bobot Plus Jakarta Sans status `loaded`; 0 elemen melimpah ke kanan |
| Teks & makna | Inspeksi visual + copy | Wordmark terbaca “BELA” (aksara Latin, Bahasa Indonesia); tidak ada klaim, emoji, atau logo bank/institusi nyata |

**Batasan yang jujur.** Pengujian dilakukan pada brand sheet statis (bukan build Next.js) karena `src/**` tidak disentuh pada turn ini; integrasi aktual di header/footer diverifikasi oleh Landing Engineer saat memasang. Ekspor SVG memakai 2 desimal (galat < 0,01 unit logo, tak terlihat pada 48px ke bawah).

---

## 10. File & reproduksi

```
brand/
├── LOGO-CONCEPT.md              dokumen ini
├── brand-sheet.html             brand sheet self-contained (SVG inline)
├── brand-sheet.png              render full-page 1440 @2x
├── renders/                     bukti uji per bagian (01–08) + 03b-ukuran-1x.png
└── source/
    ├── build_logo.py            generator master SVG + eksplorasi (fontTools)
    ├── build_brand_sheet.py     generator brand-sheet.html
    ├── render_assets.cjs        render PNG favicon + brand sheet + tangkapan uji (Playwright)
    ├── svgo.config.js           konfigurasi SVGO lokal (removeViewBox: false)
    ├── bela-*.source.svg        master (grup ber-id, mudah diedit)
    └── eksplorasi/
        ├── arah-a-titik-akhir.svg
        ├── arah-b-monogram-berkas.svg
        └── arah-c-tanda-tangan.svg
public/landing/brand/            aset final teroptimasi (§8.1)
```

Reproduksi (dari root `landing/`):

```bash
python3 brand/source/build_logo.py
# optimasi: svgo --config brand/source/svgo.config.js -i <in> -o <out> (multipass, precision 2)
python3 brand/source/build_brand_sheet.py
PLAYWRIGHT_BROWSERS_PATH=/opt/data/.local/pw-browsers node brand/source/render_assets.cjs
```

`build_logo.py` membutuhkan `fontTools` (tidak ditambahkan ke `package.json`) dan membaca `poster/fonts/PlusJakartaSans-Bold.ttf`. Jika font atau fontTools tidak ada, SVG final di `public/landing/brand/` tetap valid dan mandiri (hanya path).


---

## 10. Revisi 21 Des 2026 — Lockup ubin teal (Pilihan 1 owner)

**Masukan owner.** Logo lama kuat secara teknis (keterbacaan 9/10, kerapian 8/10) tetapi kurang khas (5,5/10) dan kurang menarik secara emosional (5/10): monogram `B` polos di samping huruf `B` pertama wordmark terbaca sebagai pengulangan "B BELA"; hampir seluruh logo hitam sehingga di 26px titik teal kecil hampir tak terlihat; bentuk "B sebagai lembar berkas" belum langsung terbaca. Rekomendasi utama owner: monogram `B` di dalam ubin teal membulat seperti favicon + wordmark `BELA.` di sebelahnya, dengan titik akhir teal diperbesar sedikit.

**Keputusan.** Pilihan 1 diterapkan langsung di landing (bukan redesign monogram). Fondasi Arah B dipertahankan; yang ditambah adalah blok warna teal yang tegas dan titik akhir yang lebih terbaca.

**Spesifikasi lockup ubin (`public/landing/brand/bela-logo-tile.svg`, `bela-logo-tile-white.svg`):**
- ViewBox `-2 -2 236.4 52`; tinggi tinta 48 sama dengan tinggi kapital wordmark; padding 2 unit.
- Ubin: persegi 48×48, `rx 9` (proporsi favicon 6/32), warna `--primary #0B5563` (varian putih: `#FFFFFF`).
- Monogram: path favicon yang sama (`B` putih di ubin teal), di-skala 1,5×; pada varian pita teal `B` memakai `--primary` di atas ubin putih. Tanpa titik di dalam ubin (titik tetap milik wordmark).
- Jarak ubin→wordmark: 14 unit; wordmark `BELA.` Plus Jakarta Sans Bold ter-outline, fill `--ink` (varian putih: `#FFFFFF`).
- Titik akhir: `r 5.6` (sebelumnya 4.51), pusat `cx 226.8`, `cy 42.4` sehingga dasar titik tetap menempel baseline; `--primary` (varian putih: `--primary-tint`).
- Ukuran render: tinggi 26px desktop → lebar ±118px; 24px ponsel → ±109px; 30px footer/pita → ±136px. Di 320px, header memakai gap 12px agar logo + CTA tetap muat tanpa overflow.
- Kontras: `B` putih di ubin teal 8,42:1; wordmark ink di putih/kertas 15,65–16,91:1; wordmark putih & `B` teal di pita teal 8,42:1; titik tint di teal 7,30:1.

**Diuji (Playwright, build lokal + live):** 320/360/390/768/1440/1920px: gambar termuat, tidak ada overflow horizontal, header 64/72px tidak berubah tinggi; 0 console error; fokus keyboard `.lp-brand` tetap outline 2px `--primary`; footer/pita logo termuat saat di-scroll. Preview ukuran 16/20/24/26/30/52px: B terbaca sebagai ubin, bukan huruf kedua yang polos.

**Status aset lama.** `bela-logo-primary.svg`, `bela-logo-white.svg`, `bela-logo-teal.svg`, `bela-logo-mono*.svg` tetap dipertahankan (cetak, brand sheet, arsip). Favicon/app icon tidak berubah — justru menjadi acuan visual lockup baru.
