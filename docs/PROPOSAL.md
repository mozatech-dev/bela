# BELA — Proposal Teknis

> **Catatan PDF final (21 Des 2026):** PDF final `docs/BELA-Proposal-Teknis.pdf` adalah **versi MTD 9 halaman** yang disiapkan owner (identitas tim terisi: MozaTech-Dev (MTD), empat anggota + NIM). Dokumen markdown ini adalah draf sumber dengan placeholder identitas dan rute Landing `/` + Demo aplikasi `/ruang-insiden`.

**Tech League 2026 · Software Development**
**Tim:** Tim BELA · Tech League 2026 · **Anggota:** [Nama 1 / NIM 1], [Nama 2 / NIM 2], [Nama 3 / NIM 3], [Nama 4 / NIM 4]
**Deployment publik:** Landing: https://web-production-25e004d4.up.railway.app/ · Demo aplikasi: https://web-production-25e004d4.up.railway.app/ruang-insiden (tanpa login; alias lama `/landing` → `/` dan `/demo` → `/ruang-insiden` berupa redirect permanen) · **Tanggal:** 20 Desember 2026 (rute diperbarui 21 Desember 2026) · **Tenggat:** 6 Januari 2027, 23:59 WIB
**Semua data, nama, nomor rekening, dan transaksi dalam dokumen ini adalah sintetis untuk demo.**

---

## Ringkasan Eksekutif

**BELA** adalah agen tanggap darurat untuk korban penipuan belanja online. Korban mengunggah bukti yang berserakan — screenshot chat, bukti transfer, mutasi, tautan — lalu agen menjalankan **enam langkah** untuk mengubahnya menjadi paket laporan siap kirim: Form IASC per rekening tujuan, surat pengaduan bank, dan aduan CekRekening. Agen bekerja sampai titik keputusan; manusia memeriksa, mengoreksi fakta, dan menekan **Setujui**. Setelah itu, dan hanya setelah itu, korban dapat mengirim email ke bank sebagai aksi eksplisit kedua.

Tagline produk: **Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

BELA tidak menjanjikan hasil dan tidak menggantikan proses resmi. BELA **mempercepat dan melengkapi laporan**: berkas disiapkan siap kirim, user yang mengirim, dan semua keluaran adalah **draft untuk diperiksa sebelum lapor**. Target utama: waktu dari unggah bukti sampai tiga dokumen siap **di bawah 5 menit**, dari rata-rata korban yang baru melapor setelah **12 jam**. Deployment publik tanpa login sudah berjalan di `https://web-production-25e004d4.up.railway.app/` (landing) dan `https://web-production-25e004d4.up.railway.app/ruang-insiden` (demo aplikasi), dan telah lulus **10/10 kriteria alur inti** di URL publik pada putaran 20 Des 2026 sebelum merge remediasi (smoke API standard 15/15, askback 15/15, timer server 2,1–4,4 detik; 10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027).

---

## 1. Latar Belakang dan Masalah

Penipuan belanja online menimbulkan kerugian dalam skala nasional dan sangat cepat mengubah korban menjadi pihak yang paling dirugikan karena kehilangan waktu. Angka yang kami rujuk:

| Fakta | Angka | Sumber |
|---|---:|---|
| Kerugian penipuan digital nasional | **Rp104,3 T** per tahun | GASA, *State of Scams in Indonesia 2026* (rilis 17 Nov 2026; Liputan6 17 Nov 2026, Katadata Des 2026, Bisnis.com 22 Nov 2026) |
| Kenaikan dibanding 2025 | **112%** | GASA, *State of Scams in Indonesia 2026* (rilis 17 Nov 2026) |
| Korban yang baru melapor ke IASC setelah 12 jam | **80%** | IASC/OJK via Kontan, 17 Nov 2026 |
| Korban yang melapor ke otoritas | **3%** | GASA, *State of Scams in Indonesia 2026* |
| Pelapor yang akhirnya menerima uang kembali | **12%** | GASA, *State of Scams in Indonesia 2026* |
| Jendela emas perpindahan uang | **30–60 menit** | Kepala Sekretariat Satgas PASTI OJK, dikutip Kontan 17 Nov 2026 |
| Laporan penipuan jual beli online (IASC per 31 Okt 2026) | **135 ribu laporan; kerugian Rp1,39 T** | IASC per 31 Okt 2026 via Radar Banyumas, 14 Des 2026 |

