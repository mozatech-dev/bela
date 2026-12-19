/**
 * BELA — turunan timer dari timestamp server (UX-FLOW §7).
 * Timer utama: unggah pertama -> tiga dokumen siap. Tidak pernah reset oleh
 * refresh karena hanya membaca timestamp server.
 */

import type { TimerUI } from "./types";

export function timerSedangBerjalan(timer: TimerUI): boolean {
  if (!timer.mulaiPada) return false;
  if (timer.berhentiPada) return false;
  if (timer.durasiMs !== null && timer.durasiMs !== undefined) return false;
  return true;
}

/** Milidetik timer utama pada waktu `nowMs`. */
export function hitungTimerMs(timer: TimerUI, nowMs: number): number {
  if (!timer.mulaiPada) return 0;
  if (timer.berhentiPada || timer.durasiMs !== null) {
    if (timer.durasiMs !== null) return Math.max(0, timer.durasiMs);
    if (timer.berhentiPada) {
      const a = Date.parse(timer.mulaiPada);
      const b = Date.parse(timer.berhentiPada);
      if (!Number.isNaN(a) && !Number.isNaN(b)) return Math.max(0, b - a);
    }
  }
  const start = Date.parse(timer.mulaiPada);
  if (Number.isNaN(start)) return 0;
  return Math.max(0, nowMs - start);
}

export function timerBeku(timer: TimerUI): boolean {
  return Boolean(timer.mulaiPada) && (Boolean(timer.berhentiPada) || timer.durasiMs !== null);
}
