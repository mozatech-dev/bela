-- BELA — seed DEMO/SINTETIS untuk tabel laporan (Sprint 0).
-- PERINGATAN: Semua baris di bawah FIKTIF/SINTETIS. Nama bank, nomor rekening,
-- nomor telepon, dan angka laporan adalah data palsu untuk demo; bukan
-- laporan/lembaga asli dan tidak memuat PII.
-- Jalankan setelah 0001_init.sql:
--   psql "$DATABASE_URL" -f db/seed/laporan_demo.sql

BEGIN;

INSERT INTO laporan
  (kind, bank, account_number, phone, report_count, first_reported_at,
   last_reported_at, categories, source, is_synthetic, note)
VALUES
  ('account', 'Bank Sintetis Nusantara (DEMO)', '000000000001', NULL, 7,
   '2026-11-02T03:10:00+07:00', '2026-12-17T08:45:00+07:00',
   ARRAY['penipuan_belanja_online', 'transfer_rekening'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('account', 'Bank Sintetis Nusantara (DEMO)', '000000000002', NULL, 3,
   '2026-11-20T01:20:00+07:00', '2026-12-15T14:05:00+07:00',
   ARRAY['penipuan_belanja_online'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('account', 'Bank Contoh Makmur (DEMO)', '100000000003', NULL, 12,
   '2026-10-11T06:30:00+07:00', '2026-12-18T09:15:00+07:00',
   ARRAY['penipuan_belanja_online', 'barang_tidak_dikirim'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('account', 'Bank Contoh Makmur (DEMO)', '100000000004', NULL, 1,
   '2026-12-18T11:40:00+07:00', '2026-12-18T11:40:00+07:00',
   ARRAY['penipuan_belanja_online'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('account', 'Koperasi Simulasi Sejahtera (DEMO)', '200000000005', NULL, 5,
   '2026-11-05T02:00:00+07:00', '2026-12-16T16:30:00+07:00',
   ARRAY['penipuan_belanja_online', 'transfer_rekening'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — rekening palsu untuk demo pencarian laporan'),
  ('phone', NULL, NULL, '+6280000000001', 4,
   '2026-11-10T05:00:00+07:00', '2026-12-18T10:20:00+07:00',
   ARRAY['penipuan_belanja_online', 'kontak_pelaku'],
   'synthetic_demo_db', true,
   'SINTETIS/DEMO — nomor telepon palsu untuk demo pencarian laporan')
ON CONFLICT DO NOTHING;

COMMIT;
