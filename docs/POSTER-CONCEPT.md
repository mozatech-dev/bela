# POSTER-CONCEPT — Catatan Konsep Poster 4:5 + QR BELA

Sprint 0 · Gerbang G1 · 21 Des 2026 · Pemilik: **BELA Frontend** · Review: Vibe coder + BELA QA.
Acuan: [`docs/Poster_4x5_Brief.pdf`](Poster_4x5_Brief.pdf) (2 halaman), [`README.md`](../README.md), [`docs/DESIGN.md`](DESIGN.md), [`docs/DELIVERABLES.md`](DELIVERABLES.md).

Catatan ini adalah **konsep dan spesifikasi produksi**. Poster final belum dibuat di Sprint 0 (menunggu UI asli Sprint 1 dan URL deployment); target versi pertama **G3 · 2 Jan 2027**, final sebelum unggah **5 Jan 2027**.

---

## 1. Ringkasan brief (yang wajib dipenuhi)

| Syarat brief | Keputusan kita |
|---|---|
| Kanvas **1080×1350 px (4:5)**, margin aman **72px** di semua sisi, zona QR aman | Fix 1080×1350; 12 kolom, gutter 24px, margin 72px; ekspor PNG sRGB (dan PDF cetak bila perlu) |
| QR **pojok kanan bawah** + label jelas; tidak bertabrakan dengan teks/foto | Panel QR putih terpisah di pojok kanan bawah; label "Coba sendiri di handphone Anda" + URL |
| QR minimal **40×40 mm** cetak; error correction **M atau Q**; ruang hening cukup | QR 300×300 px (≥ 27,8% lebar kanvas; ± 41,7 mm pada cetak 150 mm, ± 50 mm pada 180 mm); ECC **Q**; quiet zone ≥ 4 modul; modul ≥ 6 px di kanvas; hitam `--ink` di putih |
| Pengalaman scan bermakna, langsung ke produk **tanpa login**, bukan ke menu utama | URL langsung ke ruang insiden (`https://[URL-DEPLOYMENT]/`), tanpa halaman login; hidup sampai **19 Jan 2027** |
| Tangkapan layar UI asli sebagai visual utama — bukan mockup palsu | Tangkapan layar asli layar review (R6) dari deployment; data fixture sintetis berlabel; KTP terblur |
| Headline **2–3 kata**, subjudul **1 baris** | Headline: **"Bukti jadi berkas."** Sub: "Unggah bukti → agen rakit → Anda yang tekan Setujui." |
| Jelas dalam 3 detik, satu ide besar | Overline: "Satu ruang insiden. Enam langkah agen. Satu tombol manusia." → Headline → satu sub |
| Maksimal **5 blok**, maksimal **3 fitur**, baris fitur singkat | 5 blok: (1) identitas, (2) headline, (3) 3 fitur, (4) tangkapan layar, (5) QR + footer |
| Area teks ≤ ± 30% tinggi poster | Anggaran teks ± 400 px / 1350 px ≈ 29,6% (lihat §4) |
| Ikonografi — gaya **1 warna, 1 ketebalan, 1 grid**; tanpa emoji | Ikon Lucide (inline SVG, stroke 1,75, `--ink` atau `--primary`), tanpa emoji |
| Warna: kontras cukup, aksen secukupnya, maksimal 1–2 warna aksen; hindari gradien ungu, neon, bevel | Token DESIGN §1: kertas `#F7F6F3`, permukaan putih, tinta `#1A1D21`, satu aksen `#0B5563` (≤ 10% area); warna status hanya di dalam tangkapan layar |
| Tanpa klaim mengembalikan dana / rec rate; sertakan baris disclaimer draft | Footer: "Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil. Data demo sintetis." |
| Tipografi: sans bersih, 5 tingkat, konsisten di 3 permukaan (poster, UI, video) | Satu keluarga: Plus Jakarta Sans, 5 peran: display 84 px, subjudul 28 px, fitur-judul 22 px, fitur-isi 18 px, footer 16–20 px/overline 22 px |
| Ekspor final: PNG/PDF sRGB, JPEG kualitas tinggi; nama file jelas | `poster/bela-poster-4x5.png` (1080×1350, sRGB) + `poster/bela-poster-4x5.pdf` + sumber di `poster/src/` |

