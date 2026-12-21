# Template Surat Orisinalitas dan Deklarasi AI — BELA

> **Status:** final draf (20 Des 2026) untuk identitas sementara **Tim BELA · Tech League 2026**. Bagian yang wajib diisi manusia sebelum unggah: nama lengkap, NIM, peran, kota/tanggal, dan tanda tangan seluruh anggota. Jangan menaruh dokumen bertanda tangan berisi data pribadi asli di repo publik; simpan salinan fisik/PDF final di kanal pengumpulan resmi.

## Bagian A — Surat Orisinalitas Karya

**SURAT PERNYATAAN ORISINALITAS KARYA**

Yang bertanda tangan di bawah ini, anggota tim **Tim BELA · Tech League 2026** peserta **Tech League 2026 — Software Development**:

| No. | Nama Lengkap | NIM / Identitas | Peran dalam Tim | Tanda Tangan |
|---:|---|---|---|---|
| 1 | [Nama 1] | [NIM 1] | [Peran 1] |  |
| 2 | [Nama 2] | [NIM 2] | [Peran 2] |  |
| 3 | [Nama 3] | [NIM 3] | [Peran 3] |  |
| 4 | [Nama 4] | [NIM 4] | [Peran 4] |  |

Dengan ini menyatakan bahwa karya berjudul **"BELA — agen tanggap darurat penipuan belanja online"** yang kami kirimkan untuk **Tech League 2026 — Software Development** adalah:

1. **Karya asli** hasil kerja tim kami sendiri, bukan plagiasi, bukan salinan karya pihak lain, dan tidak melanggar hak cipta atau hak kekayaan intelektual pihak ketiga.
2. **Dikembangkan dan dipahami bersama** oleh seluruh anggota tim; setiap anggota mampu menjelaskan alur produk, arsitektur, agen enam langkah, dua gerbang manusia, dan bagian kode yang menjadi tanggung jawabnya.
3. **Menggunakan pustaka, aset, atau referensi pihak ketiga secara sah** dengan atribusi yang dicantumkan di repositori/dokumen sesuai lisensi masing-masing.
4. **Tidak menggunakan data pribadi asli** korban, nomor rekening asli, atau bukti penipuan asli dalam repo, demo, poster, maupun video; seluruh data demo adalah **sintetis dan berlabel**.
5. **Mematuhi ketentuan lomba**, termasuk tenggat pengumpulan dan larangan klaim yang tidak benar.
6. **Belum pernah dikirimkan** ke kompetisi lain yang sedang berlangsung atau telah menang, kecuali diizinkan secara tertulis oleh penyelenggara.

Apabila di kemudian hari terbukti ada pelanggaran orisinalitas, kami siap menerima konsekuensi sesuai peraturan lomba.

Dibuat di: **[Kota]**
Tanggal: **[Tanggal, sebelum 6 Januari 2027]**

Mengetahui/Menyetujui,
Ketua Tim: [Nama Ketua] — Tanda tangan: ____________________

---

## Bagian B — Deklarasi Penggunaan Kecerdasan Artifisial (AI)

**DEKLARASI PENGGUNAAN AI**

Kami, tim **Tim BELA · Tech League 2026**, dengan ini menyatakan secara jujur penggunaan alat kecerdasan artifisial (AI) dalam proses pengerjaan karya **BELA** untuk **Tech League 2026 — Software Development**:

### B.1 Daftar alat AI yang digunakan

| No. | Nama alat/model | Versi/akses | Penggunaan utama | Bagian karya yang dibantu | Pemeriksaan manusia |
|---:|---|---|---|---|---|
| 1 | Orca bots (Vibe coder, BELA Backend, BELA Frontend, BELA AI, BELA QA) di Claude Code | Des 2026 | Koordinasi, penulisan kode, fixture, tes, dokumen, poster, QA | `src/`, `db/`, `fixtures/`, `tests/`, `scripts/`, `docs/`, `poster/` | Seluruh keluaran diperiksa dan dijalankan ulang oleh tim/pemilik; suite 223/223 tes regresi sintetis, smoke & acceptance publik, review manusia |
| 2 | Playwright Chromium headless (otomasi non-AI) | 161.x | Tangkapan layar dari deployment publik; rekaman video demo final 21 Des 2026 dari server lokal mode demo/fixture/sandbox (build main yang sama; URL publik tampil di penutup) | `docs/assets/`, `docs/qa-evidence/video/`, verifikasi visual | Hasil diperiksa manual (0 console error, cek keterlacakan status UI; 31 frame + 29 takarir ditinjau) |

*Catatan tim:* Pengembangan BELA menggunakan agen AI (bot Orca di Claude Code) sebagai alat bantu penulisan kode, dokumen, poster, dan skrip pengujian di bawah koordinasi dan review manusia. Semua keluaran AI diperiksa, diuji, dan disunting; keputusan arsitektur, keamanan, etika, dan konten final tetap berada di tangan manusia. Tambahkan alat lain bila anggota memakainya; jangan menyembunyikan alat yang dipakai.

### B.2 Pernyataan tanggung jawab

1. Kami **tidak** menyerahkan karya yang sepenuhnya dihasilkan otomatis tanpa kontribusi, pemahaman, dan tanggung jawab manusia.
2. Seluruh kode, dokumen, poster, video, dan data dalam karya telah **ditinjau, diuji, dan dapat dipertanggungjawabkan** oleh anggota tim.
3. **Tidak ada data pribadi asli**, kredensial, atau rahasia yang dikirim ke layanan AI pihak ketiga; semua data uji adalah **sintetis**.
4. Penggunaan AI **tidak menggantikan** kewajiban orisinalitas, atribusi, dan kepatuhan terhadap aturan lomba.
5. Kami bersedia menjelaskan penggunaan AI dan mempertanggungjawabkan setiap bagian karya saat penjurian.

Dibuat di: **[Kota]**
Tanggal: **[Tanggal, sebelum 6 Januari 2027]**

| No. | Nama Lengkap | NIM / Identitas | Tanda Tangan |
|---:|---|---|---|
| 1 | [Nama 1] | [NIM 1] |  |
| 2 | [Nama 2] | [NIM 2] |  |
| 3 | [Nama 3] | [NIM 3] |  |
| 4 | [Nama 4] | [NIM 4] |  |

---

## Checklist sebelum unggah (QA)

- [ ] Nama tim, nama lengkap, NIM, dan peran semua anggota sudah benar (tanpa placeholder).
- [ ] Judul karya dan nama lomba/peserta sesuai.
- [ ] Bagian B mencantumkan **semua** alat AI yang benar-benar dipakai, termasuk agen/bot pengembangan; tidak ada yang disembunyikan.
- [ ] Pernyataan data sintetis & tidak ada data asli sesuai kondisi repo.
- [ ] Ditandatangani seluruh anggota dan bertanggal sebelum tenggat.
- [ ] Format kanal pengumpulan sesuai ketentuan lomba; salinan final tersimpan di folder deliverable non-publik.
- [ ] Tautan/file unggahan diverifikasi bisa dibuka; status diperbarui di `docs/DELIVERABLES.md`.
