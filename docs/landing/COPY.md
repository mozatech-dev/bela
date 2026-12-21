# COPY — Copy Final Landing BELA (Bahasa Indonesia)

> **Pembaruan rute 21 Des 2026:** landing kini di **`/`** (bukan `/landing`); ruang insiden di **`/ruang-insiden`**; `/landing` → `/` redirect permanen 308 exact-path (aset `/landing/...` tetap 200); `/demo` → `/ruang-insiden`. Semua CTA ke aplikasi di bawah mengarah ke **`/ruang-insiden`**. Header CTA tetap `Buka demo live`; hero primer `Mulai buat laporan`; sekunder `Tonton video`.

> Sprint Landing 0 · 20 Des 2026 · Pemilik: **BELA Landing Art Director** · Review: Vibe coder
> Pasangan dari [`CONCEPT.md`](CONCEPT.md) (arah kreatif "Meja Periksa"). Semua teks di bawah **siap tempel** ke komponen Landing Engineer.
> Tanda `→` di dalam label adalah pemisah, bukan bagian teks (kecuali di CTA yang memang memakai ikon `ArrowRight`).
> Data contoh (Rina W., toko-style-id, Rp18.500.000, BCA 8830••••429, Budi S., hash) **sintetis** dan wajib muncul bersama label "data sintetis".
> Semua sumber angka: lihat §18 sebelum tayang.

**Konvensi:** sapaan "Anda" (kapital), tanpa tanda seru, tanpa emoji, tanpa huruf kapital semua kecuali eyebrow. Format: nominal `Rp18.500.000`; tanggal `14 Des 2026`; waktu `19:42 WIB`; timer `03:12`; rekening termask `8830••••429`; keyakinan `92% (Sedang)`.

---

## 0. Meta & SEO

- **`<title>`:** `BELA — Bukti jadi berkas. Agen tanggap darurat penipuan belanja online`
- **`meta description` (135 karakter):** `Unggah bukti penipuan belanja online. Agen BELA merakit tiga dokumen siap kirim, lalu berhenti. Anda periksa, Anda setujui, Anda kirim.`
- **OG title:** `BELA — Bukti jadi berkas.`
- **OG description:** `Enam langkah agen. Dua gerbang manusia. Tidak ada dokumen keluar sebelum Anda menekan Setujui.`
- **OG image:** `/landing/og-cover.png` (1200×630, tangkapan layar asli layar review + kartu judul).
- **OG image alt:** `Kartu BELA bertuliskan "Bukti jadi berkas." dengan tangkapan layar asli layar review BELA dan data demo sintetis.`
- **Theme color:** `#F7F6F3`
- **Favicon:** `bela-favicon.svg` (ubin teal `#0B5563`, huruf `B` putih tanpa titik) + fallback `bela-favicon-32.png`; `apple-touch-icon` `bela-favicon-512.png` — semua di `public/landing/brand/`. Favicon memuat gambar, bukan teks copy.

---

## 1. Navigasi (header)

- **Logo:** lockup `BELA.` — `/landing/brand/bela-logo-primary.svg`, `alt="BELA"`, tinggi 26px desktop (≥768; lebar 106px) / 24px ponsel (lebar 98px); tautan ke `#atas`, `aria-label="BELA — kembali ke atas"`. Wordmark di dalam logo adalah path ter-outline: jangan diketik ulang sebagai teks.
- **Tautan (desktop ≥1024):** `Cara kerja` · `Dua gerbang` · `Tiga dokumen` · `Privasi`
- **CTA (semua ukuran):** `Buka demo live` (ikon `ArrowRight`, tujuan `/ruang-insiden`)
- **Skip link:** `Lewati ke konten utama`
- **`aria-label` nav:** `Navigasi utama`

**Varian ponsel:** hanya logo (24px) + tombol `Buka demo live`. Tautan anchor pindah ke footer. Tidak ada menu hamburger.

---

## 2. Hero

**Slot kiri**

- **Eyebrow:** `Agen tanggap darurat penipuan belanja online`
- **H1:** `Bukti jadi berkas.`
  - Implementasi: titik akhir `"."` dalam `<span class="text-primary" aria-hidden="true">.</span>`; aksesibel: "Bukti jadi berkas" (pembaca layar tidak perlu membaca titik).
  - Varian ponsel: boleh pecah baris setelah "jadi" — `Bukti jadi` / `berkas.`
- **Lead (`p.lead`):** `BELA mengubah screenshot chat, bukti transfer, dan mutasi yang berserakan menjadi tiga dokumen siap kirim. Agen bekerja sampai gerbang terakhir, lalu berhenti. Anda yang memeriksa. Anda yang mengirim.`
- **CTA primer:** `Mulai buat laporan` (ikon `ArrowRight`, href `/ruang-insiden`)
- **CTA sekunder:** `Tonton video` (ikon `Play`, membuka dialog video; durasi 151 detik ada di judul dialog)
- **CTA tersier (tautan teks):** `Baca proposal teknis` (ikon `FileText`, PDF 9 halaman)
- **Microcopy di bawah CTA:** `Tanpa login · data demo sintetis · sesi terhapus otomatis dalam 24 jam`

**Strip fakta (4 sel, `<dl>`)**

| Angka | Caption |
|---|---|
| `6` | `langkah agen berurutan` |
| `2` | `gerbang manusia yang mengikat` |
| `3` | `dokumen siap kirim: Form IASC, surat bank, aduan CekRekening` |
| `< 5 menit` | `target dari unggah ke tiga dokumen siap` |

### 2.1 Kartu hero — `<GateDemo />` (simulasi Gerbang 2)

**Label & heading kartu**

- **Eyebrow kartu (terlihat):** `Simulasi Gerbang 2 · data sintetis` — `aria-hidden="true"` karena heading `h2.sr-only` di bawah sudah membawa konteks yang sama.
- **Heading tersembunyi (`h2.sr-only`, dirujuk `aria-labelledby` section):** `Simulasi Gerbang 2 dengan data sintetis: contoh alur Setujui dan Kirim ke bank.`

**State 1 — `menunggu` (awal, tampil di SSR)**

- **Chip status:** `Menunggu persetujuan Anda` (ikon `Clock`, `#7A5000` di `#FDF3DC`)
- **Timer:** `03:12` (ikon `Timer`, `role="timer"`, `aria-live="off"`, `aria-label="Contoh timer: 3 menit 12 detik. Berhenti saat tiga dokumen siap."`)
- **Caption timer:** `Contoh timer · berhenti saat 3 dokumen siap`
- **Header daftar dokumen:** `Dokumen · 3 siap`
- **Item dokumen (ikon `FileText`, dalam `<ul aria-label="Contoh daftar tiga dokumen">`):**
  1. `Form IASC — Rekening BCA 8830••••429`
  2. `Surat pengaduan bank — BCA`
  3. `Aduan CekRekening`
- **Lembar dokumen (`role="group"`, `aria-label="Contoh dokumen Form IASC berstatus draf"`; saat `disetujui`/`terkirim` berubah menjadi `aria-label="Contoh dokumen Form IASC berstatus final terkunci"`):**
  - **Judul:** `Form IASC — Rekening BCA 8830••••429`
  - **Baris meta:**
    - `Pelapor` — `Rina W. (sintetis)`
    - `Nominal` — `Rp18.500.000`
    - `Waktu` — `14 Des 2026 · 19:42 WIB`
    - `Rekening tujuan` — `BCA 8830••••429 · Budi S. (sintetis)`
  - **Stempel watermark:** `DRAF — BELUM DISETUJUI`
  - **Status di bawah stempel:** `Belum ada yang dikirim.`
