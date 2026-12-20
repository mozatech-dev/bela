#!/usr/bin/env node
/**
 * BELA — runner migrasi Postgres idempoten + seed laporan sintetis.
 *
 * - Mode demo (BELA_STORE/BELA_REPO_DRIVER=demo, default): cetak
 *   "lewati migrasi: mode demo" dan exit 0 (tidak menyentuh Postgres walau
 *   DATABASE_URL masih terpasang).
 * - Mode postgres + DATABASE_URL: buat schema_migrations, terapkan
 *   0001_init.sql sampai 0004_audit_normalized.sql yang belum tercatat, lalu jalankan seed
 *   laporan_demo.sql (ON CONFLICT DO NOTHING, aman diulang).
 * - Mode postgres tanpa DATABASE_URL: gagal dengan pesan jelas (exit 1).
 * - Tidak pernah mencetak DATABASE_URL/password ke log.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIGRATIONS = ["0001_init.sql", "0002_sprint1.sql", "0003_audit_fixes.sql", "0004_audit_normalized.sql"];

function redactSecrets(message, dbUrl) {
  let out = String(message ?? "");
  if (dbUrl) {
    try {
      const u = new URL(dbUrl);
      if (u.password) out = out.split(u.password).join("***");
    } catch {
      // URL mungkin bukan format standar; jangan cetak URL utuh.
    }
  }
  out = out.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgresql://***");
  return out;
}

function stripTransactionWrapper(sql) {
  // Migrasi manual memakai BEGIN/COMMIT agar psql -f atomik. Runner ini
  // membungkus SQL + pencatatan schema_migrations dalam SATU transaksi,
  // jadi pembungkus terluar dilepas agar tidak nested/commit lebih awal.
  return String(sql)
    .replace(/^[ \t]*BEGIN;[ \t]*$/im, "")
    .replace(/^[ \t]*COMMIT;[ \t]*$/im, "");
}

function driverFromEnv(env = process.env) {
  const raw = (env.BELA_REPO_DRIVER || env.BELA_STORE || "demo").trim().toLowerCase();
  return raw === "postgres" ? "postgres" : "demo";
}

async function main() {
  const dbUrl = (process.env.DATABASE_URL || "").trim();
  const driver = driverFromEnv();

  if (driver === "demo") {
    console.log("lewati migrasi: mode demo");
    return;
  }

  if (!dbUrl) {
    console.error(
      "Migrasi gagal: BELA_REPO_DRIVER/BELA_STORE=postgres tetapi DATABASE_URL kosong.",
    );
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({
    connectionString: dbUrl,
    max: 1,
    connectionTimeoutMillis: 10000,
  });
  let client;
  let lockHeld = false;
  try {
    client = await pool.connect();
    // L04-08: serialisasi runner (deploy/restart bersamaan) dengan advisory lock.
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [
      "bela:migrations",
    ]);
    lockHeld = true;
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    for (const name of MIGRATIONS) {
      await client.query("BEGIN");
      try {
        const existing = await client.query(
          "SELECT 1 FROM schema_migrations WHERE name = $1 LIMIT 1",
          [name],
        );
        if (existing.rowCount && existing.rowCount > 0) {
          await client.query("COMMIT");
          console.log(`migrasi ${name}: sudah diterapkan (skip)`);
          continue;
        }
        const sql = await readFile(path.join(__dirname, "migrations", name), "utf8");
        await client.query(stripTransactionWrapper(sql));
        await client.query(
          "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING",
          [name],
        );
        await client.query("COMMIT");
        console.log(`migrasi ${name}: diterapkan`);
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // transaksi mungkin sudah tertutup
        }
        throw new Error(
          `Migrasi ${name} gagal: ${redactSecrets(err?.message ?? err, dbUrl)}`,
        );
      }
    }

    const seedSql = await readFile(
      path.join(__dirname, "seed", "laporan_demo.sql"),
      "utf8",
    );
    await client.query("BEGIN");
    try {
      await client.query(stripTransactionWrapper(seedSql));
      await client.query("COMMIT");
      console.log("seed laporan_demo.sql: selesai (idempoten)");
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // abaikan
      }
      throw new Error(
        `Seed laporan_demo.sql gagal: ${redactSecrets(err?.message ?? err, dbUrl)}`,
      );
    }
    console.log("migrasi selesai");
  } catch (err) {
    console.error(
      `Gagal menjalankan migrasi: ${redactSecrets(err?.message ?? err, dbUrl)}`,
    );
    process.exitCode = 1;
  } finally {
    if (client) {
      if (lockHeld) {
        await client
          .query("SELECT pg_advisory_unlock(hashtext($1))", ["bela:migrations"])
          .catch(() => undefined);
      }
      client.release();
    }
    await pool.end().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error(`Migrasi error: ${redactSecrets(err?.message ?? err, process.env.DATABASE_URL)}`);
  process.exitCode = 1;
});
