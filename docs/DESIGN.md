# DESIGN, Aturan Taste & Disiplin Hallmark BELA

Sprint 0 · Gerbang G1 · 21 Des 2026 · Pemilik: **BELA Frontend** · Gate review: Vibe coder.

Dokumen ini adalah **acuan proyek** untuk semua permukaan yang dilihat orang: UI ruang insiden, poster 4:5, proposal, video, dan dokumen demo. Semua aturan berlaku sama untuk kontribusi bot mana pun.

Kata kunci yang dipakai di dokumen ini: **Hallmark** = standar rasa dan disiplin BELA. Bukan gaya dekoratif, melainkan urutan prioritas: benar dulu, jelas kedua, rapi ketiga, indah terakhir.

---

## 0. Prinsip Hallmark (urutan prioritas, tidak bisa ditukar)

1. **Struktur sebelum dekorasi.** Kalau hierarki, isi, dan state belum benar, jangan menambah warna, animasi, atau ornamen.
2. **Satu layar, satu aksi utama.** Tombol primer paling menonjol hanya satu per layar/panel (mis. `Setujui` di layar review; `Unggah` di ruang kosong; `Kirim jawaban` di kartu pertanyaan).
3. **Tenang dan tepercaya.** Korban sampai di BELA saat panik. UI menurunkan beban kognitif: bahasa awam, langkah berikutnya selalu terlihat, tidak ada alarm palsu, tidak ada tekanan waktu buatan.
4. **Jujur secara visual.** Tidak ada hasil palsu, tidak ada grafik hias, tidak ada persentase buatan, tidak ada sukses yang belum terjadi. Error terlihat jelas, sama jelasnya dengan sukses.
5. **Konsisten tanpa pengecualian.** Token, komponen, dan copy dipakai ulang. Variasi visual hanya untuk perbedaan makna.
6. **Sisanya cuma hiasan, buang.** Kalau elemen tidak membantu keputusan atau kepercayaan, hapus.
7. **Aksesibel sejak awal.** Kontras, keyboard, fokus, label, dan reduced-motion bukan tambahan di akhir.
8. **Bukti visual, bukan klaim.** Setiap perubahan UI diverifikasi dengan tangkapan layar, axe, keyboard, dan reduced-motion sebelum di-review (lihat §9).

---

## 1. Token warna

Hanya token di bawah ini yang boleh dipakai. Nilai kontras **sudah dihitung** dengan rumus WCAG 2.x (rasio terhadap latar pasangannya) dan wajib dicek ulang bila token diubah.

### 1.1 Dasar

| Token | Hex | Pakai untuk | Kontras terverifikasi |
|---|---|---|---|
| `--bg` | `#F7F6F3` | Latar halaman (kertas hangat) |, |
| `--surface` | `#FFFFFF` | Kartu, panel, input, dialog |, |
| `--ink` | `#1A1D21` | Teks utama, judul, nilai field | 15,65:1 di `--bg` · 16,91:1 di `--surface` |
| `--ink-2` | `#3F4650` | Teks sekunder penting (kronologi, deskripsi) | 9,53:1 di `--surface` · 8,82:1 di `--bg` |
| `--muted` | `#55606C` | Label bantu, caption, metadata | 6,41:1 di `--surface` · 5,93:1 di `--bg` |
| `--placeholder` | `#5B6470` | Placeholder input, teks nonaktif | 6,00:1 di `--surface` · 4,99:1 di `#ECEAE4` |
| `--line` | `#E3E0DA` | Garis pemisah dekoratif (bukan satu-satunya penanda kontrol) |, |
| `--line-strong` | `#8A867C` | Batas input, checkbox, tombol sekunder (komponen UI) | 3,63:1 di `--surface` · 3,36:1 di `--bg` (≥ 3:1 non-teks) |
| `--disabled-bg` | `#ECEAE4` | Latar tombol/input nonaktif |, |

### 1.2 Aksi & umpan balik

| Token | Hex | Pakai untuk | Kontras terverifikasi |
|---|---|---|---|
| `--primary` | `#0B5563` | Tombol primer, tautan, fokus | Putih di atas primary **8,42:1**; primary di atas `--surface` **8,42:1**; di `--bg` **7,79:1** |
| `--primary-hover` | `#094450` | Hover/pressed tombol primer | Lebih gelap dari primary |
| `--primary-tint` | `#E3F2EF` | Latar chip/label terpilih netral | Primary di atasnya **7,30:1** |
| `--danger` | `#B42318` | Error, teks bahaya, tombol hapus | Di `--surface` **6,57:1** · di `#FDECEA` **5,75:1** |
| `--danger-tint` | `#FDECEA` | Latar banner error |, |
| `--success` | `#1B6B3A` | Status `terkirim`, konfirmasi sukses | Putih di atasnya **6,54:1** · di `--surface` **6,54:1** · di `#E7F4EC` **5,78:1** |
| `--success-tint` | `#E7F4EC` | Latar konfirmasi sukses |, |

