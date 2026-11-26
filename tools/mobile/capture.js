/*
 * Real app screens for the mobile-app videos, captured from the app itself: the app's own React Native (Expo) code
 * rendered with react-native-web in headless Chrome at the phone's size, and any web screen next to it (an admin page,
 * a store board…). Each screen is kept as DOM + CSS — the same serializer as the WordPress / EC-CUBE screens
 * (tools/wp/playground.js serializeInPage) — and shown in the video by public/shared/mobile/mobile.js (Mobile.Snap,
 * inside Mobile.Phone's emulator frame or a browser page).
 *
 * The app is built and served by the video's own harness in its working folder (movie-work/<id>/: esbuild-wasm with
 * react-native → react-native-web; nothing is installed into this project). A capture script
 * (tools/snapshots/<id>/capture.mjs) then does:
 *
 *   const MC = require('../../mobile/capture');
 *   const cap = await MC.start({ id: 'app-takeout-order', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app' });
 *   const app = await cap.page({ width: 412, height: 859, now: '2026-11-02T16:34:00+09:00' });   // phone-sized tab
 *   await app.goto('http://localhost:3712/app/index.html');
 *   await cap.tap(app, 'カートを見る');                    // the element showing this text (or a CSS selector) — a real click
 *   await cap.capture(app, 'cart');                        // → window.APP_SNAPSHOT.pages.cart
 *   await cap.capture(app, 'pickup', { inputs: [['input[inputmode="tel"]', 'phone']] });   // boxes the video types into
 *   cap.setNow(app, '2026-11-02T16:41:00+09:00');           // the page's clock (Date) for what comes next
 *   await cap.finish();     // downloads the images, writes public/videos/<id>/js/<file> + <assets>/, closes Chrome
 *   // then: npm run webp -- <id>
 *
 * Options of start():
 *   id      the video folder (public/videos/<id>)
 *   global  the window global the snapshot file sets (APP_SNAPSHOT, BOARD_SNAPSHOT …);  file: js/<file>
 *   assets  folder inside the video for the downloaded images (default assets/app)
 *   shots   folder for a PNG of every captured screen (to compare with the video)
 *   remote  true: also download images from other hosts (default: only the app's own; web fonts stay remote)
 * Options of page(): width, height (CSS px), now (ISO time: the page's Date starts there and runs on), dpr, ua, mobile.
 *
 * What is kept and what is changed (say so in docs/videos/<id>.md):
 *   kept      the screen's DOM after the app's own code rendered it (react-native-web), its stylesheets (the atomic CSS
 *             react-native-web generates — a later capture of the same page holds all earlier rules, so the earlier
 *             versions are replaced by the last one), the images the screen shows, the scroll positions
 *   removed   scripts
 *   changed   the image addresses → files in the video folder; text boxes listed in `inputs` → look-alike boxes with
 *             the input's own computed style (the video draws the typing); `url` → what the capture script passes
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { serializeInPage } = require('../wp/playground');

const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toLocaleTimeString('sv-SE')}]`, ...a);

/** a fake clock for the page: Date starts at `now` and runs on (window.__setNow(iso) moves it) */
function fakeClock(iso) {
  const RealDate = Date;
  let offset = RealDate.parse(iso) - RealDate.now();
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset); }
    static now() { return RealDate.now() + offset; }
  }
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;
  window.Date = FakeDate;
  window.__setNow = (t) => { offset = RealDate.parse(t) - RealDate.now(); };
}

