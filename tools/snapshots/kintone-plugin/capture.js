/*
 * The REAL runs of the kintone-plugin video (a self-developed plugin with fictional data): the plugin project in
 * project/ at each stage of the video (stages.js), through npm as typed in the video — the seed, the holiday file from
 * the Cabinet Office's CSV, node:test, cli-kintone `plugin keygen / pack / upload`, the REST API that adds the plugin
 * to the app — against the kintone stand-in tools/kintone-local (started with `npm run kintone`, as in the video), and
 * its screens in headless Chrome with the plugin running in them (the plugin's settings screen is the plugin's own
 * html/config.html and js/config.js; every due date on screen is what js/eigyobi.js computed).
 *
 *   node tools/snapshots/kintone-plugin/capture.js [working folder]
 *
 * The working folder (default movie-work/kintone-plugin/eigyobi-plugin) is shown as C:\dev\eigyobi-plugin, the
 * stand-in as C:\dev\kintone-local. data/syukujitsu.csv is the Cabinet Office's file (tools/snapshots/kintone-plugin/
 * syukujitsu.csv, Shift_JIS, as downloaded) and image/icon.png the template's icon; both are copied in. The signing key
 * private.ppk is made by `npm run keygen` in the working folder on every capture and never leaves it (not in the repo,
 * not in the video's files). The clock of the stand-in and of the page is the video's (2026-11-13 JST); the times
 * cli-kintone prints ([…Z] INFO) are moved to the video's clock as well. node --test prints its "spec" report, as it
 * does in a terminal (NODE_OPTIONS=--test-reporter=spec: the capture's output is a pipe, where node prints TAP).
 * Writes public/videos/kintone-plugin/js/runs.js (+ the server's lines and js/holidays.js as npm run holidays wrote
 * it) and js/site-snapshot.js (the screens).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const KL = require('../_kintone/lib');
const ST = require('./stages');

const ID = 'kintone-plugin';
const DAY = '2026-11-13';
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/kintone-plugin/eigyobi-plugin');
const LINK = path.join(path.dirname(WORK), 'kintone-local');
const run = L.runner({
  work: WORK, shown: 'C:\\dev\\eigyobi-plugin', env: {}, dropEnv: KL.AGENT_ENV,
  paths: [[LINK, 'C:\\dev\\kintone-local'], [KL.LOCAL, 'C:\\dev\\kintone-local'], [LINK.replace(/\\/g, '/'), 'C:/dev/kintone-local']],
});
const NPM = KL.NPM;
const ENV = { FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false' };
const TEST_ENV = { ...ENV, NODE_OPTIONS: '--test-reporter=spec' };

/** the times cli-kintone prints, on the video's clock: the first one at hh:mm, the rest as far after it as they really were */
function onClock(key, hhmm) {
  const r = run.RUNS[key];
  const at = new Date(`${DAY}T${hhmm.padStart(5, '0')}:00+09:00`).getTime();
  const iso = /\[(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\]/;
  const first = r.html.map((l) => l.match(iso)).find(Boolean);
  const t0 = first ? Date.parse(first[1]) : null;
  r.html = r.html.map((l) => l.replace(/\[(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\]/g, (m, s) => `[${new Date(at + (Date.parse(s) - t0)).toISOString()}]`));
}
let srv = { clock() {} };
const npm = async (key, hhmm, args, o = {}) => {
  srv.clock(hhmm);
  const r = await run.cmd(key, hhmm, process.execPath, [NPM, ...args], { ok: o.ok == null ? true : o.ok, env: o.env || ENV });
  onClock(key, hhmm);
  return r;
};
const holidaysFile = () => fs.readFileSync(path.join(WORK, 'js/holidays.js'), 'utf8').replace(/\r\n/g, '\n');

async function main() {
  KL.prepare(WORK);
  ST.apply(0, WORK);
  for (const p of ['dev-data', 'dist', 'js/holidays.js', 'private.ppk']) fs.rmSync(path.join(WORK, p), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'syukujitsu.csv'), path.join(WORK, 'data/syukujitsu.csv'));
  fs.mkdirSync(path.join(WORK, 'image'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'icon.png'), path.join(WORK, 'image/icon.png'));

  /* ---- 1 the design: the dev app, the stand-in, the holidays */
  await run.cmd('seed', '11:27', process.execPath, [NPM, 'run', 'seed'], { env: ENV, ok: true });
  run.META.appsJson = fs.readFileSync(path.join(WORK, 'dev-data/apps.json'), 'utf8').replace(/\r\n/g, '\n'); // as the seed wrote it
  srv = await KL.server(run, { day: DAY, at: '11:28' });
  run.RUNS.srv0 = { html: srv.since(0) };
  await npm('hol1', '11:31', ['run', 'holidays']);
  run.META.holidays1 = holidaysFile();

  /* ---- 2 the business days (mistake 1: toISOString is the date in UTC) */
  await npm('t1', '11:36', ['test'], { ok: false, env: TEST_ENV });
  ST.apply(1, WORK);
  await npm('t2', '11:39', ['test'], { env: TEST_ENV });

  /* ---- 3 the holidays (mistake 2: the CSV's 2026/1/1 is not padded) */
  ST.apply(2, WORK);
  await npm('t3', '11:42', ['test'], { ok: false, env: TEST_ENV });
  ST.apply(3, WORK);
  await npm('hol2', '11:45', ['run', 'holidays']);
  run.META.holidays2 = holidaysFile();
  await npm('t4', '11:46', ['test'], { env: TEST_ENV });

  /* ---- 4 the package: the key, the zip, kintone */
  let m = srv.mark();
  await npm('keygen', '11:48', ['run', 'keygen']);
  await npm('build1', '11:49', ['run', 'build']);
  await npm('upload1', '11:49', ['run', 'upload']);
  await npm('add', '11:50', ['run', 'add-plugin']);
  run.RUNS.srv1 = { html: srv.since(m) };

  const B = await KL.browser();
  await B.page.setCacheEnabled(false); // the plugin's files change on the second upload
  const configReady = () => B.page.waitForFunction(() => document.querySelectorAll('.js-received option').length > 1, { timeout: 20000 });
  try {
    /* the plugin's settings, then 「アプリを更新」 */
    await B.clock(`${DAY}T11:51:00+09:00`);
    srv.clock('11:51');
    m = srv.mark();
    await B.go('/k/admin/app/41/plugin/');
    await B.snap('set1');
    await B.click('.kl-set-gear', { ready: true });
    await configReady();
    await B.snap('conf1');
    await B.page.select('.js-received', '受付日');
    await B.page.select('.js-urgency', '緊急度');
    await KL.wait(300);
    for (const [o, n] of [['高', '1'], ['中', '3'], ['低', '5']]) await B.page.type(`input[data-option="${o}"]`, n, { delay: 30 });
    await B.page.select('.js-due', '対応期限');
    await B.snap('conf2');
    await B.click('.kintoneplugin-button-dialog-ok', { wait: 1000, ready: true });
    await B.snap('set2');
    srv.clock('11:53');
    await B.click('#kl-deploy', { wait: 1200, ready: true });
    await B.snap('list1');

    /* a request from a shop: today, 中 → 高 */
    srv.clock('11:54');
    await B.clock(`${DAY}T11:54:00+09:00`);
    await B.go('/k/41/edit');
    await B.snap('new1');
    const due = () => B.page.$eval('[data-key="対応期限"]', (e) => e.value);
    if ((await due()) !== '2026-11-18') throw new Error(`new1: 対応期限 ${await due()} (expected 2026-11-18)`);
    await B.field('件名', '2 階 トイレの水が止まらない');
    await B.select('店舗', '駅前店');
    await B.field('場所', '2 階 男子トイレ');
    await B.field('内容', '奥の個室の水が流れっぱなし。元栓は閉めて「使用中止」の貼り紙をしています。');
    await B.select('緊急度', '高');
    await B.snap('new1b');
    if ((await due()) !== '2026-11-16') throw new Error(`new1b: 対応期限 ${await due()} (expected 2026-11-16)`);
    srv.clock('11:56');
    await B.click('#kl-save', { wait: 1200 });
    await B.ready();
    await B.snap('show16');
    if (!/record=16/.test(B.page.url())) throw new Error('expected record 16 saved, at ' + B.page.url());

    /* the year end (mistake 3: 12/29–1/3 are not national holidays — only 元日 is) */
    srv.clock('11:57');
    await B.clock(`${DAY}T11:57:00+09:00`);
    await B.go('/k/41/');
    await B.snap('list1b');
    await B.go('/k/41/edit');
    await B.snap('new2a');
    await B.field('受付日', '2026-12-25');
    await B.snap('new2');
    if ((await due()) !== '2026-12-30') throw new Error(`new2: 対応期限 ${await due()} (expected 2026-12-30 at stage 3)`);
    run.RUNS.srv2 = { html: srv.since(m) };

    /* ---- 5 the company holidays */
    ST.apply(4, WORK);
    await npm('t5', '12:03', ['test'], { env: TEST_ENV });
    // ESLint's resolver runs here as its WebAssembly build (its native binding does not load on this machine — see
    // _kintone/lib.js), which makes node print an ExperimentalWarning about WASI; a usual install prints nothing
    await npm('lint', '12:04', ['run', 'lint'], { env: { ...ENV, NODE_OPTIONS: '--disable-warning=ExperimentalWarning' } });
    m = srv.mark();
    await npm('build2', '12:05', ['run', 'build']);
    await npm('upload2', '12:05', ['run', 'upload']);
    run.RUNS.srv3 = { html: srv.since(m) };

    srv.clock('12:06');
    await B.clock(`${DAY}T12:06:00+09:00`);
    m = srv.mark();
    await B.go('/k/admin/app/41/plugin/');
    await B.snap('set3');
    await B.click('.kl-set-gear', { ready: true });
    await configReady();
    await B.snap('conf3');
    await B.page.type('.js-closed', '2026-12-29〜2027-01-03', { delay: 30 });
    await B.snap('conf4');
    await B.click('.kintoneplugin-button-dialog-ok', { wait: 1000, ready: true });
    await B.snap('set4');
    srv.clock('12:08');
    await B.click('#kl-deploy', { wait: 1200, ready: true });
    await B.snap('list2');
    await B.go('/k/41/edit');
    await B.snap('new3a');
    await B.field('受付日', '2026-12-25');
    await B.snap('new3');
    if ((await due()) !== '2027-01-05') throw new Error(`new3: 対応期限 ${await due()} (expected 2027-01-05)`);

    /* ---- 6 the list */
    srv.clock('12:10');
    await B.go('/k/41/');
    await B.snap('list3');
    run.RUNS.srv4 = { html: srv.since(m) };
    if (B.errors.length) throw new Error('page errors: ' + B.errors.join(' / '));
    KL.writeSnapshot(ID, B.data());
  } finally {
    await B.close();
    await srv.stop();
    ST.apply(4, WORK);
  }
  run.write(ID);
}
main().catch((e) => { console.error(e); process.exit(1); });