### 1.3 Status insiden (hanya untuk 4 status; sekaligus ikon + teks)

| Status | Teks/ikon | Latar | Ikon Lucide |
|---|---|---|---|
| `menunggu` | `#7A5000` (di `#FDF3DC` **6,40:1**; di putih **7,06:1**) | `#FDF3DC` | `Clock` |
| `memeriksa` | `#1D4F91` (di `#E8F0FB` **7,09:1**; di putih **8,14:1**) | `#E8F0FB` | `LoaderCircle` |
| `disetujui` | `#0B5563` (di `#E3F2EF` **7,30:1**) | `#E3F2EF` | `ShieldCheck` |
| `terkirim` | `#1B6B3A` (di `#E7F4EC` **5,78:1**) | `#E7F4EC` | `Send` |

Aturan warna:

- Warna tidak pernah menjadi satu-satunya pembeda (WCAG 1.4.1): status selalu **ikon + teks**; error selalu teks + ikon `CircleAlert`.
- Satu aksen per layar. Warna status hanya muncul di chip status, item timeline terkait, dan temuan. Jangan mewarnai kartu penuh dengan warna status.
- Latar utama terang saja (belum ada tema gelap di scope sampai 6 Jan; jangan menambahkannya tanpa keputusan).
- Tidak ada gradien, tidak ada warna neon, tidak ada ungu-biru "AI". Warna baru = perubahan token + kontras dihitung ulang di PR.
- Tombol nonaktif: latar `--disabled-bg`, teks `--placeholder`, `aria-disabled="true"`/`disabled`, selalu disertai teks alasan di dekatnya.

---

## 2. Tipografi

- **Satu keluarga huruf sans:** `Plus Jakarta Sans` (via `next/font`, subset latin, `display: swap`), fallback `system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`. Tidak ada font dekoratif, tidak ada serif aksen, tidak ada campuran dua sans.
- **Bobot:** 400 (isi), 500 (label kecil/chip), 600 (subjudul, tombol), 700 (judul). Tidak ada 300 (terlalu tipis di layar kecil) dan tidak ada semua-tombol-bold.
- **Angka:** `font-variant-numeric: tabular-nums` untuk timer, nominal, rekening, tanggal, durasi, confidence.
- **Skala:**

| Token | Ukuran / line-height | Bobot | Pakai |
|---|---|---|---|
| `display` | 36 / 44 px | 700 | Judul halaman mulai/poster (bukan layar kerja) |
| `h1` | 28 / 36 px | 700 | Judul layar (satu per halaman), tracking -0.01em |
| `h2` | 20 / 28 px | 600 | Judul kelompok/panel |
| `h3` | 16 / 24 px | 600 | Judul kartu/bagian |
| `body` | 16 / 26 px | 400 | Teks isi, nilai field, jawaban |
| `body-strong` | 16 / 24 px | 600 | Nilai penting, tombol (14–16) |
| `small` | 14 / 22 px | 400/500 | Label bantu, metadata, teks tombol sekunder |
| `caption` | 12 / 18 px | 500 | Chip, badge, label field (tanpa huruf kapital semua kecuali singkatan) |

- **Batas lebar baca:** paragraf dan kronologi maksimal **68ch**; teks deskripsi tidak pernah membentang penuh di desktop.
- **Label field** 14px/500 `--ink-2`; nilai field 16px/400 `--ink`; nilai termask atau metadata 14px `--muted`.
- **Judul tidak berupa huruf kapital semua**; hanya badge pendek yang boleh kapital (maks. 2–3 kata).
- Tidak ada teks < 12px di UI; poster mengikuti skala sendiri di [`POSTER-CONCEPT.md`](POSTER-CONCEPT.md).

---

## 3. Grid, jarak, radius, elevasi

