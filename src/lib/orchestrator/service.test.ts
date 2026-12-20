import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { validateReportDraft, type ReportDraft } from "../contracts/report";
import { createDemoRepository } from "../db/demo-repository";
import type { BelaRepository } from "../db/repository";
import {
  makeTestConfig,
  makeTestIncident,
  makeTestReport,
} from "../domain/test-helpers";
import type { IncidentRecord } from "../domain/types";
import {
  buildFixtureInputs,
  buildReportDraft,
  clearFixtureCache,
  extractEvidence,
  getFixtureCase,
} from "../extraction";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import {
  addEvidence,
  answerQuestions,
  approve,
  buildEnvelope,
  createIncident,
  deleteEvidence,
  deleteIncident,
  deliver,
  editFact,
  getIncident,
  purgeExpired,
  revoke,
  runAgent,
  type ServiceDeps,
} from "./service";
import { DomainError } from "./errors";
import { applyAnswerToField, syncQuestions } from "./field-edit";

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
  clock: { now: () => Date; advance: (ms: number) => void };
  cleanup: () => Promise<void>;
}

async function withHarness(fn: (h: Harness) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-service-"));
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
    await fn({
      dir,
      deps,
      repo,
      storage,
      clock,
      cleanup: () => rm(dir, { recursive: true, force: true }),
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function createCase01Incident(deps: ServiceDeps): Promise<IncidentRecord> {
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

const ANSWER_BY_PATH: Record<string, unknown> = {
  "victim.name": "Rina Kartika",
  "victim.phone": "0812-0000-0001",
  "victim.email": "rina.sintetis@contoh.test",
  "counterparty.sellerName": "Toko Sinar Jaya",
  "counterparty.platform": "Shopee",
  "incident.occurredAt": "2026-12-18T14:05:00+07:00",
  "incident.lossAmount": 750000,
  "incident.paymentMethod": "transfer_bank",
  "incident.bankTargets[0].bank": "BCA",
  "incident.bankTargets[0].accountNumber": "5271048392",
  "incident.bankTargets[0].accountHolder": "Budi Santoso",
  "incident.channel": "marketplace",
  "incident.modus": "belanja_online_palsu",
  "incident.referenceNumber": "9081726354",
};

function answerValueFor(field: string, options?: unknown[]): unknown {
  if (Object.prototype.hasOwnProperty.call(ANSWER_BY_PATH, field)) {
    return ANSWER_BY_PATH[field];
  }
  if (Array.isArray(options) && options.length > 0) return options[0];
  return "Tidak tahu";
}

test("happy path: create -> upload -> run -> approve -> deliver with fixtur case-01", async () => {
  await withHarness(async ({ deps, repo, storage, clock }) => {
    const rec = await createCase01Incident(deps);
    assert.equal(rec.status, "memeriksa");
    assert.ok(rec.timer.startedAt);
    const ev = rec.evidences[0];
    assert.equal(ev.id, "ev_01");
    assert.ok(await storage.get(ev.storageKey));

    clock.advance(5000);
    const ran = await runAgent(deps, rec);
    assert.equal(ran.status, "menunggu");
    assert.equal(ran.subStatus, "menunggu_persetujuan");
    const validation = validateReportDraft(ran.reportDraft);
    assert.deepEqual(validation, { ok: true });
    assert.equal(ran.reportDraft.kelengkapan.siapGerbang1, true);
    assert.equal(ran.lastError, null);

    const drafts = ran.documents.filter((d) => d.watermark === "DRAFT");
    assert.equal(drafts.length, 3);
    for (const type of ["form_iasc", "surat_bank", "aduan_cekrekening"]) {
      assert.ok(drafts.some((d) => d.docType === type), `draft ${type}`);
    }
    for (const d of drafts) {
      const bytes = await storage.get(d.storageKey);
      assert.ok(bytes, `storage ${d.storageKey}`);
      assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
      assert.equal(
        createHash("sha256").update(bytes).digest("hex"),
        d.sha256,
      );
    }
    assert.ok(ran.temuan.domain);
    assert.ok(ran.temuan.webRisk);
    assert.ok(ran.temuan.laporanRekening);
    const toolNames = ran.toolCalls.map((t) => t.tool);
    for (const t of [
      "vision.extract",
      "rdap.lookup",
      "webrisk.lookup",
      "laporan.search",
      "pdf.render",
    ] as const) {
      assert.ok(toolNames.includes(t), `tool call ${t}`);
    }
    const envReview = buildEnvelope(ran, deps);
    const steps = envReview.timelineAgen.filter((e) => e.jenis === "langkah");
    for (const n of [1, 2, 3, 4, 5, 6]) {
      assert.ok(
        steps.some((s) => s.langkah === n),
        `langkah ${n} ada di timelineAgen`,
      );
    }
    assert.ok(envReview.timer.berhentiPada);
    assert.equal(typeof envReview.timer.durasiMs, "number");
    assert.ok((envReview.timer.durasiMs as number) < 300000);
    assert.equal(envReview.dokumen.length, 3);
    for (const d of envReview.dokumen) {
      assert.equal(d.watermark, "DRAFT");
      assert.equal(d.status, "siap");
      assert.equal(d.pdfFinalUrl, null);
      assert.equal(d.ringkasanTigaPoin.length, 3);
      assert.ok(d.sha256);
    }
    assert.ok(Array.isArray(envReview.fakta) && envReview.fakta.length >= 9);
    assert.ok(
      envReview.fakta.some((f) => f.path === "incident.bankTargets[0].accountHolder"),
    );

    // Idempoten: runAgent kedua tidak menambah versi dokumen.
    const docCountBefore = ran.documents.length;
    const again = await runAgent(deps, ran);
    assert.equal(again.documents.length, docCountBefore);
    assert.equal(again.status, "menunggu");

    // Approve: FINAL dirender, belum ada pengiriman.
    const approved = await approve(deps, ran, {}, { sessionRef: "sesi-test" });
    assert.equal(approved.status, "disetujui");
    assert.equal(approved.subStatus, "siap_dikirim");
    const approval = approved.approvals.find((a) => a.gate === 2 && !a.revokedAt);
    assert.ok(approval);
    const finals = approved.documents.filter((d) => d.watermark === "FINAL");
    assert.equal(finals.length, 3);
    assert.deepEqual(
      new Set(finals.map((d) => d.sha256)),
      new Set(approval!.documentHashes.map((h) => h.sha256)),
    );
    assert.equal((await repo.listOutbox()).length, 0);
    const envApproved = buildEnvelope(approved, deps);
    assert.equal(envApproved.dokumen.length, 3);
    for (const d of envApproved.dokumen) {
      assert.equal(d.watermark, "FINAL");
      assert.equal(d.status, "final");
      assert.ok(d.pdfFinalUrl?.includes("version=final"));
      assert.ok(d.pratinjauUrl?.includes("version=draft"));
    }
    assert.equal(envApproved.gerbang.gerbang2.disetujui, true);
    assert.ok(
      !approved.toolCalls.some((tc) => tc.tool === "smtp.send"),
      "smtp.send tidak dipanggil saat approve",
    );

    // Deliver: terkirim, outbox 1, follow-up + ics.
    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-test" });
    assert.equal(delivered.status, "terkirim");
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    assert.deepEqual(
      outbox[0].attachments.sort(),
      finals.map((d) => d.id).sort(),
    );
    assert.equal(delivered.followups.length, 1);
    const fu = delivered.followups[0];
    assert.equal(fu.status, "scheduled");
    assert.ok(fu.icsStorageKey);
    assert.ok(await storage.get(fu.icsStorageKey!));
    const envSent = buildEnvelope(delivered, deps);
    assert.equal(envSent.pengiriman.status, "terkirim");
    assert.equal(envSent.pengiriman.pesanId, outbox[0].messageId);
    assert.equal(envSent.pengiriman.followUp.dijadwalkan, true);
    assert.ok(envSent.pengiriman.followUp.pada);
    for (const d of envSent.dokumen) {
      assert.equal(d.watermark, "FINAL");
      assert.ok(d.sha256);
    }
    const toolsSent = delivered.toolCalls.map((t) => t.tool);
    assert.ok(toolsSent.includes("smtp.send"));
    assert.ok(toolsSent.includes("calendar.schedule"));
    const eventTypes = delivered.auditEvents.map((e) => e.eventType);
    assert.ok(eventTypes.includes("gate2.approved"));
    assert.ok(eventTypes.includes("delivery.sent"));
    assert.ok(
      delivered.auditEvents.some((e) => e.eventType === "tool.called" && e.payload.tool === "smtp.send"),
    );

    // Deliver idempoten: tidak menambah outbox/kiriman.
    const deliveredAgain = await deliver(deps, delivered, {}, { sessionRef: "sesi-test" });
    assert.equal(deliveredAgain.status, "terkirim");
    assert.equal((await repo.listOutbox()).length, 1);
    assert.equal(
      delivered.deliveries.filter((d) => d.status === "sent").length,
      1,
    );
  });
});

test("ask-back flow: max 3 tinggi questions per batch, answers loop, then review & approve", async () => {
  await withHarness(async ({ deps }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "b".repeat(64),
    });
    const bytes = await readFile(SHOT_02);
    await addEvidence(deps, rec, {
      fileName: "sintetis-02-bukti-kurang.png",
      mimeType: "image/png",
      buffer: bytes,
    });
    let current = await runAgent(deps, rec);
    assert.equal(current.status, "menunggu");
    assert.equal(current.subStatus, "menunggu_jawaban");
    const highOpen = current.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    assert.equal(highOpen.length, 3, "maksimal 3 pertanyaan tinggi aktif");
    assert.ok(
      current.questions.some((q) => q.status === "antrean"),
      "sisanya harus di antrean",
    );
    const env0 = buildEnvelope(current, deps);
    const displayedOpenHigh = env0.pertanyaan.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    assert.ok(displayedOpenHigh.length <= 3);
    assert.equal(env0.gerbang.gerbang1.lulus, false);

    await assert.rejects(
      () => approve(deps, current, {}),
      (err: unknown) => err instanceof DomainError && err.code === "GATE1_NOT_PASSED",
    );

    let rounds = 0;
    while (rounds < 6) {
      const env = buildEnvelope(current, deps);
      const pending = env.pertanyaan.filter((q) => q.status === "terbuka");
      if (pending.length === 0) break;
      rounds += 1;
      assert.ok(pending.length <= 3);
      const answers = pending.map((q) => ({
        questionId: q.id,
        field: q.field,
        value: answerValueFor(q.field, q.options),
      }));
      current = await answerQuestions(deps, current, answers, {
        sessionRef: "sesi-ask",
      });
      assert.notEqual(current.status, "memeriksa");
      if (rounds < 3 && current.subStatus === "menunggu_jawaban") {
        // Masih ada pertanyaan tinggi terbuka lain: belum rerun agen.
        assert.ok(
          current.questions.some(
            (q) => q.priority === "tinggi" && q.status === "terbuka",
          ),
        );
      }
    }
    assert.ok(rounds >= 2, `harus lebih dari satu batch (${rounds})`);
    assert.equal(current.status, "menunggu");
    assert.equal(current.subStatus, "menunggu_persetujuan");
    assert.equal(current.reportDraft.kelengkapan.siapGerbang1, true);
    assert.deepEqual(validateReportDraft(current.reportDraft), { ok: true });
    const docs = buildEnvelope(current, deps).dokumen;
    assert.equal(docs.length, 3);
    for (const t of ["form_iasc", "surat_bank", "aduan_cekrekening"]) {
      assert.ok(docs.some((d) => d.docType === t));
    }
    const approved = await approve(deps, current, {}, { sessionRef: "sesi-ask" });
    assert.equal(approved.status, "disetujui");
  });
});

test("edit after approval revokes approval, rerenders DRAFT, re-approve & deliver", async () => {
  await withHarness(async ({ deps, storage }) => {
    const rec = await runAgent(deps, await createCase01Incident(deps));
    const approved = await approve(deps, rec, {}, { sessionRef: "sesi-edit" });
    const firstHashes = approved.documents
      .filter((d) => d.watermark === "FINAL")
      .map((d) => d.sha256);
    assert.equal(firstHashes.length, 3);

    const edited = await editFact(
      deps,
      approved,
      "incident.lossAmount",
      { value: 751000 },
      { sessionRef: "sesi-edit" },
    );
    assert.equal(edited.status, "menunggu");
    const activeApproval = edited.approvals.find((a) => a.gate === 2 && !a.revokedAt);
    assert.equal(activeApproval, undefined);
    assert.ok(edited.approvals.some((a) => a.gate === 2 && a.revokedAt));
    const fact = edited.reportDraft.incident.lossAmount;
    assert.equal(fact.value, 751000);
    assert.equal(fact.verification, "dikoreksi");
    assert.equal(fact.confidence, 1);
    for (const d of edited.documents.filter((x) => x.watermark === "FINAL")) {
      assert.equal(d.status, "usang");
    }
    const env = buildEnvelope(edited, deps);
    assert.equal(env.gerbang.gerbang2.disetujui, false);
    assert.equal(env.dokumen.length, 3);
    for (const d of env.dokumen) {
      assert.equal(d.watermark, "DRAFT");
      assert.equal(d.status, "siap");
      assert.equal(d.pdfFinalUrl, null);
    }
    const factEntry = env.fakta.find((f) => f.path === "incident.lossAmount");
    assert.equal(factEntry?.value, 751000);
    assert.equal(factEntry?.verification, "dikoreksi");
    const eventTypes = edited.auditEvents.map((e) => e.eventType);
    assert.ok(eventTypes.includes("fact.corrected"));
    assert.ok(eventTypes.includes("approval.revoked"));
    for (const d of env.dokumen) {
      const stored = edited.documents.find((x) => x.id === d.id);
      assert.ok(stored);
      const bytes = await storage.get(stored.storageKey);
      assert.ok(bytes);
      assert.equal(createHash("sha256").update(bytes).digest("hex"), d.sha256);
    }

    const reapproved = await approve(deps, edited, {}, { sessionRef: "sesi-edit" });
    assert.equal(reapproved.status, "disetujui");
    const newHashes = reapproved.documents
      .filter((d) => d.watermark === "FINAL" && d.status === "final")
      .map((d) => d.sha256);
    assert.equal(newHashes.length, 3);
    assert.notDeepEqual(newHashes.sort(), firstHashes.sort());

    const delivered = await deliver(deps, reapproved, {}, { sessionRef: "sesi-edit" });
    assert.equal(delivered.status, "terkirim");
  });
});

test("conflict resolution via editFact optionIndex -> terkonfirmasi/1.0 and valid draft", async () => {
  await withHarness(async ({ deps, repo }) => {
    const fx = getFixtureCase("case_sintetis_06");
    assert.ok(fx);
    const inputs = buildFixtureInputs("case_sintetis_06");
    const outputs = await Promise.all(inputs.map((i) => extractEvidence(i)));
    const draft = await buildReportDraft({
      caseId: "inc_conflict_test",
      createdAt: "2026-12-19T09:00:00+07:00",
      referenceDate: fx.referenceDate,
      victim: {
        name: fx.konteks_pelapor?.nama,
        phone: fx.konteks_pelapor?.telepon,
        email: fx.konteks_pelapor?.email,
      },
      evidence: fx.evidence.map((e, i) => ({
        input: inputs[i],
        fileName: e.file ?? null,
        uploadedAt: e.uploadedAt ?? null,
        output: outputs[i],
      })),
    });
    assert.equal(draft.incident.lossAmount.verification, "konflik");
    assert.ok(Array.isArray(draft.incident.lossAmount.options));
    const optionZero = draft.incident.lossAmount.options![0];
    const rec = makeTestIncident({
      id: "inc_conflict_test",
      caseId: "inc_conflict_test",
      status: "menunggu",
      subStatus: "menunggu_jawaban",
      reportDraft: draft,
      questions: [],
    });
    syncQuestions(rec, draft);
    await repo.createIncident(rec);
    const edited = await editFact(
      deps,
      rec,
      "incident.lossAmount",
      { optionIndex: 0 },
      { sessionRef: "sesi-conflict" },
    );
    const field = edited.reportDraft.incident.lossAmount;
    assert.equal(field.value, optionZero);
    assert.equal(field.verification, "terkonfirmasi");
    assert.equal(field.confidence, 1);
    assert.equal(field.source, "user_input");
    assert.equal(field.options, undefined);
    assert.ok(field.raw && field.raw.length > 0);
    assert.deepEqual(validateReportDraft(edited.reportDraft), { ok: true });
  });
});

test("deliver failure with non-demo email records error honestly then demo succeeds", async () => {
  await withHarness(async ({ deps, repo }) => {
    const rec = await runAgent(deps, await createCase01Incident(deps));
    const approved = await approve(deps, rec, {}, { sessionRef: "sesi-deliver" });
    await assert.rejects(
      () =>
        deliver(
          deps,
          approved,
          { emailBank: "bank@contoh-asli.com" },
          { sessionRef: "sesi-deliver" },
        ),
      (err: unknown) => err instanceof DomainError && err.code === "SMTP_FAILED",
    );
    assert.equal(approved.status, "disetujui");
    assert.equal((await repo.listOutbox()).length, 0);
    assert.ok(approved.lastError);
    assert.ok(approved.meta.lastDeliveryError);
    const envFail = buildEnvelope(approved, deps);
    assert.equal(envFail.pengiriman.status, "gagal");
    assert.ok(envFail.pengiriman.error);

    const ok = await deliver(deps, approved, {}, { sessionRef: "sesi-deliver" });
    assert.equal(ok.status, "terkirim");
    assert.equal((await repo.listOutbox()).length, 1);
    assert.equal(ok.lastError, null);
  });
});

test("guards: approve before review, run/addEvidence/edit/revoke/deliver status guards", async () => {
  await withHarness(async ({ deps }) => {
    const rec = await createCase01Incident(deps);
    await assert.rejects(
      () => approve(deps, rec, {}),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
    await assert.rejects(
      () => deliver(deps, rec, {}),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );

    const ran = await runAgent(deps, rec);
    const approved = await approve(deps, ran, {}, { sessionRef: "sesi-g" });
    await assert.rejects(
      () => runAgent(deps, approved),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
    const bytes = await readFile(SHOT_01);
    await assert.rejects(
      () =>
        addEvidence(deps, approved, {
          fileName: "sintetis-01-chat.png",
          mimeType: "image/png",
          buffer: bytes,
        }),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
    await assert.rejects(
      () => deleteEvidence(deps, approved, "ev_01"),
      (err: unknown) =>
        err instanceof DomainError &&
        err.code === "ILLEGAL_TRANSITION" &&
        /Batalkan persetujuan dulu/.test(err.message),
    );

    const delivered = await deliver(deps, approved, {}, { sessionRef: "sesi-g" });
    assert.equal(delivered.status, "terkirim");
    await assert.rejects(
      () => revoke(deps, delivered, {}),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
    await assert.rejects(
      () => editFact(deps, delivered, "incident.lossAmount", { value: 1 }),
      (err: unknown) => err instanceof DomainError && err.code === "ILLEGAL_TRANSITION",
    );
  });
});

test("expiry and delete: GET after 24h purges storage & repo; delete removes prefix", async () => {
  await withHarness(async ({ deps, repo, storage, clock }) => {
    const rec = await createCase01Incident(deps);
    const ran = await runAgent(deps, rec);
    const docKey = ran.documents[0].storageKey;
    assert.ok(await storage.get(docKey));
    clock.advance(25 * 60 * 60 * 1000);
    await assert.rejects(
      () => getIncident(deps, rec.id),
      (err: unknown) => err instanceof DomainError && err.code === "INCIDENT_EXPIRED",
    );
    assert.equal(await repo.getIncident(rec.id), null);
    assert.equal(await storage.get(docKey), null);

    const rec2 = await createCase01Incident(deps);
    await deleteIncident(deps, rec2);
    assert.equal(await repo.getIncident(rec2.id), null);
    assert.equal(await storage.get(`incidents/${rec2.id}/evidence/ev_01`), null);
    assert.deepEqual(await storage.list(`incidents/${rec2.id}/`), []);
  });
});

test("purgeExpired removes expired incidents and their storage", async () => {
  await withHarness(async ({ deps, repo, storage, clock }) => {
    const rec = await createCase01Incident(deps);
    clock.advance(25 * 60 * 60 * 1000);
    const count = await purgeExpired(deps);
    assert.equal(count, 1);
    assert.equal(await repo.getIncident(rec.id), null);
    assert.deepEqual(await storage.list(`incidents/${rec.id}/`), []);
  });
});

test("delete evidence: one of two reruns and rerenders; all -> reset menunggu_bukti", async () => {
  await withHarness(async ({ deps, storage }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "c".repeat(64),
      victim: { name: "Rina Kartika", phone: "0812-0000-0001" },
    });
    const bytes01 = await readFile(SHOT_01);
    const bytes02 = await readFile(SHOT_02);
    await addEvidence(deps, rec, {
      fileName: "sintetis-01-chat.png",
      mimeType: "image/png",
      buffer: bytes01,
    });
    await addEvidence(deps, rec, {
      fileName: "sintetis-02-bukti-kurang.png",
      mimeType: "image/png",
      buffer: bytes02,
    });
    assert.equal(rec.evidences.length, 2);
    const current = await runAgent(deps, rec);
    assert.equal(current.status, "menunggu");
    const docsBefore = buildEnvelope(current, deps).dokumen.map((d) => `${d.version}:${d.sha256}`);
    const ev2Key = current.evidences.find((e) => e.id === "ev_02")!.storageKey;
    assert.ok(await storage.get(ev2Key));
    const deletedOne = await deleteEvidence(deps, current, "ev_02");
    assert.equal(deletedOne.evidences.length, 1);
    assert.equal(await storage.get(ev2Key), null);
    assert.notEqual(deletedOne.status, "memeriksa");
    assert.equal(deletedOne.status, "menunggu");
    assert.deepEqual(validateReportDraft(deletedOne.reportDraft), { ok: true });
    const docsAfter = buildEnvelope(deletedOne, deps).dokumen.map(
      (d) => `${d.version}:${d.sha256}`,
    );
    assert.notDeepEqual(docsAfter, docsBefore);
    assert.ok(deletedOne.auditEvents.some((e) => e.eventType === "evidence.deleted"));

    // Hapus bukti non-KTP terakhir -> reset ke menunggu_bukti.
    const ev1Key = deletedOne.evidences[0].storageKey;
    const reset = await deleteEvidence(deps, deletedOne, "ev_01");
    assert.equal(reset.status, "menunggu");
    assert.equal(reset.subStatus, "menunggu_bukti");
    assert.equal(reset.evidences.length, 0);
    assert.equal(reset.questions.length, 0);
    assert.deepEqual(reset.routePlan, []);
    assert.equal(reset.documents.filter((d) => d.watermark === "DRAFT").length, 0);
    assert.equal(reset.timer.startedAt, null);
    assert.equal(reset.timer.stoppedAt, null);
    assert.equal(reset.lastError, null);
    assert.equal(reset.reportDraft.victim.name.value, "Rina Kartika");
    assert.equal(reset.reportDraft.victim.name.source, "user_input");
    assert.equal(reset.reportDraft.incident.lossAmount.value, null);
    assert.equal(await storage.get(ev1Key), null);
    assert.deepEqual(validateReportDraft(reset.reportDraft), { ok: true });
    assert.ok(
      reset.auditEvents.some((e) => e.eventType === "incident.reset_no_evidence"),
    );
  });
});

test("field edits on optional/required fields validate and rerender docs", async () => {
  await withHarness(async ({ deps }) => {
    const rec = await runAgent(deps, await createCase01Incident(deps));
    const edited = await editFact(
      deps,
      rec,
      "incident.bankTargets[0].accountHolder",
      { value: "Budi Santoso QA" },
      { sessionRef: "sesi-f" },
    );
    assert.equal(
      (edited.reportDraft.incident.bankTargets.value as Array<{ accountHolder: string | null }>)[0]
        .accountHolder,
      "Budi Santoso QA",
    );
    assert.equal(edited.reportDraft.incident.bankTargets.verification, "dikoreksi");
    await assert.rejects(
      () => editFact(deps, edited, "tidak.ada", { value: "x" }),
      (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
    );
    const draft = makeTestReport();
    assert.ok(validateReportDraft(draft).ok);
  });
});



test("answers toleran: id alias, field fallback, Tidak tahu skipped, bankTargets object terkonfirmasi", async () => {
  await withHarness(async ({ deps }) => {
    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "d".repeat(64),
    });
    const bytes = await readFile(SHOT_02);
    await addEvidence(deps, rec, {
      fileName: "sintetis-02-bukti-kurang.png",
      mimeType: "image/png",
      buffer: bytes,
    });
    let current = await runAgent(deps, rec);
    assert.equal(current.status, "menunggu");
    assert.equal(current.subStatus, "menunggu_jawaban");
    const openHigh = current.questions.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    assert.equal(openHigh.length, 3);
    assert.ok(current.questions.some((q) => q.priority === "tinggi" && q.status === "antrean"));
    const q0 = openHigh[0];
    const q1 = openHigh[1];
    current = await answerQuestions(
      deps,
      current,
      [
        { id: q0.id, value: "Tidak tahu" },
        { field: q1.field, value: answerValueFor(q1.field, q1.options) },
      ],
      { sessionRef: "sesi-toleran" },
    );
    assert.equal(current.status, "menunggu");
    assert.equal(current.subStatus, "menunggu_jawaban");
    const afterQ0 = current.questions.find((q) => q.id === q0.id);
    assert.equal(afterQ0?.status, "dilewati");
    assert.equal(afterQ0?.jawaban, null);
    assert.ok(afterQ0?.dijawabPada);
    const afterQ1 = current.questions.find((q) => q.field === q1.field);
    assert.equal(afterQ1?.status, "dijawab");
    assert.equal(afterQ1?.jawaban, answerValueFor(q1.field, q1.options));
    const env = buildEnvelope(current, deps);
    assert.ok(
      env.pertanyaan.some((q) => q.id === q0.id && q.status === "dilewati"),
    );
    const openDisplayed = env.pertanyaan.filter(
      (q) => q.priority === "tinggi" && q.status === "terbuka",
    );
    assert.ok(openDisplayed.length <= 3);

    // bankTargets conflict option object -> [object], terkonfirmasi, 1.0.
    const base = makeTestReport();
    const targetA = {
      bank: "BCA",
      accountNumber: "5271048392",
      accountHolder: "Budi Santoso",
    };
    const targetB = {
      bank: "BRI",
      accountNumber: "3170098765",
      accountHolder: "Siti Aminah",
    };
    const conflictDraft: ReportDraft = {
      ...base,
      incident: {
        ...base.incident,
        bankTargets: {
          value: null,
          raw: null,
          confidence: 0,
          source: null,
          evidenceId: null,
          evidenceIds: [],
          verification: "konflik",
          options: [targetA, targetB],
        },
      },
    };
    assert.deepEqual(validateReportDraft(conflictDraft), { ok: true });
    const resolved = applyAnswerToField(
      conflictDraft,
      { field: "incident.bankTargets", options: [targetA, targetB] },
      targetB,
    );
    const bt = resolved.incident.bankTargets;
    assert.deepEqual(bt.value, [targetB]);
    assert.equal(bt.verification, "terkonfirmasi");
    assert.equal(bt.confidence, 1);
    assert.equal(bt.source, "user_input");
    assert.ok(bt.raw && bt.raw.length > 0);
    assert.equal(bt.options, undefined);
    assert.deepEqual(validateReportDraft(resolved), { ok: true });
  });
});
