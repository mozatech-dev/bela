#!/usr/bin/env node
/**
 * BELA Sprint 1 — smoke test API end-to-end (SPEC.md §14 / G2).
 * Node stdlib saja (fetch, FormData, Blob, fs, crypto).
 *
 * Pemakaian:
 *   node scripts/smoke.mjs --base-url http://localhost:3000
 *   node scripts/smoke.mjs --base-url https://bela.example --report docs/qa-evidence/smoke.json
 *   node scripts/smoke.mjs --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png
 *
 * Skenario:
 *   standard (default) : buat insiden -> unggah 4 bukti -> run -> jawab ask-back bila ada ->
 *                        review -> guard sebelum Setujui -> koreksi Gerbang 1 -> Setujui ->
 *                        cek tidak terkirim otomatis -> edit setelah Setujui (revoke) ->
 *                        Setujui ulang -> kirim -> terkirim + audit.
 *   askback            : sama, tetapi mensyaratkan pertanyaan ask-back muncul sebelum dijawab.
 *
 * Catatan: cookie sesi disimpan manual (Node fetch tidak menyimpan cookie).
 * Semua data yang diunggah HARUS fixture sintetis berlabel SINTETIS.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const DEFAULT_FIXTURES = [
  "fixtures/screenshots/sintetis-01-chat.png",
  "fixtures/screenshots/sintetis-03-chat.png",
  "fixtures/screenshots/sintetis-02-bukti-kurang.png",
  "fixtures/screenshots/sintetis-03-bukti-transfer.png",
];

const TERMINAL_STATUSES = new Set(["menunggu", "memeriksa", "disetujui", "terkirim"]);
const GUARD_REJECT = new Set([400, 401, 403, 409, 412, 422]);

function usage() {
  console.log(`BELA smoke test (G2)
  --base-url <url>      default: $BELA_BASE_URL atau http://localhost:3000
  --scenario <name>     standard | askback  (default: standard)
  --fixture <path>      dapat diulang; default: 4 screenshot sintetis di fixtures/screenshots/
  --timeout <ms>        batas polling agen (default: 120000)
  --poll <ms>           interval polling (default: 1000)
  --report <path>       tulis laporan JSON
  --no-auto-answer      jangan otomatis menjawab ask-back (uji harus berhenti di pertanyaan)
  --help`);
}

function parseArgs(argv) {
  const args = {
    baseUrl: process.env.BELA_BASE_URL || "http://localhost:3000",
    scenario: process.env.BELA_SMOKE_SCENARIO || "standard",
    fixtures: [],
    timeoutMs: Number(process.env.BELA_SMOKE_TIMEOUT_MS || 120000),
    pollMs: Number(process.env.BELA_SMOKE_POLL_MS || 1000),
    report: null,
    autoAnswer: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") {
      usage();
      process.exit(0);
    } else if (a === "--base-url") args.baseUrl = argv[++i];
    else if (a === "--scenario") args.scenario = argv[++i];
    else if (a === "--fixture") args.fixtures.push(argv[++i]);
    else if (a === "--timeout") args.timeoutMs = Number(argv[++i]);
    else if (a === "--poll") args.pollMs = Number(argv[++i]);
    else if (a === "--report") args.report = argv[++i];
    else if (a === "--no-auto-answer") args.autoAnswer = false;
    else throw new Error(`Argumen tidak dikenal: ${a}`);
  }
  if (!args.fixtures.length) args.fixtures = DEFAULT_FIXTURES;
  if (!["standard", "askback"].includes(args.scenario)) {
    throw new Error(`Skenario tidak dikenal: ${args.scenario}`);
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function expect(cond, message) {
  if (!cond) throw new Error(message);
}

function short(v, max = 500) {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

class HttpClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  captureCookies(headers) {
    const list = typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : (headers.get("set-cookie") ? [headers.get("set-cookie")] : []);
    for (const raw of list) {
      const first = raw.split(";")[0] || "";
      const idx = first.indexOf("=");
      if (idx <= 0) continue;
      const name = first.slice(0, idx).trim();
      const value = first.slice(idx + 1).trim();
      if (!value) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async raw(method, route, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    let body = opts.body;
    if (opts.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.json);
    }
    if (opts.form !== undefined) body = opts.form;
    if (opts.auth !== false && this.cookies.size) {
      headers.cookie = this.cookieHeader();
    }
    const res = await fetch(`${this.baseUrl}${route}`, {
      method,
      headers,
      body,
      redirect: "manual",
    });
    this.captureCookies(res.headers);
    return res;
  }

  async json(method, route, opts = {}) {
    const res = await this.raw(method, route, opts);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* bukan JSON */ }
    return { status: res.status, headers: res.headers, data, text };
  }
}