**Masalah intinya bukan kekurangan informasi.** Korban sudah punya bukti, tetapi bukti itu tersebar di screenshot chat, aplikasi bank, dan mutasi rekening; formatnya campur; dan alur pelaporan memakan waktu. Saat korban masih mencoba merangkum kronologi dan mencari formulir yang tepat, jendela emas 30–60 menit terus menutup. Daftar sumber primer ringkas ada di §10.

**Kebutuhan yang belum terpenuhi:**

1. **Satu tempat** untuk mengumpulkan dan menormalkan bukti tanpa istilah teknis.
2. **Rekonstruksi fakta yang dapat diaudit** — nominal, rekening, waktu, lawan transaksi — dengan keyakinan per field dan pertanyaan balik bila data kurang, bukan tebakan.
3. **Paket laporan yang benar-benar siap kirim** — tiga dokumen inti yang saling konsisten — tanpa menyerahkan keputusan akhir kepada mesin.

**Peluang solusi:** memindahkan beban menyusun laporan dari korban ke agen + tool deterministik, sambil menjaga dua gerbang manusia yang mengikat: validasi fakta dan persetujuan kirim.

---

## 2. Solusi dan Tiga Fitur Utama

**BELA** adalah satu ruang insiden berbasis web, dapat diakses tanpa login, dengan alur yang berhenti di dua titik keputusan manusia. Tiga fitur utama:

1. **Ruang insiden** — korban memberi consent, mengunggah bukti (screenshot chat, bukti transfer, mutasi, tautan), melihat kartu bukti, timeline enam langkah agen, pertanyaan balik, layar review yang bisa diedit, timer nyata, tombol **Setujui**, dan ringkasan hasil.
2. **Agen enam langkah** — ekstraksi bukti, susun kronologi, periksa lawan transaksi, pilih jalur laporan, rakit dokumen, lalu berhenti untuk manusia. Setiap langkah dan panggilan tool tercatat di jejak audit.
3. **Paket laporan** — **Form IASC per rekening tujuan**, **surat pengaduan bank**, dan **aduan CekRekening**, masing-masing dengan ringkasan tiga poin, teks salin WhatsApp, versi draf ber-watermark sebelum persetujuan, dan versi final setelah **Setujui**.

### Enam langkah agen

| # | Langkah | Yang dilakukan | Tool utama |
|---|---|---|---|
| 1 | **Kumpulkan bukti** | Validasi tipe/ukuran, hash, deteksi duplikat, normalisasi, ekstraksi field + confidence per field | `vision.extract` + parser deterministik |
| 2 | **Susun kronologi** | Menggabungkan fakta ke kontrak `ReportDraft` v1.0; menandai field kosong/konflik; bertanya spesifik bila wajib belum ada | parser, kontrak laporan |
| 3 | **Periksa lawan transaksi** | Umur domain, verdict URL, riwayat laporan rekening/telepon (basis data demo sintetis berlabel); kegagalan jujur | `rdap.lookup`, `webrisk.lookup`, `laporan.search` |
| 4 | **Pilih jalur laporan** | Menentukan dokumen yang dirakit: IASC per rekening unik, surat per bank tujuan, aduan CekRekening; tautan resmi tanpa autofill | aturan deterministik |
| 5 | **Rakit dokumen** | Mengisi template, menulis kronologi, merender PDF draf ber-watermark `DRAF — BELUM DISETUJUI`, menghitung hash | `pdf.render` |
| 6 | **Berhenti untuk manusia** | Membuka Gerbang 1 dan Gerbang 2; agen tidak menekan **Setujui** dan tidak mengirim | — |

