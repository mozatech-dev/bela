import test from "node:test";
import assert from "node:assert/strict";

import {
  ALLOWED_TRANSITIONS,
  INCIDENT_STATUSES,
  IncidentTransitionError,
  WAITING_USER_REASONS,
  assertTransition,
  canTransition,
  isIncidentStatus,
  isTerminalStatus,
  transition,
  type ApprovalRevokedEvent,
  type DeliverySentEvent,
  type Gate2ApprovedEvent,
  type IncidentEvent,
  type IncidentStatus,
} from "./status";

const gate2: Gate2ApprovedEvent = {
  type: "gate2.approved",
  actorId: "user-sintetis-1",
  documentHashes: ["sha256:abc123"],
};

const revocation: ApprovalRevokedEvent = {
  type: "approval.revoked",
  actorId: "user-sintetis-1",
  reason: "ada data yang perlu dikoreksi",
};

const delivery: DeliverySentEvent = {
  type: "delivery.sent",
  toolCallId: "call-sintetis-1",
  channel: "email",
};

test("four incident statuses are exported", () => {
  assert.deepEqual([...INCIDENT_STATUSES], [
    "menunggu",
    "memeriksa",
    "disetujui",
    "terkirim",
  ]);
  assert.equal(isIncidentStatus("menunggu"), true);
  assert.equal(isIncidentStatus("selesai"), false);
  assert.equal(isIncidentStatus(null), false);
});

test("only terkirim is terminal", () => {
  assert.equal(isTerminalStatus("terkirim"), true);
  for (const status of ["menunggu", "memeriksa", "disetujui"] as const) {
    assert.equal(isTerminalStatus(status), false);
  }
});

test("ALLOWED_TRANSITIONS matches the documented graph exactly", () => {
  const legalEdges = new Set<string>();
  for (const from of INCIDENT_STATUSES) {
    for (const to of ALLOWED_TRANSITIONS[from]) {
      legalEdges.add(`${from}->${to}`);
    }
  }
  assert.deepEqual(
    legalEdges,
    new Set([
      "menunggu->memeriksa",
      "menunggu->disetujui",
      "memeriksa->menunggu",
      "disetujui->menunggu",
      "disetujui->terkirim",
    ]),
  );
});

test("menunggu -> memeriksa allows optional run.started event", () => {
  assert.equal(canTransition("menunggu", "memeriksa"), true);
  assert.equal(canTransition("menunggu", "memeriksa", null), true);
  assert.equal(
    canTransition("menunggu", "memeriksa", { type: "run.started" }),
    true,
  );
  assert.equal(
    canTransition("menunggu", "memeriksa", {
      type: "run.started",
      reason: "bukti lengkap",
    }),
    true,
  );
  assert.equal(
    canTransition("menunggu", "memeriksa", { type: "run.started", reason: 42 } as never),
    false,
  );
  assert.equal(
    canTransition("menunggu", "memeriksa", gate2),
    false,
  );

  const result = transition("menunggu", "memeriksa", { type: "run.started" });
  assert.equal(result.ok, true);
  assert.equal(result.invalidatesApproval, false);
});

test("memeriksa -> menunggu allows optional run.waiting_user and validates reason", () => {
  assert.equal(canTransition("memeriksa", "menunggu"), true);
  assert.equal(canTransition("memeriksa", "menunggu", null), true);

  for (const reason of WAITING_USER_REASONS) {
    assert.equal(
      canTransition("memeriksa", "menunggu", {
        type: "run.waiting_user",
        reason,
      }),
      true,
    );
    const result = transition("memeriksa", "menunggu", {
      type: "run.waiting_user",
      reason,
    });
    assert.equal(result.ok, true);
    assert.equal(result.invalidatesApproval, false);
  }

  assert.equal(
    canTransition("memeriksa", "menunggu", {
      type: "run.waiting_user",
      reason: "lainnya",
    } as never),
    false,
  );
  const invalid = transition("memeriksa", "menunggu", {
    type: "run.waiting_user",
    reason: "lainnya",
  } as never);
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, "illegal_transition");

  assert.equal(canTransition("memeriksa", "menunggu", gate2), false);
});

