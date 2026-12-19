import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createLocalStorage, InvalidStorageKeyError } from "./local-storage";

test("local storage put/get/list/delete/deletePrefix with sha256", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-storage-"));
  try {
    const root = path.join(dir, "nested", "storage-root");
    const storage = createLocalStorage(root);
    // Malas: direktori tidak dibuat sebelum put.
    assert.equal(existsSync(root), false);

    const buf = Buffer.from("halo sintetis", "utf8");
    const put = await storage.put("incidents/inc1/evidence/ev_01", buf);
    assert.equal(existsSync(root), true);
    assert.equal(put.key, "incidents/inc1/evidence/ev_01");
    assert.equal(put.size, buf.byteLength);
    assert.equal(
      put.sha256,
      createHash("sha256").update(buf).digest("hex"),
    );

    const got = await storage.get("incidents/inc1/evidence/ev_01");
    assert.ok(got);
    assert.equal(got.toString("utf8"), "halo sintetis");
    assert.equal(await storage.get("incidents/inc1/evidence/missing"), null);

    const strPut = await storage.put(
      "incidents/inc1/documents/doc_1-DRAFT.pdf",
      "isi ketiga",
    );
    assert.equal(strPut.size, Buffer.byteLength("isi ketiga", "utf8"));
    const binPut = await storage.put(
      "incidents/inc1/followups/fu_1.ics",
      new Uint8Array([1, 2, 3]),
    );
    assert.equal(binPut.size, 3);

    const all = await storage.list();
    assert.deepEqual(all, [
      "incidents/inc1/documents/doc_1-DRAFT.pdf",
      "incidents/inc1/evidence/ev_01",
      "incidents/inc1/followups/fu_1.ics",
    ]);
    const docKeys = await storage.list("incidents/inc1/documents/");
    assert.deepEqual(docKeys, ["incidents/inc1/documents/doc_1-DRAFT.pdf"]);
    assert.deepEqual(await storage.list("tidak-ada/"), []);

    await storage.delete("incidents/inc1/evidence/ev_01");
    assert.equal(await storage.get("incidents/inc1/evidence/ev_01"), null);
    await storage.delete("incidents/inc1/evidence/ev_01"); // idempoten

    await storage.deletePrefix("incidents/inc1/followups/");
    assert.equal(await storage.get("incidents/inc1/followups/fu_1.ics"), null);
    assert.deepEqual(await storage.list("incidents/inc1/"), [
      "incidents/inc1/documents/doc_1-DRAFT.pdf",
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("local storage rejects traversal, absolute paths, backslash, and NUL", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-storage-bad-"));
  try {
    const storage = createLocalStorage(path.join(dir, "root"));
    const badKeys = [
      "../evil.txt",
      "incidents/../../evil.txt",
      "/etc/passwd",
      "incidents//x",
      "a/./b",
      "a\\b",
      "a\0b",
      "",
      "..",
    ];
    for (const key of badKeys) {
      await assert.rejects(
        () => storage.put(key, "x"),
        (err: unknown) =>
          err instanceof InvalidStorageKeyError ||
          (err instanceof Error && /tidak valid|kunci/i.test(err.message)),
        `put harus menolak ${JSON.stringify(key)}`,
      );
      await assert.rejects(
        () => storage.get(key),
        InvalidStorageKeyError,
        `get harus menolak ${JSON.stringify(key)}`,
      );
      await assert.rejects(
        () => storage.delete(key),
        InvalidStorageKeyError,
        `delete harus menolak ${JSON.stringify(key)}`,
      );
    }
    await assert.rejects(
      () => storage.put("incidents/../escape.txt", "x"),
      InvalidStorageKeyError,
    );
    assert.equal(existsSync(path.join(dir, "escape.txt")), false);
    await assert.rejects(() => storage.list(".."), InvalidStorageKeyError);
    await assert.rejects(() => storage.list("../x"), InvalidStorageKeyError);
    await assert.rejects(() => storage.list("/abs"), InvalidStorageKeyError);
    await assert.rejects(() => storage.deletePrefix("../x"), InvalidStorageKeyError);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