**Ekstraksi bukti.** BELA mengubah bukti penipuan belanja online yang berserak menjadi field laporan yang dapat diperiksa manusia. Pipeline ekstraksi memakai parser deterministik untuk nominal rupiah, nomor rekening/e-wallet, bank, tanggal/waktu, dan metode pembayaran; bacaan vision dibatasi pada teks yang terlihat, dan setiap nilai membawa sumber, kutipan bukti, serta skor confidence. Nilai yang tidak ditemukan selalu `null` — tidak pernah placeholder — dan field wajib yang kosong, berkonflik, atau berconfidence di bawah 0,70 memicu pertanyaan spesifik alih-alih tebakan. Konflik antar-bukti disajikan sebagai opsi untuk dipilih manusia. Bila bacaan vision gagal, jalur fallback deterministik dipakai dengan confidence dibatasi 0,70, atau bukti ditandai tidak terbaca. Pada 10 kasus uji sintetis, seluruh ekspektasi terpenuhi: 107 field benar, 0 salah, 0 field wajib terlewat; 3 dari 3 anti-jebakan lolos; 18 pertanyaan ask-back dan 1 konflik tidak dipilih otomatis. Evaluasi ini memakai transkrip **mock vision**; adapter live sudah diuji terhadap server HTTP lokal untuk sukses/gagal/retry/fallback, tetapi belum ke provider vision produksi, sehingga klaim dibatasi pada kontrak, parser, dan perilaku fallback yang teruji — bukan estimasi akurasi lapangan.

### Empat status resmi dan dua gerbang manusia

Status yang terlihat pengguna hanya empat: **`menunggu` → `memeriksa` → `disetujui` → `terkirim`**. Sub-status (mis. menunggu jawaban, menunggu persetujuan, terhenti) adalah label bantuan, bukan status kelima. Error tidak pernah menjadi sukses palsu.

- **Gerbang 1 — Validasi fakta:** semua field tampil dengan nilai, sumber bukti, skor keyakinan (Tinggi ≥ 0,85 · Sedang 0,70–0,84 · Rendah < 0,70), dan status verifikasi. Semua field dapat dikoreksi; koreksi merender ulang dokumen dan tercatat di audit. Field Rendah/konflik wajib diselesaikan manusia; field wajib Tinggi/Sedang tetap dapat dikoreksi.
- **Gerbang 2 — Persetujuan kirim:** tombol **Setujui** hanya aktif bila Gerbang 1 lulus dan semua dokumen siap. Persetujuan mengikat hash dokumen + snapshot fakta. **Menekan Setujui tidak mengirim otomatis**; pengiriman adalah aksi eksplisit kedua, **Kirim ke bank**. Perubahan fakta setelah Setujui mencabut persetujuan dan mewajibkan Setujui ulang. **0 dokumen keluar tanpa Setujui.**

---

## 3. Peran Agen dan Manusia

| Keputusan / tindakan | Agen BELA | Manusia (korban/keluarga) | Sistem/backend |
|---|---|---|---|
| Mengumpulkan dan menormalkan bukti | Menjalankan langkah 1–5, memanggil tool lewat registry | Mengunggah bukti, menjawab pertanyaan, boleh menambah bukti | Menegakkan validasi, consent, batas unggahan, hash |
| Mengisi fakta | Mengusulkan nilai + confidence + sumber; **tidak mengarang** nilai kosong | Memeriksa, mengonfirmasi, mengoreksi field kapan pun sebelum Setujui | Menyimpan status verifikasi dan audit koreksi |
| Menilai temuan lawan transaksi | Menampilkan temuan RDAP/Web Risk/laporan sebagai **indikasi**, menyebut sumber dan kegagalan | Membaca temuan sebagai bahan pertimbangan, bukan putusan hukum | Mencatat panggilan tool, input teredaksi, output, status |
| Merakit dokumen | Merender tiga dokumen inti dengan versi, hash, watermark DRAF | Melihat pratinjau, ringkasan 3 poin, mengunduh draf | Menolak unduhan final sebelum persetujuan |
| Menyetujui | **Tidak pernah** menekan Setujui atau memilih jawaban | Menekan **Setujui** setelah validasi fakta | Mencatat `approvals` + hash + snapshot; mengunci berkas |
| Mengirim | **Tidak pernah** mengirim tanpa permintaan eksplisit | Menekan **Kirim ke bank** dan mengonfirmasi | `smtp.send` menolak tanpa approval valid + hash cocok; hanya alamat demo saat mode sandbox |
| Menindaklanjuti | Tidak auto-submit ke portal mana pun | Membuka tautan resmi dan mengirim sendiri bila perlu | Menjadwalkan follow-up lewat `calendar.schedule` setelah persetujuan |

