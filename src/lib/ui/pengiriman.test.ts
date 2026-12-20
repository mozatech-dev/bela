import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INTERVAL_POLLING_PENGIRIMAN_MS,
  bolehKirimSekarang,
  lanjutkanPollingSetelahRespons,
  pengirimanGagalServer,
  perluPollingPengiriman,
  sedangMengirimServer,
} from "./pengiriman";
import type { PengirimanUI, StatusInsiden, SubStatus } from "./types";

function insiden(
  status: StatusInsiden,
  subStatus: SubStatus | null,
  statusKirim: PengirimanUI["status"],
) {
  return {
    status,
    subStatus,
    pengiriman: {
      status: statusKirim,
      emailBank: "bank-demo@bela.example.invalid",
      subjek: null,
      lampiran: [],
      pesanId: null,
      dikirimPada: null,
      error: statusKirim === "gagal" ? "SMTP timeout" : null,
      followUp: { dijadwalkan: false, pada: null },
    } satisfies PengirimanUI,
  };
}

test("pengiriman server: subStatus sedang_mengirim dianggap busy", () => {
  const x = insiden("disetujui", "sedang_mengirim", "mengirim");
  assert.equal(sedangMengirimServer(x), true);
  assert.equal(perluPollingPengiriman(x), true);
  assert.equal(bolehKirimSekarang(x, false), false);
  assert.equal(INTERVAL_POLLING_PENGIRIMAN_MS, 1500);
});

test("pengiriman server: pengiriman.status mengirim saja tetap busy (refresh)", () => {
  const x = insiden("disetujui", "siap_dikirim", "mengirim");
  assert.equal(sedangMengirimServer(x), true);
  assert.equal(perluPollingPengiriman(x), true);
  assert.equal(bolehKirimSekarang(x, false), false);
});

test("setelah terkirim/gagal polling berhenti dan kirim ulang sesuai status", () => {
  const sent = insiden("terkirim", null, "terkirim");
  assert.equal(sedangMengirimServer(sent), false);
  assert.equal(perluPollingPengiriman(sent), false);
  assert.equal(lanjutkanPollingSetelahRespons(sent), false);
  assert.equal(pengirimanGagalServer(sent), false);

  const fail = insiden("disetujui", "siap_dikirim", "gagal");
  assert.equal(sedangMengirimServer(fail), false);
  assert.equal(perluPollingPengiriman(fail), false);
  assert.equal(lanjutkanPollingSetelahRespons(fail), false);
  assert.equal(pengirimanGagalServer(fail), true);
  assert.equal(bolehKirimSekarang(fail, false), true);
  assert.equal(bolehKirimSekarang(fail, true), false);

  const siap = insiden("disetujui", "siap_dikirim", "belum");
  assert.equal(sedangMengirimServer(siap), false);
  assert.equal(bolehKirimSekarang(siap, false), true);
});

test("status selain disetujui tidak memicu busy/polling kirim", () => {
  const menunggu = insiden("menunggu", "menunggu_persetujuan", "belum");
  assert.equal(sedangMengirimServer(menunggu), false);
  assert.equal(perluPollingPengiriman(menunggu), false);
  assert.equal(bolehKirimSekarang(menunggu, false), false);
  assert.equal(sedangMengirimServer(null), false);
});
