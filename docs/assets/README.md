# Aset tangkapan layar

Tangkapan layar asli dari deployment publik BELA (Railway) diambil dengan Chromium headless pada 20 Des 2026, memakai fixture sintetis (data demo, bukan data pribadi asli):

- `review-desktop.png` — layar review (Gerbang 1 & 2), viewport 1440px, full page, 1×.
- `review-mobile.png` — tampilan ponsel 390×844, full page.

Semua nama, nominal, nomor rekening, dan dokumen adalah data sintetis berlabel. Tangkapan layar dipakai untuk poster/README; jangan menampilkan data asli.

Bukti QA visual lengkap (start mobile, dialog Setujui/Kirim, layar disetujui/terkirim) ada di `docs/qa-evidence/visual/` bersama `report.json` dan `check.cjs`; screenshot diambil 20 Des 2026 **sebelum Wave 3** (perubahan UI Wave 3 seperti fokus dialog, tombol Unduh kalender (.ics), dan form pelapor opsional diuji unit 76/76, belum visual ulang).

Catatan video: `BELA-demo-720p.mp4` di folder ini adalah rekaman 110 dtk yang **perlu direkam ulang** — ±12 detik terakhir menampilkan halaman "Laporan tidak ditemukan atau tautan sudah kedaluwarsa" dan klik Setujui/Kirim belum terlihat (F-QA-07; lihat `docs/VIDEO-SCRIPT.md`).