**Prinsip pemisahan:** agen mengurangi beban administratif dan menyiapkan bahan; manusia tetap pemegang keputusan atas kebenaran fakta dan pengiriman. Semua keluaran adalah draft untuk diperiksa.

---

## 4. Arsitektur dan Rekayasa

**Bentuk sistem:** satu aplikasi **Next.js (App Router, TypeScript)** yang menyatukan landing publik di `/`, UI ruang insiden di `/ruang-insiden` (alias permanen `/landing` → `/` dan `/demo` → `/ruang-insiden`), route API `/api/...`, orkestrator agen, dan tool layer; didukung **Postgres** untuk data/state/audit dan **penyimpanan berkas lokal privat** di volume untuk bukti serta PDF (akses hanya lewat route ber-sesi; byte mentah KTP tidak disimpan). Orkestrator berjalan sinkron di dalam route run dengan lock per insiden; retensi 24 jam dijalankan penjadwal in-process saat server start (plus cek lazy GET dan `npm run worker` opsional). Semua route insiden memerlukan cookie sesi `HttpOnly` yang dimiliki insiden; tidak ada login/akun.

```
Browser (ruang insiden, tanpa login)
        │ HTTPS + cookie sesi HttpOnly
        ▼
Next.js App Router: UI + Route Handlers /api/incidents/*
        │                              │
        ▼                              ▼
State machine 4 status          Orkestrator 6 langkah ──► Tool layer (registry)
2 gerbang + guard hash          (pause/resume ask-back)    vision.extract · rdap.lookup
        │                              │                    webrisk.lookup · laporan.search
        ▼                              ▼                    pdf.render · smtp.send* · calendar.schedule*
Postgres (data, state,         Penyimpanan berkas privat   (*butuh persetujuan Gerbang 2)
audit per insiden, approval)   (volume lokal; bukti, PDF)
```

### Tool layer deterministik

| Tool | Fungsi | Sifat / guard |
|---|---|---|
| `vision.extract` | Baca screenshot/transfer/mutasi → field + confidence; parser deterministik untuk nominal, rekening, tanggal | Cache per hash; fallback jujur; tidak mengarang |
| `rdap.lookup` | Umur domain, registrar, status | Read-only; timeout + cache; gagal = `unavailable` |
| `webrisk.lookup` | Verdict keamanan URL | `unknown` bukan `safe`; cache |
| `laporan.search` | Cari riwayat laporan rekening/telepon | Basis data demo sintetis berlabel; tampilan termask |
| `pdf.render` | Render tiga dokumen inti ke PDF | Deterministik untuk snapshot + timestamp tetap; DRAF sebelum Setujui; hash tercatat |
| `smtp.send` | Kirim dokumen final ke email bank | **Wajib approval Gerbang 2 + hash cocok**; idempoten |
| `calendar.schedule` | Jadwalkan follow-up + berkas `.ics` | **Wajib approval**; `.ics` dapat diunduh lewat `GET /api/incidents/:id/follow-up.ics` (wajib cookie sesi); email pengingat belum dikirim otomatis (`reminderEmailSent: false`, ditulis jujur di layar) |

### Prinsip rekayasa