---

## 2. Ide besar & copy

**Ide besar:** bukti yang berserakan dirapikan agen menjadi tiga dokumen siap; keputusan kirim tetap di tangan manusia. Poster harus menjawab dalam 3 detik: *ini untuk siapa, masalahnya apa, bedanya apa*.

### Copy final (usulan utama)

| Posisi | Teks | Catatan |
|---|---|---|
| Identitas kiri atas | `BELA` (wordmark teks, 44 px, 700) + satu baris kecil 16 px: "Agen tanggap darurat penipuan belanja online" | Sesuai brief: lockup tebal + tagline singkat |
| Identitas kanan atas | `[Nama Tim · ID]` | **Placeholder wajib diisi pemilik** (nama tim & ID resmi dari brief); jangan mengarang nama orang |
| Overline | "Satu ruang insiden. Enam langkah agen. Satu tombol manusia." | Kalimat kunci README; 1 baris, 22 px, 600, warna `--primary` |
| Headline | **"Bukti jadi berkas."** | 3 kata, 84 px, 700, tracking -0.02em, `--ink` |
| Subjudul | "Unggah bukti → agen rakit → Anda yang tekan Setujui." | 1 baris, 28 px, 500, `--ink-2` (baris fitur singkat wajib) |
| Fitur 1 | `[ikon: Upload]` **Kumpulkan bukti** — "Screenshot chat, bukti transfer, mutasi." | 22 px judul / 18 px isi |
| Fitur 2 | `[ikon: ListChecks]` **Enam langkah agen** — "Kronologi, cek domain & rekening, rakit 3 dokumen." | Jangan sebut "forensik" / "AI ajaib" |
| Fitur 3 | `[ikon: ShieldCheck]` **Satu tombol manusia** — "Tidak ada berkas keluar sebelum Setujui." | Jujur; tidak mengklaim pengiriman otomatis |
| Label QR | "Coba sendiri di handphone Anda" + `bela.help` (URL final) | Bukan "Scan untuk melihat lebih banyak" |
| Footer kiri | "Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil. Data demo sintetis." | Wajib sesuai brief dan README |
| Micro footer | "Tech League 2026 · Software Development · Next.js · Postgres · Object storage" | Opsional; 14–16 px `--muted` |

### Alternatif headline (bila Vibe coder/owner memilih lain)

- **B: "Tiga dokumen, satu tombol."** — sub: "Unggah bukti → agen rakit tiga dokumen → Anda yang tekan Setujui."
- **C: "Dari bukti ke berkas."** — sub: "Unggah bukti → agen enam langkah → Anda yang menekan Setujui."

Semua opsi: 2–3 kata, tanpa klaim terlarang, tanpa tanda seru, tanpa huruf kapital semua.

**Yang tidak boleh muncul di poster:** "mengembalikan uang", "uang kembali", "rec rate", "tersambung ke IASC/OJK/bank", "auto-submit", "100% akurat", "dijamin", "menggantikan kuasa hukum", "resmi", "AI-powered", "revolusi", emoji, data pribadi asli, angka tanpa sumber (jika menampilkan statistik 12 jam / 30–60 menit, wajib sebut sumber "(IASC/OJK, 2026)" atau "(GASA 2026)" — di konsep ini statistik tidak dipakai di poster agar fokus pada alur).

---

## 3. Layout & hierarki visual

Kanvas 1080×1350, margin 72, lebar konten 936. Hierarki: **headline → tangkapan layar layar review → 3 fitur → QR → footer**.

