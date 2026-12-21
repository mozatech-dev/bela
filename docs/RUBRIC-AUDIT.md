# Audit Rubrik BELA

Dokumen kerja QA. Sumber: [`README.md`](../README.md), `docs/PROPOSAL.md`, `docs/QA-STATUS.md`, memo keputusan tim + `docs/MEMO-ADDENDUM.md`. **Status per 21 Des 2026 (pasca-putaran publik, remediasi audit, video final 151 dtk, fix mirror Postgres + logging, main `a979175`).** Status ditulis apa adanya: `Terbukti (sebagian)` = bukti ada untuk bagian yang disebut, bukan klaim seluruh kriteria final selesai; `Belum` = belum ada latihan/bukti yang dilakukan.

Aturan audit:
- Setiap kriteria harus punya **bukti yang bisa dibuka juri** (file repo, URL deployment, atau detik tertentu di video demo), bukan hanya narasi di slide.
- Setiap bukti dicek ulang oleh BELA QA pada G3 (2 Jan) dan G4 (4 Jan); angka tes terkini **223/223** (21 Des 2026, main `a979175`) — uji regresi sintetis, bukan klaim bebas bug/100%.
- Tidak ada klaim terlarang dari README di dokumen, UI, poster, video, maupun jawaban lisan.
- **Tidak mengklaim 10 putaran penuh T01–T10 sudah dijalankan** sampai log di `docs/FINAL-DEMO-RUNBOOK.md` terisi.

## 1. Rubrik penilaian utama (total 100%)

