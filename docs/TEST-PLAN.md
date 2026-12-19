# Rencana Pengujian BELA

Dokumen QA untuk alur inti, fixture, dan kasus tepi. Semua data uji **sintetis dan berlabel**. Pengujian dilakukan pada deployment publik tanpa login bila tersedia; sebelum itu pada wireframe/mock dengan status jujur.

Definisi lulus utama:
- **< 5 menit** dari unggah bukti sampai tiga dokumen siap.
- **0 dokumen terkirim tanpa Setujui**.
- **10/10 latihan alur inti lulus**.
- Deployment publik hidup sampai 19 Jan 2027.

## 1. Sebelum pengujian

- Siapkan 3 fixture sintetis dari BELA AI (`fixtures/`): screenshot chat, bukti transfer, mutasi; pastikan tidak ada data pribadi asli.
- Catat kondisi awal: URL/tanggal/jam, commit atau versi deployment, browser/viewport, timer.
- Untuk setiap kasus simpan bukti: tangkapan layar bernomor, log/jejak agent, waktu mulai–selesai, status akhir. Format hasil: `LULUS` / `GAGAL` / `TERBLOKIR` + catatan + tautan bukti.
- Penguji tidak mengoreksi data di luar skenario; jika ada error, catat apa adanya dan lanjut ke kasus berikutnya.

## 2. Sepuluh latihan alur inti

Dijalankan berurutan pada satu insiden sintetis; diulang 10 kali penuh pada G4 (4 Jan) di deployment publik tanpa login.

**Status Sprint 1 (19 Des 2026):** semua T01–T10 **Belum dijalankan** — API/orchestrator/UI Sprint 1 belum tersedia saat rencana ini diperbarui. Otomatisasi: `scripts/smoke.mjs` (API end-to-end) + verifikasi UI manual. Bukti dan hasil nyata dicatat di `docs/QA-STATUS.md` dan kolom status di bawah.

| ID | Latihan | Langkah | Kriteria lulus | Bukti | Status Sprint 1 |
|---|---|---|---|---|---|
| T01 | Buka ruang insiden tanpa login | Buka URL publik, mulai insiden baru (`POST /api/incidents` + consent) | Ruang insiden terbuka tanpa akun; consent eksplisit; status awal `menunggu`; cookie sesi HttpOnly; timer/start jelas | Tangkapan layar + URL + respons create | Belum dijalankan |
| T02 | Unggah bukti | Unggah 3 screenshot + 1 bukti transfer sintetis (multipart) | Semua file diterima; kartu bukti tampil dengan jenis/sumber + hash; duplikat tidak digandakan; status menjadi `memeriksa`; timer mulai | Tangkapan layar kartu + log unggah + GET state | Belum dijalankan |
| T03 | Ekstraksi bukti | Tunggu langkah `vision.extract` | Field wajib terisi dari bukti (nominal, rekening tujuan, bank, tanggal/waktu, nama terlapor); confidence per field terlihat; sumber tiap field dapat ditelusuri; label keyakinan Tinggi ≥85 / Sedang 70–84 / Rendah <70 | JSON laporan/jejak agent + tangkapan layar | Belum dijalankan |
| T04 | Susun kronologi | Lihat timeline agen; picu ask-back dengan bukti kurang | Kronologi berurutan sesuai fixture; fakta belum ada ditandai dan pertanyaan spesifik muncul; tidak mengarang fakta; status kembali `menunggu` saat menunggu jawaban | Tangkapan layar timeline + daftar field kosong + respons answers | Belum dijalankan |
| T05 | Periksa lawan transaksi | Lihat hasil `rdap.lookup`, `webrisk.lookup`, `laporan.search` | Ketiga tool dipanggil dan tercatat di audit dengan input/output; hasil tampil (umur domain, status URL berbahaya, riwayat laporan rekening sintetis); kegagalan/unknown jujur, bukan `safe` | Jejak audit + tangkapan layar | Belum dijalankan |
| T06 | Pilih jalur laporan | Lihat rekomendasi jalur | Jalur sesuai temuan (IASC per rekening tujuan, surat bank, draft LP opsional, aduan CekRekening); minimal 3 dokumen inti untuk kasus standar; Form IASC per rekening unik | Tangkapan layar + GET state | Belum dijalankan |
| T07 | Rakit tiga dokumen | Tunggu langkah rakit dokumen | Tiga dokumen berbeda tersedia: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; semua ber-watermark `DRAF — BELUM DISETUJUI`, `pdfFinalUrl: null`; ringkasan 3 poin; pratinjau/unduh PDF draf bekerja | 3 file PDF draf + hash + tangkapan layar | Belum dijalankan |
| T08 | Gerbang 1 — validasi fakta & koreksi | Buka layar review, koreksi satu field (mis. nominal/tanggal) via UI/`PATCH facts/:factId` | Semua field bisa dikoreksi; confidence/statusUI sesuai mapping (`belum_diverifikasi`→`perlu_dicek`, `terkonfirmasi`→`terverifikasi`, `dikoreksi`→`dikoreksi_manusia`, `konflik`→`konflik`); field Rendah/konflik disorot; koreksi tersimpan, dokumen dirender ulang dengan hash/versi baru, audit mencatat nilai lama→baru | Tangkapan layar sebelum/sesudah + PDF baru + audit | Belum dijalankan |
| T09 | Gerbang 2 — Setujui tidak mengirim otomatis | Tekan **Setujui**; cek status, approval/hash, kotak keluar; coba deliver sebelum Setujui juga (guard) | Sebelum Setujui deliver/final-download ditolak; setelah Setujui status `disetujui`; dokumen FINAL + hash cocok di `approvals`; tidak ada dokumen terkirim otomatis; pengiriman hanya lewat aksi eksplisit **Kirim ke bank**; klik ganda idempoten; **0 dokumen keluar tanpa Setujui** | Tangkapan layar status + audit + respons guard + inbox/outbox uji | Belum dijalankan |
| T10 | Kirim eksplisit & waktu total | Tekan/`POST deliver` setelah Setujui; unduh 3 dokumen final; cek follow-up | Status `terkirim` hanya setelah `smtp.send` sukses; email mode demo/controlled inbox; `calendar.schedule` membuat follow-up; 3 dokumen final bisa diunduh; total waktu unggah → 3 dokumen siap < 5 menit; kalimat penutup "draft untuk diperiksa" ada | Timer + 3 PDF final + audit + bukti inbox/follow-up | Belum dijalankan |