- **Satuan dasar 4px.** Skala jarak: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`. Semua margin, padding, dan gap memakai skala ini.
- **Breakpoint:** ponsel ≥ 360 (desain acuan 390×844), tablet ≥ 768, desktop ≥ 1024 (acuan 1440). Konten maksimal `1180px` dengan padding halaman `16px` (ponsel) / `24px` (tablet) / `32px` (desktop).
- **Layout ruang insiden desktop:** 12 kolom, gutter 24px; kolom utama 8 kolom (timeline, bukti, field), panel samping 4 kolom (340px sticky: ringkasan/dokumen/gerbang). Layar review memakai pola yang sama dengan action bar sticky.
- **Radius:** `4px` chip/badge · `8px` input, tombol, kartu · `12px` dialog, panel besar. Tidak ada radius > 12px; tidak ada kartu di dalam kartu; tidak ada bentuk pil untuk tombol biasa.
- **Elevasi:** permukaan memakai **garis 1px `--line`** di atas `--bg`/`--surface` terlebih dahulu. Bayangan hanya untuk elemen mengambang (dialog, dropdown, action bar sticky): `0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.08)`. Tidak ada bayangan tebal, tidak ada glassmorphism/backdrop-blur, tidak ada neumorphism.
- **Kepadatan:** ruang lega di sekitar aksi utama; jarak antar-field 16–20px; jarak antar-kelompok 32px; tinggi baris sentuh ≥ 44px di ponsel.

---

## 4. Ikonografi

- **Hanya Lucide** (`lucide-react`). Dilarang ikon lain, SVG buatan tangan yang tidak perlu, gambar stok ikon, atau karakter emoji sebagai ikon.
- **Ukuran:** 16px inline di teks/label · 20px di tombol dan input · 24px di header/kartu kosong. `strokeWidth` 1.75 (20/24px) dan 2 (16px). Warna mengikuti `currentColor`.
- **Semiotika tetap** (pakai nama Lucide ini secara konsisten):

| Makna | Ikon |
|---|---|
| Unggah bukti | `Upload` |
| Screenshot chat | `MessageSquare` |
| Bukti transfer | `ReceiptText` / `ArrowLeftRight` (pilih satu, `ArrowLeftRight`) |
| Mutasi rekening | `Landmark` |
| Tautan | `Link` |
| KTP / identitas | `IdCard` |
| Pertanyaan agen | `CircleHelp` |
| Tanggal/jam | `CalendarClock` |
| Timer | `Timer` |
| Keyakinan / confidence | `Gauge` (atau label angka tanpa ikon) |
| Sumber bukti | `FileSearch` |
| Temuan domain | `Globe` |
| Web Risk | `ShieldAlert` |
| Basis data laporan | `Database` |
| Dokumen PDF | `FileText` |
| Unduh | `Download` |
| Salin | `Copy` |
| Setujui / terkunci | `ShieldCheck` |
| Kirim | `Send` |
| Hapus | `Trash2` |
| Error | `CircleAlert` |
| Sukses | `CircleCheck` |
| Info | `Info` |
| Muat ulang / coba lagi | `RotateCw` |
| KTP diblur | `EyeOff` |
| Tutup | `X` |

- **Emoji dilarang total** di UI, copy, email/dokumen keluaran, pesan error, toast, maupun poster. Ikon hanya Lucide; jika sebuah makna belum ada di tabel, usulkan penambahan di PR, jangan memakai emoji.
- Tombol ikon-saja wajib punya `aria-label` dan tooltip; status tidak pernah ikon-saja.

---

## 5. Motion

- **Tujuan gerak hanya tiga:** memberi umpan balik aksi (hover/pressed), menunjukkan perubahan state (expand/collapse, dialog muncul), dan memperjelas hubungan spasial. Selain itu: tidak ada gerak.
- **Durasi:** 120ms micro (hover, pressed, warna) · 180ms perubahan inline (expanded, toast, simpan) · 240ms overlay (dialog, sheet). Maksimal 320ms.
- **Easing:** `cubic-bezier(0.2, 0, 0, 1)` untuk masuk/umum; `cubic-bezier(0.4, 0, 1, 1)` untuk keluar. Tidak ada bouncing, elastic, atau spring berlebihan.
- **Properti yang boleh dianimasikan:** `opacity`, `transform` (translate/scale kecil ≤ 4%). Jangan menganimasikan `width`, `height`, `top/left`, atau `box-shadow` kecuali perlu dan murah.
- **Dilarang:** parallax, confetti, animasi masuk berulang, ikon memantul/berdenyut, progress bar dengan persentase acak, angka timer berkedip/berpendar, autoplay video/suara, animasi loop dekoratif. Loading agen hanya ikon `LoaderCircle` berputar pelan (linear, 900ms) atau statis bila reduced-motion, ditambah teks state.
- **Wajib menghormati `prefers-reduced-motion: reduce`:**
  - CSS global: matikan transisi/animasi non-esensial (`animation-duration: 0.01ms`, `transition-duration: 0.01ms`, `scroll-behavior: auto`).
  - Hook `useReducedMotion()` untuk komponen yang memakai gerak JS (dialog, skeleton shimmer, rotasi loader): ganti dengan perubahan instan/opasitas ≤ 100ms, loader statis + teks "Sedang memeriksa…".
  - Timer tetap memperbarui angka, tanpa animasi; status tetap diumumkan lewat `aria-live`.
  - Tidak ada konten/aksi yang hanya bisa dicapai lewat animasi.
- Semua animasi wajib bisa diputar ulang/terlihat state akhirnya; tidak boleh menahan aksi pengguna.

---

## 6. Komponen inti & state-nya

| Komponen | Aturan |
|---|---|
| **Tombol** | Primer (latar `--primary`, teks putih, satu per layar), Sekunder (putih + garis `--line-strong` + teks `--ink`), Tenang/Ghost (teks `--primary`, tanpa latar), Bahaya (teks `--danger` atau latar `--danger` untuk konfirmasi destruktif). Label kata kerja spesifik: `Unggah bukti`, `Kirim jawaban`, `Simpan koreksi`, `Setujui`, `Kirim ke bank`, `Coba lagi`, `Hapus insiden`. State: hover, active, focus-visible, disabled + alasan, busy (`Memproses…`/`Mengirim…`, nonaktif). Klik ganda dicegah di UI dan idempoten di server. |
| **Input teks/angka** | Label programatik di atas (bukan placeholder sebagai label), tinggi ≥ 44px, border `--line-strong`, radius 8px, teks 16px. Fokus: outline 2px `--primary` + offset 2px. Error: border `--danger` + pesan di bawah dengan `aria-describedby` + ikon `CircleAlert`. Input nominal menampilkan format `Rp18.500.000`; input rekening menampilkan 4 digit terakhir setelah disimpan/tersamar di luar edit. |
| **Chip status** | Ikon + teks, latar tint status, teks warna status, radius 4px, caption 12/18 500. Tidak pernah ikon-saja, tidak pernah warna-saja. |
| **Chip sumber** | Ikon `FileSearch` + "Bukti transfer · 14/12/2026 19:42", latar `--bg`, teks `--muted`, bisa diklik untuk membuka bukti dan menyorot area sumber. |
| **Baris confidence** | Teks "Keyakinan 92% · Tinggi" (atau Sedang/Rendah) + ikon `Gauge`; Rendah memakai `--danger` teks + ikon `CircleAlert` dan wajib dikonfirmasi di Gerbang 1. Persentase hanya dari data nyata. |
| **Kartu** | Permukaan putih, garis 1px `--line`, radius 8px, padding 16–24px. Tanpa bayangan. Satu kartu tidak diletakkan di dalam kartu lain. |
| **Banner** | Di atas konten terkait: ikon + judul 1 baris + penjelasan + aksi. Varian info (`--primary-tint`), sukses (`--success-tint`), error (`--danger-tint`, peran `alert`), peringatan (`#FDF3DC` teks `#7A5000`). Tidak bisa ditutup bila menyangkut status/data penting. |
| **Dialog** | `role="dialog"` `aria-modal="true"`, judul `aria-labelledby`, fokus terperangkap, `Esc` menutup (kecuali aksi sedang berjalan), fokus kembali ke pemicu. Untuk konfirmasi berkonsekuensi (Setujui, Kirim, Hapus): tombol destruktif tidak otomatis fokus; fokus awal di `Batal` atau judul. Teks menjelaskan tepat apa yang terjadi. |
| **Toast** | Hanya untuk umpan balik ringan yang tidak wajib (`Tersimpan`, `Disalin`); tidak pernah untuk error penting atau persetujuan; hilang otomatis 4 detik dan selalu bisa diabaikan; `aria-live="polite"`. |
| **Skeleton** | Bentuk mengikuti layout sebenarnya, warna `#ECEAE4` tanpa shimmer (atau shimmer sangat halus yang hilang di reduced-motion), selalu disertai teks state di area timeline. Tidak ada spinner layar penuh. |
| **Dropzone** | Area besar dengan border putus-putus `--line-strong`, ikon `Upload`, teks "Tarik file ke sini atau pilih dari perangkat", daftar format & batas (JPG, PNG, PDF; maks. 10 MB/file; 20 gambar/kasus). Klik dan keyboard sama-sama membuka file picker (`2.5.7`). |
| **Zona blur KTP** | Gambar KTP selalu derivatif terblur (≥ 20px pada ukuran tampil), label `EyeOff` "KTP diblur, hanya field yang perlu masuk berkas", tanpa kontrol membuka blur. |
| **Timer** | `role="timer"` `aria-live="off"`, tabular-nums, ikon `Timer`, tanpa animasi denyut; angka beku saat 3 dokumen siap. |
| **Action bar sticky** | Di ponsel menempel bawah dengan latar `--surface`, garis atas `--line`, safe-area padding; di desktop menjadi panel kanan. Memuat aksi utama + teks bantuan kenapa nonaktif. Wajib `scroll-padding-bottom` agar tidak menutupi field yang difokus (2.4.11). |