- **Gerbang ditegakkan di server**, bukan hanya UI: `smtp.send` dan unduhan final menolak tanpa persetujuan valid dan hash yang cocok.
- **Jejak audit per insiden**: langkah agen, panggilan tool (input teredaksi/output/status/durasi), pertanyaan-jawaban, koreksi fakta (nilai lama → baru), persetujuan, render, pengiriman; mirror append-only di Postgres, payload/`toolCalls`/log diredaksi (`src/lib/security/redact.ts`), dapat diekspor lewat API audit.
- **Kontrak data mengikat**: `ReportDraft` v1.0 (9 field wajib, `ExtractedField` dengan sumber/confidence/verifikasi), JSON Schema + fixture sintetis; status UI dipetakan dari status kontrak.
- **Mode demo dapat diulang**: tool default mode fixture untuk demo; live opsional lewat environment; kegagalan eksternal ditampilkan jujur; email sandbox hanya ke alamat demo terkendali.
- **Mode gagal jujur**: bukti kurang → ask-back atau blocker; tool gagal → `unavailable/unknown`; render/SMTP gagal → pesan jelas, status tidak berpindah palsu.
- **Privasi sejak awal**: consent eksplisit, minimisasi data, **KTP tidak menyimpan byte mentah** (hanya metadata/hash + pratinjau SVG terblur) dan tidak dilampirkan otomatis, retensi 24 jam (penjadwal in-process saat server start + cek lazy GET + worker opsional; outbox/tool_cache ikut dibersihkan), tombol hapus seketika, TLS in-transit, header keamanan/CSP/HSTS, akses berkas privat lewat sesi, tanpa PII di URL; redaksi PII audit/`toolCalls`/log diterapkan; tidak ada klaim enkripsi aplikasi di atas disk/volume platform.
- **CI & kualitas**: lint, typecheck, test, build di GitHub Actions; unit test state machine dan kontrak; smoke API end-to-end untuk alur inti.

**Stack ringkas:** Next.js (App Router) + TypeScript · Postgres (migrasi 0001–0004, advisory lock + transaksi) · penyimpanan berkas lokal privat di volume Railway (akses lewat route ber-sesi) · render PDF dengan `pdf-lib` tanpa browser headless · deployment publik tanpa login di **Railway** dengan liveness `/api/health` + readiness `/api/health?deep=1` — **live di https://web-production-25e004d4.up.railway.app/** (landing) dan **https://web-production-25e004d4.up.railway.app/ruang-insiden** (demo aplikasi) sejak 20 Des 2026; target hidup sampai 19 Jan 2027.

---

## 5. Alur Pengguna End-to-End

1. **Buka ruang insiden** tanpa login; baca ringkasan privasi dan beri **consent** eksplisit.
2. **Unggah bukti** sintetis: screenshot chat, bukti transfer, mutasi, tautan. Timer mulai saat bukti pertama diterima.
3. **Agen menjalankan enam langkah**; timeline menampilkan langkah dan tool. Bila data wajib tidak ada, agen bertanya spesifik dan status kembali `menunggu`.
4. **Gerbang 1 — review:** korban memeriksa field, confidence, sumber, dan temuan; mengoreksi field bila perlu; dokumen dirender ulang.
5. **Tiga dokumen siap** sebagai pratinjau ber-watermark DRAF, masing-masing dengan ringkasan 3 poin dan teks salin WhatsApp. Timer berhenti saat tiga dokumen siap.
6. **Gerbang 2 — Setujui:** setelah semua blocker selesai, korban menekan **Setujui**. Status `disetujui`; dokumen final dan hash terkunci; belum ada yang dikirim.
7. **Kirim ke bank** (aksi eksplisit kedua): email ke alamat demo terkendali pada mode sandbox; `smtp.send` sukses → status `terkirim`; `calendar.schedule` menjadwalkan follow-up; audit mencatat semuanya. Korban tetap dapat mengunduh dokumen dan membuka tautan resmi untuk mengirim sendiri.

---

## 6. Evaluasi, Metrik, dan Definisi Selesai

**Metrik utama:** waktu dari unggah bukti sampai tiga dokumen siap **< 5 menit** (pembanding: rata-rata 12 jam). Timer memakai timestamp server dan tidak direset oleh refresh/retry.

**Definisi selesai (Definition of Done):**

- < 5 menit dari unggah ke tiga dokumen siap.
- **0 dokumen terkirim tanpa Setujui**.
- **10/10 kriteria cakupan latihan alur inti T01–T10 terverifikasi** melalui smoke/API/UI di deployment publik tanpa login; **10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027**.
- Deployment publik tanpa login hidup sampai **19 Jan 2027**.

