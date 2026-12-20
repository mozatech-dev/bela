/**
 * BELA — repository demo berbasis file JSON lokal (tanpa DB).
 *
 * - Satu file state (default: <dataDir>/demo-db.json), ditulis atomik
 *   (tmp + rename) dan diserialkan dengan mutex tulis in-process.
 * - Direktori dibuat malas saat penulisan pertama; TIDAK pernah menyentuh
 *   disk saat import/build.
 * - `filePath: null` = murni in-memory untuk unit test.
 * - Outbox disalin juga ke <dataDir>/outbox/{messageId}.json.
 */

import { promises as fs } from "node:fs";
import path from "node:path";

import { getConfig } from "../config";
import type { IncidentRecord } from "../domain/types";
import { logError, logStructured } from "../logging/logger";
import {
  DEFAULT_LAPORAN_SEED,
  matchLaporanRows,
  type BelaRepository,
  type LaporanSeedRow,
  type OutboxMessage,
} from "./repository";

interface ToolCacheEntry {
  key: string;
  tool: string;
  payload: unknown;
  expiresAt: string;
  incidentId?: string | null;
}

interface DemoDbState {
  incidents: Record<string, IncidentRecord>;
  laporan: LaporanSeedRow[];
  toolCache: Record<string, ToolCacheEntry>;
  outbox: OutboxMessage[];
}

export interface DemoRepositoryOptions {
  /** Path file JSON state. `null` = in-memory. Default: <dataDir>/demo-db.json */
  filePath?: string | null;
  /** Direktori salinan outbox. Default: sibling `outbox/` dari filePath. */
  outboxDir?: string | null;
  /** Jam injectable untuk pengecekan kadaluarsa cache. */
  now?: () => Date;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function freshState(): DemoDbState {
  return {
    incidents: {},
    laporan: deepClone(DEFAULT_LAPORAN_SEED) as LaporanSeedRow[],
    toolCache: {},
    outbox: [],
  };
}

function safeFileName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._@-]/g, "_") || "outbox-message";
}

export class DemoRepository implements BelaRepository {
  private readonly filePath: string | null;
  private readonly outboxDir: string | null;
  private readonly clock: () => Date;
  private state: DemoDbState | null = null;
  private writeChain: Promise<void> = Promise.resolve();
  private incidentLocks = new Map<string, Promise<void>>();

  constructor(options: DemoRepositoryOptions = {}) {
    this.filePath = options.filePath === undefined ? null : options.filePath;
    if (options.outboxDir !== undefined) {
      this.outboxDir = options.outboxDir;
    } else if (this.filePath) {
      this.outboxDir = path.join(path.dirname(this.filePath), "outbox");
    } else {
      this.outboxDir = null;
    }
    this.clock = options.now ?? (() => new Date());
  }