---

## 7. Copy & bahasa

### 7.1 Prinsip

- **Bahasa Indonesia awam**, sapaan **"Anda"**, kalimat aktif, satu ide per kalimat, maksimal ± 20 kata untuk instruksi.
- **Tenang, tidak menuduh, tidak menakut-nakuti.** Tidak ada huruf kapital semua untuk teriakan, tidak ada tanda seru beruntun (`"Segera!!"`), tidak ada hitung mundur tekanan.
- **Spesifik, bukan samar.** "File melebihi 10 MB" lebih baik dari "File tidak valid". "Kami belum bisa membaca nominal dari bukti transfer" lebih baik dari "Ekstraksi gagal".
- **Jujur tentang batas.** Sebut "draft untuk diperiksa", "belum dikirim", "temuan, bukan putusan hukum", "data demo sintetis".
- **Istilah teknis hanya bila perlu**, dan diberi penjelasan awam di tempat pertama:

| Pakai | Hindari |
|---|---|
| Unggah, bukti, dibaca | Upload, ingest, parsing |
| Keyakinan 92% (Tinggi/Sedang/Rendah) | Confidence score, akurasi 92% |
| Agen sedang memeriksa lawan transaksi | AI sedang melakukan analisis forensik |
| Rekening tujuan, terlapor, kronologi | Counterparty, beneficiary, timeline kompleks |
| Dokumen laporan / tiga dokumen | Output deliverable |
| Setujui, Kirim ke bank | Approve, Submit, Dispatch |
| Coba lagi, Memuat, Memproses | Retry, Loading, Processing |

