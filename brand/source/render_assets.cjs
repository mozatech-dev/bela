#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
/**
 * BELA — render PNG favicon/app icon dan brand sheet dengan Playwright Chromium.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/data/.local/pw-browsers node brand/source/render_assets.cjs
 *
 * Output:
 *   public/landing/brand/bela-favicon-32.png
 *   public/landing/brand/bela-favicon-512.png
 *   brand/brand-sheet.png
 *   brand/renders/*.png (bukti uji ukuran, navbar, footer, favicon)
 */
const path = require('path');
const fs = require('fs');
let chromium;
try {
  ({ chromium } = require('/opt/data/.local/pw/node_modules/playwright'));
} catch (e) {
  ({ chromium } = require('playwright'));
}

const ROOT = path.resolve(__dirname, '..', '..');
const PUB = path.join(ROOT, 'public', 'landing', 'brand');
const BRAND = path.join(ROOT, 'brand');
const RENDERS = path.join(BRAND, 'renders');
fs.mkdirSync(RENDERS, { recursive: true });

const url = (p) => 'file://' + p;

async function renderSquare(browser, svgFile, size, outFile) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  await page.goto(url(svgFile));
  await page.waitForTimeout(150);
  await page.screenshot({ path: outFile, omitBackground: true });
  await page.close();
}

async function main() {
  const browser = await chromium.launch();

  // 1. Favicon / app icon PNG (latar transparan di luar sudut membulat)
  await renderSquare(browser, path.join(PUB, 'bela-favicon.svg'), 32, path.join(PUB, 'bela-favicon-32.png'));
  await renderSquare(browser, path.join(PUB, 'bela-app-icon.svg'), 512, path.join(PUB, 'bela-favicon-512.png'));

  // 2. Brand sheet (full page, 2x untuk tajam)
  const sheetFile = path.join(BRAND, 'brand-sheet.html');
  if (fs.existsSync(sheetFile)) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    await page.goto(url(sheetFile));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(BRAND, 'brand-sheet.png'), fullPage: true });
    // Tangkapan bagian untuk bukti uji render
    const sections = [
      ['01-eksplorasi', '#eksplorasi'],
      ['02-konstruksi', '#konstruksi'],
      ['03-ukuran-16-48', '#ukuran'],
      ['04-navbar-footer-pita', '#halaman'],
      ['05-varian-warna', '#varian'],
      ['06-aturan-pakai', '#jangan'],
      ['07-favicon', '#favicon'],
      ['08-integrasi', '#integrasi'],
    ];
    for (const [name, sel] of sections) {
      const el = await page.$(sel);
      if (el) await el.screenshot({ path: path.join(RENDERS, `${name}.png`) });
    }
    await page.close();

    // 3. Tangkapan 1x (piksel nyata 16/24/32/48px) untuk bukti keterbacaan
    const page1x = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    await page1x.goto(url(sheetFile));
    await page1x.evaluate(() => document.fonts.ready);
    await page1x.waitForTimeout(300);
    const sizeEl = await page1x.$('#ukuran');
    if (sizeEl) await sizeEl.screenshot({ path: path.join(RENDERS, '03b-ukuran-1x.png') });
    await page1x.close();
  }

  await browser.close();
  console.log('rendered PNG ->', PUB, BRAND);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
