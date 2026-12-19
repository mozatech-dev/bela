import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { ApprovalRecord, DocumentRecord } from "../domain/types";
import type { SmtpSendInput } from "../contracts/tools";
import { createDemoRepository } from "../db/demo-repository";
import {
  makeTestConfig,
  makeTestDocument,
  makeTestIncident,
  testNow,
} from "../domain/test-helpers";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import { buildIcs, executeTool } from "./index";

const DOC_SHA = "a".repeat(64);

interface Harness {
  dir: string;
  repo: ReturnType<typeof createDemoRepository>;
  storage: ObjectStorage;
  config: ReturnType<typeof makeTestConfig>;
}

async function withHarness(
  fn: (h: Harness) => Promise<void>,
  configEnv: Record<string, string | undefined> = {},
): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-smtp-"));
  try {
    const h: Harness = {
      dir,
      repo: createDemoRepository({ filePath: null }),
      storage: createLocalStorage(path.join(dir, "storage")),
      config: makeTestConfig({
        BELA_DATA_DIR: dir,
        BELA_DELIVERY_MODE: "sandbox",
        ...configEnv,
      }),
    };
    await fn(h);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function approvedIncident(
  options: {
    document?: Partial<DocumentRecord>;
    approval?: Partial<ApprovalRecord>;
    status?: "menunggu" | "memeriksa" | "disetujui" | "terkirim";
  } = {},
) {
  const doc = makeTestDocument({
    id: "doc_1",
    sha256: DOC_SHA,
    approvalId: "apr_1",
    ...options.document,
  });
  const approval: ApprovalRecord = {
    id: "apr_1",
    gate: 2,
    actorSession: "sesi_1",
    documentHashes: [
      { dokumenId: doc.id, version: doc.version, sha256: doc.sha256 },
    ],
    factsSnapshotHash: "f".repeat(64),
    createdAt: "2026-12-19T11:30:00+07:00",
    revokedAt: null,
    revokeReason: null,
    ...options.approval,
  };
  return {
    doc,
    approval,
    incident: makeTestIncident({
      id: "inc_1",
      caseId: "inc_1",
      status: options.status ?? "disetujui",
      documents: [doc],
      approvals: [approval],
    }),
  };
}

function smtpInput(overrides: Partial<SmtpSendInput> = {}): SmtpSendInput {
  return {
    incidentId: "inc_1",
    approvalId: "apr_1",
    to: ["bank-demo@bela.example.invalid"],
    subject: "Pengaduan transaksi sintetis",
    bodyText: "Mohon pemeriksaan transaksi.",
    attachments: [{ documentId: "doc_1", sha256: DOC_SHA }],
    idempotencyKey: "idem-1",
    ...overrides,
  };
}

test("smtp.send rejects without incident context and enforces approval/hash guards", async () => {
  await withHarness(async ({ repo, storage, config }) => {
    const now = testNow();
    const noCtx = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
    });
    assert.equal(noCtx.ok, false);
    if (!noCtx.ok) assert.equal(noCtx.error.code, "approval_required");

    // status bukan disetujui
    const waiting = approvedIncident({ status: "menunggu" }).incident;
    const rWaiting = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
      incident: waiting,
    });
    assert.equal(rWaiting.ok, false);
    if (!rWaiting.ok) assert.equal(rWaiting.error.code, "approval_required");

    // approval tidak ada
    const missingApproval = approvedIncident().incident;
    missingApproval.approvals = [];
    const rMissing = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
      incident: missingApproval,
    });
    assert.equal(rMissing.ok, false);
    if (!rMissing.ok) assert.equal(rMissing.error.code, "approval_required");

    // approval dicabut
    const revoked = approvedIncident({
      approval: { revokedAt: "2026-12-19T11:45:00+07:00", revokeReason: "koreksi" },
    }).incident;
    const rRevoked = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
      incident: revoked,
    });
    assert.equal(rRevoked.ok, false);
    if (!rRevoked.ok) {
      assert.equal(rRevoked.error.code, "approval_required");
      assert.match(rRevoked.error.message, /dicabut/);
    }

    // hash lampiran tidak cocok dengan dokumen saat ini
    const hashBad = approvedIncident().incident;
    const rHash = await executeTool(
      "smtp.send",
      smtpInput({ attachments: [{ documentId: "doc_1", sha256: "b".repeat(64) }] }),
      { repo, storage, config, now: () => now, incident: hashBad },
    );
    assert.equal(rHash.ok, false);
    if (!rHash.ok) assert.equal(rHash.error.code, "hash_mismatch");

    // dokumen cocok dengan lampiran tetapi tidak ada di approval.documentHashes
    const approvalMismatch = approvedIncident({
      approval: {
        documentHashes: [
          { dokumenId: "doc_1", version: 1, sha256: "c".repeat(64) },
        ],
      },
    }).incident;
    const rApprovalHash = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
      incident: approvalMismatch,
    });
    assert.equal(rApprovalHash.ok, false);
    if (!rApprovalHash.ok) assert.equal(rApprovalHash.error.code, "hash_mismatch");

    // dokumen belum FINAL
    const draftDoc = approvedIncident({
      document: { watermark: "DRAFT", status: "siap" },
    });
    // approval hash tetap cocok, tapi watermark bukan FINAL
    const rDraft = await executeTool("smtp.send", smtpInput(), {
      repo,
      storage,
      config,
      now: () => now,
      incident: draftDoc.incident,
    });
    assert.equal(rDraft.ok, false);
    if (!rDraft.ok) assert.equal(rDraft.error.code, "approval_required");

    // tidak ada outbox pada semua penolakan
    assert.equal((await repo.listOutbox()).length, 0);
  });
});

