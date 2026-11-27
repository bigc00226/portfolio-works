/*
 * sys-facility-maintenance — everything the video shows, from the real project (movie-work/sys-facility-maintenance/tenken):
 *   - bin/rails test (Minitest) at each stage, bin/rails db:prepare, bin/jobs (Solid Queue, async mode) and a job enqueued
 *     with bin/rails runner, the development log (Select-String), bin/rails server's log, git
 *   - the screens: the office dashboard and the two customers' pages in Chrome (1444×947) and the technician's page on a
 *     phone (412×803), captured with tools/mobile/capture.js; the report is a real form post, and the Turbo Stream
 *     broadcasts reach the other pages over Action Cable; the report PDF in Chrome's PDF viewer (a screenshot)
 *   - the code as it was before each fix is the final code with the fix taken out (V)
 * Ruby 4.0.10 / Rails 8.1.4.1 from movie-work/toolchains (MSYS2 UCRT64); the app's "today" comes from APP_NOW (Clock).
 *   node tools/snapshots/sys-facility-maintenance/capture.mjs     (then: npm run webp -- sys-facility-maintenance)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const sharp = require(path.join(MOVIE, 'node_modules/sharp'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/sys-facility-maintenance';
const PROJ = path.join(WORK, 'tenken');
const VIDEO = path.join(MOVIE, 'public/videos/sys-facility-maintenance');
const SHOTS = process.env.SHOTS || '';
const PORT = 4765;   // shown as 3000 (Rails' default)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const T = (hhmm) => `2026-11-14T${hhmm}:00`;
const ORIGIN = `http://localhost:${PORT}`;
const TOK = { a: 'Kx7mPq2RtW9vNc4LbH8sJd3F', b: 'Yq3nVb8KcT6wMz2RfP9hLs5D' };

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  schedule: 'app/models/inspection_schedule.rb', scheduleTest: 'test/models/inspection_schedule_test.rb', job: 'app/jobs/generate_work_orders_job.rb',
  jobTest: 'test/jobs/generate_work_orders_job_test.rb', recurring: 'config/recurring.yml', dash: 'app/controllers/dashboard_controller.rb',
  dashTest: 'test/controllers/dashboard_controller_test.rb', report: 'app/models/report.rb', reportTest: 'test/models/report_test.rb',
  dashView: 'app/views/dashboard/index.html.erb', portalView: 'app/views/portal/show.html.erb',
};
const abs = (rel) => path.join(PROJ, rel);
const read = (rel) => fs.readFileSync(abs(rel), 'utf8');
const write = (rel, text) => { fs.mkdirSync(path.dirname(abs(rel)), { recursive: true }); fs.writeFileSync(abs(rel), text); };
const rm = (rel) => fs.rmSync(abs(rel), { force: true });
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(abs(rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const DAY_IN = '  # 31 日のような、その月にない日は月末\n  def day_in(first)\n    first.change(day: [@plan.day_of_month, first.end_of_month.day].min)\n  end\n\n';
const V = {};
V.scheduleBug = swap(FINAL.schedule, [
  ['      date = day_in(first)\n', '      next unless Date.valid_date?(first.year, first.month, @plan.day_of_month)   # その月にない日は飛ばす\n      date = first.change(day: @plan.day_of_month)\n'],
  [DAY_IN, ''],
]);
const INCLUDES = '                       .includes(:technician, :report, :equipment, building: :customer)\n';
V.dashBug = swap(FINAL.dash, [[INCLUDES, '']]);
const CALLBACK = FINAL.report.slice(FINAL.report.indexOf('\n  after_create_commit'), FINAL.report.lastIndexOf('end'));
V.reportStart = swap(FINAL.report, [[CALLBACK, '\n']]);
V.reportBug = swap(FINAL.report, [['broadcast_prepend_to [work_order.building.customer, :portal], ', 'broadcast_prepend_to "portal", ']]);
V.dashViewStart = swap(FINAL.dashView, [['<%= turbo_stream_from "office" %>\n', '']]);
V.portalViewStart = swap(FINAL.portalView, [['<%= turbo_stream_from @customer, :portal %>\n', '']]);
V.portalViewBug = swap(FINAL.portalView, [['<%= turbo_stream_from @customer, :portal %>', '<%= turbo_stream_from "portal" %>']]);
V.recurringStart = `# examples:
#   periodic_cleanup:
#     class: CleanSoftDeletedRecordsJob
#     queue: background
#     args: [ 1000, { batch_size: 500 } ]
#     schedule: every hour
#   periodic_cleanup_with_command:
#     command: "SoftDeletedRecord.due.delete_all"
#     priority: 2
#     schedule: at 5am every day

production:
  clear_solid_queue_finished_jobs:
    command: "SolidQueue::Job.clear_finished_in_batches(sleep_between_batches: 0.3)"
    schedule: every hour at minute 12
`;

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, prepare: '', jobs: '', runner: '', logs: {}, server: {}, git: {}, results: {}, pdf: '' };
const RUBY_BIN = 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains\\msys64\\ucrt64\\bin';
const ENV = { ...process.env, PATH: process.env.PATH + ';' + RUBY_BIN, RAILS_ENV: 'development', BUNDLE_USER_HOME: 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains\\bundle-home' };
delete ENV.FORCE_COLOR;
delete ENV.TZ;
const plain = (t) => String(t).replace(/\x1b\[[0-9;]*m/g, '');
function sh(cmd, env = {}) {
  try { return plain(execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 << 20 })); } catch (e) { return plain((e.stdout || '') + (e.stderr || '')); }
}
// the command the video types in PowerShell, run from a script file (UTF-8 with BOM: the Japanese pattern and output survive)
const GREP = 'Select-String log\\development.log -Encoding UTF8 -Pattern "Started (Worker|Scheduler)","(Enqueued|Performed) GenerateWorkOrdersJob","作業指示" | % Line';
function ps(cmd) {
  const file = path.join(WORK, 'harness/grep-log.ps1');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '\ufeff[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\r\n' + cmd + '\r\n');
  try { return plain(execSync(`powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${file}"`, { cwd: PROJ, env: ENV, encoding: 'utf8' })); } catch (e) { return plain((e.stdout || '') + (e.stderr || '')); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date + '+09:00', GIT_COMMITTER_DATE: date + '+09:00' } : {});
const rtest = (args, at) => { step('test ' + args); return sh('ruby bin/rails test ' + args).replace(/Run options: --seed \d+/, (m) => m); };
function killPort(port) {
  const out = execSync('netstat -ano', { encoding: 'utf8' });
  const pids = new Set(out.split(/\r?\n/).filter((l) => new RegExp(`:${port}\\s.*LISTENING`).test(l)).map((l) => l.trim().split(/\s+/).pop()));
  for (const pid of pids) if (pid && pid !== '0') try { execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ }
}
const procs = [];
function bg(args, env, lines) {
  const p = spawn('ruby', args, { cwd: PROJ, env: { ...ENV, ...env } });
  const on = (d) => plain(d).split(/\r?\n/).forEach((l) => { if (l.trim()) lines.push(l); });
  p.stdout.on('data', on);
  p.stderr.on('data', on);
  procs.push(p);
  return p;
}
const stop = (p) => { if (p) try { execSync(`taskkill /pid ${p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  procs.forEach(stop);
  killPort(PORT);
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });
let lastAt = Date.now(), lastStep = 'boot';
function step(name) { lastStep = name; lastAt = Date.now(); log('step', name); }
setInterval(() => { if (Date.now() - lastAt > 300000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 5000).unref();

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
step('project at the start');
killPort(PORT);
for (const f of fs.readdirSync(abs('storage'))) if (/\.sqlite3/.test(f)) fs.rmSync(abs('storage/' + f), { force: true });
for (const f of ['log/development.log', 'log/test.log']) rm(f);
fs.rmSync(abs('tmp/cache'), { recursive: true, force: true });
fs.rmSync(abs('tmp/pids'), { recursive: true, force: true });   // a stopped server leaves its pid file
for (const rel of [F.schedule, F.scheduleTest, F.job, F.jobTest, F.dashTest, F.reportTest]) rm(rel);
write(F.recurring, V.recurringStart);
write(F.dash, V.dashBug);
write(F.report, V.reportStart);
write(F.dashView, V.dashViewStart);
write(F.portalView, V.portalViewStart);
fs.rmSync(abs('.git'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "ビル・設備・点検計画・技術者、事務所・技術者・お客様の画面、報告書 PDF"', '2026-11-13T21:40:00');
OUT.prepare = sh('ruby bin/rails db:prepare');
log('prepare', OUT.prepare.split('\n').length, 'lines');

/* ------------------------------------------------------------------ 1. the inspection dates: the 31st skips November / February → fixed */
write(F.schedule, V.scheduleBug);
write(F.scheduleTest, FINAL.scheduleTest);
OUT.tests.t1 = rtest('test/models/inspection_schedule_test.rb');
log('T1', /1 failures/.test(OUT.tests.t1) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t1);
write(F.schedule, FINAL.schedule);
OUT.tests.t2 = rtest('test/models/inspection_schedule_test.rb');
log('T2', /0 failures, 0 errors/.test(OUT.tests.t2) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t2);

