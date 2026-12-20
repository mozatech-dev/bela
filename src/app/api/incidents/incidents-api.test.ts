import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { resetRepositoryForTests } from "../../../lib/db";
import { resetStorageForTests } from "../../../lib/storage";
import { resetRateLimitForTests } from "../../../lib/api/http";
import { clearFixtureCache } from "../../../lib/extraction";
import { POST as createPOST } from "./route";
import { DELETE as deleteIncidentDELETE, GET as getIncidentGET } from "./[id]/route";
import { POST as evidencePOST } from "./[id]/evidence/route";
import { DELETE as deleteEvidenceDELETE } from "./[id]/evidence/[evidenceId]/route";
import { GET as previewGET } from "./[id]/evidence/[evidenceId]/preview/route";
import { POST as runPOST } from "./[id]/run/route";
import { PATCH as editFactPATCH } from "./[id]/facts/[factId]/route";
import { GET as downloadGET } from "./[id]/documents/[docId]/download/route";
import { GET as summaryGET } from "./[id]/documents/[docId]/summary/route";
import { POST as approvePOST } from "./[id]/approve/route";
import { POST as deliverPOST } from "./[id]/deliver/route";
import { GET as auditGET } from "./[id]/audit/route";
import { GET as followupIcsGET } from "./[id]/follow-up.ics/route";

const SHOT_01 = path.resolve(
  process.cwd(),
  "fixtures",
  "screenshots",
  "sintetis-01-chat.png",
);

function configureEnv(dir: string): void {
  process.env.BELA_DATA_DIR = dir;
  process.env.BELA_STORAGE_DIR = path.join(dir, "storage");
  process.env.BELA_REPO_DRIVER = "demo";
  process.env.BELA_STORE = "demo";
  process.env.BELA_TOOL_MODE = "fixture";
  process.env.BELA_DELIVERY_MODE = "sandbox";
  process.env.BELA_VISION_MODE = "fixture";
  process.env.BELA_FIXTURE_CASES_DIR = path.resolve(process.cwd(), "fixtures", "cases");
  process.env.BELA_REFERENCE_DATE = "2026-12-19";
  process.env.BELA_RATE_LIMIT = "off";
  process.env.BELA_DEMO_BANK_EMAIL = "bank-demo@bela.example.invalid";
  resetRepositoryForTests();
  resetStorageForTests();
  resetRateLimitForTests();
  clearFixtureCache();
}

