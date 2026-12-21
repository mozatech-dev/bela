import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { Pool } from "pg";

import { GET as healthGET, runReadinessCheck } from "../../app/api/health/route";
import { createDemoRepository } from "../db/demo-repository";
import type { BelaRepository } from "../db/repository";
import { PostgresRepository } from "../db/postgres-repository";
import { makeTestConfig, makeTestIncident } from "../domain/test-helpers";
import type { IncidentRecord } from "../domain/types";
import { clearFixtureCache } from "../extraction";
import { jsonError } from "../api/http";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import {
  addEvidence,
  answerQuestions,
  approve,
  buildEnvelope,
  createIncident,
  deliver,
  runAgent,
  type ServiceDeps,
} from "./service";
import { DomainError } from "./errors";
import { executeTool } from "../tools";
import { fixtureRdapLookup } from "../tools/rdap.lookup";

process.env.BELA_VISION_MODE = "fixture";
process.env.BELA_FIXTURE_CASES_DIR = path.resolve(process.cwd(), "fixtures", "cases");
process.env.BELA_REFERENCE_DATE = "2026-12-19";
clearFixtureCache();

const SHOT_01 = path.resolve(process.cwd(), "fixtures", "screenshots", "sintetis-01-chat.png");
const SHOT_02 = path.resolve(process.cwd(), "fixtures", "screenshots", "sintetis-02-bukti-kurang.png");

interface Harness {
  dir: string;
  deps: ServiceDeps;
  repo: BelaRepository;
  storage: ObjectStorage;
}

