# BELA — agen tanggap darurat penipuan belanja online

BELA membantu korban penipuan belanja online mengubah bukti yang berserak (screenshot chat, bukti transfer, mutasi) menjadi paket laporan siap kirim dalam hitungan menit. Agen bekerja sampai titik keputusan; manusia yang memeriksa dan menekan **Setujui**.

> Proyek ini untuk **Tech League 2026 — Software Development**. Deadline: **6 Jan 2027, 23:59 WIB**.

Referensi lengkap ada di [`docs/BELA_Memo_Keputusan_Tim.pdf`](docs/BELA_Memo_Keputusan_Tim.pdf) dan [`docs/Poster_4x5_Brief.pdf`](docs/Poster_4x5_Brief.pdf).

## Masalah

- Kerugian penipuan digital nasional: **Rp104,3 T** setahun (OJK, 2026), naik 112% dari 2025.
- **80%** korban baru lapor ke IASC setelah 12 jam; hanya **3%** pelapor yang melapor ke otoritas.
- Hanya **12%** pelapor yang akhirnya menerima uang kembali.
- Jendela emas: uang pindah dalam **30–60 menit**.
- Korban tidak kekurangan informasi; yang kurang adalah **alat yang mengubah bukti berserakan menjadi laporan siap kirim**.

## Solusi

**Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

1. **Kumpulkan bukti** — unggah screenshot chat, bukti transfer, mutasi, tautan; semua dibaca dan dinormalkan.
2. **Susun kronologi** — rekonstruksi urutan kejadian, tandai fakta yang belum ada, tanyakan spesifik ke korban.
3. **Periksa lawan transaksi** — umur domain (RDAP), URL berbahaya (Web Risk), riwayat laporan rekening (basis data laporan).
4. **Pilih jalur laporan** — IASC per rekening tujuan, surat bank, draft LP, aduan CekRekening.
5. **Rakit dokumen** — isi formulir, tulis kronologi, lampirkan bukti, ekspor PDF siap unggah.
6. **Berhenti untuk manusia** — layar review, tombol **Setujui**, kirim ke email bank, jadwalkan follow up.

**Dua gerbang manusia:**

- **Gerbang 1** — validasi fakta; setiap field bisa dikoreksi; skor keyakinan terlihat.
- **Gerbang 2** — persetujuan kirim; tidak ada dokumen keluar sebelum **Setujui** ditekan.

## Tiga fitur utama

1. **Ruang insiden** — unggah bukti, timeline agen, kartu bukti, layar review, tombol Setujui.
2. **Agen enam langkah** — ekstraksi bukti, susun kronologi, cek lawan transaksi, pilih jalur, rakit dokumen, berhenti untuk manusia.
3. **Paket laporan** — Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; siap unggah atau kirim.

## Arsitektur & stack

- **Next.js** + **orkestrator agen** + **Postgres** + **object storage**
- Tool layer dipisah dan deterministik; jejak agent tersimpan untuk audit.
- Enam tool: vision/extraction, RDAP, Web Risk, pencarian laporan rekening, render PDF, email (`smtp.send`) + kalender.
- Status jelas: menunggu, memeriksa, disetujui, terkirim; error state jujur; fixture demo.
- Deployment publik tanpa login, hidup sampai 19 Jan 2027.

## Metrik & rubrik

- **Metrik utama:** waktu dari unggah ke tiga dokumen siap, target **< 5 menit** (dari rata-rata 12 jam).
- **Rubrik:** Implementasi agen & kolaborasi manusia 25%, Fungsi & kualitas teknis 20%, Identifikasi masalah & nilai solusi 20%, Arsitektur & rekayasa 15%, UI/UX & poster 10%, Dampak & keberlanjutan 10%.
- **Final:** live demo 30%, penguasaan teknis 25%, stabilitas 20%.
- **Definisi selesai:** < 5 menit dari unggah ke tiga dokumen siap; 0 dokumen terkirim tanpa Setujui; 10/10 latihan alur inti lulus; deployment publik hidup sampai 19 Jan.

## Kalimat yang tidak boleh diucapkan

- Jangan: "BELA mengembalikan uang korban." → Katakan: "BELA mempercepat dan melengkapi laporan."
- Jangan: "Agen kami tersambung ke IASC." → Katakan: "Berkas siap kirim, user yang mengirim."
- Jangan: "Ini menggantikan kuasa hukum." → Katakan: "Ini draft untuk diperiksa sebelum lapor."

Semua dokumen adalah draft untuk diperiksa korban. Tidak ada janji hasil, tidak ada klaim resmi institusi.

## Yang sengaja tidak dibangun sampai 6 Jan

- Auto-submit ke portal IASC
- Voice call ke call center bank
- Aplikasi mobile native
- Semua modus scam sekaligus
- Dompet digital atau integrasi pembayaran

## Peran tim

| Peran | Tanggung jawab |
|---|---|
| **A** | Komando + Backend: orkestrator agen, tool layer, basis data, deployment, integrasi |
| **B** | Frontend + Desain: ruang insiden, alur approval, komponen UI, poster 4:5 |
| **C** | AI + Evaluasi: ekstraksi vision, prompt, confidence, 10 kasus uji sintetis |
| **D** | Bukti + Demo: proposal, README, video satu take, QA, surat orisinalitas |

Semua menulis kode; semua wajib bisa menjelaskan alur agen.

## Timeline & gerbang

| Tahap | Tanggal | Gerbang |
|---|---|---|
| Sprint 0 · Fondasi | 18–21 Des | G1 21 Des: demo internal 60 detik; spesifikasi & wireframe; repo + CI; spike screenshot → JSON laporan |
| Sprint 1 · Alur inti | 22–28 Des | G2 28 Des: end-to-end lulus di deployment publik tanpa login |
| Sprint 2 · Bukti | 29 Des–2 Jan | G3 2 Jan: semua deliverable versi pertama ada |
| Sprint 3 · Kunci | 3–6 Jan | G4 4 Jan: latihan 10 kali, freeze fitur 4 Jan, unggah 5 Jan, submit 6 Jan sebelum 15.00 WIB |

## Enam deliverable resmi

1. Proposal teknis (PDF, maks. 10 halaman)
2. Poster 4:5 + QR (1080×1350)
3. Repo publik + README (9 bagian wajib)
4. Deployment publik tanpa login (hidup sampai 19 Jan 2027)
5. Video demo 90–180 detik, satu take, 720p+
6. Surat orisinalitas + deklarasi AI

## Cara kerja dengan bot Orca

- **Vibe coder** — koordinator, arsitek, review, gate UI/UX.
- **BELA Backend** — backend, orkestrator, tool layer, DB, deployment.
- **BELA Frontend** — ruang insiden, approval flow, poster.
- **BELA AI** — ekstraksi vision, confidence, fixture, 10 kasus uji.
- **BELA QA** — QA, audit rubrik, README, proposal, video, deklarasi.

Bot adalah pemilik area; perubahan kode dikerjakan lewat worker di worktree terpisah dan diverifikasi sebelum digabung. Keputusan akhir tetap di tangan manusia.