### 7.2 Kalimat yang dilarang (wajib dicek di UI, poster, proposal, video, dokumen)

- "BELA mengembalikan uang korban" / "dana Anda pasti kembali" / "menjamin uang kembali" → **"BELA mempercepat dan melengkapi laporan."**
- "Agen kami tersambung ke IASC/OJK/bank" / "terkirim otomatis ke IASC" / "auto-submit" → **"Berkas siap kirim, Anda yang mengirim."**
- "Ini menggantikan kuasa hukum" / "sah sebagai laporan resmi" → **"Ini draft untuk diperiksa sebelum lapor."**
- "100% akurat", "pasti terdeteksi", "dijamin", "resmi", "afiliasi OJK/IASC/bank", "tindakan hukum langsung" → jangan dipakai dalam bentuk apa pun.
- Dilarang juga: buzzword bahasa Inggris pemasaran ("AI-powered", "revolutionary", "seamless", "next-gen", "supercharge", "game-changing"), klaim tanpa sumber, angka karangan.

### 7.3 Format angka, tanggal, data

- Nominal: `Rp18.500.000` (titik ribuan, tanpa spasi setelah Rp).
- Tanggal: `14 Des 2026`; waktu: `19:42 WIB`; durasi: `03:12` (MM:SS).
- Rekening di UI: termask `8830••••429`; nomor lengkap hanya di field edit/dokumen yang perlu. NIK: termask di luar dokumen; KTP diblur.
- Persentase keyakinan: selalu dengan label tingkat: "Keyakinan 92% (Tinggi)".
- Sumber data masalah: sebutkan "(IASC/OJK, 2026)" atau "(GASA 2026)" persis seperti README; jangan mengubah angka.
- Data demo selalu diberi label "Data sintetis" yang terlihat; tidak pernah memakai nama, rekening, nomor, atau tautan asli.

### 7.4 Rumus pesan

- **Error:** *apa yang gagal* + *apakah data aman* + *langkah berikutnya*. Contoh: "Email ke bank belum terkirim. Berkas tetap tersimpan dan berstatus disetujui. Coba kirim lagi."
- **Kosong:** *apa yang diharapkan di sini* + *cara mengisinya*. Contoh: "Belum ada dokumen. Dokumen dirakit setelah Langkah 5 selesai."
- **Nonaktif:** *kenapa nonaktif* + *cara mengaktifkan*. Contoh: "Setujui aktif setelah semua field wajib diperiksa, tersisa 2 field."
- **Konfirmasi berkonsekuensi:** *apa yang akan terjadi* + *apa yang tidak terjadi*. Contoh dialog Setujui: "Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan Kirim ke bank."
- **Sukses:** *apa yang terjadi* + *apa berikutnya*. Contoh: "Tersimpan. Dokumen diperbarui."

---

## 8. Aksesibilitas (target WCAG 2.2 level AA)

Wajib untuk semua layar ruang insiden dan poster mengikuti prinsip yang sama (kontras, hierarki, keterbacaan).

### 8.1 Persepsi

