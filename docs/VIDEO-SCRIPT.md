# Skrip Video Demo BELA — 90–180 Detik, Satu Take, 720p+

**Deliverable resmi #5.** Target durasi skrip revisi: **150 detik** (aman di rentang resmi 90–180 detik). Rekaman layar **satu take tanpa potongan**; resolusi minimal **1280×720**, 30 fps. Data yang ditampilkan **100% sintetis berlabel SINTETIS**; email hanya ke mode sandbox/alamat demo.

> **Status berkas saat ini (jujur, QA 20 Des 2026):** berkas `docs/assets/BELA-demo-720p.mp4` yang ada berdurasi 110 detik, 1280×720, satu take, tanpa audio, tetapi direkam dengan daftar 4 bukti lama dan **±12 detik terakhirnya menampilkan halaman "Laporan tidak ditemukan atau tautan sudah kedaluwarsa"**; klik **Setujui** dan **Kirim ke bank** belum terlihat. Berkas itu **tidak boleh** diklaim sebagai rekaman final yang lengkap. Skrip di bawah sudah dikoreksi memakai set fixture konsisten yang diverifikasi dry-run; **rekaman ulang satu take diperlukan sebelum submit** (aset video tidak diubah oleh perbaikan dokumen ini).

## Daftar bukti skrip (satu set konsisten — jangan dicampur)

Gunakan **hanya dua file** berikut, keduanya dari fixture `fixtures/cases/case-03-fallback-ambigu.json`:

1. `fixtures/screenshots/sintetis-03-chat.png`
2. `fixtures/screenshots/sintetis-03-bukti-transfer.png`

Kenapa set ini: nominal sama-sama **Rp1.500.000** (tidak ada konflik 3 arah), vision pada bukti transfer sengaja gagal dan jatuh ke **fallback deterministik** (confidence ≤ 0,70, ditandai jujur), lalu setelah 2 pertanyaan identitas pelapor dijawab, alur berakhir di `menunggu · menunggu_persetujuan` dengan **3 dokumen DRAF** (Form IASC, surat pengaduan bank, aduan CekRekening). Jangan memakai campuran `sintetis-01-chat.png + sintetis-03-chat.png + sintetis-02-bukti-kurang.png + sintetis-03-bukti-transfer.png` dari skrip lama: campuran itu memicu konflik `lossAmount` (Rp750.000 vs Rp1.500.000 vs Rp2.000.000) dan memblokir Gerbang 1.

**Verifikasi dry-run (checked-in):**

```bash
node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3000 --report docs/qa-evidence/verify-demo-script.json
```

Output lulus 20 Des 2026 (lokal, mode fixture/sandbox): 2 bukti → `menunggu/menunggu_persetujuan`; 2 ask-back identitas terjawab; Gerbang 1 lulus; 3 dokumen DRAF; 0 konflik; timer berhenti. Skrip ini tidak merekam video.

## Persiapan sebelum merekam (di luar take)

- [ ] Deployment publik (atau lokal mode demo yang sama) terbuka tanpa login di browser bersih; zoom 100%; layar 1280×720 atau 1920×1080.
- [ ] Dua file fixture di atas tersedia di folder unduhan; pastikan nama file tidak diubah.
- [ ] Mode tool `fixture`, mode delivery `sandbox`; alamat email demo terkendali; inbox/outbox demo bisa ditampilkan (tanpa PII asli).
- [ ] Rekam layar 1280×720/30fps atau lebih; timer terlihat; notifikasi browser dimatikan; tab lain ditutup. Video final boleh tanpa audio selama caption/subtitle atau penjelasan lisan saat presentasi tersedia; jangan mengklaim ada audio bila tidak ada.
- [ ] Latihan minimal 2 kali dengan stopwatch; total harus masuk 90–180 detik. Jika ada gangguan di tengah take, **ulang dari awal** — jangan menyambung/potong.
- [ ] Pastikan teks di layar tidak memuat klaim terlarang dan data yang tampil sintetis.

## Skrip per detik (revisi, set case-03 chat + transfer)

