// A copy of video/record.mjs of the project folder (C:/Users/Administrator/Documents/movie-work/ai-receipt-ocr) — it runs
// there (node video/record.mjs), not from this repository. Kept here so the repository shows how the outputs were recorded.
// Records the real outputs the video shows (not part of the project shown in the video).
//   node video/record.mjs [tests] [ocr] [npm]
// - tests: the extractor at the stages the video goes through, each really run with `npm test` in its own copy
//          t1 = v1 (naive normalize, no amount check, no 和暦) · t2 = v2 (OCR-tolerant normalize + amount check)
//          t3 = v3 (+ 和暦) · t4 = + the journal tests
// - ocr:   scripts/ocr-samples.mjs before preprocessing (stages/v1) and after (the final script)
// - npm:   `npm install tesseract.js @tesseract.js-data/jpn jimp@1` in an empty copy of the project
// Everything goes to video/out/*.txt as printed (stdout + stderr).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const OUT = path.join(ROOT, 'video/out');
const WORK = path.join(ROOT, '.work/stages');
fs.mkdirSync(OUT, { recursive: true });
const what = process.argv.slice(2);
const want = (k) => !what.length || what.includes(k);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const cut = (text, piece, label) => {
  if (!text.includes(piece)) throw new Error('stage text: not found — ' + label);
  return text.replace(piece, '');
};

/* ---------------------------------------------------------------- extract.js at each stage (from the final one) */
const FINAL = read('src/extract.js');
const WAREKI_ERAS = "const ERAS = { 令和: 2018, 平成: 1988, R: 2018, H: 1988 };\n";
const WAREKI = "    // 和暦：令和8年11月4日・R8.11.4\n    m = src.match(/(令和|平成|R|H)\\s*(\\d{1,2}|元)\\s*[年.]\\s*(\\d{1,2})\\s*[月.]\\s*(\\d{1,2})/);\n    if (m) return `${ERAS[m[1]] + (m[2] === '元' ? 1 : Number(m[2]))}-${pad(m[3])}-${pad(m[4])}`;\n";
const V2 = cut(cut(FINAL, WAREKI_ERAS, 'ERAS'), WAREKI, 'wareki');
const CHECK_CALL = '  checkAmounts(doc);\n';
const CHECK_FN = V2.slice(V2.indexOf('\nconst floorTax'));
const V1 = cut(cut(cut(V2, CHECK_FN, 'checkAmounts()'), CHECK_CALL, 'checkAmounts call'), '|^合(?=\\s)', 'total line');
fs.writeFileSync(path.join(ROOT, 'stages/v2/src/extract.js'), V2);
fs.writeFileSync(path.join(ROOT, 'stages/v1/src/extract.js'), V1 + (V1.endsWith('\n') ? '' : '\n'));

