/**
 * BELA — akses repository singleton berdasarkan konfigurasi.
 *
 * - Default: driver `demo` (file JSON lokal di dataDir).
 * - `postgres` dipakai hanya jika BELA_REPO_DRIVER=postgres DAN DATABASE_URL
 *   terisi. Koneksi tetap malas (tidak terbuka saat import/build).
 */

import { getConfig } from "../config";
import { createDemoRepository, type DemoRepository } from "./demo-repository";
import {
  createPostgresRepository,
  type PostgresRepository,
} from "./postgres-repository";
import type { BelaRepository } from "./repository";

let singleton: BelaRepository | null = null;

export function getRepository(): BelaRepository {
  if (singleton) return singleton;
  const config = getConfig();
  if (config.repoDriver === "postgres" && config.databaseUrl) {
    singleton = createPostgresRepository({
      connectionString: config.databaseUrl,
    });
  } else {
    singleton = createDemoRepository({ dataDir: config.dataDir });
  }
  return singleton;
}

export function resetRepositoryForTests(): void {
  singleton = null;
}

export { createDemoRepository, createPostgresRepository };
export type { BelaRepository, DemoRepository, PostgresRepository };
export type {
  LaporanSeedRow,
  OutboxMessage,
} from "./repository";
export { DEFAULT_LAPORAN_SEED } from "./repository";
