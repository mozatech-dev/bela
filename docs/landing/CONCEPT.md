# CONCEPT, Arah Kreatif Landing BELA

> **Pembaruan rute 21 Des 2026:** landing sekarang dirilis di **`/`** (`src/app/page.tsx`, CSS `src/app/landing.css`, font `src/app/fonts/`), ruang insiden di **`/ruang-insiden`** (`src/app/ruang-insiden/{page,layout}.tsx`), `/landing` → `/` redirect permanen 308 exact-path, `/demo` → `/ruang-insiden` (308). Aset publik tetap di `public/landing/...`. Header CTA tetap `Buka demo live`; hero primer `Mulai buat laporan` → `/ruang-insiden`; sekunder `Tonton video`; semua tautan aplikasi mengarah ke `/ruang-insiden`. Bagian 13 diperbarui sesuai keputusan owner.

> Sprint Landing 0 · 20 Des 2026 · Pemilik: **BELA Landing Art Director** · Review: Vibe coder
> Acuan: [`docs/SPEC.md`](../SPEC.md), [`docs/DESIGN.md`](../DESIGN.md), [`docs/UX-FLOW.md`](../UX-FLOW.md), [`docs/POSTER-CONCEPT.md`](../POSTER-CONCEPT.md), [`docs/EXTRACTION-CONTRACT.md`](../EXTRACTION-CONTRACT.md), [`docs/RUBRIC-AUDIT.md`](../RUBRIC-AUDIT.md), [`README.md`](../../README.md), `poster/src/config.json`, [`brand/LOGO-CONCEPT.md`](../../brand/LOGO-CONCEPT.md) (identitas logo, Arah B), dan aset `public/landing/brand/`.
> Copy final siap tempel: [`COPY.md`](COPY.md). Semua nama, nominal, rekening, dan hash di dokumen ini **sintetis**.

---

## 1. Keputusan utama (ringkas)

- **Nama arah kreatif:** **MEJA PERIKSA**: landing page yang tunduk pada aturan produknya sendiri.
- **Big idea:** **Berkas yang menunggu satu tanda tangan.**
- **Headline (H1):** **Bukti jadi berkas.**: sama dengan poster 4:5, dengan titik akhir berwarna `--primary #0B5563` sebagai tanda tangan visual.
- **Kalimat produk:** *Satu ruang insiden. Enam langkah agen. Satu tombol manusia.*
- **Subhead:** BELA mengubah screenshot chat, bukti transfer, dan mutasi yang berserakan menjadi tiga dokumen siap kirim. Agen bekerja sampai gerbang terakhir, lalu berhenti. Anda yang memeriksa. Anda yang mengirim.
- **Ide interaktif hero:** **Gerbang 2 hidup di hero**: pengunjung menekan `Setujui` pada satu lembar berkas ber-watermark `DRAF: BELUM DISETUJUI`, menyaksikan stempel berubah menjadi `FINAL` tanpa ada yang terkirim, lalu menekan aksi eksplisit kedua `Kirim ke bank`. Aturan produk ("0 dokumen keluar tanpa Setujui; Setujui tidak mengirim") dialami, bukan dijelaskan.
- **Gagasan visual:** **Meja kertas tenang.** Kertas hangat `--bg #F7F6F3`, permukaan putih, tinta `--ink #1A1D21`, satu aksen teal `--primary #0B5563`, garis rambut 1px `--line #E3E0DA`, stempel watermark, dan angka tabular. Tipografi editorial besar (Plus Jakarta Sans 700, clamp 44–104px) dengan grid 12 kolom asimetris 7/5. Tanpa ilustrasi, tanpa 3D, tanpa foto stok, tanpa gradien, tanpa glassmorphism, tanpa emoji. Selain **logo brand (§4.7)**, satu-satunya "gambar" adalah tangkapan layar asli produk dan artefak tipografis produk itu sendiri (lembar dokumen, stempel, chip status, timeline).
- **Logo (BELA Brand Designer, Arah B, Monogram B. Berkas; revisi 21 Des 2026 Pilihan 1 owner):** lockup aktif **`BELA.`** = monogram `B` putih di dalam **ubin teal membulat** (bentuk yang sama dengan favicon) + wordmark Plus Jakarta Sans Bold ter-outline (tracking -0,02em) + **titik akhir teal** yang sama dengan titik H1 "Bukti jadi berkas." (diperbesar ke Ø 0,233X); varian putih (ubin putih, `B` teal) untuk pita teal. Lockup lama `B + BELA.` tanpa ubin dipertahankan sebagai arsip cetak/brand sheet. Aset final di `public/landing/brand/`; aturan pakai §4.7.
- **Alur scroll = state machine produk:** halaman bergerak dari `menunggu` (hero) → `memeriksa` (enam langkah, rail status sticky) → `menunggu persetujuan Anda` (pita penuh **Berhenti untuk manusia.**) → `disetujui` → `terkirim`. Empat status resmi, tidak ada status karangan.
- **Alasan ini bukan landing SaaS generik:** tidak ada grid fitur berkartu-kartu, tidak ada metrik karangan, tidak ada testimoni/logo palsu, tidak ada animasi teater. Halaman melakukan apa yang diklaim produk: berhenti dan menunggu manusia. CTA utama selalu menuju **produk nyata** (`/ruang-insiden`), CTA sekunder ke video dan proposal.

Satu-satunya kalimat alternatif (opsional, bila owner ingin lebih emosional di H1; tetap dengan arah yang sama): **"Bukti Anda sudah cukup. Yang kurang cuma berkasnya."**: hanya boleh menggantikan subhead, bukan H1, karena H1 harus seragam dengan poster.

---

## 2. Positioning & pesan kunci

**Untuk siapa:** korban penipuan belanja online (atau keluarga yang membantu) yang sudah punya bukti tetapi kewalahan merapikannya; sekaligus juri Tech League yang menilai kejujuran dan keutuhan produk.

**Posisi satu kalimat:** BELA adalah agen tanggap darurat penipuan belanja online yang **mempercepat dan melengkapi laporan**: berkas siap kirim, Anda yang mengirim.

**Tiga bukti pembeda (dipakai konsisten di seluruh halaman):**

1. **Enam langkah yang benar-benar berurutan dan bisa diaudit**: bukan chatbot; setiap langkah punya alat deterministik dan jejak.
2. **Dua gerbang manusia yang mengikat di server**: `Setujui` mengunci berkas tetapi tidak mengirim; `Kirim ke bank` adalah aksi eksplisit kedua; 0 dokumen keluar tanpa Setujui; koreksi mencabut persetujuan.
3. **Jujur soal batas**: draft untuk diperiksa, indikasi bukan putusan hukum, data demo sintetis, retensi 24 jam, tanpa auto-submit ke portal mana pun.

**Yang tidak pernah dijanjikan (dilarang di seluruh copy, lihat COPY §17):** uang kembali/refund, tersambung ke IASC/OJK/bank, auto-submit, menggantikan kuasa hukum, "100% akurat", "dijamin", "resmi", akurasi lapangan dari 10/10 uji regresi sintetis.

**Nada emosional yang jujur:** tenang, tegas, empatik, tidak menggurui korban, tidak menakut-nakuti. Halaman tidak berteriak "SEGERA!!" dan tidak menghitung mundur. Ketegangan datang dari fakta (30–60 menit vs 12 jam) dan dari jeda dramatis saat agen **berhenti**.

---

## 3. Narasi emosional (lima babak)

| Babak | Section | Emosi yang dituju | Kalimat inti |
|---|---|---|---|
| 1. Pengakuan | Hero | Lega karena tidak diminta kerja lebih banyak; kendali tetap di tangan pengunjung | "Bukti Anda sudah ada. BELA yang merapikan. Anda yang memutuskan." |
| 2. Ketegangan jujur | Masalah (01) | Sadar ada celah waktu, tanpa panik buatan | "Uang berpindah dalam 30–60 menit. Laporan baru datang setelah 12 jam." |
| 3. Kerja yang terlihat | Cara kerja (02) + pita Berhenti | Percaya karena prosesnya transparan dan tahu di mana ia berhenti | "Enam langkah. Lalu berhenti untuk manusia." |
| 4. Kendali & bentuk | Dua gerbang (03) + Tiga dokumen (04) | Rasa aman: ada dua kunci, ada berkas nyata yang bisa dibaca | "Setujui mengunci berkas. Mengirim adalah keputusan kedua." |
| 5. Bukti & batas | Bukti produk (05) + Privasi (06) + FAQ (07) + CTA | Yakin untuk mencoba; tahu persis apa yang tidak dilakukan BELA | "Ini yang terjadi pada data Anda. Ini yang tidak akan pernah terjadi." |

**Aturan ritme:** setiap section punya satu ide. Tidak ada section yang berfungsi sebagai "kartu fitur" tanpa pekerjaan. Setelah section padat, beri satu layar napas (interlude tipografis atau pita Berhenti).

---

## 4. Arah visual, "Meja Periksa"

### 4.1 Prinsip

1. **Satu sistem dengan produk.** Landing memakai token, font, ikon, radius, dan istilah `docs/DESIGN.md` dan poster. Landing harus terlihat seperti potongan ruang insiden BELA, bukan kampanye terpisah.
2. **Struktur dulu.** Hairline, grid, dan skala tipografi membentuk halaman; warna aksen hanya menandai aksi dan status.
3. **Kosong itu mahal.** Whitespace lebar (section padding 64px ponsel / 128px desktop) adalah bahan desain utama. Tidak ada ornamen pengisi.
4. **Bahasa warna tetap, corak artistik terkendali (pembaruan 21 Des 2026).** Permukaan tetap memakai token DESIGN §1 ditambah aksen lokal seafoam/teal/pasir pucat (`.lp` token di §4.2). Atas permintaan owner, seluruh landing dari header sampai footer diperkaya lapisan latar dekoratif: gradien radial/linear lembut, kontur topografi tipis, pola titik/ledger halus, dan kartu berbayangan halus. Tetap tanpa blob neon ungu/biru, glassmorphism, noise/grain, atau emoji. Semua dekorasi adalah lapisan `aria-hidden`, `pointer-events: none`, `position: absolute` yang tidak mengubah grid, urutan seksi, copy, maupun posisi CTA.
5. **Jujur secara visual.** Semua angka di layar berasal dari dokumen atau dari simulasi yang berlabel jelas; tidak ada grafik hias.

### 4.2 Warna (hanya token DESIGN §1)

| Peran | Token | Hex | Pemakaian di landing |
|---|---|---|---|
| Kertas | `--bg` | `#F7F6F3` | Latar halaman |
| Permukaan | `--surface` | `#FFFFFF` | Kartu demo hero, lembar dokumen, bingkai tangkapan layar, nav saat sticky |
| Tinta | `--ink` | `#1A1D21` | H1/H2, judul, angka statistik |
| Tinta-2 | `--ink-2` | `#3F4650` | Lead, paragraf, isi langkah |
| Redup | `--muted` | `#55606C` | Caption, metadata, footnote sumber |
| Garis | `--line` | `#E3E0DA` | Hairline antar-section, bingkai figure, garis form |
| Garis kuat | `--line-strong` | `#8A867C` | Batas tombol sekunder, garis timeline langkah, outline lembar |
| Aksen | `--primary` | `#0B5563` | Tombol primer, tautan, eyebrow, titik akhir H1, node langkah aktif, pita Berhenti |
| Aksen hover | `--primary-hover` | `#094450` | Hover/pressed tombol primer |
| Aksen tint | `--primary-tint` | `#E3F2EF` | Latar chip netral, teks sekunder di atas pita teal |
| Bahaya | `--danger` / `--danger-tint` | `#B42318` / `#FDECEA` | Hanya penanda "jendela emas 30–60 menit" (bar + label chip); teks error form |
| Sukses | `--success` / `--success-tint` | `#1B6B3A` / `#E7F4EC` | Hanya di dalam chip status `terkirim` dan tangkapan layar |
| Nonaktif | `--disabled-bg` | `#ECEAE4` | Latar lembar tumpukan belakang, state nonaktif (bila ada) |