- **Tombol primer:** `Setujui`
- **Teks bantuan (`aria-describedby`):** `Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan Kirim ke bank.`

**State 2 — `disetujui` (setelah `Setujui` ditekan)**

- **Chip status:** `Disetujui · berkas terkunci` (ikon `ShieldCheck`, `#0B5563` di `#E3F2EF`)
- **Timer:** tetap `03:12` (caption: `Contoh timer · berhenti saat 3 dokumen siap`)
- **Stempel pada lembar:** `FINAL · Berkas terkunci` (ikon `Lock`)
- **Baris hash:** `sha256 9f2c…c41e (contoh)`
- **Status di bawah stempel:** `Berkas dikunci. Belum ada yang dikirim.`
- **Label item dokumen:** tiap item mendapat label kecil `final`
- **Tombol primer:** `Kirim ke bank`
- **Tombol ghost:** `Batalkan persetujuan`
- **Teks bantuan:** `Ini aksi eksplisit kedua. Email ke bank baru terkirim setelah Anda menekan tombol ini.`

**State 3 — `terkirim` (setelah `Kirim ke bank` ditekan)**

- **Chip status:** `Terkirim` (ikon `Send`, `#1B6B3A` di `#E7F4EC`)
- **Timer:** `03:12`; **baris sekunder:** `Contoh total sampai terkirim: 04:05`
- **Stempel:** tetap `FINAL · Berkas terkunci`
- **Status di bawah stempel:** `Email ke bank terkirim (simulasi). Pengingat follow-up dijadwalkan.`
- **Tombol ghost:** `Ulangi simulasi` (ikon `RotateCw`; merujuk `aria-describedby` ke teks bantuan yang kosong pada state ini)
- **Teks bantuan:** kosong (tidak ada teks bantuan di state `terkirim`)

**Kaki kartu (semua state)**

- `Simulasi dengan data sintetis. Alur lengkapnya ada di ruang insiden.` + tautan `Mulai buat laporan` (→ `/ruang-insiden`)

**Pengumuman `aria-live="polite"` (satu elemen, teks diganti per transisi)**

- Ke `disetujui`: `Status berubah menjadi Disetujui. Berkas terkunci. Belum ada yang dikirim. Tekan Kirim ke bank untuk mengirim.`
- Ke `terkirim`: `Simulasi selesai. Status Terkirim. Pengingat follow-up dijadwalkan.`
- Ke `menunggu` (via `Batalkan persetujuan`): `Persetujuan dibatalkan. Dokumen kembali menjadi draf ber-watermark.`
- Ke `menunggu` (via `Ulangi simulasi`): `Simulasi diulang. Status Menunggu persetujuan Anda.`

**Tanpa JavaScript (SSR/disabled)**

- Semua kontrol dibungkus `<fieldset disabled>` sampai hidrasi selesai (state server & render hidrasi pertama: `menunggu`, tombol nonaktif). Teks bantuan state tetap tampil.
- Teks di bawah tombol nonaktif (`role="note"`): `Aktifkan JavaScript untuk mencoba simulasi ini, atau buka ruang insiden.` (tautan `buka ruang insiden` → `/ruang-insiden`)
- Pengumuman perubahan state memakai satu elemen `<p class="sr-only" role="status" aria-live="polite" aria-atomic="true">`.

---

## 3. 01 · Masalah

- **Eyebrow:** `Masalah`
- **H2:** `Uang berpindah dalam 30–60 menit. Laporan baru datang setelah 12 jam.`
- **Lead:** `Korban penipuan belanja online sudah memegang buktinya. Yang belum ada: satu tempat yang merapikan bukti itu menjadi berkas yang bisa segera dikirim.`

**Statistik (susun sebagai `<dl>`; `tabular-nums`)**

| Angka | Teks |
|---|---|
| `Rp104,3 T` | `kerugian penipuan digital nasional dalam setahun, naik 112% dari 2025. (GASA 2026)` |
| `80%` | `korban baru melapor ke IASC setelah 12 jam. (IASC/OJK via Kontan, 17 Nov 2026)` |
| `3%` | `korban yang melapor ke otoritas. (GASA 2026)` |
| `12%` | `pelapor yang akhirnya menerima uang kembali. (GASA 2026)` |
| `30–60 menit` | `jendela emas: waktu uang berpindah setelah transfer. (Satgas PASTI OJK via Kontan, 17 Nov 2026)` |

**Diagram garis waktu 12 jam (`<figure>`)**

- **Label segmen:** `Jendela emas · 30–60 menit`
- **Label ujung kanan:** `12 jam`
- **`figcaption`:** `Garis waktu 12 jam sejak transfer. Jendela emas 30–60 menit ada di bagian paling awal — segmennya diperlebar agar terbaca, skalanya tetap 12 jam.`
- **Baris pembanding (di bawah figure, bukan di skala yang sama):** `Target BELA: < 5 menit dari unggah bukti ke tiga dokumen siap. Ini waktu merapikan berkas, bukan waktu Anda melapor ke bank.`

**Kalimat pivot (H3 atau `p` besar, `body-strong`):**

`Korban tidak kekurangan informasi. Yang kurang adalah alat untuk mengubah bukti berserakan menjadi laporan siap kirim.`

**Footnote sumber (`small`, `--muted`):**

`Sumber: GASA State of Scams in Indonesia 2026 (rilis 17 Nov 2026; Bisnis.com, Katadata, Liputan6) untuk Rp104,3 T, 112%, 3%, dan 12%; IASC/OJK via Kontan (17 Nov 2026) untuk 80%; Satgas PASTI OJK via Kontan (17 Nov 2026) untuk 30–60 menit.`

**Daftar sumber primer (ringkas; rincian lengkap di memo keputusan tim hlm. 8):**

1. **Global Anti-Scam Alliance (GASA), *State of Scams in Indonesia 2026*** — rilis 17 Nov 2026; diberitakan Bisnis.com (22 Nov 2026), Katadata (Des 2026), dan Liputan6 (17 Nov 2026). Dipakai untuk: `Rp104,3 T` per tahun, kenaikan `112%` dari 2025, `3%` korban melapor ke otoritas, dan `12%` pelapor yang akhirnya menerima uang kembali.
2. **Kontan, "IASC Terima 741.545 Laporan Scam, 80% Korban Lapor Setelah 12 Jam", 17 Nov 2026 (data IASC/OJK)** — dipakai untuk: `80%` korban baru melapor ke IASC setelah 12 jam.
3. **Kepala Sekretariat Satgas PASTI OJK, kutipan dalam Kontan, 17 Nov 2026** ("Penipuan itu setengah jam, satu jam sudah ke mana-mana.") — dipakai untuk: jendela emas `30–60 menit`.
4. **Radar Banyumas, "Penipuan Transaksi Jual Beli Online Meningkat Pesat, Duduki Peringkat Pertama", 14 Des 2026 (data IASC per 31 Okt 2026)** — hanya bila angka `135 ribu laporan` / `Rp1,39 T` (rata-rata Rp10,27 juta) ditampilkan; angka ini **tidak** tampil di landing saat ini.

---

## 4. Interlude — kalimat produk

- `Satu ruang insiden.`
- `Enam langkah agen.`
- `Satu tombol manusia.`

(`<h2 class="sr-only">Kalimat produk</h2>` sebelum tiga `<p>` besar; tidak ada teks lain di section ini.)

---

## 5. 02 · Cara kerja — enam langkah

- **Eyebrow:** `Cara kerja`
- **H2:** `Enam langkah. Berurutan. Bisa dibaca di jejak audit.`
- **Lead:** `Setiap langkah menjalankan alatnya sendiri dan meninggalkan catatan. Tidak ada yang dilompati — termasuk berhenti.`

