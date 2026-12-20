import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createDemoRepository } from "../db/demo-repository";
import { makeTestConfig } from "../domain/test-helpers";
import { createLocalStorage } from "../storage/local-storage";
import {
  addEvidence,
  createIncident,
  resolveReferenceDate,
  runAgent,
  type ServiceDeps,
} from "./service";

test("resolveReferenceDate: env BELA_REFERENCE_DATE valid meng-override tanggal sistem", () => {
  const now = new Date(2026, 11, 20, 10, 0, 0); // 20 Des 2026 lokal
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "2026-12-19" }),
    "2026-12-19",
  );
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "  2026-12-19  " }),
    "2026-12-19",
  );
});

test("resolveReferenceDate: env kosong/tidak valid diabaikan, fallback tanggal lokal", () => {
  const now = new Date(2026, 11, 20, 10, 0, 0);
  assert.equal(resolveReferenceDate(now, {}), "2026-12-20");
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "" }),
    "2026-12-20",
  );
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "kemarin" }),
    "2026-12-20",
  );
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "2026-02-30" }),
    "2026-12-20",
  );
  assert.equal(
    resolveReferenceDate(now, { BELA_REFERENCE_DATE: "2026-13-01" }),
    "2026-12-20",
  );
});

test("regresi F-QA-06: agen memakai BELA_REFERENCE_DATE untuk tanggal relatif (case_sintetis_08)", async () => {
  const prevVision = process.env.BELA_VISION_MODE;
  const prevCases = process.env.BELA_FIXTURE_CASES_DIR;
  const prevRef = process.env.BELA_REFERENCE_DATE;
  process.env.BELA_VISION_MODE = "fixture";
  process.env.BELA_FIXTURE_CASES_DIR = path.resolve(
    process.cwd(),
    "fixtures",
    "cases",
  );
  process.env.BELA_REFERENCE_DATE = "2026-12-19";

  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-refdate-"));
  try {
    // Jam sistem sengaja 20 Des 2026; env menentukan tanggal acuan 19 Des 2026.
    const now = new Date(2026, 11, 20, 10, 0, 0);
    const storageDir = path.join(dir, "storage");
    const config = makeTestConfig({
      BELA_DATA_DIR: dir,
      BELA_STORAGE_DIR: storageDir,
      BELA_TOOL_MODE: "fixture",
      BELA_DELIVERY_MODE: "sandbox",
      BELA_VISION_MODE: "fixture",
      BELA_FIXTURE_CASES_DIR: process.env.BELA_FIXTURE_CASES_DIR,
    });
    const repo = createDemoRepository({ filePath: null, now: () => now });
    const storage = createLocalStorage(storageDir);
    const deps: ServiceDeps = { repo, storage, config, now: () => now };

    const rec = await createIncident(deps, {
      consent: true,
      sessionHash: "b".repeat(64),
      victim: {
        name: "Rina Kartika",
        phone: "0812-0000-0001",
        email: "rina.sintetis@contoh.test",
      },
    });
    const bytes = await readFile(
      path.resolve(process.cwd(), "fixtures", "screenshots", "sintetis-08-chat.png"),
    );
    await addEvidence(deps, rec, {
      fileName: "sintetis-08-chat.png",
      mimeType: "image/png",
      buffer: bytes,
    });
    await runAgent(deps, rec);

    // Fixture case-08: "kemarin" relatif terhadap referenceDate 2026-12-19 → 2026-12-18.
    const occurredAt = rec.reportDraft.incident.occurredAt;
    assert.equal(occurredAt.value, "2026-12-18");
    assert.notEqual(occurredAt.value, "2026-12-19");
  } finally {
    await rm(dir, { recursive: true, force: true });
    if (prevVision === undefined) delete process.env.BELA_VISION_MODE;
    else process.env.BELA_VISION_MODE = prevVision;
    if (prevCases === undefined) delete process.env.BELA_FIXTURE_CASES_DIR;
    else process.env.BELA_FIXTURE_CASES_DIR = prevCases;
    if (prevRef === undefined) delete process.env.BELA_REFERENCE_DATE;
    else process.env.BELA_REFERENCE_DATE = prevRef;
  }
});


test("L3-11: resolveReferenceDate memakai Asia/Jakarta pada host UTC (boundary 17:00 UTC)", () => {
  // Host UTC: 20 Des 16:59 UTC masih 20 Des WIB; 17:00 UTC sudah 21 Des WIB.
  assert.equal(resolveReferenceDate(new Date("2026-12-20T16:59:59Z"), {}), "2026-12-20");
  assert.equal(resolveReferenceDate(new Date("2026-12-20T17:00:00Z"), {}), "2026-12-21");
  assert.equal(resolveReferenceDate(new Date("2026-12-20T17:57:00Z"), {}), "2026-12-21");
  // Override timezone eksplisit tersedia (mis. UTC).
  assert.equal(
    resolveReferenceDate(new Date("2026-12-20T17:57:00Z"), { BELA_REFERENCE_TIMEZONE: "UTC" }),
    "2026-12-20",
  );
  // Env BELA_REFERENCE_DATE tetap menang atas timezone.
  assert.equal(
    resolveReferenceDate(new Date("2026-12-20T17:57:00Z"), {
      BELA_REFERENCE_DATE: "2026-12-19",
      BELA_REFERENCE_TIMEZONE: "UTC",
    }),
    "2026-12-19",
  );
});