**Token corak artistik (lokal `.lp`, pembaruan 21 Des 2026):** `--lp-seafoam #97D3C1` (garis kontur/titik di seksi gelap dan aksen gradien), `--lp-seafoam-soft #CFEAE2`, `--lp-teal-ink #0B4F55` (tinta garis kontur di seksi terang), `--lp-teal-deep #063D47` (ujung gradien pita/footer), `--lp-sand #F3E6CC` dan `--lp-sand-soft #FBF5E9` (akses hangat terbatas pada gradien latar), `--lp-line-teal rgba(11, 85, 99, 0.14)` (hairline kartu), dan `--lp-shadow-soft` (bayangan tipis 1px highlight + 18px/42px teal 42%). Warna teks tidak berubah; gradien dijaga terang di area teks (efektif minimal 4.87:1 untuk body pada ukuran terkecil) dan gelap di area teks putih/pita tint (minimal 5.17:1 di footer).

**Proporsi warna:** ± 85% `--bg`/`--surface`, 10% `--ink`/`--ink-2`, ≤ 5% `--primary`. Warna status (`#7A5000/#FDF3DC`, `#1D4F91/#E8F0FB`, `#0B5563/#E3F2EF`, `#1B6B3A/#E7F4EC`) hanya muncul di **chip status** dan di dalam tangkapan layar produk.

**Dua blok terang-terbalik (pembaruan 21 Des 2026):** pita **"Berhenti untuk manusia."** memakai gradien teal gelap `#073C46 → #0B5563 → #0C5F6D` dengan kontur seafoam tipis, teks `#FFFFFF` dan `--primary-tint #E3F2EF` (terukur minimal 5.47:1), plus **footer** memakai gradien teal gelap `#063A44 → #0B5563 → #0D6472` dengan kontur seafoam dan logo `bela-logo-tile-white.svg`; teks footer `#E8F3F1` dan `#FFFFFF` (terukur minimal 5.17:1). Focus ring di kedua blok memakai outline `#FFFFFF` 2px + offset 2px. Blok gelap lain tidak ada.

**Data graphic jendela emas:** bar 12 jam memakai `--line-strong`; segmen 30–60 menit memakai `--danger #B42318` dengan label teks di chip `--danger-tint` + `--danger` (5,75:1) dan caption, warna tidak pernah satu-satunya pembeda (ada label + pola diagonal 45° 2px pada segmen). Skalanya jujur: 12 jam = 100%; 30–60 menit = 4,2–8,3% lebar bar (dilebarkan visual minimum 8px dengan garis penunjuk ke label; caption menjelaskan "skala 12 jam, segmen jendela emas dilebarkan agar terbaca").

### 4.3 Tipografi

Satu keluarga: **Plus Jakarta Sans** (sudah dipakai produk & poster; `next/font`, subset latin, `display: swap`, bobot 400/500/600/700, tanpa 300). Fallback `system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`. Angka penting memakai `font-variant-numeric: tabular-nums`.

| Peran | Ukuran / line-height | Bobot | Tracking | Warna | Catatan |
|---|---|---|---|---|---|
| `display` (H1 hero) | `clamp(2.75rem, 1.2rem + 6.2vw, 6.5rem)` → 44px @360, 104px @1440; lh 0.98 | 700 | -0.03em | `--ink`; titik akhir `--primary` | "Bukti jadi berkas." satu baris di desktop, boleh 2 baris di ponsel |
| `h2` (judul section) | `clamp(2rem, 1.25rem + 3vw, 3.5rem)` → 32px @360, 56px @1440; lh 1.05 | 700 | -0.025em | `--ink` | Maks 2 baris di desktop |
| `h3` (judul langkah/dokumen/gerbang) | 22 / 30 px (ponsel 20/28) | 600 | -0.01em | `--ink` | |
| `lead` | `clamp(1.125rem, 1rem + 0.5vw, 1.375rem)` → 18–22 / 1.55 | 400 | 0 | `--ink-2` | Maks 52ch |
| `body` | 17 / 28 (ponsel 16 / 26) | 400 | 0 | `--ink-2` | Maks 62ch; paragraf ≤ 2 kalimat |
| `body-strong` | 17 / 26 | 600 | 0 | `--ink` | Kalimat kunci |
| `small` | 14 / 22 | 400/500 | 0 | `--muted` | Footnote sumber, microcopy |
| `eyebrow` | 12 / 18 | 600 | 0.08em, HURUF KAPITAL | `--primary` | Maks 4 kata |
| `stat` | `clamp(2.25rem, 1.5rem + 3vw, 4.25rem)`; lh 1; tabular | 700 | -0.02em | `--ink` | "Rp104,3 T", "80%", "0", "< 5 menit" |
| Logo BELA (aset SVG, bukan teks) | Nav 26px tinggi (desktop ≥768; lebar 118px) / 24px (ponsel; lebar 109px); footer 30px (lebar 136px); pita teal 30px |, (path ter-outline dari PJS Bold) | -0.02em (menyatu di outline) | primary: ubin `--primary` + `B` putih + wordmark `--ink` + titik `--primary`; pita teal: ubin putih + `B` teal + wordmark putih + titik `--primary-tint` | Lockup ubin `bela-logo-tile.svg` / `bela-logo-tile-white.svg` (revisi 21 Des 2026, Pilihan 1 owner); jangan ketik ulang wordmark sebagai teks CSS; rincian §4.7 |
| `ui` di demo | Mengikuti token DESIGN §2 (`body-strong` 16, `small` 14, `caption` 12) | 400–600 | 0 | token | Demo hero terasa seperti potongan UI produk |
| `chip` | 12 / 18 | 500–600 | 0 | token status | Radius 4px |

Aturan: tanpa huruf kapital semua untuk judul; huruf kapital hanya eyebrow dan singkatan (IASC, KTP, PDF). Tidak ada teks < 12px. Tanpa serif, tanpa font mono. Nama tool (`vision.extract`, `rdap.lookup`, dst.) ditulis dalam `small` 500 `--muted` dengan pemisah `·`, bukan monospace. Titik akhir H1 "Bukti jadi berkas." memakai bahasa visual yang sama dengan titik akhir logo (lingkaran penuh `--primary` di baseline), pertahankan.

### 4.4 Grid, jarak, radius, elevasi

- **Konten maks:** 1200px; padding halaman 20px (≥360), 32px (≥768), 48px (≥1024).
- **Grid:** 12 kolom, gutter 24px (tablet 20px). Pola utama: **7/5** (teks/kiri, objek/kanan) untuk hero; **5/7** (heading sticky/kiri, isi/kanan) untuk section naratif; full-bleed 12 kolom untuk pita dan figure lebar.
- **Breakpoint:** 360 / 768 / 1024 / 1440; acuan desain 1440×900 dan 390×844.
- **Aturan hero atas (koreksi owner 21 Des 2026):** jarak navbar→eyebrow **96px di desktop** (padding atas hero 72px + offset atas kolom teks 24px), **40px di ponsel**, 72px di tablet. Grid hero desktop memakai `align-items: start` (bukan `center`) supaya kolom teks tidak terdorong ke tengah oleh kartu `GateDemo` yang tinggi; eyebrow boleh 24px lebih rendah dari atas kartu kanan. Target: di laptop 1366×768 judul, dua CTA, tautan proposal, dan microcopy terlihat tanpa scroll; jangan mengembalikan padding 96px + `align-items: center` (gap navbar→eyebrow menjadi 216px).
- **Skala jarak (kelipatan 4/8):** 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 96, 128. Section padding-block: 64px ponsel, 96px tablet, 128px desktop; jarak eyebrow→H2 12px, H2→lead 16px, lead→konten 40px (desktop 48px), antar-langkah 72–96px.
- **Radius:** chip 4px; tombol, input, kartu demo, lembar dokumen, bingkai figure 8px; dialog video 12px. Tidak ada pil untuk tombol. Tidak ada radius > 12px. Tidak ada kartu di dalam kartu.
- **Elevasi:** garis 1px `--line` lebih dulu. Bayangan hanya untuk: dialog video (shadow DESIGN: `0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.08)`), kartu/panel landing yang memakai `--lp-shadow-soft` (halus, 18px/42px, tanpa blur raksasa), dan header sticky (garis bawah gradien 1px + latar gradien krem terang). Kartu demo hero tetap datar dengan tumpukan lembar (`--surface` + 1px `--line` + offset 8px/16px). Pembaruan 21 Des 2026 tidak mengubah grid, radius, atau padding section.
- **Hairline sebagai ritme:** setiap section dibuka oleh garis 1px `--line` selebar konten (bukan dekorasi melainkan pemisah dokumen, seperti garis pada formulir).

### 4.5 Treatment gambar, ilustrasi, tekstur

- **Tidak ada** ilustrasi figuratif, maskot, karakter 3D, render 3D, foto stok, bingkai ponsel/laptop palsu, mockup miring, atau glassmorphism. (Melanjutkan larangan DESIGN §10 dan POSTER-CONCEPT.) Lapisan dekoratif abstrak diizinkan (pembaruan 21 Des 2026): kontur topografi SVG inline (`LandingDecor`, `aria-hidden="true"`, `pointer-events: none`) dan pola CSS titik/ledger yang dimask di belakang konten, tidak pernah menutupi teks atau CTA.
- **Logo brand (bukan ilustrasi, bukan ikon):** lockup `BELA.`, monogram `B.`, dan favicon dari `public/landing/brand/` (§4.7). Bidang rata satu warna per elemen; tanpa gradien, bayangan, glow, outline, tekstur, atau opacity. Logo tidak dibungkus bingkai/kartu/kapsul, tidak diputar/diregangkan, dan tidak dijadikan bagian ilustrasi.
- **Gambar = tangkapan layar asli** dari deployment publik dengan fixture sintetis berlabel; disajikan datar: bingkai 1px `--line`, radius 8px, latar putih, tanpa kemiringan/tilt, tanpa overlay dekoratif, tanpa drop-shadow tebal. Rasio tetap (16:10 untuk crop layar, atau tinggi penuh untuk review) agar CLS nol.
- **Artefak tipografis produk (boleh digambar dengan HTML/CSS, bukan gambar):**
  - **Stempel watermark `DRAF: BELUM DISETUJUI`**: teks 600, `--ink-2`, huruf kapital, tracking 0.06em, bingkai 1px `--ink-2`, rotasi -4°, latar transparan; muncul di lembar demo hero dan di figure.
  - **Lembar dokumen**: persegi `--surface`, garis 1px `--line`, header dokumen, baris meta dengan label `small` `--muted` dan nilai `body-strong`, garis form 1px `--line` sebagai isi abstrak.
  - **KTP diblur**: hanya di tangkapan layar asli (blur ≥ 20px, tanpa kontrol membuka) dan sebagai blok redaksi solid `--line-strong` 1px bila perlu placeholder; selalu dengan label `EyeOff` "KTP diblur, hanya field yang perlu masuk berkas". Tidak pernah ada interaksi "membuka" KTP.
  - **Jejak langkah**: garis vertikal 1px `--line-strong` dengan 6 node bulat 10px (isi `--bg`, active `--primary`).
  - **Satuan angka**: `tabular-nums` untuk timer, nominal (`Rp18.500.000`), rekening termask (`8830••••429`), hash (`sha256 9f2c…c41e`), durasi (`03:12`).
- **Tekstur (pembaruan 21 Des 2026):** latar seksi kini bergantian memakai gradien radial/linear lembut (krem, seafoam, pasir pucat; hero tetap dengan kontur teal `43afe0f`), garis kontur topografi tipis dari `HeroBackdrop`/`LandingDecor`, pola titik dan garis ledger halus yang dimask ke sudut, serta pita/divider gradien. Tidak ada noise/grain, tidak ada `filter: blur` baru, dan tidak ada gambar eksternal. Animasi dekoratif hanya drift transform pelan 28 detik di beberapa seksi pada desktop dan mati total saat `prefers-reduced-motion: reduce`.

Perlakuan per seksi: header gradien krem + hairline gradien; hero gradien seafoam + titik; Masalah kertas ledger + kartu statistik; Interlude gradien seafoam dan pulau kontur; Enam langkah watermark angka besar + ikon bertile gradien; pita Berhenti teal gelap + kontur; Dua gerbang kartu berbayangan halus + kartu 0; Tiga dokumen lembar kertas dengan garis atas gradien; Bukti produk bingkai screenshot berbayangan dan pita catatan; Privasi dua panel ledger; FAQ kartu putih bergaris atas teal; CTA akhir gradien krem-seafoam + kontur; footer teal gelap + kontur + logo ubin putih.