**Hasil evaluasi dan pengujian (terukur di URL publik, 20 Des 2026):**

| Evaluasi | Hasil nyata | Bukti / catatan |
|---|---|---|
| **Alur inti end-to-end (URL publik)** | **10/10 kriteria LULUS** di `https://web-production-25e004d4.up.railway.app` tanpa login pada putaran 20 Des 2026 (sebelum remediasi); smoke standard **15/15**, askback **15/15**; skenario F1/F2/F3 + KTP + E03 **6/6** | `docs/G2-ACCEPTANCE.md`, `docs/QA-STATUS.md` §Putaran publik |
| **Waktu unggah → 3 dokumen siap** | Timer server **2.149 ms** (standard) dan **4.355 ms** (askback); durasi klien 3,9–6,0 detik; F1 722 ms — **< 5 menit** | Timer server; laporan `docs/qa-evidence/public/` |
| 10 latihan alur inti (T01–T10) | **10/10 kriteria cakupan T01–T10 terverifikasi** di URL publik melalui smoke API/unit/tes UI/visual browser; **10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027** | `docs/TEST-PLAN.md`, `docs/qa-evidence/public/` |
| 3 skenario fixture sintetis (F1–F3) | F1 LULUS (fallback conf 0,70; anti-jebakan 5.000 & rekening 8801122334 ditolak); F2 LULUS (3 pertanyaan awal ≤3, tanpa karangan, jawaban melanjutkan); F3 LULUS (duplikat tidak menggandakan; multi-rekening default 2 akun → **5 dokumen DRAF**: 2 Form IASC, 2 surat bank, 1 aduan) | `tests/qa-api-scenarios.mjs`, `tests/qa-fixture-cases.mjs` |
| Guard persetujuan & 0 dokumen keluar | Sebelum Setujui: `deliver` 409, unduhan final 403, audit tanpa `smtp.send`; Setujui idempoten, tidak auto-kirim; perubahan fakta mencabut persetujuan dan wajib Setujui ulang; PDF final SHA-256 cocok | Smoke G6/G7/G8/G9 |
| Kasus tepi | E01 bukti kurang, E03 file tidak didukung/terlalu besar, E04 duplikat, E05 guard, E06 klik ganda, E10 klaim/data, E11 layar 390×844 lulus; E02/E08/E12 dicakup unit test (uji end-to-end dijadwalkan sebelum final) | `docs/TEST-PLAN.md` §4 |
| 10 kasus uji ekstraksi (mock vision) | **10/10 kasus lulus ekspektasi; `validateReportDraft` 10/10 `ok`; 123 pemeriksaan field: 107 benar, 0 salah, 16 kosong sesuai, 0 terlewat; 3/3 anti-jebakan; 18 ask-back; 1 konflik tidak dipilih; fallback ≤0,70; 1 bukti tidak terbaca** | `docs/EVALUATION-REPORT.md` — **catatan jujur:** data sintetis, `mock_vision`, provider live belum diuji ke layanan produksi; bukan akurasi lapangan |
| Audit internal & visual | Klaim terlarang 0; secret tracked 0; static test 4/4; UI tests **76/76** (pasca-remediasi); Playwright Chromium headless (pra-Wave 3): review desktop 1440 & mobile 390×844 tanpa overflow, KTP diblur (`feGaussianBlur`, tanpa kontrol tajam), dialog Setujui/Kirim, 0 console error | `docs/QA-STATUS.md` §Putaran visual |
| **Suite tes regresi** | **226/226 lulus** (21 Des 2026; termasuk uji regresi rute landing di root + redirect): ekstraksi 44/44, UI 79/79, statis 4/4; typecheck/build bersih, lint 0 error/3 warning (`no-img-element` di komponen landing); **bukan klaim bebas bug/100%** | `npm test`; `docs/QA-STATUS.md` |

