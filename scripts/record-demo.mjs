#!/usr/bin/env node
/**
 * BELA — perekam video demo final (deliverable #5).
 *
 * Merekam SATU take alur UI penuh dari landing di root `/` (klik "Mulai buat laporan"
 * ke `/ruang-insiden`) sampai layar Terkirim dan kembali ke landing, memakai Playwright (Chromium + recordVideo).
 * Setelah take selesai: mengubah WebM menjadi MP4 H.264 yuv420p 30fps
 * (+faststart), membakar caption Indonesia (ASS), menyalin ke public/landing,
 * mengekstrak frame verifikasi, dan menulis report.json.
 *
 * Syarat data: 100% sintetis — Rina Kartika / 0812-0000-0001, dua fixture
 * case-03 (sintetis-03-chat.png + sintetis-03-bukti-transfer.png).
 *
 * Pemakaian:
 *   node scripts/record-demo.mjs
 *   BASE_URL=http://127.0.0.1:4011 node scripts/record-demo.mjs
 *   TARGET_DURATION=150 node scripts/record-demo.mjs
 *   SKIP_ENCODE=1 ...   (hanya rekam WebM ke /tmp, tanpa mengubah aset)
 *
 * Semua output final hanya ditulis setelah take + encode lolos verifikasi
 * (durasi 90–180 dtk, >=1280x720, 30fps, h264 yuv420p). Take yang gagal tidak
 * pernah disambung; ulangi dari awal.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE_URL = (process.env.BASE_URL || "https://web-production-25e004d4.up.railway.app").replace(/\/+$/, "");
const TARGET_DURATION = Number(process.env.TARGET_DURATION || "150");
const MIN_DURATION = 90;
const MAX_DURATION = 180;
const RUN_DELAY_MS = Number(process.env.RUN_DELAY_MS || "10000");
const PUBLIC_URL = (process.env.PUBLIC_URL || "https://web-production-25e004d4.up.railway.app").replace(/^https?:\/\//, "").replace(/\/+$/, "");
const FFMPEG = process.env.FFMPEG || "/usr/local/bin/ffmpeg";
const FFPROBE = process.env.FFPROBE || "/usr/local/bin/ffprobe";
const SKIP_ENCODE = process.env.SKIP_ENCODE === "1";
const FIXTURES = [
  path.join(REPO_ROOT, "fixtures/screenshots/sintetis-03-chat.png"),
  path.join(REPO_ROOT, "fixtures/screenshots/sintetis-03-bukti-transfer.png"),
];
const OUT_VIDEO = path.join(REPO_ROOT, "docs/assets/BELA-demo-720p.mp4");
const OUT_PUBLIC = path.join(REPO_ROOT, "public/landing/bela-demo-720p.mp4");
const EVIDENCE_DIR = path.join(REPO_ROOT, "docs/qa-evidence/video");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
}

function loadPlaywright() {
  const candidates = [
    process.env.PW_MODULE,
    "/opt/data/.local/pw/node_modules/playwright",
    "playwright",
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      return require(c);
    } catch {
      // coba berikutnya
    }
  }
  throw new Error("Modul Playwright tidak ditemukan (set PW_MODULE).");
}

function findFullChromium() {
  const candidates = [
    process.env.PW_CHROME,
    "/opt/data/.local/pw-browsers/chromium-1260/chrome-linux64/chrome",
  ].filter(Boolean);
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // lanjut
    }
  }
  return null;
}

async function launchChromium(chromium) {
  const exe = findFullChromium();
  const args = ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars", "--force-color-profile=srgb"];
  if (exe) {
    return chromium.launch({ executablePath: exe, headless: true, args });
  }
  try {
    return await chromium.launch({ channel: "chromium", headless: true, args });
  } catch {
    return chromium.launch({ headless: true, args });
  }
}

// Klaim terlarang dari docs/VIDEO-SCRIPT.md ("Jangan diucapkan / ditampilkan").
const FORBIDDEN = [
  { re: /mengembalikan\s+uang/i, label: "mengembalikan uang" },
  { re: /tersambung\s+ke\s+(iasc|ojk|bank|portal)/i, label: "tersambung ke IASC/portal" },
  { re: /menggantikan\s+(kuasa\s+hukum|laporan\s+polisi)/i, label: "menggantikan kuasa hukum/laporan polisi" },
  { re: /auto[- ]?submit/i, label: "auto-submit" },
  { re: /afiliasi\s+resmi/i, label: "afiliasi resmi" },
  { re: /100%\s*(akurat|berhasil|jaminan)/i, label: "akurasi/jaminan 100%" },
  { re: /jaminan\s+dana\s+kembali/i, label: "jaminan dana kembali" },
];
function assertNoForbidden(text, where) {
  for (const { re, label } of FORBIDDEN) {
    const g = new RegExp(re.source, "gi");
    let m;
    while ((m = g.exec(text))) {
      const before = text.slice(Math.max(0, m.index - 28), m.index).toLowerCase();
      if (/(tidak|bukan|jangan|tanpa)\s*(?:ada\s+)?$/.test(before)) continue;
      throw new Error(`Klaim terlarang (${label}) di ${where}: "${m[0]}"`);
    }
  }
}

function escAss(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}").replace(/\r?\n/g, "\\N");
}
function escSrt(text) {
  return String(text).replace(/\r?\n/g, " ");
}
function fmtAssTime(sec) {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}
function fmtSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(r).padStart(3, "0")}`;
}

function buildAss(events, totalDuration) {
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,DejaVu Sans,19,&H00FFFFFF,&H000000FF,&H00000000,&H99000000,-1,0,0,0,100,100,0,0,3,7,0,2,24,24,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const lines = [];
  for (let i = 0; i < events.length; i++) {
    const cur = events[i];
    const next = events[i + 1];
    const start = Math.max(0, cur.at);
    const end = Math.min(totalDuration, next ? next.at : totalDuration);
    if (end - start < 0.25) continue;
    lines.push(`Dialogue: 0,${fmtAssTime(start)},${fmtAssTime(end)},Caption,,0,0,0,,${escAss(cur.text)}`);
  }
  return header + lines.join("\n") + "\n";
}

function buildSrt(events, totalDuration) {
  const blocks = [];
  let n = 1;
  for (let i = 0; i < events.length; i++) {
    const cur = events[i];
    const next = events[i + 1];
    const start = Math.max(0, cur.at);
    const end = Math.min(totalDuration, next ? next.at : totalDuration);
    if (end - start < 0.25) continue;
    blocks.push(`${n++}\n${fmtSrtTime(start)} --> ${fmtSrtTime(end)}\n${escSrt(cur.text)}\n`);
  }
  return blocks.join("\n");
}

function ffprobeJson(file) {
  const out = execFileSync(
    FFPROBE,
    ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file],
    { encoding: "utf8" },
  );
  return JSON.parse(out);
}

function sha256File(file) {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(file));
  return h.digest("hex");
}

async function main() {
  for (const f of FIXTURES) assert(fs.existsSync(f), `fixture hilang: ${f}`);
  const { chromium } = loadPlaywright();
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "bela-rec-"));
  const videoDir = path.join(tmpRoot, "video");
  fs.mkdirSync(videoDir, { recursive: true });
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

  const browser = await launchChromium(chromium);
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
    acceptDownloads: true,
  });

  const t0 = Date.now();
  const elapsed = () => (Date.now() - t0) / 1000;
  const captions = [];
  const frames = {};
  const consoleErrors = [];
  const pageErrors = [];

  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  function caption(text) {
    assert(text.length <= 118, `caption terlalu panjang (${text.length}): ${text}`);
    assertNoForbidden(text, "caption");
    const last = captions[captions.length - 1];
    if (last && last.text === text) return;
    captions.push({ at: Number(elapsed().toFixed(2)), text });
  }
  function markFrame(name) {
    frames[name] = Number(elapsed().toFixed(2));
  }

  // Delay POST /run agar status "memeriksa" terbaca di video (request tetap nyata).
  await page.route("**/api/incidents/*/run", async (route) => {
    if (route.request().method() === "POST") await sleep(RUN_DELAY_MS);
    await route.continue();
  });
  // Pratinjau PDF: endpoint asli mengirim attachment; agar tampil di viewer
  // pada tab yang sama, hanya header Content-Disposition yang dilepas.
  await page.route("**/api/incidents/*/documents/*/download*", async (route) => {
    if (!route.request().isNavigationRequest()) {
      await route.continue();
      return;
    }
    const resp = await route.fetch();
    const headers = { ...resp.headers() };
    delete headers["content-disposition"];
    await route.fulfill({ response: resp, headers });
  });

  const state = {};

  try {
    // ------------------------------------------------------------------
    // 1. Halaman publik landing di root (/): judul + tagline
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.getByRole("heading", { name: "Bukti jadi berkas", exact: false }).first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(700);
    caption("BELA — agen tanggap darurat penipuan belanja online. Tanpa login; semua data demo sintetis.");
    await page.waitForTimeout(4300);
    markFrame("01-landing-hero");
    await page.locator(".lp-statement").scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    caption("Satu ruang insiden. Enam langkah agen. Satu tombol manusia.");
    await page.waitForTimeout(3200);
    markFrame("02-landing-tagline");

    // ------------------------------------------------------------------
    // 2. Klik CTA "Mulai buat laporan" -> ruang insiden (/ruang-insiden)
    // ------------------------------------------------------------------
    await page.locator(".lp-hero").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.locator(".lp-hero-actions").getByRole("link", { name: "Mulai buat laporan" }).click();
    await page.waitForURL(/\/ruang-insiden(?:[/?#]|$)/, { timeout: 30000 });
    await page.getByRole("heading", { name: "Mulai dari bukti yang Anda punya", exact: false }).waitFor({ timeout: 30000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, 0));
    caption("Halaman awal BELA tanpa login: mulai dari bukti yang Anda punya. Data sintetis berlabel.");
    await page.waitForTimeout(3600);
    markFrame("03-start");
    await page.locator("#consent-checkbox").check();
    await page.waitForTimeout(900);
    caption("Persetujuan dicentang lebih dulu sebelum mengunggah.");
    await page.waitForTimeout(1400);
    await page.getByRole("button", { name: "Mulai unggah" }).click();
    await page.locator("input[type=file]").waitFor({ timeout: 30000 });
    await page.waitForTimeout(700);
    const input = page.locator("input[type=file]").first();

    // ------------------------------------------------------------------
    // 3. Unggah tepat 2 fixture; status memeriksa + timer + kartu bukti
    // ------------------------------------------------------------------
    caption("Unggah tepat dua bukti sintetis: screenshot chat dan bukti transfer. Timer mulai berjalan.");
    await input.setInputFiles(FIXTURES);
    await page.waitForFunction(
      () => /Memeriksa/i.test(document.querySelector(".room-header")?.textContent || ""),
      null,
      { timeout: 30000 },
    );
    markFrame("04-memeriksa");
    // Tunggu kartu bukti (2 file) dan timer tampil.
    await page.waitForFunction(
      () => (document.body.innerText.match(/sintetis-03-/g) || []).length >= 2,
      null,
      { timeout: 15000 },
    ).catch(() => {});
    await page.waitForTimeout(3900);
    markFrame("04b-memeriksa-cards");
    caption("Dua kartu bukti muncul; timer berjalan; agen berstatus memeriksa.");
    await page.waitForTimeout(1800);

    // ------------------------------------------------------------------
    // 4. Ask-back: 2 pertanyaan identitas pelapor
    // ------------------------------------------------------------------
    await page.locator("#pertanyaan-askback").waitFor({ timeout: 30000 });
    await page.waitForTimeout(900);
    caption("Agen bertanya balik karena data wajib belum ada: nama dan nomor telepon pelapor.");
    await page.waitForTimeout(2600);
    markFrame("05-askback");
    const qTextInputs = page.locator("#pertanyaan-askback input[type=text]");
    assert((await qTextInputs.count()) >= 2, "ask-back tidak menampilkan 2 input teks");
    await qTextInputs.nth(0).click();
    await qTextInputs.nth(0).pressSequentially("Rina Kartika", { delay: 75 });
    await page.waitForTimeout(800);
    await qTextInputs.nth(1).click();
    await qTextInputs.nth(1).pressSequentially("0812-0000-0001", { delay: 75 });
    await page.waitForTimeout(900);
    markFrame("05b-askback-filled");
    caption("Saya jawab: Rina Kartika dan 0812-0000-0001. Agen melanjutkan, bukan mengarang.");
    await page.waitForTimeout(1800);
    await page.getByRole("button", { name: "Kirim jawaban" }).click();
    await page.getByRole("heading", { name: "Periksa berkas laporan", exact: false }).waitFor({ timeout: 40000 });
    await page.waitForTimeout(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    markFrame("06-review");
    caption("Agen selesai enam langkah dan berhenti di layar review; timer berhenti.");
    await page.waitForTimeout(3400);

    // Verifikasi kelengkapan state UI
    const bodyReview = await page.locator("body").innerText();
    assert(/Periksa berkas laporan/.test(bodyReview), "layar review tidak muncul");
    assert(/Rina Kartika/.test(bodyReview), "nama pelapor tidak tampil");
    assertNoForbidden(bodyReview, "review");
    const docTitles = await page.locator(".doc-card .doc-title").allTextContents().catch(() => []);
    assert(docTitles.length >= 3, `dokumen kurang dari 3: ${docTitles.length}`);
    assert(docTitles.some((t) => /Form IASC/i.test(t)), "Form IASC tidak ada");
    assert(docTitles.some((t) => /Surat Pengaduan Bank/i.test(t)), "surat bank tidak ada");
    assert(docTitles.some((t) => /CekRekening/i.test(t)), "aduan CekRekening tidak ada");

    // ------------------------------------------------------------------
    // 5. Enam langkah timeline (disclosure Jejak agen)
    // ------------------------------------------------------------------
    await page.waitForTimeout(600);
    caption("Setiap field menampilkan nilai, keyakinan, sumber bukti, dan status Perlu dicek.");
    await page.waitForTimeout(2600);
    markFrame("06b-review-fields");
    const agentDetails = page.locator("details.disclosure").filter({ hasText: "Jejak agen" }).first();
    assert((await agentDetails.count()) > 0, "disclosure Jejak agen tidak ditemukan");
    await agentDetails.locator("summary").click();
    await page.waitForTimeout(700);
    await agentDetails.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    markFrame("07-timeline");
    caption("Enam langkah selesai: kumpulkan bukti, kronologi, periksa lawan transaksi, pilih jalur, rakit dokumen, berhenti.");
    await page.waitForTimeout(4300);
    const tl = page.locator(".timeline-wrap").first();
    const tlText = await tl.innerText();
    for (const tool of ["rdap.lookup", "webrisk.lookup", "laporan.search", "pdf.render"]) {
      assert(tlText.includes(tool), `tool ${tool} tidak terlihat di timeline`);
    }
    await tl.evaluate((el) => el.scrollIntoView({ block: "end" }));
    await page.waitForTimeout(900);
    markFrame("07b-timeline-tools");
    caption("Kegagalan tool dan fallback deterministik ditulis jujur; temuan adalah indikasi, bukan putusan hukum.");
    await page.waitForTimeout(3600);

    // ------------------------------------------------------------------
    // 6. Gerbang 1: koreksi satu field, simpan, dokumen v3
    // ------------------------------------------------------------------
    const lossRow = page.locator('[data-field-path="incident.lossAmount"]');
    await lossRow.scrollIntoViewIfNeeded();
    await lossRow.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800);
    caption("Gerbang 1: manusia memeriksa fakta. Saya koreksi nominal kerugian menjadi Rp1.510.000.");
    markFrame("08-gerbang1-row");
    await page.waitForTimeout(1900);
    await lossRow.locator('button[aria-label^="Ubah"]').first().click();
    const lossInput = lossRow.locator("input").first();
    await lossInput.waitFor({ timeout: 10000 });
    await lossInput.fill("1510000");
    await page.waitForTimeout(1000);
    markFrame("08b-gerbang1-edit");
    caption("Simpan koreksi: perubahan tercatat di jejak audit dan dokumen langsung dirakit ulang.");
    await page.waitForTimeout(1400);
    await lossRow.getByRole("button", { name: /Simpan koreksi/ }).click();
    await lossRow.getByText("Tersimpan", { exact: false }).waitFor({ timeout: 40000 });
    await page.waitForFunction(
      () => (document.body.innerText.match(/\bv3\b/g) || []).length >= 3,
      null,
      { timeout: 30000 },
    ).catch(() => {});
    markFrame("09-gerbang1-saved");
    caption("Tersimpan: Rp1.510.000, keyakinan Tinggi, status Anda koreksi. Gerbang 1 lulus.");
    await page.waitForTimeout(2100);
    const gate1Text = await page.locator("#gate1-title").locator("..").innerText();
    assert(/Semua field wajib siap/.test(gate1Text), "Gerbang 1 tidak lulus setelah koreksi");
    await page.locator("#gate1-title").scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    markFrame("09b-gate1-lulus");
    await page.waitForTimeout(1300);

    // ------------------------------------------------------------------
    // 7. Tiga kartu dokumen + pratinjau PDF DRAF (viewer PDF in-page)
    // ------------------------------------------------------------------
    const docCards = page.locator(".doc-card");
    assert((await docCards.count()) >= 3, "kartu dokumen kurang dari 3");
    caption("Tiga dokumen siap: Form IASC, surat pengaduan bank, dan aduan CekRekening — semua masih DRAF.");
    for (let i = 0; i < 3; i++) {
      await docCards.nth(i).evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.waitForTimeout(1400);
      if (i === 0) markFrame("10-docs-iasc");
      if (i === 1) markFrame("10b-docs-bank");
      if (i === 2) markFrame("10c-docs-cekrekening");
      const t = await docCards.nth(i).innerText();
      assert(/DRAF — BELUM DISETUJUI/.test(t), `watermark DRAF tidak ada di kartu ${i}`);
    }
    caption("Setiap draf ber-watermark DRAF — BELUM DISETUJUI, ringkasan tiga poin, dan tombol Salin ke WhatsApp.");
    await page.waitForTimeout(2200);
    const previewHref = await page
      .locator(".doc-card a", { hasText: "Pratinjau" })
      .first()
      .getAttribute("href");
    assert(previewHref, "tautan Pratinjau tidak ditemukan");
    const previewUrl = new URL(previewHref, BASE_URL).toString();
    caption("Buka pratinjau dokumen pertama: PDF asli menampilkan watermark DRAF dan ringkasan laporan.");
    await page.goto(previewUrl, { waitUntil: "load", timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2600);
    markFrame("11-preview-draf");
    await page.waitForTimeout(5400);
    await page.goBack({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.getByRole("heading", { name: "Periksa berkas laporan", exact: false }).waitFor({ timeout: 30000 });
    await page.waitForTimeout(1200);

    // ------------------------------------------------------------------
    // 8. Sebelum Setujui: 0 terkirim, panel kirim terkunci
    // ------------------------------------------------------------------
    await page.locator("#gate2-title").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(900);
    markFrame("12-gate2-locked");
    caption("Sebelum disetujui: nol dokumen terkirim dan panel Kirim ke bank masih terkunci.");
    await page.waitForTimeout(3400);
    const gate2Text = await page.locator("#gate2-title").locator("..").innerText();
    assert(/Belum ada yang dikirim/.test(gate2Text), "teks belum ada yang dikirim tidak tampil");
    assert(/Kirim ke bank tersedia setelah Anda menekan Setujui/.test(gate2Text), "panel kirim tidak terkunci");
    const setujuBtn = page.locator("button:visible").filter({ hasText: /^Setujui$/ }).first();
    assert((await setujuBtn.count()) > 0, "tombol Setujui tidak ditemukan");
    assert(await setujuBtn.isEnabled(), "tombol Setujui nonaktif");
    caption("Klik Setujui: dialog menegaskan “Belum ada yang dikirim” dan berkas belum terkirim otomatis.");
    await setujuBtn.click();
    const dlgSetuju = page.getByRole("dialog");
    await dlgSetuju.waitFor({ timeout: 10000 });
    await page.waitForTimeout(900);
    const dlgSetujuText = await dlgSetuju.innerText();
    assert(/Setujui berkas ini\?/.test(dlgSetujuText), "judul dialog Setujui salah");
    assert(/Belum ada yang dikirim/.test(dlgSetujuText), "dialog Setujui tidak menyebut Belum ada yang dikirim");
    assertNoForbidden(dlgSetujuText, "dialog Setujui");
    markFrame("13-dialog-setujui");
    await page.waitForTimeout(4100);

    // ------------------------------------------------------------------
    // 9. Konfirmasi Setujui -> status disetujui, belum terkirim
    // ------------------------------------------------------------------
    await dlgSetuju.getByRole("button", { name: "Setujui", exact: true }).click();
    await page.getByRole("heading", { name: /Berkas siap\. Anda yang menentukan kapan dikirim\./ }).waitFor({ timeout: 40000 });
    await page.waitForTimeout(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    const approvedText = await page.locator("body").innerText();
    assert(/Belum ada yang dikirim ke bank\./.test(approvedText), "layar disetujui tidak menegaskan belum terkirim");
    assertNoForbidden(approvedText, "disetujui");
    markFrame("14-disetujui");
    caption("Status kini disetujui; berkas final terkunci ber-hash. Tetap belum ada yang dikirim ke bank.");
    await page.waitForTimeout(4400);

    // ------------------------------------------------------------------
    // 10. Kirim ke bank: dialog penerima demo + subjek + 3 lampiran
    // ------------------------------------------------------------------
    const kirimBtn = page.locator("button:visible").filter({ hasText: /^Kirim ke bank$/ }).first();
    await kirimBtn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    caption("Kirim ke bank adalah aksi eksplisit kedua: penerima demo, subjek, dan tiga lampiran PDF.");
    await kirimBtn.click();
    const dlgKirim = page.getByRole("dialog");
    await dlgKirim.waitFor({ timeout: 10000 });
    await page.waitForTimeout(900);
    const dlgKirimText = await dlgKirim.innerText();
    assert(/Kirim berkas ke bank\?/.test(dlgKirimText), "judul dialog Kirim salah");
    assert(/Email ke:/.test(dlgKirimText), "dialog Kirim tidak menampilkan penerima");
    assert(/Lampiran \(3 PDF\)/.test(dlgKirimText), "dialog Kirim tidak menampilkan 3 lampiran");
    assertNoForbidden(dlgKirimText, "dialog Kirim");
    markFrame("15-dialog-kirim");
    await page.waitForTimeout(4100);

    // ------------------------------------------------------------------
    // 11. Konfirmasi Kirim -> status terkirim + ID pesan + follow-up
    // ------------------------------------------------------------------
    await dlgKirim.getByRole("button", { name: "Kirim ke bank", exact: true }).click();
    await page.getByRole("heading", { name: "Terkirim", exact: true }).waitFor({ timeout: 40000 });
    await page.waitForTimeout(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    const sentText = await page.locator("body").innerText();
    assert(/ID pesan:/.test(sentText), "ID pesan tidak tampil di layar Terkirim");
    assertNoForbidden(sentText, "terkirim");
    markFrame("16-terkirim");
    caption("Status terkirim dengan ID pesan. Email hanya ke alamat demo sandbox; pengingat follow-up dijadwalkan.");
    await page.waitForTimeout(3600);
    await page.locator("#kejadian-title").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(800);
    markFrame("16b-terkirim-followup");
    await page.waitForTimeout(1800);
    const kejadian = await page.locator("#kejadian-title").locator("..").innerText();
    assert(/Pengingat follow-up/.test(kejadian), "follow-up tidak tampil");
    caption("Pengingat follow-up terjadwal. Formulir IASC dibuka dan dikirim sendiri lewat tautan resmi.");
    await page.waitForTimeout(3200);
    await page.locator("#dokumen-anda-title").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(900);
    markFrame("16c-terkirim-dokumen");
    await page.waitForTimeout(2600);
    caption("Tiga dokumen final dapat diunduh atau disalin ke WhatsApp — berkas siap kirim, Anda yang mengirim.");
    await page.waitForTimeout(2600);
    await page.locator("#dokumen-anda-title").locator("..").locator("article.doc-card").first().evaluate((el) => el.scrollIntoView({ block: "end" }));
    await page.waitForTimeout(1400);
    markFrame("16d-terkirim-actions");
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const el = document.querySelector(".site-footer");
      window.scrollTo(0, document.body.scrollHeight);
      if (el) el.scrollIntoView({ block: "end" });
    });
    await page.waitForTimeout(1200);
    markFrame("16e-terkirim-links");
    await page.waitForTimeout(1800);

    // ------------------------------------------------------------------
    // 12. Penutup di halaman landing (root /): tagline + disclaimer + URL publik
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.getByRole("heading", { name: "Bukti jadi berkas", exact: false }).first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, 0));
    caption("BELA mempercepat dan melengkapi laporan — berkas siap kirim, Anda yang mengirim.");
    await page.waitForTimeout(2800);
    markFrame("17-final-hero");
    await page.locator(".lp-statement").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    caption("Satu ruang insiden. Enam langkah agen. Satu tombol manusia.");
    await page.waitForTimeout(2400);
    await page.locator(".lp-footer-disclaimer").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    markFrame("18-final-footer");
    caption("Semua dokumen adalah draft untuk diperiksa sebelum lapor. Berkas siap kirim, Anda yang mengirim.");
    await page.waitForTimeout(2800);
    caption(`BELA · ${PUBLIC_URL} · Data demo sintetis berlabel. Tidak ada janji hasil.`);
    await page.waitForTimeout(1500);
    markFrame("19-final-url");

    // Pad agar total durasi take mendekati target (tetap satu take).
    const now = elapsed();
    if (now < TARGET_DURATION - 0.3) {
      await page.waitForTimeout(Math.max(0, (TARGET_DURATION - 0.3 - now) * 1000));
    }
    state.duration = elapsed();

    // State insiden final untuk report (dibaca dari UI/URL, tanpa API shortcut).
    state.incidentId = new URL(page.url()).searchParams.get("id") || null;
    if (!state.incidentId) {
      try {
        state.incidentId = await page.evaluate(() => sessionStorage.getItem("bela.incidentId"));
      } catch {
        // abaikan
      }
    }
  } catch (err) {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    throw err;
  }

  await page.close().catch(() => {});
  await context.close();
  const video = page.video();
  let webmPath = null;
  try {
    webmPath = video ? await video.path() : null;
  } catch {
    webmPath = null;
  }
  await browser.close();
  if (!webmPath || !fs.existsSync(webmPath)) {
    const files = fs.readdirSync(videoDir).filter((f) => f.endsWith(".webm"));
    assert(files.length === 1, `video WebM tidak ditemukan di ${videoDir}`);
    webmPath = path.join(videoDir, files[0]);
  }
  const webmInfo = ffprobeJson(webmPath);
  const webmDuration = Number(webmInfo.format.duration || state.duration);
  log(`WebM: ${webmPath} (${webmDuration.toFixed(2)}s)`);
  log(`incidentId=${state.incidentId || "?"} captions=${captions.length} frames=${Object.keys(frames).length}`);

  const finalCaptions = captions.slice();
  assert(finalCaptions.length >= 8, "caption terlalu sedikit");
  for (const c of finalCaptions) assertNoForbidden(c.text, "captions");
  const assPath = path.join(EVIDENCE_DIR, "captions.ass");
  const srtPath = path.join(EVIDENCE_DIR, "captions.srt");
  fs.writeFileSync(assPath, buildAss(finalCaptions, webmDuration), "utf8");
  fs.writeFileSync(srtPath, buildSrt(finalCaptions, webmDuration), "utf8");

  if (SKIP_ENCODE) {
    const keepDir = path.join(os.tmpdir(), "bela-rec-keep");
    fs.rmSync(keepDir, { recursive: true, force: true });
    fs.mkdirSync(keepDir, { recursive: true });
    fs.copyFileSync(webmPath, path.join(keepDir, "take.webm"));
    fs.writeFileSync(path.join(keepDir, "take.json"), JSON.stringify({ baseUrl: BASE_URL, incidentId: state.incidentId, captions, frames, webmDuration }, null, 2));
    log(`SKIP_ENCODE=1: WebM disimpan di ${path.join(keepDir, "take.webm")}`);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    return;
  }

  // ------------------------------------------------------------------
  // Encode final MP4: H.264 yuv420p 30fps + faststart, caption ASS
  // ------------------------------------------------------------------
  const tmpMp4 = path.join(EVIDENCE_DIR, ".tmp-final.mp4");
  fs.rmSync(tmpMp4, { force: true });
  const assEscaped = assPath.replace(/\\/g, "/").replace(/:/g, "\\:");
  const vf = `fps=30,ass='${assEscaped}'`;
  execFileSync(
    FFMPEG,
    [
      "-y",
      "-i",
      webmPath,
      "-vf",
      vf,
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-r",
      "30",
      "-movflags",
      "+faststart",
      "-an",
      tmpMp4,
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const probe = ffprobeJson(tmpMp4);
  const vStream = probe.streams.find((s) => s.codec_type === "video");
  assert(vStream, "stream video tidak ada");
  const duration = Number(probe.format.duration);
  const width = Number(vStream.width);
  const height = Number(vStream.height);
  const fps = vStream.r_frame_rate;
  const codec = vStream.codec_name;
  const pixFmt = vStream.pix_fmt;
  assert(duration >= MIN_DURATION && duration <= MAX_DURATION, `durasi ${duration} di luar ${MIN_DURATION}-${MAX_DURATION}`);
  assert(width >= 1280 && height >= 720, `resolusi ${width}x${height} < 1280x720`);
  assert(codec === "h264", `codec ${codec} bukan h264`);
  assert(pixFmt === "yuv420p", `pix_fmt ${pixFmt} bukan yuv420p`);
  assert(fps === "30/1", `fps ${fps} bukan 30/1`);

  // Ganti aset hanya setelah verifikasi lolos.
  fs.copyFileSync(tmpMp4, OUT_VIDEO);
  fs.copyFileSync(tmpMp4, OUT_PUBLIC);
  fs.rmSync(tmpMp4, { force: true });

  // Ekstrak frame verifikasi dari MP4 final (termasuk caption yang terbakar).
  const frameFiles = [];
  for (const [name, t] of Object.entries(frames)) {
    const ts = Math.min(Math.max(0, t), Math.max(0, duration - 0.2));
    const outFile = path.join(EVIDENCE_DIR, `frame-${name}.jpg`);
    execFileSync(
      FFMPEG,
      ["-y", "-i", OUT_VIDEO, "-ss", ts.toFixed(2), "-frames:v", "1", "-q:v", "2", outFile],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    frameFiles.push({ name, timestampSec: Number(ts.toFixed(2)), file: path.relative(REPO_ROOT, outFile) });
  }

  const sha256 = sha256File(OUT_VIDEO);
  const sha256Public = sha256File(OUT_PUBLIC);
  assert(sha256 === sha256Public, "salinan public/landing berbeda dari docs/assets");
  const report = {
    recordedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    incidentId: state.incidentId || null,
    syntheticData: {
      reporterName: "Rina Kartika",
      reporterPhone: "0812-0000-0001",
      fixtures: [
        "fixtures/screenshots/sintetis-03-chat.png",
        "fixtures/screenshots/sintetis-03-bukti-transfer.png",
      ],
    },
    take: "single take",
    note: "single take",
    durationSec: Number(duration.toFixed(3)),
    width,
    height,
    fps: 30,
    codec,
    pixFmt,
    faststart: true,
    sizeBytes: fs.statSync(OUT_VIDEO).size,
    publicCopySizeBytes: fs.statSync(OUT_PUBLIC).size,
    sha256,
    publicCopySha256: sha256Public,
    audio: "none (burned-in Indonesian captions)",
    captions: {
      count: finalCaptions.length,
      burnedIn: true,
      fileAss: "docs/qa-evidence/video/captions.ass",
      fileSrt: "docs/qa-evidence/video/captions.srt",
      summary: finalCaptions.map((c, i) => ({
        index: i + 1,
        startSec: c.at,
        endSec: Number((finalCaptions[i + 1]?.at ?? duration).toFixed(2)),
        text: c.text,
      })),
    },
    forbiddenClaimsCheck: "pass (captions + key on-screen text)",
    frames: frameFiles,
    consoleErrors,
    pageErrors,
    runDelayMsForPacing: RUN_DELAY_MS,
  };
  fs.writeFileSync(path.join(EVIDENCE_DIR, "report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  log(`OK: ${path.relative(REPO_ROOT, OUT_VIDEO)} ${duration.toFixed(2)}s ${width}x${height} ${codec} ${pixFmt} ${fps}`);
  log(`sha256=${sha256}`);
  log(`frames=${frameFiles.length} report=${path.relative(REPO_ROOT, path.join(EVIDENCE_DIR, "report.json"))}`);
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

main().catch((err) => {
  console.error("RECORD FAILED:", err && err.stack ? err.stack : err);
  process.exit(1);
});
