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
  private loading: Promise<DemoDbState> | null = null;
  private writeChain: Promise<void> = Promise.resolve();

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

  private async withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.writeChain.then(fn, fn);
    this.writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private async loadState(): Promise<DemoDbState> {
    if (this.state) return this.state;
    if (this.loading) return this.loading;
    this.loading = (async () => {
      let state = freshState();
      if (this.filePath) {
        try {
          const raw = await fs.readFile(this.filePath, "utf8");
          const parsed = JSON.parse(raw) as Partial<DemoDbState>;
          state = {
            incidents: parsed.incidents ?? {},
            laporan: Array.isArray(parsed.laporan)
              ? parsed.laporan
              : deepClone(DEFAULT_LAPORAN_SEED) as LaporanSeedRow[],
            toolCache: parsed.toolCache ?? {},
            outbox: parsed.outbox ?? [],
          };
        } catch (err) {
          const code = (err as NodeJS.ErrnoException).code;
          if (code !== "ENOENT") {
            throw new Error(
              `Gagal membaca demo-db di ${this.filePath}: ${(err as Error).message}`,
            );
          }
        }
      }
      this.state = state;
      this.loading = null;
      return state;
    })();
    try {
      return await this.loading;
    } catch (err) {
      this.loading = null;
      throw err;
    }
  }

  private async persist(state: DemoDbState): Promise<void> {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${Math.random()
      .toString(36)
      .slice(2)}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await fs.rename(tmp, this.filePath);
  }

  private async writeOutboxCopy(msg: OutboxMessage): Promise<void> {
    if (!this.outboxDir) return;
    await fs.mkdir(this.outboxDir, { recursive: true });
    const file = path.join(this.outboxDir, `${safeFileName(msg.messageId)}.json`);
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(msg, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  }

  async createIncident(rec: IncidentRecord): Promise<void> {
    await this.withWriteLock(async () => {
      const state = await this.loadState();
      if (state.incidents[rec.id]) {
        throw new Error(`Insiden ${rec.id} sudah ada di repository demo.`);
      }
      state.incidents[rec.id] = deepClone(rec);
      await this.persist(state);
    });
  }

  async getIncident(id: string): Promise<IncidentRecord | null> {
    const state = await this.loadState();
    const found = state.incidents[id];
    return found ? deepClone(found) : null;
  }

  async saveIncident(rec: IncidentRecord): Promise<void> {
    await this.withWriteLock(async () => {
      const state = await this.loadState();
      state.incidents[rec.id] = deepClone(rec);
      await this.persist(state);
    });
  }

  async deleteIncident(id: string): Promise<void> {
    await this.withWriteLock(async () => {
      const state = await this.loadState();
      if (id in state.incidents) {
        delete state.incidents[id];
        await this.persist(state);
      }
    });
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
  ): Promise<void> {
    await this.withWriteLock(async () => {
      const state = await this.loadState();
      state.toolCache[key] = {
        key,
        tool,
        payload: deepClone(payload),
        expiresAt: expiresAtIso,
      };
      await this.persist(state);
    });
  }

  async appendOutbox(msg: OutboxMessage): Promise<void> {
    await this.withWriteLock(async () => {
      const state = await this.loadState();
      const copy = deepClone(msg);
      if (!copy.createdAt) copy.createdAt = this.clock().toISOString();
      state.outbox.push(copy);
      await this.writeOutboxCopy(copy);
      await this.persist(state);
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
