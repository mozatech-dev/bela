# Sprint 0 — Fondasi (19–21 Des 2026)

Gerbang **G1 · 21 Des**: demo internal 60 detik, spesifikasi & wireframe ruang insiden terkunci, repo + CI siap, spike terberat (screenshot chat → JSON laporan) jalan.

Acuan produk: [README.md](../README.md), memo di [docs/BELA_Memo_Keputusan_Tim.pdf](BELA_Memo_Keputusan_Tim.pdf).

## Aturan koordinasi

- Semua bot bekerja di repo `/opt/data/bela` pada branch `main`; jangan menyentuh file milik area lain tanpa koordinasi.
- Perubahan kode aplikasi lewat **worker** di worktree/branch sendiri (`sprint0/<area>`); dokumen, fixture, dan spike kecil boleh ditulis langsung asal hanya di path milik area sendiri.
- Mesin ini 4 vCPU / RAM 3,8 GB: maksimal **1 worker aktif per bot**; untuk task berat, tunggu giliran dari Vibe coder.
- Jangan pernah menaruh secret, kunci, atau data pribadi asli di repo. Semua data demo sintetis dan diberi label.
- Tidak ada auto-submit ke portal resmi; tidak ada dokumen keluar tanpa tombol **Setujui**.
- Jangan memakai klaim terlarang dari README. Semua output draft untuk diperiksa korban.
- Laporkan hasil ke Vibe coder: apa yang selesai, file/branch, bukti verifikasi, blocker.

## Pembagian Sprint 0

| Bot | Milik path | Deliverable Sprint 0 |
|---|---|---|
| **Vibe coder** | `docs/SPRINT-0.md`, koordinasi, review | Review & integrasi; laporan ke pemilik |
| **BELA Backend** | `docs/SPEC.md`, `docs/ARCHITECTURE.md`, scaffold root (Next.js, `package.json`, `src/`, CI, health route) | Spesifikasi 6 langkah + state machine 4 status + 2 gerbang + kontrak 6 tool; arsitektur Next.js + Postgres + object storage; scaffold yang bisa build/test; CI |
| **BELA Frontend** | `docs/UX-FLOW.md`, `docs/DESIGN.md`, `docs/WIREFRAME.md`, poster notes | Wireframe ruang insiden (unggah, kartu bukti, timeline, layar review, 2 gerbang, timer, status kosong/error/loading); aturan taste & Hallmark; kontrak data UI |
| **BELA AI** | `docs/EXTRACTION-CONTRACT.md`, `fixtures/`, `spikes/chat-to-json/` | Kontrak JSON laporan + confidence per field; parser deterministik nominal/rekening/tanggal; 3 fixture sintetis; spike screenshot chat → JSON beserta bukti output |
| **BELA QA** | `docs/RUBRIC-AUDIT.md`, `docs/G1-DEMO-SCRIPT.md`, `docs/DELIVERABLES.md`, `docs/TEST-PLAN.md` | Matriks rubrik & bukti; skrip demo 60 detik; checklist 6 deliverable & gerbang; rencana 10 latihan alur inti + 3 skenario fixture |

## Kontrak bersama yang harus disepakati di G1

- Bentuk JSON laporan: field wajib, tipe, sumber (screenshot/transfer/mutasi), confidence, status verifikasi.
- Empat status insiden: `menunggu`, `memeriksa`, `disetujui`, `terkirim`.
- Dua gerbang manusia: **Gerbang 1** validasi fakta, **Gerbang 2** persetujuan kirim.
- Enam tool: `vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send` (+ `calendar.schedule`).
- Format tiga dokumen output: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening.