// ---------- ekstraksi bentuk state yang toleran terhadap amplop API ----------
function getStatus(s) {
  return s?.status ?? s?.incident?.status ?? s?.data?.status ?? s?.laporan?.incidentStatus ?? null;
}
function getIncidentId(data) {
  return data?.id ?? data?.incidentId ?? data?.incident?.id ?? data?.data?.id ?? null;
}
function getDocs(s) {
  return s?.dokumen ?? s?.documents ?? s?.incident?.dokumen ?? s?.data?.dokumen ?? [];
}
function getDocId(d) {
  return d?.id ?? d?.documentId ?? d?.document_id ?? null;
}
function getDocType(d) {
  return d?.docType ?? d?.type ?? d?.doc_type ?? null;
}
function getDocWatermark(d) {
  if (d?.watermark) return String(d.watermark).toUpperCase();
  if (d?.status === "final") return "FINAL";
  return "DRAFT";
}
function getDocHash(d) {
  return d?.sha256 ?? d?.hash ?? d?.sha ?? null;
}
function getDocSummary(d) {
  return d?.ringkasanTigaPoin ?? d?.ringkasan ?? d?.summaryPoints ?? null;
}
function getQuestions(s) {
  return s?.pertanyaan ?? s?.openQuestions ?? s?.laporan?.openQuestions ?? s?.questions ?? [];
}
function pendingQuestions(s) {
  return getQuestions(s).filter((q) => {
    const st = String(q?.status ?? "").toLowerCase();
    if (["dijawab", "dilewati", "answered", "skipped", "closed"].includes(st)) return false;
    if (q?.jawaban !== undefined && q.jawaban !== null) return false;
    if (q?.answerValue !== undefined && q.answerValue !== null) return false;
    return true;
  });
}
function getFacts(s) {
  return s?.fakta ?? s?.facts ?? s?.fields ?? s?.data?.fakta ?? [];
}
function getDelivery(s) {
  return s?.pengiriman ?? s?.delivery ?? s?.pengiriman_email ?? {};
}
function getApprovalInfo(s) {
  return {
    gerbang2: s?.gerbang?.gerbang2 ?? s?.gerbang2 ?? null,
    approvals: s?.approvals ?? s?.persetujuan ?? s?.data?.approvals ?? null,
  };
}
function getTimer(s) {
  return s?.timer ?? {};
}
function collectObjects(obj, out = [], depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 4) return out;
  if (Array.isArray(obj)) {
    for (const item of obj) collectObjects(item, out, depth + 1);
    return out;
  }
  const p = obj.path ?? obj.field ?? obj.fieldPath ?? obj.field_path;
  if (typeof p === "string" && (obj.factId || obj.id)) out.push(obj);
  for (const v of Object.values(obj)) collectObjects(v, out, depth + 1);
  return out;
}

function findCorrectionFact(state) {
  const candidates = [
    ...getFacts(state),
    ...collectObjects(state?.laporan || state?.report || {}),
    ...collectObjects(state),
  ].filter((o) => {
    const p = o?.path ?? o?.field ?? o?.fieldPath;
    return typeof p === "string" && (o?.factId || o?.id);
  });
  const dedup = new Map();
  for (const c of candidates) {
    const id = String(c.factId ?? c.id);
    if (!dedup.has(id)) dedup.set(id, c);
  }
  const all = [...dedup.values()];
  const preferred = [
    "incident.lossAmount",
    "incident.occurredAt",
    "incident.bankTargets[0].accountHolder",
    "victim.name",
    "counterparty.sellerName",
  ];
  for (const p of preferred) {
    const hit = all.find((c) => (c.path ?? c.field ?? c.fieldPath) === p);
    if (hit) return hit;
  }
  return all.find((c) => {
    const p = c.path ?? c.field ?? c.fieldPath;
    return !p.includes("bankTargets") || p.endsWith(".accountHolder");
  }) ?? all[0] ?? null;
}

function correctionValueFor(fact, round) {
  const p = fact.path ?? fact.field ?? fact.fieldPath;
  if (p === "incident.lossAmount") return 750000 + round * 1000;
  if (p === "incident.occurredAt") return `2026-12-18T14:${round === 1 ? "15" : "20"}:00+07:00`;
  if (p === "incident.bankTargets[0].accountHolder") return `Budi Santoso QA${round}`;
  if (p === "victim.name") return `Rina Kartika QA${round}`;
  if (p === "counterparty.sellerName") return `Toko Sinar Jaya QA${round}`;
  const cur = fact.value;
  if (typeof cur === "number") return cur + round;
  if (typeof cur === "string") return `${cur} (koreksi QA ${round})`;
  if (typeof cur === "boolean") return !cur;
  return `Koreksi QA ${round}`;
}