/* ---------------------------------------------------------------- npm test at each stage */
function copyDir(from, to, filter = () => true) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (!filter(a)) continue;
    if (e.isDirectory()) copyDir(a, b, filter); else fs.copyFileSync(a, b);
  }
}
function stage(name, { extract, normalize, journal }) {
  const dir = path.join(WORK, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'));
  copyDir(path.join(ROOT, 'src'), path.join(dir, 'src'));
  copyDir(path.join(ROOT, 'data'), path.join(dir, 'data'), (p) => !/journal\.csv$/.test(p));
  copyDir(path.join(ROOT, 'test'), path.join(dir, 'test'), (p) => journal || !/journal\.test\.js$/.test(p));
  if (extract) fs.writeFileSync(path.join(dir, 'src/extract.js'), extract);
  if (normalize) fs.writeFileSync(path.join(dir, 'src/normalize.js'), normalize);
  return dir;
}
const sh = (cmd, cwd) => {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
};
if (want('tests')) {
  const STAGES = {
    t1: { extract: V1, normalize: read('stages/v1/src/normalize.js') },
    t2: { extract: V2 },
    t3: {},
    t4: { journal: true },
  };
  for (const [k, o] of Object.entries(STAGES)) {
    const dir = stage(k, o);
    const r = sh('npm test 2>&1', dir);
    fs.writeFileSync(path.join(OUT, `test-${k}.txt`), r.out);
    console.log(`${k}: exit ${r.code} — ${r.out.split('\n').filter((l) => /^ℹ (pass|fail)/.test(l)).join(' ')}`);
  }
}

/* ---------------------------------------------------------------- OCR before / after preprocessing */
if (want('ocr')) {
  const tmp = path.join(ROOT, 'scripts/ocr-samples.v1.tmp.mjs');
  fs.copyFileSync(path.join(ROOT, 'stages/v1/scripts/ocr-samples.mjs'), tmp);
  let r = sh('node scripts/ocr-samples.v1.tmp.mjs 2>&1', ROOT);
  fs.rmSync(tmp);
  fs.writeFileSync(path.join(OUT, 'ocr-1.txt'), r.out);
  console.log('ocr-1: exit', r.code, r.out.split('\n').filter((l) => l.startsWith('===')).join(' / '));
  r = sh('node scripts/ocr-samples.mjs 2>&1', ROOT);
  fs.writeFileSync(path.join(OUT, 'ocr-2.txt'), r.out);
  console.log('ocr-2: exit', r.code, r.out.split('\n').filter((l) => l.startsWith('===')).join(' / '));
}

/* ---------------------------------------------------------------- npm install */
if (want('npm')) {
  const dir = path.join(ROOT, '.work/npm-rec');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const pkg = JSON.parse(read('package.json'));
  delete pkg.dependencies;
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  const r = sh('npm install tesseract.js @tesseract.js-data/jpn jimp@1 2>&1', dir);
  fs.writeFileSync(path.join(OUT, 'npm-install.txt'), r.out);
  fs.writeFileSync(path.join(OUT, 'package-after-install.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  console.log('npm: exit', r.code, JSON.stringify(r.out.slice(-300)));
}

/* ---------------------------------------------------------------- git: the project at the start of the video, then all of it */
export const START_FILES = ['.gitignore', 'README.md', 'docs/plan.md', 'package.json', 'data/history.csv', 'scripts/make-samples.mjs',
  'samples/README.md', 'samples/cafe-photo-20261102.jpg', 'samples/invoice-hinata-1031.png', 'samples/mart-20261104.png', 'samples/taxi-20261104.png'];
export const FINAL_DIRS = ['docs', 'data', 'samples', 'scripts', 'src', 'test', 'public'];
export const FINAL_FILES = ['.gitignore', 'README.md', 'package.json', 'package-lock.json', 'server.js'];
if (want('git')) {
  const dir = path.join(ROOT, '.work/git-rec');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); if (text != null) fs.writeFileSync(path.join(dir, rel), text); else fs.copyFileSync(path.join(ROOT, rel), path.join(dir, rel)); };
  const pkg = JSON.parse(read('package.json'));
  delete pkg.dependencies;
  for (const f of START_FILES) put(f, f === 'package.json' ? JSON.stringify(pkg, null, 2) + '\n' : null);
  const g = (cmd) => { const r = sh(cmd + ' 2>&1', dir); if (r.code) throw new Error(cmd + '\n' + r.out); return r.out; };
  g('git init -q -b main');
  g('git config user.name "receipt-journal"');
  g('git config user.email "dev@localhost"');
  g('git config core.autocrlf false');
  g('git add -A');
  g('git commit -q -m "企画メモ・サンプル・過去の仕訳（すべて架空）"');
  for (const f of FINAL_FILES) put(f);
  for (const d of FINAL_DIRS) copyDir(path.join(ROOT, d), path.join(dir, d), (p) => !/journal\.csv$/.test(p));
  g('git add -A');
  const out = g('git commit -m "OCR（tesseract.js）・写真の前処理・項目の抽出・仕訳 CSV・確認画面"');
  fs.writeFileSync(path.join(OUT, 'git.txt'), out);
  console.log(out);
}
