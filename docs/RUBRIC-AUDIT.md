# Audit Rubrik BELA

Dokumen kerja QA. Sumber: [`README.md`](../README.md) dan memo keputusan tim. Status per 19 Des 2026 (Sprint 0) — **belum ada bukti final**; kolom status diisi `Belum` sampai artefak diperiksa.

Aturan audit:
- Setiap kriteria harus punya **bukti yang bisa dibuka juri** (file repo, URL deployment, atau detik tertentu di video demo), bukan hanya narasi di slide.
- Setiap bukti dicek ulang oleh BELA QA pada G3 (2 Jan) dan G4 (4 Jan).
- Tidak ada klaim terlarang dari README di dokumen, UI, poster, video, maupun jawaban lisan.

## 1. Rubrik penilaian utama (total 100%)

| Kriteria | Bobot | Yang dicari juri | Bukti konkret yang wajib ada | Lokasi bukti | Pemilik | Status |
|---|---:|---|---|---|---|---|
| Implementasi agen & kolaborasi manusia | 25% | Agen benar-benar menjalankan 6 langkah berurutan, bukan mock; dua gerbang manusia nyata dan mengikat | (1) Kode orkestrator 6 langkah dengan tool layer terpisah; (2) transkrip/jejak agent tersimpan untuk audit; (3) UI Gerbang 1 (validasi fakta, edit field, confidence terlihat); (4) UI Gerbang 2 (tombol **Setujui**); (5) bukti 0 dokumen terkirim sebelum Setujui; (6) demo 60 detik / video memperlihatkan agen berhenti di gerbang | `src/` orkestrator & tool, `docs/SPEC.md`, `docs/ARCHITECTURE.md`, `docs/WIREFRAME.md`, video demo, hasil uji `docs/TEST-PLAN.md` | Backend (A), Frontend (B), AI (C), QA (D) | Belum |
| Fungsi & kualitas teknis | 20% | Alur inti lulus end-to-end, stabil, error state jujur, hasil benar pada data sintetis | (1) 10/10 latihan alur inti lulus dengan bukti log/tangkapan layar; (2) 3 skenario fixture menghasilkan 3 dokumen berbeda; (3) waktu unggah → 3 dokumen siap < 5 menit; (4) penanganan error state (tool gagal/timeout/bukti kurang) tanpa hasil palsu; (5) PDF valid bisa diunduh; (6) deployment publik tanpa login bisa dipakai | `docs/TEST-PLAN.md`, `fixtures/`, `spikes/chat-to-json/`, log uji, URL deployment, video | Backend (A), AI (C), QA (D) | Belum |
| Identifikasi masalah & nilai solusi | 20% | Masalah tajam dan solusi menjawabnya dengan angka dan alur yang masuk akal | (1) Data masalah dari README (Rp104,3 T OJK 2026; 80% lapor >12 jam; 3% lapor otoritas; 12% uang kembali; jendela emas 30–60 menit) dengan atribusi yang konsisten; (2) sebelum/sesudah: rata-rata 12 jam → target < 5 menit; (3) 3 fitur utama jelas; (4) proposal teknis ≤ 10 halaman memuat masalah, solusi, metrik, dan dampak; (5) narasi tetap "mempercepat dan melengkapi laporan" | `README.md`, proposal PDF, poster, video, `docs/DELIVERABLES.md` | QA (D), Vibe coder | Belum |
| Arsitektur & rekayasa | 15% | Pemisahan komponen rapi, deterministik, bisa dijelaskan, ada CI | (1) Diagram dan penjelasan Next.js + orkestrator + Postgres + object storage; (2) 6 tool bernama eksplisit (`vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send` + `calendar.schedule`); (3) state machine 4 status (`menunggu`, `memeriksa`, `disetujui`, `terkirim`); (4) jejak agent tersimpan; (5) repo publik dengan CI lulus (build/test) dan riwayat commit terlihat | `docs/ARCHITECTURE.md`, `docs/SPEC.md`, `src/`, `.github/workflows/`, `package.json`, tab Actions repo | Backend (A), Vibe coder | Belum |
| UI/UX & poster | 10% | Ruang insiden mudah dipakai korban panik; dua gerbang jelas; poster 4:5 komunikatif | (1) Wireframe & implementasi: unggah, kartu bukti, timeline, layar review, 2 gerbang, timer, status kosong/loading/error; (2) alur bisa diselesaikan tanpa login; (3) poster 1080×1350 rasio 4:5 + QR yang mengarah ke deployment dan dipindai (diuji); (4) teks poster tanpa klaim terlarang; (5) kontras dan keterbacaan layar kecil | `docs/UX-FLOW.md`, `docs/DESIGN.md`, `docs/WIREFRAME.md`, poster final, UI deployment | Frontend (B), Vibe coder (gate UI/UX) | Belum |
| Dampak & keberlanjutan | 10% | Solusi bisa dipakai nyata setelah lomba dan tidak melanggar batas etika | (1) Deployment publik hidup sampai 19 Jan 2027 (dicek berkala, bukti uptime/tanggal cek); (2) batas produk jujur: draft untuk diperiksa, user yang mengirim, bukan pengganti kuasa hukum; (3) daftar "yang sengaja tidak dibangun sampai 6 Jan" dihormati; (4) data sintetis tanpa data pribadi asli; (5) rencana lanjutan/keberlanjutan di proposal | URL deployment, bukti cek layanan, proposal, `README.md` | Backend (A), QA (D), Vibe coder | Belum |

