/*
 * The REAL runs of the kintone-customize video (a self-developed customization with fictional data): the TypeScript
 * project in project/ at each stage of the video (stages.js), through npm as typed in the video — the seed, the field
 * types from @kintone/dts-gen, vitest, esbuild and cli-kintone `customize apply` — against the kintone stand-in
 * tools/kintone-local (started with `npm run kintone`, as in the video), and its screens in headless Chrome with the
 * customization running in them (every value on screen is what the code computed).
 *
 *   node tools/snapshots/kintone-customize/capture.js [working folder]
 *
 * The working folder (default movie-work/kintone-customize/anken-customize) is shown as C:\dev\anken-customize, the
 * stand-in as C:\dev\kintone-local. The clock of the stand-in and of the page is the video's (2026-11-09 JST); the
 * times printed by vitest ("Start at") and cli-kintone ([…Z] INFO) are moved to the video's clock as well.
 * Writes public/videos/kintone-customize/js/runs.js (+ the server's lines) and js/site-snapshot.js (the screens).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const KL = require('../_kintone/lib');
const ST = require('./stages');

const ID = 'kintone-customize';
const DAY = '2026-11-09';
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/kintone-customize/anken-customize');
const LINK = path.join(path.dirname(WORK), 'kintone-local');
const run = L.runner({
  work: WORK, shown: 'C:\\dev\\anken-customize', env: {}, dropEnv: KL.AGENT_ENV,
  paths: [[LINK, 'C:\\dev\\kintone-local'], [KL.LOCAL, 'C:\\dev\\kintone-local'], [LINK.replace(/\\/g, '/'), 'C:/dev/kintone-local']],
});
const NPM = KL.NPM;
const ENV = { FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false' };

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
const npm = async (key, hhmm, args, ok = true) => {
  srv.clock(hhmm);
  const r = await run.cmd(key, hhmm, process.execPath, [NPM, ...args], { ok, env: ENV });
  onClock(key, hhmm);
  return r;
};
let srv = { clock() {} };

async function main() {
  KL.prepare(WORK);
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'dev-data'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'dist'), { recursive: true, force: true });

  /* ---- 1 the design: the dev data, the stand-in, the field types */
  await run.cmd('seed', '11:31', process.execPath, [NPM, 'run', 'seed'], { env: ENV });
  srv = await KL.server(run, { day: DAY, at: '11:32' });
  run.RUNS.srv0 = { html: srv.since(0) };
  let m = srv.mark();
  await npm('typegen', '11:34', ['run', 'typegen']);
  run.RUNS.srv1 = { html: srv.since(m) };
  const types = fs.readFileSync(path.join(WORK, 'src/types/anken.d.ts'), 'utf8');
  if (types.replace(/\r\n/g, '\n') !== ST.finished('src/types/anken.d.ts')) throw new Error('dts-gen output differs from project/src/types/anken.d.ts');

  /* ---- 2 the estimate: the accounting team's sample (mistake 1: the tax line by line) */
  ST.apply(1, WORK);
  await npm('t1', '11:41', ['test'], false);
  ST.apply(2, WORK);
  await npm('t2', '11:45', ['test']);
  m = srv.mark();
  await npm('deploy1', '11:46', ['run', 'deploy']);
  run.RUNS.srv2 = { html: srv.since(m) };

  const B = await KL.browser();
  try {
    await B.clock(`${DAY}T11:47:00+09:00`);
    srv.clock('11:47');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list1');
    await B.go('/k/12/show#record=15&mode=edit');
    await B.snap('edit15a');
    await B.field('見積明細.3.数量', '3');
    await B.snap('edit15b');
    await B.click('#kl-save', { wait: 1200 });
    await B.ready();
    await B.snap('show15');
    run.RUNS.srv3 = { html: srv.since(m) };

    /* ---- 3 the customer (mistake 2: a Promise from the change event) */
    await B.clock(`${DAY}T11:51:00+09:00`);
    srv.clock('11:51');
    m = srv.mark();
    await B.go('/k/12/');
    await B.snap('list1b');
    await B.go('/k/12/edit');
    await B.snap('new1');
    await B.field('取引先コード', 'C-1008');
    await B.snap('new1b');
    run.RUNS.srv4 = { html: srv.since(m) };
    ST.apply(3, WORK);
    m = srv.mark();
    await npm('deploy2', '11:56', ['run', 'deploy']);
    run.RUNS.srv5 = { html: srv.since(m) };

    /* ---- 4 the date (mistake 3: new Date('YYYY-MM-DD') is 9:00 in Japan) */
    await B.clock(`${DAY}T11:57:00+09:00`);
    srv.clock('11:57');
    m = srv.mark();
    await B.go('/k/12/edit');
    await B.snap('new2');
    await B.field('取引先コード', 'C-1008');
    await B.snap('new2b');
    await B.field('案件名', '本社 2 階 執務室の照明');
    await B.select('確度', 'B');
    await B.field('受注予定日', DAY);
    await B.field('見積明細.0.品名', 'LED デスクライト');
    await B.field('見積明細.0.単価', '6480');
    await B.field('見積明細.0.数量', '24');
    await B.snap('new2c');
    await B.click('#kl-save', { wait: 900 });
    await B.snap('new2err');
    run.RUNS.srv6 = { html: srv.since(m) };
    if (!(await B.page.$('.kl-ferr'))) throw new Error('expected the date error on 11/09 11:5x (stage 3)');

    ST.apply(4, WORK);
    await npm('t3', '12:06', ['test']);
    m = srv.mark();
    await npm('deploy3', '12:07', ['run', 'deploy']);
    run.RUNS.srv7 = { html: srv.since(m) };

    await B.clock(`${DAY}T12:08:00+09:00`);
    srv.clock('12:08');
    m = srv.mark();
    await B.page.reload({ waitUntil: 'load' });
    await B.ready();
    await B.field('取引先コード', 'C-1008');
    await B.field('案件名', '本社 2 階 執務室の照明');
    await B.select('確度', 'B');
    await B.field('受注予定日', DAY);
    await B.field('見積明細.0.品名', 'LED デスクライト');
    await B.field('見積明細.0.単価', '6480');
    await B.field('見積明細.0.数量', '24');
    await B.snap('new3c');
    await B.click('#kl-save', { wait: 1200 });
    await B.ready();
    await B.snap('show16');
    if (!/record=16/.test(B.page.url())) throw new Error('expected record 16 saved, at ' + B.page.url());

    /* ---- 5 the list */
    srv.clock('12:10');
    await B.go('/k/12/');
    await B.snap('list2');
    run.RUNS.srv8 = { html: srv.since(m) };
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