| Kriteria | Bobot | Yang dicari juri | Bukti konkret yang wajib ada | Lokasi bukti | Pemilik | Status (20 Des 2026) |
|---|---:|---|---|---|---|---|
| Implementasi agen & kolaborasi manusia | 25% | Agen benar-benar menjalankan 6 langkah berurutan, bukan mock; dua gerbang manusia nyata dan mengikat | (1) Kode orkestrator 6 langkah dengan tool layer terpisah (7 tool + parser deterministik); (2) jejak audit per insiden append-only + teredaksi; (3) UI Gerbang 1 (validasi fakta, edit field, confidence); (4) UI Gerbang 2 (tombol **Setujui**); (5) bukti 0 dokumen terkirim sebelum Setujui (deliver 409/final 403, smoke G6–G9); (6) demo/video memperlihatkan agen berhenti di gerbang | `src/lib/orchestrator/`, `src/lib/tools/`, `src/lib/extraction/`, `docs/SPEC.md`, `docs/ARCHITECTURE.md`, `docs/qa-evidence/public/`, `docs/qa-evidence/visual/` | Backend (A), Frontend (B), AI (C), QA (D) | **Terbukti (sebagian)** — kode, UI, G2 publik 10/10, guard 0 dokumen keluar lulus; remediasi Wave 1/2/2A/2B/Frontend sudah merge & tercakup 223 tes regresi sintetis; **video demo final 151,367 dtk + takarir Indonesia, alur lengkap termasuk Setujui/Kirim (F-QA-07 ditutup 21 Des 2026)**; take direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik di penutup |
| Fungsi & kualitas teknis | 20% | Alur inti lulus end-to-end, stabil, error state jujur, hasil benar pada data sintetis | (1) 10/10 kriteria cakupan T01–T10 via smoke/API/UI + 10 putaran penuh nanti; (2) 3 skenario F1–F3 + fixture case-04..10 7/7; (3) waktu unggah → 3 dokumen siap < 5 menit; (4) error state jujur (E01/E03–E07/E10/E11 lulus; E02/E08/E12 unit test); (5) PDF valid bisa diunduh; (6) deployment publik tanpa login bisa dipakai; (7) suite 223 tes regresi sintetis lulus | `docs/TEST-PLAN.md`, `docs/qa-evidence/public/`, `fixtures/`, `docs/EVALUATION-REPORT.md`, URL deployment | Backend (A), AI (C), QA (D) | **Terbukti (sebagian)** — smoke 15/15 ×2 (publik pra-remediasi) + 15/15 ×2 (lokal pasca-remediasi), API 6/6 (termasuk live `qa-api-scenarios` 6/6 setelah fix mirror Postgres), fixture 7/7, visual browser lulus, waktu <5 dtk, 223/223 tes; **10 putaran penuh belum**, verifikasi publik pasca-remediasi belum lengkap, F-QA-05 (E02/E08/E12) terbuka; video final tersedia |
| Identifikasi masalah & nilai solusi | 20% | Masalah tajam dan solusi menjawabnya dengan angka dan alur yang masuk akal | (1) Data masalah bersumber jelas: Rp104,3 T & 112% (GASA 2026), 80% lapor >12 jam (IASC/OJK via Kontan), 3% korban lapor otoritas & 12% pelapor terima uang kembali (GASA 2026), jendela emas 30–60 menit (Satgas PASTI OJK via Kontan), 135 ribu/Rp1,39 T (IASC per 31 Okt 2026 via Radar Banyumas); (2) sebelum/sesudah: rata-rata 12 jam → target <5 menit; (3) 3 fitur utama jelas; (4) proposal PDF ≤10 hal (6 hal bersih) memuat masalah, solusi, metrik, sumber primer; (5) narasi "mempercepat dan melengkapi laporan" | `README.md` §2, `docs/PROPOSAL.md` §1/§10 + `docs/BELA-Proposal-Teknis.pdf`, `docs/qa-evidence/public/` | QA (D), Vibe coder | **Terbukti (sebagian)** — README & PROPOSAL sudah beralih ke GASA/IASC/OJK via Kontan/Radar Banyumas + daftar sumber primer; PDF 6 hal bersih (verifikasi pypdf 20 Des 2026); sinkronisasi copy landing/poster oleh Art Director/Frontend (di luar batch ini) |
| Arsitektur & rekayasa | 15% | Pemisahan komponen rapi, deterministik, bisa dijelaskan, ada CI | (1) Diagram & penjelasan sesuai implementasi: Next.js + orkestrator `runAgent` sinkron + Postgres/demo repo + storage lokal volume + `pdf.render` via `pdf-lib`; (2) **7 tool** (`vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`) + parser deterministik; (3) state machine 4 status + lock per insiden; (4) jejak audit append-only & teredaksi per insiden; (5) mirror Postgres `scopedUuid` per insiden + logging detail error tersanitasi; (6) repo publik + CI remote belum (owner J-01) | `docs/ARCHITECTURE.md` (disinkronkan 21 Des 2026, v0.4), `docs/SPEC.md`, `src/`, `db/migrations/`, `.github/workflows/ci.yml`, `package.json` | Backend (A), Vibe coder | **Terbukti (sebagian)** — ARCHITECTURE v0.4 sesuai implementasi pasca-remediasi (migrasi 0001–0004 + advisory lock/transaksi, lock per insiden, retensi in-process, redaksi audit, append-only, magic bytes/CSP/HSTS, readiness `?deep=1`, `scopedUuid` mirror + log error Postgres); 223 tes lulus; repo publik & CI hijau remote belum (owner J-01) |
| UI/UX & poster | 10% | Ruang insiden mudah dipakai korban panik; dua gerbang jelas; poster 4:5 komunikatif | (1) Wireframe & implementasi: unggah, kartu bukti, timeline, layar review, 2 gerbang, timer, status kosong/loading/error; (2) alur bisa diselesaikan tanpa login; (3) poster 1080×1350 + QR ke deployment (uji pindai perangkat belum); (4) teks poster tanpa klaim terlarang; (5) kontras & keterbacaan layar kecil; landing `/landing` QA lulus | `docs/UX-FLOW.md`, `docs/DESIGN.md`, `docs/WIREFRAME.md`, `poster/`, `docs/qa-evidence/visual/`, `docs/landing/QA-REPORT.md` | Frontend (B), Vibe coder | **Terbukti (sebagian)** — visual browser 1440/390 lulus (pra-Wave 3), UI tests 76/76 (termasuk fokus dialog, duplikat, ICS, form pelapor), landing QA lulus (axe 0, overflow 0); poster final komposit 2 kolom + tombol Setujui (J-08) & metadata/QR pixel-verified 41×41 ECC Q (J-19) sudah diperbaiki; **QR belum diuji pindai perangkat (J-14)**; KTP tidak menyimpan byte mentah (hanya pratinjau SVG terblur) |
| Dampak & keberlanjutan | 10% | Solusi bisa dipakai nyata setelah lomba dan tidak melanggar batas etika | (1) Deployment publik hidup sampai 19 Jan 2027 (dicek berkala — belum selesai); (2) batas produk jujur: draft untuk diperiksa, user yang mengirim, bukan pengganti kuasa hukum; (3) daftar "yang sengaja tidak dibangun sampai 6 Jan" dihormati; (4) data sintetis tanpa data pribadi asli; (5) rencana lanjutan di proposal | URL deployment, `docs/QA-STATUS.md` (pemantauan), `docs/PROPOSAL.md`, `README.md`, `docs/MEMO-ADDENDUM.md` | Backend (A), QA (D), Vibe coder | **Terbukti (sebagian)** — live 20 Des 2026, disclaimers & data sintetis; uptime sampai 19 Jan belum selesai; retensi in-process sudah aktif, KTP tanpa byte mentah, audit teredaksi/append-only, enkripsi at-rest dikoreksi jujur (tidak ada enkripsi aplikasi) |