  async withIncidentLock<T>(
    incidentId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const prev = this.incidentLocks.get(incidentId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = prev.then(
      () => gate,
      () => gate,
    );
    this.incidentLocks.set(incidentId, tail);
    await prev.catch(() => undefined);
    try {
      return await fn();
    } finally {
      release();
      if (this.incidentLocks.get(incidentId) === tail) {
        this.incidentLocks.delete(incidentId);
      }
    }
  }

  private async withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.writeChain.then(fn, fn);
    this.writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  /**
   * Lock lintas-proses sederhana (file `.lock`) untuk mode file JSON demo.
   * Mencegah dua proses/worker saling menimpa state. Mode in-memory tidak
   * memakai lock file.
   */
  private async withFileLock<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.filePath) return fn();
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const lockPath = `${this.filePath}.lock`;
    const deadline = Date.now() + 5000;
    let handle: Awaited<ReturnType<typeof fs.open>> | null = null;
    while (!handle) {
      try {
        handle = await fs.open(lockPath, "wx");
        await handle.writeFile(`${process.pid}\n${Date.now()}\n`, "utf8");
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== "EEXIST") throw err;
        try {
          const st = await fs.stat(lockPath);
          if (Date.now() - st.mtimeMs > 30000) {
            await fs.rm(lockPath, { force: true });
            continue;
          }
        } catch {
          // lock hilang; coba lagi
        }
        if (Date.now() > deadline) {
          throw new Error("Timeout menunggu lock repository demo.");
        }
        await new Promise((r) => setTimeout(r, 10 + Math.floor(Math.random() * 15)));
      }
    }
    try {
      return await fn();
    } finally {
      await handle.close().catch(() => undefined);
      await fs.rm(lockPath, { force: true }).catch(() => undefined);
    }
  }

  private async quarantineCorruptFile(reason: string): Promise<void> {
    if (!this.filePath) return;
    const quarantine = `${this.filePath}.corrupt-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    try {
      await fs.rename(this.filePath, quarantine);
      logStructured("error", "demo_repo.corrupt_state_quarantined", {
        quarantinedFile: path.basename(quarantine),
        reason,
      });
    } catch (err) {
      logError("demo_repo.corrupt_state_quarantine_failed", err, {
        reason,
      });
    }
  }

  private async readDiskState(): Promise<DemoDbState | null> {
    if (!this.filePath) return null;
    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return null;
      throw err;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      await this.quarantineCorruptFile("invalid_json");
      return freshState();
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      await this.quarantineCorruptFile("invalid_shape");
      return freshState();
    }
    const p = parsed as Partial<DemoDbState>;
    if (
      (p.incidents !== undefined &&
        (typeof p.incidents !== "object" ||
          p.incidents === null ||
          Array.isArray(p.incidents))) ||
      (p.toolCache !== undefined &&
        (typeof p.toolCache !== "object" ||
          p.toolCache === null ||
          Array.isArray(p.toolCache))) ||
      (p.outbox !== undefined && !Array.isArray(p.outbox)) ||
      (p.laporan !== undefined && !Array.isArray(p.laporan))
    ) {
      await this.quarantineCorruptFile("invalid_shape");
      return freshState();
    }
    return {
      incidents: (p.incidents ?? {}) as Record<string, IncidentRecord>,
      laporan: Array.isArray(p.laporan)
        ? p.laporan
        : (deepClone(DEFAULT_LAPORAN_SEED) as LaporanSeedRow[]),
      toolCache: (p.toolCache ?? {}) as Record<string, ToolCacheEntry>,
      outbox: p.outbox ?? [],
    };
  }

  /**
   * Mode file: baca ulang dari disk setiap operasi sehingga cache tidak basi
   * dan perubahan proses lain terlihat. File korup dikarantina + log, lalu
   * mulai dari state kosong (L10-4).
   */
  private async loadState(): Promise<DemoDbState> {
    if (!this.filePath) {
      if (!this.state) this.state = freshState();
      return this.state;
    }
    const disk = await this.readDiskState();
    const next = disk ?? freshState();
    this.state = next;
    return next;
  }

  private async persist(state: DemoDbState): Promise<void> {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${Math.random()
      .toString(36)
      .slice(2)}.tmp`;
    try {
      await fs.writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
      await fs.rename(tmp, this.filePath);
    } catch (err) {
      await fs.rm(tmp, { force: true }).catch(() => undefined);
      throw err;
    }
  }

  private async writeOutboxCopy(msg: OutboxMessage): Promise<void> {
    if (!this.outboxDir) return;
    await fs.mkdir(this.outboxDir, { recursive: true });
    const file = path.join(this.outboxDir, `${safeFileName(msg.messageId)}.json`);
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(msg, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  }

  /** Mutasi atomik: reload disk di dalam lock, ubah salinan, persist dulu. */
  private async mutateState<T>(
    fn: (draft: DemoDbState) => Promise<{ result: T; persist?: boolean }> | { result: T; persist?: boolean },
  ): Promise<T> {
    return this.withWriteLock(async () =>
      this.withFileLock(async () => {
        const current = await this.loadState();
        const draft = deepClone(current);
        const outcome = await fn(draft);
        if (outcome.persist !== false) {
          try {
            await this.persist(draft);
          } catch (err) {
            logError("demo_repo.persist_failed", err);
            throw err;
          }
          this.state = draft;
        }
        return outcome.result;
      }),
    );
  }

  async ping(): Promise<void> {
    // Validasi state dapat dibaca (quarantine bila korup) dan direktori dapat ditulis.
    await this.loadState();
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const probe = path.join(dir, `.health-${process.pid}-${Date.now()}.tmp`);
    await fs.writeFile(probe, "ok", "utf8");
    await fs.rm(probe, { force: true });
  }

  async createIncident(rec: IncidentRecord): Promise<void> {
    await this.mutateState((draft) => {
      if (draft.incidents[rec.id]) {
        throw new Error(`Insiden ${rec.id} sudah ada di repository demo.`);
      }
      draft.incidents[rec.id] = deepClone(rec);
      return { result: undefined };
    });
  }

  async getIncident(id: string): Promise<IncidentRecord | null> {
    const state = await this.loadState();
    const found = state.incidents[id];
    return found ? deepClone(found) : null;
  }

  async saveIncident(rec: IncidentRecord): Promise<void> {
    await this.mutateState((draft) => {
      // L04-03: update-only. Jangan menghidupkan kembali insiden yang sudah
      // dihapus/dipurge oleh proses lain.
      if (!draft.incidents[rec.id]) {
        throw new Error(
          `Insiden ${rec.id} tidak ditemukan; save ditolak (update-only).`,
        );
      }
      draft.incidents[rec.id] = deepClone(rec);
      return { result: undefined };
    });
  }

  async deleteIncident(id: string): Promise<void> {
    const outboxFilesToRemove: string[] = [];
    await this.mutateState((draft) => {
      let changed = false;
      if (id in draft.incidents) {
        delete draft.incidents[id];
        changed = true;
      }
      // L04-02: outbox email (state + salinan file) milik insiden ikut dihapus.
      const remainingOutbox: OutboxMessage[] = [];
      for (const msg of draft.outbox) {
        if (msg.incidentId === id) {
          changed = true;
          if (this.outboxDir && msg.messageId) {
            outboxFilesToRemove.push(
              path.join(this.outboxDir, `${safeFileName(msg.messageId)}.json`),
            );
          }
        } else {
          remainingOutbox.push(msg);
        }
      }
      draft.outbox = remainingOutbox;
      // L04-02: cache tool yang ditandai milik insiden ikut dihapus.
      for (const key of Object.keys(draft.toolCache)) {
        const entry = draft.toolCache[key];
        if (entry && entry.incidentId === id) {
          delete draft.toolCache[key];
          changed = true;
        }
      }
      return { result: undefined, persist: changed };
    });
    const toRemove = new Set(outboxFilesToRemove);
    // Jaring kedua: hapus juga salinan outbox yatim (mis. crash antara tulis
    // file dan persist state) yang mencatat incidentId ini.
    if (this.outboxDir) {
      try {
        const entries = await fs.readdir(this.outboxDir);
        for (const entry of entries) {
          if (!entry.endsWith(".json")) continue;
          const file = path.join(this.outboxDir, entry);
          if (toRemove.has(file)) continue;
          try {
            const parsed = JSON.parse(await fs.readFile(file, "utf8")) as {
              incidentId?: unknown;
            };
            if (parsed && parsed.incidentId === id) toRemove.add(file);
          } catch {
            // abaikan file rusak/bukan JSON
          }
        }
      } catch {
        // direktori outbox belum ada
      }
    }
    for (const file of toRemove) {
      await fs.rm(file, { force: true }).catch(() => undefined);
    }
  }

  async listExpiredIncidentIds(nowIso: string): Promise<string[]> {
    const state = await this.loadState();
    const cutoff = Date.parse(nowIso);
    if (Number.isNaN(cutoff)) return [];
    return Object.values(state.incidents)
      .filter((inc) => {
        const exp = Date.parse(inc.expiresAt);
        return !Number.isNaN(exp) && exp < cutoff;
      })
      .map((inc) => inc.id)
      .sort();
  }

  async searchLaporan(input: Parameters<BelaRepository["searchLaporan"]>[0]) {
    const state = await this.loadState();
    return matchLaporanRows(state.laporan, input);
  }

  async getToolCache(key: string, tool: string): Promise<unknown | null> {
    const state = await this.loadState();
    const entry = state.toolCache[key];
    if (!entry || entry.tool !== tool) return null;
    const expires = Date.parse(entry.expiresAt);
    if (Number.isNaN(expires) || expires <= this.clock().getTime()) return null;
    return deepClone(entry.payload);
  }

  async setToolCache(
    key: string,
    tool: string,
    payload: unknown,
    expiresAtIso: string,
    incidentId?: string | null,
  ): Promise<void> {
    await this.mutateState((draft) => {
      draft.toolCache[key] = {
        key,
        tool,
        payload: deepClone(payload),
        expiresAt: expiresAtIso,
        ...(incidentId ? { incidentId } : {}),
      };
      return { result: undefined };
    });
  }

  async purgeExpiredToolCache(nowIso: string): Promise<number> {
    const parsed = Date.parse(nowIso);
    const cutoff = Number.isNaN(parsed) ? this.clock().getTime() : parsed;
    return this.mutateState((draft) => {
      let removed = 0;
      for (const key of Object.keys(draft.toolCache)) {
        const entry = draft.toolCache[key];
        const exp = entry ? Date.parse(entry.expiresAt) : Number.NaN;
        if (Number.isNaN(exp) || exp <= cutoff) {
          delete draft.toolCache[key];
          removed += 1;
        }
      }
      return { result: removed, persist: removed > 0 };
    });
  }

  async appendOutbox(msg: OutboxMessage): Promise<void> {
    await this.mutateState(async (draft) => {
      const copy = deepClone(msg);
      if (!copy.createdAt) copy.createdAt = this.clock().toISOString();
      // Idempoten: id, messageId, atau (insiden, approval) yang sama tidak
      // boleh menambah entri outbox kedua (L02-01).
      const duplicate = draft.outbox.some(
        (m) =>
          m.id === copy.id ||
          (copy.messageId && m.messageId === copy.messageId) ||
          (m.incidentId === copy.incidentId &&
            m.approvalId === copy.approvalId),
      );
      if (duplicate) return { result: undefined, persist: false };
      draft.outbox.push(copy);
      await this.writeOutboxCopy(copy);
      return { result: undefined };
    });
  }

  async listOutbox(): Promise<OutboxMessage[]> {
    const state = await this.loadState();
    return deepClone(state.outbox);
  }

  async getOutbox(id: string): Promise<OutboxMessage | null> {
    const state = await this.loadState();
    const found = state.outbox.find((m) => m.id === id);
    return found ? deepClone(found) : null;
  }
}

/**
 * Factory repository demo. Tanpa argumen filePath, default ke
 * `<dataDir>/demo-db.json` (tidak membaca/menulis sampai method dipanggil).
 */
export function createDemoRepository(
  options: DemoRepositoryOptions & { dataDir?: string } = {},
): DemoRepository {
  let filePath: string | null;
  if (options.filePath === null) {
    filePath = null;
  } else if (typeof options.filePath === "string") {
    filePath = options.filePath;
  } else if (typeof options.dataDir === "string") {
    filePath = path.join(options.dataDir, "demo-db.json");
  } else {
    filePath = path.join(getConfig().dataDir, "demo-db.json");
  }
  return new DemoRepository({
    filePath,
    outboxDir: options.outboxDir,
    now: options.now,
  });
}
