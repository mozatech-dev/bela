/**
 * BELA — helper status pengiriman di UI (L16-04).
 *
 * Busy state pengiriman diturunkan dari state server (`status`, `subStatus`,
 * `pengiriman.status`), bukan hanya state lokal, sehingga refresh di tengah
 * proses `disetujui` + `sedang_mengirim` tetap menonaktifkan tombol Kirim dan
 * Batalkan persetujuan serta memicu polling sampai selesai/gagal.
 */

import type { InsidenUI } from "./types";

export const INTERVAL_POLLING_PENGIRIMAN_MS = 1500;

type StatusPengirimanSaja = Pick<InsidenUI, "status" | "subStatus" | "pengiriman">;

export function sedangMengirimServer(
  insiden: StatusPengirimanSaja | null | undefined,
): boolean {
  if (!insiden || insiden.status !== "disetujui") return false;
  return (
    insiden.subStatus === "sedang_mengirim" ||
    insiden.pengiriman.status === "mengirim"
  );
}

/** Polling GET /:id tiap ~1.5 dtk selama server masih mengirim. */
export function perluPollingPengiriman(
  insiden: StatusPengirimanSaja | null | undefined,
): boolean {
  return sedangMengirimServer(insiden);
}

/**
 * Setelah respons polling diterapkan, polling berhenti bila status keluar dari
 * disetujui (mis. terkirim), pengiriman gagal, atau subStatus berubah.
 */
export function lanjutkanPollingSetelahRespons(
  insiden: StatusPengirimanSaja | null | undefined,
): boolean {
  return perluPollingPengiriman(insiden);
}

export function bolehKirimSekarang(
  insiden: StatusPengirimanSaja | null | undefined,
  busy: boolean,
): boolean {
  if (busy) return false;
  if (!insiden || insiden.status !== "disetujui") return false;
  return !sedangMengirimServer(insiden);
}

export function pengirimanGagalServer(
  insiden: StatusPengirimanSaja | null | undefined,
): boolean {
  if (!insiden || insiden.status !== "disetujui") return false;
  return insiden.pengiriman.status === "gagal";
}