## 2. Rubrik babak final (total 100%)

| Kriteria final | Bobot | Bukti/cek yang harus lulus | Cara QA menguji | Status (20 Des 2026) |
|---|---:|---|---|---|
| Live demo | 30% | Demo publik berjalan dari unggah bukti sintetis sampai 3 dokumen siap + **Setujui**; selesai < 5 menit; narasi tanpa klaim terlarang; sesuai skrip | Latihan 10 kali di deployment publik tanpa login (lihat `docs/FINAL-DEMO-RUNBOOK.md`; log §5); pakai skrip 3 menit dan set fixture case-03 yang sudah diverifikasi dry-run (`scripts/verify-demo-script.mjs`) | **Belum** — skrip 3 menit, pembagian pembicara, checklist, jalur cadangan, dan dry-run siap; latihan resmi belum dilakukan; video cadangan final 151,367 dtk + takarir Indonesia siap (F-QA-07 ditutup 21 Des 2026; lihat `docs/VIDEO-SCRIPT.md`) |
| Penguasaan teknis | 25% | Setiap anggota bisa menjelaskan 6 langkah agen, 7 tool, 4 status, 2 gerbang, kontrak JSON, mengapa tool deterministik, dan batas sistem | Q&A internal: setiap peran menjawab 5 pertanyaan teknis tanpa membaca catatan (20 Q&A terverifikasi di `docs/FINAL-DEMO-RUNBOOK.md` §6); jawaban dicek terhadap `docs/SPEC.md` & `docs/ARCHITECTURE.md` | **Belum** — bank 5 pertanyaan + jawaban per peran A–D sudah tersedia; drill Q&A belum dijalankan (catat tanggal setelah drill) |
| Stabilitas | 20% | 10/10 latihan alur inti lulus di deployment publik; error state jujur; 0 dokumen terkirim tanpa Setujui; deployment hidup sampai 19 Jan 2027 | Jalankan daftar T01–T10 dan kasus tepi; cek log/audit; cek URL tiap hari sampai 19 Jan | **Terbukti (sebagian)** — G2 10/10 di URL publik (pra-remediasi), smoke 15/15 ×2, 10/10 cakupan T01–T10, 0 dokumen keluar; smoke lokal pasca-remediasi 15/15 ×2, `qa-api-scenarios` live 6/6 pasca-fix mirror, 223 tes lulus; **10 putaran penuh belum**, verifikasi publik pasca-remediasi belum lengkap, F-QA-05 terbuka, uptime sampai 19 Jan belum selesai |

## 3. Bukti minimum per deliverable

