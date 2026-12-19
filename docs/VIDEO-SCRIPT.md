# Skrip Video Demo BELA — 90–180 Detik, Satu Take, 720p+

**Deliverable resmi #5.** Target durasi final **160–175 detik** (batas resmi 90–180 detik). Rekaman layar **satu take tanpa potongan**; suara diambil bersamaan; resolusi minimal **1280×720**, 30 fps, audio jelas. Data yang ditampilkan **100% sintetis berlabel SINTETIS**; email hanya ke mode sandbox/alamat demo.

> Catatan status: skrip ini siap dipakai saat alur end-to-end di deployment publik tanpa login sudah lulus G2. Rekam dari deployment publik (atau lokal dengan mode demo yang sama bila disetujui); jangan merekam mock yang diklaim sebagai sistem jalan.

## Persiapan sebelum merekam (di luar take)

- [ ] Deployment publik terbuka tanpa login di browser bersih; zoom 100%; layar 1280×720 atau 1920×1080; mode gelap/terang konsisten.
- [ ] 4 fixture sintetis tersedia di folder unduhan: `sintetis-01-chat.png`, `sintetis-03-chat.png`, `sintetis-02-bukti-kurang.png`, `sintetis-03-bukti-transfer.png` (atau fixture standar yang disepakati; pastikan tidak memicu blocker).
- [ ] Mode tool `fixture`, mode delivery `sandbox`; alamat email demo terkendali; inbox demo bisa ditampilkan (tanpa PII asli).
- [ ] Rekam layar 1280×720/30fps atau lebih; mikrofon diuji; timer terlihat; notifikasi browser dimatikan; tab lain ditutup.
- [ ] Latihan minimal 2 kali dengan stopwatch; total harus masuk 90–180 detik. Jika ada gangguan di tengah take, **ulang dari awal** — jangan menyambung/potong.
- [ ] Pastikan teks di layar tidak memuat klaim terlarang dan data yang tampil sintetis.

## Skrip per detik

| Detik | Durasi | Tindakan di layar | Narasi (satu suara, tenang) |
|---|---:|---|---|
| 0–10 | 10 dtk | Halaman awal BELA (tanpa login), tampilkan judul + tagline "Satu ruang insiden. Enam langkah agen. Satu tombol manusia." | "Korban penipuan belanja punya bukti berserak dan jendela emas 30 sampai 60 menit. BELA mengubah bukti itu menjadi laporan siap kirim." |
| 10–28 | 18 dtk | Centang consent; unggah 4 file bukti sintetis (drag/pilih); kartu bukti muncul; timer mulai berjalan; status `memeriksa` | "Korban memberi persetujuan, lalu mengunggah screenshot chat, bukti transfer, dan mutasi. Semua data demo ini sintetis. Timer mulai saat bukti pertama diterima." |
| 28–48 | 20 dtk | Timeline agen 6 langkah berjalan: 1 kumpulkan bukti (`vision.extract`), 2 kronologi, 3 periksa lawan transaksi (`rdap.lookup`, `webrisk.lookup`, `laporan.search`), 4 pilih jalur, 5 rakit dokumen (`pdf.render`), 6 berhenti untuk manusia. Tunjukkan temuan lawan transaksi + label "indikasi, bukan putusan hukum". | "Agen menjalankan enam langkah: membaca bukti dengan confidence per field, menyusun kronologi, memeriksa umur domain, URL berbahaya, dan riwayat laporan rekening, memilih jalur, lalu merakit dokumen. Temuan adalah indikasi, bukan putusan hukum." |
| 48–62 | 14 dtk | Layar review masuk (status `menunggu · menunggu persetujuan`); timer berhenti; tunjukkan panel field dengan label keyakinan Tinggi/Sedang/Rendah, chip sumber, dan status `Perlu dicek` / `Belum ada` / `Konflik` bila ada. Tunjukkan area KTP terblur dengan label "KTP diblur". | "Agen berhenti di layar review. Setiap field menampilkan nilai, sumber bukti, dan tingkat keyakinan. KTP diblur dan tidak dilampirkan otomatis." |
| 62–85 | 23 dtk | **Gerbang 1:** koreksi satu field (mis. nominal atau nama pemilik), simpan; tunjukkan "Menyimpan… → Tersimpan", dokumen "Merakit ulang draf…" lalu penanda "Dokumen diperbarui"; buka satu field lain untuk memperlihatkan bisa diedit; tunjukkan hitungan Gerbang 1 lulus. | "Di gerbang pertama, manusia memeriksa fakta. Saya koreksi satu field. Dokumen langsung dirakit ulang dan perubahan tercatat di jejak audit. Field berkeyakinan rendah atau konflik wajib diselesaikan di sini." |
| 85–103 | 18 dtk | Panel 3 kartu dokumen: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening. Buka pratinjau salah satu: tunjukkan watermark **"DRAF — BELUM DISETUJUI"**; tampilkan ringkasan 3 poin dan tombol **Salin ke WhatsApp**; kembali ke daftar. | "Tiga dokumen siap: Form IASC untuk rekening tujuan, surat pengaduan bank, dan aduan CekRekening. Semuanya masih draf ber-watermark, dengan ringkasan tiga poin dan teks siap salin untuk WhatsApp." |
| 103–120 | 17 dtk | Tunjukkan tidak ada email/dokumen terkirim sebelum Setujui (status tetap menunggu, panel kirim terkunci). Klik **Setujui** → dialog "Setujui berkas ini?" yang menyebut "Belum ada yang dikirim" → konfirmasi. Status berubah menjadi **`disetujui`**; dokumen menjadi FINAL ber-hash. **Berhenti 2 detik** di status `disetujui`. | "Sebelum disetujui, nol dokumen keluar. Saya tekan tombol Setujui di gerbang kedua. Status sekarang disetujui dan berkas terkunci — tetapi belum ada yang dikirim." |
| 120–145 | 25 dtk | Klik **Kirim ke bank** → dialog penerima email demo, subjek, 3 lampiran, kalimat persetujuan → konfirmasi → tombol "Mengirim…" → status **`terkirim`** + pesan ID; tampilkan layar hasil: unduh 3 dokumen, ringkasan 3 poin, follow-up terjadwal (kalender/ICS), dan tautan resmi untuk kirim sendiri. Bila aman, buka sekilas jejak audit yang mencatat `smtp.send` + `calendar.schedule`. | "Setelah Setujui, pengiriman tetap aksi eksplisit kedua: Kirim ke bank. Pada mode sandbox, email hanya menuju alamat demo. Status menjadi terkirim, dan pengingat follow-up dijadwalkan. Berkas tetap draft untuk diperiksa, dan korban bisa membuka tautan resmi untuk mengirim sendiri." |
| 145–165 | 20 dtk | Kembali ke halaman ringkasan/judul; tampilkan URL publik di layar, tagline, dan baris "Semua dokumen adalah draft untuk diperiksa sebelum lapor." | "Dari unggah sampai tiga dokumen siap dalam waktu di bawah lima menit, dari rata-rata dua belas jam. BELA mempercepat dan melengkapi laporan — berkas siap kirim, user yang mengirim, dan semua keluaran draft untuk diperiksa sebelum lapor." |

