/**
 * BELA — object storage lokal berbasis filesystem di bawah rootDir.
 *
 * - Kunci dinormalkan ketat; `..`, path absolut, NUL, dan backslash ditolak.
 * - Direktori dibuat malas saat `put`; tidak ada I/O saat konstruksi/import.
 * - SHA-256 hex dihitung dari byte yang disimpan.
 */

import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import type { ObjectStorage, PutObjectResult } from "./storage";

export class InvalidStorageKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidStorageKeyError";
  }
}

function validateSegments(value: string, allowTrailingSlash: boolean): string {
  if (typeof value !== "string") {
    throw new InvalidStorageKeyError("Kunci storage harus berupa string.");
  }
  if (value.includes("\0")) {
    throw new InvalidStorageKeyError("Kunci storage tidak boleh berisi NUL.");
  }
  if (value.includes("\\")) {
    throw new InvalidStorageKeyError("Kunci storage tidak boleh berisi backslash.");
  }
  if (path.isAbsolute(value) || value.startsWith("/")) {
    throw new InvalidStorageKeyError("Kunci storage tidak boleh berupa path absolut.");
  }
  let k = value;
  if (allowTrailingSlash && k.endsWith("/")) k = k.slice(0, -1);
  if (k.length === 0) {
    throw new InvalidStorageKeyError("Kunci storage tidak boleh kosong.");
  }
  const segments = k.split("/");
  for (const seg of segments) {
    if (seg === "" || seg === "." || seg === "..") {
      throw new InvalidStorageKeyError(
        `Segmen kunci storage tidak valid: "${value}".`,
      );
    }
  }
  return k;
}

function normalizeKey(key: string): string {
  return validateSegments(key, false);
}

function normalizePrefix(prefix: string): string {
  if (prefix === "") return "";
  // Prefix boleh berakhiran "/" (direktori) atau berisi segmen parsial biasa.
  let p = prefix;
  if (p.endsWith("/")) p = p.slice(0, -1);
  if (p === ".") {
    throw new InvalidStorageKeyError('Prefix storage tidak valid: "."');
  }
  return validateSegments(p, false);
}

export class LocalStorage implements ObjectStorage {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    if (!rootDir || typeof rootDir !== "string") {
      throw new Error("rootDir storage lokal wajib diisi.");
    }
    this.rootDir = path.resolve(rootDir);
  }

  getRootDir(): string {
    return this.rootDir;
  }

  private resolveInside(normalizedKey: string): string {
    const full = path.resolve(this.rootDir, normalizedKey);
    const rel = path.relative(this.rootDir, full);
    if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
      throw new InvalidStorageKeyError(
        "Kunci storage keluar dari direktori storage.",
      );
    }
    return full;
  }

  async put(
    key: string,
    data: Buffer | Uint8Array | string,
  ): Promise<PutObjectResult> {
    const normalized = normalizeKey(key);
    const full = this.resolveInside(normalized);
    const buf = Buffer.isBuffer(data)
      ? data
      : typeof data === "string"
        ? Buffer.from(data, "utf8")
        : Buffer.from(data);
    const sha256 = createHash("sha256").update(buf).digest("hex");
    await fs.mkdir(path.dirname(full), { recursive: true });
    const tmp = `${full}.${process.pid}.${Date.now()}.${Math.random()
      .toString(36)
      .slice(2)}.tmp`;
    await fs.writeFile(tmp, buf);
    await fs.rename(tmp, full);
    return { key: normalized, size: buf.byteLength, sha256 };
  }

  async get(key: string): Promise<Buffer | null> {
    const normalized = normalizeKey(key);
    const full = this.resolveInside(normalized);
    try {
      return await fs.readFile(full);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT" || code === "EISDIR") return null;
      throw err;
    }
  }

  async delete(key: string): Promise<void> {
    const normalized = normalizeKey(key);
    const full = this.resolveInside(normalized);
    try {
      await fs.rm(full, { force: true });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return;
      throw err;
    }
  }

  async list(prefix = ""): Promise<string[]> {
    const normalizedPrefix = normalizePrefix(prefix);
    if (normalizedPrefix) {
      this.resolveInside(normalizedPrefix);
    }
    const keys: string[] = [];
    const walk = async (dirAbs: string, relDir: string): Promise<void> => {
      let entries;
      try {
        entries = await fs.readdir(dirAbs, { withFileTypes: true });
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "ENOTDIR") return;
        throw err;
      }
      for (const entry of entries) {
        const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          await walk(path.join(dirAbs, entry.name), rel);
        } else if (entry.isFile()) {
          if (
            normalizedPrefix === "" ||
            rel === normalizedPrefix ||
            rel.startsWith(`${normalizedPrefix}/`)
          ) {
            keys.push(rel);
          }
        }
      }
    };
    await walk(this.rootDir, "");
    keys.sort();
    return keys;
  }

  async checkWritable(): Promise<void> {
    await fs.mkdir(this.rootDir, { recursive: true });
    const probe = path.join(
      this.rootDir,
      `.health-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`,
    );
    await fs.writeFile(probe, "ok", "utf8");
    await fs.rm(probe, { force: true });
  }

  async deletePrefix(prefix: string): Promise<void> {
    const normalizedPrefix = normalizePrefix(prefix);
    if (normalizedPrefix === "") {
      // Prefix kosong = hapus seluruh isi root (hati-hati; tetap di dalam root).
      await fs.rm(this.rootDir, { recursive: true, force: true });
      return;
    }
    const full = this.resolveInside(normalizedPrefix);
    try {
      const stat = await fs.stat(full);
      if (stat.isDirectory()) {
        await fs.rm(full, { recursive: true, force: true });
      } else {
        await fs.rm(full, { force: true });
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return;
      throw err;
    }
  }
}

export function createLocalStorage(rootDir: string): LocalStorage {
  return new LocalStorage(rootDir);
}
