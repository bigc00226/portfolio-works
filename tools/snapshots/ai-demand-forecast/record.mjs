// Records the real outputs the video shows (not part of the project shown in the video). Each stage is a copy of the
// project (src, scripts, test, data, package.json; node_modules linked) with the files of that stage (stages/<name>/…)
// laid over it, and the commands really run in it. Outputs go to video/out/<stage>-<n>.txt as printed (stdout + stderr).
//   node video/record.mjs [stage …]      (no stage: all)   ·   node video/record.mjs npm   ·   node video/record.mjs git
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const OUT = path.join(ROOT, 'video/out');
const WORK = path.join(ROOT, '.work/stages');
fs.mkdirSync(OUT, { recursive: true });
const sh = (cmd, cwd) => { const r = spawnSync(cmd + ' 2>&1', { cwd, shell: true, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
function copyDir(from, to, filter = () => true) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (!filter(a)) continue;
    if (e.isDirectory()) copyDir(a, b, filter); else fs.copyFileSync(a, b);
  }
}

/** the stages the video goes through: files laid over the final project (null: the file does not exist yet), commands */
const V = (p) => fs.readFileSync(path.join(ROOT, 'stages', p), 'utf8');
const STAGES = {
  // 2 — baseline, MAPE over every day (closed days are 0 in the series)
  b1: { files: { 'src/metrics.js': V('v1/metrics.js'), 'src/backtest.js': V('v1/backtest.js'), 'scripts/backtest.mjs': V('v1/backtest.mjs'), 'src/features.js': null, 'src/model.js': null, 'src/calendar.js': V('v1/calendar.js'), 'test': null }, run: ['node scripts/backtest.mjs'] },
  // 2 — WAPE, closed days not predicted
  b2: { files: { 'src/backtest.js': V('v2/backtest.js'), 'scripts/backtest.mjs': V('v2/backtest.mjs'), 'src/features.js': null, 'src/model.js': null, 'src/calendar.js': V('v1/calendar.js'), 'test': null }, run: ['node scripts/backtest.mjs'] },
  // 3 — the model, first features (a centred moving average: leakage)
  b3: { files: { 'src/features.js': V('v1/features.js'), 'src/calendar.js': V('v1/calendar.js'), 'test/features.test.js': V('v1/features.test.txt'), 'test/prep.test.js': null }, run: ['node scripts/backtest.mjs', 'npm test'] },
  // 3 — the leakage fixed
  b4: { files: { 'src/features.js': V('v2/features.js'), 'src/calendar.js': V('v1/calendar.js'), 'test/features.test.js': V('v1/features.test.txt'), 'test/prep.test.js': null }, run: ['npm test', 'node scripts/backtest.mjs', 'node scripts/backtest.mjs --worst'] },
  // 4 — holidays (final features)
  b5: { files: { 'test/prep.test.js': null }, run: ['npm test', 'node scripts/backtest.mjs --worst'] },
  // 5 — the prep quantities, everything
  b6: { files: {}, run: ['npm test', 'node scripts/backtest.mjs', 'node scripts/forecast.mjs'] },
};

const want = process.argv.slice(2);
for (const [name, st] of Object.entries(STAGES)) {
  if (want.length && !want.includes(name)) continue;
  const dir = path.join(WORK, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const d of ['src', 'scripts', 'test', 'data']) copyDir(path.join(ROOT, d), path.join(dir, d));
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'));
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  for (const [f, text] of Object.entries(st.files)) {
    const p = path.join(dir, f);
    if (text == null) fs.rmSync(p, { recursive: true, force: true }); else fs.writeFileSync(p, text);
  }
  st.run.forEach((cmd, k) => {
    const r = sh(cmd, dir);
    fs.writeFileSync(path.join(OUT, `${name}-${k + 1}.txt`), r.out);
    console.log(`── ${name}-${k + 1}: ${cmd} (exit ${r.code})\n${r.out.split('\n').slice(0, 40).join('\n')}`);
  });
}

/* npm install of the holiday package, in an empty copy of the project */
if (want.includes('npm')) {
  const dir = path.join(ROOT, '.work/npm-rec');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  delete pkg.dependencies;
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  const r = sh('npm install @holiday-jp/holiday_jp', dir);
  fs.writeFileSync(path.join(OUT, 'npm-install.txt'), r.out);
  fs.writeFileSync(path.join(OUT, 'package-after-install.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  console.log(r.out);
}

/* git: the project at the start of the video (one commit), then all of it */
export const START_FILES = ['.gitignore', 'README.md', 'package.json', 'docs/plan.md', 'data/README.md', 'data/pos-daily.csv', 'data/weather.csv', 'data/events.csv', 'data/recipes.csv', 'data/stock.csv'];
if (want.includes('git')) {
  const dir = path.join(ROOT, '.work/git-rec');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const put = (rel, text) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); if (text != null) fs.writeFileSync(p, text); else fs.copyFileSync(path.join(ROOT, rel), p); };
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  delete pkg.dependencies;
  for (const f of START_FILES) put(f, f === 'package.json' ? JSON.stringify(pkg, null, 2) + '\n' : null);
  const g = (cmd) => { const r = sh(cmd, dir); if (r.code) throw new Error(cmd + '\n' + r.out); return r.out; };
  g('git init -q -b main'); g('git config user.name "prep-forecast"'); g('git config user.email "dev@localhost"'); g('git config core.autocrlf false');
  g('git add -A'); g('git commit -q -m "企画メモ・POS の日報・天気・イベント・レシピ・在庫（すべて架空）"');
  for (const f of ['.gitignore', 'README.md', 'package.json', 'package-lock.json', 'server.js']) put(f);
  for (const d of ['docs', 'data', 'scripts', 'src', 'test', 'public']) copyDir(path.join(ROOT, d), path.join(dir, d));
  g('git add -A');
  const out = g('git commit -m "需要予測（リッジ回帰・祝日・バックテスト）と仕込み量のダッシュボード"');
  fs.writeFileSync(path.join(OUT, 'git.txt'), out);
  console.log(out);
}
