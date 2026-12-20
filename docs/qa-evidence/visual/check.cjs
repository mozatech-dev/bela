/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
const { chromium } = require('/opt/data/.local/pw/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE_URL || 'https://web-production-25e004d4.up.railway.app';
const REPO = '/opt/data/bela';
const OUT = '/tmp/bela-qa-visual';
const FIX = ['fixtures/screenshots/sintetis-03-chat.png', 'fixtures/screenshots/sintetis-03-bukti-transfer.png'];
const log = (...a) => console.log(...a);
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
function forbiddenCheck(text, where) {
  const bad = [/mengembalikan\s+uang/i, /tersambung\s+ke\s+iasc/i, /menggantikan\s+kuasa\s+hukum/i, /100%\s*(akurat|berhasil)/i];
  for (const re of bad) {
    const g = new RegExp(re.source, 'gi'); let m;
    while ((m = g.exec(text))) {
      const before = text.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
      if (/(tidak|bukan|jangan|tanpa)\s*$/.test(before)) continue;
      throw new Error(`klaim terlarang di ${where}: ${m[0]}`);
    }
  }
}
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const api = context.request;
  let r = await api.post(`${BASE}/api/incidents`, { data: { consent: true, victim: { name: 'Rina Kartika', phone: '0812-0000-0001', email: 'rina.sintetis@contoh.test' } } });
  const created = await r.json();
  const id = created.id ?? created.incidentId ?? created.incident?.id;
  log('created', r.status(), id);
  for (const rel of FIX) {
    const abs = path.join(REPO, rel); const buf = fs.readFileSync(abs);
    const up = await api.post(`${BASE}/api/incidents/${id}/evidence`, { multipart: { file: { name: path.basename(abs), mimeType: 'image/png', buffer: buf } } });
    log('upload', path.basename(abs), up.status());
  }
  const ktpBuf = fs.readFileSync(path.join(REPO, 'fixtures/screenshots/sintetis-01-chat.png'));
  const ktpUp = await api.post(`${BASE}/api/incidents/${id}/evidence`, { multipart: { file: { name: 'ktp-sintetis.png', mimeType: 'image/png', buffer: ktpBuf }, kind: 'ktp' } });
  log('upload ktp', ktpUp.status());
  r = await api.post(`${BASE}/api/incidents/${id}/run`, { data: {} });
  log('run', r.status());
  let state;
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    state = await (await api.get(`${BASE}/api/incidents/${id}`)).json();
    const docs = state.dokumen ?? [];
    log('poll', state.status, 'docs', docs.length, 'pertanyaan', (state.pertanyaan||[]).filter(q=>q.status==='terbuka').length);
    if (state.status === 'menunggu' && docs.length >= 3) break;
    await new Promise(x => setTimeout(x, 700));
  }
  assert(state && state.status === 'menunggu' && (state.dokumen||[]).length >= 3, 'tidak sampai review');
  const ktp = (state.bukti || []).find(b => b.kind === 'ktp');
  assert(ktp && ktp.diblur === true, 'KTP tidak diblur di state');
  log('state KTP', JSON.stringify({ id: ktp.id, diblur: ktp.diblur, thumb: ktp.thumbnailUrl }));

  const errors = [];
  async function prepPage(page, name) {
    page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
    page.on('pageerror', e => errors.push(`${name}: ${String(e)}`));
  }

  // Start page desktop & mobile
  const startMobile = await context.newPage(); await prepPage(startMobile, 'start-mobile');
  await startMobile.setViewportSize({ width: 390, height: 844 });
  await startMobile.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 60000 });
  await startMobile.waitForTimeout(1200);
  const startH1 = await startMobile.locator('h1').first().textContent();
  log('start mobile h1:', startH1);
  forbiddenCheck(await startMobile.locator('body').innerText(), 'start-mobile');
  await startMobile.screenshot({ path: `${OUT}/start-mobile-390x844.png`, fullPage: true });
  const startOverflowM = await startMobile.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  log('start mobile overflow', JSON.stringify(startOverflowM));
  assert(startOverflowM.sw <= startOverflowM.iw + 1, `start mobile overflow ${JSON.stringify(startOverflowM)}`);
  await startMobile.close();

  // Review desktop
  const page = await context.newPage(); await prepPage(page, 'review-desktop');
  await page.goto(`${BASE}/?id=${encodeURIComponent(id)}`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('heading', { name: 'Periksa berkas laporan', level: 1 }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const bodyText = await page.locator('body').innerText();
  forbiddenCheck(bodyText, 'review-desktop');
  assert(/Periksa berkas laporan/.test(bodyText), 'h1 review tidak ada');
  assert(/Bukti identitas \(KTP diblur\)/.test(bodyText), 'section KTP tidak ada');
  const ktpImg = page.locator('img[alt="Pratinjau KTP diblur"]').first();
  assert(await ktpImg.count() > 0, 'img KTP diblur tidak ada');
  assert(await ktpImg.isVisible(), 'img KTP tidak terlihat');
  const ktpSrc = await ktpImg.getAttribute('src');
  assert(/\/preview/.test(ktpSrc || ''), `src KTP bukan preview: ${ktpSrc}`);
  const ktpResp = await context.request.get(new URL(ktpSrc, BASE).toString());
  const ktpSvg = await ktpResp.text();
  assert(ktpResp.status() === 200 && /feGaussianBlur/i.test(ktpSvg), 'preview KTP bukan SVG blur');
  const showSharpBtns = await page.locator('button:visible').filter({ hasText: /tampilkan|lihat asli|unblur/i }).allTextContents();
  assert(showSharpBtns.length === 0, `ada kontrol menampilkan KTP tajam: ${JSON.stringify(showSharpBtns)}`);
  const ktpText = await page.locator('text=KTP diblur — hanya field yang perlu masuk berkas').count();
  assert(ktpText > 0, 'label KTP diblur tidak terlihat');
  // button Setujui enabled
  const setujuBtn = page.locator('button:visible').filter({ hasText: /^Setujui$/ }).first();
  assert(await setujuBtn.count() > 0, 'tombol Setujui tidak ditemukan');
  assert(await setujuBtn.isEnabled(), 'tombol Setujui nonaktif padahal field lengkap');
  const desktopOverflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  log('review desktop overflow', JSON.stringify(desktopOverflow), 'setuju enabled', await setujuBtn.isEnabled());
  assert(desktopOverflow.sw <= desktopOverflow.iw + 1, `desktop overflow ${JSON.stringify(desktopOverflow)}`);
  await page.screenshot({ path: `${OUT}/review-desktop-1440.png`, fullPage: true });

  // Mobile review + dialog Batal
  const mobile = await context.newPage(); await prepPage(mobile, 'review-mobile');
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(`${BASE}/?id=${encodeURIComponent(id)}`, { waitUntil: 'networkidle', timeout: 60000 });
  await mobile.getByRole('heading', { name: 'Periksa berkas laporan', level: 1 }).waitFor({ timeout: 30000 });
  await mobile.waitForTimeout(1200);
  const mOverflow = await mobile.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  log('review mobile overflow', JSON.stringify(mOverflow));
  assert(mOverflow.sw <= mOverflow.iw + 1, `mobile overflow ${JSON.stringify(mOverflow)}`);
  forbiddenCheck(await mobile.locator('body').innerText(), 'review-mobile');
  const mKtp = mobile.locator('img[alt="Pratinjau KTP diblur"]').first();
  assert(await mKtp.isVisible(), 'KTP blur tidak terlihat di mobile');
  await mobile.screenshot({ path: `${OUT}/review-mobile-390x844.png`, fullPage: true });
  const mSetuju = mobile.locator('button:visible').filter({ hasText: /^Setujui$/ }).first();
  assert(await mSetuju.count() > 0, 'tombol Setujui mobile tidak ada');
  const box = await mSetuju.boundingBox();
  log('mobile Setujui bbox', JSON.stringify(box));
  assert(box && box.width >= 44 && box.height >= 44, `target sentuh Setujui <44px: ${JSON.stringify(box)}`);
  await mSetuju.click();
  const mDialog = mobile.getByRole('dialog');
  await mDialog.waitFor({ timeout: 10000 });
  const mDialogText = await mDialog.innerText();
  assert(/Setujui berkas ini\?/.test(mDialogText), 'judul dialog Setujui mobile salah');
  assert(/Belum ada yang dikirim/.test(mDialogText), 'dialog tidak menyatakan belum ada yang dikirim');
  forbiddenCheck(mDialogText, 'dialog-mobile');
  await mobile.screenshot({ path: `${OUT}/dialog-setujui-mobile-390x844.png`, fullPage: false });
  await mDialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await mDialog.waitFor({ state: 'detached', timeout: 10000 });
  log('mobile dialog OK + Batal menutup');
  await mobile.close();

  // Desktop dialog Setujui -> confirm -> approved screen
  await setujuBtn.click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ timeout: 10000 });
  const dText = await dialog.innerText();
  assert(/Setujui berkas ini\?/.test(dText), 'judul dialog salah');
  assert(/Belum ada yang dikirim/.test(dText), 'dialog tidak memuat belum ada yang dikirim');
  assert(/Form IASC/.test(dText) && /Surat Pengaduan Bank/i.test(dText) && /Aduan CekRekening/i.test(dText), 'dialog tidak daftar 3 dokumen');
  forbiddenCheck(dText, 'dialog-desktop');
  await page.screenshot({ path: `${OUT}/dialog-setujui-desktop-1440.png`, fullPage: false });
  // verify still no delivery before confirm via API state
  let pre = await (await api.get(`${BASE}/api/incidents/${id}`)).json();
  assert((pre.pengiriman?.status ?? 'belum') !== 'terkirim', 'terkirim sebelum Setujui');
  const approveCountBefore = (pre.gerbang?.gerbang2?.disetujui === false || !pre.gerbang?.gerbang2?.disetujui);
  await dialog.getByRole('button', { name: 'Setujui', exact: true }).click();
  await page.getByRole('heading', { name: /Berkas siap\. Anda yang menentukan kapan dikirim\./i, level: 1 }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  const apprText = await page.locator('body').innerText();
  forbiddenCheck(apprText, 'approved-desktop');
  assert(/Belum ada yang dikirim ke bank\./.test(apprText), 'approved screen tidak menyatakan belum dikirim ke bank');
  const apprOverflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  assert(apprOverflow.sw <= apprOverflow.iw + 1, `approved desktop overflow ${JSON.stringify(apprOverflow)}`);
  await page.screenshot({ path: `${OUT}/approved-desktop-1440.png`, fullPage: true });
  let post = await (await api.get(`${BASE}/api/incidents/${id}`)).json();
  assert(post.status === 'disetujui', `status setelah dialog Setujui=${post.status}`);
  assert((post.pengiriman?.status ?? 'belum') !== 'terkirim', 'auto terkirim setelah Setujui');
  log('approved screen OK, status=', post.status, 'pengiriman=', post.pengiriman?.status);

  // Deliver dialog + confirm -> terkirim screen
  const kirimBtn = page.locator('button:visible').filter({ hasText: /^Kirim ke bank$/ }).first();
  assert(await kirimBtn.count() > 0, 'tombol Kirim ke bank tidak ada');
  await kirimBtn.click();
  const dDialog = page.getByRole('dialog');
  await dDialog.waitFor({ timeout: 10000 });
  const ddText = await dDialog.innerText();
  assert(/Kirim berkas ke bank\?/.test(ddText), 'judul dialog kirim salah');
  assert(/Email ke:/.test(ddText) && /Lampiran/.test(ddText), 'dialog kirim tidak memuat penerima/lampiran');
  forbiddenCheck(ddText, 'dialog-kirim');
  await page.screenshot({ path: `${OUT}/dialog-kirim-desktop-1440.png`, fullPage: false });
  await dDialog.getByRole('button', { name: 'Kirim ke bank', exact: true }).click();
  await page.getByRole('heading', { name: /Terkirim|Selesai|laporan/i }).first().waitFor({ timeout: 30000 }).catch(()=>{});
  await page.waitForTimeout(2500);
  const sentText = await page.locator('body').innerText();
  forbiddenCheck(sentText, 'sent-desktop');
  await page.screenshot({ path: `${OUT}/sent-desktop-1440.png`, fullPage: true });
  const sentState = await (await api.get(`${BASE}/api/incidents/${id}`)).json();
  log('sent state:', sentState.status, sentState.pengiriman?.status, sentState.pengiriman?.pesanId);
  assert(sentState.status === 'terkirim', `status akhir=${sentState.status}`);
  await page.close();

  log('console errors:', errors.length, JSON.stringify(errors.slice(0, 10)));
  assert(errors.length === 0, `console error: ${JSON.stringify(errors.slice(0, 5))}`);
  const report = { base: BASE, incidentId: id, ok: true, ktpPreviewSrc: ktpSrc, mobileOverflow: mOverflow, desktopOverflow, mobileSetujuBox: box, status: sentState.status, messageId: sentState.pengiriman?.pesanId, errors };
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  log('VISUAL_REPORT=' + JSON.stringify(report));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
