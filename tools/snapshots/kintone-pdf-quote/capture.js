/*
 * The REAL runs of the kintone-pdf-quote video (a self-developed customization with fictional data): the anken-customize
 * project of the kintone-customize video with the quote PDF added (project/ at each stage of the video, stages.js),
 * through npm as typed in the video — the seed, vitest, esbuild and cli-kintone `customize apply` — against the kintone
 * stand-in tools/kintone-local (started with `npm run kintone`, as in the video), and its screens in headless Chrome
 * with the customization running in them: the 「見積書を作る」 button makes the PDF in the page (pdf-lib, the font
 * fetched from jsDelivr with its SRI hash), uploads it, updates the record and opens it in a new tab — the tab is
 * Chrome's own PDF viewer, captured as an image (assets/pdf/*.webp); the whole page (the viewer's 「ページに合わせる」)
 * and page 2 of a two-page quote are the same file (the stand-in's copy of the attachment) opened at #view=Fit / #page=2.
 *
 *   node tools/snapshots/kintone-pdf-quote/capture.js [working folder]
 *
 * The working folder (default movie-work/kintone-pdf-quote/anken-customize) is shown as C:\dev\anken-customize, the
 * stand-in as C:\dev\kintone-local. The clock of the stand-in and of the page is the video's (2026-11-14 JST); the
 * times vitest ("Start at") and cli-kintone ([…Z] INFO) print are moved to the video's clock as well.
 * Writes public/videos/kintone-pdf-quote/js/runs.js (+ the server's lines, the PDFs' facts in meta.pdf),
 * js/site-snapshot.js (the screens) and assets/pdf/*.webp.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const L = require('../_data/lib');
const KL = require('../_kintone/lib');
const ST = require('./stages');

const ID = 'kintone-pdf-quote';
const DAY = '2026-11-14';
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/kintone-pdf-quote/anken-customize');
const LINK = path.join(path.dirname(WORK), 'kintone-local');
const PDF_DIR = path.join(KL.ROOT, 'public/videos', ID, 'assets/pdf');
const run = L.runner({
  work: WORK, shown: 'C:\\dev\\anken-customize', env: {}, dropEnv: KL.AGENT_ENV,
  paths: [[LINK, 'C:\\dev\\kintone-local'], [KL.LOCAL, 'C:\\dev\\kintone-local'], [LINK.replace(/\\/g, '/'), 'C:/dev/kintone-local']],
});
const NPM = KL.NPM;
const ENV = { FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false' };
const wait = KL.wait;

/** the times a tool prints, on the video's clock: the first one at hh:mm, the rest as far after it as they really were */
function onClock(key, hhmm) {
  const r = run.RUNS[key];
  const at = new Date(`${DAY}T${hhmm.padStart(5, '0')}:00+09:00`).getTime();
  const iso = /\[(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\]/;
  const first = r.html.map((l) => l.match(iso)).find(Boolean);
  const t0 = first ? Date.parse(first[1]) : null;
  r.html = r.html.map((l) => l
    .replace(/\[(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\]/g, (m, s) => `[${new Date(at + (Date.parse(s) - t0)).toISOString()}]`)
    .replace(/(Start at\s*(?:<\/span>)?\s*)\d\d:\d\d:(\d\d)/, (m, pre, sec) => `${pre}${hhmm.padStart(5, '0')}:${sec}`));
}
let srv = { clock() {} };
const npm = async (key, hhmm, args, ok = true) => {
  srv.clock(hhmm);
  const r = await run.cmd(key, hhmm, process.execPath, [NPM, ...args], { ok, env: ENV });
  onClock(key, hhmm);
  return r;
};

/* ------------------------------------------------------------------ the quote button and the PDF tab */
const PDFS = {};
async function webp(png, key) {
  const out = path.join(PDF_DIR, `${key}.webp`);
  await sharp(png).webp({ quality: 88 }).toFile(out);
  fs.rmSync(png);
  return `assets/pdf/${key}.webp`;
}
/** the PDF viewer's page at `url` (a new tab), as an image */
async function viewer(B, page, key) {
  await page.setViewport({ width: 1600, height: 790 });
  await wait(4000);
  const png = path.join(PDF_DIR, `${key}.png`);
  await page.screenshot({ path: png });
  return webp(png, key);
}
/**
 * 「見積書を作る」 on the record screen: the new tab (Chrome's PDF viewer on the blob: URL the code opened) as an image,
 * then the record screen again after the code's location.reload() — `after` is its screen
 */
async function makeQuote(B, key, after, o = {}) {
  await B.page.evaluate(() => { window.__beforeQuote = true; });
  const popup = new Promise((res) => B.page.once('popup', res));
  await B.page.click('.quote-pdf');
  const tab = await Promise.race([popup, wait(30000).then(() => { throw new Error(`${key}: no new tab`); })]);
  await tab.waitForFunction(() => location.href.startsWith('blob:'), { timeout: 60000, polling: 200 });
  const url = tab.url();
  const img = await viewer(B, tab, key);
  await tab.close();
  await B.page.bringToFront();
  await B.page.waitForFunction(() => !window.__beforeQuote && document.body && document.body.dataset.klReady === '1', { timeout: 30000, polling: 200 });
  await wait(600);
  await B.snap(after);
  // the file the code attached (the newest 見積書_… of the record), as the stand-in keeps it
  const links = await B.page.$$eval('.kl-file', (a) => a.map((x) => ({ name: x.textContent, href: x.getAttribute('href') })));
  const file = links.filter((l) => l.name.startsWith('見積書_')).pop();
  const fileKey = new URL(file.href, KL.BASE).searchParams.get('fileKey');
  const bytes = Buffer.from(await (await fetch(`${KL.BASE}/k/local/file/${encodeURIComponent(fileKey)}/x.pdf`)).arrayBuffer());
  const { PDFDocument } = require(path.join(WORK, 'node_modules', 'pdf-lib'));
  const doc = await PDFDocument.load(bytes);
  PDFS[key] = { img, url, title: doc.getTitle(), name: file.name, pages: doc.getPageCount(), bytes: bytes.length, files: links.map((l) => l.name) };
  // the viewer's「ページに合わせる」(the whole page), and page 2 of a two-page quote: the same file opened at #view=Fit / #page=2
  for (const [name, hash] of [['fit', '#view=Fit'], ...(o.page2 ? [['fit2', '#page=2&view=Fit']] : [])]) {
    if (!o.fit) break;
    const p2 = await B.page.browser().newPage();
    await p2.goto(`${KL.BASE}/k/local/file/${encodeURIComponent(fileKey)}/${encodeURIComponent(file.name)}${hash}`).catch(() => {});
    PDFS[key][name] = await viewer(B, p2, `${key}-${name}`);
    await p2.close();
    await B.page.bringToFront();
  }
  KL.log('pdf', key, PDFS[key].title, `${PDFS[key].pages} page(s)`, `${(bytes.length / 1024).toFixed(1)} KB`, '→ files:', PDFS[key].files.join(' / '));
  return PDFS[key];
}

async function main() {
  KL.prepare(WORK);
  ST.apply(0, WORK);
  for (const d of ['dev-data', 'dist']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  fs.rmSync(PDF_DIR, { recursive: true, force: true });
  fs.mkdirSync(PDF_DIR, { recursive: true });
  fs.mkdirSync(path.join(KL.ROOT, 'public/videos', ID, 'js'), { recursive: true });

  /* ---- 1 the design: the dev data (+ the quotes made before, the 32-line quote), the stand-in, the tests, deploy */
  await run.cmd('seed', '08:32', process.execPath, [NPM, 'run', 'seed'], { env: ENV });
  srv = await KL.server(run, { day: DAY, at: '08:33' });
  run.RUNS.srv0 = { html: srv.since(0) };
  await npm('t0', '08:34', ['test']);
  let m = srv.mark();
  await npm('deploy0', '08:35', ['run', 'deploy']);
  run.RUNS.srv1 = { html: srv.since(m) };

  const B = await KL.browser();
  try {
    /* ---- 2 the first PDF: characters missing (mistake 1: the short loca format of the subset) */
    await B.clock(`${DAY}T08:36:00+09:00`);
    srv.clock('08:36');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list1');
    await B.go('/k/12/show#record=15');
    await B.snap('show15a');
    await makeQuote(B, 'pdf15a', 'show15b');
    run.RUNS.srv2 = { html: srv.since(m) };

    ST.apply(1, WORK);
    await npm('t1', '08:41', ['test'], false);
    ST.apply(2, WORK);
    await npm('t2', '08:44', ['test']);
    m = srv.mark();
    await npm('deploy1', '08:45', ['run', 'deploy']);
    run.RUNS.srv3 = { html: srv.since(m) };

    await B.clock(`${DAY}T08:46:00+09:00`);
    srv.clock('08:46');
    m = srv.mark();
    await B.page.reload({ waitUntil: 'load' });
    await B.ready();
    await B.snap('show15c');
    await makeQuote(B, 'pdf15b', 'show15d');
    run.RUNS.srv4 = { html: srv.since(m) };

    /* ---- 3 the quote made before is gone (mistake 2: a FILE field is replaced as a whole) */
    await B.clock(`${DAY}T08:48:00+09:00`);
    srv.clock('08:48');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list2');
    await B.go('/k/12/show#record=14');
    await B.snap('show14a');
    await makeQuote(B, 'pdf14', 'show14b');
    run.RUNS.srv5 = { html: srv.since(m) };
    if (PDFS.pdf14.files.length !== 1) throw new Error('expected the quote made before to be gone at stage 2: ' + PDFS.pdf14.files.join(' / '));

    ST.apply(3, WORK);
    await npm('t3', '08:53', ['test']);
    m = srv.mark();
    await npm('deploy2', '08:54', ['run', 'deploy']);
    run.RUNS.srv6 = { html: srv.since(m) };

    await B.clock(`${DAY}T08:55:00+09:00`);
    srv.clock('08:55');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list3');
    await B.go('/k/12/show#record=13');
    await B.snap('show13a');
    await makeQuote(B, 'pdf13', 'show13b');
    run.RUNS.srv7 = { html: srv.since(m) };
    if (PDFS.pdf13.files.length !== 2) throw new Error('expected both quotes at stage 3: ' + PDFS.pdf13.files.join(' / '));

    /* ---- 4 the 32-line quote (mistake 3: one page only) */
    await B.clock(`${DAY}T08:58:00+09:00`);
    srv.clock('08:58');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list4');
    await B.go('/k/12/show#record=16');
    await B.snap('show16a');
    await makeQuote(B, 'pdf16a', 'show16b', { fit: true });
    run.RUNS.srv8 = { html: srv.since(m) };
    if (PDFS.pdf16a.pages !== 1) throw new Error('expected one page at stage 3');

    ST.apply(4, WORK);
    await npm('t4', '09:05', ['test']);
    m = srv.mark();
    await npm('deploy3', '09:06', ['run', 'deploy']);
    run.RUNS.srv9 = { html: srv.since(m) };

    await B.clock(`${DAY}T09:07:00+09:00`);
    srv.clock('09:07');
    m = srv.mark();
    await B.page.reload({ waitUntil: 'load' });
    await B.ready();
    await B.snap('show16c');
    await makeQuote(B, 'pdf16b', 'show16d', { fit: true, page2: true });
    run.RUNS.srv10 = { html: srv.since(m) };
    if (PDFS.pdf16b.pages !== 2 || PDFS.pdf16b.files.length !== 1) throw new Error('expected 2 pages, one file (the same day\'s replaced)');

    if (B.errors.length) throw new Error('page errors: ' + B.errors.join(' / '));
    KL.writeSnapshot(ID, B.data());
  } finally {
    await B.close();
    await srv.stop();
    ST.apply(4, WORK);
  }
  run.META.pdf = PDFS;
  run.META.appsJson = fs.readFileSync(path.join(WORK, 'dev-data/apps.json'), 'utf8').split('\n').slice(0, 60).join('\n') + '\n';
  run.write(ID);
}
main().catch((e) => { console.error(e); process.exit(1); });
