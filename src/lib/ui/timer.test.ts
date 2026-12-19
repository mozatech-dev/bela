import { test } from "node:test";
import assert from "node:assert/strict";
import { hitungTimerMs, timerBeku, timerSedangBerjalan } from "./timer";
import type { TimerUI } from "./types";

function timer(overrides: Partial<TimerUI>): TimerUI {
  return {
    mulaiPada: null,
    berhentiPada: null,
    durasiMs: null,
    totalSampaiTerkirimMs: null,
    targetMs: 300000,
    sumber: "belum",
    ...overrides,
  };
}

test("timer belum mulai bernilai 0", () => {
  const t = timer({});
  assert.equal(timerSedangBerjalan(t), false);
  assert.equal(timerBeku(t), false);
  assert.equal(hitungTimerMs(t, Date.parse("2026-12-19T10:00:00Z")), 0);
});

test("timer berjalan dihitung dari mulaiPada server", () => {
  const t = timer({ mulaiPada: "2026-12-19T09:00:00+07:00", sumber: "server" });
  assert.equal(timerSedangBerjalan(t), true);
  assert.equal(timerBeku(t), false);
  // 09:00 WIB = 02:00Z; 09:03:12 WIB = 02:03:12Z
  assert.equal(hitungTimerMs(t, Date.parse("2026-12-19T02:03:12Z")), 192000);
});

test("timer beku saat berhentiPada/durasiMs ada", () => {
  const t = timer({
    mulaiPada: "2026-12-19T09:00:00+07:00",
    berhentiPada: "2026-12-19T09:03:12+07:00",
    durasiMs: 192000,
    sumber: "server",
  });
  assert.equal(timerSedangBerjalan(t), false);
  assert.equal(timerBeku(t), true);
  assert.equal(hitungTimerMs(t, Date.parse("2026-12-19T11:00:00Z")), 192000);
});
