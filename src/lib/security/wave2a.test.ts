import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { Pool } from "pg";

import nextConfig from "../../../next.config";
import { hashSessionToken } from "../api/http";
import { createDemoRepository } from "../db/demo-repository";
import type { BelaRepository } from "../db/repository";
import { PostgresRepository } from "../db/postgres-repository";
import {
  makeTestConfig,
  makeTestIncident,
} from "../domain/test-helpers";
import type { IncidentRecord } from "../domain/types";
import { clearFixtureCache } from "../extraction";
import {
  addEvidence,
  answerQuestions,
  approve,
  buildEnvelope,
  createIncident,
  deliver,
  editFact,
  runAgent,
  type ServiceDeps,
} from "../orchestrator/service";
import { DomainError } from "../orchestrator/errors";
import { redactAuditPayload, redactForAudit } from "./redact";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import { executeTool } from "../tools";
import {
  MAX_MULTIPART_BODY_BYTES,
  readMultipartFormLimited,
} from "./upload";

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
const SHOT_02 = path.resolve(
  process.cwd(),
  "fixtures",
  "screenshots",
  "sintetis-02-bukti-kurang.png",
);

interface Harness {
  dir: string;
  deps: ServiceDeps;
  repo: BelaRepository;
  storage: ObjectStorage;
  config: ReturnType<typeof makeTestConfig>;
}

