-- BELA — seed DEMO/SINTETIS untuk tabel laporan (Sprint 0).
-- PERINGATAN: Semua baris di bawah FIKTIF/SINTETIS. Nama bank, nomor rekening,
-- dan angka laporan adalah data palsu untuk demo; bukan laporan/lembaga asli.
-- Jalankan setelah 0001_init.sql:
--   psql "$DATABASE_URL" -f db/seed/laporan_demo.sql

BEGIN;

INSERT INTO laporan
  (bank_name, account_number, report_count, first_reported_at, last_reported_at, is_synthetic, note)
VALUES
  ('Bank Sintetis Nusantara (DEMO)', '000000000001', 7,
   '2026-11-02T03:10:00+07:00', '2026-12-17T08:45:00+07:00', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('Bank Sintetis Nusantara (DEMO)', '000000000002', 3,
   '2026-11-20T01:20:00+07:00', '2026-12-15T14:05:00+07:00', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('Bank Contoh Makmur (DEMO)', '100000000003', 12,
   '2026-10-11T06:30:00+07:00', '2026-12-18T09:15:00+07:00', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('Bank Contoh Makmur (DEMO)', '100000000004', 1,
   '2026-12-18T11:40:00+07:00', '2026-12-18T11:40:00+07:00', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('Koperasi Simulasi Sejahtera (DEMO)', '200000000005', 5,
   '2026-11-05T02:00:00+07:00', '2026-12-16T16:30:00+07:00', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan')
ON CONFLICT (bank_name, account_number) DO NOTHING;

COMMIT;
