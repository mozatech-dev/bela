# BELA — agen tanggap darurat penipuan belanja online

> **Draf README final (9 bagian)** — disiapkan BELA QA untuk diterapkan ke `README.md` setelah disetujui Vibe coder. Isi yang ditandai `[ISI SETELAH ...]` wajib diganti dengan URL/bukti nyata sebelum publikasi; jangan mengklaim yang belum ada.
>
> Proyek ini untuk **Tech League 2026 — Software Development**. Deadline submit: **6 Jan 2027, 23:59 WIB** (target unggah 5 Jan, submit sebelum 6 Jan 15.00 WIB).

## 1. Ringkasan produk & tautan deployment/video

BELA membantu korban penipuan belanja online mengubah bukti yang berserak (screenshot chat, bukti transfer, mutasi, tautan) menjadi paket laporan siap kirim dalam hitungan menit. Agen bekerja sampai titik keputusan; manusia yang memeriksa dan menekan **Setujui**.

**Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

- **Deployment publik (tanpa login):** `[ISI URL Railway — hanya setelah live]`
- **Video demo (90–180 detik, satu take):** `[ISI tautan video setelah direkam]`
- **Proposal teknis (PDF ≤ 10 halaman):** `[ISI tautan file final]`
- **Poster 4:5 + QR:** `[ISI tautan file final]`
- **Catatan status:** semua data demo **sintetis dan berlabel**; tidak ada data pribadi asli.

## 2. Masalah

- Kerugian penipuan digital nasional: **Rp104,3 T** setahun (OJK, 2026), naik **112%** dari 2025.
- **80%** korban baru lapor ke IASC setelah **12 jam**; hanya **3%** pelapor yang melapor ke otoritas.
- Hanya **12%** pelapor yang akhirnya menerima uang kembali.
- Jendela emas: uang pindah dalam **30–60 menit**.
- Korban tidak kekurangan informasi; yang kurang adalah **alat yang mengubah bukti berserakan menjadi laporan siap kirim**.

Angka di atas mengacu pada README/memo keputusan tim; sumber utama angka kerugian adalah OJK (2026).

## 3. Solusi & tiga fitur utama

**Tiga fitur utama:**

1. **Ruang insiden** — consent, unggah bukti, kartu bukti, timeline agen, pertanyaan balik, layar review, tombol Setujui, ringkasan hasil, timer.
2. **Agen enam langkah** — ekstraksi bukti, susun kronologi, periksa lawan transaksi, pilih jalur laporan, rakit dokumen, berhenti untuk manusia.
3. **Paket laporan** — Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; ringkasan 3 poin + salin ke WhatsApp; siap unggah atau kirim.

**Dua gerbang manusia:**

- **Gerbang 1 — validasi fakta:** semua field dapat dikoreksi, confidence per field terlihat (Tinggi ≥ 0,85 · Sedang 0,70–0,84 · Rendah < 0,70), koreksi merender ulang dokumen dan tercatat di audit.
- **Gerbang 2 — persetujuan kirim:** **Setujui** mengunci berkas (hash + snapshot fakta); **tidak mengirim otomatis**. Pengiriman adalah aksi eksplisit kedua: **Kirim ke bank**. Perubahan setelah Setujui mencabut persetujuan dan mewajibkan Setujui ulang.

**0 dokumen keluar tanpa Setujui.** Semua keluaran adalah **draft untuk diperiksa sebelum lapor**.

## 4. Alur agen 6 langkah, 4 status, dan 2 gerbang manusia

**Empat status resmi:** `menunggu` → `memeriksa` → `disetujui` → `terkirim`. Sub-status (menunggu bukti, menunggu jawaban, menunggu persetujuan, terhenti) adalah label bantuan, bukan status kelima.

| # | Langkah | Ringkasan | Tool |
|---|---|---|---|
| 1 | Kumpulkan bukti | Validasi tipe/ukuran, hash, duplikat; ekstraksi field + confidence; parser deterministik untuk nominal/rekening/tanggal | `vision.extract` |
| 2 | Susun kronologi | Gabungkan fakta ke `ReportDraft` v1.0; tandai field kosong/konflik; ajukan pertanyaan spesifik bila perlu | parser, kontrak |
| 3 | Periksa lawan transaksi | Umur domain, verdict URL, riwayat laporan rekening/telepon (basis data demo sintetis); kegagalan jujur | `rdap.lookup`, `webrisk.lookup`, `laporan.search` |
| 4 | Pilih jalur laporan | Form IASC per rekening tujuan unik, surat bank per bank tujuan, aduan CekRekening; tautan resmi tanpa autofill | aturan deterministik |
| 5 | Rakit dokumen | Isi template, render PDF draf ber-watermark `DRAF — BELUM DISETUJUI`, hitung hash | `pdf.render` |
| 6 | Berhenti untuk manusia | Buka Gerbang 1 & 2; agen tidak menekan Setujui/kirim; setelah Setujui + aksi eksplisit baru `smtp.send` & `calendar.schedule` | `smtp.send`, `calendar.schedule` |