```
 1080 px
┌──────────────────────────────────────────────────────────────────────────┐  y = 0
│  (margin 72)                                                             │
│  BELA                                              [Nama Tim · ID]       │ 72–112
│  Agen tanggap darurat penipuan belanja online                           │
│                                                                          │
│  SATU RUANG INSIDEN. ENAM LANGKAH AGEN. SATU TOMBOL MANUSIA.             │ 152
│  Bukti jadi berkas.                                                      │ 84 px
│  Unggah bukti → agen rakit → Anda yang tekan Setujui.                    │ 28 px
│                                                                          │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐             │ 348
│  │ [Upload]       │  │ [ListChecks]   │  │ [ShieldCheck]  │             │
│  │ Kumpulkan bukti│  │ Enam langkah   │  │ Satu tombol    │             │
│  │ Screenshot chat│  │ agen           │  │ manusia        │             │
│  │ ...            │  │ ...            │  │ Tidak ada ...  │             │
│  └────────────────┘  └────────────────┘  └────────────────┘             │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐  │ 500
│  │  TANGKAPAN LAYAR ASLI — LAYAR REVIEW BELA (R6)                     │  │
│  │  header status "Menunggu persetujuan Anda" + timer beku 03:12      │  │
│  │  baris field + confidence · blok KTP diblur                        │  │
│  │  panel DOKUMEN 3 siap · GERBANG 1 · GERBANG 2 + tombol [Setujui]  │  │
│  │  (bingkai garis 1px, sudut 8px, satu bayangan halus; tanpa tilt)   │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │ 920
│  Semua dokumen adalah draft untuk diperiksa.        ┌────────────────┐  │
│  Tidak ada janji hasil. Data demo sintetis.          │                │  │
│  Tech League 2026 · Software Development · ...       │   QR 300×300   │  │
│                                                      │  (ECC Q, putih)│  │
│  [Area kosong lega — bukan elemen dekoratif]         └────────────────┘  │
│                                       Coba sendiri di handphone Anda     │ 1278
│                                       bela.help                          │
└──────────────────────────────────────────────────────────────────────────┘  y = 1350
```

### Tata letak per blok

| Blok | Koordinat acuan (x, y, w×h) | Isi | Catatan visual |
|---|---|---|---|
| 1. Identitas | x 72–1008, y 72–116 | Wordmark `BELA` 44 px 700; tagline 16 px `--ink-2`; identitas tim kanan atas 18 px 600 | Tanpa logo gambar terpisah (wordmark teks); tidak ada stiker/emoji |
| 2. Headline | x 72–1008, y 152–322 | Overline 22 px 600 `--primary`; headline 84/88 px 700 `--ink`; sub 28/36 px 500 `--ink-2` | Headline satu baris; tanpa drop shadow, tanpa gradien |
| 3. Tiga fitur | x 72–1008, y 348–448; 3 kolom × 296 px, gutter 24 | Ikon Lucide 20 px (warna `--primary`), judul 22/28 600, isi 18/26 400 `--ink-2` | Kartu putih garis 1 px `--line`, radius 8 px; atau tanpa kartu dengan garis atas 2 px `--primary` — pilih satu, konsisten |
| 4. Tangkapan layar | x 72–1008, y 488–920 (936×432, rasio ± 2,17:1) | Potongan layar review asli (crop atas-tengah: header status + field + KTP diblur + panel dokumen + tombol Setujui) | Bingkai `--surface` + garis 1 px `--line`, radius 8 px, satu bayangan halus; **tanpa** kemiringan 3D, tanpa bingkai ponsel palsu, tanpa pantulan |
| 5. QR + footer | kiri x 72–600, y 956–1240; QR panel x 660–1008, y 938–1278 | Footer 2–3 baris teks; panel QR putih 348×348 (padding 24, QR 300×300) + label/URL rata kanan di kiri panel | QR di pojok kanan bawah; tidak ada teks/elemen di dalam quiet zone ≥ 4 modul; kontras penuh |

- **Ruang kosong:** sisa area kiri bawah (x 72–600, y 1060–1278) dibiarkan lega atau diisi satu garis horizontal tipis 1 px `--line`; bukan ilustrasi/maskot/blob.
- **Aksen:** `--primary` hanya untuk overline, garis tipis aksen, ikon fitur, dan label QR; target ≤ 10% area. Warna status (`menunggu`/`memeriksa`/`disetujui`/`terkirim`) hanya muncul di dalam tangkapan layar.
- **Kesinambungan 3 permukaan:** font Plus Jakarta Sans, token warna, gaya ikon Lucide, dan istilah ("ruang insiden", "Setujui", "tiga dokumen") sama dengan UI dan video; poster harus terlihat sebagai potongan produk yang sama, bukan kampanye terpisah.

