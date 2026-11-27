/*
 * Real app screens as SCREENSHOTS, for apps that draw on a canvas and cannot be captured as DOM (Flutter web; also any
 * other web build that draws its own pixels: Compose for Web/Wasm …). The app's own web build runs in headless Chrome at
 * the phone's size (an Android phone's user agent and touch, so Flutter takes its Android look); the capture script taps
 * and types for real (Chrome's touch and key events at the widgets' positions) and saves one screenshot per state, with
 * the tap regions read from the app's semantics tree (Flutter web's flt-semantics nodes: label, identifier, rect).
 * The video shows them with public/shared/mobile/mobile.js (image screens: Mobile.Phone / Mobile.Snap — see its header).
 * The DOM-capture sibling for react-native-web / Ionic / Capacitor … is tools/mobile/capture.js.
 *
 *   const MI = require('../../mobile/capture-image');
 *   const web = await MI.serve('C:/…/movie-work/<id>/<app>/build/web', 4770);     // static server for the build
 *   const cap = await MI.start({ id: 'app-farm-diary', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app' });
 *   const app = await cap.page({ width: 412, height: 859, now: '2026-11-08T07:40:00+09:00' });   // the page's Date
 *   await cap.open(app, 'http://localhost:4770/');   // waits for Flutter's first frame, turns its semantics tree on
 *   await cap.tap(app, '作業を記録');                  // a widget by its semantics label (exact text or RegExp),
 *                                                      // { id: 'save' } (Semantics(identifier: 'save')) or { x, y }
 *   await cap.type(app, '希釈倍数', '1000');           // taps the field, types (key events; Japanese by insertText)
 *   await cap.shot(app, 'home');                       // → pages.home = { img, w, h, regions, … }
 *   await cap.shot(app, 'form', { inputs: { qty: { at: '希釈倍数', pad: [16, 16], font: '16px Roboto' } } });
 *   await cap.shot(app, 'list', { long: { height: 1500, fixed: [120, 80] } });   // a long screenshot (taller viewport)
 *   console.log(await cap.labels(app));               // what the semantics tree has (to pick names)
 *   await cap.finish();    // writes public/videos/<id>/js/<file> + <assets>/<key>.png, closes Chrome
 *   web.close();           // then: npm run webp -- <id>
 *
 * Options of start(): id, global (window global), file (js/<file>), assets (folder in the video), dpr (screenshot scale,
 *   default 2), shots (a folder for a copy of every screenshot), source (text for the file's header).
 * Options of page(): width, height (CSS px), now (ISO: the page's Date starts there and runs on; cap.setNow moves it),
 *   tz (default Asia/Tokyo), ua (default an Android Chrome), mobile (default true: touch events, no hover).
 * Regions: every semantics node with a label or an identifier, by identifier, else by label ('label#2' for the 2nd
 *   node with the same label), clipped to the screen; o.regions in shot() = a list of names/labels keeps only those.
 * Typing (Flutter web 3.50, semantics on, Android user agent): the keys always reach the field's DOM <input>, but in some
 *   runs Flutter's text-input connection did not read them (the app never saw the text; tapping the field again reset it).
 *   type() waits for the field's own input and logs a key that changed nothing, but cannot see what the app did — check
 *   the app's reaction (a label that must appear: cap.labels) and prefer taps (app-farm-diary uses quick-pick chips).
 * What the screenshot is: the app's own pixels, as Chrome drew them (no DOM, no CSS). Flutter's semantics nodes are
 *   invisible and change nothing in the picture. Say in docs/videos/<id>.md that the screens are screenshots of the
 *   web build, and what is reconstructed around them (the emulator's frame, the OS parts, typing drawn over a field).
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { fakeClock, log, wait } = require('./capture');

const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.otf': 'font/otf',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.frag': 'application/octet-stream', '.map': 'application/json' };
/** a static server for a web build (index.html for /); o.headers: extra response headers (e.g. COOP/COEP) */
function serve(dir, port, o = {}) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', ...(o.headers || {}) });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => srv.listen(port, '127.0.0.1', () => resolve(srv)));
}

