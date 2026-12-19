# BELA — Proposal Teknis

**Tech League 2026 · Software Development**
**Tim:** [Nama Tim] · **Anggota:** [Nama 1 / NIM 1], [Nama 2 / NIM 2], [Nama 3 / NIM 3], [Nama 4 / NIM 4]
**Tanggal:** [tanggal final] · **Tenggat:** 6 Januari 2027, 23:59 WIB
**Semua data, nama, nomor rekening, dan transaksi dalam dokumen ini adalah sintetis untuk demo.**

> **Target panjang:** 9–10 halaman A4 (batas resmi maks. 10 halaman termasuk lampiran).
> **Anggaran halaman:** Ringkasan eksekutif 0,7 · Masalah 1,2 · Solusi 1,8 · Agen vs manusia 1,0 · Arsitektur 1,8 · Alur & evaluasi 1,3 · Batas & etika 0,8 · Roadmap, tim & referensi 1,4. Saat ekspor PDF, kompres tabel dan hindari halaman kosong.

---

## Ringkasan Eksekutif

**BELA** adalah agen tanggap darurat untuk korban penipuan belanja online. Korban mengunggah bukti yang berserakan — screenshot chat, bukti transfer, mutasi, tautan — lalu agen menjalankan **enam langkah** untuk mengubahnya menjadi paket laporan siap kirim: Form IASC per rekening tujuan, surat pengaduan bank, dan aduan CekRekening. Agen bekerja sampai titik keputusan; manusia memeriksa, mengoreksi fakta, dan menekan **Setujui**. Setelah itu, dan hanya setelah itu, korban dapat mengirim email ke bank sebagai aksi eksplisit kedua.

Tagline produk: **Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

BELA tidak menjanjikan hasil dan tidak menggantikan proses resmi. BELA **mempercepat dan melengkapi laporan**: berkas disiapkan siap kirim, user yang mengirim, dan semua keluaran adalah **draft untuk diperiksa sebelum lapor**. Target utama: waktu dari unggah bukti sampai tiga dokumen siap **di bawah 5 menit**, dari rata-rata korban yang baru melapor setelah **12 jam**.

---

## 1. Latar Belakang dan Masalah

Penipuan belanja online menimbulkan kerugian dalam skala nasional dan sangat cepat mengubah korban menjadi pihak yang paling dirugikan karena kehilangan waktu. Angka yang kami rujuk:

| Fakta | Angka | Sumber/acuan |
|---|---:|---|
| Kerugian penipuan digital nasional | **Rp104,3 T** per tahun | OJK, 2026 (dikutip di README) |
| Kenaikan dibanding 2025 | **112%** | README |
| Korban yang baru melapor ke IASC setelah 12 jam | **80%** | README; angka masalah tim |
| Pelapor yang melapor ke otoritas | **3%** | README; angka masalah tim |
| Pelapor yang akhirnya menerima uang kembali | **12%** | README; angka masalah tim |
| Jendela emas perpindahan uang | **30–60 menit** | README; angka masalah tim |

**Masalah intinya bukan kekurangan informasi.** Korban sudah punya bukti, tetapi bukti itu tersebar di screenshot chat, aplikasi bank, dan mutasi rekening; formatnya campur; dan alur pelaporan memakan waktu. Saat korban masih mencoba merangkum kronologi dan mencari formulir yang tepat, jendela emas 30–60 menit terus menutup.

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

