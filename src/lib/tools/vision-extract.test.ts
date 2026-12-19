import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createDemoRepository } from "../db/demo-repository";
import {
  makeTestConfig,
  makeTestIncident,
  testNow,
} from "../domain/test-helpers";
import { createLocalStorage } from "../storage/local-storage";
import { buildEffectiveVisionInput, executeTool, resolveFixtureHint } from "./index";

process.env.BELA_VISION_MODE = "fixture";
process.env.BELA_FIXTURE_CASES_DIR = path.resolve(process.cwd(), "fixtures", "cases");
process.env.BELA_REFERENCE_DATE = "2026-12-19";

test("vision.extract maps fileName to fixture hint, modeUsed from extraction, unreadable is ok", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-vision-"));
  try {
    const now = testNow();
    const config = makeTestConfig({
      BELA_DATA_DIR: dir,
      BELA_TOOL_MODE: "fixture",
      BELA_VISION_MODE: "fixture",
    });
    const repo = createDemoRepository({ filePath: null, now: () => now });
    const storage = createLocalStorage(path.join(dir, "storage"));
    const ctx = { repo, storage, config, now: () => now };

    const mapped = resolveFixtureHint({
      evidenceId: "ev_01",
      kind: "screenshot_chat",
      storageKey: "incidents/inc/evidence/ev_01",
      mimeType: "image/png",
      sha256: "sha-tidak-cocok",
      fileName: "fixtures/screenshots/sintetis-01-chat.png",
    });
    assert.equal(mapped?.caseId, "case_sintetis_01");
    assert.equal(mapped?.hint, "fixture:case_sintetis_01:ev_01");

    const effective = buildEffectiveVisionInput(
      {
        evidenceId: "ev_01",
        kind: "screenshot_chat",
        storageKey: "incidents/inc/evidence/ev_01",
        mimeType: "image/png",
        sha256: "sha-tidak-cocok",
        fileName: "sintetis-02-bukti-kurang.png",
      },
      now,
    );
    assert.deepEqual(effective.hints, ["fixture:case_sintetis_02:ev_01"]);
    assert.equal(effective.referenceDate, "2026-12-19");

    const incident = makeTestIncident();
    const res = await executeTool(
      "vision.extract",
      {
        evidenceId: "ev_01",
        kind: "screenshot_chat",
        storageKey: "incidents/inc/evidence/ev_01",
        mimeType: "image/png",
        sha256: "sha-tidak-cocok",
        fileName: "sintetis-01-chat.png",
      },
      { ...ctx, incident },
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.output.unreadable, false);
      assert.equal(res.output.extraction.mode, "mock_vision");
      assert.equal(res.modeUsed, "mock_vision");
      assert.ok(res.output.fields.some((f) => f.path === "incident.lossAmount"));
    }
    // unreadable bukan kegagalan tool: ok:true dengan warnings/errors jujur.
    const unknown = await executeTool(
      "vision.extract",
      {
        evidenceId: "ev_99",
        kind: "screenshot_chat",
        storageKey: "incidents/inc/evidence/ev_99",
        mimeType: "image/png",
        sha256: "sha-asing",
        fileName: "berkas-tidak-dikenal.png",
      },
      ctx,
    );
    assert.equal(unknown.ok, true);
    if (unknown.ok) {
      assert.equal(unknown.output.unreadable, true);
      assert.equal(unknown.output.extraction.mode, "gagal");
      assert.equal(unknown.modeUsed, "gagal");
      assert.ok(unknown.output.extraction.warnings.length > 0);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
