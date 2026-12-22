# BELA: Spesifikasi Produk (SPEC)

> Versi: 0.1, Sprint 0 (G1, 21 Des 2026) · Pemilik: BELA Backend
> Status: **draf untuk dikunci di G1**; bagian privasi/keamanan, batas unggah, ask-back, follow-up, dan kriteria 10 disinkronkan 20 Des 2026 pasca-remediasi audit (main `2d40b79`). Acuan: [README.md](../README.md), [SPRINT-0.md](SPRINT-0.md), memo keputusan tim.
> Semua contoh data, nama, nomor rekening, domain, dan angka di dokumen ini **sintetis** dan hanya untuk demo.

---

## 1. Ringkasan

**BELA** adalah agen tanggap darurat penipuan belanja online. Korban mengunggah bukti yang berserakan (screenshot chat, bukti transfer, mutasi, tautan). Agen bekerja dalam enam langkah sampai menghasilkan paket laporan siap kirim, Form IASC per rekening tujuan, surat pengaduan bank, dan aduan CekRekening, lalu **berhenti**. Manusia memeriksa fakta dan menekan **Setujui**. Tidak ada dokumen yang keluar sebelum itu.

Kalimat produk: **Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

- **Rute publik (diperbarui 21 Des 2026):** Landing: https://web-production-25e004d4.up.railway.app/ · Demo aplikasi (ruang insiden): https://web-production-25e004d4.up.railway.app/ruang-insiden · Alias lama `/landing` → `/` dan `/demo` → `/ruang-insiden` berupa redirect permanen 308. Aset publik tetap di `/landing/...`. Rute ini live sejak deploy `da91388f-cde9-48be-9e16-3a857ea92945` SUCCESS (21 Des 2026, CI `50887029529` success).
- **Bahasa visual ruang insiden (diperbarui 22 Des 2026, live):** `/ruang-insiden` memakai token dan bahasa visual landing "Meja Periksa" (font Plus Jakarta Sans lokal, gradien mint/seafoam + kontur SVG dekoratif `aria-hidden`, header dengan logo lockup + menu anchor landing + CTA kembali ke landing, kartu berlapis, footer teal gelap, layar error/loading bermerek). Perubahan ini visual saja: API, state machine, data, label tombol penting, dan alur tidak berubah. Live sejak deploy `6e02163f-152a-4755-a9a1-115c60b84e7c` SUCCESS (main `bef5075`, CI `51086575621` success). Detail di `docs/DESIGN.md` §13; status verifikasi lokal di `docs/QA-STATUS.md` dan `docs/TEST-PLAN.md` §3g.

- **Metrik utama:** waktu dari unggah bukti sampai tiga dokumen siap **< 5 menit** (dari rata-rata 12 jam).
- **Definisi selesai:** < 5 menit dari unggah ke tiga dokumen siap; **0 dokumen terkirim tanpa Setujui**; 10/10 latihan alur inti lulus; deployment publik tanpa login hidup sampai 19 Jan 2027.
- **Batas klaim:** BELA mempercepat dan melengkapi laporan; berkas siap kirim, user yang mengirim; semua keluaran adalah draft untuk diperiksa sebelum lapor. Tidak ada janji uang kembali, tidak ada klaim tersambung ke IASC, tidak ada nasihat hukum.

---

## 2. Aktor dan tanggung jawab

| Aktor | Peran |
|---|---|
| **Korban / pelapor** (bisa dibantu keluarga) | Pemilik sesi. Mengunggah bukti, menjawab pertanyaan, memvalidasi fakta di Gerbang 1, menekan **Setujui** di Gerbang 2, memilih kanal kirim. |
| **Agen BELA** (orkestrator 6 langkah) | Membaca bukti, menyusun kronologi, memeriksa lawan transaksi, memilih jalur laporan, merakit dokumen, lalu berhenti di gerbang manusia. Tidak pernah menekan kirim. |
| **Tool layer** | Tujuh tool deterministik (lihat §9 dan [ARCHITECTURE.md](ARCHITECTURE.md)): input/output terdefinisi, tercatat di jejak audit, dapat gagal dengan jujur. |
| **Sistem / backend** | Menegakkan state machine, gerbang manusia, persetujuan yang terikat ke isi dokumen, retensi data, dan jejak audit. |
| **Pemeriksa (manusia)** | Pada Gerbang 1 dan 2, manusia (korban/keluarga) adalah satu-satunya pihak yang dapat menyetujui kebenaran fakta dan pengiriman. |

Tidak ada login/akun: sesi bersifat anonim dan diakses lewat tautan insiden yang tak bisa ditebak (lihat ARCHITECTURE §7–8).

---

## 3. Alur utama (happy path)

1. Korban membuka landing di `/` lalu menekan **Mulai buat laporan** ke `/ruang-insiden` (langsung ke ruang insiden juga bisa), menyetujui **consent** (data dipakai hanya untuk merakit laporan; dihapus otomatis 24 jam; bisa hapus seketika).
2. Korban mengunggah bukti: screenshot chat, bukti transfer, mutasi (PDF/gambar), tautan.
3. Agen menjalankan **langkah 1–5** (§4). Jika ada data kurang, agen **bertanya balik** secara spesifik dan status kembali ke `menunggu` (§6).
4. Agen selesai bekerja dan berhenti di layar review; status kembali `menunggu` (menunggu persetujuan). Korban memeriksa di **Gerbang 1** (validasi fakta, semua field bisa dikoreksi, skor keyakinan terlihat) dan **Gerbang 2** (persetujuan kirim).
5. Setelah **Setujui** ditekan (status `disetujui`), sistem merender dokumen final dan mengizinkan pengiriman: unduh PDF, kirim email ke bank melalui `smtp.send`, dan menjadwalkan follow-up melalui `calendar.schedule` (berkas `.ics` dapat diunduh lewat `GET /api/incidents/:id/follow-up.ics` dengan cookie sesi; email pengingat belum dikirim otomatis, `reminderEmailSent: false`). Setelah pengiriman email berhasil, status `terkirim`.
6. Korban dapat menyalin ringkasan 3 poin tiap dokumen ke WhatsApp dan mengikuti follow-up yang dijadwalkan.

