import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SentScreen from "../../components/SentScreen";
import { normalisasiInsidenResponse } from "./normalize";

function renderSent(followUp: Record<string, unknown>) {
  const insiden = normalisasiInsidenResponse({
    id: "inc_sent",
    status: "terkirim",
    pengiriman: {
      status: "terkirim",
      emailBank: "bank-demo@bela.example.invalid",
      dikirimPada: "2026-12-20T10:00:00Z",
      followUp,
    },
    dokumen: [],
  });
  return renderToStaticMarkup(
    createElement(SentScreen, {
      insiden,
      onCopyDoc: () => {},
      copyingDocId: null,
      onOpenAudit: () => {},
      onDeleteRequest: () => {},
    }),
  );
}

test("L16-06: tanpa icsUrl tidak mengklaim 'Di kalender Anda' dan tidak merender tautan 404", () => {
  const html = renderSent({ dijadwalkan: true, pada: "2026-12-21T10:00:00Z" });
  assert.doesNotMatch(html, /Di kalender Anda \(follow-up lokal\)/);
  assert.match(html, /Unduhan kalender \(\.ics\) belum tersedia saat ini/);
  assert.doesNotMatch(html, /Unduh kalender \(\.ics\)/);
  assert.doesNotMatch(html, /\.ics"/);
});

test("L16-06: dengan icsUrl same-origin dari API, tautan unduhan .ics dirender", () => {
  const html = renderSent({
    dijadwalkan: true,
    pada: "2026-12-21T10:00:00Z",
    icsUrl: "/api/incidents/inc_sent/followups/fu_1.ics",
  });
  assert.match(html, /href="\/api\/incidents\/inc_sent\/followups\/fu_1\.ics"/);
  assert.match(html, /Unduh kalender \(\.ics\)/);
  assert.match(html, /download=""/);
});

test("X-01: kartu Waktu memakai atribusi 80% IASC/OJK via Kontan", () => {
  const html = renderSent({ dijadwalkan: false, pada: null });
  assert.match(html, /Pembanding: lapor ke IASC/);
  assert.match(html, /80% korban baru melapor ke IASC setelah 12 jam \(IASC\/OJK via Kontan, 17 Nov 2026\)/);
  assert.doesNotMatch(html, /Rata-rata korban lapor/);
  assert.doesNotMatch(html, /\(IASC\/OJK, 2026\)/);
});