---

## 4. Anggaran teks (≤ 30% tinggi)

| Blok teks | Tinggi acuan (px) |
|---|---|
| Identitas (wordmark + tagline) | 44 |
| Overline + headline + subjudul (termasuk jarak) | 170 |
| Tiga fitur (judul 1 baris + isi maks. 2 baris) | 100 |
| Footer (disclaimer 2 baris + micro 1 baris) | 62 |
| Label QR + URL (2 baris, dihitung terpisah sebagai bagian blok QR) | 52 |
| **Total teks** | **428 px ≈ 31,7%** |
| **Blok teks utama tanpa label QR** | **376 px ≈ 27,9%** |

Saat ekspor final, ukur ulang dengan skrip bounding box: target blok teks utama ≤ 30% (405 px). Bila melebihinya, potong dulu: hilangkan micro footer, lalu ringkas isi fitur menjadi satu baris (bukan mengecilkan font di bawah 16 px).

---

## 5. Tangkapan layar utama — protokol

- **Sumber wajib:** tangkapan layar **asli** dari deployment publik (bukan mockup/Figma palsu), diambil setelah layar review (R6) berfungsi end-to-end di G2 (28 Des) dan sebelum poster v1 (2 Jan). Jika UI berubah setelah itu, tangkap ulang sebelum final (5 Jan).
- **Apa yang harus terlihat dalam crop:**
  1. Header status `Menunggu persetujuan Anda` + timer beku (mis. `03:12 · 3 dokumen siap`).
  2. Minimal dua baris field dengan confidence (`Keyakinan 99% (Tinggi)`, satu `Rendah` lebih baik) dan chip sumber.
  3. Blok **KTP diblur** dengan label `KTP diblur — hanya field yang perlu masuk berkas` (blur harus terlihat; tidak ada data terbaca).
  4. Panel **DOKUMEN · 3 siap** (Form IASC per rekening tujuan, surat bank, aduan CekRekening) dan label `Belum ada yang dikirim`.
  5. **Tombol `Setujui`** terlihat jelas (primer) dan tidak terpotong.
  6. Jejak "Gerbang 1 · Validasi fakta" dan "Gerbang 2 · Persetujuan kirim" terbaca.
- **Data:** pakai fixture sintetis resmi (F1 dari `fixtures/`), tanpa data pribadi asli; pastikan badge `Data sintetis` terlihat di layar atau di footer poster. Jangan pernah menangkap layar dengan data pengguna nyata.
- **Cara tangkap:** Playwright, viewport 1440×~665 (crop rasio ± 2,17:1, `deviceScaleFactor: 2` → 2880×1330 px), tema terang, tanpa kursor; fokus disingkirkan; tunggu font selesai dimuat (`document.fonts.ready`). Crop atas-anchored agar status + aksi terlihat. Validasi terbaca pada ukuran cetak 180 mm: teks UI 16 px setara ± 3,1 mm (≈ 8,8 pt).
- **Placeholder sebelum UI siap:** di sumber poster, blok visual memakai kotak abu bertuliskan "TANGKAPAN LAYAR BELA — LAYAR REVIEW (R6) · GANTI SETELAH G2"; jangan pernah mengekspor placeholder sebagai poster final.

---

## 6. Spesifikasi QR