| Detik | Durasi | Tindakan di layar | Narasi (bila direkam dengan suara) / caption |
|---|---:|---|---|
| 0–10 | 10 dtk | Halaman awal BELA (tanpa login), tampilkan judul + tagline "Satu ruang insiden. Enam langkah agen. Satu tombol manusia." | "Korban penipuan belanja punya bukti berserak dan jendela emas 30 sampai 60 menit. BELA mengubah bukti itu menjadi laporan siap kirim." |
| 10–26 | 16 dtk | Centang consent; unggah **2 file**: `sintetis-03-chat.png` dan `sintetis-03-bukti-transfer.png`; kartu bukti muncul; timer mulai berjalan; status `memeriksa`. | "Korban memberi persetujuan, lalu mengunggah screenshot chat dan bukti transfer. Semua data demo ini sintetis. Timer mulai saat bukti pertama diterima." |
| 26–42 | 16 dtk | Timeline agen berhenti sementara di ask-back: **2 pertanyaan identitas pelapor** (nama, nomor telepon). Jawab `Rina Kartika` dan `0812-0000-0001`; status kembali `memeriksa`. | "Agen bertanya balik bila data wajib belum ada. Saya jawab dua pertanyaan identitas pelapor; agen melanjutkan, bukan mengarang." |
| 42–56 | 14 dtk | Timeline 6 langkah selesai: 1 kumpulkan bukti (`vision.extract`; bukti transfer memakai label fallback deterministik, confidence ≤ 0,70), 2 kronologi, 3 periksa lawan transaksi (`rdap.lookup`, `webrisk.lookup`, `laporan.search`; kegagalan ditulis jujur), 4 pilih jalur, 5 rakit dokumen (`pdf.render`), 6 berhenti untuk manusia. | "Enam langkah berjalan berurutan. Parser deterministik menjaga nominal dan rekening; kegagalan tool ditulis apa adanya, dan temuan adalah indikasi, bukan putusan hukum." |
| 56–70 | 14 dtk | Layar review masuk (status `menunggu · menunggu persetujuan`); timer berhenti; tunjukkan field dengan label keyakinan, sumber bukti, dan status `Perlu dicek` / terverifikasi. | "Agen berhenti di layar review. Setiap field menampilkan nilai, sumber bukti, dan tingkat keyakinan." |
| 70–88 | 18 dtk | **Gerbang 1:** koreksi satu field (mis. nominal menjadi Rp1.510.000 atau field lain yang tersedia), simpan; tunjukkan "Menyimpan… → Tersimpan", dokumen dirakit ulang, penanda "Dokumen diperbarui"; tunjukkan Gerbang 1 lulus. | "Di gerbang pertama, manusia memeriksa fakta. Saya koreksi satu field. Dokumen langsung dirakit ulang dan perubahan tercatat di jejak audit." |
| 88–106 | 18 dtk | Panel **3 kartu dokumen**: Form IASC, surat pengaduan bank, aduan CekRekening. Buka pratinjau: watermark **"DRAF — BELUM DISETUJUI"**, ringkasan 3 poin, tombol **Salin ke WhatsApp**. | "Tiga dokumen siap: Form IASC, surat pengaduan bank, dan aduan CekRekening. Semuanya masih draf ber-watermark, dengan ringkasan tiga poin dan teks siap salin untuk WhatsApp." |
| 106–122 | 16 dtk | Tunjukkan tidak ada dokumen terkirim dan panel kirim terkunci sebelum Setujui. Klik **Setujui** → dialog "Setujui berkas ini?" yang menyebut "Belum ada yang dikirim" → konfirmasi. Status menjadi **`disetujui`**; dokumen FINAL ber-hash. Berhenti 2 detik di layar `disetujui`. | "Sebelum disetujui, nol dokumen keluar. Saya tekan Setujui. Status sekarang disetujui dan berkas terkunci — tetapi belum ada yang dikirim." |
| 122–140 | 18 dtk | Klik **Kirim ke bank** → dialog penerima email demo, subjek, 3 lampiran → konfirmasi → status **`terkirim`** + pesan ID; tampilkan layar hasil: unduh 3 dokumen, ringkasan 3 poin, follow-up terjadwal, tautan resmi untuk kirim sendiri. Bila aman, tampilkan sekilas audit yang mencatat `smtp.send` + `calendar.schedule`. | "Setelah Setujui, pengiriman tetap aksi eksplisit kedua: Kirim ke bank. Pada mode sandbox, email hanya menuju alamat demo. Status menjadi terkirim dan pengingat follow-up dijadwalkan." |
| 140–150 | 10 dtk | Kembali ke halaman ringkasan/judul; tampilkan URL publik di layar, tagline, dan baris "Semua dokumen adalah draft untuk diperiksa sebelum lapor." | "Dari unggah sampai tiga dokumen siap dalam waktu di bawah lima menit, dari rata-rata dua belas jam. BELA mempercepat dan melengkapi laporan — berkas siap kirim, user yang mengirim." |