**Rail status sticky (desktop ≥1024):**

- **Awal (sebelum langkah pertama masuk):** `Memeriksa…` (ikon `LoaderCircle`, statis)
- **Saat langkah N aktif (ganti teks, `aria-live="off"` karena duplikat visual; status aksesibel ada di `aria-current="step"` tiap langkah):**
  - `Langkah 1 dari 6 · Kumpulkan bukti`
  - `Langkah 2 dari 6 · Susun kronologi`
  - `Langkah 3 dari 6 · Periksa lawan transaksi`
  - `Langkah 4 dari 6 · Pilih jalur laporan`
  - `Langkah 5 dari 6 · Rakit dokumen`
  - `Langkah 6 dari 6 · Berhenti untuk manusia`
- **Fallback statis (ponsel, reduced-motion, tanpa JS):** label rail `Enam langkah agen` (ikon `ListChecks`); tidak ada status dinamis.
- **Keterangan rail (`small`):** `Status insiden: memeriksa`

### Langkah 01

- **Nomor:** `01` · **Ikon:** `Upload`
- **Judul (`h3`):** `Kumpulkan bukti`
- **Isi:** `Anda mengunggah screenshot chat, bukti transfer, mutasi, atau tautan. Agen membaca field-nya dengan tingkat keyakinan. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik — bukan disalin mentah, bukan ditebak.`
- **Tag alat:** `vision.extract · parser deterministik`
- **Caption figure (opsional, bila crop dipasang):** `Kartu bukti dan baris field: nilai, sumber, tingkat keyakinan.`

### Langkah 02

- **Nomor:** `02` · **Ikon:** `ListChecks`
- **Judul:** `Susun kronologi`
- **Isi:** `Fakta disusun ke urutan kejadian. Field yang kosong ditandai; dua bukti yang bertabrakan tidak dipilih diam-diam. Kalau ada data wajib yang kurang, agen bertanya spesifik — maksimal tiga pertanyaan sekaligus.`
- **Tag alat:** `parser · kontrak laporan v1.0`

### Langkah 03

- **Nomor:** `03` · **Ikon:** `Globe`
- **Judul:** `Periksa lawan transaksi`
- **Isi:** `Umur domain, verdict URL, dan riwayat laporan rekening atau telepon. Semua temuan ditulis sebagai indikasi, bukan putusan hukum. Kalau alat sedang gagal, layar mengatakannya apa adanya: tidak tersedia bukan berarti aman.`
- **Tag alat:** `rdap.lookup · webrisk.lookup · laporan.search`

### Langkah 04

- **Nomor:** `04` · **Ikon:** `Route`
- **Judul:** `Pilih jalur laporan`
- **Isi:** `Form IASC untuk setiap rekening tujuan unik, surat pengaduan untuk setiap bank tujuan, dan aduan CekRekening. Tautan ke formulir IASC dan kanal CekRekening disertakan untuk Anda kirim sendiri — BELA tidak mengisi portal mana pun secara otomatis.`
- **Tag alat:** `aturan jalur deterministik`

### Langkah 05

- **Nomor:** `05` · **Ikon:** `FileText`
- **Judul:** `Rakit dokumen`
- **Isi:** `Template Bahasa Indonesia awam, PDF ber-watermark DRAF — BELUM DISETUJUI, ringkasan tiga poin per dokumen, dan teks siap salin ke WhatsApp. Setiap versi punya hash sendiri.`
- **Tag alat:** `pdf.render`

### Langkah 06

- **Nomor:** `06` · **Ikon:** `ShieldCheck`
- **Judul:** `Berhenti untuk manusia`
- **Isi:** `Agen tidak menekan Setujui dan tidak mengirim. Tiga dokumen menunggu Anda periksa di Gerbang 1, lalu Anda setujui di Gerbang 2.`
- **Tag alat:** `tanpa tindakan otomatis`

### Pita penuh "Berhenti untuk manusia." (langsung setelah langkah 06)

- **Eyebrow:** `Langkah 6`
- **H2:** `Berhenti untuk manusia.` (titik akhir `--primary-tint`; aksesibel "Berhenti untuk manusia")
- **Isi:** `Di titik ini agen selesai. Timer berhenti saat tiga dokumen siap. Belum ada satu pun yang dikirim — dan tidak akan, sampai Anda memeriksa lalu menekan Setujui.`
- **Chip status:** `Menunggu persetujuan Anda` (ikon `Clock`)
- **Logo di pita (statis, tanpa copy tambahan):** `/landing/brand/bela-logo-white.svg`, `alt="BELA"`, tinggi 30px, di kiri atas pita di atas eyebrow.

---

## 6. 03 · Dua gerbang manusia

- **Eyebrow:** `Dua gerbang manusia`
- **H2:** `Setujui mengunci berkas. Mengirim adalah keputusan kedua.`
- **Lead:** `Dua gerbang ini ditegakkan di server, bukan sekadar tombol di layar. Tidak ada jalur pintas.`

### Gerbang 1 · Validasi fakta

- **Label:** `Gerbang 1 · Validasi fakta` (ikon `Gauge`)
- **Judul (`h3`):** `Anda memeriksa setiap fakta sebelum berkas dianggap siap.`
- **Isi:** `Setiap field tampil dengan nilai, sumber bukti, dan tingkat keyakinan: Tinggi (≥ 85%), Sedang (70–84%), Rendah (< 70%). Semua field bisa dikoreksi. Setiap koreksi merender ulang dokumen dan tercatat di jejak audit. Field berkeyakinan rendah atau berkonflik wajib Anda selesaikan sebelum lanjut.`
- **Callout beranotasi (urut `01–03`):**
  1. `Keyakinan 92% · Sedang — perlu dicek, dan tetap bisa dikoreksi.`
  2. `KTP diblur — hanya field yang perlu masuk berkas.`
  3. `Setelah koreksi tersimpan, dokumen dirakit ulang. Versi lama ditandai usang.`
- **Alt figure:** lihat §14 (Alt C-field / C-ktp).

### Gerbang 2 · Persetujuan kirim

- **Label:** `Gerbang 2 · Persetujuan kirim` (ikon `ShieldCheck`)
- **Judul (`h3`):** `Setujui tidak mengirim otomatis.`
- **Isi:** `Tombol Setujui mengunci tiga dokumen dengan hash dan snapshot fakta. Setelah itu belum ada yang dikirim: dialog konfirmasi menyatakan jelas bahwa Anda masih perlu menekan Kirim ke bank. Kalau satu fakta diubah setelah Setujui, persetujuan dicabut dan Anda wajib menyetujui ulang.`
- **Strip alur (statis, 3 keadaan):**

| Urutan | Chip status | Teks pendamping | Tombol yang ditampilkan (visual, non-interaktif di landing) |
|---|---|---|---|
| 1 | `Menunggu persetujuan Anda` | `Di sini agen berhenti.` | `Setujui` |
| → | — | `Anda menekan Setujui` | — |
| 2 | `Disetujui · berkas terkunci` | `Belum ada yang dikirim.` | `Kirim ke bank` |
| → | — | `Anda menekan Kirim ke bank` | — |
| 3 | `Terkirim` | `Email ke bank terkirim, follow-up dijadwalkan.` | — |

- **Blok angka besar:**
  - Angka: `0`
  - Judul: `dokumen keluar tanpa Setujui.`
  - Teks: `Sebelum Gerbang 2 lulus, unduhan final dan email ke bank ditolak server. Yang bisa dilihat hanya pratinjau ber-watermark DRAF — BELUM DISETUJUI.`