test("API routes end-to-end: create, upload, run, edit, approve, deliver, audit, download", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bela-api-"));
  try {
    configureEnv(dir);

    // POST create tanpa consent -> 400 CONSENT_REQUIRED
    const noConsent = await createPOST(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    assert.equal(noConsent.status, 400);
    const noConsentBody = await noConsent.json();
    assert.equal(noConsentBody.error.code, "CONSENT_REQUIRED");

    const createRes = await createPOST(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          consent: true,
          victim: {
            name: "Rina Kartika",
            phone: "0812-0000-0001",
            email: "rina.sintetis@contoh.test",
          },
        }),
      }),
    );
    assert.equal(createRes.status, 201);
    const setCookie = createRes.headers.get("set-cookie") ?? "";
    const match = /bela_session=([^;]+)/.exec(setCookie);
    assert.ok(match, `set-cookie harus berisi bela_session: ${setCookie}`);
    const cookie = `bela_session=${match[1]}`;
    const env0 = await createRes.json();
    const id = env0.id as string;
    assert.equal(env0.status, "menunggu");
    assert.equal(env0.subStatus, "menunggu_bukti");
    assert.equal(env0.pertanyaan.length, 0);
    assert.ok(Array.isArray(env0.fakta));

    const base = `http://localhost/api/incidents/${id}`;
    const params = <T extends Record<string, string> = Record<string, never>>(
      extra: T = {} as T,
    ) => ({
      params: Promise.resolve({ id, ...extra } as { id: string } & T),
    });

    // Auth wajib
    const noAuth = await getIncidentGET(new Request(base), params());
    assert.equal(noAuth.status, 401);
    assert.equal((await noAuth.json()).error.code, "SESSION_INVALID");

    const getRes = await getIncidentGET(
      new Request(base, { headers: { cookie } }),
      params(),
    );
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get("cache-control"), "no-store, private");
    assert.equal(getRes.headers.get("pragma"), "no-cache");
    assert.match(getRes.headers.get("vary") ?? "", /Cookie/i);
    assert.equal((await getRes.json()).id, id);

    // Upload bukti (multipart)
    const shotBytes = await readFile(SHOT_01);
    const form = new FormData();
    form.append("file", new Blob([shotBytes], { type: "image/png" }), "sintetis-01-chat.png");
    const upRes = await evidencePOST(
      new Request(`${base}/evidence`, {
        method: "POST",
        headers: { cookie },
        body: form,
      }),
      params(),
    );
    assert.equal(upRes.status, 201);
    const envUp = await upRes.json();
    assert.equal(envUp.status, "memeriksa");
    assert.equal(envUp.bukti.length, 1);
    assert.ok(envUp.bukti[0].thumbnailUrl.includes("/preview"));
    assert.equal(envUp.duplikat, false);
    assert.equal(envUp.duplicate, false);
    assert.equal(envUp.evidenceId, "ev_01");

    // L16-05: unggah byte sama -> 200 dengan penanda duplikat eksplisit.
    const dupForm = new FormData();
    dupForm.append("file", new Blob([shotBytes], { type: "image/png" }), "salinan-chat.png");
    const dupRes = await evidencePOST(
      new Request(`${base}/evidence`, {
        method: "POST",
        headers: { cookie },
        body: dupForm,
      }),
      params(),
    );
    assert.equal(dupRes.status, 200);
    const dupEnv = await dupRes.json();
    assert.equal(dupEnv.duplikat, true);
    assert.equal(dupEnv.duplicate, true);
    assert.equal(dupEnv.evidenceId, "ev_01");
    assert.equal(dupEnv.duplikatDari, "ev_01");
    assert.equal(dupEnv.upload.hasil[0].duplikat, true);
    assert.equal(dupEnv.upload.hasil[0].evidenceId, "ev_01");
    assert.equal(dupEnv.bukti.length, 1);

    // Preview
    const previewRes = await previewGET(
      new Request(`${base}/evidence/ev_01/preview`, { headers: { cookie } }),
      params({ evidenceId: "ev_01" }),
    );
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.headers.get("content-type"), "image/png");
    assert.equal(previewRes.headers.get("x-content-type-options"), "nosniff");
    assert.match(previewRes.headers.get("content-security-policy") ?? "", /sandbox/);
    assert.equal(Buffer.from(await previewRes.arrayBuffer()).length, shotBytes.length);

    // Run agen
    const runRes = await runPOST(
      new Request(`${base}/run`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      params(),
    );
    assert.equal(runRes.status, 200);
    const envReview = await runRes.json();
    assert.equal(envReview.status, "menunggu");
    assert.equal(envReview.dokumen.length, 3);
    assert.ok(envReview.dokumen.every((d: { watermark: string }) => d.watermark === "DRAFT"));
    assert.ok(envReview.dokumen.every((d: { pdfFinalUrl: unknown }) => d.pdfFinalUrl === null));
    assert.ok(Array.isArray(envReview.fakta));
    const draftDoc = envReview.dokumen[0];

    // Download final sebelum approval -> 403 APPROVAL_REQUIRED
    const dlBefore = await downloadGET(
      new Request(`${base}/documents/${draftDoc.id}/download?version=final`, {
        headers: { cookie },
      }),
      params({ docId: draftDoc.id }),
    );
    assert.equal(dlBefore.status, 403);
    assert.equal((await dlBefore.json()).error.code, "APPROVAL_REQUIRED");

    // Alias watermark=FINAL (case-insensitive) sebelum approval -> 403 APPROVAL_REQUIRED
    const dlBeforeWatermark = await downloadGET(
      new Request(`${base}/documents/${draftDoc.id}/download?watermark=FiNaL`, {
        headers: { cookie },
      }),
      params({ docId: draftDoc.id }),
    );
    assert.equal(dlBeforeWatermark.status, 403);
    assert.equal((await dlBeforeWatermark.json()).error.code, "APPROVAL_REQUIRED");

    // Alias watermark=DRAFT selalu mengembalikan dokumen draf
    const dlDraftWatermark = await downloadGET(
      new Request(`${base}/documents/${draftDoc.id}/download?watermark=DRAFT`, {
        headers: { cookie },
      }),
      params({ docId: draftDoc.id }),
    );
    assert.equal(dlDraftWatermark.status, 200);
    assert.equal(dlDraftWatermark.headers.get("content-type"), "application/pdf");
    const draftBytes = Buffer.from(await dlDraftWatermark.arrayBuffer());
    assert.equal(
      createHash("sha256").update(draftBytes).digest("hex"),
      draftDoc.sha256,
    );

    // Nilai watermark tidak dikenal -> 400 VALIDATION_ERROR
    const dlBadWatermark = await downloadGET(
      new Request(`${base}/documents/${draftDoc.id}/download?watermark=FINAL2`, {
        headers: { cookie },
      }),
      params({ docId: draftDoc.id }),
    );
    assert.equal(dlBadWatermark.status, 400);
    assert.equal((await dlBadWatermark.json()).error.code, "VALIDATION_ERROR");

    // Summary shape
    const sumRes = await summaryGET(
      new Request(`${base}/documents/${draftDoc.id}/summary`, {
        headers: { cookie },
      }),
      params({ docId: draftDoc.id }),
    );
    assert.equal(sumRes.status, 200);
    const sumBody = await sumRes.json();
    assert.equal(sumBody.docType, draftDoc.docType);
    assert.equal(sumBody.ringkasanTigaPoin.length, 3);
    assert.ok(sumBody.teksWhatsapp.length > 0);
    if (draftDoc.docType === "form_iasc") {
      assert.equal(sumBody.deepLinkIasc, "https://iasc.ojk.go.id/");
    }

    // SEC-09: PATCH JSON dengan Content-Type text/plain ditolak 415.
    const badCt = await editFactPATCH(
      new Request(`${base}/facts/${encodeURIComponent("incident.lossAmount")}`, {
        method: "PATCH",
        headers: { cookie, "content-type": "text/plain" },
        body: JSON.stringify({ value: 123456 }),
      }),
      params({ factId: "incident.lossAmount" }),
    );
    assert.equal(badCt.status, 415);
    assert.equal((await badCt.json()).error.code, "UNSUPPORTED_MEDIA_TYPE");

    // SEC-09: Origin asing ditolak 403 bila APP_BASE_URL diatur.
    const prevBase = process.env.APP_BASE_URL;
    try {
      process.env.APP_BASE_URL = "https://bela.example.test";
      const evilOrigin = await editFactPATCH(
        new Request(`${base}/facts/${encodeURIComponent("incident.lossAmount")}`, {
          method: "PATCH",
          headers: {
            cookie,
            "content-type": "application/json",
            origin: "https://evil.example",
          },
          body: JSON.stringify({ value: 123456 }),
        }),
        params({ factId: "incident.lossAmount" }),
      );
      assert.equal(evilOrigin.status, 403);
      assert.equal((await evilOrigin.json()).error.code, "FORBIDDEN");
    } finally {
      if (prevBase === undefined) delete process.env.APP_BASE_URL;
      else process.env.APP_BASE_URL = prevBase;
    }
    const afterBlocked = await getIncidentGET(
      new Request(base, { headers: { cookie } }),
      params(),
    );
    assert.equal(
      (await afterBlocked.json()).laporan.incident.lossAmount.value,
      750000,
    );

    // PATCH fakta (koreksi Gerbang 1) sincron -> dokumen baru
    const patchRes = await editFactPATCH(
      new Request(`${base}/facts/${encodeURIComponent("incident.lossAmount")}`, {
        method: "PATCH",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ value: 751000 }),
      }),
      params({ factId: "incident.lossAmount" }),
    );
    assert.equal(patchRes.status, 200);
    const envPatched = await patchRes.json();
    assert.equal(envPatched.laporan.incident.lossAmount.value, 751000);
    const factAfter = envPatched.fakta.find(
      (f: { path: string }) => f.path === "incident.lossAmount",
    );
    assert.equal(factAfter.value, 751000);
    assert.equal(factAfter.verification, "dikoreksi");
    assert.notEqual(
      JSON.stringify(envPatched.dokumen.map((d: { sha256: string }) => d.sha256)),
      JSON.stringify(envReview.dokumen.map((d: { sha256: string }) => d.sha256)),
    );

    // Approve
    const approveRes = await approvePOST(
      new Request(`${base}/approve`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      params(),
    );
    assert.equal(approveRes.status, 200);
    const envApproved = await approveRes.json();
    assert.equal(envApproved.status, "disetujui");
    assert.equal(envApproved.gerbang.gerbang2.disetujui, true);
    assert.equal(envApproved.dokumen.length, 3);
    assert.ok(envApproved.dokumen.every((d: { watermark: string }) => d.watermark === "FINAL"));
    assert.ok(envApproved.dokumen.every((d: { pdfFinalUrl: string | null }) => d.pdfFinalUrl));

    // Hapus bukti saat disetujui -> 409 ILLEGAL_TRANSITION
    const delEv = await deleteEvidenceDELETE(
      new Request(`${base}/evidence/ev_01`, {
        method: "DELETE",
        headers: { cookie },
      }),
      params({ evidenceId: "ev_01" }),
    );
    assert.equal(delEv.status, 409);
    const delEvBody = await delEv.json();
    assert.equal(delEvBody.error.code, "ILLEGAL_TRANSITION");
    assert.match(delEvBody.error.message, /Batalkan persetujuan dulu/);

    // Download FINAL sesudah approval: bytes cocok dengan sha256 dokumen
    const finalDoc = envApproved.dokumen[0];
    const dlFinal = await downloadGET(
      new Request(`${base}/documents/${finalDoc.id}/download?version=final`, {
        headers: { cookie },
      }),
      params({ docId: finalDoc.id }),
    );
    assert.equal(dlFinal.status, 200);
    assert.equal(dlFinal.headers.get("content-type"), "application/pdf");
    const finalBytes = Buffer.from(await dlFinal.arrayBuffer());
    assert.equal(
      createHash("sha256").update(finalBytes).digest("hex"),
      finalDoc.sha256,
    );
    const dlDefault = await downloadGET(
      new Request(`${base}/documents/${finalDoc.id}/download`, {
        headers: { cookie },
      }),
      params({ docId: finalDoc.id }),
    );
    assert.equal(dlDefault.status, 200);

    // Alias watermark=FINAL setelah approval -> 200 PDF dengan sha256 cocok
    const dlWatermarkFinal = await downloadGET(
      new Request(`${base}/documents/${finalDoc.id}/download?watermark=FINAL`, {
        headers: { cookie },
      }),
      params({ docId: finalDoc.id }),
    );
    assert.equal(dlWatermarkFinal.status, 200);
    assert.equal(dlWatermarkFinal.headers.get("content-type"), "application/pdf");
    const watermarkFinalBytes = Buffer.from(await dlWatermarkFinal.arrayBuffer());
    assert.equal(
      createHash("sha256").update(watermarkFinalBytes).digest("hex"),
      finalDoc.sha256,
    );

    // Deliver
    const deliverRes = await deliverPOST(
      new Request(`${base}/deliver`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      params(),
    );
    assert.equal(deliverRes.status, 200);
    const envSent = await deliverRes.json();
    assert.equal(envSent.status, "terkirim");
    assert.ok(envSent.pengiriman.pesanId);
    assert.equal(envSent.pengiriman.followUp.dijadwalkan, true);
    assert.ok(envSent.pengiriman.followUp.pada);
    assert.ok(
      envSent.pengiriman.followUp.channel === "email_reminder" ||
        envSent.pengiriman.followUp.channel === "ics_download",
    );
    assert.equal(
      envSent.pengiriman.followUp.icsUrl,
      `/api/incidents/${id}/follow-up.ics`,
    );
    assert.equal(envSent.pengiriman.followUp.reminderEmailSent, false);
    assert.ok(envSent.pengiriman.followUp.catatan);

    // L16-06: unduhan .ics dilindungi cookie sesi (tanpa token di URL).
    const icsNoAuth = await followupIcsGET(
      new Request(`${base}/follow-up.ics`),
      params(),
    );
    assert.equal(icsNoAuth.status, 401);
    const icsRes = await followupIcsGET(
      new Request(`${base}/follow-up.ics`, { headers: { cookie } }),
      params(),
    );
    assert.equal(icsRes.status, 200);
    assert.match(icsRes.headers.get("content-type") ?? "", /text\/calendar/);
    assert.equal(icsRes.headers.get("cache-control"), "no-store, private");
    assert.match(icsRes.headers.get("x-content-type-options") ?? "", /nosniff/);
    const icsText = await icsRes.text();
    assert.match(icsText, /BEGIN:VCALENDAR/);
    assert.match(icsText, /END:VCALENDAR/);

    // Audit berisi nama tool dan struktur yang diminta QA
    const auditRes = await auditGET(
      new Request(`${base}/audit`, { headers: { cookie } }),
      params(),
    );
    assert.equal(auditRes.status, 200);
    assert.equal(auditRes.headers.get("cache-control"), "no-store, private");
    assert.equal(auditRes.headers.get("pragma"), "no-cache");
    const audit = await auditRes.json();
    assert.equal(audit.incidentId, id);
    assert.ok(Array.isArray(audit.events));
    assert.ok(Array.isArray(audit.toolCalls));
    assert.ok(Array.isArray(audit.agentSteps));
    const auditText = JSON.stringify(audit);
    for (const rawPii of [
      "Rina Kartika",
      "0812-0000-0001",
      "5271048392",
      "Budi Santoso",
      "rina.sintetis@contoh.test",
      "storageKey",
      "dataSnapshot",
    ]) {
      assert.equal(
        auditText.includes(rawPii),
        false,
        `audit export tidak boleh memuat ${rawPii}`,
      );
    }
    for (const tool of [
      "rdap.lookup",
      "webrisk.lookup",
      "laporan.search",
      "smtp.send",
      "calendar.schedule",
    ]) {
      assert.ok(auditText.includes(tool), `audit memuat ${tool}`);
    }

    // Unduh FINAL setelah terkirim tetap cocok hash-nya
    const dlSent = await downloadGET(
      new Request(`${base}/documents/${finalDoc.id}/download`, {
        headers: { cookie },
      }),
      params({ docId: finalDoc.id }),
    );
    assert.equal(dlSent.status, 200);
    assert.equal(
      createHash("sha256")
        .update(Buffer.from(await dlSent.arrayBuffer()))
        .digest("hex"),
      finalDoc.sha256,
    );

    // Delete insiden -> 200 lalu GET 404
    const delRes = await deleteIncidentDELETE(
      new Request(base, { method: "DELETE", headers: { cookie } }),
      params(),
    );
    assert.equal(delRes.status, 200);
    const gone = await getIncidentGET(
      new Request(base, { headers: { cookie } }),
      params(),
    );
    assert.equal(gone.status, 404);
  } finally {
    await rm(dir, { recursive: true, force: true });
    resetRepositoryForTests();
    resetStorageForTests();
  }
});
