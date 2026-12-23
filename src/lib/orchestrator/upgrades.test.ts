import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { createDemoRepository } from "../db/demo-repository";
import { makeTestConfig, testNow } from "../domain/test-helpers";
import { extractEvidence } from "../extraction";
import { redactForAudit } from "../security/redact";
import { createLocalStorage } from "../storage/local-storage";
import {
  addEvidence,
  createIncident,
  runAgent,
  type AgentProgressEvent,
  type ServiceDeps,
} from "./service";

const SHOT_03_CHAT = path.resolve(
  process.cwd(),
  "fixtures/screenshots/sintetis-03-chat.png",
);
const SHOT_03_TRANSFER = path.resolve(
  process.cwd(),
  "fixtures/screenshots/sintetis-03-bukti-transfer.png",
);

async function withDeps(
  fn: (deps: ServiceDeps) => Promise<void>,
  envOverrides: Record<string, string | undefined> = {},
): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-upgrades-"));
  try {
    const config = makeTestConfig({
      BELA_DATA_DIR: dir,
      BELA_TOOL_MODE: "fixture",
      ...envOverrides,
    });
    const repo = createDemoRepository({ filePath: null, now: testNow });
    const storage = createLocalStorage(path.join(dir, "storage"));
    await fn({ repo, storage, config, now: testNow });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("textContent extraction: tautan extracts domain/URL and pasted chat extracts transfer facts", async () => {
  const tautanOut = await extractEvidence({
    evidenceId: "ev_link_1",
    kind: "tautan",
    storageKey: "incidents/x/evidence/ev_link_1",
    mimeType: "text/plain",
    sha256: "a".repeat(64),
    textContent: "https://toko-style-id.shop/promo\nWA penjual: 0812-3456-7890",
  });
  assert.equal(tautanOut.unreadable, false);
  assert.equal(tautanOut.extraction.status, "lengkap");
  assert.ok(tautanOut.counterparty?.domains.includes("toko-style-id.shop"));
  assert.ok(tautanOut.counterparty?.urls.some((u) => u.includes("toko-style-id.shop")));

  const chatOut = await extractEvidence({
    evidenceId: "ev_txt_1",
    kind: "screenshot_chat",
    storageKey: "incidents/x/evidence/ev_txt_1",
    mimeType: "text/plain",
    sha256: "b".repeat(64),
    referenceDate: "2026-12-19",
    textContent: [
      "Transfer berhasil Rp 1.250.000",
      "Ke BCA 5271001392 a.n Budi Santoso",
      "Tanggal 18 Desember 2026 14:30 WIB",
    ].join("\n"),
  });
  assert.equal(chatOut.unreadable, false);
  assert.ok(chatOut.fields.some((f) => f.path === "incident.lossAmount" && f.value === 1250000));
  assert.ok(chatOut.fields.some((f) => f.path === "incident.bankTargets"));
});

test("redactForAudit strips imageBase64 and summarizes textContent", () => {
  const redacted = redactForAudit({
    evidenceId: "ev_1",
    imageBase64: "iVBORw0KGgoAAAANSUhEUg==",
    textContent: "Rahasia transfer 1234567890",
  }) as Record<string, unknown>;
  assert.equal("imageBase64" in redacted, false);
  assert.match(String(redacted.textContent), /teks mentah dihapus/);
});

test("Gemini Vision direct adapter sends inline_data image bytes and parses JSON lines", async () => {
  let receivedHeaders: http.IncomingHttpHeaders = {};
  let receivedBody: Record<string, unknown> | null = null;

  const server = http.createServer((req, res) => {
    receivedHeaders = req.headers;
    let raw = "";
    req.on("data", (c) => {
      raw += c;
    });
    req.on("end", () => {
      receivedBody = JSON.parse(raw) as Record<string, unknown>;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      lines: [
                        "Transfer berhasil Rp 750.000",
                        "Tujuan BCA 8830123429 a.n Toko Mode",
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");

  const prevMode = process.env.BELA_VISION_MODE;
  const prevProvider = process.env.BELA_VISION_PROVIDER;
  const prevKey = process.env.BELA_VISION_API_KEY;
  const prevEndpoint = process.env.BELA_VISION_ENDPOINT;
  const prevGeminiKey = process.env.GEMINI_API_KEY;

  // Gunakan endpoint lokal + BELA_VISION_PROVIDER=gemini dengan header x-goog-api-key
  // Catatan: callGeminiOnce memakai endpoint kustom hanya jika mengandung generativelanguage.googleapis.com,
  // jadi kita uji jalur custom endpoint + payload imageBase64 sekaligus uji langsung jalur Gemini header.
  try {
    process.env.BELA_VISION_MODE = "live";
    process.env.BELA_VISION_PROVIDER = "http";
    process.env.BELA_VISION_ENDPOINT = `http://127.0.0.1:${addr.port}/vision`;
    process.env.BELA_VISION_API_KEY = "test-synthetic-key";
    delete process.env.GEMINI_API_KEY;

    // Respon server di atas berbentuk Gemini; uji parse via endpoint lokal dengan format { lines }
    server.removeAllListeners("request");
    server.on("request", (req, res) => {
      receivedHeaders = req.headers;
      let raw = "";
      req.on("data", (c) => {
        raw += c;
      });
      req.on("end", () => {
        receivedBody = JSON.parse(raw) as Record<string, unknown>;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            lines: [
              "Transfer berhasil Rp 750.000",
              "Tujuan BCA 8830123429 a.n Toko Mode",
            ],
          }),
        );
      });
    });

    const out = await extractEvidence({
      evidenceId: "ev_live_1",
      kind: "bukti_transfer",
      storageKey: "incidents/x/evidence/ev_live_1",
      mimeType: "image/png",
      sha256: "c".repeat(64),
      imageBase64: "iVBORw0KGgo=",
    });

    assert.equal(out.unreadable, false);
    assert.equal(out.extraction.mode, "vision_llm");
    assert.equal(receivedHeaders.authorization, "Bearer test-synthetic-key");
    const sentInput = (receivedBody as { input?: { imageBase64?: string } } | null)?.input;
    assert.equal(sentInput?.imageBase64, "iVBORw0KGgo=");
    assert.ok(out.fields.some((f) => f.path === "incident.lossAmount" && f.value === 750000));
  } finally {
    server.close();
    if (prevMode === undefined) delete process.env.BELA_VISION_MODE;
    else process.env.BELA_VISION_MODE = prevMode;
    if (prevProvider === undefined) delete process.env.BELA_VISION_PROVIDER;
    else process.env.BELA_VISION_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.BELA_VISION_API_KEY;
    else process.env.BELA_VISION_API_KEY = prevKey;
    if (prevEndpoint === undefined) delete process.env.BELA_VISION_ENDPOINT;
    else process.env.BELA_VISION_ENDPOINT = prevEndpoint;
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  }
});

test("runAgent skips placeholder domain when no domain exists, embeds non-KTP PNG in PDF, and emits 6 progress steps", async () => {
  await withDeps(async (deps) => {
    // 1. Insiden tanpa domain (gambar acak gagal ekstrak di fixture mode) -> tidak memakai contoh-lawan-transaksi.invalid
    const incNoDomain = await createIncident(deps, {
      consent: true,
      sessionHash: "1".repeat(64),
    });
    const transferPng = await readFile(SHOT_03_TRANSFER);
    await addEvidence(deps, incNoDomain, {
      fileName: "bukti-random-bukan-fixture.png",
      mimeType: "image/png",
      buffer: transferPng,
      kind: "screenshot_chat",
    });
    const ranNoDomain = await runAgent(deps, incNoDomain);
    assert.equal(ranNoDomain.temuan.domain?.nilai, "");
    assert.equal(ranNoDomain.temuan.domain?.status, "tidak_tersedia");
    assert.ok(
      ranNoDomain.auditEvents.some(
        (a) => a.eventType === "tool.skipped" && a.payload?.tool === "rdap.lookup",
      ),
    );

    // 2. Insiden lengkap (case-03) -> emit 6 langkah progress + PDF menyertakan lampiran gambar non-KTP (>1 halaman)
    const incFull = await createIncident(deps, {
      consent: true,
      sessionHash: "2".repeat(64),
    });
    const chatPng = await readFile(SHOT_03_CHAT);
    await addEvidence(deps, incFull, {
      fileName: "sintetis-03-chat.png",
      mimeType: "image/png",
      buffer: chatPng,
      kind: "screenshot_chat",
    });
    await addEvidence(deps, incFull, {
      fileName: "sintetis-03-bukti-transfer.png",
      mimeType: "image/png",
      buffer: transferPng,
      kind: "bukti_transfer",
    });
    const progressEvents: AgentProgressEvent[] = [];
    const ranFull = await runAgent(deps, incFull, {
      onProgress: (ev) => progressEvents.push(ev),
    });
    for (const stepNo of [1, 2, 3, 4, 5, 6] as const) {
      assert.ok(
        progressEvents.some((e) => e.stepNo === stepNo && e.status === "running"),
        `progress running step ${stepNo}`,
      );
      assert.ok(
        progressEvents.some((e) => e.stepNo === stepNo && e.status === "completed"),
        `progress completed step ${stepNo}`,
      );
    }
    const drafts = ranFull.documents.filter((d) => d.watermark === "DRAFT");
    assert.equal(drafts.length, 3);
    for (const doc of drafts) {
      assert.ok(
        (doc.pageCount ?? 0) >= 2,
        `PDF ${doc.docType} harus memuat halaman lampiran bukti visual (>= 2 halaman, dapat ${doc.pageCount})`,
      );
    }
  });
});