**Varian ponsel:** strip alur disusun vertikal (keadaan 1 → panah ke bawah "Anda menekan Setujui" → keadaan 2 → panah "Anda menekan Kirim ke bank" → keadaan 3); callout Gerbang 1 di bawah figure sebagai `<ol>`.

---

## 7. 04 · Tiga dokumen

- **Eyebrow:** `Paket laporan`
- **H2:** `Tiga dokumen untuk satu insiden.`
- **Lead:** `Semuanya ditulis dalam Bahasa Indonesia awam, siap Anda periksa, unggah, atau kirim sendiri.`

### Lembar 1

- **Judul:** `Form IASC`
- **Chip cakupan:** `Satu per rekening tujuan unik`
- **Poin:**
  1. `Identitas pelapor, kronologi, dan ringkasan insiden.`
  2. `Data rekening tujuan dan transaksi.`
  3. `Daftar bukti terlampir dan pernyataan kebenaran.`
- **Footer lembar:** `Tautan ke formulir IASC disertakan. Anda yang mengunggah.`

### Lembar 2

- **Judul:** `Surat pengaduan bank`
- **Chip cakupan:** `Satu per bank tujuan`
- **Poin:**
  1. `Ditujukan ke bank penerima rekening tujuan.`
  2. `Kronologi dan detail transaksi: waktu, nominal, rekening asal ke rekening tujuan.`
  3. `Permohonan pemeriksaan dan penahanan dana sesuai prosedur bank.`
- **Footer lembar:** `Dikirim ke email bank hanya setelah Setujui, lalu Kirim ke bank.`

### Lembar 3

- **Judul:** `Aduan CekRekening`
- **Chip cakupan:** `Satu per insiden`
- **Poin:**
  1. `Data rekening lawan dan dugaan modus.`
  2. `Kronologi singkat kejadian.`
  3. `Riwayat temuan laporan: indikasi, bukan putusan hukum.`
- **Footer lembar:** `Tautan ke kanal CekRekening disertakan. Anda yang mengirim.`

**Baris aturan bersama (di bawah tiga lembar):**

- `Di dalam setiap dokumen: ringkasan 3 poin · tombol Salin ke WhatsApp · nomor versi dan hash · footer "draft untuk diperiksa".`
- `Dua rekening tujuan? Form IASC dibuat dua, satu per rekening. Dua bank tujuan? Surat pengaduan dibuat dua, satu per bank.`
- **Caption watermark (bila crop pratinjau dipasang):** `Pratinjau sebelum Setujui selalu ber-watermark DRAF — BELUM DISETUJUI.`

---

## 8. 05 · Bukti produk

- **Eyebrow:** `Bukti produk`
- **H2:** `Tangkapan layar dari demo yang sekarang berjalan.`
- **Lead:** `Semua gambar di bawah diambil dari deployment publik BELA dengan data sintetis berlabel. Bukan mockup.`
- **Badge di tiap figure:** `Data sintetis`

| Figure | Caption (lead-in tebal + teks; `Data sintetis` tag di awal caption) | Sumber final |
|---|---|---|
| **A — Mulai & unggah** | **Mulai dan unggah.** `Mulai dari bukti yang Anda punya. Consent dicentang sendiri, lalu unggah screenshot chat, bukti transfer, atau mutasi. Tombol Coba dengan data demo sintetis tersedia tanpa login.` | `/landing/assets/01-mulai.webp` (1200×750) |
| **B — Enam langkah** | **Enam langkah.** `Enam langkah berjalan di satu timeline. Status berubah dari memeriksa menjadi menunggu saat agen butuh jawaban atau sudah selesai.` | `/landing/assets/02-langkah.webp` (1200×1042) |
| **C — Layar review** | **Layar review.** `Gerbang 1 dan Gerbang 2 di layar yang sama. Field menampilkan keyakinan dan sumber; KTP diblur; dokumen ber-watermark DRAF menunggu Setujui. Contoh ini memakai satu rekening tujuan: tiga dokumen draf — Form IASC, surat pengaduan bank, dan aduan CekRekening.` | `/landing/assets/03-review.webp` (1200×1833) + crop `/landing/assets/03-review-docs.webp` (680×1780) |
| **D — Ponsel** | **Ponsel 390×844.** `Tampilan ponsel 390×844: satu kolom, tombol Setujui menempel di bawah, dengan alasan tertulis saat belum aktif.` | `/landing/assets/04-review-ponsel-atas.webp` (780×2300) |
| **E — Terkirim** | **Terkirim.** `Setelah Setujui lalu Kirim ke bank: dokumen final, ringkasan tiga poin siap salin, dan pengingat follow-up terjadwal.` | `/landing/assets/05-terkirim.webp` (1200×1359) |

- **Crop Gerbang 1 (section Dua gerbang, bukan di ProductTour):** `/landing/assets/03-review-field.webp` (830×1030) dan `/landing/assets/03-review-ktp.webp` (620×330). Caption figure: `Data sintetis` + `Baris field dengan keyakinan dan chip sumber bukti; di bawahnya pratinjau KTP diblur dengan labelnya.`
- **Catatan QA (`small`):** `Catatan QA, 20 Des 2026: 10/10 kriteria cakupan T01–T10 terverifikasi lewat smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027. 0 dokumen keluar tanpa Setujui.`
- **CTA penutup section:** `Mulai buat laporan` (ikon `ArrowRight`, → `/ruang-insiden`)
- **Tanpa lightbox:** semua gambar tampil langsung di halaman; caption (`figcaption`) selalu tampil di bawah figure. Teks lengkap alt ada di §14.

**Varian ponsel:** caption tetap di bawah figure; grid tour menumpuk satu kolom: A → B → C (review + crop dokumen) → D (crop atas ponsel) → E.

---

## 9. 06 · Privasi & etika

- **Eyebrow:** `Privasi & etika`
- **H2:** `Data Anda tinggal 24 jam. Sesudah itu, tidak ada.`
- **Lead:** `Bukti penipuan berisi hal paling pribadi: nama, nomor rekening, potongan KTP. BELA dirancang menyimpan sesedikit mungkin, sesingkat mungkin.`

### Kolom kiri — `Yang BELA lakukan` (ikon `CircleCheck` per baris, `--primary`)

1. `Consent eksplisit sebelum unggah pertama. Kotaknya tidak tercentang secara default.`
2. `Bukti disimpan di ruang privat dan hanya dipakai untuk merakit laporan Anda.`
3. `Hapus otomatis 24 jam. Tombol Hapus insiden sekarang tersedia kapan pun.`
4. `KTP diblur di semua layar review dan tidak dilampirkan otomatis.`
5. `Tanpa login. Tanpa data pribadi di tautan maupun log.`
6. `Demo publik memakai data sintetis berlabel. Tidak ada data pribadi asli.`

### Kolom kanan — `Yang tidak BELA lakukan` (ikon `Minus` per baris, `--muted`)

1. `Tidak mengirim atau mengisi formulir otomatis ke IASC, CekRekening, atau portal mana pun.`
2. `Tidak mengirim email ke bank tanpa Setujui, lalu tanpa Kirim ke bank.`
3. `Tidak menjanjikan dana kembali atau hasil tertentu.`
4. `Tidak mengklaim afiliasi dengan IASC, OJK, atau bank mana pun.`
5. `Bukan pengganti kuasa hukum. Semua keluaran adalah draft untuk diperiksa sebelum lapor.`
6. `Temuan pemeriksaan adalah indikasi, bukan putusan hukum.`

**Catatan penutup (`small`):**

`Setelah 24 jam, bukti dan data insiden dihapus otomatis. Jejak audit yang tersisa hanya metadata tanpa gambar atau bukti mentah. Dokumen yang sudah Anda unduh tetap milik Anda.`

