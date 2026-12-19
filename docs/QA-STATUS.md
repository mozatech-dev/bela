# QA Status — Sprint 1 (G2 · 28 Des 2026)

Pemilik: BELA QA. Status awal per **19 Des 2026**. Dokumen ini mencatat temuan, bukti nyata, dan celah; bedakan tegas **teruji** vs **belum**.

## Ringkasan

| Area | Status | Bukti |
|---|---|---|
| Dokumen Sprint 1 (G2 acceptance, smoke, test plan, deliverables) | Selesai | `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-static.test.mjs`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` |
| Smoke API lokal/deployment | Belum dijalankan | API Sprint 1 belum tersedia di repo saat status ini ditulis |
| 10 latihan alur inti T01–T10 | Belum dijalankan | Aplikasi belum bisa jalan end-to-end |
| 3 skenario fixture F1–F3 | Belum dijalankan | Menunggu API + fixture final |
| Cek klaim terlarang (UI/produk) | Sebagian — scan statis awal | Lihat bagian temuan statis |
| Cek KTP diblur | Belum dapat diuji | UI/evidence KTP belum tersedia |
| Cek mapping status UI | Belum dapat diuji | UI belum tersedia |
| Audit 0 dokumen keluar tanpa Setujui | Belum dapat diuji runtime | Guard API belum tersedia; skrip smoke siap menguji |
| Audit secret/data asli di repo | Awal selesai — lihat catatan | Scan statis repo; ulangi pada G2/G3 |

## Temuan statis (19 Des 2026)

- Repo pada commit `a2ec04a` baru berisi scaffold Sprint 0 (`src/app/api/health`, kontrak, status machine) dan docs; route `/api/incidents/**`, orkestrator, tool, UI, worker, dan fixture tambahan Sprint 1 belum ada.
- `package.json` `npm test` hanya menjalankan dua unit test Sprint 0; `tests/qa-static.test.mjs` dijalankan terpisah dengan `node --test tests/qa-static.test.mjs` sampai Backend menambahkannya (QA tidak mengedit `package.json`).
- `fixtures/` yang ada berlabel `sintetis: true` + label SINTETIS; tidak ditemukan secret nyata di file scaffold (hanya placeholder di `.env.example`).
- Belum ada temuan klaim terlarang di kode/UI produk karena UI belum diimplementasikan; audit penuh menunggu Frontend selesai.
- Verifikasi statis Sprint 1: `node --test tests/qa-static.test.mjs` → 4/4 lulus (fixture berlabel SINTETIS; tidak ada klaim terlarang di area produk; tidak ada pola secret/private key di kode & konfigurasi; penanganan blur KTP dicek bila UI sudah ada).
- Lint file QA: `npx eslint scripts/smoke.mjs tests/qa-static.test.mjs` → 0 error, 0 warning; `node --check scripts/smoke.mjs` → OK.
- `scripts/smoke.mjs` siap dijalankan tetapi belum dieksekusi karena endpoint `/api/incidents/**` belum ada di working tree.

## Temuan yang perlu ditutup ke pemilik area

| ID | Area | Temuan | Dampak | Pemilik | Status |
|---|---|---|---|---|---|
| Q1 | Backend/Frontend/UI | API + UI Sprint 1 belum tersedia untuk diuji | Semua kriteria G2 belum teruji | Backend, Frontend | Terbuka — menunggu implementasi |
| Q2 | Backend | Kontrak bentuk request/response API §7 belum dirinci di docs (field consent, answers, download final, bentuk GET/audit) | Smoke test perlu penyesuaian; risiko ketidakcocokan uji | Backend | Pertanyaan terkirim ke BELA Backend |

## Log eksekusi

| Tanggal | Putaran | Base URL / commit | Hasil | Catatan |
|---|---|---|---|---|
| — | — | — | Belum ada eksekusi | Menunggu aplikasi dapat dijalankan |

## Rencana berikutnya

1. Terima jawaban kontrak API dari Backend, sesuaikan `scripts/smoke.mjs`.
2. Saat aplikasi lokal bisa dibangun (`npm run lint/typecheck/test/build`, DB migrate + seed), jalankan `node scripts/smoke.mjs --base-url http://localhost:3000`.
3. Jalankan T01–T10, F1–F3, kasus tepi E01–E12; simpan bukti dan perbarui tabel di `docs/TEST-PLAN.md`.
4. Cek UI: KTP diblur, mapping status, pesan jujur, klaim terlarang, responsif 390×844.
5. Kirim temuan spesifik ke pemilik area dan ringkasan ke Vibe coder; perbarui `docs/DELIVERABLES.md`.
