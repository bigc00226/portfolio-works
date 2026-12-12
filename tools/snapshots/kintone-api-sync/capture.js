/*
 * The REAL runs of the kintone-api-sync video (a self-developed nightly sync with fictional data): the TypeScript project
 * in project/ at each stage of the video (stages.js), through npm as typed in the video — the seed, vitest and the sync
 * itself (@kintone/rest-api-client) — against the kintone stand-in tools/kintone-local (started with `npm run kintone`,
 * as in the video), and the kintone screens in headless Chrome (the records as the sync left them).
 *
 *   node tools/snapshots/kintone-api-sync/capture.js [working folder]
 *
 * The working folder (default movie-work/kintone-api-sync/torihiki-sync) is shown as C:\dev\torihiki-sync, the stand-in
 * as C:\dev\kintone-local. The clock of the stand-in and of the page is the video's (2026-11-10 JST); the times printed
 * by vitest ("Start at") and the Date header in the client's errors are moved to the video's clock as well.
 * Writes public/videos/kintone-api-sync/js/runs.js (+ the server's lines) and js/site-snapshot.js (the screens).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const KL = require('../_kintone/lib');
const ST = require('./stages');

const ID = 'kintone-api-sync';
const DAY = '2026-11-10';
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/kintone-api-sync/torihiki-sync');
const LINK = path.join(path.dirname(WORK), 'kintone-local');
const run = L.runner({
  work: WORK, shown: 'C:\\dev\\torihiki-sync', env: {}, dropEnv: KL.AGENT_ENV,
  paths: [[LINK, 'C:\\dev\\kintone-local'], [KL.LOCAL, 'C:\\dev\\kintone-local'], [LINK.replace(/\\/g, '/'), 'C:/dev/kintone-local']],
});
const NPM = KL.NPM;
const ENV = { FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false' };
const CSV = 'data/torihiki_20261110.csv';

/** the times a command prints, on the video's clock (vitest's "Start at", the HTTP Date header in an error) */
function onClock(key, hhmm) {
  const r = run.RUNS[key];
  const at = new Date(`${DAY}T${hhmm.padStart(5, '0')}:00+09:00`).getTime();
  // the Date header of an error (inside the run's colour spans): it comes at the end of the run, as long after the
  // command's start (hh:mm on the video's clock) as the run took
  const re = /\w{3}, \d\d \w{3} \d{4} \d\d:\d\d:\d\d GMT/;
  const first = r.html.map((l) => l.match(re)).find(Boolean);
  const t0 = first ? Date.parse(first[0]) : null;
  r.html = r.html.map((l) => l
    .replace(/\w{3}, \d\d \w{3} \d{4} \d\d:\d\d:\d\d GMT/g, (d) => new Date(at + Math.max(0, (r.ms || 0) - 300) + (Date.parse(d) - t0)).toUTCString())
    .replace(/(Start at\s*(?:<\/span>)?\s*)\d\d:\d\d:(\d\d)/, (m, pre, sec) => `${pre}${hhmm.padStart(5, '0')}:${sec}`));
}
let srv = { clock() {} };
const npm = async (key, hhmm, args, ok = true) => {
  srv.clock(hhmm);
  const r = await run.cmd(key, hhmm, process.execPath, [NPM, ...args], { ok, env: ENV });
  onClock(key, hhmm);
  return r;
};
/** a PowerShell command as typed in the video (its output as UTF-8 for the capture) */
const ps = (key, hhmm, command) => run.cmd(key, hhmm, 'powershell.exe', ['-NoProfile', '-Command', `[Console]::OutputEncoding = [Text.Encoding]::UTF8; ${command}`], { ok: true });
const sync = (key, hhmm, ok) => npm(key, hhmm, ['run', 'sync', '--', CSV], ok);
const text = (key) => run.RUNS[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const expect = (key, re) => { if (!re.test(text(key))) throw new Error(`${key}: expected ${re}\n${text(key).slice(-1500)}`); };

async function main() {
  KL.prepare(WORK);
  ST.apply(0, WORK);
  for (const d of ['dev-data', 'data']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });

  /* ---- 1 the design: the dev data and tonight's CSV, the stand-in */
  await run.cmd('seed', '19:11', process.execPath, [NPM, 'run', 'seed'], { env: ENV });
  srv = await KL.server(run, { day: DAY, at: '19:12' });
  run.RUNS.srv0 = { html: srv.since(0) };
  await ps('head', '19:13', `Get-Content ${CSV.replace('/', '\\')} -TotalCount 6`);

  const B = await KL.browser();
  try {
    await B.clock(`${DAY}T19:14:00+09:00`);
    srv.clock('19:14');
    let m = srv.mark();
    await B.go('/k/31/');
    await B.snap('list1');
    run.RUNS.srvB1 = { html: srv.since(m) };

    /* ---- 2 the offset (mistake 1: more than 10,000 records) */
    m = srv.mark();
    await sync('sync1', '19:18', false);
    run.RUNS.srv1 = { html: srv.since(m) };
    expect('sync1', /CB_VA01/);
    ST.apply(1, WORK);

    /* ---- 3 the amounts (mistake 2: "1,200,000" stops the update, after 10,000 records) */
    m = srv.mark();
    await sync('sync2', '19:24', false);
    run.RUNS.srv2 = { html: srv.since(m) };
    expect('sync2', /KintoneAllRecordsError/);
    await ps('row', '19:26', `(Get-Content ${CSV.replace('/', '\\')} -Encoding UTF8)[10451]`);
    ST.apply(2, WORK);
    await npm('t1', '19:33', ['test']);
    m = srv.mark();
    await sync('sync3', '19:35', true);
    run.RUNS.srv3 = { html: srv.since(m) };

    /* ---- 4 the sales team's 担当営業 (mistake 3: every record, every column) */
    await B.clock(`${DAY}T19:37:00+09:00`);
    srv.clock('19:37');
    m = srv.mark();
    await B.go('/k/31/show#record=457');
    await B.snap('rec457b');
    run.RUNS.srvB2 = { html: srv.since(m) };
    if (!/伊藤 大輔/.test(await B.page.content())) throw new Error('rec457b: expected 担当営業 overwritten with 伊藤 大輔');
    ST.apply(3, WORK);
    await npm('t2', '19:44', ['test']);
    // the dev data again (as it was before tonight's runs): the stand-in stopped (Ctrl+C), the seed, started again
    srv.clock('19:46');
    await srv.stop();
    await run.cmd('seed2', '19:46', process.execPath, [NPM, 'run', 'seed'], { env: ENV });
    srv = await KL.server(run, { day: DAY, at: '19:47' });
    run.RUNS.srv4 = { html: srv.since(0) };
    m = srv.mark();
    await sync('sync4', '19:48', true);
    run.RUNS.srv5 = { html: srv.since(m) };
    expect('sync4', /変わらない/);

    await B.clock(`${DAY}T19:50:00+09:00`);
    srv.clock('19:50');
    m = srv.mark();
    await B.page.reload({ waitUntil: 'load' });
    await B.ready();
    await B.snap('rec457c');
    if (!/高橋 遥/.test(await B.page.content())) throw new Error('rec457c: expected 担当営業 kept (高橋 遥)');
    await B.go('/k/31/show#record=10451');
    await B.snap('rec10451');
    await B.clock(`${DAY}T19:51:00+09:00`);
    srv.clock('19:51');
    await B.go('/k/31/');
    await B.snap('list2');
    run.RUNS.srvB3 = { html: srv.since(m) };

    /* ---- 5 once more: nothing changes */
    m = srv.mark();
    await sync('sync5', '19:52', true);
    run.RUNS.srv6 = { html: srv.since(m) };
    if (B.errors.length) throw new Error('page errors: ' + B.errors.join(' / '));
    KL.writeSnapshot(ID, B.data());
  } finally {
    await B.close();
    await srv.stop();
    ST.apply(3, WORK);
  }
  run.write(ID);
}

main().catch(async (e) => { console.error(e); try { await srv.stop(); } catch (x) { /* */ } process.exit(1); });
