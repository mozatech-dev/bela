import test from "node:test";
import assert from "node:assert/strict";

import {
  ALLOWED_TRANSITIONS,
  INCIDENT_STATUSES,
  IncidentTransitionError,
  assertTransition,
  canTransition,
  isIncidentStatus,
  isTerminalStatus,
  transition,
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

test("legal transitions without gate events", () => {
  assert.equal(canTransition("menunggu", "memeriksa"), true);
  assert.equal(canTransition("memeriksa", "menunggu"), true);
  assert.equal(canTransition("disetujui", "memeriksa"), true);
});

test("disetujui -> memeriksa marks approval as invalidated", () => {
  const result = transition("disetujui", "memeriksa");
  assert.equal(result.ok, true);
  assert.equal(result.invalidatesApproval, true);
});

test("memeriksa -> disetujui requires gate2.approved with at least one hash", () => {
  assert.equal(canTransition("memeriksa", "disetujui"), false);
  assert.equal(canTransition("memeriksa", "disetujui", gate2), true);

  const missing = transition("memeriksa", "disetujui");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "gate2_approval_required");

  const emptyHashes = transition("memeriksa", "disetujui", {
    ...gate2,
    documentHashes: [],
  });
  assert.equal(emptyHashes.ok, false);
  if (!emptyHashes.ok) assert.equal(emptyHashes.code, "invalid_gate2_approval");

  const blankHashes = transition("memeriksa", "disetujui", {
    ...gate2,
    documentHashes: ["   "],
  });
  assert.equal(blankHashes.ok, false);
  if (!blankHashes.ok) assert.equal(blankHashes.code, "invalid_gate2_approval");

  const blankActor = transition("memeriksa", "disetujui", {
    ...gate2,
    actorId: " ",
  });
  assert.equal(blankActor.ok, false);
  if (!blankActor.ok) assert.equal(blankActor.code, "invalid_gate2_approval");

  const wrongEvent = transition("memeriksa", "disetujui", delivery);
  assert.equal(wrongEvent.ok, false);
  if (!wrongEvent.ok) assert.equal(wrongEvent.code, "gate2_approval_required");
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

  const invalid = transition("disetujui", "terkirim", {
    ...delivery,
    toolCallId: "",
  });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, "invalid_delivery_event");

  const invalidChannel = transition("disetujui", "terkirim", {
    ...delivery,
    channel: " ",
  });
  assert.equal(invalidChannel.ok, false);
  if (!invalidChannel.ok) assert.equal(invalidChannel.code, "invalid_delivery_event");
});

test("terkirim -> any other status is illegal, even with events", () => {
  const events: Array<IncidentEvent | undefined> = [undefined, gate2, delivery];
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
  const legalEdges = new Set<string>();
  for (const from of INCIDENT_STATUSES) {
    for (const to of ALLOWED_TRANSITIONS[from]) {
      legalEdges.add(`${from}->${to}`);
    }
  }
  const expectedLegal = new Set([
    "menunggu->memeriksa",
    "memeriksa->menunggu",
    "memeriksa->disetujui",
    "disetujui->memeriksa",
    "disetujui->terkirim",
  ]);
  assert.deepEqual(legalEdges, expectedLegal);

  for (const from of INCIDENT_STATUSES) {
    for (const to of INCIDENT_STATUSES) {
      if (legalEdges.has(`${from}->${to}`)) continue;
      assert.equal(canTransition(from, to, gate2), false, `${from}->${to}`);
      assert.equal(canTransition(from, to, delivery), false, `${from}->${to}`);
      const result = transition(from, to, gate2);
      assert.equal(result.ok, false, `${from}->${to}`);
      if (!result.ok) {
        assert.equal(result.code, "illegal_transition", `${from}->${to}`);
      }
    }
  }
});

test("assertTransition returns success and throws for illegal transitions", () => {
  const ok = assertTransition("menunggu", "memeriksa");
  assert.equal(ok.ok, true);
  assert.equal(ok.invalidatesApproval, false);

  assert.doesNotThrow(() =>
    assertTransition("memeriksa", "disetujui", gate2),
  );
  assert.doesNotThrow(() => assertTransition("disetujui", "terkirim", delivery));

  assert.throws(
    () => assertTransition("menunggu", "disetujui", gate2),
    (error: unknown) => {
      assert.ok(error instanceof IncidentTransitionError);
      assert.equal(error.name, "IncidentTransitionError");
      assert.equal(error.code, "illegal_transition");
      assert.equal(error.from, "menunggu");
      assert.equal(error.to, "disetujui");
      return true;
    },
  );

  assert.throws(
    () => assertTransition("memeriksa", "disetujui"),
    (error: unknown) =>
      error instanceof IncidentTransitionError &&
      error.code === "gate2_approval_required",
  );

  assert.throws(
    () => assertTransition("disetujui", "terkirim"),
    (error: unknown) =>
      error instanceof IncidentTransitionError &&
      error.code === "delivery_event_required",
  );
});

test("full legal path: menunggu -> memeriksa -> disetujui -> terkirim", () => {
  const statuses: IncidentStatus[] = ["menunggu", "memeriksa", "disetujui", "terkirim"];
  assert.equal(canTransition(statuses[0], statuses[1]), true);
  assert.equal(canTransition(statuses[1], statuses[2], gate2), true);
  assert.equal(canTransition(statuses[2], statuses[3], delivery), true);
});
