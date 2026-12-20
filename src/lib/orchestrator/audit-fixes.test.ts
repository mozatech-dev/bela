import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, promises as fs } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { Pool } from "pg";

import { createDemoRepository } from "../db/demo-repository";
import type { BelaRepository } from "../db/repository";
import { PostgresRepository } from "../db/postgres-repository";
import {
  makeTestConfig,
  makeTestIncident,
} from "../domain/test-helpers";
import type { IncidentRecord } from "../domain/types";
import { clearFixtureCache } from "../extraction";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import {
  addEvidence,
  approve,
  buildEnvelope,
  createIncident,
  deleteIncident,
  deliver,
  editFact,
  getIncident,
  renderDrafts,
  revoke,
  runAgent,
  type ServiceDeps,
} from "./service";
import { DomainError } from "./errors";
import { runRetentionSweep } from "./retention";
import {
  startInProcessRetention,
  stopInProcessRetention,
} from "./retention-scheduler";

process.env.BELA_VISION_MODE = "fixture";
process.env.BELA_FIXTURE_CASES_DIR = path.resolve(
  process.cwd(),
  "fixtures",
  "cases",
);
process.env.BELA_REFERENCE_DATE = "2026-12-19";
clearFixtureCache();

const SHOT_01 = path.resolve(
  process.cwd(),
  "fixtures",
  "screenshots",
  "sintetis-01-chat.png",
);

interface Harness {
  dir: string;
  deps: ServiceDeps;
  repo: BelaRepository;
  storage: ObjectStorage;
  clock: { now: () => Date; advance: (ms: number) => void };
}

async function withHarness(fn: (h: Harness) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-audit-"));
  let current = Date.parse("2026-12-19T12:00:00+07:00");
  const clock = {
    now: () => new Date(current),
    advance: (ms: number) => {
      current += ms;
    },
  };
  const storageDir = path.join(dir, "storage");
  const config = makeTestConfig({
    BELA_DATA_DIR: dir,
    BELA_STORAGE_DIR: storageDir,
    BELA_TOOL_MODE: "fixture",
    BELA_DELIVERY_MODE: "sandbox",
    BELA_VISION_MODE: "fixture",
    BELA_FIXTURE_CASES_DIR: path.resolve(process.cwd(), "fixtures", "cases"),
  });
  const repo = createDemoRepository({
    filePath: path.join(dir, "demo-db.json"),
    now: clock.now,
  });
  const storage = createLocalStorage(storageDir);
  const deps: ServiceDeps = { repo, storage, config, now: clock.now };
  try {
    await fn({ dir, deps, repo, storage, clock });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function createCase01(deps: ServiceDeps): Promise<IncidentRecord> {
  const rec = await createIncident(deps, {
    consent: true,
    sessionHash: "a".repeat(64),
    victim: {
      name: "Rina Kartika",
      phone: "0812-0000-0001",
      email: "rina.sintetis@contoh.test",
    },
  });
  const bytes = await readFile(SHOT_01);
  await addEvidence(deps, rec, {
    fileName: "sintetis-01-chat.png",
    mimeType: "image/png",
    buffer: bytes,
  });
  return rec;
}

async function approvedCase01(
  deps: ServiceDeps,
): Promise<IncidentRecord> {
  const rec = await runAgent(deps, await createCase01(deps));
  return approve(deps, rec, {}, { sessionRef: "sesi-audit" });
}

async function readRepo(
  repo: BelaRepository,
  id: string,
): Promise<IncidentRecord> {
  const rec = await repo.getIncident(id);
  assert.ok(rec, `insiden ${id} harus ada di repo`);
  return rec;
}

// ---------------------------------------------------------------------------
// L02-01 — serialisasi per insiden
// ---------------------------------------------------------------------------

test("L02-01 approve bersamaan: satu approval, satu set FINAL (3 dokumen, bukan 6)", async () => {
  await withHarness(async ({ deps, repo, storage }) => {
    const rec = await runAgent(deps, await createCase01(deps));
    const a = clone(rec);
    const b = clone(rec);
    const results = await Promise.all([
      approve(deps, a, {}, { sessionRef: "sesi-c1" }),
      approve(deps, b, {}, { sessionRef: "sesi-c2" }),
    ]);
    assert.ok(results.every((r) => r.status === "disetujui"));
    const saved = await readRepo(repo, rec.id);
    assert.equal(saved.status, "disetujui");
    const gate2 = saved.approvals.filter((x) => x.gate === 2);
    assert.equal(gate2.length, 1);
    const finals = saved.documents.filter((d) => d.watermark === "FINAL");
    assert.equal(finals.length, 3);
    assert.equal(new Set(finals.map((d) => d.id)).size, 3);
    for (const d of finals) {
      assert.ok(await storage.get(d.storageKey), "PDF FINAL tersimpan");
    }
    const allStorage = await storage.list(`incidents/${rec.id}/`);
    for (const d of finals) {
      assert.ok(allStorage.includes(d.storageKey), "hanya PDF FINAL yang disetujui");
    }
    assert.equal(new Set(finals.map((d) => d.storageKey)).size, 3);
  });
});

test("L02-01 deliver bersamaan: satu messageId, satu outbox, satu email/ICS", async () => {
  await withHarness(async ({ deps, repo, dir, storage }) => {
    const approved = await approvedCase01(deps);
    const a = clone(approved);
    const b = clone(approved);
    const results = await Promise.all([
      deliver(deps, a, {}, { sessionRef: "sesi-d1" }),
      deliver(deps, b, {}, { sessionRef: "sesi-d2" }),
    ]);
    assert.ok(results.every((r) => r.status === "terkirim"));
    const saved = await readRepo(repo, approved.id);
    assert.equal(saved.status, "terkirim");
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    const outboxFiles = await fs.readdir(path.join(dir, "outbox"));
    assert.equal(outboxFiles.filter((f) => f.endsWith(".json")).length, 1);
    assert.equal(outbox[0].incidentId, approved.id);
    assert.equal(outbox[0].attachments.length, 3);
    const sent = saved.deliveries.filter((d) => d.status === "sent");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].messageId, outbox[0].messageId);
    assert.equal(saved.followups.length, 1);
    const icsFiles = (await storage.list(`incidents/${approved.id}/`)).filter(
      (k) => k.includes("ics") || k.endsWith(".ics"),
    );
    assert.equal(icsFiles.length, 1);
  });
});

