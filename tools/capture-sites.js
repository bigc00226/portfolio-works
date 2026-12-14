/*
 * Captures the previews of the sites in content/sites.ts (the 一般 / デモ / ゲーム tabs).
 *   npm run capture                       all sites
 *   npm run capture -- pitch-lab-app      one site (several ids are fine)
 * Writes public/thumbs/sites/<id>-pc.webp    (1440×900 first view)
 *        public/thumbs/sites/<id>-full.webp  (whole page at 1440 wide, cut at MAX_FULL px — scrolled on hover on the list page)
 *        public/thumbs/sites/<id>-sp.webp    (390×844 smartphone first view, 2x)
 *        public/thumbs/sites/<id>-icon.*     (the site's favicon — shown in the mock address bar)
 * The games (url /games/<id>/index.html, pages of this site) are served from public/ on a local port for the capture.
 *        public/thumbs/sites/<id>-logo.svg   (only with `logoFrom`: the header's SVG mark — for sites whose favicon is a framework default)
 * and records the capture date and the icon / logo file names in generated/captures.json.
 * Needs Node 22.18+, Google Chrome and `npm install` in the project folder.
 */
const fs = require('fs');
const path = require('path');
const { PUBLIC, CHROME, sites, readGenerated, writeGenerated, puppeteer, only, wait, serve } = require('./lib');

const OUT = path.join(PUBLIC, 'thumbs', 'sites');
const MAX_FULL = 3600;
const SP_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

async function settle(page) {
  await page.evaluate(() => document.fonts && document.fonts.ready);
  // walk down the page once so lazy images and scroll-in animations are loaded, then go back to the top
  await page.evaluate(async () => {
    const step = innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    scrollTo(0, 0);
  });
  await wait(1800);
}

// a site that opens with a dialog over the page (an intro, a notice): press its button first (`dismiss`, a CSS selector).
// Only when it is there — a site may remember the choice, so the second page of the capture opens without it
async function dismiss(page, site) {
  if (!site.dismiss) return;
  await wait(800);
  const pressed = await page.evaluate((sel) => { const b = document.querySelector(sel); if (b) b.click(); return !!b; }, site.dismiss);
  if (pressed) await wait(700);
}

async function saveIcon(page, site) {
  const href = await page.evaluate(() => {
    const l = document.querySelector('link[rel="icon"][type="image/svg+xml"], link[rel="icon"][href*=".svg"]') || document.querySelector('link[rel~="icon"]');
    return l ? l.href : new URL('/favicon.ico', location.href).href;
  });
  const res = await fetch(href);
  if (!res.ok) return null;
  const type = res.headers.get('content-type') || '';
  const ext = type.includes('svg') ? 'svg' : type.includes('png') ? 'png' : 'ico';
  for (const f of fs.readdirSync(OUT)) if (f.startsWith(`${site.id}-icon.`)) fs.unlinkSync(path.join(OUT, f));
  const file = `${site.id}-icon.${ext}`;
  fs.writeFileSync(path.join(OUT, file), Buffer.from(await res.arrayBuffer()));
  return file;
}

// For sites whose favicon is the framework default (which would name the framework — the cards never show how a site is
// built): take the site's own mark (selector in `logoFrom`) as the card's icon.
//   an inline SVG  → thumbs/sites/<id>-logo.svg, on the site's background colour
//   an <img>       → thumbs/sites/<id>-logo.png, the picture fitted into a square on the site's background colour
//   any other box  → thumbs/sites/<id>-logo.png, the box as drawn (4× for sharpness), fitted into a square
async function saveLogo(page, site) {
  const kind = await page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.tagName.toLowerCase() : null; }, site.logoFrom);
  if (!kind) throw new Error(`no element for ${site.logoFrom}`);
  if (kind !== 'svg') return saveLogoPicture(page, site, kind);
  const m = await page.evaluate((sel) => {
    const svg = document.querySelector(sel);
    if (!svg) return null;
    const meta = document.querySelector('meta[name="theme-color"]');
    return { vb: svg.getAttribute('viewBox') || '0 0 24 24', inner: svg.innerHTML, bg: (meta && meta.content) || getComputedStyle(document.body).backgroundColor };
  }, site.logoFrom);
  if (!m) throw new Error(`no element for ${site.logoFrom}`);
  const file = `${site.id}-logo.svg`;
  fs.writeFileSync(path.join(OUT, file), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${m.bg}"/><svg x="9" y="9" width="46" height="46" viewBox="${m.vb}">${m.inner}</svg></svg>\n`);
  return file;
}