test("menunggu -> disetujui requires gate2.approved with at least one hash", () => {
  assert.equal(canTransition("menunggu", "disetujui"), false);
  assert.equal(canTransition("menunggu", "disetujui", gate2), true);

  const missing = transition("menunggu", "disetujui");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "gate2_approval_required");

  const wrongEvent = transition("menunggu", "disetujui", delivery);
  assert.equal(wrongEvent.ok, false);
  if (!wrongEvent.ok) assert.equal(wrongEvent.code, "gate2_approval_required");

  for (const bad of [
    { ...gate2, documentHashes: [] },
    { ...gate2, documentHashes: ["   "] },
    { ...gate2, actorId: " " },
  ]) {
    assert.equal(canTransition("menunggu", "disetujui", bad), false);
    const result = transition("menunggu", "disetujui", bad);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "invalid_gate2_approval");
  }

  const ok = transition("menunggu", "disetujui", gate2);
  assert.equal(ok.ok, true);
  assert.equal(ok.invalidatesApproval, false);
});

test("disetujui -> menunggu requires approval.revoked and invalidates approval", () => {
  assert.equal(canTransition("disetujui", "menunggu"), false);
  assert.equal(canTransition("disetujui", "menunggu", revocation), true);

  const missing = transition("disetujui", "menunggu");
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.code, "approval_revocation_required");
  }

  const wrongEvent = transition("disetujui", "menunggu", gate2);
  assert.equal(wrongEvent.ok, false);
  if (!wrongEvent.ok) {
    assert.equal(wrongEvent.code, "approval_revocation_required");
  }

  for (const bad of [
    { ...revocation, actorId: "" },
    { ...revocation, actorId: "  " },
    { ...revocation, reason: "" },
    { ...revocation, reason: "   " },
  ]) {
    assert.equal(canTransition("disetujui", "menunggu", bad), false);
    const result = transition("disetujui", "menunggu", bad);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, "invalid_approval_revocation");
    }
  }

  const ok = transition("disetujui", "menunggu", revocation);
  assert.equal(ok.ok, true);
  assert.equal(ok.invalidatesApproval, true);
});

test("disetujui -> terkirim requires delivery.sent event", () => {
  assert.equal(canTransition("disetujui", "terkirim"), false);
  assert.equal(canTransition("disetujui", "terkirim", delivery), true);

  const missing = transition("disetujui", "terkirim");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "delivery_event_required");

  const wrongEvent = transition("disetujui", "terkirim", gate2);
  assert.equal(wrongEvent.ok, false);
  if (!wrongEvent.ok) assert.equal(wrongEvent.code, "delivery_event_required");

  for (const bad of [
    { ...delivery, toolCallId: "" },
    { ...delivery, toolCallId: "  " },
    { ...delivery, channel: "" },
    { ...delivery, channel: " " },
  ]) {
    assert.equal(canTransition("disetujui", "terkirim", bad), false);
    const result = transition("disetujui", "terkirim", bad);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "invalid_delivery_event");
  }

  const ok = transition("disetujui", "terkirim", delivery);
  assert.equal(ok.ok, true);
  assert.equal(ok.invalidatesApproval, false);
});

test("memeriksa -> disetujui is no longer allowed even with gate2 event", () => {
  assert.equal(canTransition("memeriksa", "disetujui"), false);
  assert.equal(canTransition("memeriksa", "disetujui", gate2), false);
  const result = transition("memeriksa", "disetujui", gate2);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "illegal_transition");
});

test("disetujui -> memeriksa is no longer allowed even with events", () => {
  assert.equal(canTransition("disetujui", "memeriksa"), false);
  assert.equal(canTransition("disetujui", "memeriksa", revocation), false);
  assert.equal(canTransition("disetujui", "memeriksa", gate2), false);
  const result = transition("disetujui", "memeriksa", revocation);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "illegal_transition");
});