async function start(o) {
  const DIR = path.join(process.env.VIDEO_ROOT ? path.resolve(process.env.VIDEO_ROOT) : path.join(ROOT, 'public/videos'), o.id);
  if (!fs.existsSync(DIR)) throw new Error('no video folder: ' + DIR);
  const ASSETS = o.assets || 'assets/app';
  const GLOBAL = o.global || 'APP_SNAPSHOT';
  const FILE = o.file || 'app-snapshot.js';
  const SNAP = { pages: {}, css: {} };
  const SHEETS = {};
  const SESSIONS = {};          // page session → sheet keys captured in it (react-native-web's sheet only grows)
  const ASSET_URLS = new Set();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000, args: ['--lang=ja-JP', '--hide-scrollbars'] });
  let sessions = 0;

  const cap = {
    browser, dir: DIR, data: {},
    /** a new tab sized like the phone (or the browser window of the video); its Date starts at o.now */
    async page(po = {}) {
      const page = await browser.newPage();
      page._session = 's' + ++sessions;
      await page.setViewport({ width: po.width || 412, height: po.height || 859, deviceScaleFactor: po.dpr || 1, isMobile: !!po.mobile, hasTouch: !!po.mobile });
      if (po.ua) await page.setUserAgent(po.ua);
      await page.emulateTimezone(po.tz || 'Asia/Tokyo');
      if (po.now) await page.evaluateOnNewDocument(fakeClock, po.now);
      page.on('pageerror', (e) => log('pageerror', e.message.slice(0, 200)));
      page._console = [];
      page.on('console', (m) => page._console.push(m.text()));
      return page;
    },
    setNow(page, iso) { return page.evaluate((t) => window.__setNow && window.__setNow(t), iso); },
    /** the element showing `what` (text, innermost match) or matching a CSS selector ('css:…') */
    async find(page, what, o2 = {}) {
      const h = await page.evaluateHandle((w, nth) => {
        if (w.startsWith('css:')) return document.querySelectorAll(w.slice(4))[nth || 0] || null;
        const all = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent !== null && e.textContent.trim() === w);
        const own = all.filter((e) => ![...e.children].some((c) => c.textContent.trim() === w));
        const hit = own[nth || 0];
        // the pressable around it (react-native-web: a div with tabindex / role=button)
        return hit ? hit.closest('[tabindex], [role="button"], button, a, label') || hit : null;
      }, what, o2.nth || 0);
      const el = h.asElement();
      if (!el) throw new Error('not found on the page: ' + what);
      return el;
    },
    /** a real click on it (react-native-web's Pressable gets the pointer events) */
    async tap(page, what, o2 = {}) {
      const el = await cap.find(page, what, o2);
      await el.click();
      await wait(o2.after != null ? o2.after : 450);
      return el;
    },
    /** scrolls the scroll box that contains `what` (or the first scroll box) to y */
    async scroll(page, y, what) {
      await page.evaluate((y2, w) => {
        const boxes = [...document.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight; });
        const box = w ? boxes.find((b) => b.textContent.includes(w)) : boxes[0];
        if (box) box.scrollTop = y2;
      }, y, what || null);
      await wait(300);
    },
    /** captures the page as `key` (co.inputs: [[selector, key], …]; co.url / co.title: what the video shows) */
    async capture(page, key, co = {}) {
      await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
      await wait(co.settle || 350);
      const r = await page.evaluate(serializeInPage, { inputs: co.inputs || [] });
      const vp = page.viewport();
      SNAP.pages[key] = { title: co.title || r.title, url: co.url || r.url, w: vp.width, h: vp.height, scroll: r.scroll, html: r.html, frames: r.frames, session: page._session };
      for (const [k, s] of Object.entries(r.sheets)) { SHEETS[k] = s; (SESSIONS[page._session] = SESSIONS[page._session] || []).push(k); }
      r.assets.forEach((a) => ASSET_URLS.add(a));
      log(`captured ${key} (${vp.width}×${vp.height}) — ${(r.html.length / 1024).toFixed(0)} KB`);
      if (o.shots) { fs.mkdirSync(o.shots, { recursive: true }); await page.screenshot({ path: path.join(o.shots, `${o.id}-${key}.png`) }); }
      return SNAP.pages[key];
    },

    /** downloads the images, merges the growing stylesheets, writes js/<file>, closes Chrome */
    async finish() {
      // react-native-web inserts rules into one sheet and never removes them: within a page session a later capture's
      // sheet holds every rule of an earlier one, so the earlier versions point at the last one
      const replace = {};
      for (const keys of Object.values(SESSIONS)) {
        const uniq = [...new Set(keys)];
        for (const a of uniq) {
          const la = new Set(SHEETS[a].text.split('\n'));
          const sup = uniq.filter((b) => b !== a && SHEETS[b].base === SHEETS[a].base && SHEETS[b].text.length > SHEETS[a].text.length)
            .find((b) => { const lb = new Set(SHEETS[b].text.split('\n')); return [...la].every((l) => lb.has(l)); });
          if (sup) replace[a] = sup;
        }
      }
      const final = (k) => { let x = k; for (let i = 0; i < 50 && replace[x]; i++) x = replace[x]; return x; };
      for (const p of Object.values(SNAP.pages)) {
        p.html = p.html.replace(/<link data-demo-css="([0-9a-f]+)"/g, (m, k) => `<link data-demo-css="${final(k)}"`);
        delete p.session;
      }
      const used = new Set(Object.values(SNAP.pages).flatMap((p) => [...p.html.matchAll(/data-demo-css="([0-9a-f]+)"/g)].map((m) => m[1])));
      // images: the app's own (and, with o.remote, other hosts'); web fonts stay where they are
      const localOf = new Map();
      const want = [...ASSET_URLS].filter((u) => /^https?:/.test(u) && (o.remote || /^http:\/\/(localhost|127\.0\.0\.1)/.test(u)));
      fs.rmSync(path.join(DIR, ASSETS), { recursive: true, force: true });
      let ok = 0;
      for (const u of want) {
        try {
          const res = await fetch(u);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const buf = Buffer.from(await res.arrayBuffer());
          let name = path.basename(new URL(u).pathname).replace(/[^\w.@-]/g, '_') || 'file';
          if ([...localOf.values()].includes(`${ASSETS}/${name}`)) name = crypto.createHash('sha1').update(u).digest('hex').slice(0, 8) + '-' + name;
          const f = path.join(DIR, ASSETS, name);
          fs.mkdirSync(path.dirname(f), { recursive: true });
          fs.writeFileSync(f, buf);
          localOf.set(u, `${ASSETS}/${name}`);
          ok++;
        } catch (e) { log('asset failed', u, e.message); }
      }
      const fix = (h) => { let s = h; for (const [u, lp] of [...localOf].sort((a, b) => b[0].length - a[0].length)) s = s.split(u).join(lp); return s; };
      for (const k of used) SNAP.css[k] = fix(SHEETS[k].text);
      for (const p of Object.values(SNAP.pages)) p.html = fix(p.html);
      log(`assets: ${ok} saved; stylesheets: ${used.size} (${Object.keys(SHEETS).length - used.size} merged into later captures)`);
      await browser.close();
      const out = { capturedAt: new Date().toISOString().slice(0, 10), source: o.source || 'react-native-web render of the app (tools/mobile/capture.js)', data: cap.data, css: SNAP.css, pages: SNAP.pages };
      const file = path.join(DIR, 'js', FILE);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `/* real app screens (tools/mobile/capture.js, captured ${out.capturedAt}) — generated, do not edit */\nwindow.${GLOBAL} = ` + JSON.stringify(out) + ';\n');
      log('wrote', path.relative(ROOT, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', `— now: npm run webp -- ${o.id}`);
      return out;
    },
  };
  return cap;
}

module.exports = { start, log, wait, fakeClock };
