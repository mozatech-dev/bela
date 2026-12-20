import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { BelaConfig } from "../config";
import { createDemoRepository } from "../db/demo-repository";
import type { BelaRepository } from "../db/repository";
import {
  makeTestConfig,
  makeTestIncident,
  testNow,
  TEST_NOW_ISO,
} from "../domain/test-helpers";
import { createLocalStorage } from "../storage/local-storage";
import type { ObjectStorage } from "../storage/storage";
import {
  executeTool,
  fixtureRdapLookup,
  fixtureWebriskLookup,
  LAPORAN_DISCLAIMER,
  redactToolInput,
} from "./index";

interface TestEnv {
  dir: string;
  repo: BelaRepository;
  storage: ObjectStorage;
  config: BelaConfig;
}

async function withEnv(
  fn: (env: TestEnv) => Promise<void>,
  configEnv: Record<string, string | undefined> = {},
): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-tools-"));
  try {
    const config = makeTestConfig({
      BELA_DATA_DIR: dir,
      BELA_TOOL_MODE: "fixture",
      ...configEnv,
    });
    await fn({
      dir,
      repo: createDemoRepository({ filePath: null, now: testNow }),
      storage: createLocalStorage(path.join(dir, "storage")),
      config,
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("rdap.lookup fixture deterministic, cached, and records tool call/audit", async () => {
  await withEnv(async ({ repo, storage, config }) => {
    const now = testNow();
    const ctx = { repo, storage, config, now: () => now };

    const first = await executeTool(
      "rdap.lookup",
      { domain: "toko-style-id.shop" },
      ctx,
    );
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.modeUsed, "fixture");
    assert.equal(first.cached, false);
    assert.equal(first.output.domain, "toko-style-id.shop");
    assert.equal(first.output.ageDays, 2);
    assert.equal(first.output.registrar, "Registrar Sintetis (DEMO)");
    assert.ok(first.output.registeredAt);
    assert.equal(
      Date.parse(first.output.registeredAt as string),
      now.getTime() - 2 * 24 * 60 * 60 * 1000,
    );
    assert.equal(first.output.fetchedAt, now.toISOString());
    assert.ok(first.output.statuses.length > 0);

    const second = await executeTool(
      "rdap.lookup",
      { domain: "toko-style-id.shop" },
      ctx,
    );
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.cached, true);
      assert.deepEqual(second.output, first.output);
    }

    // Domain tak dikenal di mode fixture: jujur unknown/not_configured,
    // tidak mengarang umur 400 hari.
    const other = await executeTool(
      "rdap.lookup",
      { domain: "contoh-domain.test" },
      ctx,
    );
    assert.equal(other.ok, false);
    if (!other.ok) assert.equal(other.error.code, "not_configured");
    const unknownFixture = fixtureRdapLookup("contoh-domain.test", now);
    assert.equal(unknownFixture.ageDays, null);
    assert.equal(unknownFixture.registeredAt, null);
    assert.equal(unknownFixture.registrar, null);
    assert.equal(unknownFixture.error, "not_configured");

    // Determinisme fungsi fixture langsung dengan now sama.
    assert.deepEqual(
      fixtureRdapLookup("toko-style-id.shop", now),
      fixtureRdapLookup("toko-style-id.shop", now),
    );

    // Input domain tidak valid -> error terstruktur (tidak melempar).
    const bad = await executeTool(
      "rdap.lookup",
      { domain: "bukan domain valid" },
      ctx,
    );
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error.code, "invalid_input");

    // Pencatatan toolCalls + audit saat ctx.incident diberikan.
    const incident = makeTestIncident({
      auditEvents: [
        {
          id: "aud-0001",
          incidentId: "inc_test_1",
          actorType: "system",
          actorRef: null,
          eventType: "incident.created",
          payload: {},
          createdAt: TEST_NOW_ISO,
        },
      ],
    });
    const res = await executeTool(
      "rdap.lookup",
      { domain: "toko-style-id.shop" },
      { ...ctx, incident },
    );
    assert.equal(res.ok, true);
    assert.equal(incident.toolCalls.length, 1);
    assert.equal(incident.toolCalls[0].tool, "rdap.lookup");
    assert.equal(incident.toolCalls[0].status, "ok");
    assert.equal(incident.toolCalls[0].cached, true);
    assert.deepEqual(incident.toolCalls[0].inputRedacted, {
      domain: "toko-style-id.shop",
    });
    assert.ok(incident.toolCalls[0].output);
    assert.equal(incident.auditEvents.length, 2);
    assert.equal(incident.auditEvents[0].eventType, "incident.created");
    assert.equal(incident.auditEvents[1].id, "aud-0002");
    assert.equal(incident.auditEvents[1].actorType, "tool");
    assert.equal(incident.auditEvents[1].eventType, "tool.called");
    assert.equal(incident.auditEvents[1].payload.tool, "rdap.lookup");

    const errIncident = makeTestIncident();
    const errRes = await executeTool(
      "rdap.lookup",
      { domain: "bukan domain valid" },
      { ...ctx, incident: errIncident },
    );
    assert.equal(errRes.ok, false);
    assert.equal(errIncident.toolCalls.length, 1);
    assert.equal(errIncident.toolCalls[0].status, "error");
    assert.equal(errIncident.toolCalls[0].errorCode, "invalid_input");
  });
});