async function withHarness(
  fn: (h: Harness) => Promise<void>,
  envOverrides: Record<string, string> = {},
): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-wave2b-"));
  const current = Date.parse("2026-12-19T12:00:00+07:00");
  const clock = { now: () => new Date(current) };
  const storageDir = path.join(dir, "storage");
  const config = makeTestConfig({
    BELA_DATA_DIR: dir,
    BELA_STORAGE_DIR: storageDir,
    BELA_TOOL_MODE: "fixture",
    BELA_DELIVERY_MODE: "sandbox",
    BELA_VISION_MODE: "fixture",
    BELA_FIXTURE_CASES_DIR: path.resolve(process.cwd(), "fixtures", "cases"),
    ...envOverrides,
  });
  const repo = createDemoRepository({ filePath: path.join(dir, "demo-db.json"), now: clock.now });
  const storage = createLocalStorage(storageDir);
  const deps: ServiceDeps = { repo, storage, config, now: clock.now };
  try {
    await fn({ dir, deps, repo, storage });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function createCase01(deps: ServiceDeps): Promise<IncidentRecord> {
  const rec = await createIncident(deps, {
    consent: true,
    sessionHash: "a".repeat(64),
    victim: { name: "Rina Kartika", phone: "0812-0000-0001", email: "rina.sintetis@contoh.test" },
  });
  const bytes = await readFile(SHOT_01);
  await addEvidence(deps, rec, { fileName: "sintetis-01-chat.png", mimeType: "image/png", buffer: bytes });
  return rec;
}

async function createCase02(deps: ServiceDeps): Promise<IncidentRecord> {
  const rec = await createIncident(deps, { consent: true, sessionHash: "b".repeat(64) });
  const bytes = await readFile(SHOT_02);
  await addEvidence(deps, rec, {
    fileName: "sintetis-02-bukti-kurang.png",
    mimeType: "image/png",
    buffer: bytes,
  });
  return rec;
}

function answerValue(field: string): unknown {
  const map: Record<string, unknown> = {
    "victim.name": "Rina Kartika",
    "victim.phone": "0812-0000-0001",
    "victim.email": "rina.sintetis@contoh.test",
    "counterparty.sellerName": "Toko Sinar Jaya",
    "counterparty.platform": "Shopee",
    "incident.occurredAt": "2026-12-18T14:05:00+07:00",
    "incident.lossAmount": "750000",
    "incident.paymentMethod": "transfer_bank",
    "incident.channel": "marketplace",
    "incident.modus": "belanja_online_palsu",
    "incident.referenceNumber": "9081726354",
    "incident.bankTargets[0].bank": "BCA",
    "incident.bankTargets[0].accountNumber": "5271048392",
    "incident.bankTargets[0].accountHolder": "Budi Santoso",
    "incident.bankTargets": { bank: "BCA", accountNumber: "5271048392", accountHolder: "Budi Santoso" },
  };
  return map[field] ?? "Toko Sinar Jaya";
}

async function saved(repo: BelaRepository, id: string): Promise<IncidentRecord> {
  const rec = await repo.getIncident(id);
  assert.ok(rec);
  return rec;
}

// --- L16-03 ---------------------------------------------------------------

test("L16-03: mode fixture/fallback + warning diteruskan ke temuan, toolCalls, envelope; RDAP unknown tidak 400 hari", async () => {
  const unknown = fixtureRdapLookup("tidak-dikenal.test", new Date("2026-12-19T12:00:00+07:00"));
  assert.equal(unknown.ageDays, null);
  assert.equal(unknown.registeredAt, null);
  assert.equal(unknown.registrar, null);
  assert.equal(unknown.error, "not_configured");

  await withHarness(async ({ deps, repo }) => {
    const ran = await runAgent(deps, await createCase01(deps));
    const rec = await saved(repo, ran.id);
    assert.equal(rec.temuan.domain?.modeUsed, "fixture");
    assert.equal(rec.temuan.domain?.fallback, true);
    assert.match(String(rec.temuan.domain?.warning), /fixture/i);
    assert.equal(rec.temuan.webRisk?.modeUsed, "fixture");
    assert.equal(rec.temuan.webRisk?.fallback, true);
    assert.match(String(rec.temuan.webRisk?.warning), /fixture/i);
    const rdapCall = rec.toolCalls.find((t) => t.tool === "rdap.lookup");
    assert.equal(rdapCall?.modeUsed, "fixture");
    assert.match(String(rdapCall?.warning), /fixture/i);
    const env = buildEnvelope(rec, deps);
    assert.equal(env.temuan.domain?.modeUsed, "fixture");
    assert.equal(env.temuan.domain?.fallback, true);
    assert.ok(env.temuan.domain?.warning);
  });

  // Mode auto saat live gagal -> fixture_fallback + warning jelas.
  await withHarness(
    async ({ deps, repo }) => {
      const ran = await runAgent(deps, await createCase01(deps));
      const rec = await saved(repo, ran.id);
      assert.equal(rec.temuan.domain?.modeUsed, "fixture_fallback");
      assert.equal(rec.temuan.domain?.fallback, true);
      assert.match(String(rec.temuan.domain?.warning), /fixture|live gagal/i);
      assert.equal(rec.temuan.webRisk?.modeUsed, "fixture_fallback");
      assert.equal(rec.temuan.webRisk?.fallback, true);
      const call = rec.toolCalls.find((t) => t.tool === "rdap.lookup");
      assert.equal(call?.modeUsed, "fixture_fallback");
      assert.match(String(call?.warning), /fixture/i);
    },
    { BELA_TOOL_MODE: "auto", RDAP_URL: "http://127.0.0.1:1" },
  );
});

// --- L16-05 ---------------------------------------------------------------

test("L16-05: duplikat di batas 20 tidak 409, menandai meta + audit duplicate", async () => {
  await withHarness(async ({ deps, repo }) => {
    const rec = await createIncident(deps, { consent: true, sessionHash: "c".repeat(64) });
    const png = await readFile(SHOT_01);
    const variants: Buffer[] = [];
    for (let i = 0; i < 20; i += 1) {
      const buf = Buffer.concat([png, Buffer.from(`uniq-${i}`)]);
      variants.push(buf);
      await addEvidence(deps, rec, {
        fileName: `bukti-${i}.png`,
        mimeType: "image/png",
        buffer: buf,
      });
    }
    assert.equal(rec.evidences.length, 20);
    await addEvidence(deps, rec, {
      fileName: "duplikat-dari-ev01.png",
      mimeType: "image/png",
      buffer: variants[0],
    });
    assert.equal(rec.evidences.length, 20);
    assert.equal(rec.meta.lastUploadDuplicate, "ev_01");
    const stored = await saved(repo, rec.id);
    assert.equal(stored.evidences.length, 20);
    assert.ok(stored.auditEvents.some((e) => e.eventType === "evidence.duplicate"));
    await assert.rejects(
      () =>
        addEvidence(deps, rec, {
          fileName: "baru-21.png",
          mimeType: "image/png",
          buffer: Buffer.concat([png, Buffer.from("uniq-21")]),
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "UPLOAD_LIMIT_REACHED",
    );
  });
});

// --- L16-06 ---------------------------------------------------------------

test("L16-06: channel follow-up dihormati, envelope mengekspos icsUrl + catatan jujur", async () => {
  await withHarness(
    async ({ deps, repo }) => {
      const rec = await runAgent(deps, await createCase01(deps));
      const approved = await approve(deps, rec, {}, { sessionRef: "sesi-ics" });
      const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-ics" });
      assert.equal(delivered.status, "terkirim");
      const stored = await saved(repo, delivered.id);
      assert.equal(stored.followups.length, 1);
      assert.equal(stored.followups[0].channel, "ics_download");
      const env = buildEnvelope(stored, deps);
      assert.equal(env.pengiriman.followUp.channel, "ics_download");
      assert.equal(
        env.pengiriman.followUp.icsUrl,
        `/api/incidents/${stored.id}/follow-up.ics`,
      );
      assert.equal(env.pengiriman.followUp.reminderEmailSent, false);
      assert.match(String(env.pengiriman.followUp.catatan), /\.ics/);
    },
    { BELA_FOLLOWUP_CHANNEL: "ics_download" },
  );
  await withHarness(async ({ deps, repo }) => {
    const rec = await runAgent(deps, await createCase01(deps));
    const approved = await approve(deps, rec, {}, { sessionRef: "sesi-ics" });
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-ics" });
    const stored = await saved(repo, delivered.id);
    assert.equal(stored.followups[0].channel, "email_reminder");
    const env = buildEnvelope(stored, deps);
    assert.equal(env.pengiriman.followUp.channel, "email_reminder");
    assert.equal(env.pengiriman.followUp.reminderEmailSent, false);
    assert.match(String(env.pengiriman.followUp.catatan), /belum dikirim otomatis/i);
  });
});

// --- L16-07 ---------------------------------------------------------------

test("L16-07: pesan upload setelah disetujui vs terkirim dibedakan", async () => {
  await withHarness(async ({ deps }) => {
    const rec = await runAgent(deps, await createCase01(deps));
    const approved = await approve(deps, rec, {}, { sessionRef: "sesi-msg" });
    const png = await readFile(SHOT_01);
    await assert.rejects(
      () =>
        addEvidence(deps, approved, {
          fileName: "baru.png",
          mimeType: "image/png",
          buffer: Buffer.concat([png, Buffer.from("new1")]),
        }),
      (err: unknown) =>
        err instanceof DomainError &&
        /Batalkan persetujuan dulu/.test(err.message),
    );
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-msg" });
    await assert.rejects(
      () =>
        addEvidence(deps, delivered, {
          fileName: "baru.png",
          mimeType: "image/png",
          buffer: Buffer.concat([png, Buffer.from("new2")]),
        }),
      (err: unknown) =>
        err instanceof DomainError &&
        /sudah terkirim/i.test(err.message) &&
        /Buat insiden baru/i.test(err.message) &&
        !/Batalkan persetujuan/.test(err.message),
    );
  });
});

// --- L02-03 / L02-04 -------------------------------------------------------

test("L02-03: maksimal 3 pertanyaan tinggi aktif, sisanya antrean; batch penuh/queued ditolak atomik", async () => {
  await withHarness(async ({ deps, repo }) => {
    const ran = await runAgent(deps, await createCase02(deps));
    const base = await saved(repo, ran.id);
    const active = base.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    const queued = base.questions.filter((q) => q.status === "antrean");
    assert.equal(active.length, 3);
    assert.ok(queued.length >= 1);
    const env0 = buildEnvelope(base, deps);
    const envOpen = env0.pertanyaan.filter((q) => q.status === "terbuka");
    assert.equal(envOpen.length, 3);
    assert.equal(env0.pertanyaan.some((q) => q.status === "antrean"), false);

    // Mengirim semua pertanyaan (termasuk antrean) sekaligus ditolak atomik.
    const allIds = base.questions.map((q) => ({
      questionId: q.id,
      value: "tidak tahu.",
    }));
    await assert.rejects(
      () => answerQuestions(deps, base, allIds, { sessionRef: "sesi-q" }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "VALIDATION_ERROR",
    );
    const afterReject = await saved(repo, ran.id);
    assert.equal(afterReject.runs.length, base.runs.length);
    assert.equal(
      afterReject.questions.filter(
        (q) => q.priority === "tinggi" && q.status === "terbuka",
      ).length,
      3,
    );

    // Jawab 3 aktif -> antrean berikutnya dipromosikan (maks 3).
    const ans = active.map((q) => ({
      questionId: q.id,
      field: q.field,
      value: answerValue(q.field),
    }));
    const next = await answerQuestions(deps, base, ans, { sessionRef: "sesi-q" });
    assert.equal(next.subStatus, "menunggu_jawaban");
    assert.equal(
      next.questions.filter(
        (q) => q.priority === "tinggi" && q.status === "terbuka",
      ).length,
      3,
    );

    // Selesaikan sisa batch sampai habis.
    let current = next;
    for (let round = 0; round < 5; round += 1) {
      const env = buildEnvelope(current, deps);
      const pending = env.pertanyaan.filter((q) => q.status === "terbuka");
      if (pending.length === 0) break;
      assert.ok(pending.length <= 3);
      current = await answerQuestions(
        deps,
        current,
        pending.map((q) => ({ questionId: q.id, field: q.field, value: answerValue(q.field) })),
        { sessionRef: "sesi-q" },
      );
    }
    const finished = await saved(repo, ran.id);
    assert.equal(
      finished.questions.filter(
        (q) => q.priority === "tinggi" && q.status === "terbuka",
      ).length,
      0,
    );
    assert.equal(finished.reportDraft.kelengkapan.siapGerbang1, true);
    const approved = await approve(deps, finished, {}, { sessionRef: "sesi-q" });
    assert.equal(approved.status, "disetujui");
  });
});

test("L02-04: jawaban duplikat/closed ditolak eksplisit tanpa run ulang; subStatus selaras blocker", async () => {
  await withHarness(async ({ deps, repo }) => {
    let current = await runAgent(deps, await createCase02(deps));
    // Skip semua pertanyaan per batch.
    for (let round = 0; round < 5; round += 1) {
      const env = buildEnvelope(current, deps);
      const pending = env.pertanyaan.filter((q) => q.status === "terbuka");
      if (pending.length === 0) break;
      assert.ok(pending.length <= 3);
      current = await answerQuestions(
        deps,
        current,
        pending.map((q) => ({ questionId: q.id, value: "tidak tahu." })),
        { sessionRef: "sesi-skip" },
      );
    }
    const stored = await saved(repo, current.id);
    assert.equal(stored.status, "menunggu");
    assert.equal(stored.subStatus, "menunggu_jawaban");
    assert.equal(stored.reportDraft.kelengkapan.siapGerbang1, false);
    const runsBefore = stored.runs.length;
    const stepsBefore = stored.steps.length;
    const revBefore = stored.meta.runRevision;
    const closed = stored.questions.find((q) => q.status === "dilewati");
    assert.ok(closed);
    await assert.rejects(
      () =>
        answerQuestions(
          deps,
          stored,
          [{ questionId: closed.id, value: "tidak tahu." }],
          { sessionRef: "sesi-skip" },
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "VALIDATION_ERROR",
    );
    const after = await saved(repo, stored.id);
    assert.equal(after.runs.length, runsBefore);
    assert.equal(after.steps.length, stepsBefore);
    assert.equal(after.meta.runRevision, revBefore);
    assert.equal(after.subStatus, "menunggu_jawaban");
    await assert.rejects(
      () => approve(deps, after, {}, { sessionRef: "sesi-skip" }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "GATE1_NOT_PASSED",
    );
  });
});

// --- L04-03 / L10-4 --------------------------------------------------------

test("L04-03: save update-only; state basi tidak menghidupkan insiden yang dihapus/diubah proses lain", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-stale-"));
  const filePath = path.join(dir, "demo-db.json");
  try {
    const repoA = createDemoRepository({ filePath });
    const repoB = createDemoRepository({ filePath });
    const rec = makeTestIncident({ id: "inc_stale", caseId: "inc_stale" });
    await repoA.createIncident(rec);
    const stale = await repoA.getIncident("inc_stale");
    assert.ok(stale);
    // B mengubah state; A harus melihat state terbaru dari disk.
    await repoB.saveIncident({ ...stale, status: "disetujui" });
    assert.equal((await repoA.getIncident("inc_stale"))?.status, "disetujui");
    const staleA = await repoA.getIncident("inc_stale");
    assert.ok(staleA);
    await repoB.deleteIncident("inc_stale");
    await assert.rejects(() => repoA.saveIncident(staleA), /update-only/);
    assert.equal(await repoA.getIncident("inc_stale"), null);
    assert.equal(await repoB.getIncident("inc_stale"), null);
    const disk = JSON.parse(await readFile(filePath, "utf8")) as {
      incidents: Record<string, unknown>;
    };
    assert.equal(disk.incidents.inc_stale, undefined);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("L04-03: Postgres saveIncident UPDATE-only menolak baris hilang tanpa writeNormalized", async () => {
  const queries: string[] = [];
  const fakeClient = {
    query: async (text: string) => {
      queries.push(text.replace(/\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    },
    release: () => undefined,
  };
  const fakePool = {
    connect: async () => fakeClient,
    query: async () => ({ rows: [], rowCount: 0 }),
  };
  const repo = new PostgresRepository({
    connectionString: "",
    pool: fakePool as unknown as Pool,
  });
  await assert.rejects(
    () => repo.saveIncident(makeTestIncident({ id: "inc_hilang", caseId: "inc_hilang" })),
    /update-only/,
  );
  assert.ok(queries.some((q) => q.startsWith("UPDATE incidents SET")));
  assert.equal(queries.some((q) => q.includes("INSERT INTO incidents")), false);
  assert.equal(queries.some((q) => q.includes("INSERT INTO facts")), false);
  assert.ok(queries.includes("ROLLBACK"));
});

test("L04-03b: ID mirror per-insiden (ev_01/q_01) di-scope agar tidak bentrok antar-insiden", async () => {
  const inserted: Array<{ table: string; id: string }> = [];
  const deletedKeep: unknown[][] = [];
  const fakeClient = {
    query: async (text: string, params?: unknown[]) => {
      const q = text.replace(/\s+/g, " ").trim();
      if (q.startsWith("UPDATE incidents SET")) return { rows: [], rowCount: 1 };
      if (q.startsWith("DELETE FROM evidence WHERE incident_id = $1::uuid AND NOT")) {
        deletedKeep.push((params?.[1] as unknown[]) ?? []);
      }
      if (q.startsWith("INSERT INTO evidence")) {
        inserted.push({ table: "evidence", id: String(params?.[0]) });
      }
      if (q.startsWith("INSERT INTO open_questions")) {
        inserted.push({ table: "question", id: String(params?.[0]) });
      }
      return { rows: [], rowCount: 0 };
    },
    release: () => undefined,
  };
  const fakePool = {
    connect: async () => fakeClient,
    query: async () => ({ rows: [], rowCount: 0 }),
  };
  const repo = new PostgresRepository({
    connectionString: "",
    pool: fakePool as unknown as Pool,
  });
  const mk = (id: string) =>
    makeTestIncident({
      id,
      caseId: id,
      evidences: [
        {
          id: "ev_01",
          kind: "screenshot_chat",
          fileName: "chat.png",
          mimeType: "image/png",
          sizeBytes: 12,
          sha256: "a".repeat(64),
          storageKey: `incidents/${id}/evidence/ev_01`,
          uploadedAt: new Date().toISOString(),
          diblur: false,
          statusUnggah: "selesai",
        },
      ],
      questions: [
        {
          id: "q_01",
          field: "victim.name",
          question: "Nama pelapor?",
          reason: "wajib",
          priority: "tinggi",
          status: "terbuka",
          jawaban: null,
          dijawabPada: null,
        },
      ],
    });
  await repo.saveIncident(mk("11111111-1111-4111-8111-111111111111"));
  await repo.saveIncident(mk("22222222-2222-4222-8222-222222222222"));
  const evIds = inserted.filter((r) => r.table === "evidence").map((r) => r.id);
  const qIds = inserted.filter((r) => r.table === "question").map((r) => r.id);
  assert.equal(evIds.length, 2);
  assert.equal(qIds.length, 2);
  assert.notEqual(evIds[0], evIds[1]);
  assert.notEqual(qIds[0], qIds[1]);
  // DELETE harus memakai ID scoped yang sama dengan INSERT (bukan id lama).
  assert.deepEqual(deletedKeep, [[evIds[0]], [evIds[1]]]);
});

test("L10-4: file JSON korup dikarantina+log lalu fresh; dua instance tidak saling menimpa", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-corrupt-"));
  const filePath = path.join(dir, "demo-db.json");
  const logs: string[] = [];
  const origErr = console.error;
  console.error = (line: unknown) => {
    logs.push(String(line));
  };
  try {
    await writeFile(filePath, "{bukan json", "utf8");
    const repo = createDemoRepository({ filePath });
    assert.equal(await repo.getIncident("apa-saja"), null);
    const files = await readdir(dir);
    assert.ok(files.some((f) => f.startsWith("demo-db.json.corrupt-")));
    assert.ok(logs.some((l) => l.includes("demo_repo.corrupt_state_quarantined")));
    await repo.createIncident(makeTestIncident({ id: "inc_new", caseId: "inc_new" }));
    const valid = JSON.parse(await readFile(filePath, "utf8")) as {
      incidents: Record<string, unknown>;
    };
    assert.ok(valid.incidents.inc_new);

    // Dua instance menulis bersamaan: file lock + reload mencegah clobber.
    const repoA = createDemoRepository({ filePath });
    const repoB = createDemoRepository({ filePath });
    await Promise.all([
      repoA.createIncident(makeTestIncident({ id: "inc_a", caseId: "inc_a" })),
      repoB.createIncident(makeTestIncident({ id: "inc_b", caseId: "inc_b" })),
    ]);
    const disk = JSON.parse(await readFile(filePath, "utf8")) as {
      incidents: Record<string, unknown>;
    };
    assert.ok(disk.incidents.inc_a);
    assert.ok(disk.incidents.inc_b);
    assert.ok(disk.incidents.inc_new);
  } finally {
    console.error = origErr;
    await rm(dir, { recursive: true, force: true });
  }
});

// --- L04-08 ---------------------------------------------------------------

test("L04-08: migrasi SQL 0001 idempoten & runner transaksi + advisory lock", async () => {
  const [sql1, sql2, sql3, sql4, runner] = await Promise.all([
    readFile("db/migrations/0001_init.sql", "utf8"),
    readFile("db/migrations/0002_sprint1.sql", "utf8"),
    readFile("db/migrations/0003_audit_fixes.sql", "utf8"),
    readFile("db/migrations/0004_audit_normalized.sql", "utf8"),
    readFile("db/migrate.mjs", "utf8"),
  ]);
  assert.match(sql1, /CREATE TABLE IF NOT EXISTS incidents/);
  assert.match(sql1, /CREATE INDEX IF NOT EXISTS incidents_status_expires_at_idx/);
  assert.match(sql1, /DROP TRIGGER IF EXISTS incidents_set_updated_at ON incidents/);
  for (const sql of [sql2, sql3, sql4]) {
    assert.ok(sql.startsWith("--") || sql.trim().length > 0);
  }
  assert.match(runner, /pg_advisory_lock/);
  assert.match(runner, /pg_advisory_unlock/);
  assert.match(runner, /stripTransactionWrapper/);
  assert.match(runner, /await client\.query\("BEGIN"\)/);
  assert.match(runner, /INSERT INTO schema_migrations/);
});

// --- L04-09 ---------------------------------------------------------------

test("L04-09: LocalStorage.list menghormati batas segmen prefix", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-list-"));
  try {
    const storage = createLocalStorage(dir);
    await storage.put("incidents/abc/evidence/ev_01", "a");
    await storage.put("incidents/abcd/evidence/ev_01", "b");
    assert.deepEqual(await storage.list("incidents/abc"), [
      "incidents/abc/evidence/ev_01",
    ]);
    assert.deepEqual(await storage.list("incidents/abc/"), [
      "incidents/abc/evidence/ev_01",
    ]);
    assert.deepEqual(await storage.list("incidents/ab"), []);
    assert.deepEqual(await storage.list("incidents/abc/evidence/ev_01"), [
      "incidents/abc/evidence/ev_01",
    ]);
    assert.deepEqual(await storage.list("incidents/"), [
      "incidents/abc/evidence/ev_01",
      "incidents/abcd/evidence/ev_01",
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// --- L10-9 / L11-3 ---------------------------------------------------------

test("L10-9/L11-3: 500 & kegagalan audit dicatat terstruktur tanpa PII; readiness deep terpisah dari liveness", async () => {
  const logs: string[] = [];
  const origErr = console.error;
  console.error = (line: unknown) => {
    logs.push(String(line));
  };
  try {
    const res = jsonError(
      new Error("gagal email a@b.com 5271048392 token=rahasia123"),
    );
    assert.equal(res.status, 500);
    const logged = logs.join("\n");
    assert.match(logged, /api\.internal_error/);
    assert.equal(logged.includes("5271048392"), false);
    assert.equal(logged.includes("a@b.com"), false);
    assert.equal(logged.includes("rahasia123"), false);

    logs.length = 0;
    const incident = makeTestIncident();
    Object.defineProperty(incident, "auditEvents", {
      get() {
        throw new Error("audit storage rusak");
      },
    });
    const dir = await mkdtemp(path.join(os.tmpdir(), "bela-log-"));
    try {
      const config = makeTestConfig({
        BELA_DATA_DIR: dir,
        BELA_STORAGE_DIR: path.join(dir, "storage"),
        BELA_TOOL_MODE: "fixture",
      });
      const toolRes = await executeTool(
        "rdap.lookup",
        { domain: "toko-style-id.shop" },
        {
          repo: createDemoRepository({ filePath: null }),
          storage: createLocalStorage(path.join(dir, "storage")),
          config,
          now: () => new Date("2026-12-19T12:00:00+07:00"),
          incident,
        },
      );
      assert.equal(toolRes.ok, true);
      assert.match(logs.join("\n"), /tool\.audit_record_failed/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }

    // Liveness tetap 200 cepat; deep readiness menjalankan cek dependency.
    const liveness = await healthGET();
    assert.equal(liveness.status, 200);
    const liveBody = await liveness.json();
    assert.equal(liveBody.status, "ok");
    assert.equal("checks" in liveBody, false);

    const okCheck = await runReadinessCheck({
      repo: { ping: async () => undefined },
      storage: { checkWritable: async () => undefined },
    });
    assert.deepEqual(okCheck, { ok: true, checks: { db: "ok", storage: "ok" } });
    logs.length = 0;
    const badCheck = await runReadinessCheck({
      repo: { ping: async () => { throw new Error("db mati"); } },
      storage: { checkWritable: async () => { throw new Error("disk penuh"); } },
    });
    assert.equal(badCheck.ok, false);
    assert.deepEqual(badCheck.checks, { db: "error", storage: "error" });
    assert.match(logs.join("\n"), /health\.db_failed/);
    assert.match(logs.join("\n"), /health\.storage_failed/);

    const dir2 = await mkdtemp(path.join(os.tmpdir(), "bela-health-"));
    try {
      const demo = createDemoRepository({ filePath: path.join(dir2, "demo-db.json") });
      await demo.ping();
      const store = createLocalStorage(path.join(dir2, "storage"));
      await store.checkWritable?.();
    } finally {
      await rm(dir2, { recursive: true, force: true });
    }
  } finally {
    console.error = origErr;
  }
});

test("L10-9: icons.tsx memakai lucide-react (tidak ada duplikasi createIcon)", async () => {
  const icons = await readFile("src/components/icons.tsx", "utf8");
  assert.match(icons, /from "lucide-react"/);
  assert.equal(icons.includes("createIcon"), false);
  assert.equal(icons.length < 3000, true);
});
