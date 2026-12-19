# Sprint 1 — Alur inti (mulai 19 Des 2026 → G2 · 28 Des 2026)

Gerbang **G2 · 28 Des**: alur end-to-end lulus di deployment publik tanpa login — buat insiden, unggah bukti, enam langkah agen, ask-back, review + 2 gerbang, tiga dokumen, Setujui, kirim, audit.

Acuan: [README.md](../README.md), [docs/SPEC.md](SPEC.md) §14, [docs/ARCHITECTURE.md](ARCHITECTURE.md) §7 & §12, [docs/UX-FLOW.md](UX-FLOW.md), [docs/EXTRACTION-CONTRACT.md](EXTRACTION-CONTRACT.md).

## Keputusan yang sudah dikunci

- Kontrak laporan: `ReportDraft` v1.0; ambang `Tinggi >= 0,85`, `Sedang 0,70–0,84`, `Rendah < 0,70`; 9 field wajib.
- Pemetaan status UI: `belum_ada`→`belum_ada`, `belum_diverifikasi`→`perlu_dicek` (semua confidence), `terkonfirmasi`→`terverifikasi`, `dikoreksi`→`dikoreksi_manusia`, `konflik`→`konflik`.
- Gerbang 1 lulus = `kelengkapan.siapGerbang1` (tidak ada wajib kosong/konflik, tidak ada pertanyaan `tinggi` terbuka).
- Setujui (Gerbang 2) tidak mengirim otomatis; **Kirim ke bank** adalah aksi eksplisit kedua. 0 dokumen keluar tanpa Setujui.
- Semua tool default mode **fixture** untuk demo; live opsional lewat env; tidak ada secret di repo. Email bank hanya ke outbox/inbox demo terkendali (bukan alamat bank asli). Kalender membuat `.ics`/follow-up lokal.
- Data demo sintetis berlabel; KTP diblur di layar review; auto-hapus 24 jam.

## Aturan koordinasi

- Repo kerja `/opt/data/bela` (branch `main`). Jangan memindahkan parent workspace `main · bela` di Orca.
- Kerjakan hanya path milikmu di tabel bawah. Jangan menyentuh file area lain.
- `package.json`, `package-lock.json`, `.env.example`, `.github/workflows/ci.yml` dimiliki **BELA Backend**. Bot lain yang butuh dependency mengirim handoff ke `bot:BELA Backend`; jangan edit sendiri.
- Jangan `git add/commit/push` di `/opt/data/bela`; Vibe coder yang commit. Kalau memakai worker di worktree/branch sendiri (`sprint1/<area>`), commit di branch itu dan laporkan branch + commit.
- Maksimal **1 worker aktif per bot**. Mesin ini 4 vCPU / RAM 3,8 GB; jangan menjalankan banyak proses berat sekaligus.
- Semua perubahan harus lolos `npm run lint`, `npm run typecheck`, `npm test`, dan `npm run build` di akhir area masing-masing (atau laporkan jujur bila gagal/kendala).
- Jangan mengklaim fitur yang belum diuji; bedakan fixture vs live vs mock.
- Laporkan ke Vibe coder: apa yang selesai, file/branch, bukti verifikasi (perintah + hasil), blocker.

## Pembagian Sprint 1

| Bot | Milik path | Deliverable Sprint 1 |
|---|---|---|
| **Vibe coder** | `docs/SPRINT-1.md`, review, integrasi, deploy setup | Review & commit; koordinasi antarbot; laporan ke pemilik |
| **BELA Backend** | `src/lib/db/**`, `src/lib/storage/**`, `src/lib/orchestrator/**`, `src/lib/tools/**` (kecuali `vision.extract`), `src/app/api/incidents/**`, `src/worker.ts`, `db/**`, `package.json`, `package-lock.json`, `.env.example`, `.github/workflows/ci.yml`, tes area backend | Repository Postgres + adapter demo lokal; object storage adapter; 6 tool selain vision (`rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`) + registry dengan mode fixture/live/auto; orkestrator 6 langkah + ask-back + audit; seluruh API route §7 + cookie sesi HttpOnly + guard approval/hash/revoke; tes unit/integrasi; `npm run build` hijau |
| **BELA AI** | `src/lib/extraction/**`, `fixtures/cases/**`, `spikes/**`, tes area ekstraksi | Implementasi TypeScript `vision.extract` di `src/lib/extraction/**` (sesuai `VisionExtractInput/Output` di `src/lib/contracts/tools.ts`): provider fixture + adapter live opsional (env, tanpa secret), parser deterministik nominal/rekening/tanggal, fallback, konflik, confidence, openQuestions, kelengkapan, timeline; 10 kasus uji sintetis di `fixtures/cases/` (3 yang ada + 7 baru); tes unit lulus; README integrasi untuk Backend |
| **BELA Frontend** | `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/ui/**`, `src/components/**`, `src/lib/ui/**`, `public/**`, tes area UI | UI ruang insiden lengkap sesuai `UX-FLOW.md`/`WIREFRAME.md`/`DESIGN.md`: mulai + consent, unggah, kartu bukti, timeline agen, ask-back, layar review (edit field, status & label keyakinan sesuai pemetaan §3.6, KTP diblur), Gerbang 1 & 2, dialog Setujui, Batalkan persetujuan, Kirim ke bank, hasil/ringkasan 3 poin + salin WhatsApp, timer, state kosong/loading/error, responsif 390×844 & desktop, aksesibilitas WCAG AA; terhubung ke API route §7; verifikasi visual (screenshot/browser) atau laporkan jujur |
| **BELA QA** | `tests/**`, `scripts/smoke.mjs`, `docs/G2-ACCEPTANCE.md`, `docs/QA-STATUS.md`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` (update status) | Matriks 10 kriteria G2 (`SPEC.md` §14) dengan langkah uji + bukti; skrip smoke API; rencana & eksekusi 10 latihan alur inti + 3 skenario fixture; audit 0 dokumen keluar tanpa Setujui; cek klaim terlarang & rubrik; laporkan celah ke pemilik area |

## Urutan kerja & ketergantungan

1. **Backend** mulai dari kontrak tipe + repository + tool fixture + orkestrator; rute API menyusul.
2. **AI** mengimplementasikan `src/lib/extraction/**` dengan tipe dari `src/lib/contracts/tools.ts`; Backend memanggilnya lewat adapter tool `vision.extract` (jangan duplikasi logika parser).
3. **Frontend** bekerja dari kontrak API `ARCHITECTURE.md` §7 dan `UX-FLOW.md` §10; integrasikan saat rute tersedia; jangan menunggu UI selesai untuk backend.
4. **QA** menyiapkan acceptance/smoke lebih dulu, lalu menjalankan saat aplikasi bisa jalan; kirim temuan ke pemilik area dan Vibe coder.
5. **Deployment publik** (G2): platform & kredensial dipegang pemilik; Vibe coder menyiapkan konfigurasi build/start dan checklist env. Jangan menaruh secret di repo.