**Catatan metodologi:** semua angka putaran publik di atas berasal dari eksekusi nyata di URL publik `https://web-production-25e004d4.up.railway.app` pada 20 Des 2026 (sebelum remediasi; mode fixture/sandbox, data sintetis) dan bukti JSON-nya tersedia di `docs/qa-evidence/public/`. Setelah merge remediasi (`2d40b79`) dan Wave 3b (`a979175`: video final 151,367 dtk + takarir Indonesia, fix mirror Postgres + logging), QA menjalankan **226/226 tes regresi sintetis**, smoke lokal 15/15 ×2, dry-run skrip demo, cek read-only health/deep/root URL publik (200), dan verifikasi lokal rute baru 21 Des 2026 (landing di `/`, ruang insiden di `/ruang-insiden`, `/landing` → `/` 308, `/demo` → `/ruang-insiden` 308, aset `/landing/**` tetap 200, Playwright 6 viewport tanpa overflow/error); Vibe coder melaporkan deploy kode pasca-fix `5e9b4295…` SUCCESS dengan `qa-api-scenarios` live **6/6 PASS**; verifikasi publik lengkap pasca-remediasi belum dijalankan ulang. Evaluasi ekstraksi memakai transkrip `mock_vision`; adapter live hanya diuji terhadap server HTTP lokal — klaim dibatasi pada kontrak, parser, fallback, dan perilaku yang teruji, bukan akurasi lapangan. Angka cakupan T01–T10 bukan klaim 10 putaran penuh end-to-end; 10 putaran penuh dijadwalkan sebelum 4 Jan 2027.

---

## 7. Batasan, Etika, dan Kepercayaan

**Yang dengan sengaja tidak dibangun sampai 6 Jan 2027:** auto-submit ke portal IASC/CekRekening/instansi; voice call ke call center bank; aplikasi mobile native; semua modus scam sekaligus; dompet digital/integrasi pembayaran; nasihat hukum atau jaminan hasil; akun/tim; draft LP lengkap (hanya panduan/tautan); follow-up otomatis tanpa persetujuan.

**Batas klaim yang ditegakkan di produk, dokumen, demo, dan UI:**

- BELA **mempercepat dan melengkapi laporan** — bukan menjamin uang kembali.
- **Berkas siap kirim, user yang mengirim** — BELA tidak tersambung dan tidak mengirim otomatis ke IASC atau portal resmi.
- **Draft untuk diperiksa sebelum lapor** — bukan pengganti kuasa hukum.
- Temuan RDAP/Web Risk/laporan adalah **indikasi, bukan putusan hukum**; `unknown`/gagal bukan `safe`.

**Etika data:** consent eksplisit sebelum unggah; hanya field yang perlu masuk berkas; **KTP tidak menyimpan byte mentah** (hanya metadata/hash + pratinjau SVG terblur); retensi 24 jam (penjadwal in-process + cek lazy GET + worker opsional; outbox/tool_cache ikut dibersihkan) + hapus seketika; TLS in-transit dan penyimpanan privat di volume dengan akses lewat sesi; header keamanan/CSP/HSTS; tidak ada enkripsi aplikasi tambahan di atas disk/volume platform; data demo 100% sintetis dan berlabel; tidak ada secret/kunci di repo; redaksi PII audit/`toolCalls`/log diterapkan dan mirror audit append-only; akses hanya lewat ID acak + cookie HttpOnly.

---

## 8. Roadmap dan Keberlanjutan

| Tahap | Tanggal | Hasil utama |
|---|---|---|
| Sprint 0 · Fondasi | 18–21 Des 2026 | Spesifikasi, arsitektur, kontrak laporan, wireframe, repo + CI, spike screenshot → JSON, demo internal 60 detik |
| Sprint 1 · Alur inti | 22–28 Des 2026 (mulai 19 Des) | End-to-end di deployment publik tanpa login: buat insiden → unggah → 6 langkah → ask-back → review + 2 gerbang → 3 dokumen → Setujui → kirim → audit |
| Sprint 2 · Bukti | 29 Des–2 Jan | Semua 6 deliverable versi pertama: proposal, poster + QR, repo publik + README, deployment, video, surat orisinalitas + deklarasi AI; laporan evaluasi 10 kasus |
| Sprint 3 · Kunci | 3–6 Jan | 10 latihan penuh lulus, freeze fitur 4 Jan, unggah 5 Jan, submit sebelum 6 Jan 15.00 WIB |
| Operasi pasca-submit | sampai 19 Jan 2027 | Deployment publik tanpa login tetap hidup; pemantauan healthcheck dan perbaikan cepat |