test("L02-01 revoke/editFact vs deliver: lock menentukan urutan, tidak ada kirim setelah dicabut", async () => {
  await withHarness(async ({ deps, repo }) => {
    // Urutan 1: revoke masuk lock lebih dulu -> deliver harus ditolak, tanpa outbox.
    const r1 = await approvedCase01(deps);
    const pRevoke = revoke(deps, clone(r1), { reason: "uji balapan" }, { sessionRef: "s" });
    const pDeliver = deliver(deps, clone(r1), {}, { sessionRef: "s" });
    const settled1 = await Promise.allSettled([pRevoke, pDeliver]);
    assert.equal(settled1[0].status, "fulfilled");
    assert.equal(settled1[1].status, "rejected");
    if (settled1[1].status === "rejected") {
      assert.ok(
        settled1[1].reason instanceof DomainError &&
          settled1[1].reason.code === "ILLEGAL_TRANSITION",
      );
    }
    const saved1 = await readRepo(repo, r1.id);
    assert.equal(saved1.status, "menunggu");
    assert.equal(saved1.documents.filter((d) => d.watermark === "FINAL" && d.status !== "usang").length, 0);
    assert.equal((await repo.listOutbox()).length, 0);
    assert.equal(saved1.deliveries.length, 0);

    // Urutan 2: editFact masuk lock lebih dulu -> approval dicabut, deliver ditolak.
    const r2 = await approvedCase01(deps);
    const pEdit = editFact(
      deps,
      clone(r2),
      "incident.bankTargets[0].bank",
      { value: "BRI" },
      { sessionRef: "s" },
    );
    const pDeliver2 = deliver(deps, clone(r2), {}, { sessionRef: "s" });
    const settled2 = await Promise.allSettled([pEdit, pDeliver2]);
    assert.equal(settled2[0].status, "fulfilled");
    assert.equal(settled2[1].status, "rejected");
    const saved2 = await readRepo(repo, r2.id);
    assert.equal(saved2.status, "menunggu");
    assert.equal((await repo.listOutbox()).filter((m) => m.incidentId === r2.id).length, 0);

    // Urutan 3: deliver masuk lock lebih dulu -> terkirim; revoke ditolak dan tetap konsisten.
    const r3 = await approvedCase01(deps);
    const pDeliver3 = deliver(deps, clone(r3), {}, { sessionRef: "s" });
    const pRevoke3 = revoke(deps, clone(r3), { reason: "terlambat" }, { sessionRef: "s" });
    const settled3 = await Promise.allSettled([pDeliver3, pRevoke3]);
    assert.equal(settled3[0].status, "fulfilled");
    assert.equal(settled3[1].status, "rejected");
    const saved3 = await readRepo(repo, r3.id);
    assert.equal(saved3.status, "terkirim");
    assert.equal(saved3.deliveries.filter((d) => d.status === "sent").length, 1);
    const outbox3 = (await repo.listOutbox()).filter((m) => m.incidentId === r3.id);
    assert.equal(outbox3.length, 1);

    // Urutan 4: deliver dulu lalu editFact -> edit ditolak setelah terkirim.
    const r4 = await approvedCase01(deps);
    const pDeliver4 = deliver(deps, clone(r4), {}, { sessionRef: "s" });
    const pEdit4 = editFact(
      deps,
      clone(r4),
      "incident.bankTargets[0].bank",
      { value: "BRI" },
      { sessionRef: "s" },
    );
    const settled4 = await Promise.allSettled([pDeliver4, pEdit4]);
    assert.equal(settled4[0].status, "fulfilled");
    assert.equal(settled4[1].status, "rejected");
    const saved4 = await readRepo(repo, r4.id);
    assert.equal(saved4.status, "terkirim");
    assert.equal(saved4.deliveries.filter((d) => d.status === "sent").length, 1);
  });
});

