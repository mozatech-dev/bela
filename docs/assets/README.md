# Aset tangkapan layar

Tangkapan layar asli dari deployment publik BELA (Railway) diambil dengan Chromium headless pada 20 Des 2026, memakai fixture sintetis (data demo, bukan data pribadi asli):

- `review-desktop.png` — layar review (Gerbang 1 & 2), viewport 1440px, full page, 1×.
- `review-mobile.png` — tampilan ponsel 390×844, full page.

Semua nama, nominal, nomor rekening, dan dokumen adalah data sintetis berlabel. Tangkapan layar dipakai untuk poster/README; jangan menampilkan data asli.

Bukti QA visual lengkap (start mobile, dialog Setujui/Kirim, layar disetujui/terkirim) ada di `docs/qa-evidence/visual/` bersama `report.json` dan `check.cjs`; screenshot diambil 20 Des 2026 **sebelum Wave 3** (perubahan UI Wave 3 seperti fokus dialog, tombol Unduh kalender (.ics), dan form pelapor opsional diuji unit 76/76, belum visual ulang).

Video demo final: `BELA-demo-720p.mp4` adalah rekaman final **151,367 detik (2:31)**, 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, satu take, tanpa audio dengan **takarir Bahasa Indonesia terbakar** (29 caption; `docs/qa-evidence/video/captions.ass` + `.srt`), identik dengan `public/landing/bela-demo-720p.mp4`. Alur UI lengkap sampai Setujui → Kirim → terkirim tanpa halaman error (F-QA-07 ditutup 21 Des 2026; bukti `docs/qa-evidence/video/report.json` + 31 frame). Take final direkam dari server lokal mode demo/fixture/sandbox (build main yang sama), bukan langsung dari URL publik; URL publik tampil di penutup. Lihat `docs/VIDEO-SCRIPT.md`. **Catatan rute 21 Des 2026:** "landing" di video direkam saat rute `/landing`; kini landing di `/` dan ruang insiden di `/ruang-insiden` — video tidak direkam ulang dan asset path tetap `public/landing/`.