test("webrisk.lookup fixture mapping; unknown is never safe; auto falls back honestly", async () => {
  await withEnv(async ({ repo, storage, config }) => {
    const now = testNow();
    const ctx = { repo, storage, config, now: () => now };

    const suspicious = await executeTool(
      "webrisk.lookup",
      { url: "https://toko-style-id.shop/checkout" },
      ctx,
    );
    assert.equal(suspicious.ok, true);
    if (suspicious.ok) {
      assert.equal(suspicious.output.verdict, "suspicious");
      assert.deepEqual(suspicious.output.threatTypes, ["SOCIAL_ENGINEERING"]);
      assert.equal(suspicious.output.source, "webrisk");
      assert.equal(suspicious.output.checkedAt, now.toISOString());
    }

    for (const url of ["https://example.com/a", "https://toko.invalid/x"]) {
      const safe = await executeTool("webrisk.lookup", { url }, ctx);
      assert.equal(safe.ok, true, url);
      if (safe.ok) {
        assert.equal(safe.output.verdict, "safe");
        assert.deepEqual(safe.output.threatTypes, []);
      }
    }

    // URL tak dikenal: fixture tidak mengklaim safe.
    const rawUnknown = fixtureWebriskLookup(
      "https://tidak-dikenal.xyz/path",
      now,
    );
    assert.equal(rawUnknown.verdict, "unknown");
    assert.equal(rawUnknown.error, "not_configured");
    const unknown = await executeTool(
      "webrisk.lookup",
      { url: "https://tidak-dikenal.xyz/path" },
      ctx,
    );
    assert.equal(unknown.ok, false);
    if (!unknown.ok) {
      assert.equal(unknown.error.code, "not_configured");
    }

    const invalid = await executeTool(
      "webrisk.lookup",
      { url: "ftp://example.com/file" },
      ctx,
    );
    assert.equal(invalid.ok, false);
    if (!invalid.ok) assert.equal(invalid.error.code, "invalid_input");
  });

  // Mode live tanpa WEBRISK_API_KEY -> not_configured (jujur, tanpa jaringan).
  await withEnv(
    async ({ repo, storage, config }) => {
      const res = await executeTool(
        "webrisk.lookup",
        { url: "https://example.com/a" },
        { repo, storage, config, now: testNow },
      );
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.error.code, "not_configured");
    },
    { BELA_TOOL_MODE: "live" },
  );

  // Mode auto: live tidak terkonfigurasi -> fallback fixture dengan penanda.
  await withEnv(
    async ({ repo, storage, config }) => {
      const ctx = { repo, storage, config, now: testNow };
      const res = await executeTool(
        "webrisk.lookup",
        { url: "https://example.com/a" },
        ctx,
      );
      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.modeUsed, "fixture_fallback");
        assert.ok(res.warning && /fixture/i.test(res.warning));
        assert.equal(res.output.verdict, "safe");
      }
      const again = await executeTool(
        "webrisk.lookup",
        { url: "https://example.com/a" },
        ctx,
      );
      assert.equal(again.ok, true);
      if (again.ok) {
        assert.equal(again.modeUsed, "fixture_fallback");
        assert.equal(again.cached, true);
      }
    },
    { BELA_TOOL_MODE: "auto" },
  );
});

test("laporan.search fixtures: matches masked, phone normalized, no-match ok", async () => {
  await withEnv(async ({ repo, storage, config }) => {
    const now = testNow();
    const ctx = { repo, storage, config, now: () => now };

    const res = await executeTool(
      "laporan.search",
      {
        accounts: [
          {
            bank: "Bank Sintetis Nusantara (DEMO)",
            accountNumber: "000000000001",
          },
        ],
        phones: ["+6280000000001"],
      },
      ctx,
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.modeUsed, "fixture");
    assert.equal(res.output.checkedAt, now.toISOString());
    assert.equal(res.output.disclaimer, LAPORAN_DISCLAIMER);
    assert.equal(res.output.matches.length, 2);
    const accountMatch = res.output.matches.find((m) => m.kind === "account");
    assert.ok(accountMatch);
    assert.equal(accountMatch?.accountNumberMasked, "0000••••001");
    assert.equal(accountMatch?.reportCount, 7);
    assert.equal(accountMatch?.source, "synthetic_demo_db");
    assert.equal(accountMatch?.synthetic, true);
    const phoneMatch = res.output.matches.find((m) => m.kind === "phone");
    assert.ok(phoneMatch);
    assert.equal(phoneMatch?.phoneMasked, "0800••••001");

    const none = await executeTool(
      "laporan.search",
      {
        accounts: [{ accountNumber: "999999999999" }],
        phones: ["081299999999"],
      },
      ctx,
    );
    assert.equal(none.ok, true);
    if (none.ok) {
      assert.deepEqual(none.output.matches, []);
      assert.equal(none.output.disclaimer, LAPORAN_DISCLAIMER);
    }
  });
});

test("redactToolInput omits binary, truncates long strings, and redacts secrets", () => {
  const long = "x".repeat(900);
  const redacted = redactToolInput({
    bytes: Buffer.from([1, 2, 3]),
    uint8: new Uint8Array([4, 5]),
    note: long,
    password: "rahasia",
    nested: { token: "abc", arr: [long, { authorization: "Bearer z" }] },
  });
  assert.equal(redacted.bytes, "[binary omitted]");
  assert.equal(redacted.uint8, "[binary omitted]");
  assert.equal(redacted.note, `${"x".repeat(497)}...`);
  assert.equal((redacted.note as string).length, 500);
  assert.equal(redacted.password, "[redacted]");
  const nested = redacted.nested as Record<string, unknown>;
  assert.equal(nested.token, "[redacted]");
  const arr = nested.arr as unknown[];
  assert.equal((arr[0] as string).length, 500);
  assert.equal((arr[1] as Record<string, unknown>).authorization, "[redacted]");
});
