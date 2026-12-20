#!/usr/bin/env node
/**
 * BELA — dry-run skrip demo (L16-01).
 *
 * Membuktikan bahwa daftar bukti yang ditulis di docs/VIDEO-SCRIPT.md dan
 * docs/G1-DEMO-SCRIPT.md benar-benar berakhir di layar review:
 *   status=menunggu, subStatus=menunggu_persetujuan,
 *   Gerbang 1 lulus, 0 pertanyaan terbuka, 3 dokumen DRAF (Form IASC,
 *   surat pengaduan bank, aduan CekRekening), tanpa konflik nominal.
 *
 * Daftar bukti skrip (satu set fixture konsisten, case-03 chat + transfer):
 *   1. fixtures/screenshots/sintetis-03-chat.png
 *   2. fixtures/screenshots/sintetis-03-bukti-transfer.png
 *
 * Dua pertanyaan ask-back (identitas pelapor) dijawab otomatis dengan data
 * sintetis dari fixtures/cases/case-03-fallback-ambigu.json, sama seperti
 * operator demo menjawabnya di layar. Pertanyaan konflik/field lain = GAGAL.
 *
 * Pemakaian (Node stdlib saja, tanpa dependensi tambahan):
 *   node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3000
 *   node scripts/verify-demo-script.mjs --base-url https://... --report docs/qa-evidence/verify-demo-script.json
 *
 * Semua data sintetis. Skrip ini TIDAK merekam video dan TIDAK mengubah aset.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SCRIPTED_UPLOADS = [
  "fixtures/screenshots/sintetis-03-chat.png",
  "fixtures/screenshots/sintetis-03-bukti-transfer.png",
];

const EXPECTED_DOC_TYPES = ["form_iasc", "surat_bank", "aduan_cekrekening"];
const ALLOWED_ASK_FIELDS = new Set(["victim.name", "victim.phone"]);
const SYNTHETIC_ANSWERS = {
  "victim.name": "Rina Kartika",
  "victim.phone": "0812-0000-0001",
  "victim.email": "rina.sintetis@contoh.test",
};
const TERMINAL_STATUSES = new Set(["menunggu", "memeriksa", "disetujui", "terkirim"]);

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const BASE = (arg("base-url", process.env.BELA_BASE_URL || "http://127.0.0.1:3000")).replace(/\/+$/, "");
const REPORT = arg("report", null);
const POLL_MS = Number(arg("poll", "250"));
const TIMEOUT_MS = Number(arg("timeout", "60000"));
const HELP = process.argv.includes("--help") || process.argv.includes("-h");
const USAGE = `BELA — dry-run skrip demo (case-03: 2 file sintetis).

Pemakaian:
  node scripts/verify-demo-script.mjs --base-url <URL> [--report <path>] [--poll <ms>] [--timeout <ms>]
  node scripts/verify-demo-script.mjs --help

Opsi:
  --base-url <URL>   URL aplikasi BELA (default BELA_BASE_URL atau http://127.0.0.1:3000)
  --report <path>    Tulis laporan JSON hasil dry-run ke path ini
  --poll <ms>        Interval polling status (default 250)
  --timeout <ms>     Batas waktu tiap tahap (default 60000)
  -h, --help         Tampilkan bantuan ini tanpa menghubungi server

Skrip membuat insiden sintetis dengan consent, mengunggah fixtures/screenshots/sintetis-03-chat.png
dan fixtures/screenshots/sintetis-03-bukti-transfer.png, menjawab 2 ask-back identitas pelapor,
lalu memverifikasi status menunggu/menunggu_persetujuan + 3 dokumen DRAF tanpa konflik.
Tidak merekam video dan tidak mengubah aset.`;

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
    const headers = {};
    let body;
    if (opts.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.json);
    }
    if (opts.form !== undefined) body = opts.form;
    if (this.cookies.size) {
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
        if (v) this.cookies.set(k, v);
        else this.cookies.delete(k);
      }
    }
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { status: res.status, data, text };
  }
}

async function uploadOne(client, incidentId, filePath) {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(REPO_ROOT, filePath);
  const bytes = await readFile(abs);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "image/png" }), path.basename(abs));
  const r = await client.req("POST", `/api/incidents/${encodeURIComponent(incidentId)}/evidence`, { form });
  expect(r.status >= 200 && r.status < 300, `unggah ${path.basename(abs)} status ${r.status}: ${short(r.text)}`);
  return { file: filePath, bytes: bytes.length, status: r.status };
}

function pendingQuestions(state) {
  const qs = Array.isArray(state?.pertanyaan) ? state.pertanyaan : [];
  return qs.filter((q) => q && (q.status === "terbuka" || q.status === "open"));
}

async function main() {
  const client = new Client(BASE);
  const checks = [];
  const startedAt = new Date().toISOString();
  const step = async (id, name, fn) => {
    try {
      const detail = await fn();
      checks.push({ id, name, status: "PASS", detail: detail ?? null });
      console.log(`PASS ${id} · ${name}${detail ? ` — ${short(detail, 320)}` : ""}`);
      return detail;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      checks.push({ id, name, status: "FAIL", error: message });
      throw err;
    }
  };

  let incidentId = null;
  let finalState = null;
  const askback = [];

  try {
    await step("D0", "Healthcheck", async () => {
      const r = await client.req("GET", "/api/health");
      expect(r.status === 200 && r.data?.status === "ok", `health ${r.status}: ${short(r.text)}`);
      return `version=${r.data?.version ?? "?"}`;
    });

    await step("D1", "Buat insiden sintetis dengan consent", async () => {
      const r = await client.req("POST", "/api/incidents", { json: { consent: true } });
      expect(r.status >= 200 && r.status < 300, `create ${r.status}: ${short(r.text)}`);
      incidentId = r.data?.id;
      expect(typeof incidentId === "string" && incidentId.length >= 8, "id insiden tidak ada");
      expect(client.cookies.size > 0, "cookie sesi tidak diset");
      expect(r.data?.status === "menunggu", `status awal ${r.data?.status}`);
      return `id=${incidentId}; bukti=${SCRIPTED_UPLOADS.length} file`;
    });

    await step("D2", "Unggah daftar bukti skrip + mulai agen", async () => {
      const uploaded = [];
      for (const f of SCRIPTED_UPLOADS) uploaded.push(await uploadOne(client, incidentId, f));
      const r = await client.req("POST", `/api/incidents/${encodeURIComponent(incidentId)}/run`, { json: {} });
      expect([200, 201, 202, 409].includes(r.status), `run ${r.status}: ${short(r.text)}`);
      return uploaded.map((u) => `${path.basename(u.file)}(${u.bytes}B)`).join(", ");
    });

    await step("D3", "Agen berhenti di review (menunggu_persetujuan), tanpa konflik", async () => {
      let state = null;
      let rounds = 0;
      const deadline = Date.now() + TIMEOUT_MS;
      while (Date.now() < deadline) {
        const r = await client.req("GET", `/api/incidents/${encodeURIComponent(incidentId)}`);
        expect(r.status === 200 && r.data, `GET state ${r.status}: ${short(r.text)}`);
        state = r.data;
        expect(TERMINAL_STATUSES.has(state.status), `status tidak resmi: ${state.status}`);
        expect(state.status !== "disetujui" && state.status !== "terkirim", "status maju sebelum review");
        const pending = pendingQuestions(state);
        if (state.status === "menunggu" && pending.length > 0) {
          // Ask-back identitas pelapor boleh dijawab; pertanyaan lain (mis.
          // konflik nominal) berarti daftar bukti skrip tidak konsisten.
          for (const q of pending) {
            expect(ALLOWED_ASK_FIELDS.has(q.field), `ask-back tak terduga (indikasi konflik/field hilang): ${q.field} — ${q.question}`);
            expect(!Array.isArray(q.options) || q.options.length === 0, `pertanyaan konflik tidak boleh muncul: ${q.field}`);
            askback.push({ id: q.id, field: q.field, question: q.question, answer: SYNTHETIC_ANSWERS[q.field] });
          }
          expect(rounds < 2, "terlalu banyak putaran ask-back (>2)");
          rounds++;
          const answers = pending.map((q) => ({ id: q.id, field: q.field, value: SYNTHETIC_ANSWERS[q.field] }));
          const ar = await client.req("POST", `/api/incidents/${encodeURIComponent(incidentId)}/answers`, { json: { answers } });
          expect(ar.status >= 200 && ar.status < 300, `answers ${ar.status}: ${short(ar.text)}`);
        }
        if (state.status === "menunggu" && state.subStatus === "menunggu_persetujuan" && pending.length === 0) break;
        await sleep(POLL_MS);
      }
      expect(state && state.status === "menunggu" && state.subStatus === "menunggu_persetujuan",
        `tidak berakhir di menunggu_persetujuan (status=${state?.status}, subStatus=${state?.subStatus})`);
      finalState = state;
      return `status=${state.status}/${state.subStatus}; ask-back=${askback.length}; gerbang1.lulus=${state.gerbang?.gerbang1?.lulus}`;
    });

    await step("D4", "Tiga dokumen DRAF + Gerbang 1 lulus + timer berhenti", async () => {
      const s = finalState;
      const docs = Array.isArray(s.dokumen) ? s.dokumen : [];
      expect(s.gerbang?.gerbang1?.lulus === true, `Gerbang 1 belum lulus: ${short(s.gerbang?.gerbang1)}`);
      expect(pendingQuestions(s).length === 0, "masih ada pertanyaan terbuka");
      expect(s.gerbang?.gerbang2?.disetujui === false, "Gerbang 2 tidak boleh sudah disetujui");
      expect(docs.length === 3, `jumlah dokumen ${docs.length}, harus 3`);
      const types = docs.map((d) => d.docType);
      for (const t of EXPECTED_DOC_TYPES) expect(types.includes(t), `dokumen ${t} tidak ada: ${types.join(",")}`);
      for (const d of docs) {
        expect(d.watermark === "DRAFT", `watermark ${d.docType}=${d.watermark}`);
        expect(!d.pdfFinalUrl, `pdfFinalUrl harus null untuk ${d.docType}`);
        expect(d.status === "siap", `status dokumen ${d.docType}=${d.status}`);
      }
      expect(s.laporan?.extraction?.status !== "gagal", "ekstraksi gagal");
      const conflicts = s.gerbang?.gerbang1?.wajibKonflik ?? [];
      expect(conflicts.length === 0, `konflik wajib: ${short(conflicts)}`);
      expect(s.timer?.berhentiPada, "timer belum berhenti");
      return `docs=${types.join(",")}; watermark=DRAFT; durasiMs=${s.timer?.durasiMs}; ekstraksi=${s.laporan?.extraction?.status}`;
    });
  } catch (err) {
    const out = {
      baseUrl: BASE,
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      scriptedUploads: SCRIPTED_UPLOADS,
      checks,
      askback,
      incidentId,
    };
    if (REPORT) {
      await mkdir(path.dirname(path.resolve(REPORT)), { recursive: true });
      await writeFile(REPORT, JSON.stringify(out, null, 2));
    }
    console.error(`FAIL: ${out.error}`);
    process.exit(1);
  }

  const docs = finalState.dokumen.map((d) => ({
    docType: d.docType,
    watermark: d.watermark,
    status: d.status,
    judul: d.judul,
  }));
  const out = {
    baseUrl: BASE,
    startedAt,
    finishedAt: new Date().toISOString(),
    ok: true,
    scriptedUploads: SCRIPTED_UPLOADS,
    expectedDocTypes: EXPECTED_DOC_TYPES,
    askback,
    checks,
    finalState: {
      status: finalState.status,
      subStatus: finalState.subStatus,
      gerbang1Lulus: finalState.gerbang?.gerbang1?.lulus,
      gerbang2Disetujui: finalState.gerbang?.gerbang2?.disetujui,
      documents: docs,
      extractionStatus: finalState.laporan?.extraction?.status,
      extractionModes: finalState.laporan?.extraction?.modesUsed,
      timer: finalState.timer,
      openQuestions: pendingQuestions(finalState).length,
    },
    incidentId,
  };
  if (REPORT) {
    await mkdir(path.dirname(path.resolve(REPORT)), { recursive: true });
    await writeFile(REPORT, JSON.stringify(out, null, 2));
  }
  console.log(`OK dry-run demo: ${SCRIPTED_UPLOADS.length} bukti -> ${out.finalState.status}/${out.finalState.subStatus}; ${docs.length} dokumen DRAF; ${askback.length} ask-back terjawab; tanpa konflik.`);
}

if (HELP) {
  console.log(USAGE);
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