test("L02-01 repo demo: withIncidentLock serialisasi dan melepas lock saat error; appendOutbox idempoten", async () => {
  const repo = createDemoRepository({ filePath: null });
  const events: string[] = [];
  const [r1, r2, r3] = await Promise.all([
    repo.withIncidentLock("inc_lock", async () => {
      events.push("a-start");
      await new Promise((r) => setTimeout(r, 15));
      events.push("a-end");
      return 1;
    }),
    repo.withIncidentLock("inc_lock", async () => {
      events.push("b-start");
      throw new Error("boom");
    }).catch((e: unknown) => String(e)),
    repo.withIncidentLock("inc_lock", async () => {
      events.push("c-start");
      events.push("c-end");
      return 3;
    }),
  ]);
  assert.equal(r1, 1);
  assert.match(String(r2), /boom/);
  assert.equal(r3, 3);
  assert.deepEqual(events, [
    "a-start",
    "a-end",
    "b-start",
    "c-start",
    "c-end",
  ]);

  await repo.createIncident(
    makeTestIncident({ id: "inc_outbox", caseId: "inc_outbox" }),
  );
  await repo.setToolCache(
    "cache_k",
    "rdap.lookup",
    { x: 1 },
    "2099-01-01T00:00:00.000Z",
    "inc_outbox",
  );
  await repo.appendOutbox({
    id: "out_1",
    incidentId: "inc_outbox",
    approvalId: "apr_1",
    to: ["bank@bela.example.invalid"],
    subject: "s",
    bodyText: "b",
    attachments: ["doc_1"],
    messageId: "msg-1@bela.invalid",
    createdAt: "2026-12-19T12:00:00.000Z",
  });
  // Duplikat id / messageId / (insiden, approval) tidak menambah baris.
  await repo.appendOutbox({
    id: "out_2",
    incidentId: "inc_outbox",
    approvalId: "apr_1",
    to: ["bank@bela.example.invalid"],
    subject: "s2",
    bodyText: "b2",
    attachments: [],
    messageId: "msg-2@bela.invalid",
    createdAt: "2026-12-19T12:01:00.000Z",
  });
  assert.equal((await repo.listOutbox()).length, 1);
});