**Varian ponsel:** dua daftar bertumpuk — `Yang BELA lakukan` dulu, lalu `Yang tidak BELA lakukan`.

---

## 10. 07 · FAQ

- **Eyebrow:** `FAQ`
- **H2:** `Pertanyaan yang wajar ditanyakan.`
- **Lead (opsional, boleh dihapus):** `Jawaban singkat, tanpa diputar-putar.`

Gunakan `<details><summary>` native. Ikon `Plus` di kanan `summary` (berputar 45° saat terbuka). Semua jawaban ada di DOM.

**1. `Apakah BELA menjamin dana kembali?`**
`Tidak. BELA mempercepat dan melengkapi laporan, bukan mengembalikan uang. BELA tidak menjanjikan hasil apa pun.`

**2. `Apakah BELA terhubung ke IASC, OJK, atau bank?`**
`Tidak. BELA tidak tersambung ke IASC, OJK, atau bank mana pun dan tidak mengisi portal mana pun secara otomatis. Berkas disiapkan siap kirim; tautan ke formulir IASC dan kanal CekRekening disertakan untuk Anda kirim sendiri.`

**3. `Apakah dokumen langsung terkirim dari BELA?`**
`Tidak. Sebelum Anda menekan Setujui, yang ada hanya draf ber-watermark DRAF — BELUM DISETUJUI. Setujui mengunci berkas; pengiriman ke email bank tetap aksi kedua yang eksplisit, yaitu Kirim ke bank.`

**4. `Apakah BELA memberi nasihat hukum?`**
`Tidak. Semua keluaran adalah draft untuk diperiksa sebelum lapor. BELA bukan pengganti kuasa hukum dan tidak memberi nasihat hukum.`

**5. `Berapa lama data saya disimpan? Apakah saya perlu akun?`**
`24 jam, lalu dihapus otomatis. Anda juga bisa menghapus insiden seketika kapan pun. Tidak ada akun atau kata sandi: setiap insiden diakses lewat tautan acak yang tidak bisa ditebak.`

**6. `Apakah BELA memakai AI? Jujur saja.`**
`Ya. Tapi jujur soal batasnya: di demo publik, screenshot dan dokumen dibaca dari transkrip sintetis (mode mock_vision), bukan model vision live. Adapter model vision sudah ada, tetapi belum diuji ke layanan produksi. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik, dan setiap field tetap menampilkan sumber serta tingkat keyakinan untuk Anda periksa. Jangan unggah bukti asli ke demo.`

**7. `Untuk kasus apa saja BELA bisa dipakai?`**
`Fokus saat ini penipuan belanja online, satu insiden untuk satu pelapor, dalam Bahasa Indonesia. Batasnya: 20 gambar per kasus, 10 MB per berkas, PDF maksimal 10 halaman. Belum untuk semua jenis penipuan.`

---

## 11. CTA akhir

- **Eyebrow:** `Mulai`
- **H2:** `Bukti Anda sudah ada. Mari jadi berkas.`
- **Isi:** `Buka ruang insiden di browser ini. Tanpa login, tanpa formulir panjang. Pilih Coba dengan data demo sintetis kalau ingin melihat alurnya lebih dulu.`
- **Tombol primer:** `Mulai buat laporan` (ikon `ArrowRight`, → `/ruang-insiden`)
- **Tombol sekunder:** `Tonton video` (ikon `Play`, membuka dialog video)
- **Tautan tersier:** `Baca proposal teknis (PDF, 9 halaman)` (ikon `FileText`)
- **Microcopy:** `Data demo sintetis berlabel · sesi terhapus otomatis dalam 24 jam · tidak ada yang dikirim tanpa Setujui dan Kirim ke bank.`

---

## 12. Footer

- **Logo:** lockup `BELA.` — `/landing/brand/bela-logo-primary.svg`, `alt="BELA"`, tinggi 30px (lebar 123px), `loading="lazy"`, margin-bottom ≥ 14px (clear space X/2)
- **Tagline di bawah logo:** `Agen tanggap darurat penipuan belanja online`

**Kolom `Produk`**
- `Cara kerja` (`#cara-kerja`)
- `Dua gerbang` (`#dua-gerbang`)
- `Tiga dokumen` (`#tiga-dokumen`)
- `Privasi` (`#privasi`)
- `FAQ` (`#faq`)

**Kolom `Coba`**
- `Mulai buat laporan` (→ `/ruang-insiden`)
- `Video demo · 151 detik, takarir Indonesia` (membuka dialog video)
- `Proposal teknis · PDF, 9 halaman` (PDF)

**Kolom `Tentang & lisensi`**
- `Tim BELA · Tech League 2026`
- `Kode: lisensi MIT`
- `Ikon: Lucide (ISC)`
- `Font: Plus Jakarta Sans (OFL)`

**Bar disclaimer (lebar penuh, `body-strong` / `--ink-2`):**
`Semua dokumen adalah draft untuk diperiksa sebelum lapor. BELA mempercepat dan melengkapi laporan — berkas siap kirim, Anda yang mengirim. Tidak ada janji hasil.`

**Baris data (`small`, `--muted`):**
`Data demo sintetis berlabel. Tidak ada data pribadi asli. Demo publik direncanakan hidup sampai 19 Jan 2027.`

**Copyright:**
`© 2026 Tim BELA.`

---

## 13. Dialog video (CTA sekunder)

- **Judul dialog (`aria-labelledby`):** `Demo BELA · alur lengkap dalam 151 detik`
- **Caption di bawah player:** `Rekaman satu kali jalan tanpa potongan (server lokal mode demo/fixture/sandbox, build main yang sama; URL publik tampil di penutup): consent, dua bukti sintetis case-03, dua pertanyaan balik, enam langkah agen, koreksi Gerbang 1, tiga dokumen draf, Setujui, Kirim ke bank, layar terkirim, follow-up. Tanpa audio; takarir Bahasa Indonesia terbakar.`
  - **Catatan implementasi 21 Des 2026:** judul dialog, caption, ringkasan, catatan dialog, dan footer sudah disinkronkan di kode (`VideoDialogButton.tsx`, `src/lib/landing/content.ts`, `SiteFooter.tsx`) mengikuti take final 151 dtk (lihat catatan sinkronisasi Wave 3b).
- **Ringkasan isi video (`Yang terlihat di video:` sebagai `<ol>`):**
  1. `Consent dicentang, lalu dua bukti sintetis (screenshot chat + bukti transfer case-03) diunggah. Timer mulai saat bukti pertama diterima.`
  2. `Enam langkah agen berjalan di timeline, termasuk dua pertanyaan balik identitas pelapor dan jawabannya.`
  3. `Gerbang 1: satu field nominal dikoreksi; dokumen dirakit ulang.`
  4. `Gerbang 2: Setujui mengunci berkas. Kirim ke bank adalah aksi kedua. Status menjadi terkirim.`
- **Tombol tutup:** `Tutup` (ikon `X`)
- **Fallback bila video gagal dimuat:** `Video belum bisa dimuat. Buka berkas video langsung.` (tautan unduh)
- **Catatan:** `Video dengan takarir Bahasa Indonesia (tanpa audio). Semua data sintetis.`

---

## 14. Alt text & label aksesibilitas

**Alt gambar (disinkronkan dengan implementasi final — persis sama dengan atribut `alt` di kode)**