**Keberlanjutan:** arsitektur satu aplikasi + Postgres + penyimpanan berkas privat di volume membuat biaya operasional rendah dan deploy dapat diulang. Setelah lomba, jalur pengembangan berikutnya adalah adapter live untuk RDAP/Web Risk/vision dengan persetujuan dan pemantauan biaya, integrasi sumber laporan publik yang beretika, serta perluasan bahasa/modul — tetap dengan prinsip dua gerbang manusia. Keberhasilan diukur dari waktu penyusunan laporan, kelengkapan tiga dokumen, dan tidak adanya dokumen keluar tanpa persetujuan.

---

## 9. Tim dan Pembagian Peran

| Peran | Tanggung jawab utama | Anggota |
|---|---|---|
| **A — Komando + Backend** | Orkestrator agen, tool layer, basis data, deployment, integrasi, CI | [Nama / NIM] |
| **B — Frontend + Desain** | Ruang insiden, alur approval, komponen UI, aksesibilitas, poster 4:5 | [Nama / NIM] |
| **C — AI + Evaluasi** | Ekstraksi vision, parser deterministik, confidence, fixture, 10 kasus uji | [Nama / NIM] |
| **D — Bukti + Demo** | Proposal, README, video satu take, QA, audit klaim, surat orisinalitas | [Nama / NIM] |

Semua anggota menulis kode dan wajib mampu menjelaskan alur agen dari unggah sampai dokumen siap. Identitas tim: **Tim BELA · Tech League 2026**.

---

## 10. Sumber Data dan Referensi

**Sumber primer angka masalah:**

1. Global Anti-Scam Alliance (GASA), *State of Scams in Indonesia 2026*, rilis 17 Nov 2026 — liputan Liputan6, 17 Nov 2026; Katadata, Des 2026; Bisnis.com, 22 Nov 2026. Dipakai untuk kerugian nasional Rp104,3 T, kenaikan 112% dari 2025, 3% korban melapor ke otoritas, dan 12% pelapor yang akhirnya menerima uang kembali.
2. IASC/OJK via Kontan, *IASC Terima 741.545 Laporan Scam, 80% Korban Lapor Setelah 12 Jam*, 17 Nov 2026. Dipakai untuk 80% korban baru melapor ke IASC setelah 12 jam.
3. Kepala Sekretariat Satgas PASTI OJK, dikutip Kontan, 17 Nov 2026. Dipakai untuk jendela emas 30–60 menit.
4. Radar Banyumas, 14 Des 2026 (data IASC per 31 Oktober 2026). Dipakai untuk 135 ribu laporan penipuan jual beli online dan kerugian Rp1,39 T.
5. OJK — Satgas PASTI dan Indonesia Anti-Scam Centre (iasc.ojk.go.id), sumber institusional pendukung untuk kanal pelaporan.

**Rujukan teknis:**

- `docs/SPEC.md` — spesifikasi produk, enam langkah, state machine, dua gerbang, kriteria penerimaan alur inti.
- `docs/ARCHITECTURE.md` — arsitektur, skema data, tool layer, API, keamanan, deployment.
- `docs/UX-FLOW.md` & `docs/WIREFRAME.md` — alur ruang insiden dan kontrak data UI.
- `docs/EXTRACTION-CONTRACT.md` v1.0 — kontrak `ReportDraft` dan confidence.
- `docs/EVALUATION-REPORT.md` — evaluasi 10 kasus sintetis (mock vision; batas klaim di §6).
- `docs/TEST-PLAN.md`, `docs/G2-ACCEPTANCE.md`, `docs/QA-STATUS.md`, `docs/qa-evidence/public/` — rencana dan bukti QA.
- `fixtures/` — data sintetis berlabel untuk demo dan pengujian.