test("L02-01 repo Postgres: advisory lock per insiden dipakai dan dilepas, error tetap unlock", async () => {
  const calls: string[] = [];
  let releases = 0;
  const fakeClient = {
    query: async (text: string) => {
      calls.push(text.replace(/\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    },
    release: () => {
      releases += 1;
    },
  };
  const fakePool = {
    connect: async () => fakeClient,
    query: async () => ({ rows: [], rowCount: 0 }),
  };
  const repo = new PostgresRepository({
    connectionString: "",
    pool: fakePool as unknown as Pool,
  });
  const events: string[] = [];
  const [a, b] = await Promise.all([
    repo.withIncidentLock("inc_pg", async () => {
      events.push("1-start");
      await new Promise((r) => setTimeout(r, 10));
      events.push("1-end");
      return "one";
    }),
    repo
      .withIncidentLock("inc_pg", async () => {
        events.push("2-start");
        throw new Error("fail");
      })
      .catch((e: unknown) => String(e)),
  ]);
  assert.equal(a, "one");
  assert.match(String(b), /fail/);
  assert.deepEqual(events, ["1-start", "1-end", "2-start"]);
  assert.equal(calls.filter((q) => q.startsWith("SELECT pg_advisory_lock")).length, 2);
  assert.equal(calls.filter((q) => q.startsWith("SELECT pg_advisory_unlock")).length, 2);
  assert.equal(releases, 2);
});

// ---------------------------------------------------------------------------
// L02-02 — routePlan & dokumen dibangun ulang
// ---------------------------------------------------------------------------

test("L02-02 edit bank BCA→BRI membangun ulang routePlan + DRAFT BRI, dokumen BCA usang, approve konsisten", async () => {
  await withHarness(async ({ deps, repo }) => {
    const ran = await runAgent(deps, await createCase01(deps));
    assert.equal(ran.routePlan.length, 3);
    const bcaDocs = ran.documents.filter(
      (d) => d.watermark === "DRAFT" && d.status === "siap",
    );
    assert.equal(bcaDocs.length, 3);
    assert.ok(bcaDocs.some((d) => d.judul.includes("BCA")));

    const edited = await editFact(
      deps,
      ran,
      "incident.bankTargets[0].bank",
      { value: "BRI" },
      { sessionRef: "sesi-bri" },
    );
    assert.equal(edited.routePlan.length, 3);
    assert.ok(
      edited.routePlan.some(
        (i) => i.docType === "form_iasc" && i.judul.includes("BRI"),
      ),
    );
    assert.ok(
      edited.routePlan.some(
        (i) => i.docType === "surat_bank" && i.judul === "Surat Pengaduan Bank — BRI",
      ),
    );
    const saved = await readRepo(repo, edited.id);
    const active = saved.documents.filter(
      (d) => d.watermark === "DRAFT" && d.status === "siap",
    );
    assert.equal(active.length, 3);
    assert.ok(
      active.some(
        (d) => d.docType === "form_iasc" && d.judul.includes("Rekening BRI"),
      ),
    );
    assert.ok(
      active.some(
        (d) => d.docType === "surat_bank" && d.judul === "Surat Pengaduan Bank — BRI",
      ),
    );
    assert.ok(
      active.some(
        (d) => d.docType === "aduan_cekrekening" && d.judul === "Aduan CekRekening",
      ),
    );
    // Tidak ada DRAFT aktif yang masih berjudul BCA; DRAFT BCA lama berstatus usang.
    assert.ok(active.every((d) => !d.judul.includes("BCA")));
    const oldBca = saved.documents.filter(
      (d) => d.watermark === "DRAFT" && d.judul.includes("BCA"),
    );
    assert.equal(oldBca.length, 2);
    assert.ok(oldBca.every((d) => d.status === "usang"));
    const formBri = active.find((d) => d.docType === "form_iasc");
    assert.ok(formBri);
    assert.ok(
      JSON.stringify([formBri.ringkasanTigaPoin, formBri.teksWhatsapp]).includes("BRI"),
      "ringkasan/teks WhatsApp mengikuti target BRI",
    );

    const approved = await approve(deps, edited, {}, { sessionRef: "sesi-bri" });
    assert.equal(approved.status, "disetujui");
    const finals = approved.documents.filter(
      (d) => d.watermark === "FINAL" && d.status === "final",
    );
    assert.equal(finals.length, 3);
    assert.ok(finals.some((d) => d.docType === "form_iasc" && d.judul.includes("BRI")));
    assert.ok(finals.some((d) => d.judul === "Surat Pengaduan Bank — BRI"));
    assert.ok(finals.every((d) => !d.judul.includes("BCA")));
    const env = buildEnvelope(approved, deps);
    assert.equal(env.dokumen.filter((d) => d.status === "final").length, 3);
  });
});

test("L02-02 tambah rekening kedua di Gerbang 1 menghasilkan 5 DRAFT lalu 5 FINAL yang benar", async () => {
  await withHarness(async ({ deps, repo, storage }) => {
    const ran = await runAgent(deps, await createCase01(deps));
    const twoTargets = [
      { bank: "BCA", accountNumber: "5271048392", accountHolder: "Budi Santoso" },
      { bank: "BRI", accountNumber: "3170098765", accountHolder: "Siti Aminah" },
    ];
    const edited = await editFact(
      deps,
      ran,
      "incident.bankTargets",
      { value: twoTargets },
      { sessionRef: "sesi-2rek" },
    );
    assert.equal(edited.routePlan.length, 5);
    const saved = await readRepo(repo, edited.id);
    const active = saved.documents.filter(
      (d) => d.watermark === "DRAFT" && d.status === "siap",
    );
    assert.equal(active.length, 5);
    assert.equal(active.filter((d) => d.docType === "form_iasc").length, 2);
    assert.equal(active.filter((d) => d.docType === "surat_bank").length, 2);
    assert.equal(active.filter((d) => d.docType === "aduan_cekrekening").length, 1);
    const titles = active.map((d) => d.judul).sort();
    assert.deepEqual(titles, [
      "Aduan CekRekening",
      "Form IASC — Rekening BCA 5271••••392",
      "Form IASC — Rekening BRI 3170••••765",
      "Surat Pengaduan Bank — BCA",
      "Surat Pengaduan Bank — BRI",
    ].sort());
    assert.equal(
      active.filter((d) => d.judul.includes("BCA")).length,
      2,
      "tidak menghapus DRAFT BCA yang masih relevan saat merender rekening BRI",
    );

    const approved = await approve(deps, edited, {}, { sessionRef: "sesi-2rek" });
    assert.equal(approved.status, "disetujui");
    const finals = approved.documents.filter(
      (d) => d.watermark === "FINAL" && d.status === "final",
    );
    assert.equal(finals.length, 5);
    assert.equal(approved.approvals.at(-1)?.documentHashes.length, 5);
    for (const d of finals) {
      assert.ok(await storage.get(d.storageKey));
    }
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-2rek" });
    assert.equal(delivered.status, "terkirim");
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].attachments.length, 5);
  });
});