**Error state jujur:** kegagalan apa pun (unggah, parsing, tool eksternal, render, kirim) ditampilkan apa adanya dengan langkah pulih; sistem tidak pernah mengarang hasil atau menandai sukses palsu.

---

## 4. Enam langkah agen

Setiap langkah adalah handler terpisah di orkestrator, memanggil tool lewat tool layer, dan menulis jejak audit. Langkah tidak boleh melompati gerbang manusia.

### Langkah 1, Kumpulkan bukti
- **Input:** berkas yang diunggah korban per insiden.
  - Jenis: gambar `PNG/JPG/WEBP`, `PDF` (maks. 10 halaman per berkas), teks tautan.
  - Batas: **maks. 20 bukti total per kasus (termasuk KTP)**, maks. 10 MB per berkas, body multipart maks. 25 MB; total unggahan dibatasi agar hemat kuota. Duplikat dicek sebelum kuota (tidak memakan kuota).
  - Setiap bukti punya `evidenceId`, nama berkas, jenis (`screenshot_chat`, `bukti_transfer`, `mutasi`, `tautan`, `ktp`), hash SHA-256, waktu unggah.
- **Proses:**
  - Validasi tipe **magic bytes** (PNG/JPEG/WebP/PDF/teks) terhadap MIME klien (mismatch 415), ukuran, duplikat (hash SHA-256 sama = satu bukti; respons 200 bila semua duplikat, 201 bila ada bukti baru; audit `evidence.duplicate`).
  - Normalisasi: gambar disimpan di penyimpanan berkas lokal privat (volume). **KTP tidak menyimpan byte mentah**: hanya metadata/hash + pratinjau SVG terblur generik.
  - Ekstraksi: `vision.extract` untuk screenshot/transfer → kandidat field dengan confidence per field; parser deterministik untuk **nominal**, **nomor rekening**, **tanggal/waktu**, **bank**, **nomor telepon** (aturan parser: pemisah ribuan Indonesia, awalan Rp, format `••••` pada nomor tersamar, tanggal `DD/MM/YYYY` dan variasi umum).
  - `mutasi.parse` membaca mutasi (baris debit/kredit, tanggal, lawan, nominal).
  - `pdf.parse` membaca PDF teks; PDF hasil pindai diperlakukan sebagai gambar (jalan vision) bila memungkinkan.
- **Output:** kartu bukti (evidence cards) + daftar field terekstrak (`ExtractedField`) + potensi konflik antar-bukti.
- **Aturan:** nilai hasil parser deterministik mengalahkan nilai LLM bila keduanya ada tetapi berbeda; perbedaan dicatat sebagai `konflik` dan wajib divalidasi manusia. Berkas yang tidak terbaca tidak dikarang; agen menandai dan bertanya (bila relevan).

### Langkah 2, Susun kronologi
- **Input:** field terekstrak, teks bukti, jawaban korban sebelumnya.
- **Proses:**
  - Menggabungkan fakta ke kontrak JSON laporan (§8): data korban, transaksi, rekening tujuan, kanal penipuan, kronologi kejadian (`timeline`).
  - Menyusun urutan kejadian (waktu transaksi, waktu komunikasi, waktu sadar).
  - Menandai fakta yang **belum ada** (`missingFields`) dan fakta yang **berkonflik**.
  - Menyusun pertanyaan lanjutan yang spesifik bila ada data wajib yang kosong (`openQuestions`, §6).
  - Jika bukti transaksi tidak ada → agen **berhenti dan meminta**, tidak mengarang nominal/waktu/rekening.
- **Output:** draf kronologi + `missingFields` + `openQuestions`.
- **Fail:** bila tidak ada data yang cukup untuk melanjutkan, status insiden kembali `menunggu` dan agen menunggu jawaban korban.

### Langkah 3, Periksa lawan transaksi
- **Input:** domain/URL dari bukti, nomor rekening tujuan, nomor telepon lawan transaksi.
- **Tool:**
  - `rdap.lookup` untuk setiap domain unik → umur domain (`ageDays`, `registeredAt`, registrar, status). Domain berumur beberapa hari ditampilkan sebagai sinyal risiko.
  - `webrisk.lookup` untuk setiap URL unik → verdict `safe | suspicious | malicious | unknown` + jenis ancaman.
  - `laporan.search` untuk nomor rekening dan nomor telepon → daftar kecocokan pada basis data laporan (demo: basis data **sintetis berlabel**; produksi: sumber publik dan kemitraan). Setiap temuan diberi label sumber dan catatan "indikasi, bukan putusan hukum".
- **Prinsip:** hasil tool bersifat informasi pendukung, bukan putusan hukum dan bukan janji hasil. `unknown`/gagal bukan `safe`. Semua temuan dicatat dengan sumber + waktu cek.
- **Output:** kartu "lawan transaksi" berisi temuan per domain/URL/rekening/telepon.
- **Fail:** tool timeout/tidak tersedia → hasil `unavailable`, ditandai jujur di UI dan jejak audit; demo memakai mode fixture/cache. Agen tidak memblokir langkah 4–5 hanya karena tool eksternal gagal, tetapi temuan yang gagal ditampilkan apa adanya.

