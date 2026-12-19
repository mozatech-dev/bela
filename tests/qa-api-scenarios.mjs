#!/usr/bin/env node
/**
 * BELA — skenario API QA (F1/F2/F3 + KTP + edge), pelengkap scripts/smoke.mjs.
 * Node stdlib saja. Jalankan:
 *   node tests/qa-api-scenarios.mjs --base-url http://127.0.0.1:3499
 *   node tests/qa-api-scenarios.mjs --base-url http://127.0.0.1:3499 --report /tmp/qa.json
 *
 * Semua data sintetis berlabel. Tidak mengklaim UI visual (dicek manual/terpisah).
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const BASE = (arg("base-url", process.env.BELA_BASE_URL || "http://127.0.0.1:3499")).replace(/\/+$/, "");
const REPORT = arg("report", null);
const POLL_MS = Number(arg("poll", "300"));
const TIMEOUT_MS = Number(arg("timeout", "120000"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}
function short(v, n = 300) {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

class Client {
  constructor(base) {
    this.base = base;
    this.cookies = new Map();
  }
  async req(method, route, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    let body = opts.body;
    if (opts.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.json);
    }
    if (opts.form !== undefined) body = opts.form;
    if (opts.auth !== false && this.cookies.size) {
      headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    }
    const res = await fetch(`${this.base}${route}`, { method, headers, body, redirect: "manual" });
    const list = typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")] : []);
    for (const raw of list) {
      const pair = (raw.split(";")[0] || "");
      const i = pair.indexOf("=");
      if (i > 0) {
        const k = pair.slice(0, i).trim();
        const v = pair.slice(i + 1).trim();
        if (v) this.cookies.set(k, v); else this.cookies.delete(k);
      }
    }
    return res;
  }
  async json(method, route, opts = {}) {
    const res = await this.req(method, route, opts);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* non json */ }
    return { status: res.status, data, text, headers: res.headers };
  }
}

const client = new Client(BASE);
const results = [];
const startedAt = new Date().toISOString();

async function step(id, name, fn) {
  const t = Date.now();
  try {
    const detail = await fn();
    results.push({ id, name, status: "PASS", ms: Date.now() - t, detail: detail ?? null });
    console.log(`PASS ${id} · ${name}${detail ? ` — ${short(detail, 350)}` : ""}`);
    return detail;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    results.push({ id, name, status: "FAIL", ms: Date.now() - t, error: msg });
    console.error(`FAIL ${id} · ${name} — ${msg}`);
    throw e;
  }
}

const VICTIM = { name: "Rina Kartika", phone: "0812-0000-0001", email: "rina.sintetis@contoh.test" };

async function createIncident() {
  const r = await client.json("POST", "/api/incidents", { json: { consent: true, victim: VICTIM } });
  expect(r.status >= 200 && r.status < 300, `create status ${r.status}: ${short(r.text)}`);
  const id = r.data?.id;
  expect(typeof id === "string" && id.length > 8, `id hilang: ${short(r.data)}`);
  return id;
}

async function getState(id) {
  const r = await client.json("GET", `/api/incidents/${encodeURIComponent(id)}`);
  expect(r.status === 200, `GET state ${r.status}: ${short(r.text)}`);
  return r.data;
}

async function getAudit(id) {
  const r = await client.json("GET", `/api/incidents/${encodeURIComponent(id)}/audit`);
  expect(r.status === 200, `GET audit ${r.status}: ${short(r.text)}`);
  return r.data;
}

