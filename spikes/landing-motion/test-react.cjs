/* eslint-disable @typescript-eslint/no-require-imports */
/* Uji Playwright komponen final Motion Engineer:
   - GateDemo: 3 state + cabang batal/ulang, keyboard, aria-live, fokus, stempel, no-JS SSR
   - StepsProgress: rail sticky + aria-current (desktop), statis (<1024, reduced-motion)
   - Reveal: opacity/transform, reduced-motion
   - Layout 1440 / 768 / 390 / 320, overflow, ukuran bundle
   Jalankan dari root repo: node spikes/landing-motion/test-react.cjs */

const { chromium } = require("/opt/data/.local/pw/node_modules/playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.resolve(__dirname, "../..");
const EXE = "/opt/hermes/tools/chromium-1254/chrome-linux64/chrome";
const OUT = path.join(__dirname, "evidence");
const PREVIEW = "/spikes/landing-motion/react-preview/index.html";
const SSR = "/spikes/landing-motion/react-preview/ssr.html";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".webp": "image/webp",
};

const failures = [];
const checks = [];
function assert(cond, name, detail) {
  checks.push({ name, ok: !!cond, detail: detail === undefined ? undefined : detail });
  if (!cond) failures.push(`${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`);
}

function gzipSize(file) {
  const buf = fs.readFileSync(file);
  return zlib.gzipSync(buf, { level: 9 }).length;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = decodeURIComponent(req.url.split("?")[0]);
      const f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, {
        "content-type": MIME[path.extname(f)] || "application/octet-stream",
        "cache-control": "no-store",
      });
      fs.createReadStream(f).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function main() {
  const results = {};
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ executablePath: EXE });

  const errors = [];
  const attachErrorListeners = (page, label) => {
    page.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("404")) {
        errors.push(`${label} console: ${m.text()}`);
      }
    });
  };
  const disableSmooth = async (page) => {
    await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
  };

  try {
    /* ================= 1. GateDemo desktop (1440x900) ================= */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachErrorListeners(page, "desktop");
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForSelector('[data-harness="gatedemo"] fieldset:not([disabled])', { state: 'attached', timeout: 5000 });
      await page.waitForTimeout(400);

      const card = page.locator('[data-harness="gatedemo"] section');
      const cardBox = await card.boundingBox();
      const state0 = await card.evaluate((el) => {
        const draft = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const final = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
        const cs = (n) => (n ? getComputedStyle(n) : null);
        const timer = el.querySelector('[role="timer"]');
        const status = el.querySelector('[role="status"]');
        const fsEl = el.querySelector("fieldset");
        return {
          chip: el.textContent.includes("Menunggu persetujuan Anda"),
          buttons: [...el.querySelectorAll("button")].map((b) => b.textContent.trim()),
          draftOpacity: cs(draft)?.opacity,
          draftAria: draft?.getAttribute("aria-hidden"),
          finalOpacity: cs(final)?.opacity,
          finalAria: final?.getAttribute("aria-hidden"),
          draftTransition: cs(draft)?.transitionProperty + " | " + cs(draft)?.transitionDuration,
          finalTransition:
            cs(final)?.transitionProperty + " | " + cs(final)?.transitionDuration + " | " + cs(final)?.transitionDelay,
          sheetLabel: el.querySelector('[role="group"]')?.getAttribute("aria-label"),
          sheetHeight: Math.round(el.querySelector('[role="group"]').getBoundingClientRect().height),
          cardHeight: Math.round(el.getBoundingClientRect().height),
          finalTags: el.querySelectorAll("span").length && [...el.querySelectorAll("span")].filter((s) => s.textContent.trim() === "final").length,
          hashAria: [...el.querySelectorAll("p")].find((p) => p.textContent.includes("sha256"))?.getAttribute("aria-hidden"),
          timerAria: timer?.getAttribute("aria-live") + " | " + timer?.getAttribute("aria-label"),
          live: status?.getAttribute("aria-live") + " | " + status?.textContent,
          fieldsetDisabled: fsEl?.disabled,
          noJsVisible: [...el.querySelectorAll("p")].some((p) => p.textContent.includes("Aktifkan JavaScript")),
          stampOnColor: cs(draft)?.borderColor,
        };
      });
      assert(state0.chip, "GateDemo awal: chip Menunggu persetujuan Anda");
      assert(
        state0.buttons.join("|") === "Setujui",
        "GateDemo awal: hanya tombol Setujui",
        state0.buttons
      );
      assert(state0.draftOpacity === "1" && state0.draftAria === "false", "Stempel DRAF terlihat & terbaca di awal", {
        o: state0.draftOpacity,
        aria: state0.draftAria,
      });
      assert(state0.finalOpacity === "0" && state0.finalAria === "true", "Stempel FINAL tersembunyi & aria-hidden di awal", {
        o: state0.finalOpacity,
        aria: state0.finalAria,
      });
      assert(
        /opacity, transform \| 0\.32s, 0\.32s/.test(state0.draftTransition || ""),
        "Stempel DRAF: hanya opacity/transform, 320ms",
        state0.draftTransition
      );
      assert(
        /opacity, transform \| 0\.24s, 0\.24s \| 0s/.test(state0.finalTransition || ""),
        "Stempel FINAL (state off): hanya opacity/transform, 240ms",
        state0.finalTransition
      );
      assert(state0.sheetLabel === "Contoh dokumen Form IASC berstatus draf", "aria-label lembar draf", state0.sheetLabel);
      assert(state0.finalTags === 0, "Daftar dokumen belum berlabel final di awal", state0.finalTags);
      assert(state0.hashAria === "true", "Baris hash aria-hidden saat draf", state0.hashAria);
      assert(
        state0.timerAria === "off | Contoh timer: 3 menit 12 detik. Berhenti saat tiga dokumen siap.",
        "Timer role/aria sesuai COPY",
        state0.timerAria
      );
      assert(state0.fieldsetDisabled === false, "Fieldset aktif setelah hidrasi");
      assert(state0.noJsVisible === false, "Teks tanpa-JS hilang setelah hidrasi");
      await page.screenshot({ path: path.join(OUT, "react-desktop-gatedemo-menunggu.png") });

      // Klik Setujui → fokus pindah ke Kirim ke bank
      await page.getByRole("button", { name: "Setujui", exact: true }).click();
      await page.waitForTimeout(120);
      const state1 = await card.evaluate((el) => {
        const draft = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const final = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
        const active = document.activeElement;
        return {
          chip: el.textContent.includes("Disetujui · berkas terkunci"),
          buttons: [...el.querySelectorAll("button")].map((b) => b.textContent.trim()),
          focusText: active?.textContent?.trim(),
          focusTag: active?.tagName,
          draftOpacity: getComputedStyle(draft).opacity,
          finalOpacity: getComputedStyle(final).opacity,
          live: el.querySelector('[role="status"]').textContent,
          sheetLabel: el.querySelector('[role="group"]').getAttribute("aria-label"),
          finalTags: [...el.querySelectorAll("span")].filter((s) => s.textContent.trim() === "final").length,
          hashAria: [...el.querySelectorAll("p")].find((p) => p.textContent.includes("sha256"))?.getAttribute("aria-hidden"),
          hashVisibility: getComputedStyle([...el.querySelectorAll("p")].find((p) => p.textContent.includes("sha256"))).visibility,
          finalDelay: (() => {
            const f = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
            return getComputedStyle(f).transitionProperty + " | " + getComputedStyle(f).transitionDuration + " | " + getComputedStyle(f).transitionDelay;
          })(),
          sheetHeight: Math.round(el.querySelector('[role="group"]').getBoundingClientRect().height),
          cardHeight: Math.round(el.getBoundingClientRect().height),
          helper: el.querySelector("#" + el.querySelector("button").getAttribute("aria-describedby"))?.textContent,
        };
      });
      assert(state1.chip, "GateDemo disetujui: chip Disetujui · berkas terkunci");
      assert(
        state1.buttons.join("|") === "Kirim ke bank|Batalkan persetujuan",
        "GateDemo disetujui: tombol Kirim ke bank + Batalkan persetujuan",
        state1.buttons
      );
      assert(state1.focusText === "Kirim ke bank" && state1.focusTag === "BUTTON", "Fokus pindah ke Kirim ke bank setelah Setujui", {
        t: state1.focusText,
        tag: state1.focusTag,
      });
      assert(
        state1.live ===
          "Status berubah menjadi Disetujui. Berkas terkunci. Belum ada yang dikirim. Tekan Kirim ke bank untuk mengirim.",
        "aria-live disetujui sesuai COPY",
        state1.live
      );
      assert(state1.sheetLabel === "Contoh dokumen Form IASC berstatus final terkunci", "aria-label lembar final", state1.sheetLabel);
      assert(
        /opacity, transform \| 0\.24s, 0\.24s \| 0\.08s/.test(state1.finalDelay || ""),
        "Stempel FINAL masuk: hanya opacity/transform, 240ms, delay 80ms",
        state1.finalDelay
      );
      assert(state1.finalTags === 3, "Tiga item dokumen berlabel final", state1.finalTags);
      assert(state1.hashAria === "false" && state1.hashVisibility === "visible", "Baris hash tampil setelah Setujui", {
        aria: state1.hashAria,
        vis: state1.hashVisibility,
      });
      assert(
        state1.helper === "Ini aksi eksplisit kedua. Email ke bank baru terkirim setelah Anda menekan tombol ini.",
        "Helper disetujui sesuai COPY",
        state1.helper
      );
      assert(
        state1.sheetHeight === state0.sheetHeight,
        "Tinggi lembar tidak berubah (tanpa layout shift)",
        { before: state0.sheetHeight, after: state1.sheetHeight }
      );
      assert(
        Math.abs(state1.cardHeight - state0.cardHeight) <= 1,
        "Tinggi kartu tidak melompat setelah Setujui",
        { before: state0.cardHeight, after: state1.cardHeight }
      );
      await page.waitForTimeout(700);
      const stampAfter = await card.evaluate((el) => {
        const draft = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const final = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
        return { d: getComputedStyle(draft).opacity, f: getComputedStyle(final).opacity };
      });
      assert(stampAfter.d === "0" && stampAfter.f === "1", "Stempel setelah transisi: DRAF 0 → FINAL 1", stampAfter);
      await page.screenshot({ path: path.join(OUT, "react-desktop-gatedemo-disetujui.png") });

      // Enter pada Kirim ke bank → terkirim; fokus ke Ulangi simulasi
      await page.keyboard.press("Enter");
      await page.waitForTimeout(150);
      const state2 = await card.evaluate((el) => ({
        chip: el.textContent.includes("Terkirim"),
        buttons: [...el.querySelectorAll("button")].map((b) => b.textContent.trim()),
        focusText: document.activeElement?.textContent?.trim(),
        focusTag: document.activeElement?.tagName,
        live: el.querySelector('[role="status"]').textContent,
        timer: el.textContent.includes("Contoh total sampai terkirim: 04:05"),
        timerSecondaryVisible: (() => {
          const p = [...el.querySelectorAll("p")].find((x) => x.textContent.includes("Contoh total sampai terkirim"));
          return getComputedStyle(p).visibility;
        })(),
        sheetStatus: [...el.querySelectorAll("p")].find((p) => p.textContent.includes("Email ke bank terkirim"))?.textContent,
        sheetLabel: el.querySelector('[role="group"]').getAttribute("aria-label"),
      }));
      assert(state2.chip, "GateDemo terkirim: chip Terkirim");
      assert(state2.buttons.join("|") === "Ulangi simulasi", "GateDemo terkirim: hanya Ulangi simulasi", state2.buttons);
      assert(state2.focusText === "Ulangi simulasi" && state2.focusTag === "BUTTON", "Fokus pindah ke Ulangi simulasi setelah Kirim ke bank", state2.focusText);
      assert(
        state2.live === "Simulasi selesai. Status Terkirim. Pengingat follow-up dijadwalkan.",
        "aria-live terkirim sesuai COPY",
        state2.live
      );
      assert(state2.timer && state2.timerSecondaryVisible === "visible", "Baris total contoh tampil di terkirim");
      assert(
        state2.sheetStatus === "Email ke bank terkirim (simulasi). Pengingat follow-up dijadwalkan.",
        "Status lembar terkirim sesuai COPY",
        state2.sheetStatus
      );
      await page.screenshot({ path: path.join(OUT, "react-desktop-gatedemo-terkirim.png") });

      // Enter pada Ulangi simulasi → menunggu, fokus ke Setujui
      await page.keyboard.press("Enter");
      await page.waitForTimeout(120);
      const state3 = await card.evaluate((el) => ({
        chip: el.textContent.includes("Menunggu persetujuan Anda"),
        focusText: document.activeElement?.textContent?.trim(),
        live: el.querySelector('[role="status"]').textContent,
        draftOpacity: getComputedStyle([...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI")).opacity,
        stampOff: getComputedStyle([...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"))).opacity,
      }));
      assert(state3.chip && state3.focusText === "Setujui", "Ulangi simulasi → menunggu, fokus ke Setujui", state3);
      assert(
        state3.live === "Simulasi diulang. Status Menunggu persetujuan Anda.",
        "aria-live ulangi sesuai COPY",
        state3.live
      );

      // Setujui → Batalkan persetujuan
      await page.keyboard.press("Enter"); // Setujui
      await page.waitForTimeout(400);
      await page.getByRole("button", { name: "Batalkan persetujuan", exact: true }).click();
      await page.waitForTimeout(120);
      const state4 = await card.evaluate((el) => ({
        chip: el.textContent.includes("Menunggu persetujuan Anda"),
        focusText: document.activeElement?.textContent?.trim(),
        live: el.querySelector('[role="status"]').textContent,
        draftAria: [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI").getAttribute("aria-hidden"),
        finalAria: [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci")).getAttribute("aria-hidden"),
        sheetLabel: el.querySelector('[role="group"]').getAttribute("aria-label"),
      }));
      assert(state4.chip && state4.focusText === "Setujui", "Batalkan persetujuan → menunggu, fokus ke Setujui", state4);
      assert(
        state4.live === "Persetujuan dibatalkan. Dokumen kembali menjadi draf ber-watermark.",
        "aria-live batal sesuai COPY",
        state4.live
      );
      assert(state4.draftAria === "false" && state4.finalAria === "true", "Stempel kembali ke DRAF setelah batal", state4);
      await page.screenshot({ path: path.join(OUT, "react-desktop-gatedemo-batal.png") });

      // Keyboard-only Tab order dari awal halaman
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForSelector('[data-harness="gatedemo"] fieldset:not([disabled])', { state: 'attached', timeout: 5000 });
      const tabOrder = [];
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const a = document.activeElement;
          const cs = a ? getComputedStyle(a) : null;
          return {
            tag: a?.tagName,
            text: (a?.textContent || "").trim().slice(0, 40),
            inCard: !!a?.closest('[data-harness="gatedemo"]'),
            outline: cs ? `${cs.outlineStyle} ${cs.outlineWidth}` : "",
          };
        });
        tabOrder.push(info);
        if (info.inCard && info.text === "Setujui") {
          assert(info.outline.includes("solid 2px"), "Focus ring terlihat pada tombol Setujui", info.outline);
          await page.keyboard.press("Enter");
          await page.waitForTimeout(100);
          const focusAfter = await page.evaluate(() => document.activeElement?.textContent?.trim());
          assert(focusAfter === "Kirim ke bank", "Keyboard Enter pada Setujui memindah fokus ke Kirim ke bank", focusAfter);
          break;
        }
      }
      assert(
        tabOrder.some((t) => t.inCard && t.text === "Setujui"),
        "Tombol Setujui dapat dicapai dengan Tab",
        tabOrder.map((t) => t.text)
      );

      // Tidak ada elemen fokusable di dalam aria-hidden
      const hiddenFocusable = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('[aria-hidden="true"]')) {
          if (el.querySelector("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")) {
            bad.push(el.className || el.tagName);
          }
        }
        return bad;
      });
      assert(hiddenFocusable.length === 0, "Tidak ada kontrol fokusable di dalam aria-hidden", hiddenFocusable);
      const overflow1440 = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }));
      assert(overflow1440.sw <= overflow1440.cw, "Tidak ada overflow horizontal di 1440", overflow1440);
      assert(cardBox && cardBox.width > 400 && cardBox.width < 650, "Lebar kartu GateDemo di kolom hero", cardBox);
      await ctx.close();
    }

    /* ================= 2. GateDemo mobile 390 & 320 ================= */
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      attachErrorListeners(page, "mobile390");
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForSelector('[data-harness="gatedemo"] fieldset:not([disabled])', { state: 'attached', timeout: 5000 });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const el = document.querySelector('[data-harness="gatedemo"] section');
        const btn = el.querySelector("button");
        const sheet = el.querySelector('[role="group"]');
        const stamp = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const r = el.getBoundingClientRect();
        return {
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
          card: [Math.round(r.left), Math.round(r.right), Math.round(r.width)],
          btnW: Math.round(btn.getBoundingClientRect().width),
          innerW: Math.round(btn.parentElement.getBoundingClientRect().width),
          stampInside: (() => {
            const sr = stamp.getBoundingClientRect();
            const hr = sheet.getBoundingClientRect();
            return sr.left >= hr.left && sr.right <= hr.right && sr.top >= hr.top && sr.bottom <= hr.bottom;
          })(),
          btnH: Math.round(btn.getBoundingClientRect().height),
        };
      });
      assert(m.sw <= m.cw, "Mobile 390: tanpa overflow horizontal", m);
      assert(m.card[0] >= 0 && m.card[1] <= 390, "Mobile 390: kartu di dalam viewport", m.card);
      assert(Math.abs(m.btnW - m.innerW) <= 2, "Mobile 390: tombol demo full-width", { btnW: m.btnW, innerW: m.innerW });
      assert(m.btnH >= 44, "Mobile 390: tinggi tombol >= 44px", m.btnH);
      assert(m.stampInside, "Mobile 390: stempel tidak terpotong lembar");
      await page.screenshot({ path: path.join(OUT, "react-mobile390-gatedemo-menunggu.png") });
      await page.getByRole("button", { name: "Setujui", exact: true }).tap();
      await page.waitForTimeout(700);
      const m2 = await page.evaluate(() => {
        const el = document.querySelector('[data-harness="gatedemo"] section');
        return {
          buttons: [...el.querySelectorAll("button")].map((b) => ({ t: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width) })),
          focus: document.activeElement?.textContent?.trim(),
          live: el.querySelector('[role="status"]').textContent,
        };
      });
      assert(m2.buttons.length === 2 && m2.buttons.every((b) => b.w > 250), "Mobile 390: dua tombol full-width di disetujui", m2.buttons);
      assert(m2.focus === "Kirim ke bank", "Mobile 390: fokus ke Kirim ke bank", m2.focus);
      await page.screenshot({ path: path.join(OUT, "react-mobile390-gatedemo-disetujui.png") });
      await ctx.close();

      // 320 reflow
      const ctx320 = await browser.newContext({ viewport: { width: 320, height: 640 } });
      const p320 = await ctx320.newPage();
      await p320.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(p320);
      await p320.waitForSelector('[data-harness="gatedemo"] fieldset:not([disabled])', { state: 'attached', timeout: 5000 });
      await p320.waitForTimeout(300);
      const r320 = await p320.evaluate(() => {
        const el = document.querySelector('[data-harness="gatedemo"] section');
        const sheet = el.querySelector('[role="group"]');
        const stamp = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const sr = stamp.getBoundingClientRect();
        const hr = sheet.getBoundingClientRect();
        return {
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
          stampInside: sr.left >= hr.left && sr.right <= hr.right,
          stampW: Math.round(sr.width),
          sheetW: Math.round(hr.width),
        };
      });
      assert(r320.sw <= r320.cw, "320px: tanpa overflow horizontal", r320);
      assert(r320.stampInside, "320px: stempel muat di lembar", r320);
      await p320.screenshot({ path: path.join(OUT, "react-320-gatedemo.png"), fullPage: false });
      await ctx320.close();
    }

    /* ================= 3. GateDemo reduced motion ================= */
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await ctx.newPage();
      attachErrorListeners(page, "reduced");
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForSelector('[data-harness="gatedemo"] fieldset:not([disabled])', { state: 'attached', timeout: 5000 });
      const rm = await page.evaluate(() => {
        const el = document.querySelector('[data-harness="gatedemo"] section');
        const draft = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const final = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
        const chip = el.querySelector("span");
        return {
          draftDur: getComputedStyle(draft).transitionDuration,
          finalDur: getComputedStyle(final).transitionDuration,
          finalDelay: getComputedStyle(final).transitionDelay,
          chipAnim: getComputedStyle(chip).animationName,
        };
      });
      const num = (s) => Math.max(...String(s).split(",").map((x) => parseFloat(x)));
      assert(num(rm.draftDur) < 0.01 && num(rm.finalDur) < 0.01, "Reduced motion: durasi transisi stempel ~0", rm);
      assert(num(rm.finalDelay) < 0.01, "Reduced motion: delay stempel ~0", rm);
      await page.getByRole("button", { name: "Setujui", exact: true }).click();
      const immediate = await page.evaluate(() => {
        const el = document.querySelector('[data-harness="gatedemo"] section');
        const draft = [...el.querySelectorAll("span")].find((s) => s.textContent.trim() === "DRAF — BELUM DISETUJUI");
        const final = [...el.querySelectorAll("span")].find((s) => s.textContent.includes("FINAL · Berkas terkunci"));
        return { d: getComputedStyle(draft).opacity, f: getComputedStyle(final).opacity };
      });
      assert(immediate.d === "0" && immediate.f === "1", "Reduced motion: stempel berubah instan", immediate);
      await page.screenshot({ path: path.join(OUT, "react-reduced-gatedemo.png") });

      // Steps reduced-motion: rail statis & tanpa aria-current
      const steps = await page.evaluate(() => {
        const root = document.querySelector("[data-steps-root]");
        return {
          mode: root?.getAttribute("data-mode"),
          railText: root?.textContent?.replace(/\s+/g, " ").trim(),
          hasTrack: !!root?.querySelector("[style*='--sp-progress']"),
        };
      });
      assert(steps.mode === "static", "Reduced motion: StepsProgress mode static", steps);
      assert(
        steps.railText?.includes("Enam langkah agen") && !steps.railText.includes("Langkah 1"),
        "Reduced motion: rail statis 'Enam langkah agen'",
        steps.railText
      );
      await page.evaluate(() => {
        const a = document.querySelector("article.lp-step");
        window.scrollTo(0, a.getBoundingClientRect().top + scrollY - 300);
      });
      await page.waitForTimeout(250);
      const rmCurrent = await page.evaluate(
        () => document.querySelectorAll("article.lp-step[aria-current]").length
      );
      assert(rmCurrent === 0, "Reduced motion: tidak ada aria-current (observer tidak aktif)", rmCurrent);
      // Reveal reduced-motion: tidak ada isPre, opacity 1
      const rmReveal = await page.evaluate(() =>
        [...document.querySelectorAll("[data-reveal]")].map((el) => ({
          op: getComputedStyle(el).opacity,
          cls: el.className,
        }))
      );
      assert(
        rmReveal.every((r) => r.op === "1"),
        "Reduced motion: semua Reveal terlihat langsung",
        rmReveal
      );
      await page.screenshot({ path: path.join(OUT, "react-reduced-steps.png"), fullPage: false });
      await ctx.close();
    }

    /* ================= 4. StepsProgress desktop 1440 ================= */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachErrorListeners(page, "steps-desktop");
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForTimeout(400);

      const initial = await page.evaluate(() => {
        const root = document.querySelector("[data-steps-root]");
        const aside = document.querySelector(".lp-split-aside");
        const rail = root?.querySelector("[data-steps-rail]");
        return {
          mode: root?.getAttribute("data-mode"),
          railText: root?.textContent?.replace(/\s+/g, " ").trim(),
          ariaHidden: root?.getAttribute("aria-hidden"),
          asidePosition: aside ? getComputedStyle(aside).position : null,
          asideTop: aside ? getComputedStyle(aside).top : null,
          articleCount: document.querySelectorAll("article.lp-step").length,
          current: [...document.querySelectorAll("article.lp-step[aria-current]")].map((a) => a.id),
          rail: rail ? rail.getBoundingClientRect().height : 0,
        };
      });
      assert(initial.mode === "active", "Steps desktop: mode active", initial.mode);
      assert(initial.articleCount === 6, "Steps: 6 artikel langkah ditemukan", initial.articleCount);
      assert(initial.ariaHidden === "true", "Steps desktop: rail dekoratif aria-hidden");
      assert(initial.asidePosition === "sticky", "Steps desktop: aside sticky (CSS, bukan JS)", initial.asidePosition);
      assert(initial.rail > 180, "Steps desktop: rail dengan track node tampil", initial.rail);

      for (const idx of [0, 2, 5]) {
        await page.evaluate((i) => {
          const el = document.querySelectorAll("article.lp-step")[i];
          const r = el.getBoundingClientRect();
          window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2);
        }, idx);
        await page.waitForTimeout(260);
        const s = await page.evaluate(() => {
          const root = document.querySelector("[data-steps-root]");
          const current = [...document.querySelectorAll("article.lp-step[aria-current='step']")];
          const title = current[0]?.querySelector(".lp-step-title");
          const icon = current[0]?.querySelector(".lp-step-icon");
          const activeNode = root?.querySelector("[data-steps-node][data-active='true']");
          const nodes = root?.querySelectorAll("[data-steps-node]").length || 0;
          const doneNodes = root?.querySelectorAll("[data-steps-node][data-done='true']").length || 0;
          return {
            currentIds: current.map((a) => a.id),
            railText: root?.textContent?.replace(/\s+/g, " ").trim(),
            titleColor: title ? getComputedStyle(title).color : null,
            iconBg: icon ? getComputedStyle(icon).backgroundColor : null,
            activeNode: !!activeNode,
            nodes,
            doneNodes,
            asideTop: Math.round(document.querySelector(".lp-split-aside").getBoundingClientRect().top),
            railTop: Math.round(root.getBoundingClientRect().top),
            railBottom: Math.round(root.getBoundingClientRect().bottom),
          };
        });
        const expectedId = `langkah-0${idx + 1}`;
        const titles = [
          "Kumpulkan bukti",
          "Susun kronologi",
          "Periksa lawan transaksi",
          "Pilih jalur laporan",
          "Rakit dokumen",
          "Berhenti untuk manusia",
        ];
        assert(
          s.currentIds.length === 1 && s.currentIds[0] === expectedId,
          `Steps: aria-current="step" di artikel ${idx + 1} saja`,
          s.currentIds
        );
        assert(
          s.railText.includes(`Langkah ${idx + 1} dari 6 · ${titles[idx]}`),
          `Steps: rail chip 'Langkah ${idx + 1} dari 6 · ${titles[idx]}'`,
          s.railText
        );
        assert(s.titleColor === "rgb(11, 85, 99)", `Steps: judul aktif berwarna primary (langkah ${idx + 1})`, s.titleColor);
        assert(s.iconBg === "rgb(227, 242, 239)", `Steps: ikon aktif memakai primary-tint (langkah ${idx + 1})`, s.iconBg);
        assert(s.activeNode && s.nodes === 6 && s.doneNodes === idx, `Steps: node aktif + jumlah node benar (langkah ${idx + 1})`, {
          active: s.activeNode,
          nodes: s.nodes,
          done: s.doneNodes,
        });
        if (idx > 0) {
          assert(
            s.railTop >= 80 && s.railBottom <= 900,
            `Steps: rail tetap terlihat di viewport saat sticky (langkah ${idx + 1})`,
            { top: s.railTop, bottom: s.railBottom }
          );
        }
        if (idx === 2) {
          await page.screenshot({ path: path.join(OUT, "react-desktop-steps-aktif.png") });
        }
      }

      // Sebelum langkah pertama → "Memeriksa…"
      await page.evaluate(() => {
        const sec = document.getElementById("cara-kerja");
        window.scrollTo(0, sec.getBoundingClientRect().top + scrollY - 500);
      });
      await page.waitForTimeout(250);
      const before = await page.evaluate(() => ({
        rail: document.querySelector("[data-steps-root]").textContent.replace(/\s+/g, " ").trim(),
        current: document.querySelectorAll("article.lp-step[aria-current]").length,
      }));
      assert(
        before.rail.includes("Memeriksa…") && before.current === 0,
        "Steps: sebelum langkah pertama rail 'Memeriksa…' tanpa aria-current",
        before
      );
      await ctx.close();

      // 768px: rail statis, tanpa observer
      const ctx768 = await browser.newContext({ viewport: { width: 768, height: 1024 } });
      const p768 = await ctx768.newPage();
      await p768.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(p768);
      await p768.waitForTimeout(300);
      await p768.evaluate(() => {
        const el = document.querySelectorAll("article.lp-step")[2];
        window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200);
      });
      await p768.waitForTimeout(250);
      const s768 = await p768.evaluate(() => ({
        mode: document.querySelector("[data-steps-root]").getAttribute("data-mode"),
        rail: document.querySelector("[data-steps-root]").textContent.replace(/\s+/g, " ").trim(),
        current: document.querySelectorAll("article.lp-step[aria-current]").length,
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }));
      assert(
        s768.mode === "static" && s768.rail.includes("Enam langkah agen") && s768.current === 0,
        "768px: rail statis 'Enam langkah agen' tanpa aria-current",
        s768
      );
      assert(s768.sw <= s768.cw, "768px: tanpa overflow horizontal", s768);
      await p768.screenshot({ path: path.join(OUT, "react-768-steps.png") });
      await ctx768.close();

      // Mobile 390: rail statis
      const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p390 = await ctx390.newPage();
      attachErrorListeners(p390, "steps-mobile");
      await p390.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(p390);
      await p390.waitForTimeout(300);
      await p390.evaluate(() => {
        const el = document.querySelectorAll("article.lp-step")[2];
        window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 120);
      });
      await p390.waitForTimeout(250);
      const s390 = await p390.evaluate(() => ({
        mode: document.querySelector("[data-steps-root]").getAttribute("data-mode"),
        rail: document.querySelector("[data-steps-root]").textContent.replace(/\s+/g, " ").trim(),
        current: document.querySelectorAll("article.lp-step[aria-current]").length,
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }));
      assert(
        s390.mode === "static" && s390.rail.includes("Enam langkah agen") && s390.current === 0,
        "390px: rail statis 'Enam langkah agen' tanpa aria-current",
        s390
      );
      assert(s390.sw <= s390.cw, "390px: tanpa overflow horizontal", s390);
      await p390.screenshot({ path: path.join(OUT, "react-mobile390-steps.png") });
      await ctx390.close();
    }

    /* ================= 5. Reveal ================= */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachErrorListeners(page, "reveal");
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await disableSmooth(page);
      await page.waitForTimeout(300);
      const before = await page.evaluate(() =>
        [...document.querySelectorAll("[data-reveal]")].map((el) => ({
          cls: el.className,
          op: getComputedStyle(el).opacity,
          tr: getComputedStyle(el).transform,
        }))
      );
      const lastReveal = page.locator("[data-reveal]").last();
      await lastReveal.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      const after = await lastReveal.evaluate((el) => ({
        cls: el.className,
        op: getComputedStyle(el).opacity,
        tr: getComputedStyle(el).transform,
      }));
      assert(
        before.some((b) => b.op === "0") && before.every((b) => b.tr === "none" || b.tr.includes("matrix")),
        "Reveal: elemen bawah fold tersembunyi (opacity 0) sebelum terlihat",
        before
      );
      assert(after.op === "1" && (after.tr === "none" || after.tr === "matrix(1, 0, 0, 1, 0, 0)"), "Reveal: muncul saat masuk viewport (opacity 1, transform netral)", after);
      await page.screenshot({ path: path.join(OUT, "react-reveal.png") });
      await ctx.close();
    }

    /* ================= 6. SSR tanpa JavaScript ================= */
    {
      const ssrHtml = fs.readFileSync(path.join(ROOT, "spikes/landing-motion/react-preview/ssr.html"), "utf8");
      const nojs = {
        hasWaiting: ssrHtml.includes("Menunggu persetujuan Anda"),
        hasDraft: ssrHtml.includes("DRAF — BELUM DISETUJUI"),
        hasSetujui: />Setujui<\/button>/.test(ssrHtml),
        fieldsetDisabled: /<fieldset[^>]*disabled/.test(ssrHtml),
        buttonsDisabled: (ssrHtml.match(/<button[^>]*>/g) || []).every((b) => /disabled/.test(b)),
        noJsText: ssrHtml.includes("Aktifkan JavaScript untuk mencoba simulasi ini, atau"),
        hasLive: /<p[^>]*role="status"/.test(ssrHtml) && /<p[^>]*aria-live="polite"/.test(ssrHtml),
        hasTimer: /role="timer"/.test(ssrHtml) && /aria-live="off"/.test(ssrHtml),
        hasGroupDraft: ssrHtml.includes('role="group" aria-label="Contoh dokumen Form IASC berstatus draf"'),
        hasFinalHidden: /<span[^>]*aria-hidden="true"[^>]*>(?:(?!<\/span>).)*FINAL · Berkas terkunci/s.test(ssrHtml),
        title: (ssrHtml.match(/<h2[^>]*>([^<]*)<\/h2>/) || [])[1],
        buttons: (ssrHtml.match(/<button[^>]*>/g) || []).length,
      };
      assert(nojs.hasWaiting && nojs.hasDraft, "SSR tanpa JS: state menunggu + watermark tampil", nojs);
      assert(nojs.fieldsetDisabled && nojs.buttonsDisabled && nojs.hasSetujui && nojs.buttons > 0, "SSR tanpa JS: fieldset + tombol disabled", nojs);
      assert(nojs.noJsText, "SSR tanpa JS: teks alasan + tautan demo live tampil", nojs);
      assert(nojs.hasLive && nojs.hasTimer && nojs.hasGroupDraft && nojs.hasFinalHidden, "SSR tanpa JS: ARIA awal lengkap", nojs);
      assert(
        nojs.title ===
          "Simulasi Gerbang 2 dengan data sintetis: contoh alur Setujui dan Kirim ke bank.",
        "SSR: aria-labelledby heading sesuai COPY",
        nojs.title
      );
      const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      await page.goto(base + SSR, { waitUntil: "load" });
      await page.screenshot({ path: path.join(OUT, "react-ssr-nojs.png"), fullPage: true });
      await ctx.close();
    }

    /* ================= 7. Audit statis & ukuran ================= */
    {
      const motionDir = path.join(ROOT, "src/components/landing/motion");
      const files = fs.readdirSync(motionDir).sort();
      const allCode = files
        .filter((f) => f.endsWith(".css") || f.endsWith(".tsx") || f.endsWith(".ts"))
        .map((f) => ({ f, text: fs.readFileSync(path.join(motionDir, f), "utf8") }));
      assert(
        !allCode.some(({ text }) => /transition\s*:\s*all\b/.test(text)),
        "Audit CSS: tidak ada transition: all"
      );
      assert(
        !allCode.some(({ text }) => /animation[^;]*infinite/.test(text)),
        "Audit CSS: tidak ada animation infinite"
      );
      assert(
        !allCode.some(({ text }) => /transition\s*:[^;]*\b(width|height|top|left|right|bottom|box-shadow)\b/.test(text)),
        "Audit CSS: tidak menganimasikan properti layout/box-shadow"
      );
      const cssSizes = Object.fromEntries(
        files
          .filter((f) => f.endsWith(".css"))
          .map((f) => [f, { raw: fs.statSync(path.join(motionDir, f)).size, gzip: gzipSize(path.join(motionDir, f)) }])
      );
      const jsSizes = Object.fromEntries(
        files
          .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
          .map((f) => [f, { raw: fs.statSync(path.join(motionDir, f)).size, gzip: gzipSize(path.join(motionDir, f)) }])
      );
      const cssGzip = Object.values(cssSizes).reduce((a, b) => a + b.gzip, 0);
      const jsGzip = Object.values(jsSizes).reduce((a, b) => a + b.gzip, 0);
      assert(cssGzip < 8000, "Ukuran CSS motion (gzip) < 8 KB", cssGzip);
      assert(jsGzip < 12000, "Ukuran source TS/TSX motion (gzip) < 12 KB", jsGzip);
      results.sizes = { cssSizes, jsSizes, cssGzip, jsGzip };
      results.files = files;
    }

    /* ================= 8. Perf ringkas ================= */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(base + PREVIEW, { waitUntil: "load" });
      await page.waitForTimeout(600);
      results.perf = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource").map((r) => ({
          name: r.name.split("/").pop(),
          transfer: r.transferSize,
          duration: Math.round(r.duration),
        }));
        return {
          domContentLoaded: Math.round(nav?.domContentLoadedEventEnd || 0),
          loadEventEnd: Math.round(nav?.loadEventEnd || 0),
          resources,
        };
      });
      // Hitung elemen yang dianimasikan JS/DOM (tidak ada rAF loop): cek tidak ada long task?
      results.perf.rafIdleCheck = await page.evaluate(async () => {
        // Pastikan tidak ada animasi berjalan saat idle
        await new Promise((r) => setTimeout(r, 300));
        const anims = document.getAnimations().filter((a) => a.playState === "running");
        return { runningAnimations: anims.length, names: anims.map((a) => a.animationName || a.constructor.name) };
      });
      assert(
        results.perf.rafIdleCheck.runningAnimations === 0,
        "Idle: tidak ada animasi/loop berjalan",
        results.perf.rafIdleCheck
      );
      await ctx.close();
    }

    assert(errors.length === 0, "Tidak ada console error/page error", errors);
  } finally {
    await browser.close();
    server.close();
  }

  results.checks = checks;
  results.failures = failures;
  results.passed = checks.filter((c) => c.ok).length;
  results.total = checks.length;
  fs.writeFileSync(path.join(OUT, "react-report.json"), JSON.stringify(results, null, 2));
  console.log(`CHECK ${results.passed}/${results.total} lulus`);
  if (results.sizes) {
    console.log(
      `SIZE css gzip=${results.sizes.cssGzip}B, ts/tsx source gzip=${results.sizes.jsGzip}B`
    );
  }
  if (failures.length) {
    console.log("FAILURES:");
    for (const f of failures) console.log(" - " + f);
    process.exitCode = 1;
  } else {
    console.log("OK — semua pemeriksaan lulus");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