### Langkah 4, Pilih jalur laporan
- **Input:** fakta terverifikasi awal, jumlah rekening tujuan unik, kanal/bank.
- **Proses (`route.plan` deterministik):**
  - **Form IASC**: satu formulir **per rekening tujuan unik** (bank + nomor rekening). Wajib jika rekening tujuan ada.
  - **Surat pengaduan bank**: ditujukan ke bank dari rekening tujuan, memohon pemeriksaan/penahanan dana; satu surat per bank tujuan (jika lebih dari satu rekening di bank berbeda, satu per bank).
  - **Aduan CekRekening**: ringkasan data rekening lawan dan riwayat laporan untuk ikut mengisi basis data publik; dibuat bila nomor rekening tujuan ada.
  - **Draft LP (opsional, prioritas potong #2)**: hanya ditampilkan sebagai tautan panduan bila korban memilih; bukan bagian paket tiga dokumen inti.
  - Menyediakan tautan resmi/deep link ke formulir IASC dan CekRekening; **tidak ada autofill otomatis ke portal mana pun**.
- **Output:** daftar dokumen yang akan dirakit + alasan singkat per dokumen; korban dapat mencentang/menghapus dokumen non-inti di Gerbang 1 (Form IASC, surat bank, dan aduan CekRekening adalah paket inti).

### Langkah 5, Rakit dokumen
- **Input:** fakta terkunci untuk draf, jalur laporan, bukti terlampir, template versi tetap.
- **Proses:**
  - `template.fill`: mengisi template Bahasa Indonesia awam; kronologi ditulis sebagai narasi singkat dari timeline; setiap dokumen punya **ringkasan 3 poin** dan tombol **salin ke WhatsApp** (frontend).
  - `pdf.render`: merender PDF. Sebelum **Setujui**, dokumen adalah **pratinjau ber-watermark `DRAF: BELUM DISETUJUI`** dan tidak dapat dikirim/diunduh sebagai berkas final (lihat §5 Gerbang 2). Setelah Setujui, `pdf.render` merender versi **final** dari snapshot yang disetujui.
  - Melampirkan bukti pendukung (KTP tidak disimpan mentah dan tidak dilampirkan otomatis; pratinjau KTP adalah SVG terblur; hanya field yang perlu masuk berkas).
- **Output:** 3 dokumen (atau sesuai jalur) dalam `documents` dengan `docType`, versi, hash SHA-256, status draf/final.
- **Aturan:** setiap koreksi fakta di Gerbang 1 atau perubahan pilihan dokumen **merender ulang** draf dan **membatalkan persetujuan** yang ada (bila sudah pernah disetujui). Tidak ada dokumen final tanpa persetujuan yang cocok dengan hash-nya.

### Langkah 6, Berhenti untuk manusia
- **Input:** paket dokumen draf + rangkuman temuan + daftar field berkeyakinan rendah.
- **Proses:** menampilkan layar review; membuka **Gerbang 1** dan **Gerbang 2**; menunggu aksi manusia. Setelah **Setujui**, sistem (bukan agen) menjalankan `smtp.send` untuk email bank dan `calendar.schedule` untuk follow-up, hanya atas permintaan eksplisit korban dan dengan token persetujuan yang valid.
- **Output:** status `disetujui`, lalu `terkirim` setelah pengiriman berhasil; jadwal follow-up + berkas `.ics` tersimpan dan dapat diunduh lewat endpoint ber-sesi (tombol **Unduh kalender (.ics)**); envelope `pengiriman.followUp` jujur menyatakan `reminderEmailSent: false` (email pengingat belum dikirim otomatis).
- **Larangan keras:** agen tidak pernah menekan kirim, tidak pernah mengirim tanpa persetujuan, tidak pernah auto-submit ke portal resmi (IASC/CekRekening/polisi), dan tidak pernah mengirim follow-up tanpa dasar persetujuan pengiriman.

---

## 5. Status insiden dan state machine

Empat status yang terlihat pengguna:

| Status | Arti | Yang terjadi |
|---|---|---|
| `menunggu` | Agen tidak sedang berjalan; sistem menunggu tindakan manusia | Sub-status jujur yang ditampilkan UI: `menunggu bukti`, `menunggu jawaban Anda` (ask-back), `menunggu persetujuan Anda` (layar review, Gerbang 1 & 2), atau `terhenti, perlu dicoba lagi` (error yang bisa dicoba ulang). Korban mengunggah/menjawab/memeriksa/menekan Setujui. |
| `memeriksa` | Agen sedang menjalankan langkah 1–6 (run aktif) | Timeline agen berjalan; timer berjalan; korban boleh menambah bukti (diantrikan). |
| `disetujui` | Manusia menekan **Setujui** di Gerbang 2; berkas terkunci | Persetujuan tercatat (aktor, waktu, hash dokumen). Dokumen final tersedia; pengiriman adalah aksi eksplisit kedua (`Kirim ke bank`) dan diizinkan. |
| `terkirim` | Pengiriman berhasil | `smtp.send` sukses (ada `messageId`), follow-up terjadwal. Status terminal untuk insiden ini. |

**Transisi resmi** (ditegakkan server; transisi lain ditolak):

| Dari | Ke | Syarat (guard / event) |
|---|---|---|
|, (baru) | `menunggu` | Insiden dibuat dengan consent. |
| `menunggu` | `memeriksa` | Event `run.started`: ada bukti baru, semua jawaban ask-back lengkap, tombol "Coba lagi", atau agen diminta melanjutkan. |
| `memeriksa` | `menunggu` | Event `run.waiting_user`: agen mengajukan pertanyaan wajib (ask-back), selesai di gerbang (menunggu persetujuan), atau berhenti karena error yang bisa dicoba lagi. |
| `menunggu` | `disetujui` | Hanya event `gate2.approved` oleh manusia: review selesai, tidak ada blocker wajib yang belum diselesaikan, dan daftar hash dokumen final yang dirender valid. |
| `disetujui` | `menunggu` | Event `approval.revoked`: koreksi fakta / perubahan dokumen / pembatalan persetujuan; persetujuan lama otomatis tidak berlaku dan kembali ke layar review (Gerbang 2 wajib diulang). |
| `disetujui` | `terkirim` | Hanya event `delivery.sent` dari `smtp.send` yang berhasil dengan token persetujuan yang cocok; tidak dari status lain. |
| `terkirim` |, | Terminal; koreksi setelah terkirim = insiden baru. |

**Invarian:**
1. `terkirim` hanya bisa dicapai dari `disetujui`, dan hanya setelah `smtp.send` sukses.
2. Tidak ada dokumen final yang keluar (unduh final, email, lampiran) sebelum **Setujui**; pratinjau sebelum Setujui selalu ber-watermark DRAF dan tidak dapat dikirim.
3. Persetujuan terikat pada `sha256` isi dokumen + snapshot fakta; perubahan apa pun mencabutnya (`disetujui → menunggu`) dan mewajibkan Setujui ulang.
4. Kegagalan pengiriman **tidak** mengubah status ke `terkirim`; status tetap `disetujui` dengan `lastError` jujur dan bisa dicoba ulang secara idempoten.
5. Status tidak pernah melompati `menunggu → memeriksa → menunggu → disetujui → terkirim` sesuai tabel di atas; tidak ada auto-approve dan tidak ada auto-submit.

---

## 6. Perilaku bertanya balik saat data kurang (ask-back)

Agen **bertanya spesifik, bukan mengarang**. Pertanyaan muncul pada langkah 2 (dan bila perlu langkah 1/4) ketika data wajib untuk dokumen atau kronologi tidak ada, ambigu, atau berkonflik.

**Data yang wajib ada untuk paket inti:**
- identitas pelapor (nama; kontak seperti email/telepon untuk korespondensi bila dikirim email, minimal salah satu kontak),
- nominal kerugian,
- waktu transaksi (minimal tanggal; idealnya jam),
- rekening tujuan / bank tujuan (minimal satu rekening tujuan untuk Form IASC & CekRekening; atau keterangan bahwa penipuan non-rekening → jalur dokumen disesuaikan atau agen menyatakan tidak lengkap),
- bukti transaksi (bukti transfer/mutasi). **Jika bukti transaksi tidak ada, agen berhenti, meminta bukti, dan tidak mengarang.**

**Aturan ask-back:**
1. Pertanyaan ditulis dalam Bahasa Indonesia awam, spesifik, menyebut alasan singkat ("Agar Form IASC mencantumkan nominal yang benar, berapa total uang yang ditransfer?").
2. Maksimal **3 pertanyaan prioritas tinggi berstatus terbuka sekaligus**; diutamakan satu per field. Pertanyaan tinggi sisanya disimpan berstatus `antrean` (tidak ditampilkan) dan dipromosikan otomatis saat batch aktif dijawab/dilewati. Setiap pertanyaan punya `id`, `field`, `question`, `reason`.
3. Formulir jawaban menyediakan opsi cepat (mis. "tidak tahu", "tidak yakin"), korban boleh melewati (jawaban `skipped`). Jawaban penolakan/panik ("tidak tahu", "gak ada", "lupa", "skip", dll.) tidak pernah dijadikan fakta, server menolak (`VALIDATION_ERROR`) atau memperlakukannya sebagai lewati; jawaban untuk pertanyaan `antrean`, jawaban duplikat, atau tanpa jawaban baru ditolak 400 `VALIDATION_ERROR`. Jawaban valid disimpan sebagai fakta dengan `source: user_input`, `verification: terkonfirmasi` (atau dikoreksi saat Gerbang 1).
4. Saat pertanyaan wajib diajukan dan belum dijawab, agen selesai dengan `run.waiting_user` dan status insiden kembali ke `menunggu` (menunggu jawaban); run berhenti di titik itu dan kembali `memeriksa` setelah jawaban masuk. Draf parsial boleh ditampilkan sebagai pratinjau ber-watermark DRAF dengan penanda `[BELUM ADA]` pada field kosong, tetapi tidak dapat disetujui (Gerbang 2 terkunci) atau dikirim sampai field wajib terisi.
5. Jika korban memilih "tidak tahu" atau tidak menjawab setelah **2 kali** pengingat dalam sesi, field ditandai belum terselesaikan dan muncul sebagai **blocker** di Gerbang 1; agen tidak boleh mengisinya dengan tebakan. Gerbang 2 terkunci selama blocker wajib ada.
6. Konflik antar-bukti (mis. nominal transfer vs mutasi berbeda) tidak dipilih otomatis: keduanya ditampilkan dan ditanyakan/divalidasi di Gerbang 1.
7. Pertanyaan dan jawaban tercatat di jejak audit (`openQuestions` → `answers`).

Contoh pertanyaan sintetis:
- "Ada rekening tujuan lain?" (memo contoh)
- "Berapa total uang yang ditransfer, dan kapan? (Contoh: Rp18.500.000, 14/12/2026 19:42)"
- "Boleh unggah bukti transfer atau mutasi? Tanpa itu nominal dan waktu tidak bisa dipastikan."

---

## 7. Dua gerbang manusia

### Gerbang 1, Validasi fakta
- Tampilan: semua field dari kontrak laporan, masing-masing dengan **nilai, sumber bukti, skor keyakinan (0–1), status verifikasi** (`belum_diverifikasi`, `terkonfirmasi`, `dikoreksi`, `konflik`).
- **Setiap field bisa dikoreksi** korban; koreksi mencatat `corrected_by` (sesi anonim) + `corrected_at` + nilai lama/baru di audit.
- Skor keyakinan terlihat jelas (label kontrak final: **Tinggi ≥ 0,85**; **Sedang 0,70–0,84** disorot di Gerbang 1; **Rendah < 0,70** wajib dikonfirmasi manusia dan field wajib memicu ask-back `priority: "tinggi"`). Field berkeyakinan rendah atau berkonflik disorot dan wajib dikonfirmasi/dikoreksi.
- Field foto identitas/KTP diblur di layar review (byte mentah KTP tidak disimpan); hanya field yang perlu masuk berkas.
- Aksi: simpan & rakit ulang draf. Mengubah fakta setelah Gerbang 2 mencabut persetujuan (`approval.revoked`; status kembali `menunggu`, layar review).
- **Gerbang 1 tidak mengubah status** (status tetap `menunggu` selama layar review); ia menandai fakta siap atau masih ada blocker.

### Gerbang 2, Persetujuan kirim
- Muncul setelah semua blocker wajib selesai: ringkasan isi tiga dokumen (ringkasan 3 poin), daftar dokumen + hash/versi, kanal kirim (unduh / email bank), dan pernyataan singkat bahwa ini draft untuk diperiksa.
- Satu tombol eksplisit **Setujui** (plus "Batalkan/Tinjau ulang"). Tidak ada persetujuan otomatis, tidak ada default setuju, tidak ada countdown yang menyetujui sendiri.
- Saat ditekan: sistem mencatat `approvals` (gate 2: aktor sesi, waktu, `documentHashes[]`, `factsSnapshotHash`) lewat event `gate2.approved` (`menunggu → disetujui`) dan merender dokumen **final** dari snapshot tersebut. Semua hash harus cocok dengan dokumen yang ditampilkan.
- **Tidak ada dokumen keluar sebelum Setujui:** sebelum gerbang ini lulus, satu-satunya berkas yang bisa dilihat adalah pratinjau ber-watermark DRAF; endpoint unduh final, `smtp.send`, dan `calendar.schedule` menolak tanpa token persetujuan valid.
- `smtp.send` juga menolak bila isi dokumen berubah setelah persetujuan (hash tidak cocok).

---

## 8. Kontrak JSON laporan (final, `EXTRACTION-CONTRACT.md` v1.0)

> Catatan koordinasi: kontrak final dikunci bersama BELA AI di [`docs/EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) v1.0 (JSON Schema `spikes/chat-to-json/schema/laporan.schema.json`, 3 fixture sintetis + output). Dokumen itu yang mengikat; backend mengikuti di `src/lib/contracts/report.ts`. Bagian ini merangkum keputusan final untuk pembaca SPEC.

**Acuan mengikat:** [`docs/EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) **v1.0** (milik BELA AI), JSON Schema `spikes/chat-to-json/schema/laporan.schema.json`, dan tiga fixture sintetis di `fixtures/` + output di `spikes/chat-to-json/output/`. Bagian ini merangkum kontrak final yang diikuti backend (`src/lib/contracts/report.ts`).

**Bentuk utama:** `ReportDraft` (camelCase) dengan `schemaVersion: "1.0"`, `caseId`, `createdAt` (keduanya diisi backend saat membuat `ReportDraft`), `sintetis` + `label` (penanda data uji/fixture), `incidentStatus` (ekstraktor selalu mengeluarkan `menunggu`; transisi milik backend), `extraction`, `evidence`, `victim`, `incident`, `counterparty`, `timeline`, `missingFields`, `openQuestions`, `kelengkapan`.

- `victim`: `name`, `phone` (wajib), `email` (opsional), `ExtractedField<string>`; berasal dari formulir intake/Gerbang 1 (`user_input`, confidence 0,95, `belum_diverifikasi`).
- `incident`: `occurredAt` (`string` ISO-8601; `YYYY-MM-DDTHH:MM:00+07:00` bila jam ada, `YYYY-MM-DD` bila hanya tanggal), `channel` (`marketplace | whatsapp | instagram | facebook | telegram | lainnya`; nama asli platform ada di `raw`), `modus` (ekstraktor selalu `null`/`belum_ada`; diisi orkestrator langkah 2 atau Gerbang 1), `lossAmount` (integer rupiah bulat), `paymentMethod` (wajib: `transfer_bank | ewallet | qris`), `referenceNumber` (opsional), `bankTargets` (`ExtractedField<Array<{ bank, accountNumber, accountHolder | null }>>`, satu entri per rekening tujuan unik; subfield divalidasi per entri lewat path `incident.bankTargets[0].*`).
- `counterparty`: `sellerName` (`ExtractedField<string>`, wajib), `platform` (`ExtractedField<string>`, opsional), `domains`, `urls`, `phones` (`string[]`, tanpa confidence per item; kosong `[]` bila tidak ada).
- `timeline`: array `{ at: string|null, label, detail, source, evidenceId: string|null, confidence: number }`: urut naik berdasarkan `at` (ISO-8601), event tanpa waktu (`at: null`) di akhir. Hanya diturunkan dari field terekstrak: event pembayaran bila `occurredAt` ada; event komunikasi (`at: null`) bila penjual/platform ada. Tidak ada fakta baru.
- `evidence`: array `{ id, kind: "screenshot_chat"|"bukti_transfer"|"mutasi"|"tautan", fileName, uploadedAt, extractionMode, ok, lineCount }` (`fileName`/`uploadedAt` boleh `null`).
- `missingFields`: `string[]`: **hanya path field wajib yang `value`-nya `null`** (kosong atau konflik), mis. `incident.occurredAt`, `incident.bankTargets[0].accountNumber`.
- `openQuestions`: `Array<{ id, field, question, reason, priority: "tinggi"|"sedang"|"rendah", options? }>`; `tinggi` = ask-back/blocker, `sedang` = info Gerbang 1, `options` saat konflik.
- `extraction`: metadata `{ mode, modesUsed, tool, providerLabel, status, attempts, errors, warnings }` (§8 kontrak AI; mode `vision_llm | mock_vision | fallback_deterministic | gagal`, status `lengkap | sebagian | gagal`).
- `kelengkapan`: `{ wajibTerisi, wajibKosong, wajibKonflik, persenWajib, siapGerbang1 }`; `siapGerbang1 = true` bila tidak ada wajib kosong/konflik dan tidak ada pertanyaan prioritas `tinggi`.

**Field wajib (9 path):** `victim.name`, `victim.phone`, `counterparty.sellerName`, `incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.bankTargets[0].bank`, `incident.bankTargets[0].accountNumber`, `incident.bankTargets[0].accountHolder`. Opsional: `victim.email`, `counterparty.platform`, `incident.referenceNumber`, `incident.channel`, `incident.modus`, `counterparty.domains/urls/phones`.

**Tipe field:**

```ts
type FieldSource = "screenshot_chat" | "bukti_transfer" | "mutasi" | "user_input"; // source boleh null saat value null
type VerificationStatus =
  | "belum_ada"          // value null; belum ditemukan di bukti
  | "belum_diverifikasi" // hasil ekstraksi, menunggu Gerbang 1
  | "terkonfirmasi"      // ditulis backend dari Gerbang 1
  | "dikoreksi"          // ditulis backend dari Gerbang 1
  | "konflik";           // bukti bertabrakan; value null + options

interface ExtractedField<T> {
  value: T | null;
  raw: string | null;           // kutipan teks bukti; null jika value null
  confidence: number;           // 0..1
  source: FieldSource | null;   // null jika value null
  evidenceId: string | null;    // bukti utama; = elemen pertama evidenceIds
  evidenceIds: string[];        // semua bukti pendukung
  verification: VerificationStatus;
  warning?: string | null;
  note?: string | null;
  options?: Array<string | number | { bank: string; accountNumber: string; accountHolder: string | null }>; // hanya saat konflik
}
```

**Aturan nilai kosong:** nilai yang tidak ada **selalu `null`** (tidak pernah `""`, `"-"`, `"TBD"`). Field kosong: `value: null`, `raw: null`, `confidence: 0.0`, `source: null`, `evidenceId: null`, `evidenceIds: []`, `verification: "belum_ada"`, dan path masuk `missingFields` bila wajib. Array memakai `[]` bila tidak ada item. Nilai non-null wajib punya `raw` dan `evidenceId`/`evidenceIds`. Ekstraktor **tidak memakai `agent_inference`** untuk field fakta (dihapus dari tipe field fakta). Ekstraktor hanya mengeluarkan `belum_ada | belum_diverifikasi | konflik`; `terkonfirmasi`/`dikoreksi` ditulis backend dari Gerbang 1. Semua perubahan field masuk jejak audit.

**Semantik confidence final** (label sama dengan `docs/EXTRACTION-CONTRACT.md` §3.5):
- `0.95–0.98`: **parser deterministik** atas teks eksplisit (format lengkap, konteks jelas), label Tinggi.
- `0.85–0.94`: parser konteks kuat / ekstraksi vision yakin, label Tinggi; tetap bisa dikoreksi.
- `0.70–0.84`: **Sedang**: perlu dicek; disorot di Gerbang 1.
- `0.40–0.69`: **Rendah**: lemah (mis. nominal dari konteks harga/penawaran, tanggal relatif, fallback deterministik); tidak boleh jadi fakta final tanpa konfirmasi manusia; field wajib memicu ask-back `priority: "tinggi"`.
- `0.0`: **Rendah**: tidak ada di bukti (`value: null`); field wajib memicu pertanyaan `tinggi`.
- Konfirmasi manusia di Gerbang 1 menaikkan status `terkonfirmasi` (nilai `1.0` hanya setelah Gerbang 1, bukan dari ekstraksi otomatis). `user_input` dari formulir diberi `0.95`. Fallback deterministik setelah vision gagal dibatasi `<= 0.70` + `warning`.
- Confidence adalah prioritas pemeriksaan, bukan probabilitas kebenaran hukum.

**Catatan UI:** label status verifikasi di `docs/UX-FLOW.md` (`belum_ada · perlu_dicek · terverifikasi · dikoreksi_manusia`) adalah label tampilan; backend memetakannya dari status kontrak di lapisan API/UI.

**Aturan Gerbang 1/2 terkait kontrak:** `siapGerbang1 = false` atau masih ada pertanyaan `tinggi` → Gerbang 2 terkunci; draf parsial boleh ditampilkan ber-watermark DRAF dengan penanda `[BELUM ADA]`. Jawaban korban masuk sebagai `user_input` (0,95) lalu `openQuestions`/`missingFields`/`kelengkapan` dihitung ulang. Tidak ada draft final/terkirim selama kontrak belum lengkap.

**Format tiga dokumen output (paket inti):**
1. **Form IASC, satu per rekening tujuan unik.** Memuat: data pelapor (nama, kontak), ringkasan insiden (kanal, modus, waktu, nominal), data rekening tujuan (bank, nomor, nama pemilik bila ada), kronologi singkat, daftar bukti terlampir, pernyataan kebenaran & consent, disclaimer "draft untuk diperiksa korban, bukan formulir resmi yang terkirim otomatis"; disertai deep link ke formulir resmi IASC untuk diunggah user.
2. **Surat pengaduan bank, satu per bank tujuan.** Ditujukan ke bank penerima rekening tujuan; memuat identitas pelapor, kronologi, data transaksi (waktu, nominal, rekening asal→tujuan), permohonan pemeriksaan/penahanan dana lebih lanjut sesuai prosedur bank, lampiran bukti, disclaimer draft.
3. **Aduan CekRekening.** Ringkasan data rekening lawan (bank, nomor, nama bila ada), dugaan modus, kronologi singkat, riwayat temuan `laporan.search` (jika ada; label sumber + "indikasi, bukan putusan hukum"), disclaimer draft; tautan ke kanal resmi CekRekening.

Semua dokumen berbahasa Indonesia awam, punya **ringkasan 3 poin**, tombol **salin ke WhatsApp**, versi template, hash, dan footer disclaimer. Tidak boleh memakai kalimat terlarang (§13).

---

## 9. Tool yang dipakai (ringkas)

Detail antarmuka lengkap ada di [ARCHITECTURE.md](ARCHITECTURE.md) §4. Ringkasnya:

| Tool | Langkah | Fungsi | Sifat |
|---|---|---|---|
| `vision.extract` | 1–2 | Baca screenshot/transfer/gambar → field + confidence | LLM/vision + post-processing parser deterministik; cache per hash; fallback parser |
| `rdap.lookup` | 3 | Umur domain, registrar, status | Eksternal RDAP, read-only, timeout, cache, jujur bila gagal |
| `webrisk.lookup` | 3 | Verdict keamanan URL | Eksternal/API, `unknown` bukan `safe`, cache |
| `laporan.search` | 3 | Cari riwayat laporan rekening/telepon | Basis data lokal (demo: sintetis berlabel), read-only |
| `pdf.render` | 5 | Render Form IASC / surat bank / aduan CekRekening ke PDF | Deterministik untuk snapshot + timestamp tetap, watermark DRAF sebelum Setujui, hash tercatat, simpan di penyimpanan berkas lokal privat |
| `smtp.send` | 6 | Kirim dokumen final ke email bank | **Wajib token Gerbang 2** + hash cocok; idempoten; tercatat di `deliveries` |
| `calendar.schedule` | 6 | Jadwalkan follow-up + berkas `.ics` | **Wajib persetujuan**; simpan `followups` + `.ics`; unduh via `GET /api/incidents/:id/follow-up.ics` (wajib cookie sesi); email pengingat **belum** dikirim otomatis (`reminderEmailSent: false`, `catatan` jujur) |

Tidak ada tool yang boleh dipanggil langsung dari UI tanpa lewat orkestrator/otorisasi; tool tidak pernah memutuskan sendiri untuk mengirim.

---

## 10. Data pribadi, consent, dan retensi

- **Consent eksplisit** saat membuat insiden: tujuan (merakit laporan), bahwa data sensitif diproses, opsi hapus seketika, dan auto-hapus.
- **Minimisasi data:** hanya field yang perlu masuk berkas; **KTP tidak menyimpan byte mentah** (hanya metadata/hash + pratinjau SVG terblur generik); berkas mentah tidak pernah menjadi publik.
- **TLS in-transit**; **tidak ada enkripsi at-rest aplikasi**: berkas disimpan di penyimpanan lokal privat (volume) dan hanya diakses lewat route ber-sesi. Enkripsi disk platform (bila ada) adalah fitur platform yang tidak diverifikasi independen dan tidak diklaim sebagai fitur aplikasi (lihat `docs/MEMO-ADDENDUM.md` §5).
- **Auto-hapus sesi 24 jam**: bukti dan data insiden dihapus otomatis; tersedia tombol **Hapus sekarang** (seketika). **Kebijakan 20 Des 2026:** seluruh data insiden termasuk jejak audit dihapus bersama insiden (tidak ada metadata audit yang ditinggalkan). Mekanisme: penjadwal in-process aktif saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`, default tiap 15 menit, sweep pertama ~250 ms), cek kedaluwarsa saat `GET` (lazy), dan `npm run worker` opsional; sweep menghapus record + prefix storage + baris terkait termasuk `outbox_messages`/`tool_cache` (L04-02 selesai). Payload audit/`toolCalls`/log diredaksi dan mirror audit append-only.
- **Data sintetis**: semua fixture/demo diberi label sintetis; tidak ada data pribadi, nomor rekening, atau nama asli di repo.
- **Akses tanpa login**: hanya lewat ID insiden acak berentropi tinggi (tidak bisa ditebak) di sesi cookie HttpOnly; tidak ada PII di URL/query/log; header keamanan/CSP/HSTS, CSRF content-type + `APP_BASE_URL`, dan rate limit in-memory diterapkan (lihat `docs/ARCHITECTURE.md` §7/§9).

---

## 11. Error state dan perilaku gagal

| Kejadian | Perilaku yang diharapkan |
|---|---|
| Unggah gagal / tipe tidak didukung / > batas | Pesan jelas, bukti lain tetap; retry; tidak ada status berubah curiga |
| Screenshot tidak terbaca / buram | Field tetap kosong + confidence rendah; agen bertanya balik atau meminta unggah ulang; tidak mengarang |
| Tool eksternal timeout / rate limit | Hasil `unavailable`/`unknown` ditampilkan jujur di kartu lawan transaksi & audit; run lanjut; demo pakai fixture/cache |
| `laporan.search` tidak ada kecocokan | "Tidak ada laporan cocok di basis data demo (sintetis)", bukan "aman" |
| Konflik antar-bukti | Ditandai `konflik`; tidak dipilih otomatis; ask-back / Gerbang 1 |
| Render PDF gagal | Pesan gagal + tombol coba lagi; dokumen tidak ditandai siap; persetujuan tidak dicatat sukses |
| `smtp.send` gagal / ditolak | Status tetap `disetujui`, `lastError` jujur, bisa coba lagi; tidak pernah `terkirim` palsu |
| Perubahan setelah Setujui | Persetujuan dicabut (`approval.revoked`); status kembali `menunggu` (review); wajib Setujui ulang |
| Sesi/insiden kedaluwarsa (> 24 jam) | Data dihapus; tampil pesan sesi berakhir; mulai insiden baru |

---

## 12. Batasan (limit produk) dan out-of-scope

**Batasan operasional (Sprint 1):**
- Fokus satu pelanggan: korban penipuan **belanja online** (bukan semua modus scam).
- Maks. 20 gambar per kasus; 10 MB per berkas; PDF maks. 10 halaman; Bahasa Indonesia.
- Tiga dokumen inti: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening.
- Satu insiden = satu kejadian penipuan (satu pelapor); tanpa kolaborasi multi-pengguna.
- Tanpa login; sesi anonim 24 jam.
- Mode demo dapat memakai fixture lokal/cache untuk RDAP/Web Risk/vision; UI dan audit menandai sumbernya.

**Sengaja tidak dibangun sampai 6 Jan 2027 (out of scope):**
- Auto-submit ke portal IASC, CekRekening, atau instansi mana pun.
- Voice call ke call center bank.
- Aplikasi mobile native.
- Semua modus scam sekaligus.
- Dompet digital atau integrasi pembayaran/transaksi uang.
- Nasihat hukum, jaminan uang kembali, klaim resmi institusi, atau pengganti kuasa hukum.
- Pengecekan pra-transfer (roadmap setelah inti), scrape/otomasi portal resmi, OCR/LLM untuk bahasa selain Indonesia/Inggris, fitur akun/tim.
- Draft LP lengkap (prioritas potong #2; bila waktu ada hanya sebagai panduan/tautan).
- Follow-up otomatis tanpa persetujuan atau pengiriman berulang otomatis (prioritas potong #1).

---

## 13. Bahasa dan klaim

**Dilarang diucapkan/ditulis di produk, dokumen, demo, maupun UI:**
- ❌ "BELA mengembalikan uang korban." → ✅ "BELA mempercepat dan melengkapi laporan."
- ❌ "Agen kami tersambung ke IASC." → ✅ "Berkas siap kirim, user yang mengirim."
- ❌ "Ini menggantikan kuasa hukum." → ✅ "Ini draft untuk diperiksa sebelum lapor."

Prinsip: semua dokumen adalah **draft untuk diperiksa korban**; tidak ada janji hasil; temuan `laporan.search`/RDAP/Web Risk adalah **indikasi, bukan putusan hukum**; tidak ada klaim resmi institusi.

---

## 14. Kriteria penerimaan (G1 → G2)

Untuk lulus G2 (end-to-end di deployment publik tanpa login), alur berikut harus benar-benar berjalan dengan fixture sintetis:

1. Buat insiden (consent) → status `menunggu`; unggah 3 screenshot + 1 bukti transfer → agen menjalankan 6 langkah.
2. Jika ada field wajib kosong, agen mengajukan pertanyaan spesifik, status kembali `menunggu`, jawaban korban melanjutkan run.
3. Ketiga tool pemeriksaan (`rdap.lookup`, `webrisk.lookup`, `laporan.search`) tercatat di jejak audit dengan input/output; kegagalan tool ditampilkan jujur.
4. Agen selesai di layar review (status `menunggu`, menunggu persetujuan): tiga dokumen (Form IASC per rekening tujuan, surat bank, aduan CekRekening) terender sebagai pratinjau ber-watermark DRAF dengan ringkasan 3 poin.
5. Gerbang 1: koreksi satu field mengubah dokumen dan tercatat di audit; field berconfidence rendah/konflik tersorot.
6. Sebelum Setujui: `smtp.send` dan unduhan final **ditolak** (0 dokumen keluar tanpa Setujui).
7. Setujui (Gerbang 2) → status `disetujui`, dokumen final + hash tercatat di `approvals`.
8. Kirim email bank (mode demo/controlled inbox) → status `terkirim`; `calendar.schedule` membuat follow-up; semua tercatat di audit.
9. Mengubah fakta setelah Setujui → persetujuan batal (`approval.revoked`), status kembali `menunggu` (review), wajib Setujui ulang.
10. Waktu dari unggah sampai tiga dokumen siap **< 5 menit**; semua status/error menggunakan empat status resmi dan pesan jujur; 10/10 kriteria cakupan latihan alur inti T01–T10 terverifikasi (10 putaran penuh dijadwalkan sebelum 4 Jan 2027; lihat `docs/TEST-PLAN.md`).

---

## 15. Asumsi dan pertanyaan terbuka untuk G1

1. **Kontrak JSON laporan**: sudah dikunci: `docs/EXTRACTION-CONTRACT.md` v1.0 (BELA AI) dan JSON Schema `spikes/chat-to-json/schema/laporan.schema.json` mengikat; backend mengikuti di `src/lib/contracts/report.ts`. Sisa: pemetaan label status verifikasi UI (`UX-FLOW.md`) ke status kontrak.
2. **Kontrak data UI**: selaras dengan `docs/UX-FLOW.md` / `docs/WIREFRAME.md` dari BELA Frontend (nama status, label tombol Setujui, bentuk kartu bukti).
3. **Email bank demo**: alamat email bank sintetis/demo inbox; tidak mengirim ke alamat bank asli selama demo.
4. **Basis data laporan demo**: tabel `laporan` sintetis berlabel; sumber produksi (publik/kemitraan) di luar cakupan Sprint 0–1.
5. **Penyimpanan & deployment**: pilihan final platform di G1/awal Sprint 1 (lihat ARCHITECTURE §8); syarat keras: URL publik tanpa login, hidup sampai 19 Jan 2027.
6. **Perlakuan data setelah 24 jam**: payload/bukti dan seluruh data insiden termasuk jejak audit dihapus bersama insiden (kebijakan 20 Des 2026; tidak ada metadata audit yang ditinggalkan).