### 4.6 Ikonografi

Hanya **Lucide** (`lucide-react`, impor per-ikon agar ter-tree-shake), `strokeWidth` 1.75 (20/24px) dan 2 (16px), `currentColor`, **tanpa emoji**. Ikon dekoratif `aria-hidden="true"`; ikon yang membawa makna selalu berpasangan dengan teks (status = ikon + teks + warna).

| Tempat | Ikon |
|---|---|
| CTA utama | `ArrowRight` (16px, di kanan label) |
| CTA video | `Play` |
| CTA proposal | `FileText` |
| Chip status 4 status | `Clock` (`menunggu`), `LoaderCircle` statis (`memeriksa`), `ShieldCheck` (`disetujui`), `Send` (`terkirim`) |
| Demo hero | `Timer`, `FileText`, `ShieldCheck`, `Send`, `RotateCw`, `Lock` (berkas terkunci) |
| Langkah 01–06 | `Upload` (01), `ListChecks` (02), `Globe` (03, dengan tag alat `ShieldAlert`/`Database` bila ditampilkan), `Route` (04), `FileText` (05), `ShieldCheck` (06) |
| Dua gerbang | `Gauge` (Gerbang 1), `ShieldCheck` (Gerbang 2), `Send` (Kirim ke bank) |
| Tiga dokumen | `FileText` untuk ketiganya; pembeda lewat label teks (IASC / Bank / CekRekening), bukan ikon berbeda |
| Privasi | `EyeOff`, `Trash2`, `ShieldCheck`, `Lock`, `CircleCheck` (lakukan), `Minus` (tidak dilakukan) |
| FAQ | `Plus` (berputar 45° saat terbuka) |
| Video dialog | `X` |
| Error/honest state (bila ada) | `CircleAlert` |

**Usulan penambahan ke tabel semiotika DESIGN §4 (untuk PR Frontend):** `ArrowRight`, `Play`, `ListChecks`, `Route`, `Lock`, `Plus`, `Minus`, `CircleCheck`. Sisanya sudah ada di tabel DESIGN.

**Logo brand bukan ikon Lucide.** Monogram `B.`, lockup `BELA.`, dan favicon adalah aset brand SVG di `public/landing/brand/` (§4.7); jangan menggambar ulang, memakai ikon Lucide, atau menambah simbol (perisai, centang, gelembung chat, kunci, timbangan) ke dalam logo/lockup. Ikon Lucide tetap hanya untuk UI.

---

### 4.7 Logo & identitas brand (Arah B, Monogram B. Berkas)

Logo BELA dikerjakan **BELA Brand Designer** dan disetujui sebagai pengembangan langsung dari "Meja Periksa": monogram `B` dari dua bidang berkas bersudut formulir (grid 48, batang 10/48, sudut luar r 7/8) berpasangan dengan wordmark `BELA.` (Plus Jakarta Sans Bold di-outline, tracking -0,02em) dan **titik akhir teal**: elemen yang sama dengan titik akhir H1. Tanpa perisai, centang, kunci, gelembung chat, atau ikon Lucide di dalam logo. Sumber kebenaran bentuk & konstruksi: [`brand/LOGO-CONCEPT.md`](../../brand/LOGO-CONCEPT.md) §1–§9 + §10; Landing Engineer tidak mengubah bentuk/geometri, hanya memakai aset final.

> **Revisi 21 Des 2026, Pilihan 1 owner (keberanian visual):** navbar, footer, dan pita teal kini memakai **lockup ubin**: monogram `B` putih di dalam ubin teal membulat (proporsi favicon, radius 9 pada tinggi 48) diikuti wordmark `BELA.` ink dan titik akhir teal yang diperbesar (`r 5.6` vs `4.51`; Ø 0,233X vs 0,188X) supaya terbaca di 24–26px. Ini menghapus kesan pengulangan "B BELA" (monogram polos mirip huruf B pertama) dan menyambungkan navbar langsung ke favicon. Pita teal memakai varian invers: ubin putih, `B` teal, wordmark putih, titik `--primary-tint`. Lockup lama (`bela-logo-primary.svg`, `bela-logo-white.svg`) tetap dipertahankan untuk arsip cetak/brand sheet; **jangan dipakai lagi di landing**.

| Aset di `public/landing/brand/` | Isi | Pakai di landing |
|---|---|---|
| `bela-logo-tile.svg` | Lockup ubin: ubin `--primary` rx 9 + `B` putih (proporsi favicon) + wordmark `BELA.` ink + titik `--primary` diperbesar (r 5.6) | Nav (26px desktop ≥768, 24px ponsel; lebar 118/109px), footer (30px; lebar 136px) di kertas/permukaan |
| `bela-logo-tile-white.svg` | Lockup ubin invers: ubin putih + `B` teal + wordmark `#FFFFFF` + titik `--primary-tint` | Pita teal **"Berhenti untuk manusia."** dan footer teal gelap (30px, lebar 136px); dua-satunya blok gelap |
| `bela-logo-primary.svg` / `bela-logo-white.svg` (lama) | Arsip lockup monogram `B.` + wordmark tanpa ubin | Brand sheet/cetak; tidak dipakai di landing sejak revisi 21 Des 2026 |
| `bela-logo-teal.svg` | Lockup satu warna `--primary` | Opsional untuk konteks satu warna di kertas/putih; tidak dipakai di nav default |
| `bela-logo-mono.svg` / `bela-logo-mono-white.svg` | Monokrom ink / putih | Cetak, lampiran, dokumen (di luar halaman) |
| `bela-wordmark.svg` / `bela-wordmark-white.svg` | Wordmark `BELA.` saja (min 16px) | Konten sempit/cetak; tidak untuk nav/footer |
| `bela-mark.svg` / `bela-mark-white.svg` | Monogram `B.` dengan titik (min 16px) | Avatar/konten ringkas; bukan favicon |
| `bela-favicon.svg`, `bela-favicon-32.png`, `bela-favicon-512.png`, `bela-app-icon.svg` | Ubin teal `#0B5563` rx 6/32 + `B` putih tanpa titik (16px terbaca) | Favicon (`metadata.icons`), apple-touch-icon, app icon |

**Ukuran & clear space:**
- Nav: tinggi **26px** desktop (≥768; lebar 118px), **24px** ponsel (lebar 109px). Header 72px menyisakan 23px atas-bawah > clear space X/2 = 10,8px (X = tinggi kapital wordmark = 0,828 × tinggi SVG).
- Footer: tinggi **30px** (lebar 136px), `margin-bottom: 14px` ≥ X/2 = 12,4px sebelum tagline.
- Pita teal: varian putih tinggi **30px** di kiri atas pita (di atas eyebrow), statis.
- Ukuran minimum digital: lockup/wordmark/mark **16px** tinggi; favicon 16px memakai ubin teal.
- Clear space minimum **X/2 di semua sisi** (≈ 0,414 × tinggi lockup); padding 2 unit di dalam viewBox SVG bukan clear space.

**Aturan pakai (ringkas dari LOGO-CONCEPT §6):**
1. Wordmark sudah di-outline, **jangan diketik ulang** dengan teks CSS/font lain, jangan ubah bobot/tracking/bentuk.
2. **Titik akhir tidak boleh diubah** (ukuran, posisi baseline, bentuk bulat, warna); jangan dipotong/dipindah ke dalam huruf.
3. Tanpa efek: gradien, bayangan, glow, 3D, outline, tekstur, opacity; tanpa bingkai/kartu/kapsul; tanpa rotasi/regangan.
4. Latar sah: varian primary/teal/mono di kertas/putih; varian putih hanya di pita teal/latar gelap (ink di atas teal 2,01:1 gagal; teal di atas teal 1:1 gagal).
5. Favicon: dipasang lewat `metadata.icons` di `src/app/page.tsx` (`bela-favicon.svg` + fallback `bela-favicon-32.png`, `apple-touch-icon` `bela-favicon-512.png`). `icon.svg` sementara sudah dihapus saat integrasi final sehingga tidak ada dua ikon bersaing.
6. Render logo dengan `<img>` statis (`width`/`height` intrinsik, `alt="BELA"`), **bukan** `next/image` (SVG tidak dioptimasi) dan bukan teks; logo tidak berubah warna saat nav sticky dan tidak dianimasikan.
7. Di luar halaman: jangan memakai logo untuk mengesankan afiliasi dengan bank/IASC/OJK; nama bank hanya data sintetis termask (`BCA 8830••••429`) tanpa logo.

---

## 5. Arsitektur halaman (section per section)

Total **11 blok** + header/footer. Anchor: `#masalah`, `#cara-kerja`, `#dua-gerbang`, `#tiga-dokumen`, `#bukti`, `#privasi`, `#faq`, `#mulai`.

| # | Section | Tujuan | Yang dilihat / terdengar / dirasakan | Komponen | Aset |
|---|---|---|---|---|---|
| 0 | **Nav** | Arahkan tanpa mengganggu; CTA selalu terjangkau | Dilihat: logo BELA `BELA.` (lockup 26px desktop / 24px ponsel) + 4 tautan + tombol primer. Didengar: -. Dirasakan: tenang, tidak ramai. | `LandingNav` (sticky; garis bawah muncul setelah 80px scroll) | `/landing/brand/bela-logo-tile.svg` (26/24px, §4.7) |
| 1 | **Hero** | Menjawab "ini apa, untuk siapa, bedanya apa" dalam 5 detik; membuktikan aturan Setujui≠kirim | Dilihat: H1 104px "Bukti jadi berkas." (titik teal sama dengan logo), lead, 3 CTA, kartu **GerbangDemo** di kanan, strip 4 fakta. Didengar: -. Dirasakan: kendali ada di tangan pengunjung saat menekan Setujui. | `HeroSection`, `GateDemo` (client), `StatStrip` | Logo hanya di nav; tanpa gambar di hero (LCP teks) |
| 2 | **Masalah (01)** | Menyajikan urgensi dengan angka bersumber; memutar arah dari "kurang informasi" ke "kurang alat" | Dilihat: Rp104,3 T, 80%, 3%, 12%, diagram garis waktu 12 jam dengan jendela emas 30–60 menit, kalimat pivot besar. Didengar: -. Dirasakan: sadar, tidak ditekan. | `ProblemSection`, `GoldenWindowScale` | Diagram HTML/SVG buatan (bukan gambar) |
| 2b | **Interlude** | Napas + kalimat produk | Dilihat: tiga frasa besar "Satu ruang insiden. / Enam langkah agen. / Satu tombol manusia." Didengar: -. Dirasakan: jeda, ritme editorial. | `ProductStatement` |, |
| 3 | **Cara kerja (02)** | Memperlihatkan enam langkah berurutan + di mana agen berhenti | Dilihat: rail sticky chip status `memeriksa` + 6 langkah bernomor dengan tag alat; berakhir pita teal **"Berhenti untuk manusia."** Didengar:, (tanpa suara). Dirasakan: proses terlihat, jujur, lalu lega saat berhenti. | `SixStepsSection`, `StepRail` (client, IntersectionObserver), `StopBand` | Crop tangkapan layar asli (opsional per langkah); `/landing/brand/bela-logo-tile-white.svg` (30px di pita teal) |
| 4 | **Dua gerbang (03)** | Menegaskan Gerbang 1, Gerbang 2, Setujui ≠ kirim, Kirim ke bank eksplisit, 0 dokumen keluar | Dilihat: dua blok gerbang dengan figure beranotasi, strip alur 3 keadaan (Menunggu → Disetujui → Terkirim), angka besar "0". Didengar: -. Dirasakan: aman karena ada dua kunci. | `TwoGatesSection`, `GateFlowStrip`, `AnnotatedFigure` | `/landing/assets/03-review-field.webp` (830×1030) & `03-review-ktp.webp` (620×330), crop asli dari capture final |
| 5 | **Tiga dokumen (04)** | Menunjukkan bentuk nyata paket laporan | Dilihat: tiga lembar dokumen bertumpuk ringan (Form IASC, Surat pengaduan bank, Aduan CekRekening), masing-masing 3 poin isi + cakupan; catatan aturan multi-rekening. Didengar: -. Dirasakan: konkret, bisa dibayangkan dikirim. | `ThreeDocumentsSection`, `DocumentSheet` | Lembar dokumen HTML/CSS; crop final `/landing/assets/03-review-docs.webp` dipakai di ProductTour |
| 6 | **Bukti produk (05)** | "Bukan mockup": tangkapan layar asli + catatan QA | Dilihat: 4–5 figure tangkapan layar asli (mulai, timeline, review desktop, review mobile, terkirim) + caption jujur + badge "Data sintetis". Didengar: -. Dirasakan: percaya karena bisa diverifikasi. | `ProductTour`, `FigureFrame` | `/landing/assets/01-mulai.webp`, `02-langkah.webp`, `03-review.webp`, `03-review-docs.webp`, `04-review-ponsel-atas.webp`, `05-terkirim.webp` (§12) |
| 7 | **Privasi & etika (06)** | Menunjukkan janji data yang konkret dan daftar "tidak dilakukan" | Dilihat: dua kolom ledger "Yang BELA lakukan / Yang tidak BELA lakukan", 6+6 baris dengan ikon. Didengar: -. Dirasakan: aman, batas jelas. | `PrivacySection` | Ikon Lucide |
| 8 | **FAQ (07)** | Menjawab keraguan terbesar dan klaim yang mudah disalahpahami | Dilihat: 7 pertanyaan native `<details>`; jawaban pertama pendek dan terus terang. Didengar: -. Dirasakan: dihormati, tidak diputar-putar. | `FaqSection` |, |
| 9 | **CTA akhir** | Memberi satu langkah berikutnya yang jelas ke produk nyata | Dilihat: H2 besar "Bukti Anda sudah ada. Mari jadi berkas.", tombol `Mulai buat laporan`, tautan video & proposal, microcopy. Didengar: -. Dirasakan: siap mencoba. | `FinalCta` |, |
| 10 | **Footer** | Penutup, atribusi, disclaimer, status demo | Dilihat: logo BELA `BELA.` 30px + tagline, 3 kolom tautan, bar disclaimer, lisensi ikon/font, catatan demo hidup s.d. 19 Jan 2027. Didengar: -. Dirasakan: tuntas. | `LandingFooter` | `/landing/brand/bela-logo-tile-white.svg` (30px di footer teal gelap, §4.7) |

