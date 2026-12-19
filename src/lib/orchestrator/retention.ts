/**
 * BELA — retensi 24 jam: hapus insiden kedaluwarsa beserta object storage-nya.
 */

import type { BelaRepository } from "../db/repository";
import type { ObjectStorage } from "../storage/storage";

export interface RetentionDeps {
  repo: BelaRepository;
  storage: ObjectStorage;
  now?: () => Date;
}

export async function purgeExpiredRecords(
  ctx: RetentionDeps,
  now?: Date | string,
): Promise<number> {
  const cutoffIso =
    typeof now === "string"
      ? now
      : now instanceof Date
        ? now.toISOString()
        : (ctx.now?.() ?? new Date()).toISOString();
  const ids = await ctx.repo.listExpiredIncidentIds(cutoffIso);
  let removed = 0;
  for (const id of ids) {
    await ctx.storage.deletePrefix(`incidents/${id}/`);
    await ctx.repo.deleteIncident(id);
    removed += 1;
  }
  return removed;
}