Catatan pengukuran waktu: mulai timer saat klik unggah pertama, berhenti saat ketiga dokumen siap (bukan saat Setujui). Catat waktu tiap ulangan; rata-rata dan maksimum dilaporkan. Jika ada waktu tunggu tool eksternal, catat terpisah.

**Cara menjalankan Sprint 1 (setelah aplikasi tersedia):**
```bash
# API end-to-end (standard + ask-back)
node scripts/smoke.mjs --base-url http://localhost:3000 --report docs/qa-evidence/smoke-local.json
node scripts/smoke.mjs --base-url http://localhost:3000 --scenario askback \
  --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report docs/qa-evidence/smoke-askback.json

# Audit statis repo (fixture sintetis, klaim terlarang, secret, KTP blur)
node --test tests/qa-static.test.mjs
```
Semua klaim lulus harus menyertakan output perintah nyata; bila aplikasi belum jalan, status tetap `Belum dijalankan` / `TERBLOKIR`.

## 3. Tiga skenario fixture sintetis

Skenario mengacu pada fixture BELA AI; nama file final disesuaikan saat fixture tersedia. Semua nama, rekening, bank, nomor telepon, dan tautan adalah fiktif.

| Skenario | Isi fixture sintetis | Hasil yang diharapkan | Dokumen yang harus siap | Status Sprint 1 |
|---|---|---|---|---|
| F1 — Penipuan belanja via transfer bank (kasus standar) | Screenshot chat (janji barang, harga, rekening tujuan), bukti transfer, mutasi rekening korban; tanggal dan nominal konsisten (mis. `case-01-lengkap` + `sintetis-01-chat.png` / `sintetis-03-bukti-transfer.png`) | Ekstraksi lengkap; kronologi jelas; lawan transaksi diperiksa; jalur IASC per rekening tujuan + surat bank + aduan CekRekening | Form IASC, surat pengaduan bank, aduan CekRekening | Belum dijalankan |
| F2 — Bukti tidak lengkap (nominal/rekening tidak terbaca) | Screenshot chat tanpa bukti transfer; sebagian field kosong atau buram (mis. `case-02-bukti-kurang` + `sintetis-02-bukti-kurang.png`) | Sistem menandai field belum ada dengan confidence rendah; mengajukan pertanyaan spesifik ke korban; tidak mengarang nominal/rekening; dokumen tidak ditandai lengkap sampai diperbaiki; status `menunggu` saat menunggu jawaban lalu `memeriksa` setelah dijawab | Dokumen dibuat sebagai draft dengan penanda field kosong; jalur menunggu kelengkapan | Belum dijalankan |
| F3 — Multi-bukti/duplikat dan rekening berbeda | Dua screenshot chat tumpang tindih + dua bukti transfer (satu duplikat, satu ke rekening tujuan berbeda) — perlu fixture tambahan dari BELA AI | Duplikat terdeteksi dan tidak menggandakan bukti/kronologi; transaksi ke rekening berbeda dipisahkan; Form IASC dibuat **per rekening tujuan**; tidak ada kehilangan bukti unik | Form IASC per rekening tujuan (2 bila 2 rekening), surat bank, aduan CekRekening; catatan duplikat di jejak audit | Belum dijalankan — menunggu fixture multi-rekening |