**Total target: 150 detik** — aman di rentang 90–180 detik. Jika perlu dipangkas, kurangi jeda di detik 56–70 dan 140–150, bukan detik Gerbang 1/2.

## Yang wajib terlihat di rekaman

- [ ] URL publik terbuka **tanpa login**; tidak ada halaman akun.
- [ ] Consent eksplisit dicentang sebelum unggah.
- [ ] Unggah **tepat 2 file** `sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png`; kartu bukti + status `memeriksa`.
- [ ] Ask-back identitas pelapor dijawab; tidak ada konflik nominal.
- [ ] Enam langkah agen di timeline dan minimal `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render` terlihat (status unavailable/fallback ditulis jujur).
- [ ] Confidence per field + sumber bukti + mapping label status UI.
- [ ] Koreksi satu field di Gerbang 1 memicu render ulang dokumen.
- [ ] Tiga dokumen berbeda: Form IASC, surat pengaduan bank, aduan CekRekening; watermark DRAF + ringkasan 3 poin.
- [ ] **0 dokumen keluar sebelum Setujui** terlihat jelas.
- [ ] **Setujui** → status `disetujui` (tidak otomatis `terkirim`).
- [ ] **Kirim ke bank** eksplisit → status `terkirim`; email sandbox/alamat demo; follow-up terjadwal; audit tercatat.
- [ ] Timer/waktu nyata < 5 menit disebut dan terlihat.
- [ ] Penutup memakai kalimat aman + disclaimer draft.
- [ ] Tidak ada halaman error/tautan kedaluwarsa di akhir rekaman.

## Jangan diucapkan / ditampilkan

- Jangan: "BELA mengembalikan uang korban." → Katakan: "BELA mempercepat dan melengkapi laporan."
- Jangan: "Agen kami tersambung ke IASC." → Katakan: "Berkas siap kirim, user yang mengirim."
- Jangan: "Ini menggantikan kuasa hukum." → Katakan: "Ini draft untuk diperiksa sebelum lapor."
- Jangan menyebut auto-submit ke IASC/portal resmi, afiliasi resmi OJK/IASC/bank, akurasi 100%, jaminan dana kembali, atau menggantikan laporan polisi/kuasa hukum.
- Jangan menampilkan data pribadi asli, email asli, nomor rekening asli, atau isi inbox pribadi; gunakan fixture sintetis dan inbox demo.

## Setelah rekaman

- Cek durasi file final 90–180 detik; resolusi ≥ 720p; satu take tanpa cut/transisi.
- Tonton ulang dengan daftar "wajib terlihat" dan "jangan diucapkan"; pastikan ±12 detik terakhir bukan halaman error; catat deviasi.
- Simpan file master + unggah ke kanal yang diminta; isi tautan video di `docs/README-FINAL-DRAFT.md` / `README.md`; perbarui status di `docs/DELIVERABLES.md`.
- Simpan bukti (tanggal rekam, URL, commit, durasi, resolusi) di `docs/QA-STATUS.md`.