| Parameter | Nilai |
|---|---|
| Isi | `https://[URL-DEPLOYMENT]/` — URL publik final dari BELA Backend; langsung membuka ruang insiden tanpa login; utamakan domain/URL pendek agar modul QR besar |
| Ukuran di kanvas | QR 300×300 px; total panel putih 348×348 px (padding 24) |
| Ukuran cetak | ≥ 40×40 mm: pada cetak lebar 150 mm → ± 41,7 mm; pada 180 mm → ± 50 mm |
| Error correction | Level **Q** (disarankan) atau M; jangan L |
| Quiet zone | ≥ 4 modul di semua sisi (di dalam panel putih); tidak ada teks/garis di dalamnya |
| Kontras | Modul `--ink #1A1D21` di atas putih `#FFFFFF`; tanpa gradien, tanpa transparansi |
| Modul | ≥ 6 px di kanvas 1080 (hindari versi QR terlalu padat; jika URL panjang, minta URL pendek ke Backend atau tetap pastikan modul ≥ 6 px) |
| Label | "Coba sendiri di handphone Anda" (22 px 600) + URL teks (18 px 500 `--ink-2`); bukan "Scan untuk melihat lebih banyak" |
| Format ekspor | PNG (dan PDF untuk cetak); hindari kompresi JPEG di sekitar QR |
| Validitas | URL harus hidup dan tanpa login minimal sampai **19 Jan 2027**; sediakan QR versi statis di repo agar bisa dicetak ulang |

**Protokol uji pindai (wajib, simpan bukti):**
1. Setelah ekspor, tampilkan poster di layar dan cetak uji pada lebar 150–180 mm.
2. Pindai dengan minimal **2 perangkat**: satu iOS dan satu Android, kamera bawaan, jarak normal genggam; catat tanggal/jam, hasil, dan tangkapan layar halaman yang terbuka.
3. Pastikan halaman terbuka **tanpa login** dan langsung ke ruang mulai/ruang insiden, dalam waktu wajar.
4. Ulangi uji setelah URL final/konten deployment berubah, dan sekali lagi sebelum unggah 5 Jan (deployment final).
5. Jika gagal: periksa quiet zone, ukuran modul, level ECC, kontras, dan apakah URL memakai redirect lambat; perbaiki lalu uji ulang.

---

## 7. Warna, tipografi, ikonografi poster

- **Latar:** `--bg #F7F6F3` (kertas hangat). Panel/kartu/tangkapan layar/QR: `--surface #FFFFFF`.
- **Teks:** `--ink #1A1D21` (headline, judul fitur), `--ink-2 #3F4650` (sub, isi fitur, footer), `--muted #55606C` (micro footer). Semua sudah lolos kontras WCAG AA di atas latar terang (lihat DESIGN §1).
- **Aksen tunggal:** `--primary #0B5563` (overline, ikon fitur, garis aksen, label QR). Maksimal satu aksen; tidak ada warna kedua di luar tangkapan layar.
- **Tipografi (Plus Jakarta Sans, satu keluarga):**

| Peran | Ukuran / line-height | Bobot | Warna |
|---|---|---|---|
| Wordmark | 44 / 48 px | 700 | `--ink` |
| Overline | 22 / 28 px, tracking 0.01em | 600 | `--primary` |
| Headline | 84 / 88 px, tracking -0.02em | 700 | `--ink` |
| Subjudul | 28 / 36 px | 500 | `--ink-2` |
| Judul fitur | 22 / 28 px | 600 | `--ink` |
| Isi fitur | 18 / 26 px | 400 | `--ink-2` |
| Footer disclaimer | 20 / 26 px | 500 | `--ink-2` |
| Micro footer / URL | 16 / 22 px | 500 | `--muted` |
| Label QR | 22 / 28 px | 600 | `--ink` |

- **Ikon (Lucide saja, tanpa emoji):** `Upload`, `ListChecks`, `ShieldCheck` untuk tiga fitur; ukuran 20 px, stroke 1,75, warna `--primary`, sejajar grid. Tidak ada ikon dekoratif lain.
- **Dilarang di poster:** gradien ungu-biru, neon/glow, glassmorphism, bevel, foto stok, maskot, ilustrasi 3D, emoji, badge "AI", angka statistik tanpa sumber, grafik hias, QR ganda.

---

## 8. Produksi, sumber file, dan QA