**Total target: 165 detik (2 menit 45 detik)** — aman di rentang 90–180 detik. Jika perlu dipangkas, kurangi jeda di detik 48–62 dan 145–165, bukan detik Gerbang 1/2.

## Yang wajib terlihat di rekaman

- [ ] URL publik terbuka **tanpa login**; tidak ada halaman akun.
- [ ] Consent eksplisit dicentang sebelum unggah.
- [ ] Unggah bukti sintetis + kartu bukti + status `memeriksa`.
- [ ] Enam langkah agen di timeline dan minimal `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render` terlihat.
- [ ] Confidence per field + sumber bukti + mapping label status UI; KTP terblur.
- [ ] Koreksi satu field di Gerbang 1 memicu render ulang dokumen.
- [ ] Tiga dokumen berbeda: Form IASC per rekening tujuan, surat bank, aduan CekRekening; watermark DRAF + ringkasan 3 poin.
- [ ] **0 dokumen keluar sebelum Setujui** terlihat jelas.
- [ ] **Setujui** → status `disetujui` (tidak otomatis `terkirim`).
- [ ] **Kirim ke bank** eksplisit → status `terkirim`; email sandbox/alamat demo; follow-up terjadwal; audit tercatat.
- [ ] Timer/waktu nyata < 5 menit disebut dan terlihat.
- [ ] Penutup memakai kalimat aman + disclaimer draft.

## Jangan diucapkan / ditampilkan

- Jangan: "BELA mengembalikan uang korban." → Katakan: "BELA mempercepat dan melengkapi laporan."
- Jangan: "Agen kami tersambung ke IASC." → Katakan: "Berkas siap kirim, user yang mengirim."
- Jangan: "Ini menggantikan kuasa hukum." → Katakan: "Ini draft untuk diperiksa sebelum lapor."
- Jangan menyebut auto-submit ke IASC/portal resmi, afiliasi resmi OJK/IASC/bank, akurasi 100%, jaminan dana kembali, atau menggantikan laporan polisi/kuasa hukum.
- Jangan menampilkan data pribadi asli, email asli, nomor rekening asli, atau isi inbox pribadi; gunakan fixture sintetis dan inbox demo.

## Setelah rekaman

- Cek durasi file final 90–180 detik; resolusi ≥ 720p; audio terdengar; satu take tanpa cut/transisi.
- Tonton ulang dengan daftar "wajib terlihat" dan "jangan diucapkan"; catat deviasi.
- Simpan file master + unggah ke kanal yang diminta; isi tautan video di `docs/README-FINAL-DRAFT.md` / `README.md`; perbarui status di `docs/DELIVERABLES.md`.
- Simpan bukti (tanggal rekam, URL, commit, durasi, resolusi) di `docs/QA-STATUS.md`.