- **Gerbang 1 — field** (`GatesSection.tsx`, `/landing/assets/03-review-field.webp`): `Potongan layar review: baris field dengan keyakinan 92% Sedang dan sumber bukti Teks chat · 18 Des 2026 13:10.`
- **Gerbang 1 — KTP** (`GatesSection.tsx`, `/landing/assets/03-review-ktp.webp`): `Potongan layar review: pratinjau KTP diblur dengan label KTP diblur — hanya field yang perlu masuk berkas.`
- **A — Mulai & unggah** (`ProductTour.tsx`, `01-mulai.webp`): `Tangkapan layar halaman mulai BELA: judul "Mulai dari bukti yang Anda punya", tiga contoh bukti, area unggah, dan blok privasi.`
- **B — Enam langkah** (`ProductTour.tsx`, `02-langkah.webp`): `Tangkapan layar ruang insiden BELA saat agen bekerja: timeline enam langkah dengan status memeriksa.`
- **C — Layar review** (`ProductTour.tsx`, `03-review.webp`): `Tangkapan layar layar review BELA di desktop: panel data laporan dengan tingkat keyakinan, bukti KTP yang diblur, dan tombol Setujui.`
- **C-docs — Panel dokumen** (`ProductTour.tsx`, `03-review-docs.webp`): `Potongan layar review: panel dokumen dengan ringkasan tiga poin, tautan pratinjau, dan tombol Salin ke WhatsApp, berlabel Draft siap unggah — belum dikirim.`
- **D — Ponsel** (`ProductTour.tsx`, `04-review-ponsel-atas.webp`): `Tangkapan layar tampilan ponsel 390×844 layar review BELA: satu kolom, blok KTP diblur, dan field laporan.`
- **E — Terkirim** (`ProductTour.tsx`, `05-terkirim.webp`): `Tangkapan layar layar terkirim BELA: status Terkirim, dokumen final siap unduh, ringkasan tiga poin, dan jadwal follow-up.`
- **Logo** (nav, footer, pita): `alt="BELA"` (lihat label ARIA di bawah). Favicon tidak butuh teks alternatif.
- Catatan QA: kedelapan alt di atas sudah deskriptif dan sesuai isi gambar — tidak ada usulan perubahan ke kode.

**Alt/ARIA diagram**

- **Golden window** (`ProblemSection.tsx`, `role="img"` pada track): `Diagram garis waktu 12 jam sejak transfer. Segmen jendela emas 30–60 menit ditandai di bagian paling awal dan diperlebar agar terbaca; bagian lain mewakili sisa waktu hingga 12 jam.` (Label visual "Jendela emas · 30–60 menit" dan "12 jam" memakai `aria-hidden="true"`; caption di bawah figure terbaca.)
- **Strip alur Gerbang 2** (`GatesSection.tsx`): `<ol aria-label="Alur tiga keadaan Gerbang 2">`; isi tiap keadaan (chip status, teks pendamping, tombol visual) dan label panah ("Anda menekan Setujui", "Anda menekan Kirim ke bank") adalah teks nyata di DOM — bukan alt gambar.

**Label ARIA / `sr-only` (implementasi final)**

- Logo: `<img src="/landing/brand/bela-logo-primary.svg" alt="BELA" width={106} height={26} decoding="async">` di `SiteHeader` (24px/98×24 via CSS di ponsel), `width={123} height={30}` + `loading="lazy"` di `SiteFooter`; `StopBand` memakai `/landing/brand/bela-logo-white.svg` (`alt="BELA"`, `width={123} height={30}`, `loading="lazy"`).
- Skip link: `Lewati ke konten utama`; landmark: `header`, `nav aria-label="Navigasi utama"`, `main id="konten-utama"`, `footer`.
- Hero: `<section aria-labelledby="hero-title">` menunjuk ke H1 "Bukti jadi berkas" (titik akhir `aria-hidden="true"`); strip fakta `<dl aria-label="Fakta singkat BELA">`.
- Kartu demo (`GateDemo`): `<section aria-labelledby={titleId}>` dengan `<h2 id={titleId} class="sr-only">Simulasi Gerbang 2 dengan data sintetis: contoh alur Setujui dan Kirim ke bank.</h2>`; eyebrow terlihat `aria-hidden="true"`; tombol aktif memakai `aria-describedby` ke `<p id={helperId}>` berisi teks bantuan state aktif (kosong di state `terkirim`); lembar dokumen `role="group"` dengan `aria-label` "Contoh dokumen Form IASC berstatus draf" → "…berstatus final terkunci"; daftar dokumen `<ul aria-label="Contoh daftar tiga dokumen">`; semua kontrol di dalam `<fieldset disabled>` sampai hidrasi; teks tanpa-JS `role="note"`; pengumuman state lewat `<p class="sr-only" role="status" aria-live="polite" aria-atomic="true">`; stempel DRAF/FINAL dan baris hash memakai `aria-hidden` saat tidak aktif.
- Timer: `<p role="timer" aria-live="off" aria-label="Contoh timer: 3 menit 12 detik. Berhenti saat tiga dokumen siap.">`.
- Rail langkah (`StepsProgress`): slot rail `aria-hidden="true"` + `aria-live="off"` (duplikat visual); label chip: `Enam langkah agen` (statis), `Memeriksa…` (desktop), `Langkah N dari 6 · <judul>` (desktop saat langkah aktif), caption `Status insiden: memeriksa`; daftar langkah `<ol class="lp-steps">`; tiap `<article>` langkah memakai `aria-label="Langkah NN: <judul>"`; langkah aktif di desktop diberi `aria-current="step"` lewat IntersectionObserver (tidak ada di ponsel/reduced-motion).
- Pita Berhenti: logo putih `alt="BELA"`; `<section aria-labelledby="stop-title">` dengan `<h2 id="stop-title">Berhenti untuk manusia</h2>` (titik akhir `aria-hidden="true"`); chip status teks nyata.
- FAQ: `<details><summary>` native berisi teks pertanyaan; ikon `Plus` `aria-hidden="true"`.
- Dialog video (`VideoDialogButton`): `<dialog>` native dengan `showModal()`, `aria-labelledby` ke judul `Demo BELA · alur lengkap dalam 151 detik`, `aria-modal="true"` (sudah terpasang di `VideoDialogButton.tsx`), pemicu memakai `aria-haspopup="dialog"`, tombol tutup berlabel `aria-label="Tutup dialog video"`, fokus awal di tombol `Tutup`; `Esc`/tombol tutup/klik backdrop menutup dan fokus kembali ke pemicu; `preload="none"` dan video baru dibuat saat dialog dibuka.
- Ikon dekoratif memakai `aria-hidden="true"` (Lucide di React tidak membutuhkan `focusable="false"`).

---

## 15. Varian mobile (ringkas — teks yang berubah/tersembunyi)

| Tempat | Desktop | Ponsel (≤ 767px) |
|---|---|---|
| Nav | logo 26px + 4 tautan + `Buka demo live` | logo 24px + `Buka demo live` saja |
| H1 | `Bukti jadi berkas.` satu baris | boleh 2 baris: `Bukti jadi` / `berkas.` |
| CTA hero | primer + sekunder berdampingan; tersier di bawah | ketiga tombol full-width; primer & sekunder tinggi ≥ 48px |
| GateDemo | kartu 5 kolom di kanan hero; sheet & daftar dokumen berdampingan | kartu full-width di bawah microcopy; meta sheet bertumpuk (label di atas nilai); tombol full-width |
| Strip fakta | 4 kolom | grid 2×2 |
| Masalah | heading sticky kiri, stat kanan | bertumpuk; diagram lebar penuh, label di bawah bar |
| Cara kerja | rail sticky kiri + 6 langkah kanan | rail statis `Enam langkah agen`; 6 langkah bertumpuk; semua node terlihat |
| Pita Berhenti | H2 56–72px | H2 32–40px; padding 64px |
| Dua gerbang | callout di samping/atas figure | callout sebagai daftar bernomor di bawah figure; strip alur vertikal |
| Tiga dokumen | 3 kolom | 1 kolom bertumpuk; jarak 12px |
| Bukti produk | grid tour: pasangan A/B, C lebar + crop dokumen, baris ponsel D + E | grid menumpuk satu kolom: A → B → C → D (crop atas ponsel) → E; caption di bawah figure; tanpa lightbox |
| Privasi | 2 kolom berdampingan | 2 daftar bertumpuk |
| FAQ | 7 kolom lebar | full-width; `summary` min 48px |
| CTA akhir | 3 tombol sebaris | 3 tombol full-width bertumpuk |
| Footer | 4 kolom, logo 30px | bertumpuk, logo 30px + jarak ≥ 14px ke tagline |