test("no terkirim without approval and delivery, and terkirim is terminal", () => {
  assert.equal(canTransition("menunggu", "terkirim", delivery), false);
  assert.equal(canTransition("memeriksa", "terkirim", delivery), false);
  const fromMenunggu = transition("menunggu", "terkirim", delivery);
  assert.equal(fromMenunggu.ok, false);
  if (!fromMenunggu.ok) {
    assert.equal(fromMenunggu.code, "illegal_transition");
  }

  const fromMemeriksa = transition("memeriksa", "terkirim", delivery);
  assert.equal(fromMemeriksa.ok, false);
  if (!fromMemeriksa.ok) {
    assert.equal(fromMemeriksa.code, "illegal_transition");
  }

  const events: Array<IncidentEvent | undefined> = [
    undefined,
    gate2,
    revocation,
    delivery,
  ];
  for (const to of ["menunggu", "memeriksa", "disetujui"] as const) {
    for (const event of events) {
      assert.equal(canTransition("terkirim", to, event), false);
      const result = transition("terkirim", to, event);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "illegal_transition");
    }
  }
});

test("all unlisted transitions are illegal", () => {
  const legalEdges = new Set([
    "menunggu->memeriksa",
    "menunggu->disetujui",
    "memeriksa->menunggu",
    "disetujui->menunggu",
    "disetujui->terkirim",
  ]);

  for (const from of INCIDENT_STATUSES) {
    for (const to of INCIDENT_STATUSES) {
      if (legalEdges.has(`${from}->${to}`)) continue;
      for (const event of [undefined, gate2, revocation, delivery] as const) {
        assert.equal(
          canTransition(from, to, event),
          false,
          `${from}->${to} dengan event ${event?.type ?? "none"}`,
        );
        const result = transition(from, to, event);
        assert.equal(result.ok, false, `${from}->${to}`);
        if (!result.ok) {
          assert.equal(result.code, "illegal_transition", `${from}->${to}`);
        }
      }
    }
  }
});

test("assertTransition returns success and throws for illegal transitions", () => {
  const ok = assertTransition("menunggu", "memeriksa");
  assert.equal(ok.ok, true);
  assert.equal(ok.invalidatesApproval, false);

  assert.doesNotThrow(() => assertTransition("menunggu", "disetujui", gate2));
  assert.doesNotThrow(() => assertTransition("disetujui", "terkirim", delivery));
  assert.doesNotThrow(() =>
    assertTransition("disetujui", "menunggu", revocation),
  );

  assert.throws(
    () => assertTransition("memeriksa", "disetujui", gate2),
    (error: unknown) => {
      assert.ok(error instanceof IncidentTransitionError);
      assert.equal(error.name, "IncidentTransitionError");
      assert.equal(error.code, "illegal_transition");
      assert.equal(error.from, "memeriksa");
      assert.equal(error.to, "disetujui");
      return true;
    },
  );

  assert.throws(
    () => assertTransition("menunggu", "disetujui"),
    (error: unknown) =>
      error instanceof IncidentTransitionError &&
      error.code === "gate2_approval_required",
  );

  assert.throws(
    () => assertTransition("disetujui", "menunggu"),
    (error: unknown) =>
      error instanceof IncidentTransitionError &&
      error.code === "approval_revocation_required",
  );

  assert.throws(
    () => assertTransition("disetujui", "terkirim"),
    (error: unknown) =>
      error instanceof IncidentTransitionError &&
      error.code === "delivery_event_required",
  );
});

test("full paths: run pause approve deliver, and revoke re-review", () => {
  const happy: IncidentStatus[] = [
    "menunggu",
    "memeriksa",
    "menunggu",
    "disetujui",
    "terkirim",
  ];
  assert.equal(canTransition(happy[0], happy[1]), true);
  assert.equal(
    canTransition(happy[1], happy[2], {
      type: "run.waiting_user",
      reason: "review",
    }),
    true,
  );
  assert.equal(canTransition(happy[2], happy[3], gate2), true);
  assert.equal(canTransition(happy[3], happy[4], delivery), true);

  const revoke = transition("disetujui", "menunggu", revocation);
  assert.equal(revoke.ok, true);
  assert.equal(revoke.invalidatesApproval, true);
  // Setelah dicabut, harus lewat Gerbang 2 lagi untuk kembali disetujui.
  assert.equal(canTransition("menunggu", "disetujui"), false);
  assert.equal(canTransition("menunggu", "disetujui", gate2), true);
});
