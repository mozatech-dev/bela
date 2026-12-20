/**
 * BELA — penjadwal retensi in-process (untuk produksi `npm start`/Railway).
 *
 * Tidak membutuhkan proses/worker terpisah: `src/instrumentation.ts` memanggil
 * `startInProcessRetention()` saat server Next.js mulai. Sweep pertama
 * dijadwalkan asinkron (tidak memblokir request/start), timer di-unref agar
 * tidak menahan proses build/test, dan singleton global mencegah duplikasi saat
 * hot-reload. `worker.ts` tetap tersedia untuk deployment worker terpisah.
 */

import { getConfig } from "../config";
import { getRepository } from "../db";
import { getStorage } from "../storage";
import { runRetentionSweep } from "./retention";

export const DEFAULT_RETENTION_INTERVAL_MS = 15 * 60 * 1000;

interface RetentionGlobals {
  __belaRetentionTimer?: NodeJS.Timeout;
  __belaRetentionRunning?: boolean;
}

const globals = globalThis as unknown as RetentionGlobals;

export function resolveRetentionIntervalMs(
  env: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const raw = env.BELA_RETENTION_INTERVAL_MS?.trim();
  if (raw && /^\d+$/.test(raw)) {
    const parsed = Number.parseInt(raw, 10);
    if (parsed >= 1000) return parsed;
  }
  return DEFAULT_RETENTION_INTERVAL_MS;
}

export function isRetentionDisabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const raw = (env.BELA_RETENTION_DISABLED ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export async function runScheduledRetention(now: Date = new Date()): Promise<{
  incidents: number;
  cacheEntries: number;
}> {
  const result = await runRetentionSweep({
    repo: getRepository(),
    storage: getStorage(),
    now: () => now,
  });
  console.log(
    `[retention] ${now.toISOString()}: ${result.incidents} insiden, ${result.cacheEntries} cache tool dihapus`,
  );
  return result;
}

export function startInProcessRetention(options: {
  intervalMs?: number;
  runImmediately?: boolean;
  sweep?: (now?: Date) => Promise<unknown>;
} = {}): NodeJS.Timeout | null {
  if (globals.__belaRetentionTimer) return globals.__belaRetentionTimer;
  if (isRetentionDisabled()) return null;
  const intervalMs =
    options.intervalMs ??
    resolveRetentionIntervalMs();
  const sweep = options.sweep ?? runScheduledRetention;
  const runner = () => {
    if (globals.__belaRetentionRunning) return;
    globals.__belaRetentionRunning = true;
    void Promise.resolve(sweep())
      .catch((err) => {
        console.error(
          `[retention] purge gagal: ${err instanceof Error ? err.message : String(err)}`,
        );
      })
      .finally(() => {
        globals.__belaRetentionRunning = false;
      });
  };
  const interval = setInterval(runner, intervalMs);
  interval.unref?.();
  globals.__belaRetentionTimer = interval;
  if (options.runImmediately !== false) {
    const first = setTimeout(runner, 250);
    first.unref?.();
  }
  const config = getConfig();
  console.log(
    `[retention] penjadwal in-process aktif (driver=${config.repoDriver}, interval=${Math.round(intervalMs / 60000)} menit)`,
  );
  return interval;
}

/** Hentikan timer (untuk test). */
export function stopInProcessRetention(): void {
  if (globals.__belaRetentionTimer) {
    clearInterval(globals.__belaRetentionTimer);
    globals.__belaRetentionTimer = undefined;
  }
}