/* ------------------------------------------------------------------ 2. the daily job (Solid Queue) and the assignment */
write(F.job, FINAL.job);
write(F.jobTest, FINAL.jobTest);
write(F.recurring, FINAL.recurring);
OUT.tests.t3 = rtest('test/jobs test/models/technician_assigner_test.rb');
log('T3', /0 failures, 0 errors/.test(OUT.tests.t3) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t3);
step('bin/jobs');
const jobsLines = [];
const jobs = bg(['bin/jobs', 'start', '--mode', 'async'], { APP_NOW: T('07:47') }, jobsLines);
await wait(9000);
OUT.runner = sh('ruby bin/rails runner "GenerateWorkOrdersJob.perform_later"', { APP_NOW: T('07:47') });
for (let i = 0; i < 60; i++) { await wait(1000); if (/作業指示：/.test(plain(fs.readFileSync(abs('log/development.log'), 'utf8')))) break; }
await wait(1500);
OUT.jobs = jobsLines.join('\n');
OUT.logs.cmd = GREP;
OUT.logs.jobs = ps(GREP);
OUT.results.orders = sh('ruby bin/rails runner "puts WorkOrder.group(:status).count.to_a.inspect"', { APP_NOW: T('07:47') }).trim().split('\n').pop();
log('orders', OUT.results.orders);