async function saveLogoPicture(page, site, kind) {
  const sharp = require('sharp');
  const info = await page.evaluate((sel) => {
    const e = document.querySelector(sel);
    const r = e.getBoundingClientRect();
    const meta = document.querySelector('meta[name="theme-color"]');
    let bg = (meta && meta.content) || getComputedStyle(document.body).backgroundColor;
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = getComputedStyle(document.documentElement).backgroundColor;
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#000000';
    return { src: e.currentSrc || e.src || '', rect: { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }, bg };
  }, site.logoFrom);
  let pic;
  if (kind === 'img' && info.src) {
    const res = await fetch(info.src);
    if (!res.ok) throw new Error(`logo ${info.src}: ${res.status}`);
    pic = Buffer.from(await res.arrayBuffer());
  } else {
    pic = await page.screenshot({ type: 'png', clip: { ...info.rect, scale: 4 }, omitBackground: true });
  }
  const meta = await sharp(pic).metadata();
  const square = Math.abs(meta.width / meta.height - 1) < 0.15;
  const file = `${site.id}-logo.png`;
  for (const f of fs.readdirSync(OUT)) if (f.startsWith(`${site.id}-logo.`)) fs.unlinkSync(path.join(OUT, f));
  const out = square
    ? sharp(pic).resize(128, 128, { fit: 'cover' })
    // (sharp flattens before it resizes, whatever the order of the calls: the padding gets the colour from resize itself)
    : sharp(pic).flatten({ background: info.bg }).resize(116, 116, { fit: 'contain', background: info.bg }).extend({ top: 6, bottom: 6, left: 6, right: 6, background: info.bg });
  await out.png().toFile(path.join(OUT, file));
  return file;
}

(async () => {
  const all = sites();
  const list = only(all);
  const captures = readGenerated('captures');
  fs.mkdirSync(OUT, { recursive: true });
  // the games (url /games/<id>/index.html) are pages of this site: served from public/ for the capture
  const local = list.some((s) => s.url.startsWith('/')) ? await serve() : null;
  const target = (s) => (s.url.startsWith('/') ? local.origin + s.url : s.url);
  // a game redraws its canvas every frame, so the network never looks idle to Chrome: wait for 'load' (settle() waits after it)
  const until = (s) => (s.url.startsWith('/') ? 'load' : 'networkidle2');
  const browser = await puppeteer().launch({ executablePath: CHROME, headless: 'new', args: ['--hide-scrollbars', '--lang=ja-JP'] });
  for (const s of list) {
    const prev = captures[s.id] || {};
    // PC: first view + the whole page
    const pc = await browser.newPage();
    await pc.setExtraHTTPHeaders({ 'Accept-Language': 'ja-JP,ja;q=0.9' });
    await pc.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await pc.goto(target(s), { waitUntil: until(s), timeout: 90000 });
    await dismiss(pc, s);
    await settle(pc);
    await pc.screenshot({ path: path.join(OUT, `${s.id}-pc.webp`), type: 'webp', quality: 82 });
    const h = await pc.evaluate(() => document.documentElement.scrollHeight);
    await pc.screenshot({ path: path.join(OUT, `${s.id}-full.webp`), type: 'webp', quality: 76, clip: { x: 0, y: 0, width: 1440, height: Math.min(h, MAX_FULL) }, captureBeyondViewport: true });
    const icon = (await saveIcon(pc, s).catch(() => null)) || prev.icon || null;
    let logo = null;
    if (s.logoFrom) logo = await saveLogo(pc, s).catch((e) => { console.log(`  ${s.id}: logo failed (${e.message})`); return prev.logo || null; });
    await pc.close();

    // smartphone: first view
    const sp = await browser.newPage();
    await sp.setUserAgent(SP_UA);
    await sp.setExtraHTTPHeaders({ 'Accept-Language': 'ja-JP,ja;q=0.9' });
    await sp.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await sp.goto(target(s), { waitUntil: until(s), timeout: 90000 });
    await dismiss(sp, s);
    await settle(sp);
    await sp.screenshot({ path: path.join(OUT, `${s.id}-sp.webp`), type: 'webp', quality: 80 });
    await sp.close();

    captures[s.id] = Object.assign({ date: new Date().toLocaleDateString('sv-SE'), icon }, logo ? { logo } : {});
    console.log(`${s.id} (${s.registry}): page ${h}px${h > MAX_FULL ? ` (cut at ${MAX_FULL})` : ''}, icon ${icon || '—'}${logo ? `, logo ${logo}` : ''}`);
  }
  await browser.close();
  if (local) await local.close();
  // keep only sites that are still in a registry, in registry order
  const out = {};
  for (const s of all) if (captures[s.id]) out[s.id] = captures[s.id];
  console.log('wrote', writeGenerated('captures', out));
})().catch((e) => { console.error(e); process.exit(1); });