test("smtp.send sandbox success writes outbox and is idempotent", async () => {
  await withHarness(async ({ repo, storage, config }) => {
    const now = testNow();
    const incident = approvedIncident().incident;
    const ctx = { repo, storage, config, now: () => now, incident };

    const first = await executeTool("smtp.send", smtpInput(), ctx);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.match(first.output.messageId, /^demo-.+@bela\.invalid$/);
    assert.deepEqual(first.output.accepted, ["bank-demo@bela.example.invalid"]);
    assert.deepEqual(first.output.rejected, []);
    assert.equal(first.output.sentAt, now.toISOString());
    assert.equal(first.modeUsed, "fixture");

    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].incidentId, "inc_1");
    assert.equal(outbox[0].approvalId, "apr_1");
    assert.deepEqual(outbox[0].to, ["bank-demo@bela.example.invalid"]);
    assert.deepEqual(outbox[0].attachments, ["doc_1"]);
    assert.equal(outbox[0].messageId, first.output.messageId);
    assert.equal(outbox[0].subject, "Pengaduan transaksi sintetis");
    assert.equal(outbox[0].createdAt, now.toISOString());

    assert.equal(incident.deliveries.length, 1);
    assert.equal(incident.deliveries[0].status, "sent");
    assert.equal(incident.deliveries[0].messageId, first.output.messageId);
    assert.equal(incident.deliveries[0].attempt, 1);

    // Replay dengan idempotencyKey sama (bahkan setelah status terkirim).
    incident.status = "terkirim";
    const second = await executeTool("smtp.send", smtpInput(), ctx);
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.output.messageId, first.output.messageId);
    }
    assert.equal((await repo.listOutbox()).length, 1);
    assert.equal(incident.deliveries.length, 1);
  });
});

test("smtp.send sandbox allowlist rejects real bank addresses and reports rejected", async () => {
  await withHarness(async ({ repo, storage, config }) => {
    const now = testNow();

    const rejectedIncident = approvedIncident().incident;
    const res = await executeTool(
      "smtp.send",
      smtpInput({ to: ["pengaduan@bankasli.co.id"] }),
      { repo, storage, config, now: () => now, incident: rejectedIncident },
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, "delivery_failed");
      assert.match(
        res.error.message,
        /Mode sandbox hanya mengirim ke alamat email demo; tidak mengirim ke alamat bank asli\./,
      );
      assert.deepEqual(res.error.details?.rejected, ["pengaduan@bankasli.co.id"]);
    }
    assert.equal((await repo.listOutbox()).length, 0);
    assert.equal(rejectedIncident.deliveries.length, 1);
    assert.equal(rejectedIncident.deliveries[0].status, "failed");

    // Campuran: hanya alamat demo yang diterima.
    const mixedIncident = approvedIncident().incident;
    const mixed = await executeTool(
      "smtp.send",
      smtpInput({
        to: ["bank-demo@bela.example.invalid", "pengaduan@bankasli.co.id"],
        idempotencyKey: "idem-mixed",
      }),
      { repo, storage, config, now: () => now, incident: mixedIncident },
    );
    assert.equal(mixed.ok, true);
    if (mixed.ok) {
      assert.deepEqual(mixed.output.accepted, ["bank-demo@bela.example.invalid"]);
      assert.deepEqual(mixed.output.rejected, ["pengaduan@bankasli.co.id"]);
    }
    const outbox = await repo.listOutbox();
    assert.equal(outbox.length, 1);
    assert.deepEqual(outbox[0].to, ["bank-demo@bela.example.invalid"]);
  });
});

test("smtp.send forced failure and live-without-SMTP are honest failures", async () => {
  await withHarness(
    async ({ repo, storage, config }) => {
      const now = testNow();
      const incident = approvedIncident().incident;
      const res = await executeTool("smtp.send", smtpInput(), {
        repo,
        storage,
        config,
        now: () => now,
        incident,
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error.code, "delivery_failed");
        assert.match(res.error.message, /BELA_SMTP_FORCE_FAIL=1/);
        assert.equal(res.error.details?.forcedFailure, true);
      }
      assert.equal((await repo.listOutbox()).length, 0);
    },
    { BELA_SMTP_FORCE_FAIL: "1" },
  );

  await withHarness(
    async ({ repo, storage, config }) => {
      const now = testNow();
      const incident = approvedIncident().incident;
      const res = await executeTool("smtp.send", smtpInput(), {
        repo,
        storage,
        config,
        now: () => now,
        incident,
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error.code, "not_configured");
        assert.match(res.error.message, /SMTP/);
      }
      assert.equal((await repo.listOutbox()).length, 0);
    },
    { BELA_DELIVERY_MODE: "live" },
  );
});

