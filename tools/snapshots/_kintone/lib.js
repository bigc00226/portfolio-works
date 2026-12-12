/*
 * Shared pieces of the kintone videos (kintone-*): the working folder next to the stand-in, the stand-in's server
 * (tools/kintone-local, started with `npm run kintone` as in the video, its clock set to the video's clock), and the
 * screens captured from headless Chrome (window.SITE_SNAPSHOT, played back by public/shared/kintone/kintone.js).
 *
 *   const KL = require('../_kintone/lib');
 *   KL.prepare(work)                       → npm install (once), ../kintone-local → tools/kintone-local
 *   const srv = await KL.server(run, { day })   srv.clock('11:31'), srv.mark(), srv.since(i), await srv.stop()
 *   const B = await KL.browser()           B.page, await B.snap(key), B.data()
 *   KL.env()                               the environment of the commands (no AI-agent variables: tools such as
 *                                          vitest print less when they find one — the video shows a person's terminal)
 */
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const lib = require('../../lib');

const ROOT = path.resolve(__dirname, '../../..');
const LOCAL = path.join(ROOT, 'tools', 'kintone-local');
const PORT = 4796;
const BASE = `http://localhost:${PORT}`;
const NPM = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[kintone]', ...a);

/** the environment of the video's commands: this machine's, without the variables of an AI coding agent */
function env(extra = {}) {
  const out = { ...process.env, FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false', ...extra };
  for (const k of Object.keys(out)) if (/^CLAUDE|^AI_AGENT$|^CLAUDECODE$/.test(k)) delete out[k];
  return out;
}

/** the working folder: dependencies installed once; the stand-in next to it (C:\dev\kintone-local in the video) */
function prepare(work) {
  fs.mkdirSync(work, { recursive: true });
  const link = path.join(path.dirname(work), 'kintone-local');
  if (!fs.existsSync(link)) execFileSync('cmd', ['/c', 'mklink', '/J', link, LOCAL]);
  if (!fs.existsSync(path.join(work, 'node_modules'))) {
    log('npm install', work);
    execFileSync(process.execPath, [NPM, 'install', '--no-audit', '--no-fund'], { cwd: work, stdio: 'inherit', env: env({ PUPPETEER_SKIP_DOWNLOAD: '1' }) });
    // @kintone/dts-gen formats its output with ESLint, whose resolver's native binding does not load on this machine:
    // its WebAssembly build (the package's own fallback) is added, outside package.json
    if (fs.existsSync(path.join(work, 'node_modules', 'unrs-resolver'))) {
      execFileSync(process.execPath, [NPM, 'i', '--no-save', '--force', '--no-audit', '--no-fund', '@unrs/resolver-binding-wasm32-wasi'], { cwd: work, stdio: 'inherit', env: env() });
    }
  }
  return link;
}

/** `npm run kintone` in the working folder: the stand-in's server, its lines kept for the video's second terminal */
async function server(run, o = {}) {
  const nowFile = path.join(run.WORK, '..', '.kintone-now');
  const day = o.day;
  const clock = (hhmm) => fs.writeFileSync(nowFile, `${day}T${hhmm.padStart(5, '0')}:00+09:00`);
  clock(o.at || '00:00');
  const p = spawn(process.execPath, [NPM, 'run', o.script || 'kintone'], { cwd: run.WORK, env: env({ KINTONE_LOCAL_NOW_FILE: nowFile }), windowsHide: true });
  let raw = '';
  const lines = [];
  const take = (d) => {
    raw += d;
    const parts = raw.split(/\r?\n/);
    raw = parts.pop();
    lines.push(...parts);
  };
  p.stdout.on('data', take);
  p.stderr.on('data', take);
  for (let i = 0; i < 100 && !lines.some((l) => l.includes('http://localhost:')); i++) await wait(100);
  await wait(300);
  log('server up', lines.length, 'lines');
  return {
    clock,
    lines,
    mark: () => lines.length,
    /** the lines since a mark, as terminal HTML (the run's paths shown as in the video) */
    since: (i, j) => run.toHtml(lines.slice(i, j).join('\n')),
    async stop() {
      try { execFileSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { /* already gone */ }
      await wait(300);
    },
  };
}

/* ------------------------------------------------------------------ the screens */
const LOGO = '../../shared/kintone/logo.svg';
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/src="\/k\/static\/logo\.svg"/g, `src="${LOGO}"`);
}
async function browser(o = {}) {
  const b = await lib.launch(['--lang=ja-JP']);
  const page = await b.newPage();
  await page.setViewport({ width: o.width || 1600, height: o.height || 790 });
  page.setDefaultTimeout(60000);
  const PAGES = {}, CSS = {}, TITLES = {}, URLS = {};
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  /** the page as it is now: its DOM (the inputs' values as attributes), its stylesheets, its title and address */
  async function snap(key) {
    await wait(150);
    const r = await page.evaluate(async () => {
      document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else if (i.type === 'checkbox' || i.type === 'radio') { if (i.checked) i.setAttribute('checked', ''); else i.removeAttribute('checked'); } else if (i.type !== 'hidden') i.setAttribute('value', i.value); });
      document.querySelectorAll('select').forEach((s) => [...s.options].forEach((x) => (x.selected ? x.setAttribute('selected', '') : x.removeAttribute('selected'))));
      const css = {};
      for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
        const href = l.getAttribute('href');
        css[href] = await fetch(href).then((x) => x.text());
      }
      return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.href };
    });
    Object.assign(CSS, r.css);
    PAGES[key] = { pc: clean(r.html) };
    TITLES[key] = r.title;
    URLS[key] = r.url;
    log('screen', key, r.url.replace(BASE, ''), r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
  }
  // the page's clock: the video's time (Date runs on from it), as the stand-in's clock is (KINTONE_LOCAL_NOW_FILE)
  let clockId = null;
  async function clock(iso) {
    if (clockId) await page.removeScriptToEvaluateOnNewDocument(clockId);
    ({ identifier: clockId } = await page.evaluateOnNewDocument((at) => {
      const Real = Date, start = Real.now(), offset = Real.parse(at) - start;
      class VideoDate extends Real {
        constructor(...a) { if (a.length) super(...a); else super(Real.now() + offset); }
        static now() { return Real.now() + offset; }
      }
      window.Date = VideoDate;
    }, iso));
  }
  const ready = () => page.waitForFunction(() => document.body && document.body.dataset.klReady === '1', { timeout: 20000 });
  return {
    page, snap, errors, ready, clock,
    async go(url) { await page.goto(BASE + url, { waitUntil: 'load' }); await ready(); await wait(200); },
    /** a field of the record screen: types into it, then leaves it (the change event) */
    async field(key, text) {
      const sel = `[data-key="${key}"]`;
      await page.click(sel, { clickCount: 3 });
      await page.keyboard.press('Backspace');
      if (text) await page.type(sel, text, { delay: 15 });
      await page.keyboard.press('Tab');
      await wait(400);
    },
    async select(key, value) { await page.select(`[data-key="${key}"]`, value); await wait(400); },
    async click(sel, o2 = {}) { await page.click(sel); await wait(o2.wait || 600); if (o2.ready) await ready(); },
    data: () => ({ url: BASE + '/k/', capturedAt: new Date().toISOString(), title: Object.values(TITLES)[0], favicon: null, titles: TITLES, urls: URLS, pages: PAGES, css: CSS }),
    close: () => b.close(),
  };
}

/** js/site-snapshot.js of a video */
function writeSnapshot(videoId, data) {
  const out = path.join(ROOT, 'public/videos', videoId, 'js', 'site-snapshot.js');
  const head = `/* Auto-generated by tools/snapshots/${videoId}/capture.js — the screens of the kintone stand-in (tools/kintone-local, a reconstructed look) with the video's customization running in them — do not edit by hand */\n`;
  fs.writeFileSync(out, `${head}window.SITE_SNAPSHOT = ${JSON.stringify(data)};\n`);
  log('wrote', path.relative(ROOT, out), Object.keys(data.pages).length, 'screens', `${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}

const AGENT_ENV = /^CLAUDE|^AI_AGENT$/;
module.exports = { ROOT, LOCAL, PORT, BASE, NPM, AGENT_ENV, env, prepare, server, browser, writeSnapshot, wait, log };