/** in the page: the semantics nodes with a label or identifier → [{ id, label, role, tap, r: [x, y, w, h] }] */
function readSemantics() {
  const vw = innerWidth, vh = innerHeight;
  const own = (e) => {
    const a = e.getAttribute('aria-label');
    if (a) return a.trim();
    return [...e.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && !/^FLT-SEMANTICS/.test(n.tagName))).map((n) => n.textContent).join('').trim();
  };
  const out = [];
  for (const e of document.querySelectorAll('flt-semantics')) {
    const id = e.getAttribute('flt-semantics-identifier') || '';
    const input = e.querySelector(':scope > input, :scope > textarea');
    const label = own(e) || (input ? (input.getAttribute('aria-label') || input.placeholder || '').trim() : '');
    if (!id && !label) continue;
    const b = e.getBoundingClientRect();
    const x0 = Math.max(0, b.left), y0 = Math.max(0, b.top), x1 = Math.min(vw, b.right), y1 = Math.min(vh, b.bottom);
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const role = e.getAttribute('role') || (input ? 'textbox' : '');
    const tap = e.hasAttribute('flt-tappable') || !!input || /^(button|link|checkbox|radio|switch|tab|menuitem|option|slider)$/.test(role);
    out.push({ id, label, role, tap, value: input ? input.value : (e.getAttribute('aria-valuenow') || ''), r: [x0, y0, x1 - x0, y1 - y0].map((n) => Math.round(n * 10) / 10) });
  }
  return out;
}