**Teks yang tidak boleh dipendekkan di ponsel:** H1, lead hero, helper GateDemo, kalimat "Setujui tidak mengirim otomatis.", butir privasi, jawaban FAQ (semua tetap utuh).

---

## 16. Word budget

Aturan umum: **satu layar 1440×900 memuat ≤ 70 kata teks pemasaran** (di luar label UI demo dan screenshot). Paragraf maksimal 2 kalimat; tidak ada paragraf > 36 kata; judul section ≤ 12 kata; eyebrow ≤ 4 kata. Teks di atas lipatan (hero kiri): 61 kata.

| Bagian | Anggaran (maks kata) |
|---|---:|
| Nav | 8 |
| Hero kiri (eyebrow, H1, lead, CTA, microcopy) | 65 |
| GateDemo (semua label UI) | 95 |
| Strip fakta | 26 |
| 01 Masalah (termasuk stat, figure, footnote) | 185 |
| Interlude | 12 |
| 02 Cara kerja (intro + 6 langkah + panggung Berhenti + rail) | 340 |
| 03 Dua gerbang | 235 |
| 04 Tiga dokumen | 180 |
| 05 Bukti produk | 195 |
| 06 Privasi & etika | 200 |
| 07 FAQ | 295 |
| CTA akhir | 65 |
| Footer | 70 |
| Dialog video | 80 |
| **Total (dengan UI & footer)** | **≈ 2.050 (target aktual ≤ 1.850)** |

Catatan: angka di tabel adalah **anggaran maksimum**, bukan hasil ukur. Jika perlu memangkas, potong dulu lead opsional FAQ, caption figure B/E, dan baris catatan QA; **jangan** memotong butir privasi, "Setujui tidak mengirim otomatis", atau kalimat batas di FAQ. Ukur ulang jumlah kata atas §1–§13 (dan DOM setelah dibangun) sebelum rilis.

---

## 17. Audit klaim & daftar larangan

**Tidak boleh muncul sebagai klaim (regex QA repo `tests/qa-static.test.mjs` + DESIGN §7.2 / RUBRIC-AUDIT §4):**

- Klaim uang kembali / "mengembalikan uang" / "uang kembali" / "refund" / "dana dipulihkan" — satu-satunya kemunculan yang diizinkan: kalimat penyangkalan `bukan mengembalikan uang` di FAQ 1 (dahului kata "bukan").
- Klaim koneksi: "tersambung ke IASC" (hanya boleh dengan "tidak " tepat sebelumnya, seperti FAQ 2), "terintegrasi dengan IASC".
- "menggantikan kuasa hukum" — jangan ditulis sama sekali; pakai `bukan pengganti kuasa hukum`.
- `auto-submit` / `auto submit` — jangan ditulis di UI; pakai "pengisian otomatis" / "mengisi portal secara otomatis".
- `100% akurat` / `100% berhasil`, "dijamin", "pasti kembali", "pasti deteksi", "tanpa kesalahan".
- Kata "resmi" untuk menggambarkan BELA, dokumen, atau afiliasi — tulis `kanal CekRekening`, `formulir IASC`, `prosedur bank`.
- Buzzword: "AI-powered", "revolusi", "seamless", "next-gen", "game-changer", "supercharge", "solver cerdas".
- Emoji, huruf kapital semua untuk judul/teriakan, tanda seru beruntun, lorem ipsum, angka tanpa sumber, testimoni/logo palsu, persentase progres buatan.
- Klaim QA: jangan menulis klaim 10/10 latihan lulus tanpa kaveat sampai 10 putaran penuh dijalankan dan buktinya tersimpan; gunakan `10/10 kriteria cakupan T01–T10 terverifikasi lewat smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027` (J-12/LEAD-02).
- Atribusi angka: jangan memakai atribusi OJK untuk `Rp104,3 T`/`112%` dan jangan memakai label "memo keputusan tim" sebagai sumber angka; ikuti pemetaan GASA/IASC-OJK/Satgas PASTI OJK di §3 (J-05).
- Logo atau identitas bank/institusi nyata; nama bank hanya boleh sebagai data sintetis berlabel dan termask (mis. `BCA 8830••••429`) tanpa logo atau klaim afiliasi; data pribadi asli; nomor rekening lengkap sintetis tanpa tanda termask (`••••`) di luar lembar yang memang butuh.
- Logo BELA hanya dari aset `public/landing/brand/`; jangan menambah simbol (perisai, centang, kunci, gelembung chat) atau menggantinya dengan ikon Lucide; jangan mengetik ulang wordmark dengan font/teks CSS.

**Frasa pengganti yang aman (pakai persis):**

- `BELA mempercepat dan melengkapi laporan.`
- `Berkas siap kirim, Anda yang mengirim.`
- `Ini draft untuk diperiksa sebelum lapor.`
- `Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil.`
- `Temuan pemeriksaan adalah indikasi, bukan putusan hukum.`

---

## 18. Sumber & hal yang perlu dikonfirmasi sebelum tayang