## 2. Rubrik babak final (total 100%)

| Kriteria final | Bobot | Bukti/cek yang harus lulus | Cara QA menguji | Status |
|---|---:|---|---|---|
| Live demo | 30% | Demo publik berjalan dari unggah bukti sintetis sampai 3 dokumen siap + **Setujui**; selesai < 5 menit; narasi tanpa klaim terlarang; sesuai skrip G1 | Latihan 10 kali di deployment publik tanpa login (lihat `docs/TEST-PLAN.md`); rekam waktu tiap latihan; pakai skrip `docs/G1-DEMO-SCRIPT.md` sebagai kerangka | Belum |
| Penguasaan teknis | 25% | Setiap anggota bisa menjelaskan 6 langkah agen, 6 tool, 4 status, 2 gerbang, kontrak JSON, mengapa tool deterministik, dan batas sistem | Q&A internal: setiap anggota menjawab 5 pertanyaan teknis tanpa membaca catatan; jawaban dicek terhadap `docs/SPEC.md` dan `docs/ARCHITECTURE.md` | Belum |
| Stabilitas | 20% | 10/10 latihan alur inti lulus di deployment publik; error state jujur; 0 dokumen terkirim tanpa Setujui; deployment hidup sampai 19 Jan 2027 | Jalankan daftar T01–T10 dan kasus tepi; cek log/audit; cek URL tiap hari sampai 19 Jan | Belum |

## 3. Bukti minimum per deliverable

| Deliverable | Bukti yang diaudit QA | Kriteria lulus |
|---|---|---|
| Proposal teknis | PDF ≤ 10 halaman | Halaman ≤ 10; memuat masalah (angka + sumber), solusi 6 langkah/2 gerbang, arsitektur, metrik < 5 menit, batas & etika, tim; tidak ada klaim terlarang |
| Poster 4:5 + QR | File 1080×1350 | Rasio 4:5; QR terbaca dan membuka deployment; pesan utama jelas; tanpa klaim terlarang |
| Repo publik + README | URL repo publik; README 9 bagian | Repo bisa diakses publik; CI lulus; 9 bagian ada (lihat `docs/DELIVERABLES.md`); fixture sintetis berlabel; tanpa secret/data asli |
| Deployment publik | URL tanpa login | Bisa dibuka tanpa akun; alur inti jalan; hidup sampai 19 Jan 2027 |
| Video demo | File 90–180 detik, satu take, ≥720p | Durasi 90–180 detik; satu take tanpa potongan; resolusi ≥ 720p; memperlihatkan unggah, 6 langkah, 2 gerbang, 3 dokumen; audio/teks tanpa klaim terlarang |
| Surat orisinalitas + deklarasi AI | PDF/scan bertanda tangan | Nama tim & karya asli; deklarasi penggunaan AI jujur; tanggal sebelum tenggat |