**Tidak ada suara/audio di halaman.** Video demo final (151 detik, tanpa audio dengan takarir Bahasa Indonesia terbakar) hanya diputar lewat dialog setelah diklik; tidak ada autoplay.

### 5.1 Wireframe teks, desktop (1440, 12 kolom, konten 1200)

```
┌─ NAV ────────────────────────────────────────────────────────────────────────────────┐
│ BELA        Cara kerja   Dua gerbang   Tiga dokumen   Privasi          [Buka demo live →]│  h 72, hairline bawah
├─ HERO (7/5) ─────────────────────────────────────────────────────────────────────────┤
│ AGEN TANGGAP DARURAT PENIPUAN BELANJA ONLINE          ┌─────────────────────────────┐  │
│                                                        │ SIMULASI GERBANG 2 · SINTETIS│  │
│ Bukti jadi berkas.                                     │ [Clock Menunggu persetujuan] │  │
│                                                        │ Timer 03:12   Dokumen · 3 siap│  │
│ BELA mengubah screenshot chat, bukti transfer, dan     │                              │  │
│ mutasi yang berserakan menjadi tiga dokumen siap       │  ┌─ Form IASC, BCA 8830••••429│  │
│ kirim. Agen bekerja sampai gerbang terakhir, lalu      │  │ Rina W. · Rp18.500.000 ·     │  │
│ berhenti. Anda yang memeriksa. Anda yang mengirim.     │  │ 14 Des 2026 19:42 · Budi S.  │  │
│                                                        │  │      DRAF: BELUM DISETUJUI  │  │
│ [Mulai buat laporan →]  [▶ Tonton video]               │  └──────────────────────────────│  │
│ [FileText Baca proposal teknis]                         │                              │  │
│ Tanpa login. Data demo sintetis. Sesi terhapus         │ [ Setujui ]  (primer)        │  │
│ otomatis dalam 24 jam.                                 │ Belum ada yang dikirim. ...  │  │
│                                                        │ Simulasi data sintetis.      │  │
├─ STAT STRIP (4 sel, hairline atas-bawah) ─────────────────────────────────────────────┤
│ 6 langkah agen     │ 2 gerbang manusia │ 3 dokumen siap   │ target < 5 menit          │
│ berurutan          │ yang mengikat     │ kirim            │ unggah → 3 dokumen siap   │
├─ 01 · MASALAH (5/7) ─────────────────────────────────────────────────────────────────┤
│ MASALAH (eyebrow)      │  Rp104,3 T  kerugian nasional setahun, naik 112% (GASA 2026)  │
│ Uang berpindah dalam   │  ─────────────────────────────────────────────────────────── │
│ 30–60 menit. Laporan   │  80% lapor >12 jam · 3% lapor ke otoritas · 12% uang kembali │
│ baru datang setelah    │  ─────────────────────────────────────────────────────────── │
│ 12 jam.                │  [Garis waktu 12 jam ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬]     │
│ (lead)                 │   ▲ jendela emas 30–60 menit (skala 12 jam)                    │
│ [teks pendukung]       │                                                               │
│                        │  "Korban tidak kekurangan informasi. Yang kurang adalah alat."│
├─ INTERLUDE ──────────────────────────────────────────────────────────────────────────┤
│ Satu ruang insiden.                                                                   │
│ Enam langkah agen.                                                                    │
│ Satu tombol manusia.                                                                  │
├─ 02 · CARA KERJA (5/7) ──────────────────────────────────────────────────────────────┤
│ CARA KERJA             │  01 [Upload] Kumpulkan bukti              alat: vision.extract│
│ Enam langkah.          │      teks 2 kalimat + figure kecil opsional                  │
│ Berurutan. Bisa        │  02 [ListChecks] Susun kronologi          alat: parser       │
│ dibaca di jejak audit. │  03 [Globe] Periksa lawan transaksi       alat: rdap...      │
│                        │  04 [Route] Pilih jalur laporan           aturan jalur       │
│ ┌ sticky rail ───────┐ │  05 [FileText] Rakit dokumen              alat: pdf.render   │
│ │ [LoaderCircle]     │ │  06 [ShieldCheck] Berhenti untuk manusia                   │
│ │ Langkah 3 dari 6 · │ │                                                               │
│ │ Periksa lawan      │ │                                                               │
│ │ transaksi          │ │                                                               │
│ └────────────────────┘ │                                                               │
├─ PITA TEAL PENUH: "Berhenti untuk manusia." + chip Menunggu persetujuan Anda ─────────┤
├─ 03 · DUA GERBANG (5/7) ─────────────────────────────────────────────────────────────┤
│ DUA GERBANG MANUSIA    │  Gerbang 1 · Validasi fakta  [figure crop: field + confidence]│
│ Setujui mengunci       │   3 callout beranotasi 01 02 03                                │
│ berkas. Mengirim       │  Gerbang 2 · Persetujuan kirim                                │
│ adalah keputusan       │   [Menunggu] → [Setujui] → [Disetujui] → [Kirim ke bank] →    │
│ kedua.                 │   [Terkirim]  (strip 3 keadaan, statis)                       │
│                        │   0, dokumen keluar tanpa Setujui.                           │
├─ 04 · TIGA DOKUMEN ──────────────────────────────────────────────────────────────────┤
│ TIGA DOKUMEN UNTUK SATU INSIDEN.                                                      │
│ ┌ Form IASC ────────┐  ┌ Surat pengaduan bank ┐  ┌ Aduan CekRekening ─┐              │
│ │ 1 per rekening    │  │ 1 per bank tujuan     │  │ 1 per insiden      │              │
│ │ • isi 1           │  │ • isi 1               │  │ • isi 1            │              │
│ │ • isi 2           │  │ • isi 2               │  │ • isi 2            │              │
│ │ • isi 3           │  │ • isi 3               │  │ • isi 3            │              │
│ │ footer dokumen    │  │ footer dokumen        │  │ footer dokumen     │              │
│ └───────────────────┘  └───────────────────────┘  └────────────────────┘              │
│ Baris aturan: ringkasan 3 poin · salin WhatsApp · hash · multi-rekening: IASC per rek │
├─ 05 · BUKTI PRODUK ──────────────────────────────────────────────────────────────────┤
│ BUKTI PRODUK · Tangkapan layar dari demo yang sekarang berjalan. (bukan mockup)       │
│  ┌ Figure A: mulai/unggah ┐   ┌ Figure B: timeline 6 langkah ┐   (bergantian 7/5)   │
│  ┌ Figure C: review desktop (lebar) ┐  ┌ Figure D: review mobile (tegak) ┐            │
│  ┌ Figure E: terkirim ┐                                                               │
│  catatan QA + [Mulai buat laporan →]                                                   │
├─ 06 · PRIVASI & ETIKA ───────────────────────────────────────────────────────────────┤
│ H2 kiri (5)                 │  Yang BELA lakukan (6 baris) │ Yang tidak BELA lakukan  │
├─ 07 · FAQ ───────────────────────────────────────────────────────────────────────────┤
│ H2 kiri (5)                 │  7 <details> penuh lebar 7 kolom                            │
├─ CTA AKHIR ──────────────────────────────────────────────────────────────────────────┤
│ Bukti Anda sudah ada. Mari jadi berkas.                                               │
│ [Mulai buat laporan →]  [▶ Tonton video]  [Baca proposal teknis (PDF)]                 │
├─ FOOTER ─────────────────────────────────────────────────────────────────────────────┤
│ BELA / tagline │ Produk (5 tautan) │ Coba (3 tautan) │ Tentang & lisensi                 │
│ Bar disclaimer draft · data sintetis · demo hidup s.d. 19 Jan 2027                    │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Wireframe teks, ponsel (390, 1 kolom, padding 20)

```
NAV:  BELA                               [Buka demo live]   (tanpa tautan anchor)
HERO: eyebrow → H1 "Bukti jadi / berkas." (44–52px, 2 baris) → lead → [Mulai buat laporan →] (full-width 48px)
      [▶ Tonton video] (full-width sekunder) → "Baca proposal teknis" (teks) → microcopy
      GateDemo (full-width, di bawah microcopy; sama persis state-nya)
STAT STRIP: grid 2×2, hairline pemisah, sel: 6 / 2 / 3 / < 5 menit
01 MASALAH: eyebrow → H2 → lead → Rp104,3 T → 3 baris stat (80/3/12) → diagram 12 jam (bar penuh, label di bawah) → kalimat pivot
INTERLUDE: tiga baris besar (32–40px), rata kiri
02 CARA KERJA: eyebrow → H2 → lead → daftar 6 langkah vertikal (rail 1px + node; semua terlihat, tanpa sticky scroll)
     → PITA TEAL penuh: "Berhenti untuk manusia." + chip
03 DUA GERBANG: Gerbang 1 + crop figure (tinggi tetap) + 3 callout di bawah figure (bukan overlay agar terbaca)
     → Gerbang 2 → strip alur vertikal 3 baris → "0 dokumen keluar tanpa Setujui."
