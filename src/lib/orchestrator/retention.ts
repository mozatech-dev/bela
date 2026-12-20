/**
 * BELA — retensi 24 jam: hapus insiden kedaluwarsa beserta object storage,
 * outbox email, dan cache tool terkait (L04-02). Juga membersihkan cache tool
 * kedaluwarsa secara global tanpa membutuhkan akses insiden.
 */

import type { BelaRepository } from "../db/repository";
import type { ObjectStorage } from "../storage/storage";

export interface RetentionDeps {
  repo: BelaRepository;
  storage: ObjectStorage;
  now?: () => Date;
}

export interface RetentionSweepResult {
  incidents: number;
  cacheEntries: number;
}

export async function purgeExpiredRecords(
  ctx: RetentionDeps,
  now?: Date | string,
): Promise<number> {
  const result = await runRetentionSweep(ctx, now);
  return result.incidents;
}

export async function runRetentionSweep(
  ctx: RetentionDeps,
  now?: Date | string,
): Promise<RetentionSweepResult> {
  const cutoffIso =
    typeof now === "string"
      ? now
      : now instanceof Date
        ? now.toISOString()
        : (ctx.now?.() ?? new Date()).toISOString();
  const ids = await ctx.repo.listExpiredIncidentIds(cutoffIso);
  let incidents = 0;
  for (const id of ids) {
    await ctx.repo.withIncidentLock(id, async () => {
      await ctx.storage.deletePrefix(`incidents/${id}/`);
      await ctx.repo.deleteIncident(id);
    });
    incidents += 1;
  }
  const cacheEntries = await ctx.repo.purgeExpiredToolCache(cutoffIso);
  return { incidents, cacheEntries };
}