test("L02-02 approve menolak routePlan basi; renderDrafts menyinkronkan lalu approve berhasil", async () => {
  await withHarness(async ({ deps, repo }) => {
    const ran = await runAgent(deps, await createCase01(deps));
    const saved = await readRepo(repo, ran.id);
    // Simulasikan data lama/race: bankTargets berubah tanpa rebuild routePlan.
    const targets = saved.reportDraft.incident.bankTargets.value;
    assert.ok(Array.isArray(targets));
    targets[0] = { ...targets[0], bank: "BRI" };
    await repo.saveIncident(saved);

    await assert.rejects(
      () => approve(deps, clone(saved), {}, { sessionRef: "sesi-basi" }),
      (err: unknown) => {
        if (!(err instanceof DomainError) || err.code !== "GATE1_NOT_PASSED") {
          return false;
        }
        const details = err.details as
          | { blockers?: string[] }
          | undefined;
        return Boolean(details?.blockers?.includes("route_plan_tidak_sinkron"));
      },
    );
    const still = await readRepo(repo, ran.id);
    assert.equal(still.status, "menunggu");
    assert.equal(still.approvals.filter((a) => a.gate === 2).length, 0);

    const synced = await renderDrafts(deps, clone(still));
    assert.ok(synced.routePlan.some((i) => i.judul.includes("BRI")));
    const approved = await approve(deps, synced, {}, { sessionRef: "sesi-basi" });
    assert.equal(approved.status, "disetujui");
    assert.ok(
      approved.documents.some(
        (d) => d.watermark === "FINAL" && d.judul.includes("BRI"),
      ),
    );
  });
});