> **Status final (20 Des 2026, pasca-Wave 3):** poster final sudah diekspor dan memakai **komposit panel dari tangkapan layar asli `docs/assets/review-mobile.png` 2 kolom** (kiri: Gerbang 1, Gerbang 2, action bar + tombol `Setujui`; kanan: judul dokumen + 3 kartu dokumen DRAF) **tanpa baris field terpotong**; QR final 41×41 ECC Q (termasuk quiet zone 4 modul) terverifikasi piksel terhadap matriks `qrcode`; metadata PDF final (Author `Tim BELA · Tech League 2026`, Subject `Poster BELA 4:5 1080×1350 — final`). Deskripsi rinci & konfigurasi ada di [`../poster/README.md`](../poster/README.md); catatan di bawah adalah rencana/checklist desain historis — bila bertentangan dengan `poster/README.md`, rujuk `poster/README.md`.

**Rencana file (dibuat di Sprint 2, bukan Sprint 0):**

- `poster/src/` — sumber desain (disarankan halaman HTML/CSS berukuran tetap 1080×1350 dengan font lokal/`next/font` statis dan ikon Lucide inline SVG, lalu dirender Playwright; atau file desain vektor yang diekspor). Simpan juga `poster/src/screenshot-review-2x.png` hasil tangkapan.
- `poster/bela-poster-4x5.png` — ekspor final **1080×1350 px**, sRGB, tanpa kompresi merusak teks/QR.
- `poster/bela-poster-4x5.pdf` — PDF cetak sRGB (opsional bila kanal meminta).
- Path final dikonfirmasi ke Vibe coder agar tidak bentrok dengan scaffold Backend.

**Checklist QA poster (mengacu brief + rubric):**

- [ ] Ukuran file ekspor tepat **1080×1350** (4:5); teks/QR tajam, tidak terpotong; margin 72 px dipatuhi.
- [ ] Cek thumbnail 25%: pesan utama tetap terbaca; cek grayscale: hierarki tetap jelas (kontras cukup).
- [ ] Headline 2–3 kata; subjudul 1 baris; maks. 5 blok; maks. 3 fitur; total area teks ≤ ±30% (diukur, bukan dikira).
- [ ] Tangkapan layar adalah UI asli deployment (bukan mockup); data sintetis berlabel; KTP diblur dan labelnya terlihat; tombol Setujui terlihat.
- [ ] Tidak ada emoji; ikon hanya Lucide dengan stroke/grid konsisten; satu keluarga font; satu aksen warna; tidak ada gradien/neon.
- [ ] Tidak ada kalimat terlarang (cek terhadap README "Kalimat yang tidak boleh diucapkan") di teks poster maupun di dalam tangkapan layar.
- [ ] Disclaimer "draft untuk diperiksa" + "Data demo sintetis" ada.
- [ ] QR di pojok kanan bawah, label jelas, ukuran ≥ 40 mm cetak, ECC Q, quiet zone ≥ 4 modul, kontras penuh.
- [ ] QR **teruji pindai** di 2 ponsel (iOS + Android), membuka deployment publik **tanpa login**; bukti (tangkapan layar + tanggal) dilampirkan di laporan.
- [ ] Identitas tim (`[Nama Tim · ID]`) diisi dari pemilik; bukan placeholder saat final.
- [ ] Ejaan dan tata bahasa Indonesia diperiksa manual; format angka/tanggal konsisten dengan DESIGN §7.3.
- [ ] File sumber, PNG final, dan bukti uji disimpan di repo; persetujuan Vibe coder + QA sebelum unggah.

**Ketergantungan & jadwal:**

| Tanggal | Milestone | Yang dibutuhkan poster |
|---|---|---|
| 21 Des (G1) | Konsep poster dikunci | Dokumen ini |
| 28 Des (G2) | End-to-end jalan di deployment publik | URL final + layar review asli untuk tangkapan layar |
| 2 Jan (G3) | Poster versi 1 | PNG 1080×1350 + QR teruji (boleh dengan URL final) |
| 4 Jan (G4) | Freeze fitur | Tangkapan ulang bila UI berubah; finalisasi |
| 5 Jan | Unggah | Uji pindai ulang pada deployment final; unggah file final |
| 7–19 Jan | Pemantauan | Deployment di balik QR tetap hidup sampai 19 Jan 2027 (pemilik: BELA Backend) |