async function uploadFile(id, relPath, { kind, name } = {}) {
  const abs = path.isAbsolute(relPath) ? relPath : path.resolve(REPO_ROOT, relPath);
  const bytes = await readFile(abs);
  const form = new FormData();
  const filename = name || path.basename(abs);
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === ".pdf" ? "application/pdf" : ext === ".png" ? "image/png" : "image/jpeg";
  form.append("file", new Blob([bytes], { type: mime }), filename);
  if (kind) form.append("kind", kind);
  const r = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/evidence`, { form });
  return { ...r, bytes };
}

const ANSWERS = {
  "victim.name": "Rina Kartika",
  "victim.phone": "0812-0000-0001",
  "victim.email": "rina.sintetis@contoh.test",
  "counterparty.sellerName": "Toko Sinar Jaya",
  "counterparty.platform": "Shopee",
  "incident.occurredAt": "2026-12-18T14:05:00+07:00",
  "incident.lossAmount": 750000,
  "incident.paymentMethod": "transfer_bank",
  "incident.bankTargets[0].bank": "BCA",
  "incident.bankTargets[0].accountNumber": "5271048392",
  "incident.bankTargets[0].accountHolder": "Budi Santoso",
  "incident.channel": "marketplace",
  "incident.modus": "belanja_online_palsu",
  "incident.referenceNumber": "9081726354",
};

function pendingQuestions(state) {
  const qs = state?.pertanyaan ?? state?.laporan?.openQuestions ?? [];
  return qs.filter((q) => {
    const st = String(q?.status ?? "").toLowerCase();
    return !["dijawab", "dilewati", "answered", "skipped", "closed"].includes(st) && q?.jawaban == null;
  });
}

async function answerAll(id, state) {
  const pending = pendingQuestions(state);
  const answers = pending.map((q) => {
    const field = q.field ?? q.path;
    let value = ANSWERS[field] ?? "Tidak tahu";
    if (Array.isArray(q.options) && q.options.length && !Object.prototype.hasOwnProperty.call(ANSWERS, field)) {
      value = q.options[0];
    }
    return { questionId: q.id, id: q.id, field, value };
  });
  const r = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/answers`, { json: { answers } });
  expect(r.status >= 200 && r.status < 300, `answers status ${r.status}: ${short(r.text)}`);
  return { count: answers.length, fields: pending.map((q) => q.field) };
}

async function waitReview(id, { autoAnswer = true, onState = null } = {}) {
  const deadline = Date.now() + TIMEOUT_MS;
  let answersRounds = 0;
  let last = null;
  while (Date.now() < deadline) {
    last = await getState(id);
    if (onState) onState(last);
    const pending = pendingQuestions(last);
    const docs = last?.dokumen ?? [];
    const types = docs.map((d) => d.docType);
    const core = ["form_iasc", "surat_bank", "aduan_cekrekening"].every((t) => types.includes(t));
    if (last.status === "menunggu" && pending.length > 0) {
      if (!autoAnswer) return { state: last, waiting: true, pending };
      expect(pending.length <= 3, `pertanyaan terbuka ${pending.length} > 3 (batas SPEC §6)`);
      answersRounds++;
      expect(answersRounds <= 8, "terlalu banyak putaran ask-back");
      await answerAll(id, last);
      await sleep(POLL_MS);
      continue;
    }
    if (last.status === "menunggu" && core) return { state: last, waiting: false, pending, answersRounds };
    await sleep(POLL_MS);
  }
  throw new Error(`Timeout menunggu review; status=${last?.status}, docs=${short((last?.dokumen || []).map((d) => d.docType))}`);
}

