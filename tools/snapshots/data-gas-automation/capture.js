/*
 * The REAL runs of the data-gas-automation video (a self-developed demo with fictional data): the project in project/ (the
 * Apps Script code in src/, run by the local runtime tools/gas-local/ on Node, its tests on node:test) at each stage of the
 * video (stages.js), through npm as typed in the video.
 *
 *   node tools/snapshots/data-gas-automation/capture.js [working folder]
 *
 * The working folder (default movie-work/data-gas-automation/mihon-gas) is shown as C:\dev\mihon-gas. The runtime's clock is
 * set to the time on the video's screen (GAS_NOW, 2026-11-10 JST); everything else runs as is.
 * Writes public/videos/data-gas-automation/js/runs.js (+ meta.console: the sheet, the sent mail and the triggers at the end,
 * for the reconstructed Google Sheets / Gmail / Apps Script screens).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-gas-automation/mihon-gas');
const NPM = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const ENV = { FORCE_COLOR: '1', NO_UPDATE_NOTIFIER: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false' };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-gas', env: ENV });
const now = (hhmm) => `2026-11-10T${hhmm.padStart(5, '0')}:00+09:00`;
/** `npm run <script> [-- args]` / `npm test` at hh:mm on the video's clock */
const npm = (key, hhmm, args, ok = true) => run.cmd(key, hhmm, process.execPath, [NPM, ...args], { ok, env: { GAS_NOW: now(hhmm) } });
const gas = (key, hhmm, fn, ok = true) => npm(key, hhmm, ['run', 'gas', '--', fn], ok);
const readData = (f) => JSON.parse(fs.readFileSync(path.join(WORK, 'data', f), 'utf8'));

async function main() {
  fs.mkdirSync(WORK, { recursive: true });
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });

  /* ---- 2 the import (mistake 1: unread only) */
  await npm('seed1', '7:05', ['run', 'seed']);
  await gas('imp1', '7:07', 'importOrders');
  await gas('aud1', '7:08', 'auditOrders');
  ST.apply(1, WORK);
  await gas('imp2', '7:16', 'importOrders');
  await gas('aud2', '7:16', 'auditOrders');
  await npm('t0', '7:18', ['test']);

  /* ---- 3 the morning summary and the triggers (mistake 2: New York's time zone; the summary's test first) */
  await gas('sum1', '7:20', 'sendMorningSummary');
  await gas('setup1', '7:21', 'setupTriggers');
  await npm('trig1', '7:21', ['run', 'triggers']);
  ST.apply(2, WORK);
  await npm('ts1', '7:24', ['test'], false);
  ST.apply(3, WORK);
  await npm('ts2', '7:26', ['test']);
  await gas('setup2', '7:27', 'setupTriggers');
  await npm('trig2', '7:27', ['run', 'triggers']);
  await gas('sum2', '7:28', 'sendMorningSummary');

  /* ---- 4 the quantity (mistake 3: full-width digits → 0) */
  await npm('sheet1', '7:31', ['run', 'sheet', '--', '受注一覧', '--where', '数量=0']);
  const sheet = readData('spreadsheet.json').sheets['受注一覧'];
  const zero = sheet.slice(1).filter((r) => r[6] === 0).map((r) => r[1]);
  const sum2 = run.RUNS.sum2.html.join('\n');
  const pick = zero.find((no) => sum2.includes(no)) || zero.find(() => true);
  run.META.zeroOrder = pick;
  await npm('mail1', '7:32', ['run', 'mail', '--', pick]);
  ST.apply(4, WORK);
  await npm('t1', '7:35', ['test'], false);
  ST.apply(5, WORK);
  await npm('t2', '7:40', ['test']);
  await npm('seed2', '7:41', ['run', 'seed']);
  await gas('imp3', '7:42', 'importOrders');
  await gas('aud3', '7:42', 'auditOrders');
  await gas('sum3', '7:43', 'sendMorningSummary');

  /* ---- the screens at the end (reconstructed; their content is this data) */
  const mb = readData('mailbox.json');
  run.META.console = {
    sheet: readData('spreadsheet.json'),
    outbox: readData('outbox.json'),
    triggers: readData('triggers.json'),
    labels: mb.labels,
    counts: Object.fromEntries(mb.labels.map((l) => [l, mb.messages.filter((m) => m.labels.includes(l)).length])),
  };
  run.write('data-gas-automation');
}
main().catch((e) => { console.error(e); process.exit(1); });
