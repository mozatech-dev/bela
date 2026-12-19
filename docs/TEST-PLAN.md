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

| ID | Latihan | Langkah | Kriteria lulus | Bukti |
|---|---|---|---|---|
| T01 | Buka ruang insiden tanpa login | Buka URL publik, mulai insiden baru | Ruang insiden terbuka tanpa akun; status awal `menunggu`; timer/start jelas | Tangkapan layar + URL |
| T02 | Unggah bukti | Unggah 3 fixture (chat, transfer, mutasi) | Semua file diterima; kartu bukti tampil dengan jenis/sumber; file tidak didobel; status menjadi `memeriksa` | Tangkapan layar kartu + log unggah |
| T03 | Ekstraksi bukti | Tunggu langkah `vision.extract` | Field wajib terisi dari bukti (nominal, rekening tujuan, bank, tanggal/waktu, nama terlapor); confidence per field terlihat; sumber tiap field dapat ditelusuri | JSON laporan/jejak agent + tangkapan layar |
| T04 | Susun kronologi | Lihat timeline agen | Kronologi berurutan sesuai fixture; fakta yang belum ada ditandai dan pertanyaan spesifik muncul; tidak mengarang fakta | Tangkapan layar timeline + daftar field kosong |
| T05 | Periksa lawan transaksi | Lihat hasil `rdap.lookup`, `webrisk.lookup`, `laporan.search` | Ketiga tool dipanggil dan hasilnya tampil (umur domain, status URL berbahaya, riwayat laporan rekening); bila tool gagal, status jujur tampil | Jejak agent + tangkapan layar |
| T06 | Pilih jalur laporan | Lihat rekomendasi jalur | Jalur sesuai temuan (IASC per rekening tujuan, surat bank, draft LP, aduan CekRekening); minimal 3 dokumen yang dipilih untuk kasus standar | Tangkapan layar |
| T07 | Rakit tiga dokumen | Tunggu langkah rakit dokumen | Tiga dokumen berbeda tersedia: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; tiap dokumen memuat data yang sama dengan laporan; pratinjau/unduh PDF bekerja | 3 file PDF + tangkapan layar |
| T08 | Gerbang 1 — validasi fakta & koreksi | Buka layar review, koreksi satu field (mis. nominal/tanggal), konfirmasi | Semua field bisa dikoreksi; confidence terlihat; koreksi tersimpan dan tercermin di dokumen; insiden belum bisa dikirim sebelum validasi selesai | Tangkapan layar sebelum/sesudah + PDF baru |
| T09 | Gerbang 2 — Setujui tidak mengirim otomatis | Tekan **Setujui**; cek status dan kotak keluar | Setelah Setujui status menjadi `disetujui`; tidak ada dokumen terkirim otomatis; pengiriman hanya lewat aksi kirim eksplisit; jejak audit mencatat persetujuan | Tangkapan layar status + log/audit + inbox/email uji |
| T10 | Siap kirim & waktu total | Unduh ketiga dokumen/lihat status siap | Tiga dokumen siap diunduh/dikirim; total waktu unggah → 3 dokumen siap < 5 menit; kalimat penutup "draft untuk diperiksa" ada | Timer + 3 PDF + catatan waktu |

Catatan pengukuran waktu: mulai timer saat klik unggah pertama, berhenti saat ketiga dokumen siap (bukan saat Setujui). Catat waktu tiap ulangan; rata-rata dan maksimum dilaporkan. Jika ada waktu tunggu tool eksternal, catat terpisah.

## 3. Tiga skenario fixture sintetis

Skenario mengacu pada fixture BELA AI; nama file final disesuaikan saat fixture tersedia. Semua nama, rekening, bank, nomor telepon, dan tautan adalah fiktif.

| Skenario | Isi fixture sintetis | Hasil yang diharapkan | Dokumen yang harus siap |
|---|---|---|---|
| F1 — Penipuan belanja via transfer bank (kasus standar) | Screenshot chat (janji barang, harga, rekening tujuan), bukti transfer, mutasi rekening korban; tanggal dan nominal konsisten | Ekstraksi lengkap; kronologi jelas; lawan transaksi diperiksa; jalur IASC per rekening tujuan + surat bank + aduan CekRekening | Form IASC, surat pengaduan bank, aduan CekRekening |
| F2 — Bukti tidak lengkap (nominal/rekening tidak terbaca) | Screenshot chat tanpa bukti transfer; sebagian field kosong atau buram | Sistem menandai field belum ada dengan confidence rendah; mengajukan pertanyaan spesifik ke korban; tidak mengarang nominal/rekening; dokumen tidak ditandai lengkap sampai diperbaiki | Dokumen dibuat sebagai draft dengan penanda field kosong; jalur menunggu kelengkapan |
| F3 — Multi-bukti/duplikat dan rekening berbeda | Dua screenshot chat tumpang tindih + dua bukti transfer (satu duplikat, satu ke rekening tujuan berbeda) | Duplikat terdeteksi dan tidak menggandakan bukti/kronologi; transaksi ke rekening berbeda dipisahkan; Form IASC dibuat **per rekening tujuan**; tidak ada kehilangan bukti unik | Form IASC per rekening tujuan (2 bila 2 rekening), surat bank, aduan CekRekening; catatan duplikat di jejak audit |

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