Kriteria lulus skenario: tidak ada field fiktif; semua nominal dan rekening dapat ditelusuri ke bukti sumber; output 3 dokumen konsisten dengan JSON laporan; tidak ada data asli.

## 4. Kasus tepi (wajib lulus)

| ID | Kasus | Langkah | Kriteria lulus |
|---|---|---|---|
| E01 | Bukti kurang | Unggah hanya screenshot chat tanpa nominal/rekening; atau file buram | Field kosong berstatus belum ada/confidence rendah; pertanyaan spesifik muncul; tidak ada fakta karangan; dokumen tidak ditandai lengkap; dapat dilengkapi lalu lanjut |
| E02 | Error state jujur — tool gagal/timeout | Simulasikan atau pilih kondisi RDAP/Web Risk/laporan/PDF/email gagal | UI menampilkan error state yang jelas (apa gagal, bisa coba lagi/tidak); tidak ada hasil palsu "sukses"; status tidak melompat ke `terkirim`; jejak error tercatat |
| E03 | Error state — unggah file tidak didukung/terlalu besar | Unggah file di luar format atau melebihi batas | Pesan error jelas; file tidak tersimpan setengah jadi; pengguna bisa mencoba file valid |
| E04 | Duplikat | Unggah fixture yang sama dua kali (file identik dan screenshot mirip) | Duplikat terdeteksi; bukti tidak digandakan; kronologi dan dokumen tidak dobel; pengguna diberi tahu |
| E05 | 0 dokumen terkirim tanpa Setujui | Sebelum menekan Setujui: coba tombol kirim langsung (bila ada), refresh, buka URL kirim langsung, kirim ulang request | Semua upaya ditolak/diabaikan; status tetap `memeriksa` atau `menunggu`; tidak ada email/kotak keluar; audit mencatat percobaan; **0 dokumen terkirim** |
| E06 | Setujui ganda / klik cepat | Klik **Setujui** dua kali cepat atau muat ulang setelah Setujui | Hanya satu persetujuan tercatat; tidak ada pengiriman ganda; status konsisten `disetujui` |
| E07 | Dua rekening tujuan | Fixture dengan transfer ke dua rekening berbeda | Form IASC dihasilkan per rekening tujuan; data tidak tercampur; jumlah dokumen sesuai |
| E08 | Email bank gagal setelah Setujui | Setelah Setujui, aksi kirim gagal (SMTP error) | Status tetap `disetujui` (bukan `terkirim`); pesan error jujur; bisa coba lagi; tidak ada klaim terkirim palsu |
| E09 | Refresh/putus koneksi | Refresh halaman di tengah proses atau hilang koneksi | Data insiden tidak hilang; status terakhir benar; tidak mengulang efek samping (tidak kirim dobel) |
| E10 | Audit klaim & data | Cek teks UI, dokumen, dan fixture; cari data asli/secret | Tidak ada kalimat terlarang README; semua fixture berlabel sintetis; tidak ada secret/data pribadi asli |
| E11 | Tampilan kecil & keterbacaan | Buka di viewport ponsel (mis. 390×844) | Unggah, review, Setujui, dan unduh bisa dilakukan; tombol tidak terpotong; status/error terbaca |
| E12 | Waktu tunggu eksternal | Ukur kasus standar saat layanan eksternal lambat | Timer total tetap terukur; bila > 5 menit, dicatat sebagai gagal metrik utama dengan penyebab, bukan disembunyikan |

## 5. Format laporan hasil

Setiap putaran uji dicatat di tabel:

| ID | Tanggal/jam | Versi/commit | Hasil (LULUS/GAGAL/TERBLOKIR) | Waktu (detik) | Bukti (tautan file) | Catatan |
|---|---|---|---|---|---|---|

Ringkasan putaran: jumlah lulus/total; waktu rata-rata & maksimum; jumlah insiden dokumen terkirim tanpa Setujui (target **0**); daftar celah + pemilik + target perbaikan. Kirim ringkasan ke Vibe coder lewat handoff.

## 6. Jadwal

| Waktu | Cakupan |
|---|---|
| G1 · 21 Des | Review rencana uji, fixture awal, demo internal 60 detik |
| G2 · 28 Des | T01–T10 di deployment publik tanpa login; perbaikan temuan |
| G3 · 2 Jan | Semua skenario F1–F3 + kasus tepi; audit deliverable |
| G4 · 4 Jan | 10 putaran penuh T01–T10; hitung lulus 10/10; freeze fitur |
| 5–6 Jan | Uji asap deployment setelah unggah; cek submit |
| 7–19 Jan | Cek harian deployment hidup |