## 4. Checklist klaim terlarang dan klaim yang harus dihindari

### 4.1 Dilarang keras (dari README)

Centang `[x]` hanya jika sudah dicek di **semua** permukaan: UI, poster, proposal, video (audio + teks), README, jawaban lisan.

- [ ] Tidak ada "BELA mengembalikan uang korban" (atau variasi: uang kembali, refund, dana dipulihkan). Ganti: "BELA mempercepat dan melengkapi laporan."
- [ ] Tidak ada "Agen kami tersambung ke IASC" (atau variasi: terintegrasi, terkoneksi, login ke portal, auto-submit). Ganti: "Berkas siap kirim, user yang mengirim."
- [ ] Tidak ada "Ini menggantikan kuasa hukum" (atau variasi: pengganti advokat/konsultan hukum). Ganti: "Ini draft untuk diperiksa sebelum lapor."

### 4.2 Klaim yang harus dihindari (risiko tinggi)

- [ ] Tidak menjanjikan hasil: "pasti kembali", "dijamin cair", "100% berhasil", "pasti ditindak".
- [ ] Tidak mengklaim afiliasi/resmi institusi: OJK, IASC, bank, CekRekening, Web Risk, RDAP sebagai mitra atau pemberi mandat.
- [ ] Tidak mengklaim akurasi mutlak: "100% akurat", "tanpa kesalahan", "otomatis benar".
- [ ] Tidak menyebut pengiriman otomatis ke bank/portal resmi; email bank hanya setelah **Setujui** dan tetap draft untuk diperiksa.
- [ ] Tidak menyebut menggantikan polisi/laporan resmi atau memberi nasihat hukum pasti.
- [ ] Tidak memakai data pribadi asli korban, rekening asli, atau screenshot chat asli; semua fixture sintetis dan berlabel.
- [ ] Tidak menjanjikan fitur di luar cakupan ("yang sengaja tidak dibangun sampai 6 Jan": auto-submit IASC, voice call call center, mobile native, semua modus scam, dompet digital/pembayaran).
- [ ] Angka masalah dikutip dengan sumber dan tidak dibulatkan/diperbesar tanpa dasar (Rp104,3 T OJK 2026; 80%; 3%; 12%; 30–60 menit).

### 4.3 Kalimat pengganti yang aman

- "BELA mengubah bukti berserak menjadi paket laporan siap kirim; korban yang memeriksa dan menekan Setujui."
- "BELA mempercepat dan melengkapi laporan, bukan mengembalikan uang."
- "Semua dokumen adalah draft untuk diperiksa sebelum lapor; tidak ada janji hasil."
- "Tiga dokumen (Form IASC, surat bank, aduan CekRekening) disiapkan siap unggah/kirim; user yang mengirim."

## 5. Ritme audit

| Waktu | Cakupan | Keluaran |
|---|---|---|
| G1 · 21 Des | Cek dokumen Sprint 0 dan demo internal 60 detik | Catatan QA di handoff Vibe coder |
| G2 · 28 Des | End-to-end di deployment publik tanpa login | Hasil awal T01–T10 |
| G3 · 2 Jan | Semua 6 deliverable versi pertama | Tabel bukti per kriteria + daftar celah |
| G4 · 4 Jan | 10/10 latihan alur inti, freeze fitur, audit klaim final | Laporan lulus/celah |
| 5–6 Jan | Cek unggah dan submit sebelum 6 Jan 15.00 WIB | Konfirmasi |
| 7–19 Jan | Cek deployment tetap hidup | Bukti cek berkala |