- Kontras teks ≥ **4,5:1** (normal) dan ≥ **3:1** (≥ 24px atau ≥ 18,66px bold). Semua pasangan token di §1 sudah memenuhi.
- Kontras non-teks ≥ **3:1** untuk batas input/checkbox/tombol, ikon yang membawa makna, dan indikator fokus.
- Status/error/sukses **tidak pernah warna saja** (1.4.1): ikon + teks.
- Tidak mengandalkan gambar teks; teks tetap teks (kecuali logo wordmark).
- Reflow pada lebar **320 CSS px** tanpa scroll horizontal (1.4.10); teks bisa diperbesar **200%** tanpa kehilangan isi/fungsi (1.4.4); dukung text spacing (1.4.12).
- Orientasi tidak dikunci (1.3.4). Video/gif tidak autoplay (1.4.2, 2.2.2).

### 8.2 Operabilitas

- Semua fungsi bisa dengan **keyboard saja** (2.1.1), tanpa jebakan fokus (2.1.2).
- Urutan fokus mengikuti urutan baca visual (2.4.3); `focus-visible` jelas: outline 2px `--primary` + offset 2px (2.4.7); fokus tidak tertutup action bar sticky (2.4.11), pakai `scroll-margin`/`scroll-padding`.
- Target sentuh ≥ **44×44 px** di ponsel (melebihi minimum 24px WCAG 2.5.8), ≥ 32px di desktop; jarak antar-target cukup.
- Tidak ada gerakan yang wajib; drag-and-drop selalu punya alternatif klik/keyboard (2.5.7).
- Tidak ada batas waktu yang memaksa keputusan (timer hanya informasi). Auto-hapus 24 jam adalah kebijakan privasi yang dijelaskan di consent dan sebelum unggah, bukan pressure timer.
- Skip link ke konten utama; landmark `header`, `main`, `footer` (2.4.1).

### 8.3 Dapat dipahami

- `<html lang="id">`; judul halaman deskriptif dan berbeda per layar (2.4.2, 2.4.6).
- Satu `h1` per layar; urutan heading `h1 → h2 → h3` tanpa lompat (1.3.1).
- Label programatik untuk semua input; placeholder bukan label (3.3.2); `autocomplete` sesuai tujuan input (1.3.5: `name`, `tel`, `email`).
- Error field diidentifikasi di dekat field + ringkasan di bagian atas form jika > 1 (3.3.1); saran perbaikan jelas (3.3.3); pesan error tidak menghapus input (3.3.7).
- Tidak ada perubahan konteks saat fokus/input tanpa peringatan (3.2.2); navigasi konsisten (3.2.3, 3.2.4).
- Tidak ada login/autentikasi (3.3.8 terpenuhi dengan sendirinya).
- Bahasa dan copy mengikuti §7.

### 8.4 Ketahanan

- Custom control (pilihan kartu, dropzone, tab rekening) punya `role`, `aria-*`, dan operasi keyboard yang benar (4.1.2).
- Pesan status dinamis (status insiden berubah, jawaban tersimpan, error, timer beku) diumumkan lewat `aria-live="polite"`; error kritis `role="alert"`; timer `aria-live="off"` (4.1.3).
- Dialog: `aria-labelledby`, `aria-describedby`, fokus terperangkap, `Esc`, fokus kembali ke pemicu.
- Gambar bukti punya `alt` bermakna ("Screenshot chat, 14 Des 2026"); thumbnail KTP `alt="Pratinjau KTP diblur"`; ikon dekoratif `aria-hidden="true"`.
- Uji dengan screen reader minimal sekali per sprint (VoiceOver/NVDA atau aksesibilitas tree Playwright) untuk alur unggah → review → Setujui.

---

## 9. Privasi & kepercayaan sebagai desain

- **Consent eksplisit** sebelum unggah pertama: checkbox tidak tercentang default, teks menjelaskan pemrosesan dan auto-hapus 24 jam; tombol unggah nonaktif sampai consent dicentang dengan alasan tertulis.
- **Minimalkan data:** KTP diblur di semua permukaan UI (kartu bukti, pratinjau, layar review), tanpa tombol "lihat"; hanya field yang perlu masuk dokumen; KTP tidak dilampirkan otomatis.
- **Kendali korban:** tombol `Hapus insiden sekarang` selalu bisa dijangkau (header/menu) dengan dialog konfirmasi; setelah dihapus tampil konfirmasi jujur.
- **Tidak ada data asli di demo:** fixture, screenshot dokumentasi, dan poster memakai data sintetis berlabel; jangan pernah menangkap screenshot dengan data pribadi asli.
- **Kejujuran status:** label "belum dikirim" tetap terlihat di layar review; "draft untuk diperiksa" ada di dekat aksi persetujuan dan di dokumen; setelah `terkirim` tampil apa yang benar-benar terjadi (email bank terkirim, pengingat dijadwalkan) dan apa yang tidak (tidak dikirim ke IASC).

---

## 10. Daftar anti-slop (dilarang)

