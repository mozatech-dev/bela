import { test } from "node:test";
import assert from "node:assert/strict";
import { normalisasiInsidenResponse } from "./normalize";
import {
  CAPTION_WAKTU_LAPOR,
  FOLLOWUP_INFO_TANPA_ICS,
  ambilUrlIcs,
  urlIcsAman,
} from "./sent";

test("URL ICS hanya diterima bila same-origin path aman", () => {
  assert.equal(urlIcsAman("/api/incidents/inc_1/followups/fu_1.ics"), "/api/incidents/inc_1/followups/fu_1.ics");
  assert.equal(urlIcsAman("//evil.example/x.ics"), null);
  assert.equal(urlIcsAman("https://evil.example/x.ics"), null);
  assert.equal(urlIcsAman("javascript:alert(1)"), null);
  assert.equal(urlIcsAman(""), null);
  assert.equal(urlIcsAman(undefined), null);
});

test("ambilUrlIcs membaca beberapa bentuk field wajar tanpa mengarang endpoint", () => {
  assert.equal(
    ambilUrlIcs({ icsUrl: "/api/incidents/x/followups/fu.ics" }),
    "/api/incidents/x/followups/fu.ics",
  );
  assert.equal(
    ambilUrlIcs({ icsDownloadUrl: "/api/incidents/x/followups/fu.ics" }),
    "/api/incidents/x/followups/fu.ics",
  );
  assert.equal(
    ambilUrlIcs({ ics: { url: "/api/incidents/x/followups/fu.ics" } }),
    "/api/incidents/x/followups/fu.ics",
  );
  assert.equal(ambilUrlIcs({ icsToken: "incidents/x/followups/fu.ics" }), null);
  assert.equal(ambilUrlIcs({ dijadwalkan: true, pada: "2026-12-21T10:00:00Z" }), null);
  assert.equal(ambilUrlIcs({ icsUrl: "https://evil.example/a.ics" }), null);
});

test("normalisasi pengiriman membaca icsUrl bila API menyediakannya", () => {
  const ins = normalisasiInsidenResponse({
    id: "inc_ics",
    status: "terkirim",
    pengiriman: {
      status: "terkirim",
      followUp: {
        dijadwalkan: true,
        pada: "2026-12-21T10:00:00Z",
        icsDownloadUrl: "/api/incidents/inc_ics/followups/fu_1.ics",
      },
    },
  });
  assert.equal(ins.pengiriman.followUp.icsUrl, "/api/incidents/inc_ics/followups/fu_1.ics");
});

test("normalisasi pengiriman tanpa field ICS tidak mengarang URL", () => {
  const ins = normalisasiInsidenResponse({
    id: "inc_noics",
    status: "terkirim",
    pengiriman: {
      status: "terkirim",
      followUp: { dijadwalkan: true, pada: "2026-12-21T10:00:00Z" },
    },
  });
  assert.equal(ins.pengiriman.followUp.icsUrl, undefined);
  assert.equal(ins.pengiriman.followUp.dijadwalkan, true);
});

test("atribusi angka Sent screen selaras dengan landing dan tidak memakai (IASC/OJK, 2026)", () => {
  assert.match(CAPTION_WAKTU_LAPOR, /80% korban baru melapor ke IASC setelah 12 jam/);
  assert.match(CAPTION_WAKTU_LAPOR, /IASC\/OJK via Kontan, 17 Nov 2026/);
  assert.doesNotMatch(CAPTION_WAKTU_LAPOR, /\(IASC\/OJK, 2026\)/);
  assert.match(FOLLOWUP_INFO_TANPA_ICS, /belum tersedia/);
});
