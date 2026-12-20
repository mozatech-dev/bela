# Bukti QA putaran publik (20 Des 2026)

URL: https://web-production-25e004d4.up.railway.app (Railway, Postgres + volume `/data`, mode fixture/sandbox, tanpa login).

- `smoke-standard.json`, `smoke-askback.json` — smoke API `scripts/smoke.mjs` (15/15 PASS masing-masing).
- `api-scenarios.json`, `api-scenarios-final.json` — skenario API F1/F2/F3/KTP/E03 (6/6 PASS).
- `fixture-cases.json`, `fixture-cases-08-10.json`, `fixture-cases-final.json` — fixture case-04..10 lewat upload default (7/7 PASS; case-08 deterministik setelah `BELA_REFERENCE_DATE=2026-12-19`).
- `fixture-cases-final.json` dijalankan ulang pada deploy final `ae1f674` (20 Des 2026).

Semua data dalam laporan adalah sintetis. Bukti visual/tangkapan layar ada di `docs/assets/`. Ringkasan lengkap di `docs/QA-STATUS.md`.
