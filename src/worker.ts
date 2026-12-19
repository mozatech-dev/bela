/**
 * BELA — worker retensi 24 jam.
 *
 * Menjalankan pembersihan insiden kedaluwarsa (repo + object storage)
 * segera saat start lalu setiap 15 menit. Tidak menerima PII/hewan di log.
 * Aman diimpor tanpa menjalankan loop (cek main module).
 */

import { pathToFileURL } from "node:url";

import { getConfig } from "./lib/config";
import { getRepository } from "./lib/db";
import { getStorage } from "./lib/storage";
import { purgeExpiredRecords } from "./lib/orchestrator/retention";

const INTERVAL_MS = 15 * 60 * 1000;

export async function runRetentionOnce(): Promise<number> {
  const count = await purgeExpiredRecords({
    repo: getRepository(),
    storage: getStorage(),
    now: () => new Date(),
  });
  console.log(
    `[worker] retensi ${new Date().toISOString()}: ${count} insiden kedaluwarsa dihapus`,
  );
  return count;
}

export function startWorker(): NodeJS.Timeout {
  const config = getConfig();
  console.log(
    `[worker] mulai (driver=${config.repoDriver}, interval=${INTERVAL_MS / 60000} menit)`,
  );
  void runRetentionOnce().catch((err) => {
    console.error(`[worker] purge awal gagal: ${err instanceof Error ? err.message : String(err)}`);
  });
  const timer = setInterval(() => {
    void runRetentionOnce().catch((err) => {
      console.error(`[worker] purge gagal: ${err instanceof Error ? err.message : String(err)}`);
    });
  }, INTERVAL_MS);
  const stop = (signal: string) => {
    console.log(`[worker] menerima ${signal}; berhenti.`);
    clearInterval(timer);
    process.exit(0);
  };
  process.once("SIGINT", () => stop("SIGINT"));
  process.once("SIGTERM", () => stop("SIGTERM"));
  return timer;
}

const isMain =
  typeof process.argv[1] === "string" &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  startWorker();
}
