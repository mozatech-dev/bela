# Bukti QA putaran publik (20 Des 2026)

URL: https://web-production-25e004d4.up.railway.app (Railway, Postgres + volume `/data`, mode fixture/sandbox, tanpa login).

**Catatan remediasi:** seluruh file JSON di bawah diambil pada putaran publik 20 Des 2026 **sebelum** merge remediasi Wave 1/2/2A/2B/Frontend ke `main` `2d40b79`. Setelah merge remediasi dan Wave 3b (main `a979175`), QA memverifikasi lokal (`npm test` **223/223**, smoke standard/askback lokal 15/15 ×2, dry-run demo 5/5) dan read-only URL publik (`/api/health` 200, `/api/health?deep=1` 200 `db/storage ok`, `/` 200); Vibe coder melaporkan smoke standard live 15/15, dan deploy kode pasca-fix mirror Postgres/logging `5e9b4295…` SUCCESS dengan `tests/qa-api-scenarios.mjs` live **6/6 PASS**. Bukti JSON untuk putaran publik pasca-remediasi belum ditambahkan; bukti video final ada di `../video/`.

**Status bukti kanonik (per 20 Des 2026):**

- `smoke-standard.json`, `smoke-askback.json` — smoke API `scripts/smoke.mjs` (15/15 PASS masing-masing; dijalankan 20 Des 2026).
- `api-scenarios-final.json` — skenario API F1/F2/F3/KTP/E03 (6/6 PASS; 20 Des 2026 07:59 UTC).
- `fixture-cases-final.json` — fixture case-04..10 lewat upload default (**7/7 PASS**, termasuk **case-08 strict PASS**; 20 Des 2026 07:59 UTC).
- `fixture-case08-fresh-2026-12-20.json` — verifikasi ulang khusus **case-08 strict PASS** (20 Des 2026 18:00 UTC; salinan bukti audit jury). **F-QA-06 ditutup** dengan bukti ini.
- `../verify-demo-script.json` — dry-run lokal skrip demo (`scripts/verify-demo-script.mjs`, 2 bukti case-03 → `menunggu/menunggu_persetujuan`, 3 dokumen DRAF, 2 ask-back identitas terjawab, tanpa konflik; **diperbarui 20 Des 2026 pasca-remediasi main `2d40b79`**, server build lokal port 3120).

**SUPERSEDED — jangan dipakai sebagai bukti lulus saat ini** (dipindah ke `superseded/`):

- `superseded/fixture-cases-2026-12-20-0429Z-strict-fail-case08.json` — run pagi yang gagal di case-08 strict karena `BELA_REFERENCE_DATE` belum diset; digantikan `fixture-cases-final.json`. Jangan dikutip sebagai kegagalan aktif.
- `superseded/fixture-cases-08-10-2026-12-20-0431Z-dynamic-date.json` — run antara dengan `QA_ALLOW_CURRENT_DATE=1`; digantikan `fixture-cases-final.json` (strict).
- `superseded/api-scenarios-2026-12-20-0428Z-early.json` — run awal; digantikan `api-scenarios-final.json`.

Semua data dalam laporan adalah sintetis. Ringkasan lengkap di `docs/QA-STATUS.md`. Bukti visual landing (screenshot/JSON/axe/Playwright) ada di `/tmp/bela-landing-qa/` pada host QA dan dirujuk di `docs/landing/QA-REPORT.md`; screenshot ruang insiden ada di `docs/assets/`.