**Bentuk sistem:** satu aplikasi **Next.js (App Router, TypeScript)** yang menyatukan UI ruang insiden, route API `/api/...`, orkestrator agen, dan tool layer; didukung **Postgres** untuk data/state/audit dan **object storage privat** untuk bukti serta PDF. Semua route insiden memerlukan cookie sesi `HttpOnly` yang dimiliki insiden; tidak ada login/akun.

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
Postgres (data, state,         Object storage privat        (*butuh persetujuan Gerbang 2)
audit append-only, approval)   (bukti, PDF draf/final)
```

### Tool layer deterministik

| Tool | Fungsi | Sifat / guard |
|---|---|---|
| `vision.extract` | Baca screenshot/transfer/mutasi → field + confidence; parser deterministik untuk nominal, rekening, tanggal | Cache per hash; fallback jujur; tidak mengarang |
| `rdap.lookup` | Umur domain, registrar, status | Read-only; timeout + cache; gagal = `unavailable` |
| `webrisk.lookup` | Verdict keamanan URL | `unknown` bukan `safe`; cache |
| `laporan.search` | Cari riwayat laporan rekening/telepon | Basis data demo sintetis berlabel; tampilan termask |
| `pdf.render` | Render tiga dokumen inti ke PDF | Deterministik; DRAF sebelum Setujui; hash tercatat |
| `smtp.send` | Kirim dokumen final ke email bank | **Wajib approval Gerbang 2 + hash cocok**; idempoten |
| `calendar.schedule` | Jadwalkan follow-up | **Wajib approval**; menyimpan jadwal/pengingat |

### Prinsip rekayasa

- **Gerbang ditegakkan di server**, bukan hanya UI: `smtp.send` dan unduhan final menolak tanpa persetujuan valid dan hash yang cocok.
- **Jejak audit append-only**: langkah agen, panggilan tool (input teredaksi/output/status/durasi), pertanyaan-jawaban, koreksi fakta (nilai lama → baru), persetujuan, render, pengiriman.
- **Kontrak data mengikat**: `ReportDraft` v1.0 (9 field wajib, `ExtractedField` dengan sumber/confidence/verifikasi), JSON Schema + fixture sintetis; status UI dipetakan dari status kontrak.
- **Mode demo dapat diulang**: tool default mode fixture untuk demo; live opsional lewat environment; kegagalan eksternal ditampilkan jujur; email sandbox hanya ke alamat demo terkendali.
- **Mode gagal jujur**: bukti kurang → ask-back atau blocker; tool gagal → `unavailable/unknown`; render/SMTP gagal → pesan jelas, status tidak berpindah palsu.
- **Privasi sejak awal**: consent eksplisit, minimisasi data, KTP diblur di layar review dan tidak dilampirkan otomatis, auto-hapus 24 jam, tombol hapus seketika, tanpa PII di URL/log.
- **CI & kualitas**: lint, typecheck, test, build di GitHub Actions; unit test state machine dan kontrak; smoke API end-to-end untuk G2.

**Stack ringkas:** Next.js (App Router) + TypeScript · Postgres (skema migrasi SQL) · object storage privat (adapter lokal/S3-compatible) · render PDF tanpa browser headless · deployment publik tanpa login di **Railway** dengan healthcheck `/api/health` (target hidup sampai 19 Jan 2027).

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
- **10/10 latihan alur inti lulus** di deployment publik tanpa login.
- Deployment publik tanpa login hidup sampai **19 Jan 2027**.

**Rencana evaluasi yang dijalankan tim:**

| Evaluasi | Cakupan | Kriteria lulus |
|---|---|---|
| 10 latihan alur inti (T01–T10) | Consent, unggah, ekstraksi, kronologi, 3 tool pemeriksaan, jalur, 3 dokumen, Gerbang 1, Gerbang 2, kirim + waktu | Semua langkah lulus dengan bukti log/tangkapan layar; 10 putaran penuh pada G4 |
| 3 skenario fixture sintetis (F1–F3) | Kasus standar, bukti kurang, multi-bukti/duplikat & dua rekening | Tidak ada fakta karangan; dokumen konsisten; duplikat tidak menggandakan |
| Kasus tepi (E01–E12) | Bukti kurang, tool error, file tidak didukung, duplikat, percobaan kirim sebelum Setujui, klik ganda, SMTP gagal, refresh, audit klaim, layar ponsel | Error state jujur; guard menolak dengan benar; 0 kebocoran dokumen |
| 10 kasus uji ekstraksi | Kontrak `ReportDraft` v1.0, parser deterministik, konflik, confidence | Akurasi field wajib, tidak ada nilai karangan, confidence sesuai aturan |
| **Hasil evaluasi ekstraksi (teruji, mock vision)** | **10/10 kasus lulus ekspektasi; `validateReportDraft` 10/10 `ok`; 123 pemeriksaan field: 107 benar, 0 salah, 16 kosong sesuai ekspektasi, 0 terlewat; 9 field wajib: 75 benar, 0 salah, 15 kosong sesuai; 3/3 anti-jebakan lolos; 18 pertanyaan ask-back prioritas tinggi; 1 konflik tidak dipilih otomatis; fallback OCR ≤0,70; 1 bukti tidak terbaca ditandai jujur** | Semua ekspektasi kasus terpenuhi tanpa field salah/terlewat. **Catatan jujur:** seluruh data sintetis dan 10 fixture memakai transkrip `mock_vision` (bukan OCR/LLM asli); provider live belum diuji ke layanan produksi. Ini uji regresi kontrak/parser/fallback, **bukan klaim akurasi lapangan** |
| Audit internal | Klaim terlarang, data sintetis, secret, KTP blur, mapping status UI | Lulus checklist rubrik & klaim |

**Catatan status bukti:** evaluasi ekstraksi 10 kasus sintetis sudah dijalankan dan dilaporkan di `docs/EVALUATION-REPORT.md` (semua data sintetis; provider vision di-mock, adapter live hanya diuji ke server lokal; bukan estimasi akurasi populasi/lapangan). Pengujian end-to-end 10 latihan alur inti, 3 skenario fixture, kasus tepi, smoke API, dan deployment publik sedang berjalan menuju G2/G3; hasil nyata dicatat di `docs/QA-STATUS.md` dan `docs/TEST-PLAN.md`. Proposal ini tidak mengklaim angka hasil end-to-end sebelum diukur; bukti final dilampirkan di repositori dan video demo.

---

## 7. Batasan, Etika, dan Kepercayaan

**Yang dengan sengaja tidak dibangun sampai 6 Jan 2027:** auto-submit ke portal IASC/CekRekening/instansi; voice call ke call center bank; aplikasi mobile native; semua modus scam sekaligus; dompet digital/integrasi pembayaran; nasihat hukum atau jaminan hasil; akun/tim; draft LP lengkap (hanya panduan/tautan); follow-up otomatis tanpa persetujuan.

**Batas klaim yang ditegakkan di produk, dokumen, demo, dan UI:**

- BELA **mempercepat dan melengkapi laporan** — bukan menjamin uang kembali.
- **Berkas siap kirim, user yang mengirim** — BELA tidak tersambung dan tidak mengirim otomatis ke IASC atau portal resmi.
- **Draft untuk diperiksa sebelum lapor** — bukan pengganti kuasa hukum.
- Temuan RDAP/Web Risk/laporan adalah **indikasi, bukan putusan hukum**; `unknown`/gagal bukan `safe`.

**Etika data:** consent eksplisit sebelum unggah; hanya field yang perlu masuk berkas; KTP diblur di layar review; auto-hapus 24 jam + hapus seketika; data demo 100% sintetis dan berlabel; tidak ada secret/kunci di repo; log tanpa PII; akses hanya lewat ID acak + cookie HttpOnly.

---

## 8. Roadmap dan Keberlanjutan

| Tahap | Tanggal | Hasil utama |
|---|---|---|
| Sprint 0 · Fondasi | 18–21 Des 2026 | Spesifikasi, arsitektur, kontrak laporan, wireframe, repo + CI, spike screenshot → JSON, demo internal 60 detik |
| Sprint 1 · Alur inti | 22–28 Des 2026 (mulai 19 Des) | End-to-end di deployment publik tanpa login: buat insiden → unggah → 6 langkah → ask-back → review + 2 gerbang → 3 dokumen → Setujui → kirim → audit |
| Sprint 2 · Bukti | 29 Des–2 Jan | Semua 6 deliverable versi pertama: proposal, poster + QR, repo publik + README, deployment, video, surat orisinalitas + deklarasi AI; laporan evaluasi 10 kasus |
| Sprint 3 · Kunci | 3–6 Jan | 10 latihan penuh lulus, freeze fitur 4 Jan, unggah 5 Jan, submit sebelum 6 Jan 15.00 WIB |
| Operasi pasca-submit | sampai 19 Jan 2027 | Deployment publik tanpa login tetap hidup; pemantauan healthcheck dan perbaikan cepat |

**Keberlanjutan:** arsitektur satu aplikasi + Postgres + object storage membuat biaya operasional rendah dan deploy dapat diulang. Setelah lomba, jalur pengembangan berikutnya adalah adapter live untuk RDAP/Web Risk/vision dengan persetujuan dan pemantauan biaya, integrasi sumber laporan publik yang beretika, serta perluasan bahasa/modul — tetap dengan prinsip dua gerbang manusia. Keberhasilan diukur dari waktu penyusunan laporan, kelengkapan tiga dokumen, dan tidak adanya dokumen keluar tanpa persetujuan.

---

## 9. Tim dan Pembagian Peran

| Peran | Tanggung jawab utama | Anggota |
|---|---|---|
| **A — Komando + Backend** | Orkestrator agen, tool layer, basis data, deployment, integrasi, CI | [Nama / NIM] |
| **B — Frontend + Desain** | Ruang insiden, alur approval, komponen UI, aksesibilitas, poster 4:5 | [Nama / NIM] |
| **C — AI + Evaluasi** | Ekstraksi vision, parser deterministik, confidence, fixture, 10 kasus uji | [Nama / NIM] |
| **D — Bukti + Demo** | Proposal, README, video satu take, QA, audit klaim, surat orisinalitas | [Nama / NIM] |

Semua anggota menulis kode dan wajib mampu menjelaskan alur agen dari unggah sampai dokumen siap.

---

## 10. Referensi Internal

- `README.md` — ringkasan produk, angka masalah, definisi selesai.
- `docs/SPEC.md` — spesifikasi produk, 6 langkah, state machine, 2 gerbang, kriteria penerimaan G2.
- `docs/ARCHITECTURE.md` — arsitektur, skema data, tool layer, API, keamanan, deployment.
- `docs/UX-FLOW.md` & `docs/WIREFRAME.md` — alur ruang insiden dan kontrak data UI.
- `docs/EXTRACTION-CONTRACT.md` v1.0 — kontrak `ReportDraft` dan confidence.
- `docs/EVALUATION-REPORT.md` — evaluasi 10 kasus sintetis (107 benar / 0 salah / 16 kosong sesuai; mock vision, batas klaim di §6).
- `docs/TEST-PLAN.md`, `docs/G2-ACCEPTANCE.md`, `docs/QA-STATUS.md` — rencana & bukti QA.
- `docs/RUBRIC-AUDIT.md`, `docs/DELIVERABLES.md` — matriks rubrik dan checklist deliverable.
- `fixtures/` — data sintetis berlabel untuk demo dan pengujian.