| Deliverable | Bukti yang diaudit QA | Kriteria lulus | Status 20 Des 2026 |
|---|---|---|---|
| Proposal teknis | PDF ≤ 10 halaman (`docs/BELA-Proposal-Teknis.pdf`, salinan `public/landing/`) | Halaman ≤ 10; memuat masalah (angka + sumber primer), solusi 6 langkah/2 gerbang, arsitektur, metrik < 5 menit, batas & etika, tim; tanpa catatan internal; tanpa klaim terlarang | **Sebagian** — 6 halaman, bersih dari catatan drafting/internal (pypdf 20 Des 2026), sumber GASA/IASC/OJK terkoreksi; **nama/NIM masih placeholder owner-bound (J-03)** |
| Poster 4:5 + QR | File 1080×1350 | Rasio 4:5; QR terbaca dan membuka deployment; pesan utama jelas; tanpa klaim terlarang | **Sebagian** — PNG+PDF 1080×1350 ada; komposit layar review 2 kolom (Gerbang 1/2 + tombol Setujui) dan QR 41×41 ECC Q terverifikasi piksel (J-08/J-19 fixed); metadata PDF final; tinggal uji pindai perangkat (J-14) & identitas owner |
| Repo publik + README | URL repo publik; README 9 bagian | Repo bisa diakses publik; CI lulus; 9 bagian ada; fixture sintetis berlabel; tanpa secret/data asli | **Sebagian** — README 9 bagian + LICENSE MIT + suite 223/223 lokal (uji regresi sintetis); repo publik & CI remote belum (J-01, owner) |
| Deployment publik | URL tanpa login | Bisa dibuka tanpa akun; alur inti jalan; hidup sampai 19 Jan 2027 | **Sebagian** — live 20 Des 2026, G2 10/10; uptime sampai 19 Jan dipantau |
| Video demo | File 90–180 detik, satu take, ≥720p | Durasi 90–180 dtk; satu take; ≥720p; memperlihatkan unggah, 6 langkah, 2 gerbang, 3 dokumen; klaim aman | **Selesai (verifikasi berkas)** — final 151,367 dtk (2:31), 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, sha256 `82068366…f16e4`, satu take, tanpa audio + takarir Indonesia terbakar (29 caption), alur lengkap sampai Setujui → Kirim → terkirim, tanpa halaman error; direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup; bukti `docs/qa-evidence/video/report.json` + 31 frame; **F-QA-07 ditutup 21 Des 2026**; unggah kanal resmi owner-bound |
| Surat orisinalitas + deklarasi AI | PDF/scan bertanda tangan | Nama tim & karya asli; deklarasi penggunaan AI jujur; tanggal sebelum tenggat | **Belum (owner-bound)** — template `docs/ORIGINALITY-AI.md`; nama/NIM/ketua, daftar model AI faktual, tanda tangan, tanggal belum diisi (J-02) |

## 4. Checklist klaim terlarang dan klaim yang harus dihindari

### 4.1 Dilarang keras (dari README)

Centang `[x]` hanya jika sudah dicek di **semua** permukaan: UI, poster, proposal, video (audio + teks), README, jawaban lisan.

- [ ] Tidak ada "BELA mengembalikan uang korban" (atau variasi: uang kembali, refund, dana dipulihkan). Ganti: "BELA mempercepat dan melengkapi laporan." — *lulus di landing & kode produk (static test); verifikasi ulang poster/video/jawaban lisan saat final.*
- [ ] Tidak ada "Agen kami tersambung ke IASC" (atau variasi: terintegrasi, terkoneksi, login ke portal, auto-submit). Ganti: "Berkas siap kirim, user yang mengirim." — *lulus di landing & kode produk; verifikasi ulang poster/video saat final.*
- [ ] Tidak ada "Ini menggantikan kuasa hukum" (atau variasi: pengganti advokat/konsultan hukum). Ganti: "Ini draft untuk diperiksa sebelum lapor." — *lulus di landing & kode produk; verifikasi ulang poster/video saat final.*

### 4.2 Klaim yang harus dihindari (risiko tinggi)