1. Gradien ungu-biru "AI", latar blob/aurora, glow neon, glassmorphism, neumorphism.
2. Emoji di UI, tombol, toast, status, email/dokumen, atau poster. Ikon non-Lucide.
3. Foto stok, ilustrasi 3D, maskot, clipart, mockup palsu yang bukan tangkapan layar UI asli (khusus poster: wajib tangkapan layar asli).
4. Kartu di dalam kartu, radius pil untuk segalanya, bayangan bertumpuk, garis dekoratif yang tidak punya fungsi.
5. Animasi hiasan: parallax, confetti, ikon memantul, angka berputar/berhitung, shimmer tanpa henti, autoplay.
6. Persentase progres buatan, grafik/statistik hias yang tidak berdasar data, dashboard fiktif, testimoni/logo palsu.
7. Dark pattern: checkbox sudah tercentang, tombol menipu, hitung mundur tekanan, persetujuan dijadikan default, sulit menghapus, konfirmasi ganda yang membingungkan.
8. Copy buzzword ("AI-powered", "revolusi", "seamless", "next-gen"), bahasa Inggris campur ("Submit", "Upload", "Loading"), lorem ipsum, teks placeholder di layar yang terlihat pengguna.
9. Klaim terlarang §7.2 dalam bentuk apa pun, angka tanpa sumber, "100%", "dijamin", "resmi".
10. Menyembunyikan error di balik "Terjadi kesalahan" tanpa langkah berikutnya, atau menampilkan sukses sebelum aksi benar-benar berhasil.
11. Status hanya warna atau hanya ikon; teks < 12px; kontras di bawah ambang; fokus hilang.
12. Menambah fitur/ornamen di luar alur inti; satu layar dua tombol primer.

---

## 11. Verifikasi visual (wajib sebelum review)

Setiap perubahan UI dilaporkan bersama **bukti**, bukan klaim. Prosedur minimum:

1. **Matriks state:** untuk setiap layar/pola yang berubah, tangkap minimal state yang relevan dari: kosong, loading/berjalan, error, sukses/parsial (mis. timeline `sebagian`, kirim gagal tetap `disetujui`). Simpan bukti di lampiran laporan worker / PR.
2. **Viewport:** tangkapan layar pada **390×844**, **768×1024**, dan **1440×900** (Playwright `page.screenshot({ fullPage: true })`).
3. **Otomatis:** `npm run lint`, `npm run build`, test lulus; **axe-core** pada tiap layar state utama dengan **0 pelanggaran critical/serious** (lampirkan ringkasan).
4. **Kontras:** warna baru/token berubah dicek ulang dengan kalkulator kontras WCAG; cantumkan rasio di PR.
5. **Keyboard:** telusuri alur unggah → jawab pertanyaan → edit field → Setujui → Kirim hanya dengan `Tab/Shift+Tab/Enter/Space/Esc`; catat fokus awal, urutan, fokus dialog, fokus kembali. Tidak ada fokus tersembunyi/terkunci di balik action bar.
6. **Reduced motion:** jalankan dengan `prefers-reduced-motion: reduce` (Playwright `emulateMedia({ reducedMotion: 'reduce' })` atau setelan OS) dan pastikan tidak ada transform/animasi tersisa; screenshot/video pendek sebagai bukti.
7. **Layar kecil & zoom:** cek 320px reflow dan zoom 200%; tidak ada scroll horizontal, tombol tidak terpotong (E11).
8. **Copy audit:** cari kalimat terlarang §7.2 dan emoji (mis. `grep -RInE` untuk emoji/klaim) di komponen, fixture, dan teks dokumen; 0 temuan. Semua data contoh berlabel sintetis.
9. **KTP blur:** tangkapan layar layar review memastikan pratinjau KTP tidak terbaca dan label "KTP diblur" terlihat.
10. **Screen reader smoke:** minimal aksesibilitas tree Playwright atau VoiceOver/NVDA untuk alur inti; status berubah diumumkan, dialog terbaca, label field benar.
11. **Ringkas di laporan:** daftar layar yang dicek, tautan/tempat bukti, temuan yang belum beres (jujur), dan status.

**Gate review (Vibe coder):** perubahan UI digabung hanya bila (a) bukti verifikasi di atas ada, (b) tidak ada pelanggaran anti-slop §10, (c) copy lolos §7, (d) state kosong/loading/error terbukti. Gate ini berlaku juga untuk poster, proposal visual, dan video.

---

## 12. Ringkasan cepat untuk kontributor

- Pakai token §1 dan tipografi §2; jangan menambah warna/font/bayangan.
- Satu tombol primer per layar; label kata kerja Indonesia.
- Ikon Lucide saja; emoji nol.
- Animasi hanya 120–240ms `opacity/transform`; hormati reduced-motion.
- Status = ikon + teks + warna status; error = apa gagal + data aman + langkah berikutnya.
- KTP selalu terblur; data demo selalu berlabel sintetis; tidak ada klaim terlarang.
- Verifikasi visual §11 sebelum minta review.