04 TIGA DOKUMEN: tiga DocumentSheet bertumpuk vertikal (offset 0; jarak 12px)
05 BUKTI PRODUK: figure A → B → C (review desktop + crop dokumen) → D (crop atas ponsel) → E; caption di bawah figure; tanpa lightbox
06 PRIVASI: dua daftar ledger bertumpuk ("Yang BELA lakukan" lalu "Yang tidak BELA lakukan")
07 FAQ: <details> full-width; target 48px per baris summary
CTA AKHIR: H2 → 3 tombol full-width → microcopy
FOOTER: wordmark → 3 grup tautan bertumpuk (accordion tidak perlu) → disclaimer → lisensi
```

**Urutan DOM = urutan visual = urutan fokus** di semua breakpoint. Tidak ada elemen yang mengandalkan hover untuk dipahami.

---

## 6. Hero interaktif, `<GateDemo />`

**Tujuan:** membuktikan dua aturan inti produk dalam 3 klik tanpa membuat pengunjung membuka tab baru: (a) `Setujui` tidak mengirim; (b) pengiriman adalah aksi eksplisit kedua; (c) sebelum Setujui, dokumen hanya draf ber-watermark.

**Label kejujuran (wajib tampil):** eyebrow kartu "Simulasi Gerbang 2 · data sintetis" dan kalimat kaki kartu "Simulasi dengan data sintetis. Alur lengkapnya ada di ruang insiden." (tautan `Mulai buat laporan` ke `/ruang-insiden`). Seluruh nominal, nama, rekening, hash adalah sintetis; hash ditulis `sha256 9f2c…c41e (contoh)`.

**Data sintetis yang dipakai** (sama dengan fixture & tangkapan layar yang ada): pelapor `Rina W. (sintetis)`, waktu `14 Des 2026 · 19:42 WIB`, nominal `Rp18.500.000`, tujuan `BCA 8830••••429 · Budi S. (sintetis)`, satu rekening tujuan → 3 dokumen (Form IASC, surat pengaduan bank, aduan CekRekening).

**State machine (3 status + 1 cabang kembali):**

| State | Chip status (ikon+teks+warna) | Timer | Lembar dokumen | Dokumen list | Aksi |
|---|---|---|---|---|---|
| `menunggu` (awal) | `Clock` "Menunggu persetujuan Anda" (`#7A5000` di `#FDF3DC`) | `03:12` statis + caption "berhenti saat 3 dokumen siap" | Judul `Form IASC, Rekening BCA 8830••••429`; 4 baris meta; stempel **`DRAF: BELUM DISETUJUI`**; teks "Belum ada yang dikirim." | "Dokumen · 3 siap": Form IASC, BCA 8830••••429; Surat pengaduan bank, BCA; Aduan CekRekening (ikon `FileText`) | **Primer:** `Setujui`. Helper: "Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan Kirim ke bank." |
| `disetujui` | `ShieldCheck` "Disetujui · berkas terkunci" (`#0B5563` di `#E3F2EF`) | `03:12` (tetap) | Stempel `DRAF` keluar; stempel **`FINAL · berkas terkunci`** masuk (ikon `Lock`); baris `sha256 9f2c…c41e (contoh)`; teks "Berkas dikunci. **Belum ada yang dikirim.**" | Tetap, tiap baris diberi label "final" | **Primer:** `Kirim ke bank`. **Ghost:** `Batalkan persetujuan` (mengembalikan ke `menunggu` + watermark, meniru `approval.revoked`). Helper: "Ini aksi eksplisit kedua. Email ke bank baru terkirim setelah Anda menekan tombol ini." |
| `terkirim` | `Send` "Terkirim" (`#1B6B3A` di `#E7F4EC`) | `03:12` + baris kecil "Total sampai terkirim: 04:05 (contoh)" | Stempel `FINAL`; teks "Email ke bank terkirim (simulasi). Pengingat follow-up dijadwalkan." | Tetap | **Ghost:** `RotateCw Ulangi simulasi` → `menunggu`. Tidak ada tombol primer. |

**Perilaku interaksi:**
- Klik `Setujui` → transisi 320ms: stempel DRAF `opacity 1→0`, `translateY 0→-4px`, `scale 1→0.98`; stempel FINAL `opacity 0→1` (240ms, delay 80ms). Chip status crossfade 120ms. Fokus berpindah ke tombol primer baru `Kirim ke bank` (tombol yang sama berubah label/aksi, sehingga fokus tidak hilang). `aria-live="polite"` mengumumkan: *"Status berubah menjadi Disetujui. Berkas terkunci. Belum ada yang dikirim. Tekan Kirim ke bank untuk mengirim."*
- Klik `Kirim ke bank` → chip berubah `terkirim`; `aria-live`: *"Simulasi selesai. Status Terkirim. Pengingat follow-up dijadwalkan."* Fokus ke `Ulangi simulasi`.
- Klik `Batalkan persetujuan` → kembali ke `menunggu` (watermark kembali); `aria-live`: *"Persetujuan dibatalkan. Dokumen kembali menjadi draf."* Fokus ke `Setujui`.
- Klik `Ulangi simulasi` → kembali ke `menunggu`; fokus ke `Setujui`.
- Tidak ada timer berjalan/berkedip; `03:12` adalah contoh tampilan statis dengan `role="timer"` + `aria-live="off"`, nama aksesibel "Contoh timer: 3 menit 12 detik, berhenti saat tiga dokumen siap". Tidak ada persentase progres.
- **Tanpa JavaScript / gagal hidrasi:** tampilan state `menunggu` tetap terbaca lengkap (termasuk watermark dan tombol) tetapi seluruh kontrol berada dalam `<fieldset disabled>` sampai hidrasi selesai, dengan teks `role="note"` "Aktifkan JavaScript untuk mencoba simulasi ini, atau buka demo live.", jujur, bukan tombol mati tanpa alasan.
- **Implementasi aksesibilitas final:** section memakai `aria-labelledby` ke `h2.sr-only` "Simulasi Gerbang 2 dengan data sintetis: contoh alur Setujui dan Kirim ke bank."; eyebrow terlihat `aria-hidden="true"`; tombol aktif memakai `aria-describedby` ke teks bantuan state; lembar `role="group"` berlabel draf/final terkunci; pengumuman state lewat `role="status" aria-live="polite" aria-atomic="true"`.
- **Reduced motion:** semua perubahan state instan (durasi 0ms), tanpa crossfade; konten tetap sama.
- **Keyboard:** urutan Tab: `Setujui` → tautan `Mulai buat laporan` di kaki kartu (→ `/ruang-insiden`). Semua tombol `<button type="button">` asli dengan label kata kerja. Tidak ada drag/gesture.

**Mengapa ini layak Awwwards:** interaksi ini spesifik pada produk (tidak bisa dipakai brand lain), mengajarkan aturan kepercayaan inti lewat pengalaman, dan menolak teater animasi. Ia juga menumbuhkan kejujuran: halaman sendiri tidak "mengirim" apa pun tanpa aksi eksplisit kedua.

---

## 7. Storyboard scroll

**Prinsip gerak (yang boleh):** hanya `opacity` dan `transform` (translate maks 12px, scale ≤ 4%). Durasi 120/180/240/320ms, easing `cubic-bezier(0.2, 0, 0, 1)` masuk, `cubic-bezier(0.4, 0, 1, 1)` keluar. Reveal terjadi **sekali** saat elemen masuk viewport (threshold ±20%), tidak berulang. Tidak ada parallax, scroll-jacking, pinning paksa, confetti, angka berputar, countdown, autoplay, loop dekoratif. Sticky positioning (rail langkah, heading section) **diperbolehkan** karena tidak merebut kendali scroll.

| Frame (desktop 1440×900) | Pemicu scroll | Yang terlihat | Gerak | Fallback `prefers-reduced-motion` |
|---|---|---|---|---|
| **F0 · Hero** | 0–100vh | 7/5: teks kiri, kartu GateDemo kanan; strip fakta di bawah lipatan | Saat load: eyebrow, H1, lead, CTA, kartu, strip masuk berurutan `opacity 0→1` + `translateY 8px→0`, 240ms, stagger 60ms, sekali. Titik H1 tidak beranimasi khusus. | Semua langsung terlihat; tanpa stagger |
| **F1 · Interaksi Gerbang** | Klik pengguna | State `menunggu` → `disetujui` → `terkirim` | Seperti §6 (stempel 320ms) | Perubahan instan |
| **F2 · Masalah** | Masuk viewport | Heading kiri sticky (5 kolom) menemani stat & diagram kanan | Stat & diagram `opacity + translateY 12px`, 240ms; segmen jendela emas boleh `scaleX 0→1` 320ms sekali (origin kiri) | Langsung terlihat |
| **F3 · Interlude** | Masuk viewport | Tiga frasa besar berurutan vertikal, hairline tipis di atas | Tiap frasa 240ms, stagger 80ms | Langsung |
| **F4 · Enam langkah** | Scroll ± 6×72vh (≈ 4.300px) | Rail sticky kiri: chip `LoaderCircle` + "Langkah N dari 6 · <nama>"; kanan: langkah 01–06 turun satu per satu | Saat tengah langkah N melewati 55% viewport: node N menjadi `--primary` + label tebal (180ms), node sebelumnya `--bg`; chip status kiri crossfade 120ms. Garis rail terisi ke node aktif memakai `transform: scaleY` 180ms (bukan animasi tinggi). Tidak ada update saat pengguna berhenti di antara dua langkah. | Rail statis: chip menampilkan "Enam langkah agen"; semua langkah terlihat tanpa sinkron scroll; node tetap tegas |
| **F5 · Pita Berhenti** | Masuk viewport (setelah langkah 06) | Full-bleed `--primary`; logo putih `bela-logo-tile-white.svg` 30px di kiri atas; "Berhenti untuk manusia." 56–72px putih, titik akhir `--primary-tint`; chip `menunggu`; satu kalimat | Chip & kalimat `opacity` 240ms saat masuk; logo statis tanpa animasi; tidak ada gerak lain. Pengguna natural berhenti scroll di sini (tinggi pita 70vh). | Langsung |
| **F6 · Dua gerbang** | Masuk viewport | Gerbang 1 + figure review beranotasi 3 callout; Gerbang 2 + strip alur; "0" besar | Figure `opacity/translateY 12px` 240ms; callout bernomor muncul stagger 60ms setelah figure; strip alur statis (tanpa auto-play) | Langsung, semua callout tampil |
| **F7 · Tiga dokumen** | Masuk viewport | Tiga lembar dokumen bertumpuk vertikal (offset 16px bertingkat) | Tiap lembar `opacity/translateY 16px→0` 240ms, stagger 80ms, sekali. Tanpa fan-out 3D. | Langsung |
| **F8 · Bukti produk** | Masuk viewport | 4–5 figure tangkapan asli bergantian; badge "Data sintetis" | Fade 240ms; `next/image` lazy (kecuali figure pertama di bawah review) | Langsung |
| **F9 · Privasi** | Masuk viewport | Dua kolom ledger | Baris fade 240ms, stagger 40ms (maks 6 baris) | Langsung |
| **F10 · FAQ** | Klik `<summary>` | `<details>` terbuka; ikon `Plus` berputar 45° | Rotasi 180ms; tinggi mengikuti native (tanpa animasi height JS) | Tanpa rotasi; buka/tutup instan |
| **F11 · CTA & footer** | Masuk viewport | H2 besar, 3 CTA, footer | Fade 240ms | Langsung |

**Mobile (390×844):** F0 jadi satu kolom (kartu demo setelah microcopy; tanpa stagger lebih dari 3 elemen); F4 tanpa rail sticky, 6 langkah bertumpuk sebagai timeline statis dengan rail 1px dan semua node terlihat (pengguna bisa membaca semuanya tanpa scroll-linked state); F5 pita teganggi 60vh dengan H2 32–40px; F7 dokumen bertumpuk rapat; F8 figure penuh lebar; tidak ada efek scroll-linked apa pun di ponsel selain reveal fade sekali.

---

## 8. Tiga momen paling penting untuk Motion Engineer

