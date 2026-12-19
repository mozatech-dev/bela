import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { makeTestIncident } from "../domain/test-helpers";
import { createDemoRepository } from "./demo-repository";
import { DEFAULT_LAPORAN_SEED } from "./repository";

test("demo repository CRUD, deep clone, persistence reload, outbox file", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-demo-"));
  const filePath = path.join(dir, "demo-db.json");
  try {
    const repo = createDemoRepository({ filePath });
    // Tidak membuat file/dir sampai penulisan pertama.
    assert.equal(existsSync(filePath), false);

    const inc = makeTestIncident({ id: "inc_a", caseId: "inc_a" });
    await repo.createIncident(inc);
    assert.equal(existsSync(filePath), true);

    await assert.rejects(() => repo.createIncident(inc), /sudah ada/);

    const read1 = await repo.getIncident("inc_a");
    assert.ok(read1);
    assert.equal(read1.id, "inc_a");
    // Deep clone: mutasi hasil read tidak memengaruhi store.
    read1.status = "terkirim";
    read1.auditEvents.push({
      id: "aud-9999",
      incidentId: "inc_a",
      actorType: "system",
      actorRef: null,
      eventType: "mutated",
      payload: {},
      createdAt: "2026-12-19T12:00:00+07:00",
    });
    const read2 = await repo.getIncident("inc_a");
    assert.equal(read2?.status, "menunggu");
    assert.equal(read2?.auditEvents.length, 0);

    const saved = makeTestIncident({
      id: "inc_a",
      caseId: "inc_a",
      status: "disetujui",
      subStatus: "siap_dikirim",
    });
    await repo.saveIncident(saved);
    assert.equal((await repo.getIncident("inc_a"))?.status, "disetujui");

    // Reload dari file dengan instance repository baru.
    const repo2 = createDemoRepository({ filePath });
    const reloaded = await repo2.getIncident("inc_a");
    assert.equal(reloaded?.status, "disetujui");
    assert.equal(reloaded?.subStatus, "siap_dikirim");

    // Outbox tersimpan di state + salinan file dataDir/outbox/{messageId}.json
    await repo2.appendOutbox({
      id: "out_1",
      incidentId: "inc_a",
      approvalId: "apr_1",
      to: ["bank-demo@bela.example.invalid"],
      subject: "Subjek demo",
      bodyText: "Isi demo",
      attachments: ["doc_1"],
      messageId: "demo-msg-1@bela.invalid",
      createdAt: "2026-12-19T12:00:00+07:00",
    });
    const outbox = await repo2.listOutbox();
    assert.equal(outbox.length, 1);
    assert.deepEqual(outbox[0].attachments, ["doc_1"]);
    assert.equal((await repo2.getOutbox("out_1"))?.subject, "Subjek demo");
    assert.equal(await repo2.getOutbox("missing"), null);

    const outboxFile = path.join(dir, "outbox", "demo-msg-1@bela.invalid.json");
    assert.equal(existsSync(outboxFile), true);
    const copy = JSON.parse(await readFile(outboxFile, "utf8"));
    assert.equal(copy.messageId, "demo-msg-1@bela.invalid");

    await repo2.deleteIncident("inc_a");
    assert.equal(await repo2.getIncident("inc_a"), null);
    await repo2.deleteIncident("inc_a"); // idempoten
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("demo repository in-memory mode does not write files", async () => {
  const repo = createDemoRepository({ filePath: null });
  const inc = makeTestIncident({ id: "inc_mem", caseId: "inc_mem" });
  await repo.createIncident(inc);
  assert.equal((await repo.getIncident("inc_mem"))?.id, "inc_mem");
  await repo.appendOutbox({
    id: "out_mem",
    incidentId: "inc_mem",
    approvalId: "apr_mem",
    to: ["bank-demo@bela.example.invalid"],
    subject: "s",
    bodyText: "b",
    attachments: [],
    messageId: "demo-mem@bela.invalid",
    createdAt: "2026-12-19T12:00:00+07:00",
  });
  assert.equal((await repo.listOutbox()).length, 1);
});

test("demo repository lists expired incident ids before cutoff", async () => {
  const repo = createDemoRepository({ filePath: null });
  await repo.createIncident(
    makeTestIncident({
      id: "inc_old",
      caseId: "inc_old",
      expiresAt: "2026-12-20T08:00:00+07:00",
    }),
  );
  await repo.createIncident(
    makeTestIncident({
      id: "inc_new",
      caseId: "inc_new",
      expiresAt: "2026-12-20T10:00:00+07:00",
    }),
  );
  const expired = await repo.listExpiredIncidentIds("2026-12-20T09:00:00+07:00");
  assert.deepEqual(expired, ["inc_old"]);
  assert.deepEqual(
    await repo.listExpiredIncidentIds("2026-12-20T07:00:00+07:00"),
    [],
  );
});

test("demo repository laporan search matches masked account and normalized phone", async () => {
  const repo = createDemoRepository({ filePath: null });
  assert.equal(DEFAULT_LAPORAN_SEED.length, 6);

  const accountMatches = await repo.searchLaporan({
    accounts: [
      {
        bank: "Bank Sintetis Nusantara (DEMO)",
        accountNumber: "0000-0000-0001",
      },
    ],
  });
  assert.equal(accountMatches.length, 1);
  assert.equal(accountMatches[0].kind, "account");
  assert.equal(accountMatches[0].accountNumberMasked, "0000••••001");
  assert.equal(accountMatches[0].reportCount, 7);
  assert.equal(accountMatches[0].source, "synthetic_demo_db");
  assert.equal(accountMatches[0].synthetic, true);
  assert.deepEqual(accountMatches[0].categories, [
    "penipuan_belanja_online",
    "transfer_rekening",
  ]);

  // Bank filter salah -> tidak cocok.
  const wrongBank = await repo.searchLaporan({
    accounts: [{ bank: "BCA", accountNumber: "000000000001" }],
  });
  assert.equal(wrongBank.length, 0);

  // Telepon dengan format +62 atau 62 atau spasi dinormalkan.
  for (const phone of [
    "+6280000000001",
    "6280000000001",
    "0800 0000 0001",
  ]) {
    const m = await repo.searchLaporan({ phones: [phone] });
    assert.equal(m.length, 1, `telepon ${phone}`);
    assert.equal(m[0].kind, "phone");
    assert.equal(m[0].phoneMasked, "0800••••001");
    assert.equal(m[0].bank, null);
    assert.equal(m[0].accountNumberMasked, null);
  }

  const none = await repo.searchLaporan({
    accounts: [{ accountNumber: "999999999999" }],
    phones: ["081299999999"],
  });
  assert.deepEqual(none, []);
});

test("demo repository tool cache stores, expires, and ignores wrong tool", async () => {
  let nowMs = Date.parse("2026-12-19T12:00:00+07:00");
  const repo = createDemoRepository({
    filePath: null,
    now: () => new Date(nowMs),
  });
  await repo.setToolCache(
    "k1",
    "rdap.lookup",
    { hello: "world" },
    "2026-12-19T12:01:00+07:00",
  );
  assert.deepEqual(await repo.getToolCache("k1", "rdap.lookup"), {
    hello: "world",
  });
  assert.equal(await repo.getToolCache("k1", "webrisk.lookup"), null);
  assert.equal(await repo.getToolCache("missing", "rdap.lookup"), null);

  nowMs = Date.parse("2026-12-19T12:02:00+07:00");
  assert.equal(await repo.getToolCache("k1", "rdap.lookup"), null);
});