### Ekstraksi bukti & evaluasi

- Kode: `src/lib/extraction/**` (TypeScript) — `extractEvidence` untuk tool `vision.extract`, `buildReportDraft` dan `recomputeReportDraft` untuk menyusun/menghitung ulang `ReportDraft` v1.0 (timeline, `missingFields`, `openQuestions`, `kelengkapan`).
- Parser deterministik untuk nominal rupiah, nomor rekening/e-wallet, bank, tanggal/waktu (termasuk tanggal relatif + `referenceDate`), mutasi (debit vs kredit), dan metode pembayaran. Nilai kosong selalu `null`; field wajib `< 0,70` memicu ask-back; konflik antar-bukti tidak dipilih otomatis.
- 10 kasus uji sintetis di `fixtures/cases/**`; laporan evaluasi lengkap: [`docs/EVALUATION-REPORT.md`](docs/EVALUATION-REPORT.md).
- Ringkasan hasil: 10/10 kasus lulus ekspektasi, 123 pemeriksaan field: 107 benar / 0 salah / 16 kosong sesuai ekspektasi / 0 terlewat (9 field wajib: 75 benar, 0 salah, 15 kosong sesuai), 3/3 anti-jebakan lolos, 18 pertanyaan ask-back prioritas tinggi, 1 konflik dengan opsi, fallback OCR dibatasi ≤ 0,70, bukti tidak terbaca ditandai jujur, `validateReportDraft` 10/10 `ok`.
- Jalankan sendiri: `npx tsx src/lib/extraction/evaluation-cli.ts`; tes: `npx tsx --test src/lib/extraction/*.test.ts`.
- **Catatan jujur:** seluruh data sintetis; 10 fixture memakai transkrip `mock_vision`, bukan OCR/LLM asli. Adapter live opsional (`BELA_VISION_MODE=live|auto`) sudah diuji terhadap server HTTP lokal (sukses + gagal/retry/fallback) tetapi belum ke provider vision produksi. Hasil 10/10 adalah uji regresi, bukan estimasi akurasi lapangan.

## 5. Arsitektur & stack

- **Next.js (App Router, TypeScript)** — UI ruang insiden + route API `/api/...` + orkestrator agen + tool layer dalam satu repo dan satu deploy.
- **Postgres** — data insiden, bukti, fakta, pertanyaan, dokumen, approval, delivery, follow-up, audit append-only, cache tool (adapter demo lokal tersedia untuk pengembangan).
- **Object storage privat** — bukti dan PDF (akses lewat route ber-sesi; adapter lokal/S3-compatible).
- **Tool layer deterministik** — `vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`; mode `fixture` (default demo), `live`, `auto`; timeout, cache, error jujur, input teredaksi.
- **Dua gerbang ditegakkan di server** — `smtp.send` dan unduhan final menolak tanpa approval Gerbang 2 valid + hash dokumen cocok; perubahan fakta mencabut approval (`approval.revoked`).
- **Privasi & keamanan** — cookie sesi `HttpOnly`, ID insiden acak, tanpa login/akun, consent eksplisit, KTP diblur di layar review, auto-hapus 24 jam, hapus seketika, tanpa PII di URL/log, tanpa secret di repo.
- **PDF tanpa browser headless** agar hemat RAM; jejak audit diekspor lewat `GET /api/incidents/:id/audit`.
- **Deployment target:** Railway (healthcheck `/api/health`, migrasi + seed saat start/one-off, volume `/data`, env rahasia di platform).