1. **Stempel watermark hero (F1, `<GateDemo />`).** Momen yang membawa seluruh tesis halaman: saat `Setujui` ditekan, `DRAF: BELUM DISETUJUI` keluar (320ms) dan `FINAL · berkas terkunci` masuk (240ms), chip status berubah, dan layar dengan jelas menyatakan "Belum ada yang dikirim." Jangan tambahkan confetti/glow/partikel. Detail teknis: hanya `opacity/transform`, fokus dipindah ke tombol `Kirim ke bank`, `aria-live` mengumumkan perubahan, state `menunggu` dirender di SSR.
2. **Rail enam langkah (F4, `SixStepsSection`).** Sinkronisasi scroll→state produk: chip status sticky berubah dari `Langkah 1` sampai `Langkah 6` memakai label resmi UX-FLOW, node rail menyala `--primary` (180ms), tanpa progress persen. Gunakan `IntersectionObserver` (rootMargin `-45% 0px -45% 0px`) atau CSS scroll-driven animation dengan fallback; hentikan observer saat `prefers-reduced-motion` atau di bawah 1024px. Jangan pin section dengan JS; biarkan `position: sticky` alami. Node aktif harus bisa dipahami tanpa warna (label tebal + `aria-current="step"` di daftar langkah).
3. **Pita "Berhenti untuk manusia." (F5, `StopBand`).** Transisi dari `memeriksa` ke `menunggu persetujuan Anda`: latar berganti penuh ke `--primary`, chip status `menunggu` muncul, teks putih, dan tidak ada animasi lain. Menurut kami momen ini paling "Awwwards" justru karena ia **berhenti**: satu-satunya gerakan adalah fade 240ms. Pastikan kontras (putih di `--primary` 8,42:1; `--primary-tint` di `--primary` 7,30:1) dan focus ring putih bila ada tautan di dalamnya. Logo putih `bela-logo-tile-white.svg` (30px, titik `--primary-tint`) diletakkan di kiri atas pita di atas eyebrow "Langkah 6", statis, tanpa animasi, clear space X/2 (≈ 12,4px).

Cadangan bila waktu mepet: momen 1 dan 3 wajib; momen 2 boleh disederhanakan menjadi timeline statis 6 langkah (tetap lolos aksesibilitas dan tetap kuat).

---

## 9. Komponen yang perlu dibangun Landing Engineer

Semua komponen baru, **lokasi final:** `src/app/page.tsx` (landing di route `/`, metadata + font lokal + `src/app/landing.css`), `src/app/ruang-insiden/{page,layout}.tsx` (ruang insiden), `src/components/landing/*` + `src/components/landing/motion/*`, `src/lib/landing/content.ts`, aset di `public/landing/*`. Patuhi token DESIGN §1–§6; jangan menambah dependensi animasi (cukup React + CSS + `IntersectionObserver`). `lucide-react` sudah ada; impor ikon satu per satu.

**Nama implementasi final (pemetaan dari nama konsep):** `LandingShell` → wrapper `.lp` di `src/app/page.tsx`; `LandingNav` → `SiteHeader`; `HeroSection` → `Hero`; `GateDemo` → `motion/GateDemo`; `VideoDialog` → `VideoDialogButton`; `StatStrip` → `dl.lp-factstrip` di `Hero`; `GoldenWindowScale` → `figure.lp-golden` di `ProblemSection`; `SixStepsSection`/`StepRail` → `StepsSection` + `motion/StepsProgress`; `TwoGatesSection`/`GateFlowStrip` → `GatesSection`; `ThreeDocumentsSection`/`DocumentSheet` → `DocumentsSection`; `ProductTour` → `ProductTour`; `PrivacySection` → `PrivacySection`; `FaqSection` → `FaqSection`; `FinalCta` → `FinalCta`; `LandingFooter` → `SiteFooter`; `StatusChip`/`WatermarkStamp` → kelas CSS di dalam `GateDemo`/`GatesSection`/`StopBand`; `BrandLogo` → `<img>` langsung di `SiteHeader`, `SiteFooter`, `StopBand`.

| Komponen | Tipe | Tanggung jawab & state | Catatan a11y |
|---|---|---|---|
| `LandingShell` | server | `<html lang="id">`, metadata judul/deskripsi/OG + favicon (`bela-favicon.svg` + PNG 32, apple-touch 512), skip link, `header`/`main`/`footer` | Satu `h1`; landmark; `scroll-behavior` mengikuti reduced-motion |
| `LandingNav` | client kecil | Sticky; tautan anchor desktop; di <1024px hanya logo 24px + `Buka demo live`; garis bawah muncul setelah scroll > 80px. Logo: `<img src="/landing/brand/bela-logo-tile.svg" alt="BELA" width={118} height={26}>` di dalam tautan `.lp-brand` (26px ≥768, 24px ponsel) | `aria-label="Navigasi utama"`; tautan `.lp-brand` tetap `aria-label="BELA: kembali ke atas"`; tautan ≥44px di ponsel; `:focus-visible` 2px `--primary` offset 2px |
| `HeroSection` | server | Grid 7/5, eyebrow, H1 (titik `--primary` dibungkus `<span aria-hidden>` agar pembaca layar membaca "Bukti jadi berkas."), lead, CTA, microcopy, `GateDemo`, `StatStrip` | CTA utama `<a href="/ruang-insiden">`; CTA video membuka `VideoDialog` |
| `GateDemo` | client | State `'menunggu' \| 'disetujui' \| 'terkirim'`; tombol primer/ghost; `aria-live="polite"`; `role="timer"` statis; label simulasi | Lihat §6; `aria-describedby` helper; SSR state awal; disabled + alasan tanpa JS |
| `VideoDialog` (`VideoDialogButton`) | client | `<dialog>` native dengan `showModal()`; `preload="none"`; elemen `<video controls poster="/landing/bela-demo-poster.webp">` baru dibuat saat dialog dibuka; fallback tautan unduh + `role="alert"`; ringkasan isi video 4 poin di bawah player | `aria-labelledby` ke judul, `aria-modal="true"` (sudah terpasang), pemicu `aria-haspopup="dialog"`, fokus awal di tombol `Tutup` (`aria-label="Tutup dialog video"`), `Esc`/tombol tutup/klik backdrop menutup dan fokus kembali ke pemicu; tidak autoplay |
| `StatStrip` | server | 4 sel: 6 / 2 / 3 / < 5 menit + caption | `<dl>` semantik |
| `ProblemSection` | server | 5/7; heading sticky kiri (≥1024px); angka stat `tabular-nums`; footnote sumber | Stat sebagai `<dl>`; tidak ada animasi angka |
| `GoldenWindowScale` | server | Diagram 12 jam (HTML/CSS/SVG); segmen 30–60 menit berpola + label; caption skala; pembanding target < 5 menit sebagai baris terpisah, bukan pada skala yang sama | `<figure>` + `<figcaption>` lengkap; teks alternatif yang memuat angka; tidak hanya warna |
| `ProductStatement` | server | Tiga frasa besar + hairline atas | `h2` atau `<p>` besar? Gunakan `<h2 class="sr-only">Kalimat produk</h2>` + tiga `<p>` agar struktur heading bersih; atau `h2` dengan tiga baris |
| `SixStepsSection` | client (observer) | `sticky` rail kiri + 6 `<article>` langkah; state `activeStep` (0–5); label chip "Langkah N dari 6 · <nama>"; `IntersectionObserver`; nonaktif <1024px & reduced motion | `aria-current="step"` di langkah aktif; rail dekoratif `aria-hidden`; DOM = urutan bacaan; tanpa scroll-jacking |
| `StopBand` | server | Pita `--primary` full-bleed; logo putih `/landing/brand/bela-logo-tile-white.svg` 30px (statis); `h2`; chip `menunggu`; teks | Kontras terverifikasi (putih 8,42:1; tint 7,30:1); focus ring putih untuk tautan (bila ada) |
| `TwoGatesSection` | server | Dua blok gerbang; `AnnotatedFigure` untuk screenshot review; `GateFlowStrip` 3 keadaan statis; angka besar `0` | Figure dengan alt deskriptif; callout sebagai daftar `<ol>` di DOM (bukan hanya label di atas gambar) |
| `ThreeDocumentsSection` | server | Tiga `DocumentSheet`; baris aturan multi-rekening | Heading `h3` per dokumen; daftar isi `<ul>` |
| `DocumentSheet` | server | Lembar `--surface` + garis 1px; header, cakupan (chip), 3 poin, footer; opsional crop gambar pratinjau |, |
| `ProductTour` | server | Figure final: A `01-mulai.webp` + B `02-langkah.webp` (pasangan), C lebar `03-review.webp` + crop `03-review-docs.webp`, baris ponsel D `04-review-ponsel-atas.webp` + E `05-terkirim.webp`; tag "Data sintetis" di tiap caption (`figcaption` dengan lead-in tebal); tanpa lightbox | `alt` persis seperti COPY §14; `width`/`height` + `sizes` eksplisit; caption = `<figcaption>` |
| `PrivacySection` | server | Dua daftar ledger 6+6 baris dengan ikon | Heading `h3` per kolom; ikon `aria-hidden` |
| `FaqSection` | server | 7 `<details><summary>` native; ikon `Plus` | Keyboard native; `summary` ≥44px; teks jawaban selalu ada di DOM |
| `FinalCta` | server | H2 + 3 CTA + microcopy | CTA utama sama dengan nav/hero |
| `LandingFooter` | server | Footer teal gelap + kontur; logo `<img src="/landing/brand/bela-logo-tile-white.svg" alt="BELA" width={136} height={30} loading="lazy">` + tagline (jarak ≥14px), 3 kolom tautan, disclaimer, lisensi, status demo. Logo bukan teks, jangan duplikasi wordmark teks + gambar | Landmark `footer`; tautan eksternal (bila ada) `rel="noopener"` |
| `BrandLogo` | server | Perender tipis untuk SVG `/landing/brand/*`: `<img>` statis dengan `width`/`height` intrinsik, `alt="BELA"`, varian dipilih per latar (primary/white/teal/mono); bukan `next/image` untuk SVG, bukan teks CSS; tanpa animasi | `alt="BELA"` (atau `alt=""` hanya bila dekoratif di dalam konteks berlabel); tidak mengandalkan warna saja |
| `StatusChip` | server | Chip 4 status resmi (ikon+teks+warna token) dipakai ulang di hero & pita | Ikon `aria-hidden`, teks selalu ada |
| `WatermarkStamp` | server | Stempel DRAF/FINAL | Teks nyata (bukan gambar teks) |
| `SectionHeader` | server | Eyebrow + H2 + lead seragam |, |