async function start(o) {
  const DIR = path.join(process.env.VIDEO_ROOT ? path.resolve(process.env.VIDEO_ROOT) : path.join(ROOT, 'public/videos'), o.id);
  if (!fs.existsSync(DIR)) throw new Error('no video folder: ' + DIR);
  const ASSETS = o.assets || 'assets/app';
  const GLOBAL = o.global || 'APP_SNAPSHOT';
  const FILE = o.file || 'app-snapshot.js';
  const DPR = o.dpr || 2;
  const PAGES = {};
  fs.rmSync(path.join(DIR, ASSETS), { recursive: true, force: true });
  fs.mkdirSync(path.join(DIR, ASSETS), { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000,
    args: ['--lang=ja-JP', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  /** waits until two quick low-resolution screenshots in a row are the same (animations, late fonts, ripples) */
  async function stable(page, o2 = {}) {
    const vp = page.viewport();
    let prev = '', same = 0;
    for (let i = 0; i < (o2.tries || 24); i++) {
      await wait(o2.every || 220);
      const s = await page.screenshot({ type: 'jpeg', quality: 50, encoding: 'base64', clip: { x: 0, y: 0, width: vp.width, height: vp.height, scale: 0.3 } });
      if (s === prev) { if (++same >= (o2.need || 2)) return true; } else same = 0;
      prev = s;
    }
    return false;
  }
  async function idle(page) { try { await page.waitForNetworkIdle({ idleTime: 400, timeout: 8000 }); } catch (e) { /* busy: go on */ } }
  const semantics = (page) => page.evaluate(readSemantics);

  const cap = {
    browser, dir: DIR, data: {}, pages: PAGES, serve,
    /** a new tab sized like the phone; Android user agent + touch by default; its Date starts at o.now */
    async page(po = {}) {
      const page = await browser.newPage();
      const mobile = po.mobile !== false;
      await page.setViewport({ width: po.width || 412, height: po.height || 859, deviceScaleFactor: po.dpr || DPR, isMobile: mobile, hasTouch: mobile });
      await page.setUserAgent(po.ua || (mobile ? ANDROID_UA : (await browser.userAgent()).replace('HeadlessChrome', 'Chrome')));
      await page.emulateTimezone(po.tz || 'Asia/Tokyo');
      if (po.now) await page.evaluateOnNewDocument(fakeClock, po.now);
      page._console = [];
      page.on('console', (m) => page._console.push(m.text()));
      page.on('pageerror', (e) => log('pageerror', e.message.slice(0, 200)));
      return page;
    },
    setNow(page, iso) { return page.evaluate((t) => window.__setNow && window.__setNow(t), iso); },
    /** opens the app; waits for Flutter's first frame (o.ready: a CSS selector instead); turns the semantics tree on */
    async open(page, url, o2 = {}) {
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 180000 });
      await page.waitForSelector(o2.ready || 'flutter-view, flt-glass-pane', { timeout: 120000 });
      if (o2.semantics !== false) await cap.enableSemantics(page);
      await idle(page);
      await stable(page, { tries: 40 });
    },
    /** Flutter web: a click in the middle of its accessibility placeholder (as TalkBack / VoiceOver do) → semantics on */
    async enableSemantics(page) {
      for (let i = 0; i < 30; i++) {
        const n = await page.evaluate(() => {
          if (document.querySelector('flt-semantics')) return -1;
          const ph = [...document.querySelectorAll('flt-semantics-placeholder')];
          for (const p of ph) {
            const r = p.getBoundingClientRect();
            p.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
          }
          return ph.length;
        });
        if (n === -1) return true;
        await wait(300);
      }
      log('semantics: no flt-semantics nodes (regions will be empty — use { x, y } taps)');
      return false;
    },
    /** the semantics nodes on the screen now (to choose labels / identifiers) */
    labels(page) { return semantics(page); },
    /** a widget: { id } | { x, y } | label (exact) | RegExp (o.nth: which match) → { x, y, r, label } */
    async locate(page, what, o2 = {}) {
      if (what && typeof what === 'object' && !(what instanceof RegExp) && what.x != null) return { x: what.x, y: what.y, r: [what.x - 14, what.y - 14, 28, 28], label: '' };
      for (let i = 0; i < (o2.tries || 20); i++) {
        const nodes = await semantics(page);
        const hits = nodes.filter((n) => (what && what.id ? n.id === what.id : what instanceof RegExp ? what.test(n.label) : n.label === what));
        const pick = o2.tap === false ? hits : hits.filter((n) => n.tap).concat(hits.filter((n) => !n.tap));
        const n = pick[o2.nth || 0];
        if (n) return { x: n.r[0] + n.r[2] * (o2.ax != null ? o2.ax : 0.5), y: n.r[1] + n.r[3] * (o2.ay != null ? o2.ay : 0.5), r: n.r, label: n.label, id: n.id };
        await wait(250);
      }
      throw new Error('not on the screen: ' + (what instanceof RegExp ? what : JSON.stringify(what)));
    },
    /** a real tap (touch; o.mouse: a click) at the widget's centre (o.ax / o.ay: elsewhere in it); waits until the screen is still */
    async tap(page, what, o2 = {}) {
      const at = await cap.locate(page, what, o2);
      if (o2.mouse || !page.viewport().hasTouch) await page.mouse.click(at.x, at.y); else await page.touchscreen.tap(at.x, at.y);
      await wait(o2.after != null ? o2.after : 500);
      await idle(page);
      await stable(page);
      return at;
    },
    /** a real swipe: from (x, y) by dy (negative: the content moves up = scrolls down), touch */
    async swipe(page, x, y, dy, o2 = {}) {
      const steps = o2.steps || 12;
      await page.touchscreen.touchStart(x, y);
      for (let i = 1; i <= steps; i++) { await page.touchscreen.touchMove(x, y + (dy * i) / steps); await wait(16); }
      await page.touchscreen.touchEnd();
      await wait(o2.after != null ? o2.after : 600);
      await stable(page);
    },
    /** taps the field (by label / { id } / { x, y }) and types `text` (o.clear: select all and delete first) */
    async type(page, what, text, o2 = {}) {
      if (what != null) await cap.tap(page, what, { after: 400, ...o2 });
      // the tap gives the field's own DOM input the focus (Flutter: the semantics node's <input>); never focus it by hand
      // — Flutter then keeps a second, detached input and the keys go nowhere
      // (only the semantics node's own input counts: Flutter's hidden autofill <form> input may hold the focus for a
      // moment, and keys typed there never reach the app → o2.field: the label to tap again)
      const value = () => page.evaluate(() => {
        const a = document.activeElement;
        return a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.closest('flt-semantics, flt-text-editing-host') && !a.closest('form') ? a.value : null;
      });
      for (let round = 0; round < 3; round++) {
        for (let i = 0; i < 30 && (await value()) === null; i++) await wait(100);
        if ((await value()) !== null || !o2.field) break;
        log(`type: the field's input has no focus — tapping "${o2.field}" again`);
        await cap.tap(page, o2.field, { after: 600 });
      }
      if ((await value()) === null) log('type: no text field has the focus — tap it first');
      if (o2.clear) { await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace'); }
      for (const ch of String(text)) {
        const before = await value();
        if (/^[\x20-\x7e]$/.test(ch)) await page.keyboard.type(ch); else await page.keyboard.sendCharacter(ch);
        let now = before;
        for (let i = 0; i < 20 && now === before; i++) { await wait(50); now = await value(); }
        if (now === before) log(`type: "${ch}" did not reach the field`);
        await wait(o2.delay || 40);
      }
      await wait(o2.after != null ? o2.after : 400);
      await stable(page);
    },
    /** screenshot of the screen now → pages[key] (o.long: { height, fixed: [top, bottom] } a taller viewport;
     *  o.regions: names/labels to keep; o.inputs: { name: { at: label | r: [x, y, w, h], font, color, bg, pad, align } }) */
    async shot(page, key, o2 = {}) {
      const vp = page.viewport();
      let ih = vp.height;
      if (o2.long) {
        ih = o2.long.height;
        await page.setViewport({ ...vp, height: ih });
        await wait(600);
        await stable(page, { tries: 30 });
      }
      const nodes = await semantics(page);
      const file = `${ASSETS}/${key}.png`;
      await page.screenshot({ path: path.join(DIR, file), type: 'png' });
      if (o.shots) { fs.mkdirSync(o.shots, { recursive: true }); fs.copyFileSync(path.join(DIR, file), path.join(o.shots, `${o.id}-${key}.png`)); }
      if (o2.long) { await page.setViewport(vp); await wait(600); await stable(page, { tries: 30 }); }
      const regions = {};
      const seen = {};
      for (const n of nodes) {
        let name = n.id || n.label;
        seen[name] = (seen[name] || 0) + 1;
        if (seen[name] > 1) name += '#' + seen[name];
        if (o2.regions && !o2.regions.includes(name) && !o2.regions.includes(n.label)) continue;
        regions[name] = { r: n.r, label: n.label, ...(n.tap ? {} : { info: true }) };
      }
      const inputs = {};
      for (const [name, f] of Object.entries(o2.inputs || {})) {
        const r = f.r || (Object.values(regions).find((g) => g.label === f.at) || regions[f.at] || {}).r;
        if (!r) throw new Error(`shot ${key}: no region for input ${name} (${f.at})`);
        const { at, ...rest } = f;
        inputs[name] = { ...rest, r: f.inset ? [r[0] + f.inset[0], r[1] + f.inset[1], r[2] - f.inset[0] - f.inset[2], r[3] - f.inset[1] - f.inset[3]] : r };
      }
      // the colours at the screenshot's top and bottom edge: the video gives the status bar / navigation bar the same
      const sharp = require(path.join(ROOT, 'node_modules/sharp'));
      const meta = await sharp(path.join(DIR, file)).metadata();
      const px = async (y) => { const b = await sharp(path.join(DIR, file)).extract({ left: 3, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer(); return '#' + [...b].map((v) => v.toString(16).padStart(2, '0')).join(''); };
      const edges = { top: await px(1), bottom: await px(meta.height - 2) };
      PAGES[key] = { title: o2.title || (await page.title()), url: o2.url || page.url(), w: vp.width, h: vp.height, img: file, regions, edges,
        ...(Object.keys(inputs).length ? { inputs } : {}), ...(o2.long ? { ih, fixed: o2.long.fixed || [0, 0], ...(o2.long.at ? { at: o2.long.at } : {}) } : {}) };
      log(`shot ${key} (${vp.width}×${ih}, ${Object.keys(regions).length} regions)`);
      return PAGES[key];
    },
    /** writes js/<file> (window.<global>), closes Chrome */
    async finish() {
      await browser.close();
      const out = { capturedAt: new Date().toISOString().slice(0, 10), source: o.source || 'screenshots of the app\'s web build (tools/mobile/capture-image.js)', data: cap.data, css: {}, pages: PAGES };
      const file = path.join(DIR, 'js', FILE);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `/* real app screens (screenshots: tools/mobile/capture-image.js, captured ${out.capturedAt}) — generated, do not edit */\nwindow.${GLOBAL} = ` + JSON.stringify(out) + ';\n');
      log('wrote', path.relative(ROOT, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', `— now: npm run webp -- ${o.id}`);
      return out;
    },
  };
  return cap;
}

module.exports = { start, serve, readSemantics, ANDROID_UA, log, wait };