test("L02-02 upload awal case-05 (2 rekening) tetap menghasilkan 5 dokumen", async () => {
  await withHarness(async ({ deps, repo }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "c".repeat(64),
      victim: {
        name: "Rina Kartika",
        phone: "0812-0000-0001",
        email: "rina.sintetis@contoh.test",
      },
    });
    const files = [
      "sintetis-05-chat-a.png",
      "sintetis-05-chat-b.png",
      "sintetis-05-bukti-transfer.png",
    ];
    for (const fileName of files) {
      const bytes = await readFile(
        path.resolve(process.cwd(), "fixtures", "screenshots", fileName),
      );
      await addEvidence(deps, rec, {
        fileName,
        mimeType: "image/png",
        buffer: bytes,
      });
    }
    const ran = await runAgent(deps, rec);
    assert.equal(ran.status, "menunggu");
    assert.equal(ran.routePlan.length, 5);
    const targets = ran.reportDraft.incident.bankTargets.value;
    assert.ok(Array.isArray(targets));
    assert.equal(targets.length, 2);
    const saved = await readRepo(repo, rec.id);
    const active = saved.documents.filter(
      (d) => d.watermark === "DRAFT" && d.status === "siap",
    );
    assert.equal(active.length, 5);
    assert.equal(active.filter((d) => d.docType === "form_iasc").length, 2);
    assert.equal(active.filter((d) => d.docType === "surat_bank").length, 2);
    assert.equal(active.filter((d) => d.docType === "aduan_cekrekening").length, 1);
    assert.ok(active.some((d) => d.judul.includes("BCA")));
    assert.ok(active.some((d) => d.judul.includes("BRI")));
  });
});

// ---------------------------------------------------------------------------
// L04-02 — retensi & hapus membersihkan outbox + tool_cache + storage + DB
// ---------------------------------------------------------------------------

test("L04-02 purgeExpired menghapus outbox (state+file), tool_cache, storage, dan insiden", async () => {
  await withHarness(async ({ deps, repo, storage, dir, clock }) => {
    const approved = await approvedCase01(deps);
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-p" });
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    const outboxFile = path.join(
      dir,
      "outbox",
      `${outbox[0].messageId.replace(/[^a-zA-Z0-9._@-]/g, "_")}.json`,
    );
    assert.equal(existsSync(outboxFile), true);
    await repo.setToolCache(
      "cache_inc",
      "rdap.lookup",
      { incident: delivered.id, target: "5271048392" },
      new Date(clock.now().getTime() + 60 * 60 * 1000).toISOString(),
      delivered.id,
    );
    await repo.setToolCache(
      "cache_other_alive",
      "rdap.lookup",
      { keep: true },
      new Date(clock.now().getTime() + 72 * 60 * 60 * 1000).toISOString(),
      "inc_lain",
    );
    await repo.setToolCache(
      "cache_expired",
      "webrisk.lookup",
      { old: true },
      new Date(clock.now().getTime() - 60 * 1000).toISOString(),
      null,
    );

    clock.advance(25 * 60 * 60 * 1000);
    const sweep = await runRetentionSweep({
      repo,
      storage,
      now: clock.now,
    });
    // cache_inc sudah ikut dihapus bersama insiden; sweep global menghapus cache_expired.
    assert.deepEqual(sweep, { incidents: 1, cacheEntries: 1 });

    assert.equal(await repo.getIncident(delivered.id), null);
    assert.deepEqual(await storage.list(`incidents/${delivered.id}/`), []);
    assert.equal((await repo.listOutbox()).length, 0);
    assert.equal(existsSync(outboxFile), false);
    assert.equal(
      await repo.getToolCache("cache_inc", "rdap.lookup"),
      null,
    );
    assert.equal(
      await repo.getToolCache("cache_expired", "webrisk.lookup"),
      null,
    );
    assert.deepEqual(
      await repo.getToolCache("cache_other_alive", "rdap.lookup"),
      { keep: true },
    );
    const rawState = JSON.parse(
      await readFile(path.join(dir, "demo-db.json"), "utf8"),
    ) as { outbox: unknown[]; toolCache: Record<string, unknown>; incidents: Record<string, unknown> };
    assert.equal(rawState.outbox.length, 0);
    assert.equal(rawState.incidents[delivered.id], undefined);
    assert.equal(rawState.toolCache.cache_inc, undefined);
    assert.equal(rawState.toolCache.cache_expired, undefined);
  });
});