Detail: [`docs/SPEC.md`](docs/SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/UX-FLOW.md`](docs/UX-FLOW.md), [`docs/EXTRACTION-CONTRACT.md`](docs/EXTRACTION-CONTRACT.md).

## 6. Struktur repo singkat + cara menjalankan lokal + fixture demo sintetis

```text
bela/
├─ src/
│  ├─ app/                    # UI ruang insiden (page/layout/ui) + route API /api/*
│  │  ├─ api/health/          # health check publik
│  │  └─ api/incidents/       # route insiden (Sprint 1)
│  ├─ components/             # komponen UI
│  └─ lib/                    # kontrak, state machine, orkestrator, tools, db, storage, UI
├─ db/                        # migrasi + seed laporan demo SINTETIS
├─ docs/                      # SPEC, ARCHITECTURE, UX-FLOW, kontrak, QA, deliverable
├─ fixtures/                  # fixture sintetis berlabel (JSON + screenshot)
├─ spikes/chat-to-json/       # spike ekstraksi screenshot → JSON
├─ scripts/smoke.mjs          # smoke API end-to-end (Node stdlib)
├─ tests/                     # tes QA statis/acceptance
└─ .github/workflows/ci.yml   # lint · typecheck · test · build
```

**Menjalankan lokal (setelah dependensi tersedia):**

```bash
npm ci
cp .env.example .env.local        # placeholder; jangan isi secret asli ke repo
npm run dev                       # http://localhost:3000
# atau build produksi:
npm run build && npm run start
```

Mode default pengembangan/demo: driver repo demo lokal + storage lokal + tool mode `fixture` + delivery mode `sandbox` (lihat `.env.example` dan `docs/ARCHITECTURE.md`). Bila Backend menambah perintah migrasi/seed/deploy, perintah final dicantumkan di sini dan di `docs/ARCHITECTURE.md`.

**Verifikasi & tes:**

```bash
npm run lint
npm run typecheck
npm test
npm run build
node --test tests/qa-static.test.mjs
node scripts/smoke.mjs --base-url http://localhost:3000 --report docs/qa-evidence/smoke-local.json
```

**Fixture demo sintetis:** semua file di `fixtures/` memiliki `"sintetis": true` dan label `SINTETIS — data buatan untuk uji, bukan data asli`.

- `fixtures/screenshots/sintetis-01-chat.png`, `sintetis-02-bukti-kurang.png`, `sintetis-03-chat.png`, `sintetis-03-bukti-transfer.png` — ilustrasi screenshot chat/transfer sintetis.
- `fixtures/case-01-lengkap.json` — chat lengkap; `fixtures/case-02-bukti-kurang.json` — bukti kurang/ask-back; `fixtures/case-03-fallback-ambigu.json` — fallback deterministik dan jebakan nominal/rekening.
- 10 kasus uji ekstraksi dan laporannya: `fixtures/cases/**`, `docs/EVALUATION-REPORT.md`.

Jangan mengunggah data pribadi asli. Semua nama, nomor, rekening, domain, dan transaksi contoh adalah fiktif.

## 7. Deployment publik tanpa login & status hidup sampai 19 Jan 2027

- **Platform:** Railway (ditetapkan tim, 19 Des 2026); healthcheck `/api/health`.
- **URL publik:** `[ISI URL Railway — hanya setelah live dan diuji]`
- **Status hidup:** target **hidup sampai 19 Jan 2027**; dicek berkala oleh QA (log tanggal, status, bukti di `docs/QA-STATUS.md`). **Jangan menulis "live" sebelum URL benar-benar dapat dibuka tanpa login.**
- **Mode demo:** tool `fixture`, delivery `sandbox` (hanya alamat demo terkendali; alamat bank asli ditolak jujur), banner data sintetis, auto-hapus 24 jam.
- **Operasi:** pemantauan `/api/health`, log tanpa PII, kuota/rate limit, cadangan bila layanan eksternal gagal, reset data otomatis 24 jam.
- **Tanpa login:** sesi anonim lewat cookie `HttpOnly`; tidak ada halaman akun; ID insiden acak tidak dapat ditebak; tidak ada endpoint daftar insiden.

Langkah deploy dan variabel lingkungan (nama variabel saja, tanpa nilai rahasia): lihat `docs/ARCHITECTURE.md` §10 dan `.env.example`.

## 8. Metrik, rubrik, QA, dan hasil 10/10 latihan

- **Metrik utama:** waktu dari unggah bukti sampai tiga dokumen siap **< 5 menit** (dari rata-rata 12 jam). Timer berbasis timestamp server, berhenti saat tiga dokumen siap.
- **Definisi selesai:** < 5 menit dari unggah ke tiga dokumen siap; **0 dokumen terkirim tanpa Setujui**; **10/10 latihan alur inti lulus**; deployment publik tanpa login hidup sampai 19 Jan 2027.

**Rubrik penilaian utama (total 100%):** Implementasi agen & kolaborasi manusia 25% · Fungsi & kualitas teknis 20% · Identifikasi masalah & nilai solusi 20% · Arsitektur & rekayasa 15% · UI/UX & poster 10% · Dampak & keberlanjutan 10%.
**Final:** live demo 30% · penguasaan teknis 25% · stabilitas 20%.

**Status QA (diperbarui saat pengujian nyata; jangan mengklaim lulus sebelum dijalankan):**

| Evaluasi | Status | Bukti |
|---|---|---|
| 10 latihan alur inti T01–T10 | `[ISI: x/10 lulus — tanggal — URL/commit]` | `docs/TEST-PLAN.md`, `docs/QA-STATUS.md`, laporan smoke |
| 3 skenario fixture F1–F3 | `[ISI status]` | `fixtures/`, `docs/TEST-PLAN.md` |
| 0 dokumen keluar tanpa Setujui | `[ISI status setelah diuji]` | audit + smoke guard |
| Waktu unggah → 3 dokumen siap | `[ISI hasil ukur nyata]` | timer + laporan smoke |
| Audit klaim, secret, data asli | `[ISI status]` | `docs/RUBRIC-AUDIT.md`, `tests/qa-static.test.mjs` |
| 10 kasus uji ekstraksi | **10/10 kasus lulus ekspektasi; 107 field benar / 0 salah / 16 kosong sesuai / 0 terlewat; 3/3 anti-jebakan; 18 ask-back; 1 konflik; `validateReportDraft` 10/10 ok** — data sintetis, `mock_vision` (bukan OCR/LLM asli); provider live belum diuji ke layanan produksi; uji regresi, bukan akurasi lapangan | `docs/EVALUATION-REPORT.md`, `fixtures/cases/**` |

**Cara menguji ulang:** `node scripts/smoke.mjs --base-url <URL> --report docs/qa-evidence/smoke.json` (skenario `standard` dan `askback`), lalu ikuti `docs/TEST-PLAN.md` dan matriks G2 `docs/G2-ACCEPTANCE.md`.

## 9. Batasan, etika, larangan klaim, atribusi AI, lisensi, data sintetis, tim

**Yang sengaja tidak dibangun sampai 6 Jan 2027:** auto-submit ke portal IASC/CekRekening/instansi; voice call ke call center bank; aplikasi mobile native; semua modus scam sekaligus; dompet digital/integrasi pembayaran; nasihat hukum, jaminan uang kembali, klaim resmi institusi, atau pengganti kuasa hukum; akun/tim; draft LP lengkap (hanya panduan/tautan); follow-up otomatis tanpa persetujuan.

**Kalimat yang tidak boleh diucapkan/ditulis sebagai klaim produk:**

- Jangan: "BELA mengembalikan uang korban." → Katakan: "BELA mempercepat dan melengkapi laporan."
- Jangan: "Agen kami tersambung ke IASC." → Katakan: "Berkas siap kirim, user yang mengirim."
- Jangan: "Ini menggantikan kuasa hukum." → Katakan: "Ini draft untuk diperiksa sebelum lapor."

Semua dokumen adalah draft untuk diperiksa korban. Tidak ada janji hasil, tidak ada klaim resmi institusi. Temuan RDAP/Web Risk/laporan adalah indikasi, bukan putusan hukum; `unknown`/gagal bukan `safe`.

**Etika data & privasi:** consent eksplisit sebelum unggah; minimisasi data; KTP diblur di layar review dan tidak dilampirkan otomatis; auto-hapus 24 jam + tombol hapus seketika; tidak ada data pribadi, rekening, atau nomor asli di repo/demo; data demo **sintetis dan berlabel**.

**Atribusi AI:** pengembangan kode, dokumen, dan pengujian dibantu oleh agen AI (bot Orca: koordinator Vibe coder, BELA Backend, BELA Frontend, BELA AI, BELA QA) di bawah arahan, verifikasi, dan tanggung jawab manusia. Semua keluaran AI diperiksa, diuji, dan disunting manusia; deklarasi rinci ada di dokumen deklarasi AI tim. `[ISI daftar alat AI & bagian yang dibantu sesuai deklarasi final]`

**Lisensi & aset pihak ketiga:** `[ISI status lisensi — usulan QA: MIT, tambahkan file LICENSE di root sebelum publikasi]`. Atribusi aset/ikon/pustaka pihak ketiga: `[ISI sesuai dependency & aset final; mis. Next.js/React dan ikon yang dipakai]`.

**Tim & peran:**

| Peran | Tanggung jawab | Anggota |
|---|---|---|
| A — Komando + Backend | Orkestrator agen, tool layer, basis data, deployment, integrasi | `[Nama / NIM]` |
| B — Frontend + Desain | Ruang insiden, alur approval, komponen UI, poster 4:5 | `[Nama / NIM]` |
| C — AI + Evaluasi | Ekstraksi vision, prompt, confidence, 10 kasus uji sintetis | `[Nama / NIM]` |
| D — Bukti + Demo | Proposal, README, video satu take, QA, surat orisinalitas | `[Nama / NIM]` |

Semua anggota menulis kode dan wajib bisa menjelaskan alur agen. Referensi lengkap: [`docs/BELA_Memo_Keputusan_Tim.pdf`](docs/BELA_Memo_Keputusan_Tim.pdf), [`docs/Poster_4x5_Brief.pdf`](docs/Poster_4x5_Brief.pdf), [`docs/RUBRIC-AUDIT.md`](docs/RUBRIC-AUDIT.md), [`docs/DELIVERABLES.md`](docs/DELIVERABLES.md).
