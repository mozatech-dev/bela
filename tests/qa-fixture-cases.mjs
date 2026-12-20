#!/usr/bin/env node
/**
 * BELA — verifikasi F-QA-01: semua fixture case-04..10 dapat dipilih lewat
 * upload default (basename file unik), termasuk F3 multi-rekening tanpa
 * override BELA_FIXTURE_CASES_DIR.
 *
 * Pemakaian:
 *   node tests/qa-fixture-cases.mjs --base-url http://127.0.0.1:3512
 *   node tests/qa-fixture-cases.mjs --base-url http://127.0.0.1:3512 --report /tmp/qa-cases.json
 *
 * Semua data sintetis. Node stdlib saja.
 *
 * Catatan tanggal: fixture case-08 memakai referenceDate 2026-12-19. Bila jam
 * sistem bukan 2026-12-19, jalankan server dengan env BELA_REFERENCE_DATE=2026-12-19
 * agar tanggal relatif ("kemarin" -> 2026-12-18) deterministik.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const BASE = (arg("base-url", process.env.BELA_BASE_URL || "http://127.0.0.1:3512")).replace(/\/+$/, "");
const REPORT = arg("report", null);
const POLL_MS = Number(arg("poll", "200"));
const TIMEOUT_MS = Number(arg("timeout", "60000"));
const ALL_CASES = ["04", "05", "06", "07", "08", "09", "10"];
const casesArg = arg("cases", "");
const CASES = casesArg ? casesArg.split(",").map((x) => x.trim()).filter(Boolean) : ALL_CASES;
// Untuk deployment publik yang tidak mengunci BELA_REFERENCE_DATE: terima
// occurredAt case-08 = kemarin relatif terhadap jam saat ini (perilaku benar).
const ALLOW_CURRENT_DATE = process.env.QA_ALLOW_CURRENT_DATE === "1";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}
function short(v, n = 300) {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
}
// Bandingkan struktur tanpa bergantung urutan kunci objek (Postgres JSONB bisa mengubah urutan).
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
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
      const pair = raw.split(";")[0] || "";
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
    return { status: res.status, data, text };
  }
}

const client = new Client(BASE);
const results = [];
const startedAt = new Date().toISOString();

function getField(draft, fieldPath) {
  if (fieldPath === "incident.bankTargets") {
    return { value: draft?.incident?.bankTargets?.value, obj: draft?.incident?.bankTargets };
  }
  const m = /^incident\.bankTargets\[(\d+)\]\.(\w+)$/.exec(fieldPath);
  if (m) {
    const arr = draft?.incident?.bankTargets?.value;
    const idx = Number(m[1]);
    return {
      value: Array.isArray(arr) && arr[idx] ? arr[idx][m[2]] : undefined,
      obj: draft?.incident?.bankTargets,
    };
  }
  const parts = fieldPath.split(".");
  let parent = draft;
  for (let i = 0; i < parts.length - 1; i++) parent = parent?.[parts[i]];
  const key = parts[parts.length - 1];
  return { value: parent?.[key]?.value, obj: parent?.[key] };
}

function pendingQuestions(state) {
  const qs = state?.pertanyaan ?? state?.laporan?.openQuestions ?? [];
  return qs.filter((q) => {
    const st = String(q?.status ?? "").toLowerCase();
    return !["dijawab", "dilewati", "answered", "skipped", "closed"].includes(st) && q?.jawaban == null;
  });
}

async function testCase(num) {
  const dir = path.join(REPO_ROOT, "fixtures", "cases");
  const fsList = await (await import("node:fs/promises")).readdir(dir);
  const fileName = fsList.find((f) => f.startsWith(`case-${num}-`) && f.endsWith(".json"));
  expect(fileName, `file fixture case-${num} tidak ditemukan`);
  const fx = JSON.parse(await readFile(path.join(dir, fileName), "utf8"));
  expect(fx.sintetis === true, `${fileName} bukan sintetis`);

  const victim = {
    name: fx.konteks_pelapor?.nama,
    phone: fx.konteks_pelapor?.telepon,
    email: fx.konteks_pelapor?.email,
  };
  const created = await client.json("POST", "/api/incidents", { json: { consent: true, victim } });
  expect(created.status >= 200 && created.status < 300, `create status ${created.status}: ${short(created.text)}`);
  const id = created.data?.id;
  expect(typeof id === "string", "id insiden hilang");

  const uploaded = [];
  for (const ev of fx.evidence) {
    expect(typeof ev.file === "string" && ev.file.trim(), `${fileName} ${ev.evidence_id} tidak punya file`);
    const abs = path.resolve(REPO_ROOT, ev.file);
    const bytes = await readFile(abs);
    const ext = path.extname(abs).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".pdf" ? "application/pdf" : "image/jpeg";
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: mime }), path.basename(abs));
    if (ev.sumber) form.append("kind", ev.sumber);
    const up = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/evidence`, { form });
    expect(up.status === 201 || up.status === 200,
      `upload ${ev.file} status ${up.status}: ${short(up.text)}`);
    expect(up.data?.bukti?.some((b) => b.fileName === path.basename(abs)),
      `${path.basename(abs)} tidak muncul di bukti[]`);
    uploaded.push(`${path.basename(abs)}(${up.status})`);
  }

  const run = await client.json("POST", `/api/incidents/${encodeURIComponent(id)}/run`, { json: {} });
  expect(run.status >= 200 && run.status < 300, `run status ${run.status}: ${short(run.text)}`);

  let state = null;
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const r = await client.json("GET", `/api/incidents/${encodeURIComponent(id)}`);
    expect(r.status === 200, `GET state ${r.status}: ${short(r.text)}`);
    state = r.data;
    if (state?.status === "menunggu" && ((state.dokumen || []).length > 0 || pendingQuestions(state).length > 0)) break;
    await sleep(POLL_MS);
  }
  expect(state, "tidak ada state");
  expect(state.status === "menunggu", `status=${state.status} (harap menunggu)`);

  const draft = state.laporan;
  const harapan = fx.harapan || {};
  if (harapan.extractionStatus) {
    expect(draft?.extraction?.status === harapan.extractionStatus,
      `extraction.status=${draft?.extraction?.status}, harap ${harapan.extractionStatus}`);
  }
  if (typeof harapan.siapGerbang1 === "boolean") {
    expect(draft?.kelengkapan?.siapGerbang1 === harapan.siapGerbang1,
      `siapGerbang1=${draft?.kelengkapan?.siapGerbang1}, harap ${harapan.siapGerbang1}`);
  }
  for (const [p, expected] of Object.entries(harapan.nilai || {})) {
    const got = getField(draft, p).value;
    if (stable(got) !== stable(expected)) {
      const isRelativeDate = num === "08" && p === "incident.occurredAt" && ALLOW_CURRENT_DATE;
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      if (isRelativeDate && got === yesterday) continue;
      throw new Error(`${p}=${short(got)}, harap ${short(expected)} (case-08: pastikan server memakai BELA_REFERENCE_DATE=2026-12-19 bila jam sistem != 19 Des 2026)`);
    }
  }
  for (const [p, expected] of Object.entries(harapan.nilaiHarusKosong || {})) {
    const got = getField(draft, p).value;
    expect(got === expected, `${p}=${short(got)}, harap kosong ${short(expected)}`);
  }
  for (const [p, forbidden] of Object.entries(harapan.nilaiHarusBukan || {})) {
    const got = getField(draft, p).value;
    expect(got !== forbidden, `${p}=${short(got)} tidak boleh ${short(forbidden)}`);
  }
  for (const p of harapan.konflikFields || []) {
    const f = getField(draft, p).obj;
    expect(f?.verification === "konflik", `${p}.verification=${f?.verification}, harap konflik`);
    expect(f?.value === null, `${p}.value harus null saat konflik`);
    const expectedOpts = harapan.conflictOptions?.[p];
    if (expectedOpts) {
      expect(Array.isArray(f?.options) && expectedOpts.every((o) => f.options.includes(o)),
        `${p}.options=${short(f?.options)}, harap memuat ${short(expectedOpts)}`);
    }
  }
  for (const p of harapan.missingFields || []) {
    expect(Array.isArray(draft?.missingFields) && draft.missingFields.includes(p),
      `missingFields tidak memuat ${p}: ${short(draft?.missingFields)}`);
  }
  if (harapan.confidenceMax) {
    for (const [p, max] of Object.entries(harapan.confidenceMax)) {
      const f = getField(draft, p).obj;
      expect(typeof f?.confidence === "number" && f.confidence <= max,
        `${p}.confidence=${f?.confidence}, harap <= ${max}`);
    }
  }
  if (harapan.warningsInclude) {
    const warnings = JSON.stringify(draft?.extraction?.warnings || []);
    for (const w of harapan.warningsInclude) {
      expect(warnings.toLowerCase().includes(String(w).toLowerCase()),
        `warnings tidak memuat "${w}": ${short(warnings)}`);
    }
  }
  const pending = pendingQuestions(state);
  expect(pending.length <= 3, `pertanyaan terbuka=${pending.length} > 3`);
  if (Array.isArray(harapan.questionsHigh) && harapan.questionsHigh.length > 0) {
    expect(pending.length >= 1, "pertanyaan ask-back tidak muncul");
    const pendingFields = pending.map((q) => q.field);
    expect(pendingFields.every((f) => harapan.questionsHigh.includes(f)),
      `field pertanyaan=${short(pendingFields)} tidak sesuai ekspektasi ${short(harapan.questionsHigh)}`);
  }
  if (Array.isArray(harapan.questionsHigh) && harapan.questionsHigh.length === 0) {
    expect(pending.length === 0, `tidak boleh ada pertanyaan terbuka: ${short(pending.map((q) => q.field))}`);
  }
  if (harapan.unreadableEvidence) {
    for (const evId of harapan.unreadableEvidence) {
      const b = (state.bukti || []).find((x) => x.id === evId);
      expect(b && (b.ok === false || b.extractionMode === "gagal"),
        `bukti ${evId} tidak ditandai gagal/tidak terbaca: ${short(b)}`);
    }
  }

  const docs = state.dokumen || [];
  const types = docs.map((d) => d.docType);
  if (num === "05") {
    expect(types.filter((t) => t === "form_iasc").length === 2, `Form IASC=${types.filter((t) => t === "form_iasc").length}, harap 2`);
    expect(types.filter((t) => t === "surat_bank").length === 2, `surat bank=${types.filter((t) => t === "surat_bank").length}, harap 2`);
    expect(types.filter((t) => t === "aduan_cekrekening").length === 1, "aduan CekRekening harus 1");
    expect(docs.length === 5, `total dokumen=${docs.length}, harap 5`);
    for (const d of docs) expect(d.watermark === "DRAFT", `watermark=${d.watermark} pada ${d.docType}`);
    const titles = docs.map((d) => d.judul).join(" | ");
    expect(/BCA/i.test(titles) && /BRI/i.test(titles), `judul dokumen tidak memuat BCA/BRI: ${titles}`);
  }
  if (num === "04") {
    expect(docs.length >= 3, `dokumen case-04=${docs.length}`);
    const f = getField(draft, "incident.lossAmount").obj;
    expect(f?.source === "mutasi", `source lossAmount=${f?.source}, harap mutasi`);
  }
  const detail = `extraction=${draft?.extraction?.status}, siapGerbang1=${draft?.kelengkapan?.siapGerbang1}, ` +
    `pendingQ=${pending.length}${pending.length ? ` (${pending.map((q) => q.field).join("|")})` : ""}, ` +
    `docs=${docs.length}${docs.length ? ` (${types.join(",")})` : ""}, bukti=${uploaded.join(", ")}`;
  results.push({ case: `case-${num}`, file: fileName, status: "PASS", detail, incidentId: id });
  console.log(`PASS case-${num} · ${detail}`);
}

const failures = [];
for (const num of CASES) {
  try {
    await testCase(num);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`FAIL case-${num} — ${message}`);
    failures.push({ case: `case-${num}`, message });
    results.push({ case: `case-${num}`, status: "FAIL", error: message });
  }
}
const failed = failures.length ? { message: failures.map((f) => `${f.case}: ${f.message}`).join(" | "), failures } : null;

const summary = {
  baseUrl: BASE,
  startedAt,
  finishedAt: new Date().toISOString(),
  ok: !failed,
  failed,
  results,
};
console.log("\n=== RINGKASAN FIXTURE CASES 04–10 ===");
console.log(`lulus=${results.filter((r) => r.status === "PASS").length}/${CASES.length} gagal=${failures.length}`);
if (REPORT) {
  const out = path.isAbsolute(REPORT) ? REPORT : path.resolve(REPO_ROOT, REPORT);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(`laporan: ${out}`);
}
if (failed) process.exitCode = 1;