async function runIncident(id) {
  const r = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/run`, { json: {} });
  expect(r.status >= 200 && r.status < 300, `run status ${r.status}: ${short(r.text)}`);
}

function fieldValue(draft, fieldPath) {
  if (!draft) return undefined;
  if (fieldPath.startsWith("incident.bankTargets[0].")) {
    const sub = fieldPath.split(".").pop();
    const bt = draft.incident?.bankTargets?.value;
    return Array.isArray(bt) && bt[0] ? bt[0][sub] : undefined;
  }
  const parts = fieldPath.split(".");
  let cur = draft;
  for (const p of parts) cur = cur?.[p];
  return cur?.value;
}
function fieldObj(draft, fieldPath) {
  if (fieldPath.startsWith("incident.bankTargets[0].")) return draft?.incident?.bankTargets;
  return fieldPath.split(".").reduce((o, k) => o?.[k], draft);
}

let failed = null;
try {
  // ---------- F1: lengkap + fallback (chat + bukti transfer) ----------
  await step("F1", "F1 kasus standar lengkap (chat + bukti transfer, fallback deterministik)", async () => {
    const id = await createIncident();
    for (const f of ["fixtures/screenshots/sintetis-03-chat.png", "fixtures/screenshots/sintetis-03-bukti-transfer.png"]) {
      const up = await uploadFile(id, f);
      expect(up.status === 200 || up.status === 201, `upload ${f} status ${up.status}: ${short(up.text)}`);
    }
    await runIncident(id);
    const { state, answersRounds } = await waitReview(id, { autoAnswer: true });
    expect(answersRounds === 0, `F1 seharusnya lengkap tanpa ask-back; terjadi ${answersRounds} putaran`);
    const draft = state.laporan;
    const expected = {
      "victim.name": "Rina Kartika",
      "victim.phone": "0812-0000-0001",
      "counterparty.sellerName": "Toko Sinar Jaya",
      "incident.lossAmount": 1500000,
      "incident.occurredAt": "2026-12-18T14:05:00+07:00",
      "incident.paymentMethod": "transfer_bank",
      "incident.bankTargets[0].bank": "BCA",
      "incident.bankTargets[0].accountNumber": "5271048392",
      "incident.bankTargets[0].accountHolder": "Budi Santoso",
    };
    for (const [p, v] of Object.entries(expected)) {
      expect(fieldValue(draft, p) === v, `${p} = ${short(fieldValue(draft, p))}, harap ${short(v)}`);
    }
    expect(fieldValue(draft, "incident.lossAmount") !== 5000, "anti-jebakan gagal: nominal 5000 dipakai");
    expect(fieldValue(draft, "incident.bankTargets[0].accountNumber") !== "8801122334",
      "anti-jebakan gagal: rekening pengirim 8801122334 dipakai");
    const occ = fieldObj(draft, "incident.occurredAt");
    expect(typeof occ?.confidence === "number" && occ.confidence <= 0.7,
      `confidence occurredAt=${occ?.confidence} seharusnya <= 0.70 (fallback)`);
    expect(draft?.kelengkapan?.siapGerbang1 === true, `siapGerbang1=${draft?.kelengkapan?.siapGerbang1}`);
    expect(state.status === "menunggu", `status=${state.status}`);
    const docs = state.dokumen || [];
    const types = docs.map((d) => d.docType);
    for (const t of ["form_iasc", "surat_bank", "aduan_cekrekening"]) expect(types.includes(t), `doc ${t} hilang; ${types}`);
    for (const d of docs) {
      expect(d.watermark === "DRAFT", `watermark ${d.docType}=${d.watermark}`);
      expect(!d.pdfFinalUrl, `pdfFinalUrl terisi sebelum Setujui pada ${d.docType}`);
      expect(Array.isArray(d.ringkasanTigaPoin) && d.ringkasanTigaPoin.length === 3,
        `ringkasan 3 poin ${d.docType} tidak 3`);
    }
    const timerMs = state.timer?.durasiMs;
    expect(typeof timerMs === "number" && timerMs < 300000, `timer.durasiMs=${timerMs}`);
    const draftDoc = docs.find((d) => d.docType === "form_iasc") || docs[0];
    const dl = await client.req("GET", `/api/incidents/${encodeURIComponent(id)}/documents/${encodeURIComponent(draftDoc.id)}/download?version=draft`);
    expect(dl.status === 200, `unduh draf status ${dl.status}`);
    const pdfBuf = Buffer.from(await dl.arrayBuffer());
    expect(pdfBuf.subarray(0, 4).toString("latin1") === "%PDF", "unduhan draf bukan PDF");
    expect(/pdf/i.test(dl.headers.get("content-type") || ""), `content-type draf=${dl.headers.get("content-type")}`);
    const steps = state.timelineAgen || [];
    const stepNums = new Set(steps.map((e) => e.langkah).filter((n) => Number.isInteger(n)));
    for (const n of [1, 2, 3, 4, 5]) expect(stepNums.has(n), `langkah ${n} tidak ada di timelineAgen: ${[...stepNums]}`);
    const audit = JSON.stringify(await getAudit(id));
    for (const t of ["rdap.lookup", "webrisk.lookup", "laporan.search", "pdf.render"]) {
      expect(audit.includes(t), `audit tidak memuat ${t}`);
    }
    return `docs=${docs.length} (${types.join(",")}), timer=${timerMs}ms, fallback conf=${occ.confidence}, langkah=${[...stepNums].join(",")}`;
  });

  // ---------- F2: bukti kurang + ask-back ----------
  await step("F2", "F2 bukti kurang: pertanyaan spesifik, tidak mengarang, jawaban melanjutkan", async () => {
    const id = await createIncident();
    const up = await uploadFile(id, "fixtures/screenshots/sintetis-02-bukti-kurang.png");
    expect(up.status === 200 || up.status === 201, `upload status ${up.status}`);
    await runIncident(id);
    const waiting = await waitReview(id, { autoAnswer: false });
    expect(waiting.waiting === true, "F2 seharusnya berhenti menunggu jawaban");
    const st = waiting.state;
    expect(st.status === "menunggu", `status=${st.status}`);
    expect(st.subStatus === "menunggu_jawaban", `subStatus=${st.subStatus}`);
    const pending = waiting.pending;
    expect(pending.length >= 1 && pending.length <= 3, `jumlah pertanyaan terbuka=${pending.length} (harap 1..3)`);
    for (const q of pending) {
      expect(typeof q.question === "string" && q.question.length > 10, `pertanyaan tidak spesifik: ${short(q)}`);
      expect(typeof q.reason === "string" && q.reason.length > 0, `alasan pertanyaan kosong: ${short(q)}`);
      expect(["tinggi", "sedang", "rendah"].includes(q.priority), `priority=${q.priority}`);
    }
    const draft = st.laporan;
    expect(draft?.kelengkapan?.siapGerbang1 === false, "siapGerbang1 harus false saat bukti kurang");
    const bt = draft?.incident?.bankTargets;
    expect(bt?.value === null || bt?.value === undefined, `bankTargets dikarang: ${short(bt?.value)}`);
    expect(fieldValue(draft, "incident.paymentMethod") == null, `paymentMethod dikarang: ${fieldValue(draft, "incident.paymentMethod")}`);
    const loss = fieldObj(draft, "incident.lossAmount");
    const occ = fieldObj(draft, "incident.occurredAt");
    if (loss?.value != null) expect(loss.confidence < 0.7, `lossAmount conf=${loss.confidence} harus <0.70`);
    if (occ?.value != null) expect(occ.confidence < 0.7, `occurredAt conf=${occ.confidence} harus <0.70`);
    const answered = await answerAll(id, st);
    expect(answered.count >= 1, "tidak ada jawaban terkirim");
    const after = await waitReview(id, { autoAnswer: true });
    expect(after.waiting === false, "setelah jawaban tidak sampai review");
    const docs = after.state.dokumen || [];
    expect(docs.length >= 3, `dokumen setelah jawaban=${docs.length}`);
    const audit = JSON.stringify(await getAudit(id));
    expect(audit.includes("question.answered") || audit.includes("answer") || audit.includes("jawab"),
      "audit tidak mencatat jawaban ask-back");
    return `pertanyaan awal=${pending.length} (${pending.map((q) => q.field).join("|")}), putaran jawaban=${after.answersRounds + 1}, docs=${docs.length}`;
  });

  // ---------- F3: duplikat + multi-bukti ----------
  await step("F3a", "F3 duplikat tidak menggandakan bukti", async () => {
    const id = await createIncident();
    const first = await uploadFile(id, "fixtures/screenshots/sintetis-01-chat.png");
    expect(first.status === 201 || first.status === 200, `upload pertama status ${first.status}`);
    const count1 = (await getState(id)).bukti?.length ?? 0;
    const second = await uploadFile(id, "fixtures/screenshots/sintetis-01-chat.png");
    expect(second.status === 200, `upload duplikat seharusnya 200, dapat ${second.status}: ${short(second.text)}`);
    const st2 = await getState(id);
    const count2 = st2.bukti?.length ?? 0;
    expect(count2 === count1 && count1 === 1, `jumlah bukti setelah duplikat=${count2} (awal ${count1})`);
    await runIncident(id);
    const { state } = await waitReview(id, { autoAnswer: true });
    expect((state.laporan?.evidence || []).length === 1,
      `laporan.evidence=${state.laporan?.evidence?.length} (harus 1 setelah duplikat)`);
    return `upload-1=${first.status}, upload-duplikat=${second.status}, bukti=${count2}, evidence=${state.laporan?.evidence?.length}`;
  });

  await step("F3b", "F3 multi-bukti unik → 3 dokumen, tanpa duplikasi", async () => {
    const id = await createIncident();
    for (const f of [
      "fixtures/screenshots/sintetis-01-chat.png",
      "fixtures/screenshots/sintetis-03-chat.png",
      "fixtures/screenshots/sintetis-03-bukti-transfer.png",
    ]) {
      const up = await uploadFile(id, f);
      expect(up.status === 201 || up.status === 200, `upload ${f} status ${up.status}: ${short(up.text)}`);
    }
    const upDup = await uploadFile(id, "fixtures/screenshots/sintetis-03-chat.png");
    expect(upDup.status === 200, `duplikat multi status ${upDup.status}`);
    await runIncident(id);
    const { state } = await waitReview(id, { autoAnswer: true });
    const bukti = state.bukti || [];
    expect(bukti.length === 3, `bukti unik=${bukti.length}, harap 3`);
    const ids = (state.laporan?.evidence || []).map((e) => e.id);
    expect(new Set(ids).size === ids.length, `evidence id ganda: ${ids.join(",")}`);
    const docs = state.dokumen || [];
    expect(docs.length >= 3, `dokumen=${docs.length}`);
    return `bukti unik=${bukti.length}, evidence=${ids.length}, docs=${docs.length}`;
  });

  // ---------- KTP blur ----------
  await step("KTP", "KTP diblur (API derivative) + tidak masuk laporan.evidence", async () => {
    const id = await createIncident();
    const up = await uploadFile(id, "fixtures/screenshots/sintetis-01-chat.png", { kind: "ktp", name: "ktp-sintetis.png" });
    expect(up.status === 201 || up.status === 200, `upload KTP status ${up.status}: ${short(up.text)}`);
    const st = await getState(id);
    const ktp = (st.bukti || []).find((b) => b.kind === "ktp");
    expect(ktp, "bukti KTP tidak muncul di bukti[]");
    expect(ktp.diblur === true, `ktp.diblur=${ktp.diblur}`);
    expect(typeof ktp.thumbnailUrl === "string" && ktp.thumbnailUrl.length > 0, "thumbnailUrl KTP kosong");
    expect((st.laporan?.evidence || []).every((e) => e.kind !== "ktp"), "KTP masuk laporan.evidence");
    expect((st.laporan?.evidence || []).length === 0, `laporan.evidence tidak kosong: ${st.laporan?.evidence?.length}`);
    const res = await client.req("GET", ktp.thumbnailUrl);
    const body = await res.text();
    expect(res.status === 200, `preview KTP status ${res.status}`);
    const ct = res.headers.get("content-type") || "";
    expect(/svg/i.test(ct), `preview KTP content-type=${ct}`);
    expect(/feGaussianBlur/i.test(body), "preview KTP tidak memakai filter blur");
    expect(/KTP disamarkan|terblur/i.test(body), "preview KTP tidak berlabel disamarkan");
    return `thumbnail=${ktp.thumbnailUrl}, CT=${ct}, blur=feGaussianBlur`;
  });

  // ---------- Edge E03 ----------
  await step("E03", "File tidak didukung ditolak jujur (415) + terlalu besar (413)", async () => {
    const id = await createIncident();
    const form = new FormData();
    form.append("file", new Blob(["GIF89a"], { type: "image/gif" }), "animasi.gif");
    const bad = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/evidence`, { form });
    expect(bad.status === 415, `file .gif status=${bad.status}: ${short(bad.text)}`);
    expect(bad.data?.error?.code === "UNSUPPORTED_FILE_TYPE", `error.code=${bad.data?.error?.code}`);
    const big = Buffer.alloc(10 * 1024 * 1024 + 1, 1);
    const form2 = new FormData();
    form2.append("file", new Blob([big], { type: "image/png" }), "besar.png");
    const tooBig = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/evidence`, { form: form2 });
    expect(tooBig.status === 413, `file >10MB status=${tooBig.status}: ${short(tooBig.text)}`);
    expect(tooBig.data?.error?.code === "UPLOAD_TOO_LARGE", `error.code=${tooBig.data?.error?.code}`);
    const st = await getState(id);
    expect((st.bukti || []).length === 0, `file gagal tersimpan setengah jadi: ${st.bukti?.length}`);
    return `gif=415 ${bad.data.error.code}, besar=413 ${tooBig.data.error.code}, bukti=0`;
  });
} catch (e) {
  failed = { message: e instanceof Error ? e.message : String(e) };
}

const summary = {
  baseUrl: BASE,
  startedAt,
  finishedAt: new Date().toISOString(),
  ok: !failed,
  failed,
  results,
};
console.log("\n=== RINGKASAN SKENARIO API ===");
console.log(`lulus=${results.filter((r) => r.status === "PASS").length} gagal=${results.filter((r) => r.status === "FAIL").length}`);
if (failed) console.log(`GAGAL: ${failed.message}`);
if (REPORT) {
  const out = path.isAbsolute(REPORT) ? REPORT : path.resolve(REPO_ROOT, REPORT);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(`laporan: ${out}`);
}
if (failed) process.exitCode = 1;