const ANSWER_BY_PATH = {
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

function answerValueFor(q) {
  const p = q?.field ?? q?.path;
  if (p && Object.prototype.hasOwnProperty.call(ANSWER_BY_PATH, p)) return ANSWER_BY_PATH[p];
  if (Array.isArray(q?.options) && q.options.length) {
    const opt = q.options.find((o) => {
      const t = typeof o === "object" ? JSON.stringify(o).toLowerCase() : String(o).toLowerCase();
      return !t.includes("tidak tahu") && !t.includes("tidak yakin");
    }) ?? q.options[0];
    return opt;
  }
  return "Tidak tahu";
}

function auditText(audit) {
  return typeof audit === "string" ? audit : JSON.stringify(audit ?? {});
}

function hasAnyStatus(statuses, allowed) {
  return [...statuses].every((s) => allowed.has(s));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const client = new HttpClient(args.baseUrl);
  const checks = [];
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  let context = { incidentId: null, scenario: args.scenario };
  let failed = null;

  async function step(id, name, fn) {
    const s0 = Date.now();
    try {
      const detail = await fn();
      checks.push({ id, name, status: "PASS", ms: Date.now() - s0, detail: detail ?? null });
      console.log(`PASS ${id} · ${name}${detail ? ` — ${short(detail, 300)}` : ""}`);
      return detail;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      checks.push({ id, name, status: "FAIL", ms: Date.now() - s0, error: message });
      console.error(`FAIL ${id} · ${name} — ${message}`);
      throw Object.assign(new Error(message), { checkId: id });
    }
  }

  async function getState() {
    const r = await client.json("GET", `/api/incidents/${encodeURIComponent(context.incidentId)}`);
    expect(r.status === 200, `GET insiden status ${r.status}: ${short(r.text)}`);
    expect(r.data && typeof r.data === "object", "respons GET insiden bukan JSON object");
    return r.data;
  }

  async function getAudit() {
    const r = await client.json("GET", `/api/incidents/${encodeURIComponent(context.incidentId)}/audit`);
    expect(r.status === 200, `GET audit status ${r.status}: ${short(r.text)}`);
    return r.data;
  }

  async function uploadOne(filePath) {
    const abs = path.isAbsolute(filePath) ? filePath : path.resolve(REPO_ROOT, filePath);
    const bytes = await readFile(abs);
    const ext = path.extname(abs).toLowerCase();
    const mime = ext === ".pdf" ? "application/pdf"
      : ext === ".png" ? "image/png"
      : ext === ".webp" ? "image/webp"
      : "image/jpeg";
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: mime }), path.basename(abs));
    const r = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/evidence`, { form });
    expect(r.status >= 200 && r.status < 300, `unggah ${path.basename(abs)} status ${r.status}: ${short(r.text)}`);
    return { file: path.basename(abs), status: r.status, bytes: bytes.length };
  }

  async function answerQuestions(pairs) {
    const shapes = [
      { answers: pairs.map((p) => ({ questionId: p.id, id: p.id, field: p.field, value: p.value })) },
      { answers: pairs.map((p) => ({ id: p.id, value: p.value })) },
      { answers: Object.fromEntries(pairs.map((p) => [p.id, p.value])) },
      { answers: pairs.map((p) => ({ questionId: p.id, value: p.value })) },
    ];
    let last = null;
    for (const shape of shapes) {
      last = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/answers`, { json: shape });
      if (last.status >= 200 && last.status < 300) return last;
      if (![400, 422].includes(last.status)) break;
    }
    throw new Error(`POST answers ditolak (${last?.status}): ${short(last?.text)}`);
  }

  async function waitForState(predicate, label, timeoutMs = args.timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let lastState = null;
    while (Date.now() < deadline) {
      lastState = await getState();
      if (predicate(lastState)) return lastState;
      await sleep(args.pollMs);
    }
    throw new Error(`Timeout menunggu ${label} setelah ${timeoutMs} ms; status terakhir=${getStatus(lastState)}`);
  }

  try {
    await step("G0", "Health check publik", async () => {
      const r = await client.json("GET", "/api/health");
      expect(r.status === 200, `health status ${r.status}`);
      expect(r.data?.status === "ok", `health body status=${short(r.data)}`);
      expect(r.data?.service === "bela", `health service=${r.data?.service}`);
      return `version=${r.data?.version ?? "?"}`;
    });

    await step("G1a", "POST /incidents tanpa consent ditolak", async () => {
      const r = await client.json("POST", "/api/incidents", { json: {}, auth: false });
      expect(r.status >= 400 && r.status < 500, `seharusnya 4xx, dapat ${r.status}: ${short(r.text)}`);
      return `HTTP ${r.status}`;
    });

    await step("G1b", "Buat insiden dengan consent → menunggu + cookie sesi", async () => {
      const r = await client.json("POST", "/api/incidents", { json: { consent: true } });
      expect(r.status >= 200 && r.status < 300, `create status ${r.status}: ${short(r.text)}`);
      const id = getIncidentId(r.data);
      expect(typeof id === "string" && id.length >= 8, `id insiden tidak ditemukan: ${short(r.data)}`);
      context.incidentId = id;
      expect(client.cookies.size > 0, "cookie sesi tidak diset");
      const state = await getState();
      expect(getStatus(state) === "menunggu", `status awal=${getStatus(state)}, bukan menunggu`);
      return `id=${id}, cookies=${client.cookies.size}, status=menunggu`;
    });

    const uploadStart = Date.now();
    await step("G1c", "Unggah bukti sintetis + mulai agen", async () => {
      const uploaded = [];
      for (const f of args.fixtures) uploaded.push(await uploadOne(f));
      const run = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/run`, { json: {} });
      expect([200, 201, 202, 409].includes(run.status), `POST run status ${run.status}: ${short(run.text)}`);
      return `unggah=${uploaded.length} file; run HTTP ${run.status}`;
    });

    let reviewState = null;
    const askback = { observed: false, questions: [], answeredRounds: 0, statuses: new Set() };
    await step("G1d", "Agen 6 langkah selesai di review (ask-back bila perlu)", async () => {
      const deadline = Date.now() + args.timeoutMs;
      let state = null;
      let rounds = 0;
      while (Date.now() < deadline) {
        state = await getState();
        const status = getStatus(state);
        if (status) askback.statuses.add(status);
        expect(status === null || TERMINAL_STATUSES.has(status), `status tidak resmi: ${status}`);
        const pending = pendingQuestions(state);
        const highPending = pending.filter((q) => (q.priority ?? "tinggi") === "tinggi");
        if (pending.length && !askback.observed) {
          askback.observed = true;
          askback.questions = pending.map((q) => ({
            id: q.id ?? null,
            field: q.field ?? null,
            priority: q.priority ?? null,
            question: q.question ?? null,
          }));
          expect(highPending.length <= 3, `pertanyaan tinggi terbuka > 3: ${highPending.length}`);
          expect(pending.every((q) => typeof q.question === "string" && q.question.length > 5),
            "pertanyaan ask-back tidak berisi teks spesifik");
          expect(status === "menunggu", `saat ask-back status=${status}, seharusnya menunggu`);
        }
        if (status === "menunggu" && pending.length > 0) {
          if (!args.autoAnswer) {
            throw new Error(`Ask-back ditemukan (${pending.length}) dan --no-auto-answer aktif`);
          }
          expect(rounds < 5, "terlalu banyak putaran ask-back (>5)");
          rounds++;
          askback.answeredRounds = rounds;
          await answerQuestions(pending.map((q) => ({
            id: q.id ?? q.field,
            field: q.field ?? null,
            value: answerValueFor(q),
          })));
          await sleep(args.pollMs);
          continue;
        }
        const docs = getDocs(state);
        const types = docs.map(getDocType);
        const coreReady = ["form_iasc", "surat_bank", "aduan_cekrekening"].every((t) => types.includes(t));
        if (status === "menunggu" && coreReady) {
          reviewState = state;
          break;
        }
        if (status === "disetujui" || status === "terkirim") {
          throw new Error(`status=${status} sebelum review; seharusnya menunggu persetujuan`);
        }
        await sleep(args.pollMs);
      }
      expect(reviewState, `agen tidak selesai di review dalam ${args.timeoutMs} ms`);
      if (args.scenario === "askback") {
        expect(askback.observed, "skenario askback: pertanyaan tidak pernah muncul");
        expect(askback.answeredRounds >= 1, "skenario askback: tidak ada jawaban yang dikirim");
      }
      const types = getDocs(reviewState).map(getDocType);
      return `status=${getStatus(reviewState)}, dokumen=${types.join(",")}, askback=${askback.observed ? askback.questions.length : 0}, jawaban=${askback.answeredRounds}`;
    });

    const docs = getDocs(reviewState);
    let draftDocs = [];
    await step("G4", "Review: 3 dokumen DRAF + ringkasan 3 poin + status menunggu", async () => {
      expect(getStatus(reviewState) === "menunggu", `status review=${getStatus(reviewState)}`);
      const types = docs.map(getDocType);
      for (const t of ["form_iasc", "surat_bank", "aduan_cekrekening"]) {
        expect(types.includes(t), `dokumen ${t} tidak ada; ada=[${types.join(",")}]`);
      }
      expect(docs.length >= 3, `jumlah dokumen ${docs.length} < 3`);
      for (const d of docs) {
        const wm = getDocWatermark(d);
        expect(wm === "DRAFT", `watermark pratinjau=${wm} pada ${getDocId(d)}`);
        expect(!d?.pdfFinalUrl, `pdfFinalUrl sudah terisi sebelum Setujui pada ${getDocId(d)}`);
        const sum = getDocSummary(d);
        if (sum !== null && sum !== undefined) {
          expect(Array.isArray(sum) && sum.length === 3, `ringkasan 3 poin tidak tepat 3 untuk ${getDocId(d)}`);
        }
      }
      draftDocs = docs;
      return `${docs.length} dokumen: ${types.join(", ")}`;
    });

    const uploadToDocsMs = Date.now() - uploadStart;
    await step("G10a", "Waktu unggah → 3 dokumen siap < 5 menit", async () => {
      const timer = getTimer(reviewState);
      const serverMs = typeof timer?.durasiMs === "number" ? timer.durasiMs
        : (timer?.mulaiPada && timer?.berhentiPada
          ? new Date(timer.berhentiPada).getTime() - new Date(timer.mulaiPada).getTime()
          : null);
      const ms = serverMs ?? uploadToDocsMs;
      expect(ms < 300000, `waktu ${ms} ms >= 300000 ms (target < 5 menit)`);
      context.timing = { clientMs: uploadToDocsMs, serverMs };
      return `server=${serverMs ?? "n/a"} ms, client=${uploadToDocsMs} ms`;
    });

    await step("G3", "Audit memuat rdap.lookup, webrisk.lookup, laporan.search + 6 langkah", async () => {
      const audit = await getAudit();
      const text = auditText(audit);
      for (const tool of ["rdap.lookup", "webrisk.lookup", "laporan.search"]) {
        expect(text.includes(tool), `audit tidak memuat ${tool}`);
      }
      const timeline = reviewState?.timelineAgen ?? reviewState?.steps ?? reviewState?.agentSteps ?? [];
      if (Array.isArray(timeline) && timeline.length) {
        const nums = new Set(timeline.map((e) => e?.langkah ?? e?.stepNo ?? e?.step_no ?? e?.step).filter(Number.isInteger));
        for (const n of [1, 2, 3, 4, 5, 6]) {
          expect(nums.has(n) || timeline.length >= 6, `langkah ${n} tidak terlihat di timelineAgen`);
        }
      }
      return "ketiga tool ada di audit";
    });

    await step("G6", "Sebelum Setujui: deliver ditolak, 0 dokumen keluar", async () => {
      const deliver = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/deliver`, { json: {} });
      expect(GUARD_REJECT.has(deliver.status),
        `POST deliver sebelum Setujui harus 4xx guard, dapat ${deliver.status}: ${short(deliver.text)}`);
      const errCode = deliver.data?.error?.code ?? deliver.data?.code;
      if (errCode) {
        expect(["APPROVAL_REQUIRED", "ILLEGAL_TRANSITION", "FORBIDDEN", "GATE1_NOT_PASSED", "VALIDATION_ERROR"]
          .includes(String(errCode)), `kode error deliver sebelum Setujui=${errCode}`);
      }
      const after = await getState();
      expect(getStatus(after) === "menunggu", `status berubah jadi ${getStatus(after)} setelah deliver ditolak`);
      expect(getDelivery(after)?.status !== "terkirim", "pengiriman.status terkirim sebelum Setujui");
      const auditPre = auditText(await getAudit());
      expect(!/delivery\.sent/i.test(auditPre), "audit memuat delivery.sent sebelum Setujui");
      expect(!/smtp\.send/i.test(auditPre), "audit memuat smtp.send sebelum Setujui");
      const docId = getDocId(draftDocs[0]);
      const dl = await client.raw("GET", `/api/incidents/${encodeURIComponent(context.incidentId)}/documents/${encodeURIComponent(docId)}/download?version=final`);
      if (dl.status === 200) {
        const buf = Buffer.from(await dl.arrayBuffer());
        const textish = buf.toString("latin1");
        expect(/DRAF/i.test(textish) || /DRAFT/i.test(textish) || /watermark.*draft/i.test(JSON.stringify([...dl.headers])),
          "unduhan 'final' sebelum approval mengembalikan PDF tanpa tanda DRAF");
      } else {
        expect(dl.status === 403 || dl.status === 404 || dl.status === 400 || dl.status === 409,
          `unduhan final sebelum approval status=${dl.status}`);
      }
      return `deliver HTTP ${deliver.status}; status tetap menunggu; final-download HTTP ${dl.status}`;
    });

    let correctionFact = findCorrectionFact(reviewState);
    let firstCorrection = null;
    await step("G5", "Gerbang 1: koreksi field mengubah dokumen + tercatat audit", async () => {
      expect(correctionFact, "tidak menemukan fakta ber-id (path/factId) di GET state untuk dikoreksi");
      const factId = correctionFact.factId ?? correctionFact.id;
      const pathBefore = correctionFact.path ?? correctionFact.field ?? correctionFact.fieldPath;
      const newValue = correctionValueFor(correctionFact, 1);
      const hashesBefore = docs.map((d) => `${getDocId(d)}:${getDocVersionOrHash(d)}`);
      const patch = await client.json("PATCH",
        `/api/incidents/${encodeURIComponent(context.incidentId)}/facts/${encodeURIComponent(factId)}`,
        { json: { value: newValue } });
      expect(patch.status >= 200 && patch.status < 300, `PATCH fakta status ${patch.status}: ${short(patch.text)}`);
      const deadline = Date.now() + Math.min(args.timeoutMs, 45000);
      let changed = false;
      let after = null;
      while (Date.now() < deadline) {
        after = await getState();
        const newDocs = getDocs(after);
        const hashesAfter = newDocs.map((d) => `${getDocId(d)}:${getDocVersionOrHash(d)}`);
        const factAfter = [...getFacts(after), ...collectObjects(after)].find((f) => {
          const p = f?.path ?? f?.field ?? f?.fieldPath;
          const id = String(f?.factId ?? f?.id ?? "");
          return p === pathBefore || id === String(factId);
        });
        const ver = factAfter?.verification;
        const val = factAfter?.value;
        const valueOk = val === newValue || JSON.stringify(val) === JSON.stringify(newValue);
        if (valueOk && (ver === "dikoreksi" || ver === undefined) && JSON.stringify(hashesAfter) !== JSON.stringify(hashesBefore)) {
          changed = true;
          reviewState = after;
          firstCorrection = { factId, path: pathBefore, oldValue: correctionFact.value, newValue, ver, hashesBefore, hashesAfter };
          break;
        }
        if (valueOk && ver === "dikoreksi") {
          // hash belum berubah boleh jadi render masih berjalan; lanjut polling
        }
        await sleep(args.pollMs);
      }
      expect(changed, `koreksi ${pathBefore} tidak tercermin di dokumen (hash tidak berubah / verifikasi bukan dikoreksi)`);
      const audit = auditText(await getAudit());
      expect(audit.includes(String(newValue)) || /koreksi|correct|fact\.updated|fact\.corrected/i.test(audit),
        "audit tidak mencatat koreksi field");
      return `${pathBefore}: ${short(correctionFact.value)} → ${short(newValue)}, ver=${firstCorrection.ver}, dokumen dirender ulang`;
    });

    await step("G7", "Setujui (Gerbang 2) → disetujui, hash approval tersimpan, tidak auto-kirim", async () => {
      const approve = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/approve`, { json: {} });
      expect(approve.status >= 200 && approve.status < 300, `POST approve status ${approve.status}: ${short(approve.text)}`);
      const state = await waitForState((s) => getStatus(s) === "disetujui", "status disetujui");
      const finalDocs = getDocs(state);
      expect(finalDocs.length >= 3, `dokumen setelah approve ${finalDocs.length}`);
      for (const d of finalDocs) {
        expect(getDocWatermark(d) === "FINAL", `watermark dokumen ${getDocId(d)} bukan FINAL: ${getDocWatermark(d)}`);
        expect(typeof getDocHash(d) === "string" && getDocHash(d).length >= 16, `hash FINAL tidak ada untuk ${getDocId(d)}`);
      }
      const approval = getApprovalInfo(state);
      const approvalText = JSON.stringify(approval);
      expect(/disetujui|documentHashes|sha256|approved/i.test(approvalText) || /approval/i.test(auditText(await getAudit())),
        "approval/hash tidak terlihat di state atau audit");
      expect(getDelivery(state)?.status !== "terkirim", "Setujui langsung mengirim (terkirim)");
      const audit = auditText(await getAudit());
      expect(!/delivery\.sent/i.test(audit), "audit memuat delivery.sent setelah Setujui sebelum Kirim");
      expect(!/smtp\.send/i.test(audit) || /approval/i.test(audit), "smtp.send muncul tanpa penanda approval");
      // klik ganda idempoten: panggilan kedua tidak boleh mengubah status/terkirim
      const second = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/approve`, { json: {} });
      expect([200, 201, 409].includes(second.status), `approve kedua status ${second.status}: ${short(second.text)}`);
      const afterSecond = await getState();
      expect(getStatus(afterSecond) === "disetujui", `status setelah approve kedua=${getStatus(afterSecond)}`);
      context.finalDocs = finalDocs;
      context.approvedHashes = Object.fromEntries(finalDocs.map((d) => [getDocId(d), getDocHash(d)]));
      return `status=disetujui, ${finalDocs.length} FINAL, approve-2 HTTP ${second.status}`;
    });

    await step("G9", "Koreksi setelah Setujui → approval.revoked, kembali menunggu, wajib Setujui ulang", async () => {
      expect(correctionFact, "fact untuk koreksi kedua tidak ada");
      const factId = correctionFact.factId ?? correctionFact.id;
      const newValue = correctionValueFor(correctionFact, 2);
      const patch = await client.json("PATCH",
        `/api/incidents/${encodeURIComponent(context.incidentId)}/facts/${encodeURIComponent(factId)}`,
        { json: { value: newValue } });
      expect(patch.status >= 200 && patch.status < 300, `PATCH saat disetujui status ${patch.status}: ${short(patch.text)}`);
      const state = await waitForState((s) => getStatus(s) === "menunggu", "status kembali menunggu setelah revoke");
      const audit = auditText(await getAudit());
      expect(/approval\.revoked|revoked_at|dicabut/i.test(audit) || /revok/i.test(JSON.stringify(state)),
        "audit/state tidak menunjukkan approval dicabut");
      const approval = JSON.stringify(getApprovalInfo(state));
      expect(!/documentHashes[^]]*"sha256"/.test(approval) || /revok|false/i.test(approval),
        "approval lama masih aktif setelah edit");
      const doc = getDocs(state)[0];
      if (doc) expect(getDocWatermark(doc) !== "FINAL", "dokumen masih FINAL setelah approval dicabut");
      // deliver harus ditolak lagi sebelum approve ulang
      const deliver = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/deliver`, { json: {} });
      expect(GUARD_REJECT.has(deliver.status), `deliver setelah revoke harus ditolak, dapat ${deliver.status}`);
      // tunggu dokumen draf siap dirender ulang lalu Setujui ulang
      await waitForState((s) => {
        const ds = getDocs(s);
        const types = ds.map(getDocType);
        return getStatus(s) === "menunggu" && ds.length >= 3 &&
          ["form_iasc", "surat_bank", "aduan_cekrekening"].every((t) => types.includes(t));
      }, "dokumen DRAF siap setelah revoke", Math.min(args.timeoutMs, 45000));
      const approve2 = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/approve`, { json: {} });
      expect(approve2.status >= 200 && approve2.status < 300, `approve ulang status ${approve2.status}: ${short(approve2.text)}`);
      const approved2 = await waitForState((s) => getStatus(s) === "disetujui", "disetujui setelah approve ulang");
      const newHashes = Object.fromEntries(getDocs(approved2).map((d) => [getDocId(d), getDocHash(d)]));
      expect(JSON.stringify(newHashes) !== JSON.stringify(context.approvedHashes),
        "hash dokumen tidak berubah setelah koreksi + Setujui ulang");
      context.finalDocs = getDocs(approved2);
      return `revoked → menunggu → approve ulang disetujui; hash baru ${Object.values(newHashes).map((h) => String(h).slice(0, 8)).join(",")}`;
    });

    await step("G8", "Kirim eksplisit → terkirim, smtp + calendar + audit", async () => {
      const deliver = await client.json("POST", `/api/incidents/${encodeURIComponent(context.incidentId)}/deliver`, { json: {} });
      expect(deliver.status >= 200 && deliver.status < 300, `POST deliver status ${deliver.status}: ${short(deliver.text)}`);
      const state = await waitForState((s) => getStatus(s) === "terkirim", "status terkirim");
      const delivery = getDelivery(state);
      const audit = await getAudit();
      const text = auditText(audit);
      expect(text.includes("smtp.send"), "audit tidak memuat smtp.send");
      expect(text.includes("calendar.schedule"), "audit tidak memuat calendar.schedule");
      const msgId = delivery?.pesanId ?? delivery?.messageId ?? delivery?.message_id
        ?? audit?.messageId ?? null;
      if (msgId) expect(String(msgId).length > 0, "messageId kosong");
      const followUp = delivery?.followUp ?? state?.followUp ?? state?.followups ?? null;
      if (followUp && typeof followUp === "object" && "dijadwalkan" in followUp) {
        expect(followUp.dijadwalkan === true, "follow-up tidak dijadwalkan");
      }
      // unduh dokumen final setelah approval
      const docId = getDocId(getDocs(state)[0]);
      let dl = await client.raw("GET", `/api/incidents/${encodeURIComponent(context.incidentId)}/documents/${encodeURIComponent(docId)}/download?version=final`);
      if (dl.status !== 200) {
        dl = await client.raw("GET", `/api/incidents/${encodeURIComponent(context.incidentId)}/documents/${encodeURIComponent(docId)}/download`);
      }
      expect(dl.status === 200, `unduh dokumen final status ${dl.status}`);
      const buf = Buffer.from(await dl.arrayBuffer());
      expect(buf.length > 100, "PDF final kosong/terlalu kecil");
      const reqHash = crypto.createHash("sha256").update(buf).digest("hex");
      const expected = getDocHash(getDocs(state)[0]);
      if (expected) {
        expect(reqHash === String(expected), `SHA-256 PDF final (${reqHash.slice(0, 12)}…) tidak cocok dengan hash dokumen (${String(expected).slice(0, 12)}…)`);
      }
      return `status=terkirim; messageId=${msgId ?? "via audit"}; pdf=${buf.length}B sha256=${reqHash.slice(0, 12)}… expected=${expected ? String(expected).slice(0, 12) : "?"}`;
    });

    await step("G2", "Ask-back spesifik (observasi selama alur)", async () => {
      if (args.scenario === "askback") {
        expect(askback.observed, "ask-back tidak teramati");
        expect(askback.answeredRounds >= 1, "tidak ada jawaban ask-back terkirim");
      }
      return askback.observed
        ? `${askback.questions.length} pertanyaan, ${askback.answeredRounds} putaran jawaban`
        : "tidak ada ask-back pada fixture ini (valid untuk fixture lengkap)";
    });

    await step("G10b", "Status resmi saja + iterasi singkat", async () => {
      expect(hasAnyStatus(askback.statuses, TERMINAL_STATUSES),
        `status non-resmi terlihat: ${[...askback.statuses].join(",")}`);
      const states = new Set([...askback.statuses, "disetujui", "terkirim"]);
      return `status terlihat: ${[...states].join(" → ")}`;
    });
  } catch (err) {
    failed = { checkId: err.checkId ?? null, message: err.message };
  }

  const finishedAt = new Date().toISOString();
  const summary = {
    baseUrl: args.baseUrl,
    scenario: args.scenario,
    startedAt,
    finishedAt,
    elapsedMs: Date.now() - t0,
    ok: !failed,
    failed,
    incidentId: context.incidentId,
    timing: context.timing ?? null,
    checks,
  };

  console.log("\n=== RINGKASAN SMOKE ===");
  console.log(`base=${args.baseUrl} scenario=${args.scenario} incident=${context.incidentId ?? "-"}`);
  console.log(`lulus=${checks.filter((c) => c.status === "PASS").length} gagal=${checks.filter((c) => c.status === "FAIL").length} durasi=${Date.now() - t0}ms`);
  if (context.timing) console.log(`waktu unggah→3 dokumen: server=${context.timing.serverMs ?? "n/a"}ms client=${context.timing.clientMs}ms`);
  if (failed) console.log(`GAGAL di ${failed.checkId ?? "?"}: ${failed.message}`);

  if (args.report) {
    const out = path.isAbsolute(args.report) ? args.report : path.resolve(REPO_ROOT, args.report);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
    console.log(`laporan: ${out}`);
  }
  if (failed) process.exitCode = 1;
}

function getDocVersionOrHash(doc) {
  return `${doc?.version ?? ""}:${getDocHash(doc) ?? ""}`;
}

main().catch((err) => {
  console.error("smoke error:", err);
  process.exitCode = 1;
});