async function withHarness(fn: (h: Harness) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-wave2a-"));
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
  });
  const repo = createDemoRepository({
    filePath: path.join(dir, "demo-db.json"),
    now: clock.now,
  });
  const storage = createLocalStorage(storageDir);
  const deps: ServiceDeps = { repo, storage, config, now: clock.now };
  try {
    await fn({ dir, deps, repo, storage, config });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function createCase01(
  deps: ServiceDeps,
  token?: string,
): Promise<IncidentRecord> {
  const sessionHash = token
    ? hashSessionToken(token)
    : "a".repeat(64);
  const rec = await createIncident(deps, {
    consent: true,
    sessionHash,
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

async function repoRecord(
  repo: BelaRepository,
  id: string,
): Promise<IncidentRecord> {
  const rec = await repo.getIncident(id);
  assert.ok(rec);
  return rec;
}

// --- L04-04 / J-07 / SEC-10 ------------------------------------------------

test("L04-04/J-07: audit & toolCalls teredaksi (tanpa PII, rawText, dataSnapshot, newValue, storageKey)", async () => {
  await withHarness(async ({ deps, repo }) => {
    const token = "d".repeat(64);
    const rec = await createCase01(deps, token);
    const ran = await runAgent(deps, rec);
    const edited = await editFact(
      deps,
      ran,
      "victim.phone",
      { value: "081299998888" },
      { sessionRef: "sesi-redaksi" },
    );
    assert.equal(edited.reportDraft.victim.phone.value, "081299998888");

    const saved = await repoRecord(repo, rec.id);
    const persistedJson = JSON.stringify({
      auditEvents: saved.auditEvents,
      toolCalls: saved.toolCalls,
    });
    for (const raw of [
      "Rina Kartika",
      "0812-0000-0001",
      "5271048392",
      "Budi Santoso",
      "rina.sintetis@contoh.test",
      "081299998888",
    ]) {
      assert.equal(
        persistedJson.includes(`"${raw}"`),
        false,
        `nilai mentah ${raw} tidak boleh tersimpan di audit/toolCalls`,
      );
    }
    for (const tc of saved.toolCalls) {
      const s = JSON.stringify(tc);
      assert.equal(s.includes("storageKey"), false, `storageKey bocor di ${tc.tool}`);
      assert.equal(s.includes("dataSnapshot"), false, `dataSnapshot bocor di ${tc.tool}`);
      if (tc.tool === "vision.extract" && tc.output) {
        const out = tc.output as { rawText?: string; fields?: unknown[] };
        assert.match(String(out.rawText), /teks mentah dihapus/);
        assert.ok(Array.isArray(out.fields));
      }
      if (tc.tool === "smtp.send") {
        assert.equal(s.includes("Rina Kartika"), false);
      }
    }
    const factEvent = saved.auditEvents.find((e) => e.eventType === "fact.corrected");
    assert.ok(factEvent);
    assert.equal("newValue" in factEvent.payload, false);
    assert.equal(
      String(factEvent.payload.newValueSummary).includes("081299998888"),
      false,
    );

    // Sanitasi defensif fungsi ekspor untuk data lama yang terlanjur mentah.
    const legacyEvent = redactAuditPayload({
      path: "incident.bankTargets[0].accountNumber",
      newValue: "5271048392",
      newValueSummary: "5271048392",
      rawText: "Rina Kartika 0812-0000-0001",
    });
    const legacyText = JSON.stringify(legacyEvent);
    assert.equal(legacyText.includes("5271048392"), false);
    assert.equal(legacyText.includes("Rina Kartika"), false);
    assert.equal("newValue" in legacyEvent, false);
    assert.match(String(legacyEvent.rawText), /teks mentah dihapus/);
    const legacyTool = redactForAudit({
      dataSnapshot: { victim: { name: "Rina Kartika" } },
      storageKey: "incidents/x/doc.pdf",
      output: { storageKey: "incidents/x/doc.pdf", documentId: "doc_1" },
    });
    assert.equal(JSON.stringify(legacyTool).includes("5271048392"), false);
    assert.equal(JSON.stringify(legacyTool).includes("dataSnapshot"), false);
    assert.equal(JSON.stringify(legacyTool).includes("storageKey"), false);
  });
});

// --- L04-05 ---------------------------------------------------------------

test("L04-05: penolakan transisi/aksi dan kegagalan tool tercatat di audit", async () => {
  await withHarness(async ({ deps, repo, storage, config }) => {
    const rec = await createCase01(deps);
    const before = (await repoRecord(repo, rec.id)).auditEvents.length;
    await assert.rejects(
      () => deliver(deps, rec, {}, { sessionRef: "sesi-tolak" }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
    const afterReject = await repoRecord(repo, rec.id);
    assert.ok(afterReject.auditEvents.length > before);
    const denied = afterReject.auditEvents.find(
      (e) => e.eventType === "deliver.denied",
    );
    assert.ok(denied, "event deliver.denied harus ada");
    assert.equal(denied.payload.errorCode, "ILLEGAL_TRANSITION");
    assert.equal(denied.payload.action, "deliver");
    assert.equal(denied.actorRef, "sesi-tolak");

    // Tool error (input invalid) -> tool.failed tercatat tanpa melempar.
    const res = await executeTool(
      "rdap.lookup",
      { domain: "bukan domain valid" },
      { repo, storage, config, now: deps.now, incident: afterReject },
    );
    assert.equal(res.ok, false);
    const toolFailed = afterReject.auditEvents.find(
      (e) => e.eventType === "tool.failed",
    );
    assert.ok(toolFailed);
    assert.equal(toolFailed.payload.tool, "rdap.lookup");
    assert.equal(toolFailed.payload.errorCode, "invalid_input");
    await repo.saveIncident(afterReject);
    const persisted = await repoRecord(repo, rec.id);
    assert.ok(persisted.auditEvents.some((e) => e.eventType === "tool.failed"));

    // Guard Gate 1 approve juga tercatat.
    const rec2 = await createIncident(deps, {
      consent: true,
      sessionHash: "b".repeat(64),
    });
    await addEvidence(deps, rec2, {
      fileName: "sintetis-02-bukti-kurang.png",
      mimeType: "image/png",
      buffer: await readFile(SHOT_02),
    });
    const ran2 = await runAgent(deps, rec2);
    await assert.rejects(
      () => approve(deps, ran2, {}, { sessionRef: "sesi-g1" }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "GATE1_NOT_PASSED",
    );
    const saved2 = await repoRecord(repo, rec2.id);
    const approveDenied = saved2.auditEvents.find(
      (e) => e.eventType === "approve.denied",
    );
    assert.ok(approveDenied);
    assert.equal(approveDenied.payload.errorCode, "GATE1_NOT_PASSED");
  });
});

// --- L04-06 ---------------------------------------------------------------

test("L04-06: mirror Postgres inkremental/append-only, tanpa delete massal dan tanpa menelan error", async () => {
  const queries: string[] = [];
  let failOnAudit = false;
  const fakeClient = {
    query: async (text: string) => {
      queries.push(text.replace(/\s+/g, " ").trim());
      if (failOnAudit && text.includes("INSERT INTO audit_events")) {
        throw new Error("mirror gagal");
      }
      return {
        rows: [],
        rowCount: text.trim().toUpperCase().startsWith("UPDATE INCIDENTS") ? 1 : 0,
      };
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
  const rec = makeTestIncident({
    id: "inc_mirror_test",
    caseId: "inc_mirror_test",
    approvals: [
      {
        id: "apr_mirror_1",
        gate: 2,
        actorSession: "sesi-mirror",
        documentHashes: [{ dokumenId: "doc_mirror", version: 1, sha256: "abc" }],
        factsSnapshotHash: "hash",
        createdAt: "2026-12-19T12:00:00+07:00",
        revokedAt: null,
        revokeReason: null,
      },
    ],
    deliveries: [
      {
        id: "del_mirror_1",
        approvalId: "apr_mirror_1",
        channel: "smtp_bank",
        toAddresses: ["bank@bela.example.invalid"],
        subject: "s",
        documentIds: ["doc_mirror"],
        idempotencyKey: "inc_mirror_test:apr_mirror_1:smtp_bank",
        status: "sent",
        messageId: "msg-1@bela.invalid",
        attempt: 1,
        sentAt: "2026-12-19T12:05:00+07:00",
      },
    ],
    auditEvents: [
      {
        id: "aud-0001",
        incidentId: "inc_mirror_test",
        actorType: "system",
        actorRef: null,
        eventType: "incident.created",
        payload: {},
        createdAt: "2026-12-19T12:00:00+07:00",
      },
    ],
  });
  await repo.saveIncident(rec);
  for (const forbidden of [
    "DELETE FROM audit_events",
    "DELETE FROM approvals",
    "DELETE FROM deliveries",
    "DELETE FROM documents",
    "SAVEPOINT",
    "ROLLBACK TO SAVEPOINT",
  ]) {
    assert.equal(
      queries.some((q) => q.includes(forbidden)),
      false,
      `tidak boleh ada ${forbidden}`,
    );
  }
  assert.ok(
    queries.some(
      (q) => q.includes("INSERT INTO audit_events") && q.includes("ON CONFLICT DO NOTHING"),
    ),
  );
  assert.ok(
    queries.some(
      (q) =>
        q.includes("INSERT INTO approvals") &&
        q.includes("ON CONFLICT (id) DO UPDATE"),
    ),
  );
  queries.length = 0;
  failOnAudit = true;
  await assert.rejects(() => repo.saveIncident(rec), /mirror gagal/);
  assert.ok(queries.includes("ROLLBACK"));
});

// --- L04-07 / SEC-06 --------------------------------------------------------

test("L04-07: magic bytes sniff menolak MIME palsu 415 dan teks valid tetap diterima", async () => {
  await withHarness(async ({ deps, storage }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "e".repeat(64),
    });
    await assert.rejects(
      () =>
        addEvidence(deps, rec, {
          fileName: "evil.png",
          mimeType: "image/png",
          buffer: Buffer.from("<html><script>alert(1)</script></html>"),
        }),
      (err: unknown) =>
        err instanceof DomainError &&
        err.code === "UNSUPPORTED_FILE_TYPE" &&
        err.httpStatus === 415,
    );
    const pngBytes = await readFile(SHOT_01);
    await assert.rejects(
      () =>
        addEvidence(deps, rec, {
          fileName: "fake.jpg",
          mimeType: "image/jpeg",
          buffer: pngBytes, // PNG dideklarasikan JPEG
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "UNSUPPORTED_FILE_TYPE",
    );
    assert.deepEqual(await storage.list(`incidents/${rec.id}/`), []);

    // PDF dan teks valid diterima.
    await addEvidence(deps, rec, {
      fileName: "mutasi.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\nsintetis\n"),
      kind: "mutasi",
    });
    await addEvidence(deps, rec, {
      fileName: "tautan.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("https://contoh.test/toko\n"),
      kind: "tautan",
    });
    assert.equal(rec.evidences.length, 2);
  });
});

test("L04-07/SEC-06: batas total 20 termasuk KTP; byte KTP tidak disimpan di storage/API", async () => {
  await withHarness(async ({ deps, storage }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "f".repeat(64),
    });
    const png = await readFile(SHOT_01);
    for (let i = 0; i < 19; i += 1) {
      await addEvidence(deps, rec, {
        fileName: `bukti-${i}.png`,
        mimeType: "image/png",
        buffer: Buffer.concat([png, Buffer.from(`var-${i}`)]),
      });
    }
    const marker = Buffer.from("KTP-RAHASIA-MARKER");
    const ktpBytes = Buffer.concat([png, marker]);
    await addEvidence(deps, rec, {
      fileName: "ktp-sintetis.png",
      mimeType: "image/png",
      buffer: ktpBytes,
      kind: "ktp",
    });
    assert.equal(rec.evidences.length, 20);
    const ktp = rec.evidences.find((e) => e.kind === "ktp");
    assert.ok(ktp);
    assert.equal(await storage.get(ktp.storageKey), null);
    const keys = await storage.list(`incidents/${rec.id}/`);
    assert.equal(keys.some((k) => k.includes("evidence/ev_20")), false);
    // Marker tidak ada di API/envelope maupun storage.
    assert.equal(JSON.stringify(buildEnvelope(rec, deps)).includes("KTP-RAHASIA-MARKER"), false);
    for (const key of keys) {
      const bytes = await storage.get(key);
      assert.equal(bytes?.includes(marker) ?? false, false);
    }
    // Bukti ke-21 (KTP sekalipun) ditolak.
    await assert.rejects(
      () =>
        addEvidence(deps, rec, {
          fileName: "ktp-21.png",
          mimeType: "image/png",
          buffer: Buffer.concat([png, Buffer.from("ktp-21")]),
          kind: "ktp",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "UPLOAD_LIMIT_REACHED",
    );
  });
});

test("L04-07: body multipart dibatasi sebelum/saat dibaca", async () => {
  const tooLong = new Request("http://x/api/up", {
    method: "POST",
    headers: {
      "content-type": "multipart/form-data; boundary=x",
      "content-length": String(MAX_MULTIPART_BODY_BYTES + 1),
    },
    body: "--x--\r\n",
  });
  await assert.rejects(
    () => readMultipartFormLimited(tooLong),
    (err: unknown) =>
      err instanceof DomainError && err.code === "UPLOAD_TOO_LARGE",
  );
  const notMultipart = new Request("http://x/api/up", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  await assert.rejects(
    () => readMultipartFormLimited(notMultipart),
    (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
  );
});

// --- L16-02 ---------------------------------------------------------------

test("L16-02: jawaban penolakan dinormalisasi jadi skip; nilai invalid tidak pernah dikonfirmasi", async () => {
  await withHarness(async ({ deps, repo }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "1".repeat(64),
    });
    await addEvidence(deps, rec, {
      fileName: "sintetis-02-bukti-kurang.png",
      mimeType: "image/png",
      buffer: await readFile(SHOT_02),
    });
    const ran = await runAgent(deps, rec);
    const open = ran.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    const phoneQ = open.find((q) => q.field === "victim.phone");
    assert.ok(phoneQ, "case-02 harus mempertanyakan victim.phone");

    // "abc" bukan penolakan -> ditolak validasi, bukan fakta terkonfirmasi.
    await assert.rejects(
      () =>
        answerQuestions(
          deps,
          ran,
          [{ questionId: phoneQ.id, value: "abc" }],
          { sessionRef: "sesi-panik" },
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "VALIDATION_ERROR",
    );
    const afterInvalid = await repoRecord(repo, rec.id);
    const stillQuestion = afterInvalid.questions.find((q) => q.id === phoneQ.id);
    assert.equal(stillQuestion?.status, "terbuka");
    assert.equal(afterInvalid.reportDraft.victim.phone.value, null);

    // Variasi penolakan dengan tanda baca -> dilewati, bukan dikonfirmasi.
    const skipped = await answerQuestions(
      deps,
      afterInvalid,
      [{ questionId: phoneQ.id, value: "tidak tahu." }],
      { sessionRef: "sesi-panik" },
    );
    const q = skipped.questions.find((x) => x.id === phoneQ.id);
    assert.equal(q?.status, "dilewati");
    assert.equal(q?.jawaban, null);
    assert.equal(skipped.reportDraft.victim.phone.value, null);
    assert.notEqual(skipped.reportDraft.victim.phone.verification, "terkonfirmasi");
    assert.notEqual(skipped.reportDraft.victim.phone.verification, "dikoreksi");

    // Edit langsung dengan nilai mustahil/markup/format salah ditolak.
    const ran1 = await runAgent(deps, await createCase01(deps));
    const invalidEdits: Array<[string, unknown]> = [
      ["victim.phone", "abc"],
      ["victim.phone", "123"],
      ["victim.email", "bukan-email"],
      ["victim.name", "<script>alert(1)</script>"],
      ["victim.name", "x".repeat(150)],
      ["incident.occurredAt", "9999-12-31"],
      ["incident.occurredAt", "2026-02-30"],
      ["incident.lossAmount", 0],
      ["incident.lossAmount", -5],
      ["incident.lossAmount", 1e308],
      ["incident.bankTargets", [{ bank: "<script>x</script>", accountNumber: "123", accountHolder: "tidak tahu." }]],
      ["incident.bankTargets[0].bank", "tidak tahu."],
      ["incident.bankTargets[0].accountNumber", "123"],
    ];
    for (const [fieldPath, value] of invalidEdits) {
      await assert.rejects(
        () => editFact(deps, ran1, fieldPath, { value }),
        (err: unknown) =>
          err instanceof DomainError && err.code === "VALIDATION_ERROR",
        `edit ${fieldPath} = ${JSON.stringify(value)} harus ditolak`,
      );
    }
    const stillValid = await repoRecord(repo, ran1.id);
    assert.equal(stillValid.reportDraft.victim.phone.value, "0812-0000-0001");
    assert.equal(stillValid.reportDraft.incident.lossAmount.value, 750000);
    // Nilai valid tetap bisa dikoreksi.
    const ok = await editFact(
      deps,
      ran1,
      "incident.lossAmount",
      { value: 800000 },
      { sessionRef: "sesi-valid" },
    );
    assert.equal(ok.reportDraft.incident.lossAmount.value, 800000);
  });
});

// --- SEC-08 config ---------------------------------------------------------

test("SEC-02/SEC-08: next.config headers memuat header keamanan dan no-store /api/incidents", async () => {
  const entries = (await nextConfig.headers?.()) ?? [];
  const all = entries.flatMap((e) => e.headers);
  const map = new Map(all.map((h) => [h.key.toLowerCase(), h.value]));
  assert.equal(map.get("x-content-type-options"), "nosniff");
  assert.equal(map.get("x-frame-options"), "DENY");
  assert.ok(map.get("referrer-policy"));
  assert.ok(map.get("permissions-policy"));
  assert.match(map.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.match(map.get("content-security-policy") ?? "", /object-src 'none'/);
  assert.ok(entries.some((e) => e.source === "/api/incidents/:path*"));
  // Pastikan tidak ada file landing yang diubah; cukup cek sumber header.
  assert.equal(existsSync(path.resolve(process.cwd(), "src/app/page.tsx")), true);
  assert.equal(existsSync(path.resolve(process.cwd(), "src/app/ruang-insiden/page.tsx")), true);
});