- [ ] Tidak menjanjikan hasil: "pasti kembali", "dijamin cair", "100% berhasil", "pasti ditindak".
- [ ] Tidak mengklaim afiliasi/resmi institusi: OJK, IASC, bank, CekRekening, Web Risk, RDAP sebagai mitra atau pemberi mandat.
- [ ] Tidak mengklaim akurasi mutlak: "100% akurat", "tanpa kesalahan", "otomatis benar".
- [ ] Tidak menyebut pengiriman otomatis ke bank/portal resmi; email bank hanya setelah **Setujui** dan tetap draft untuk diperiksa.
- [ ] Tidak menyebut menggantikan polisi/laporan resmi atau memberi nasihat hukum pasti.
- [ ] Tidak memakai data pribadi asli korban, rekening asli, atau screenshot chat asli; semua fixture sintetis dan berlabel.
- [ ] Tidak menjanjikan fitur di luar cakupan ("yang sengaja tidak dibangun sampai 6 Jan": auto-submit IASC, voice call call center, mobile native, semua modus scam, dompet digital/pembayaran).
- [ ] Angka masalah dikutip dengan sumber yang benar dan tidak dibulatkan/diperbesar tanpa dasar: **Rp104,3 T & 112% → GASA 2026; 80% lapor >12 jam → IASC/OJK via Kontan; 3% korban lapor otoritas & 12% pelapor terima uang kembali → GASA 2026; 30–60 menit → Satgas PASTI OJK via Kontan; 135 ribu/Rp1,39 T → IASC per 31 Okt 2026 via Radar Banyumas**. Jangan menulis "OJK" untuk Rp104,3 T/112% atau merujuk "README" secara sirkular.
- [ ] Tidak mengklaim "enkripsi at-rest aplikasi" yang tidak ada (lihat `docs/MEMO-ADDENDUM.md` §5); tidak mengklaim 10 putaran penuh T01–T10 sudah dijalankan; tidak mengklaim audit/log "bebas PII mutlak" — redaksi berbasis pola sudah diterapkan (L04-04) tetapi bukan jaminan klasifikasi sempurna.

### 4.3 Kalimat pengganti yang aman

- "BELA mengubah bukti berserak menjadi paket laporan siap kirim; korban yang memeriksa dan menekan Setujui."
- "BELA mempercepat dan melengkapi laporan, bukan mengembalikan uang."
- "Semua dokumen adalah draft untuk diperiksa sebelum lapor; tidak ada janji hasil."
- "Tiga dokumen (Form IASC, surat bank, aduan CekRekening) disiapkan siap unggah/kirim; user yang mengirim."

## 5. Ritme audit

| Waktu | Cakupan | Keluaran |
|---|---|---|
| G1 · 21 Des | Cek dokumen Sprint 0 dan demo internal 60 detik | Catatan QA di handoff Vibe coder |
| G2 · 28 Des | End-to-end di deployment publik tanpa login | **Selesai 20 Des 2026** — 10/10 kriteria di URL publik (lihat `docs/G2-ACCEPTANCE.md`) |
| Audit 20 Des 2026 | Red Team + Jury audit; perbaikan dokumen Wave 1.5 | `docs/QA-STATUS.md`, `docs/MEMO-ADDENDUM.md`, `docs/FINAL-DEMO-RUNBOOK.md`, `docs/PROPOSAL.md`/PDF bersih, dry-run demo |
| Remediasi 20 Des 2026 | Wave 1/2/2A/2B/Frontend di-merge ke `main` `2d40b79`; dokumen QA disinkronkan Wave 3 (retensi in-process, redaksi audit, KTP tanpa byte mentah, follow-up `.ics`, readiness `?deep=1`, poster fixed) | `docs/QA-STATUS.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOY-RAILWAY.md`, `docs/SPEC.md`, `docs/PROPOSAL.md`/PDF, `docs/MEMO-ADDENDUM.md` |
| Wave 3b 21 Des 2026 | Video final 151,367 dtk + takarir Indonesia (F-QA-07 ditutup; J-09 terjawab); 223 tes; fix mirror Postgres `scopedUuid` + logging error Postgres; deploy kode pasca-fix `5e9b4295…` SUCCESS, `qa-api-scenarios` live 6/6 | `docs/QA-STATUS.md`, `docs/VIDEO-SCRIPT.md`, `docs/ARCHITECTURE.md`, `docs/PROPOSAL.md`/PDF, `docs/landing/*` |
| G3 · 2 Jan | Semua 6 deliverable versi pertama | Tabel bukti per kriteria + daftar celah (owner-bound: nama/NIM, tanda tangan, repo publik, QR) |
| G4 · 4 Jan | 10 putaran penuh T01–T10, freeze fitur, audit klaim final | Log 10 putaran di `docs/FINAL-DEMO-RUNBOOK.md`; laporan lulus/celah |
| 5–6 Jan | Cek unggah dan submit sebelum 6 Jan 15.00 WIB | Konfirmasi |
| 7–19 Jan | Cek deployment tetap hidup | Bukti cek berkala |