/* ------------------------------------------------------------------ 3. the office dashboard: N+1 → includes */
step('server');
const srvLines = [];
const PHASE = { n1: '07:53', fixed: '07:58', live: '08:01', scoped: '08:07', pdf: '08:12' };
const marks = [];   // [line index, real seconds of the day, video seconds of the day]
const sod = (d = new Date()) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
const mark = (key) => { OUT.server[key] = srvLines.length; const [h, m] = PHASE[key].split(':').map(Number); marks.push([srvLines.length, sod(), h * 3600 + m * 60]); };
const serverStartMs = Date.now();
const server = bg(['bin/rails', 'server', '-p', String(PORT)], { APP_NOW: T('07:52') }, srvLines);
for (let i = 0; i < 120 && !srvLines.some((l) => /Listening on/.test(l)); i++) await wait(500);
OUT.server.boot = srvLines.slice();
const webCap = await MC.start({ id: 'sys-facility-maintenance', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web', shots: SHOTS });
const phoneCap = await MC.start({ id: 'sys-facility-maintenance', global: 'PHONE_SNAPSHOT', file: 'phone-snapshot.js', assets: 'assets/phone', shots: SHOTS });
const VIEW = { width: 1444, height: 947 };
const pages = {};
async function open(cap, name, url, o = {}) {
  const p = await cap.page({ ...(o.phone ? { width: 412, height: 803, mobile: true } : VIEW), now: o.now });
  p.on('dialog', (d) => d.dismiss());
  await p.goto(ORIGIN + url, { waitUntil: 'networkidle2' });
  await wait(o.after || 1200);
  pages[name] = p;
  return p;
}
const shown = (u) => u.split(':' + PORT).join(':3000');
const W = async (name, key) => { step('web ' + key); await pages[name].bringToFront(); await wait(300); return webCap.capture(pages[name], key, { url: shown(pages[name].url()) }); };
const P = async (key, o = {}) => { step('phone ' + key); await pages.tech.bringToFront(); await wait(300); return phoneCap.capture(pages.tech, key, { url: shown(pages.tech.url()), ...o }); };
const reload = async (name) => { await pages[name].reload({ waitUntil: 'networkidle2' }); await wait(1200); };

mark('n1');
await open(webCap, 'office', '/', { now: T('07:53') });
await W('office', 'office-1');
await wait(800);
OUT.server.n1end = srvLines.length;
write(F.dashTest, FINAL.dashTest);
OUT.tests.t4 = rtest('test/controllers/dashboard_controller_test.rb');
log('T4', /1 failures/.test(OUT.tests.t4) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t4);
write(F.dash, FINAL.dash);
OUT.tests.t5 = rtest('test/controllers/dashboard_controller_test.rb');
log('T5', /0 failures, 0 errors/.test(OUT.tests.t5) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t5);
await wait(1500);
mark('fixed');
await reload('office');
await W('office', 'office-2');
await wait(600);
OUT.server.fixedEnd = srvLines.length;

/* ------------------------------------------------------------------ 4. the field report, live (Turbo Streams): another customer's page gets it → scoped */
write(F.report, V.reportBug);
write(F.dashView, FINAL.dashView);
write(F.portalView, V.portalViewBug);
await wait(1500);
mark('live');
await reload('office');
await W('office', 'office-3');
await open(webCap, 'pa', '/portal/' + TOK.a, { now: T('08:01') });
await W('pa', 'portalA-1');
await open(webCap, 'pb', '/portal/' + TOK.b, { now: T('08:01') });
await W('pb', 'portalB-1');
await open(phoneCap, 'tech', '/technicians/1', { phone: true, now: T('08:02') });
await P('tech-1');
await phoneCap.tap(pages.tech, '報告する', { after: 1500 });
await P('tech-form', { inputs: [['textarea', 'note']] });
await pages.tech.type('textarea', 'フィルターを清掃・2 枚交換');
await pages.tech.select('select[name="report[part_usages_attributes][0][part_id]"]', String(await pages.tech.$eval('select option:nth-child(5)', (o) => o.value)));
await pages.tech.$eval('input[name="report[part_usages_attributes][0][quantity]"]', (e) => { e.value = '2'; });
await P('tech-form-filled');
await Promise.all([pages.tech.waitForNavigation({ waitUntil: 'networkidle2' }), phoneCap.tap(pages.tech, 'css:input[type=submit]', { after: 0 })]);
await wait(2500);
await P('tech-done');
await W('office', 'office-4');
await W('pa', 'portalA-2');
await W('pb', 'portalB-2');
OUT.results.leak = await pages.pb.$eval('#reports', (e) => e.innerText.replace(/\s+/g, ' '));
log('portal B (bug)', OUT.results.leak);
OUT.server.liveEnd = srvLines.length;
write(F.reportTest, FINAL.reportTest);
OUT.tests.t6 = rtest('test/models/report_test.rb');
log('T6', /1 failures/.test(OUT.tests.t6) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t6);
write(F.report, FINAL.report);
write(F.portalView, FINAL.portalView);
OUT.tests.t7 = rtest('test/models/report_test.rb');
log('T7', /0 failures, 0 errors/.test(OUT.tests.t7) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t7);
await wait(1500);
mark('scoped');
await reload('pa');
await W('pa', 'portalA-3');
await reload('pb');
await W('pb', 'portalB-3');
await pages.tech.goto(ORIGIN + '/technicians/4', { waitUntil: 'networkidle2' });
await wait(1000);
await P('tech2-1');
await phoneCap.tap(pages.tech, '報告する', { after: 1500 });
await pages.tech.select('select[name="report[part_usages_attributes][0][part_id]"]', String(await pages.tech.$eval('select option:nth-child(5)', (o) => o.value)));
await pages.tech.$eval('input[name="report[part_usages_attributes][0][quantity]"]', (e) => { e.value = '1'; });
await P('tech2-form');
await Promise.all([pages.tech.waitForNavigation({ waitUntil: 'networkidle2' }), phoneCap.tap(pages.tech, 'css:input[type=submit]', { after: 0 })]);
await wait(2500);
await P('tech2-done');
await W('pa', 'portalA-4');
await W('pb', 'portalB-4');
await W('office', 'office-5');
OUT.results.scopedA = await pages.pa.$eval('#reports', (e) => e.innerText.replace(/\s+/g, ' '));
OUT.results.scopedB = await pages.pb.$eval('#reports', (e) => e.innerText.replace(/\s+/g, ' '));
log('portal A / B (fixed)', OUT.results.scopedA, '|', OUT.results.scopedB);
OUT.server.scopedEnd = srvLines.length;

/* ------------------------------------------------------------------ 5. the report PDF in Chrome's viewer */
step('pdf');
mark('pdf');
const pdfDir = path.join(VIDEO, 'assets/pdf');
fs.mkdirSync(pdfDir, { recursive: true });
const pv = await webCap.browser.newPage();
await pv.setViewport(VIEW);
await pv.goto(`${ORIGIN}/buildings/1/inspection_report?month=2026-11`).catch(() => {});
await wait(5000);
const png = path.join(pdfDir, 'tenken-1-202611.png');
await pv.screenshot({ path: png });
await pv.close();
fs.writeFileSync(path.join(WORK, 'harness/tenken-1-202611.pdf'), Buffer.from(await (await fetch(`${ORIGIN}/buildings/1/inspection_report?month=2026-11`)).arrayBuffer()));
await sharp(png).webp({ quality: 86 }).toFile(png.replace(/\.png$/, '.webp'));
fs.rmSync(png);
await wait(800);
OUT.server.pdfEnd = srvLines.length;

/* ------------------------------------------------------------------ 6. all tests, the commit */
await webCap.finish();
await phoneCap.finish();
stop(server);
stop(jobs);
killPort(PORT);
// the clock in the server's "Started … at" lines → the video's day and time of each phase (the capture ran on another day)
const hhmmss = (v) => [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60].map((n) => String(n).padStart(2, '0')).join(':');
OUT.server.lines = srvLines.map((l) => l.replace(/ at (\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-]\d\d)(\d\d)/, (m, d, t, oh, om) => {
  const ms = Date.parse(`${d}T${t}${oh}:${om}`);
  return ` at 2026-11-14 ${hhmmss(7 * 3600 + 52 * 60 + Math.max(0, Math.round((ms - serverStartMs) / 1000)))} +0900`;
}));
OUT.tests.all = rtest('');
log('ALL', /0 failures, 0 errors/.test(OUT.tests.all) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.all);
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "点検日の計算（月末）・作業指示の自動生成と割り当て・ダッシュボードの N+1・報告の配信をお客様ごとに"', '2026-11-14T07:58:00');
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

const SHOW = ['docs/spec.md', 'Gemfile', 'config/routes.rb', 'config/database.yml', 'config/environments/development.rb', 'config/queue.yml', 'db/seeds.rb', 'db/migrate/20261110090000_create_maintenance.rb',
  'app/models/clock.rb', 'app/models/customer.rb', 'app/models/building.rb', 'app/models/equipment.rb', 'app/models/inspection_plan.rb', 'app/models/technician.rb', 'app/models/absence.rb',
  'app/models/work_order.rb', 'app/models/part.rb', 'app/models/part_usage.rb', 'app/models/technician_assigner.rb', 'app/pdfs/inspection_report_pdf.rb',
  'app/controllers/technicians_controller.rb', 'app/controllers/reports_controller.rb', 'app/controllers/portal_controller.rb', 'app/controllers/inspection_reports_controller.rb',
  'app/helpers/application_helper.rb', 'app/views/layouts/application.html.erb', 'app/views/dashboard/_work_order.html.erb', 'app/views/technicians/show.html.erb',
  'app/views/reports/new.html.erb', 'app/views/portal/_report.html.erb', 'test/models/technician_assigner_test.rb', 'test/pdfs/inspection_report_pdf_test.rb', 'test/test_helper.rb'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.recurring]: V.recurringStart, [F.dash]: V.dashBug, [F.report]: V.reportStart, [F.dashView]: V.dashViewStart, [F.portalView]: V.portalViewStart });