---

## 13. Addendum restyle ruang insiden (22 Des 2026, branch `feat/room-restyle`, lokal)

Putaran ini menyamakan kualitas visual `/ruang-insiden` dengan bahasa visual landing "Meja Periksa" tanpa mengubah API, state machine, data, label tombol penting, `aria`, atau alur. Untuk ruang insiden, aturan "tanpa gradien / tanpa bayangan" di §1.3 dan §6 digantikan oleh prinsip berlapis landing di bawah; landing sendiri tidak diubah.

- **Token bersama (scoped `.room` di `src/app/ruang-insiden/room.css`):** `--lp-seafoam #97D3C1`, `--lp-seafoam-soft #CFEAE2`, `--lp-teal-ink #0B4F55`, `--lp-teal-deep #063D47`, `--lp-sand #F3E6CC`, `--lp-line-teal rgba(11,85,99,.14)`, `--lp-shadow-soft`. Warna teks badan tetap memakai token kontras §1 (`--ink`, `--ink-2`, `--muted`, `--placeholder`).
- **Tipografi:** Plus Jakarta Sans lokal (`src/app/fonts/`, bobot 400/500/600/700) dimuat lewat `next/font/local` di `src/app/ruang-insiden/layout.tsx` dengan variabel `--font-room`; tanpa CDN/jaringan. H1 editorial responsif (`clamp`) + eyebrow kapital kecil ber-tracking dengan garis aksen teal→seafoam; teks heading/isi lama dipertahankan.
- **Latar & dekorasi:** gradien radial/linear krem-seafoam-teal, kontur topografi SVG inline (`RoomDecor.tsx`), pola titik dan garis ledger; semuanya `aria-hidden`, `pointer-events: none`, `position: absolute`, tidak menangkap fokus/dialog, dan disembunyikan saat cetak. Tanpa gambar eksternal, blur besar, atau dependensi baru.
- **Header & footer:** header sticky dengan logo lockup `bela-logo-tile.svg` (24px ponsel, 26px desktop), konteks insiden + chip `Data sintetis`, menu anchor landing (`/#cara-kerja`, `/#dua-gerbang`, `/#tiga-dokumen`, `/#privasi`) tampil ≥1280px dan tersembunyi rapi di bawahnya, satu CTA `Kembali ke landing`, serta status/timer/hapus fungsional (`role="status"`, `role="timer"`, `aria-live` dipertahankan). Footer ruang insiden menjadi pita teal gelap ber-kontur dengan logo `bela-logo-tile-white.svg` dan tautan `Kembali ke landing BELA`.
- **Kartu & tombol:** permukaan berlapis (border hairline teal, gradien putih→seafoam tipis, `--lp-shadow-soft`, garis aksen atas teal→seafoam) untuk Start, Upload, Evidence, Question, Review, Timeline, Approved, Sent, Dialog, AuditDialog, Toast, Banner. Tombol primer memakai gradien teal landing dan focus ring putih inset (`outline: 2px solid #fff; outline-offset: -4px`); tombol sekunder/ghost selaras; target sentuh kontrol utama ≥44px; status disabled tetap memakai `--disabled-bg`/`--placeholder`.
- **Layar error & loading:** keempat varian (`not_found`, `session_invalid`, `expired`, `general`) memakai satu keluarga layout (tile ikon Lucide teal, eyebrow, H1 editorial, lead, blok bantuan benar, tombol primer/sekunder, tautan `Kembali ke landing` → `/`, `h1` dipertahankan). `LoadingRoom` mempertahankan `aria-busy="true"`/`aria-live="polite"` dan struktur skeleton, dengan bingkai eyebrow + permukaan bermerek. Copy baru tanpa em dash, tanpa klaim/statistik baru.
- **Aksesibilitas & gerak:** kontras teks badan ≥4,5:1 (sampling lokal minimum 4,99:1 pada tombol disabled start, 5,56:1 error, 5,50:1 review); focus-visible jelas; dialog fokus awal `Batal`, Tab trap, Escape, fokus kembali; `prefers-reduced-motion: reduce` menonaktifkan transisi/animasi; tidak ada `transition: all`. Verifikasi lokal 22 Des 2026: lint 0 error/3 warning landing, typecheck, `npm test` 226/226, build, smoke 15/15 ×2, Playwright 6 viewport + alur penuh + 4 error + loading + landing check. Live: main `bef5075`, deploy `6e02163f-152a-4755-a9a1-115c60b84e7c` SUCCESS (22 Des 2026), CI `51086575621` success; alur UI sintetis penuh + error `not_found`/`session_invalid` terverifikasi live.