test("calendar.schedule guards approval and writes deterministic .ics to storage", async () => {
  await withHarness(async ({ repo, storage, config }) => {
    const now = testNow();
    const baseInput = {
      incidentId: "inc_1",
      approvalId: "apr_1",
      title: "Cek status laporan",
      scheduledFor: "2026-12-21T10:00:00+07:00",
      channel: "email_reminder" as const,
      note: "Hubungi bank bila belum ada jawaban.",
    };

    const noCtx = await executeTool("calendar.schedule", baseInput, {
      repo,
      storage,
      config,
      now: () => now,
    });
    assert.equal(noCtx.ok, false);
    if (!noCtx.ok) assert.equal(noCtx.error.code, "approval_required");

    const waiting = approvedIncident({ status: "menunggu" }).incident;
    const rWaiting = await executeTool("calendar.schedule", baseInput, {
      repo,
      storage,
      config,
      now: () => now,
      incident: waiting,
    });
    assert.equal(rWaiting.ok, false);
    if (!rWaiting.ok) assert.equal(rWaiting.error.code, "approval_required");

    const revoked = approvedIncident({
      approval: { revokedAt: "2026-12-19T11:45:00+07:00", revokeReason: "batal" },
    }).incident;
    const rRevoked = await executeTool("calendar.schedule", baseInput, {
      repo,
      storage,
      config,
      now: () => now,
      incident: revoked,
    });
    assert.equal(rRevoked.ok, false);
    if (!rRevoked.ok) assert.equal(rRevoked.error.code, "approval_required");

    const incident = approvedIncident().incident;
    const badDate = await executeTool(
      "calendar.schedule",
      { ...baseInput, scheduledFor: "bukan-tanggal" },
      { repo, storage, config, now: () => now, incident },
    );
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error.code, "invalid_input");

    const ok = await executeTool("calendar.schedule", baseInput, {
      repo,
      storage,
      config,
      now: () => now,
      incident,
    });
    assert.equal(ok.ok, true);
    if (!ok.ok) return;
    assert.match(ok.output.followupId, /^fu_/);
    assert.equal(ok.output.scheduledFor, baseInput.scheduledFor);
    assert.equal(ok.output.channel, "email_reminder");
    assert.equal(ok.output.status, "scheduled");
    const expectedKey = `incidents/inc_1/followups/${ok.output.followupId}.ics`;
    assert.equal(ok.output.icsToken, expectedKey);

    const stored = await storage.get(expectedKey);
    assert.ok(stored);
    const ics = stored.toString("utf8");
    assert.ok(ics.includes("BEGIN:VCALENDAR"));
    assert.ok(ics.includes("END:VCALENDAR"));
    assert.ok(ics.includes(`UID:${ok.output.followupId}@bela.invalid`));
    assert.ok(ics.includes("DTSTAMP:20261219T050000Z"));
    assert.ok(ics.includes("DTSTART:20261221T030000Z"));
    assert.ok(ics.includes("DTEND:20261221T033000Z"));
    assert.ok(ics.includes("SUMMARY:Tindak lanjut laporan BELA - Cek status laporan"));
    assert.ok(ics.includes("Pengingat tindak lanjut laporan BELA"));
    assert.ok(ics.includes("Hubungi bank bila belum ada jawaban."));

    // Status terkirim juga diizinkan (follow-up setelah pengiriman).
    const sentIncident = approvedIncident({ status: "terkirim" }).incident;
    const afterSent = await executeTool(
      "calendar.schedule",
      { ...baseInput, channel: "ics_download", scheduledFor: "2026-12-22T09:30:00+07:00" },
      { repo, storage, config, now: () => now, incident: sentIncident },
    );
    assert.equal(afterSent.ok, true);
    if (afterSent.ok) {
      assert.equal(afterSent.output.channel, "ics_download");
      assert.equal(afterSent.output.scheduledFor, "2026-12-22T09:30:00+07:00");
    }
  });
});

test("buildIcs is deterministic and escapes special characters", () => {
  const now = testNow();
  const args = {
    uid: "fu_1@bela.invalid",
    title: "Cek, status; laporan",
    scheduledFor: "2026-12-21T10:00:00+07:00",
    now,
    note: "Baris satu\nBaris dua",
  };
  const a = buildIcs(args);
  const b = buildIcs(args);
  assert.equal(a, b);
  assert.ok(a.includes("SUMMARY:Tindak lanjut laporan BELA - Cek\\, status\\; laporan"));
  assert.ok(a.includes("Baris satu\\nBaris dua"));
  assert.ok(a.includes("\r\n"));
});