const after = { scheduleBug: V.scheduleBug, schedule: FINAL.schedule, scheduleTest: FINAL.scheduleTest, job: FINAL.job, jobTest: FINAL.jobTest, recurring: FINAL.recurring,
  dash: FINAL.dash, dashTest: FINAL.dashTest, reportBug: V.reportBug, report: FINAL.report, reportTest: FINAL.reportTest, dashView: FINAL.dashView, portalViewBug: V.portalViewBug, portalView: FINAL.portalView };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/sys-facility-maintenance/tenken) as the video shows them — generated by tools/snapshots/sys-facility-maintenance/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\tenken); the port → 3000; this PC's name → DEV-PC;
// the clock in the server's "Started … at" lines → the video's day (the capture ran on another day)
const PB = PROJ.replace(/\//g, '\\'), PF = PROJ.replace(/\\/g, '/');
const host = execSync('hostname', { encoding: 'utf8' }).trim();
const shownText = (t) => t.split(PB).join('C:\\dev\\tenken').split(PF).join('C:/dev/tenken').split(':' + PORT).join(':3000').split(' ' + PORT).join(' 3000')
  .split(host).join('DEV-PC');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (Minitest, bin/rails db:prepare / runner / server, bin/jobs, the development log, git) — generated by tools/snapshots/sys-facility-maintenance/capture.mjs (paths shown as C:\\dev\\tenken, port ${PORT} as 3000, the PC's name as DEV-PC, the server log's clock on the video's day) */\nwindow.OUTPUTS = ${JSON.stringify(OUT, (k, v) => (typeof v === 'string' ? shownText(v) : v), 1)};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