**Tautan & aset yang dipakai:**
- CTA utama `Mulai buat laporan` (hero/CTA akhir/footer/produk/GateDemo) dan header `Buka demo live`: `/ruang-insiden` pada deployment yang sama (ruang insiden live, tanpa login). Jika landing dipreview di tempat lain, arahkan ke `https://web-production-25e004d4.up.railway.app/ruang-insiden`. Buka di tab yang sama; hero sekunder `Tonton video` membuka dialog video.
- CTA video: `/landing/bela-demo-720p.mp4` (salin dari `docs/assets/BELA-demo-720p.mp4`, 151 dtk / 2:31, 720p, tanpa audio, takarir Indonesia terbakar) dengan poster frame `/landing/bela-demo-poster.webp`.
- CTA proposal: `/landing/BELA-Proposal-Teknis.pdf` (salin dari `docs/BELA-Proposal-Teknis.pdf`, 9 halaman versi MTD owner).
- OG image: `/landing/og-cover.png` (1200×630), alt sesuai COPY §0; canonical `/` (root), `robots: index, follow`.
- Logo & favicon: `public/landing/brand/`: `bela-logo-tile.svg` (nav 26/24px), `bela-logo-tile-white.svg` (pita teal + footer 30px), `bela-logo-teal.svg`, `bela-logo-mono.svg`, `bela-logo-mono-white.svg`, `bela-wordmark*.svg`, `bela-mark*.svg`, `bela-favicon.svg`, `bela-favicon-32.png`, `bela-favicon-512.png`, `bela-app-icon.svg` (total ±17,6 KB, tanpa dependensi baru; lihat §4.7).
- Favicon: sudah dipasang lewat `metadata.icons` di `src/app/page.tsx` (`/landing/brand/bela-favicon.svg` + PNG 32, `apple-touch-icon` 512); `icon.svg` sementara sudah dihapus sehingga tidak ada dua ikon bersaing.
- Catatan: repo GitHub sudah publik (https://github.com/mozatech-dev/bela, 21 Des 2026, CI hijau), tetapi jangan menautkan PDF/video ke GitHub, landing tetap menyajikan aset statis di `public/landing/`.

---

## 10. Perilaku mobile (390×844, minimum 360, reflow 320)

- **Nav:** hanya logo BELA 24px (lebar 98,2px) + tombol `Buka demo live` (44px tinggi); tautan anchor dipindah ke footer. Tidak ada menu hamburger.
- **Hero:** satu kolom; H1 `clamp` 44–52px, line-height 0.98, boleh turun 2 baris setelah "jadi"; CTA utama & sekunder full-width, tinggi ≥ 48px, jarak vertikal 12px; tautan proposal di bawahnya sebagai tautan teks ≥ 44px. `GateDemo` full-width setelah microcopy; tombol demo full-width ≥ 48px.
- **Stat strip:** grid 2×2 dengan hairline tengah; angka `stat` 36px; caption 14px.
- **Masalah:** stat utama 36–44px; tiga stat lain bertumpuk dengan hairline; diagram 12 jam lebar penuh, label di bawah bar (tidak menumpuk); footnote 14px.
- **Interlude:** tiga frasa 32–40px, rata kiri, padding-block 64px.
- **Enam langkah:** tanpa sticky rail; setiap langkah: nomor `01` kecil + judul `h3` + paragraf + tag alat; rail vertikal 1px di kiri dengan node; semua node terlihat (tidak ada state scroll). Figur kecil (bila ada) penuh lebar, rasio tetap.
- **Pita Berhenti:** full-bleed, padding-block 64px, H2 32–40px, chip status di atas judul.
- **Dua gerbang:** figure lebih dulu, callout sebagai daftar bernomor **di bawah** figure (bukan overlay yang tak terbaca). Strip alur disusun vertikal: 3 baris keadaan dengan panah ke bawah.
- **Tiga dokumen:** tumpukan vertikal, tanpa offset samping; tiap lembar padding 20px.
- **Bukti produk:** grid tour menumpuk satu kolom: A → B → C (`03-review.webp` + crop `03-review-docs.webp`) → D (crop atas ponsel `04-review-ponsel-atas.webp`) → E; caption selalu di bawah figure; tanpa lightbox.
- **Privasi:** dua daftar bertumpuk dengan judul masing-masing.
- **FAQ:** `summary` 48px minimum, padding 16px 0, ikon `Plus` di kanan.
- **CTA akhir:** H2 32–40px; tiga tombol full-width bertumpuk; microcopy 14px.
- **Footer:** bertumpuk; logo BELA 30px + clear space X/2 (≥ 12,4px) sebelum tagline; tautan 44px tinggi; disclaimer penuh lebar.
- **Sentuh:** semua target ≥ 44×44px, jarak antar-target ≥ 8px. Tidak ada hover-only affordance.
- **Reflow 320px:** tanpa scroll horizontal; `overflow-wrap: anywhere` untuk hash/URL; tabel/diagram boleh menyusut secara vertikal, bukan meluber.

---

## 11. Aksesibilitas & performa

### 11.1 Aksesibilitas, target WCAG 2.2 AA (mengikuti DESIGN §8)

- **Struktur:** `<html lang="id">`; title deskriptif "BELA: Bukti jadi berkas. Agen tanggap darurat penipuan belanja online"; satu `h1`; urutan `h1 → h2 → h3` tanpa lompat; landmark `header`, `main`, `footer`, `nav aria-label`; skip link "Lewati ke konten utama".
- **Kontras:** hanya token DESIGN §1 yang sudah terverifikasi (ink di bg 15,65:1; ink-2 di bg 8,82:1; muted di bg 5,93:1; primary di bg 7,79:1; putih di primary 8,42:1; chip status sesuai tabel DESIGN §1.3). Tidak ada teks dengan opacity < 100%. Segmen data diagram memakai label teks + pola, bukan warna saja.
- **Fokus:** `:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }`; di atas pita teal dan tombol primer: outline `#FFFFFF` 2px + offset 2px. Jangan pernah `outline: none` tanpa pengganti. Urutan fokus = DOM.
- **Hero demo:** semua kontrol `<button>` asli; perubahan status diumumkan `aria-live="polite"`; kartu diberi `aria-labelledby`; label simulasi terbaca; `role="timer"` `aria-live="off"`.
- **Gambar & figure:** alt deskriptif Bahasa Indonesia (COPY §14); `figure` + `figcaption`; ikon dekoratif `aria-hidden="true"`; tidak ada teks penting hanya di dalam gambar (semua klaim juga ada sebagai teks).
- **Motion:** `@media (prefers-reduced-motion: reduce)` → semua transition/animation `0.01ms`, `scroll-behavior: auto`; komponen scroll-linked (rail langkah) dirender statis; stempel berubah instan. Tidak ada konten/aksi yang hanya dapat dicapai lewat animasi.
- **Keyboard:** alur Tab lengkap: skip → nav → CTA → tiap tombol demo → tautan-tautan → video dialog (fokus terperangkap, `Esc` menutup, fokus kembali) → FAQ `<summary>` → footer. Tanpa jebakan fokus.
- **Zoom & teks:** 200% zoom dan 320px reflow tanpa kehilangan isi atau tombol; spasi teks (WCAG 1.4.12) tidak memotong konten.
- **Dialog video:** `<dialog>` native dengan `showModal()` (peran dialog implisit, fokus terperangkap) + `aria-modal="true"` (sudah terpasang) + `aria-labelledby`; pemicu `aria-haspopup="dialog"`; fokus awal di tombol `Tutup` (`aria-label="Tutup dialog video"`); `Esc`/tombol tutup/klik backdrop menutup dan mengembalikan fokus ke pemicu; tombol `Tutup` ≥ 44px.
- **Logo & favicon:** `<img>` lockup memakai `alt="BELA"`; tautan nav tetap `aria-label="BELA: kembali ke atas"`; varian putih di pita teal (putih 8,42:1; titik tint 7,30:1); favicon SVG + fallback PNG 32px; logo tidak dianimasikan, tidak diketik ulang sebagai teks, dan tidak mengandalkan warna saja.
- **Bahasa:** istilah awam dulu; nama alat hanya di tag kecil; tidak ada singkatan tanpa penjelasan (IASC, KTP, PDF, OJK adalah singkatan yang dikenal; oke).
- **Uji wajib:** axe-core 0 pelanggaran critical/serious di 1440×900 & 390×844; keyboard-only; reduced-motion; 320px; zoom 200%.

### 11.2 Performa

- **Anggaran:** LCP < 2,0s pada 4G cepat / mobile mid-tier; CLS < 0,02; INP < 200ms; Lighthouse mobile: Performance ≥ 90 (target 95), Accessibility 100, Best Practices 100, SEO 100.
- **LCP = teks H1** (tanpa gambar di hero). Font Plus Jakarta Sans via `next/font/local` dari `src/app/fonts/` (4 bobot: 400/500/600/700, `display: swap`, `preload: true`, fallback system-ui); tanpa request font eksternal.
- **JS:** tanpa pustaka animasi; client components hanya `GateDemo`, `VideoDialogButton`, `StepsProgress` (observer), dan komponen `Reveal` (motion); sisanya Server Components. Impor ikon Lucide per-ikon (`import { Clock } from "lucide-react"`) agar tree-shaken. Anggaran JS tambahan route `/` ≤ 90 KB gzip (di luar runtime Next).
- **Gambar:** aset final WebP di `public/landing/assets/` (8 file); dirender `next/image` dengan `sizes` dan `width`/`height` eksplisit (`unoptimized` pada aset statis final), `alt` sesuai COPY §14; tidak ada gambar di hero; og-cover.png hanya untuk metadata OG.
- **Video:** `preload="none"`; elemen `<video>` baru dibuat saat dialog dibuka; file 151 dtk 720p ±5,0 MB (5.159.459 B), salin apa adanya (sudah faststart), jangan autoplay/loop. Poster frame WebP ≤ 40 KB.
- **CSS:** CSS Modules/Tailwind sesuai setup repo (Landing Engineer mengikuti `src/app/globals.css` + token yang ada); tidak ada `backdrop-filter`, tidak ada `filter` berat, tidak ada animasi properti layout (`width/height/top/left`).
- **Font display:** `font-display: swap`; ukur ulang CLS dengan fallback metrics Next (`adjustFontFallback`).
- **Logo & favicon:** SVG lockup ±902 B (path ter-outline, tanpa request font), favicon SVG 371 B + PNG 32px 656 B + PNG 512px 9,8 KB; `width`/`height` eksplisit pada `<img>` logo mencegah CLS; logo nav/footer dimuat ringan tanpa `next/image`.

---

## 12. Aset & tangkapan layar

### 12.1 Aset final & sumber mentah

| Aset | Isi | Pakai di |
|---|---|---|
| `public/landing/assets/*` (final, WebP) | `01-mulai.webp` (1200×750), `02-langkah.webp` (1200×1042), `03-review.webp` (1200×1833), `03-review-docs.webp` (680×1780), `03-review-field.webp` (830×1030), `03-review-ktp.webp` (620×330), `04-review-ponsel-atas.webp` (780×2300), `05-terkirim.webp` (1200×1359) | `GatesSection` (field, ktp) & `ProductTour` (6 gambar lainnya); alt ada di COPY §14 |
| `public/landing/og-cover.png` | OG image 1200×630 (kartu judul + tangkapan layar asli layar review) | `metadata.openGraph.images` / Twitter card (`src/app/page.tsx`) |
| `public/landing/bela-demo-720p.mp4` + `bela-demo-poster.webp` | Video final 151 dtk (2:31), 720p, tanpa audio + takarir Indonesia terbakar, satu take + poster frame | `VideoDialogButton` |
| `public/landing/BELA-Proposal-Teknis.pdf` | Proposal teknis 9 halaman (versi MTD owner) | Tautan CTA hero, CTA akhir, footer |
| `public/landing/brand/*` (±17,6 KB) | Logo lockup primary/white/teal/mono, wordmark, mark, favicon SVG + PNG 32/512, app icon | Nav, footer, pita teal, favicon, rincian §4.7 |
| `docs/assets/review-desktop.png` (1440×4140, 1×) | Sumber mentah layar review R6 (fixture sintetis), KTP diblur, field confidence, tombol `Setujui` | Bahan crop capture final; tidak dipakai langsung di landing |
| `docs/assets/review-mobile.png` (780×15408, DPR 2 → 390 CSS) | Sumber mentah layar review ponsel 390×844 penuh | Bahan crop atas final; tidak dipakai langsung |
| `docs/assets/BELA-demo-720p.mp4`, `docs/BELA-Proposal-Teknis.pdf` | Sumber di repo | Disalin ke `public/landing/` |
| `poster/bela-poster-4x5.png` | Referensi identitas | Tidak ditampilkan di landing |

### 12.2 Capture final (sudah diambil; protokol & pemetaan)

Semua capture final sudah diambil dari **deployment publik** `https://web-production-25e004d4.up.railway.app` mengikuti alur `Coba dengan data demo sintetis` (tanpa data pribadi asli) dengan Playwright Chromium headless; aset akhir ada di `public/landing/assets/`. Protokol yang dipakai:

1. **Siapkan:** viewport 1440×900, `deviceScaleFactor: 2`, tema terang, kurangi motion, tunggu `document.fonts.ready` + 500ms, sembunyikan kursor, blur fokus (`document.activeElement.blur()`), pastikan badge `Data sintetis` terlihat. Ponsel: 390×844 DPR 2.
2. **A, Mulai/unggah (R0/R1):** halaman awal ruang insiden dengan judul "Mulai dari bukti yang Anda punya", 3 contoh bukti, dropzone, blok privasi → `public/landing/assets/01-mulai.webp` (1200×750).
3. **B, Timeline berjalan (R2):** status `memeriksa` dengan timeline enam langkah dan temuan lawan transaksi → `public/landing/assets/02-langkah.webp` (1200×1042).
4. **C, Review (R6):** layar review satu rekening tujuan / tiga dokumen draf, KTP diblur, field confidence, tombol `Setujui` → `03-review.webp` (1200×1833); crop detail: `03-review-field.webp` (830×1030), `03-review-ktp.webp` (620×330), `03-review-docs.webp` (680×1780). Semua crop dari piksel asli capture final (bukan reka ulang).
5. **D, Ponsel (R6 mobile):** crop segmen atas (header + KTP + field laporan) → `04-review-ponsel-atas.webp` (780×2300); teks tidak dipotong di tengah kata.
6. **E, Terkirim (R8):** setelah dialog `Setujui` dan dialog `Kirim ke bank` di mode sandbox selesai; layar hasil dengan status `terkirim`, unduhan, ringkasan 3 poin, follow-up → `05-terkirim.webp` (1200×1359). Penerima email hanya alamat demo/sandbox.
7. **OG cover:** `og-cover.png` (1200×630) dari kartu judul + tangkapan layar review asli; alt di COPY §0.
8. **Verifikasi:** setiap file dicek bebas data pribadi asli, blur KTP terbaca, tidak ada teks terlarang/emoji/logo bank; dimensi & alt tercatat di COPY §8/§14; tanggal capture & URL tercatat di laporan PR/QA.

---

## 13. Rute final (diperbarui 21 Des 2026): landing di `/`, ruang insiden di `/ruang-insiden`

**Keputusan owner (21 Des 2026):** landing dipindahkan ke **`/`** agar root, yang dituju QR poster, juri, dan pemilih Juara Favorit, langsung menampilkan landing. Ruang insiden pindah ke **`/ruang-insiden`**; `/landing` tetap hidup sebagai redirect permanen 308 exact-path ke `/` (link lama tidak rusak, aset `/landing/...` tetap 200), dan `/demo` → `/ruang-insiden` (308).

1. Root `/` = landing (`src/app/page.tsx`; CSS `src/app/landing.css`, font `src/app/fonts/`, metadata title/description/OG/canonical root, JSON-LD root). Ruang insiden di `/ruang-insiden` (`src/app/ruang-insiden/{page,layout}.tsx`, title `Ruang Insiden, BELA`, canonical sendiri, robots `noindex`).
2. Semua CTA landing → `/ruang-insiden`: hero primer **`Mulai buat laporan`**, header `Buka demo live`, CTA akhir/produk/footer/GateDemo; hero sekunder **`Tonton video`** membuka dialog video.
3. Redirect `next.config.ts`: `{ source: "/landing", destination: "/", permanent: true }` dan `{ source: "/demo", destination: "/ruang-insiden", permanent: true }`: exact-path, bukan prefix.
4. QR poster tetap mengarah ke `https://web-production-25e004d4.up.railway.app` (root) → kini mendarat di landing lalu satu klik `Mulai buat laporan` ke `/ruang-insiden`; poster tidak perlu dicetak ulang.
5. Metadata: canonical/OG root `https://web-production-25e004d4.up.railway.app`; sitemap hanya `/`; robots Allow `/`, Disallow `/ruang-insiden`, `/api/`, `/*?id=`; tidak ada canonical `/landing` tersisa.
6. Verifikasi perubahan rute: `docs/landing/QA-REPORT.md` §5.z, `docs/TEST-PLAN.md` §3f.

## 14. Keputusan yang sudah diambil & string final untuk Landing Engineer

> Status per 21 Des 2026 (tindak lanjut audit juri/red-team: J-05, J-12/LEAD-02, L3-13). Semua butir di bawah sudah **DIPUTUSKAN**; asumsi lama yang bertentangan dihapus.

1. **Sumber angka masalah, DIPUTUSKAN (J-05).** Atribusi mengikuti memo keputusan tim hlm. 1, 3, 8 dan sumber primer di bawah; bukan "OJK untuk kerugian nasional" dan bukan "memo keputusan tim" sebagai label sumber angka.
   - `Rp104,3 T` per tahun + kenaikan `112%` dari 2025 → **GASA, *State of Scams in Indonesia 2026*** (rilis 17 Nov 2026; diberitakan Bisnis.com 22 Nov 2026, Katadata Des 2026, Liputan6 17 Nov 2026). Label inline: `(GASA 2026)`.
   - `80%` korban baru melapor ke IASC setelah 12 jam → **IASC/OJK via Kontan, 17 Nov 2026**. Label inline: `(IASC/OJK via Kontan, 17 Nov 2026)`.
   - `3%` korban yang melapor ke otoritas → **GASA 2026** (memo hlm. 3: "3% korban lapor ke otoritas"; redaksi lama "pelapor yang akhirnya melapor" diperbaiki). Label inline: `(GASA 2026)`.
   - `12%` pelapor yang akhirnya menerima uang kembali → **GASA 2026** (memo hlm. 3: "hanya 12% dari pelapor dapat uang kembali"). Label inline: `(GASA 2026)`.
   - `30–60 menit` jendela emas → **Kepala Sekretariat Satgas PASTI OJK, kutipan dalam Kontan, 17 Nov 2026** ("Penipuan itu setengah jam, satu jam sudah ke mana-mana."). Label inline: `(Satgas PASTI OJK via Kontan, 17 Nov 2026)`.
   - `135 ribu laporan / Rp1,39 T` (rata-rata Rp10,27 juta) → **IASC per 31 Okt 2026 via Radar Banyumas, 14 Des 2026**; hanya bila angka ini ditampilkan (saat ini tidak dipakai di landing).
   - **Footnote final halaman (ganti teks lama di `ProblemSection.tsx`):** `Sumber: GASA State of Scams in Indonesia 2026 (rilis 17 Nov 2026; Bisnis.com, Katadata, Liputan6) untuk Rp104,3 T, 112%, 3%, dan 12%; IASC/OJK via Kontan (17 Nov 2026) untuk 80%; Satgas PASTI OJK via Kontan (17 Nov 2026) untuk 30–60 menit.`
   - Daftar sumber primer lengkap ada di COPY §3; jangan memakai atribusi OJK untuk `Rp104,3 T`/`112%` atau label "memo keputusan tim" sebagai sumber angka. Nama bank tetap hanya data sintetis termask (`BCA 8830••••429`) tanpa logo/klaim afiliasi.
2. **Klaim QA 10/10, DIPUTUSKAN (J-12/LEAD-02).** Landing tidak boleh menyiratkan 10 putaran penuh T01–T10 sudah dijalankan. Ganti catatan QA di `ProductTour.tsx` menjadi: `Catatan QA, 20 Des 2026: 10/10 kriteria cakupan T01–T10 terverifikasi lewat smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027. 0 dokumen keluar tanpa Setujui.` `0 dokumen keluar tanpa Setujui` tetap dipakai (lulus QA 20 Des 2026).
3. **FAQ AI, DIPUTUSKAN (L3-13).** Jawaban final FAQ 6 (ganti `FAQS[5].answer` di `src/lib/landing/content.ts`; JSON-LD FAQ ikut otomatis): `Ya. Tapi jujur soal batasnya: di demo publik, screenshot dan dokumen dibaca dari transkrip sintetis (mode mock_vision), bukan model vision live. Adapter model vision sudah ada, tetapi belum diuji ke layanan produksi. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik, dan setiap field tetap menampilkan sumber serta tingkat keyakinan untuk Anda periksa. Jangan unggah bukti asli ke demo.`
4. **Timer & keyakinan adalah contoh tampilan.** `03:12` dan total `04:05` di GateDemo serta `Keyakinan 92% (Sedang)` di crop Gerbang 1 adalah contoh berlabel/sintetis, bukan statistik produk atau klaim waktu nyata.
5. **`< 5 menit` adalah target produk**, bukan rata-rata terukur; selalu tulis "target < 5 menit dari unggah ke tiga dokumen siap".
6. **Route & aset, FINAL (diperbarui 21 Des 2026).** Landing di `/` (`src/app/page.tsx`), ruang insiden di `/ruang-insiden`, redirect `/landing` → `/` dan `/demo` → `/ruang-insiden`, CTA utama ke `/ruang-insiden`, aset final tetap di `public/landing/` (lihat §9, §12, §13); komponen final dipetakan di §9.
7. **Static serving PDF/video.** Repo GitHub sudah publik (https://github.com/mozatech-dev/bela, 21 Des 2026); video & PDF tetap disajikan dari `public/landing/`.
8. **Capture final.** Aset final di `public/landing/assets/` (01-mulai, 02-langkah, 03-review*, 04-review-ponsel-atas, 05-terkirim) dan `public/landing/og-cover.png`; `docs/assets/*` tetap sebagai sumber mentah. Protokol & pemetaan di §12.2.
9. **Logo BELA.** Arah B (monogram `B.` Berkas + wordmark `BELA.` + titik akhir teal) disetujui; konstruksi & verifikasi di `brand/LOGO-CONCEPT.md`; aset final di `public/landing/brand/`; favicon dipasang lewat `metadata.icons` (`icon.svg` sementara sudah dihapus).
10. **Daftar perubahan untuk Landing Engineer (J-05, J-12/LEAD-02, L3-13).** Art Director hanya mengubah `docs/landing/COPY.md` dan `docs/landing/CONCEPT.md`; Landing Engineer menerapkan string final di kode: (a) `src/lib/landing/content.ts` `STATS[0..4]`: text/source sesuai butir 1 (termasuk `korban yang melapor ke otoritas.` untuk 3%); (b) `src/lib/landing/content.ts` `FAQS[5].answer`: string butir 3; (c) `src/components/landing/ProblemSection.tsx` footnote, string butir 1; (d) `src/components/landing/ProductTour.tsx` catatan QA, string butir 2. Tabel lengkap lama → baru ada di COPY §19. Setelah itu jalankan build/QA dan grep atribusi OJK pada statistik, klaim 10/10 tanpa kaveat, serta `model vision` tanpa kaveat demo untuk memastikan tidak ada sisa klaim lama.

---

## 15. Definition of done / checklist QA landing

- [ ] Struktur & copy sesuai COPY.md; satu `h1`; heading berurutan; bahasa Indonesia, sapaan "Anda".
- [ ] Tidak ada kalimat terlarang (COPY §17) & emoji (`grep`), tidak ada buzzword, tidak ada klaim angka tanpa sumber/atribusi.
- [ ] Hero demo: 3 state + cabang batalkan berfungsi dengan keyboard; `aria-live` mengumumkan; SSR state `menunggu`; label simulasi terlihat; tanpa JS menampilkan tombol nonaktif + alasan.
- [ ] Enam langkah: label chip sesuai UX-FLOW; rail aktif di 1440, statis di 390 & reduced-motion; tanpa scroll-jacking.
- [ ] Pita Berhenti: kontras & focus ring putih terverifikasi.
- [ ] Semua CTA utama membuka `/ruang-insiden`; video dialog click-to-play, Esc menutup, fokus kembali; tautan proposal & video tidak 404.
- [ ] Semua tangkapan layar asli, data sintetis berlabel, KTP diblur, alt deskriptif; tidak ada gambar di hero.
- [ ] Token warna & font sesuai DESIGN (tidak ada warna baru, tidak ada gradien/glass); ikon hanya Lucide; radius ≤ 12; tanpa kartu dalam kartu.
- [ ] Logo: nav 26px (desktop ≥768) / 24px (ponsel), footer 30px, pita teal 30px varian putih; clear space X/2 (nav 23px > 10,8px; footer 14px ≥ 12,4px); tidak diketik ulang sebagai teks; tidak beranimasi; favicon final (SVG + PNG 32) terpasang lewat `metadata.icons`; `icon.svg` sementara sudah dihapus.
- [ ] Axe 0 critical/serious (1440 & 390); keyboard-only; zoom 200%; 320px reflow tanpa scroll horizontal.
- [ ] Reduced-motion: tidak ada transisi/observer tersisa selain konten statis.
- [ ] Lighthouse mobile ≥ 90 Performance / 100 A11y / 100 BP / 100 SEO; CLS < 0,02; LCP teks.
- [ ] Tangkapan layar bukti di 390×844, 768×1024, 1440×900 dilampirkan di PR; daftar aset & tanggal capture dicatat.
- [ ] Tautan `/` (landing) dan `/ruang-insiden` (ruang insiden) tidak mengubah alur/data demo; `/landing` → `/` 308 dan aset `/landing/**` tetap 200.

---

## 16. Satu kalimat alternatif (opsional)

Jika owner ingin satu kalimat yang lebih dekat ke dada korban untuk dipakai di luar H1 (mis. og:description atau spanduk CTA akhir): **"Bukti Anda sudah cukup. Yang kurang cuma berkasnya."**: tetap di bawah arah **Meja Periksa**; tidak mengganti H1 "Bukti jadi berkas." yang seragam dengan poster.