test("L04-02 deleteIncident menghapus outbox (state+file), tool_cache, storage", async () => {
  await withHarness(async ({ deps, repo, storage, dir }) => {
    const approved = await approvedCase01(deps);
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-del" });
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    const outboxFile = path.join(
      dir,
      "outbox",
      `${outbox[0].messageId.replace(/[^a-zA-Z0-9._@-]/g, "_")}.json`,
    );
    assert.equal(existsSync(outboxFile), true);
    await repo.setToolCache(
      "cache_del",
      "rdap.lookup",
      { incident: delivered.id },
      new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      delivered.id,
    );
    await deleteIncident(deps, delivered);
    assert.equal(await repo.getIncident(delivered.id), null);
    assert.equal((await repo.listOutbox()).length, 0);
    assert.equal(existsSync(outboxFile), false);
    assert.equal(await repo.getToolCache("cache_del", "rdap.lookup"), null);
    assert.deepEqual(await storage.list(`incidents/${delivered.id}/`), []);
  });
});

test("L04-02 GET setelah kedaluwarsa juga membersihkan outbox + tool_cache", async () => {
  await withHarness(async ({ deps, repo, storage, dir, clock }) => {
    const approved = await approvedCase01(deps);
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-get" });
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    await repo.setToolCache(
      "cache_exp_get",
      "rdap.lookup",
      { incident: delivered.id },
      new Date(clock.now().getTime() + 60 * 60 * 1000).toISOString(),
      delivered.id,
    );
    clock.advance(25 * 60 * 60 * 1000);
    await assert.rejects(
      () => getIncident(deps, delivered.id),
      (err: unknown) =>
        err instanceof DomainError && err.code === "INCIDENT_EXPIRED",
    );
    assert.equal((await repo.listOutbox()).length, 0);
    assert.equal(await repo.getToolCache("cache_exp_get", "rdap.lookup"), null);
    assert.deepEqual(await storage.list(`incidents/${delivered.id}/`), []);
    const outboxDir = path.join(dir, "outbox");
    const remaining = existsSync(outboxDir)
      ? (await fs.readdir(outboxDir)).filter((f) => f.endsWith(".json"))
      : [];
    assert.equal(remaining.length, 0);
  });
});

test("L04-02 repo Postgres deleteIncident menghapus outbox + tool_cache + insiden dalam satu transaksi", async () => {
  const calls: string[] = [];
  let released = 0;
  const fakeClient = {
    query: async (text: string) => {
      calls.push(text.replace(/\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    },
    release: () => {
      released += 1;
    },
  };
  const fakePool = {
    connect: async () => fakeClient,
    query: async () => ({ rows: [], rowCount: 0 }),
  };
  const repo = new PostgresRepository({
    connectionString: "",
    pool: fakePool as unknown as Pool,
  });
  await repo.deleteIncident("inc_pg_del");
  assert.equal(calls[0], "BEGIN");
  assert.ok(calls.some((q) => q.startsWith("DELETE FROM outbox_messages")));
  assert.ok(calls.some((q) => q.startsWith("DELETE FROM tool_cache")));
  assert.ok(calls.some((q) => q.startsWith("DELETE FROM incidents")));
  assert.equal(calls[calls.length - 1], "COMMIT");
  assert.equal(released, 1);
});

test("L04-02 penjadwal retensi in-process aktif, singleton, dan dapat dihentikan", async () => {
  stopInProcessRetention();
  let calls = 0;
  let timer: NodeJS.Timeout | null = null;
  try {
    timer = startInProcessRetention({
      intervalMs: 60_000,
      runImmediately: true,
      sweep: async () => {
        calls += 1;
      },
    });
    assert.ok(timer);
    const again = startInProcessRetention({
      intervalMs: 60_000,
      runImmediately: false,
      sweep: async () => {
        calls += 100;
      },
    });
    assert.equal(again, timer);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(calls, 1);
  } finally {
    stopInProcessRetention();
  }
  // Setelah dihentikan, start berikutnya membuat timer baru.
  const fresh = startInProcessRetention({
    intervalMs: 60_000,
    runImmediately: false,
    sweep: async () => undefined,
  });
  assert.ok(fresh);
  assert.notEqual(fresh, timer);
  stopInProcessRetention();
});
