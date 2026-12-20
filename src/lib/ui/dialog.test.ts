import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  harusTutupBackdrop,
  perluFokusUlang,
  pulihkanFokusDialog,
} from "./dialog";

test("backdrop hanya menutup bila mouseDown dimulai di backdrop dan bukan disableClose", () => {
  assert.equal(
    harusTutupBackdrop({ targetSama: true, mulaiDiBackdrop: true, disableClose: false }),
    true,
  );
  assert.equal(
    harusTutupBackdrop({ targetSama: true, mulaiDiBackdrop: false, disableClose: false }),
    false,
  );
  assert.equal(
    harusTutupBackdrop({ targetSama: true, mulaiDiBackdrop: true, disableClose: true }),
    false,
  );
  assert.equal(
    harusTutupBackdrop({ targetSama: false, mulaiDiBackdrop: true, disableClose: false }),
    false,
  );
});

test("pulihkanFokusDialog memfokuskan pemicu yang masih terpasang", () => {
  let dipanggil = 0;
  let opsi: { preventScroll?: boolean } | undefined;
  const el = {
    isConnected: true,
    focus(o?: { preventScroll?: boolean }) {
      dipanggil += 1;
      opsi = o;
    },
  };
  assert.equal(pulihkanFokusDialog(el), true);
  assert.equal(dipanggil, 1);
  assert.deepEqual(opsi, { preventScroll: true });

  assert.equal(pulihkanFokusDialog({ ...el, isConnected: false }), false);
  assert.equal(pulihkanFokusDialog(null), false);
  assert.equal(dipanggil, 1);
});

test("perluFokusUlang hanya saat fokus jatuh ke body/kosong", () => {
  const target = { isConnected: true, focus() {} };
  const body = {};
  assert.equal(perluFokusUlang(body, body, target), true);
  assert.equal(perluFokusUlang(null, body, target), true);
  assert.equal(perluFokusUlang({}, body, target), false);
  assert.equal(perluFokusUlang(body, body, { ...target, isConnected: false }), false);
});

test("Dialog menutup backdrop via onClick + preventDefault mousedown dan memulihkan fokus", () => {
  const src = readFileSync(new URL("../../components/Dialog.tsx", import.meta.url), "utf8");
  assert.match(src, /onMouseDown=/);
  assert.match(src, /ev\.preventDefault\(\)/);
  assert.match(src, /onClick=/);
  assert.match(src, /harusTutupBackdrop/);
  assert.match(src, /pulihkanFokusDialog\(restore\)/);
  assert.match(src, /requestAnimationFrame/);
  // Tidak lagi menutup langsung di onMouseDown backdrop.
  assert.doesNotMatch(src, /onMouseDown=\{\(ev\) => \{\s*if \(ev\.target === ev\.currentTarget && !disableClose\) onClose\(\);/);
});