1. **Sumber angka masalah — DIPUTUSKAN (audit J-05, 21 Des 2026):** `Rp104,3 T` dan kenaikan `112%` → GASA *State of Scams in Indonesia 2026* (rilis 17 Nov 2026; Bisnis.com/Katadata/Liputan6) — **bukan OJK**; `80%` korban baru melapor ke IASC setelah 12 jam → IASC/OJK via Kontan, 17 Nov 2026; `3%` korban melapor ke otoritas dan `12%` pelapor yang akhirnya menerima uang kembali → GASA 2026 (memo hlm. 3/8); `30–60 menit` jendela emas → kutipan Kepala Sekretariat Satgas PASTI OJK via Kontan, 17 Nov 2026; `135 ribu laporan / Rp1,39 T` bila ditampilkan → IASC per 31 Okt 2026 via Radar Banyumas, 14 Des 2026 (tidak dipakai di landing saat ini). Daftar sumber primer ringkas ada di §3. Atribusi lama (OJK untuk kerugian nasional dan "memo keputusan tim" sebagai sumber angka) dihapus.
2. **Angka produk & klaim QA (audit J-12/LEAD-02):** `< 5 menit` selalu disebut sebagai **target** ("target dari unggah ke tiga dokumen siap"). Klaim QA di landing memakai rumusan akurat: `10/10 kriteria cakupan T01–T10 terverifikasi lewat smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027` — jangan menulis klaim 10/10 latihan lulus tanpa kaveat sampai 10 putaran penuh dijalankan dan buktinya tersimpan. `0 dokumen keluar tanpa Setujui` tetap dipakai (lulus QA 20 Des 2026).
3. **Contoh di GateDemo & figure Gerbang 1:** `03:12`, `04:05`, `sha256 9f2c…c41e`, `Rina W.`, `toko-style-id`, `Rp18.500.000`, `BCA 8830••••429`, `Budi S.`, serta keyakinan `92% (Sedang)` di crop field semuanya contoh/sintetis berlabel; timer dan keyakinan adalah tampilan contoh, bukan statistik produk.
4. **Video:** `docs/assets/BELA-demo-720p.mp4` berdurasi **151,367 detik (2:31)**, 1280×720, 30 fps, tanpa audio dengan **takarir Bahasa Indonesia terbakar** (29 caption), satu take (README §1, DELIVERABLES; F-QA-07 ditutup 21 Des 2026). Take final direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup — jangan menulis "direkam dari URL publik". Jika video diganti, perbarui angka `151 detik` di CTA, footer, dan dialog.
5. **Proposal:** `docs/BELA-Proposal-Teknis.pdf` 9 halaman versi MTD owner (DELIVERABLES). Jika berubah, perbarui `9 halaman`.
6. **Uptime:** `Demo publik direncanakan hidup sampai 19 Jan 2027` — sesuai target README §7, belum klaim selesai.
7. **Repo sudah publik** (https://github.com/mozatech-dev/bela, 21 Des 2026, CI hijau): landing tetap menyajikan PDF/video lewat `/landing/...` (lihat CONCEPT §9).
8. **Logo:** Arah B (`B.` Berkas + wordmark `BELA.` + titik akhir teal) oleh BELA Brand Designer sudah disetujui; aset final di `public/landing/brand/`, aturan pakai di CONCEPT §4.7. Copy tidak berubah karena logo tidak memuat teks selain nama `BELA`; jangan mengetik ulang wordmark sebagai teks.
9. **Sinkronisasi pasca-QA final (20 Des 2026):** F-01 keyakinan contoh `92%`, caption Figure C satu rekening tujuan/tiga dokumen draf, label meta description `135 karakter`; F-02 OG image alt sesuai `layout.tsx`; F-03 alt gambar & diagram disamakan dengan `GatesSection.tsx`, `ProductTour.tsx`, `ProblemSection.tsx`; F-04/F-05 `aria-modal="true"` pada dialog video dan `<fieldset disabled>` + `aria-describedby` pada `GateDemo` sudah terverifikasi ada di kode final; catatan `aria-labelledby` versi lama sudah dihapus/diganti sesuai implementasi final.
10. **FAQ AI — DIPUTUSKAN (audit L3-13, 21 Des 2026):** jawaban FAQ 6 diganti agar jujur soal demo publik (`mock_vision`/transkrip sintetis, adapter live belum diuji ke produksi). String final di §10 FAQ 6; Landing Engineer memperbarui `FAQS[5].answer` di `src/lib/landing/content.ts` (JSON-LD FAQ mengikuti otomatis).
11. **String final untuk Landing Engineer:** tabel target file & string lama → baru ada di §19. Landing Engineer yang mengubah kode; Art Director tidak mengedit komponen/aset.


---

## 19. Perubahan untuk Landing Engineer (audit 21 Des 2026 — J-05, J-12/LEAD-02, L3-13)

Art Director tidak mengedit kode/aset. Landing Engineer menerapkan string final berikut di komponen landing, lalu menjalankan ulang build + QA:

| Target | String lama (di kode) | String final siap pakai |
|---|---|---|
| `src/lib/landing/content.ts` — `STATS[0]` | `value: "Rp104,3 T"`, `text: "kerugian penipuan digital nasional dalam setahun."`, `source: atribusi OJK (lama; ganti)` | `value: "Rp104,3 T"`; `text: "kerugian penipuan digital nasional dalam setahun, naik 112% dari 2025."`; `source: "(GASA 2026)"` |
| `src/lib/landing/content.ts` — `STATS[1]` | `value: "80%"`, `text: "korban baru melapor ke IASC setelah 12 jam."`, `source: "(memo keputusan tim, 2026)"` | `value: "80%"`; `text: "korban baru melapor ke IASC setelah 12 jam."`; `source: "(IASC/OJK via Kontan, 17 Nov 2026)"` |
| `src/lib/landing/content.ts` — `STATS[2]` | `value: "3%"`, `text: "pelapor yang akhirnya melapor ke otoritas."`, `source: "(memo keputusan tim, 2026)"` | `value: "3%"`; `text: "korban yang melapor ke otoritas."`; `source: "(GASA 2026)"` |
| `src/lib/landing/content.ts` — `STATS[3]` | `value: "12%"`, `text: "pelapor yang akhirnya menerima uang kembali."`, `source: "(memo keputusan tim, 2026)"` | `value: "12%"`; `text: "pelapor yang akhirnya menerima uang kembali."`; `source: "(GASA 2026)"` |
| `src/lib/landing/content.ts` — `STATS[4]` | `value: "30–60 menit"`, `text: "jendela emas: waktu uang berpindah setelah transfer."`, `source: "(memo keputusan tim, 2026)"` | `value: "30–60 menit"`; `text: "jendela emas: waktu uang berpindah setelah transfer."`; `source: "(Satgas PASTI OJK via Kontan, 17 Nov 2026)"` |
| `src/components/landing/ProblemSection.tsx` — footnote | Footnote lama: sumber OJK untuk kerugian nasional; angka lain merujuk memo keputusan tim BELA dan README. | `Sumber: GASA State of Scams in Indonesia 2026 (rilis 17 Nov 2026; Bisnis.com, Katadata, Liputan6) untuk Rp104,3 T, 112%, 3%, dan 12%; IASC/OJK via Kontan (17 Nov 2026) untuk 80%; Satgas PASTI OJK via Kontan (17 Nov 2026) untuk 30–60 menit.` |
| `src/components/landing/ProductTour.tsx` — catatan QA | Catatan QA lama (`ProductTour.tsx:136`): klaim 10/10 lulus di URL publik tanpa kaveat 10 putaran penuh. | `Catatan QA, 20 Des 2026: 10/10 kriteria cakupan T01–T10 terverifikasi lewat smoke/API/UI di URL publik; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027. 0 dokumen keluar tanpa Setujui.` |
| `src/lib/landing/content.ts` — `FAQS[5].answer` (FAQ "Apakah BELA memakai AI? Jujur saja.") | `Ya. Agen membaca screenshot dan dokumen dengan model vision, lalu nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik. Setiap field menampilkan sumber dan tingkat keyakinan untuk Anda periksa. Di demo publik, sebagian alat berjalan dengan data sintetis — jangan unggah bukti asli ke demo.` | `Ya. Tapi jujur soal batasnya: di demo publik, screenshot dan dokumen dibaca dari transkrip sintetis (mode mock_vision), bukan model vision live. Adapter model vision sudah ada, tetapi belum diuji ke layanan produksi. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik, dan setiap field tetap menampilkan sumber serta tingkat keyakinan untuk Anda periksa. Jangan unggah bukti asli ke demo.` |

Catatan implementasi:
- `STATS` dirender di `ProblemSection.tsx` sebagai `<dt>{stat.text} <span>{stat.source}</span></dt>`; pastikan tanda kurung sumber tetap tampil dan `tabular-nums` tidak berubah.
- `FAQS` juga menjadi sumber `JSON_LD_FAQ` di `src/app/page.tsx`; setelah `FAQS[5].answer` diubah, JSON-LD FAQ ikut otomatis — cek output halaman tetap sinkron.
- Setelah perubahan, jalankan ulang `npm run lint`, `npm run build`, QA statis, dan grep sumber: tidak boleh ada atribusi OJK untuk `Rp104,3 T`/`112%`, tidak boleh ada klaim 10/10 lulus tanpa kaveat 10 putaran penuh, dan tidak boleh ada `model vision` tanpa kaveat demo.
- Teks privasi/FAQ lain yang menyebut `IASC, OJK, atau bank` (klaim tidak terhubung) tidak perlu diubah.
