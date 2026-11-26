/*
 * Copies what the video shows from the real project (C:/Users/Administrator/Documents/movie-work/ai-receipt-ocr) into
 * public/videos/ai-receipt-ocr: the code as written (final and the earlier stages the video goes through), the outputs
 * recorded by really running it (video/record.mjs: npm install, the OCR runs, npm test at each stage, git), and the
 * sample images. Writes js/src.js (window.RJ_SRC).
 *   node tools/snapshots/ai-receipt-ocr/build-src.js   (then node tools/webp.js ai-receipt-ocr)
 * The only change to the outputs: the project's folder on this PC → C:\dev\receipt-journal (the folder the video shows).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..');
const P = process.env.RJ_PROJECT || 'C:/Users/Administrator/Documents/movie-work/ai-receipt-ocr';
const DIR = path.join(ROOT, 'public/videos/ai-receipt-ocr');
const read = (rel) => fs.readFileSync(path.join(P, rel), 'utf8');

const FILES = [
  '.gitignore', 'README.md', 'package.json', 'docs/plan.md', 'data/history.csv', 'samples/README.md',
  'scripts/make-samples.mjs', 'scripts/ocr-samples.mjs',
  'src/ocr.js', 'src/preprocess.js', 'src/normalize.js', 'src/invoice-number.js', 'src/extract.js', 'src/classify.js', 'src/journal.js', 'src/pipeline.js',
  'test/invoice-number.test.js', 'test/extract.test.js', 'test/journal.test.js',
  'test/fixtures/cafe-photo-20261102.txt', 'test/fixtures/invoice-hinata-1031.txt', 'test/fixtures/mart-20261104.txt', 'test/fixtures/taxi-20261104.txt',
  'server.js', 'public/index.html', 'public/app.css', 'public/app.js',
];
const files = {};
for (const f of FILES) files[f] = read(f).replace(/\r\n/g, '\n');

const pkg0 = JSON.parse(files['package.json']);
delete pkg0.dependencies;
const v0 = { 'package.json': JSON.stringify(pkg0, null, 2) + '\n' };
const v1 = { 'src/extract.js': read('stages/v1/src/extract.js'), 'src/normalize.js': read('stages/v1/src/normalize.js'), 'scripts/ocr-samples.mjs': read('stages/v1/scripts/ocr-samples.mjs') };
const v2 = { 'src/extract.js': read('stages/v2/src/extract.js') };

const winP = P.replace(/\//g, '\\');
const local = (s) => s.replace(/\r/g, '')
  .replace(/file:\/\/\/C:\/Users\/Administrator\/Documents\/movie-work\/ai-receipt-ocr(\/\.work\/stages\/t\d)?\//g, 'file:///C:/dev/receipt-journal/')
  .split(winP + '\\.work\\stages').join('C:\\dev\\receipt-journal')
  .split(winP).join('C:\\dev\\receipt-journal')
  .split(P).join('C:/dev/receipt-journal');
const OUTS = { npm: 'npm-install.txt', ocr1: 'ocr-1.txt', ocr2: 'ocr-2.txt', t1: 'test-t1.txt', t2: 'test-t2.txt', t3: 'test-t3.txt', t4: 'test-t4.txt', git: 'git.txt' };
const out = {};
for (const [k, f] of Object.entries(OUTS)) {
  const t = local(read('video/out/' + f));
  if (/movie-work|Administrator/.test(t)) throw new Error('a local path is left in ' + f);
  out[k] = t.replace(/\n+$/, '').split('\n');
}
const pkgAfter = read('video/out/package-after-install.json');
if (pkgAfter.replace(/\r\n/g, '\n') !== files['package.json']) console.warn('note: package.json after `npm install` differs from the project\'s package.json');

const SRC = { project: 'C:\\dev\\receipt-journal', files, v0, v1, v2, out };
fs.mkdirSync(path.join(DIR, 'js'), { recursive: true });
fs.writeFileSync(path.join(DIR, 'js/src.js'), '/* receipt-journal: the code and the recorded outputs (tools/snapshots/ai-receipt-ocr/build-src.js) — generated, do not edit */\nwindow.RJ_SRC = ' + JSON.stringify(SRC) + ';\n');

// the sample images the video opens in Chrome are the ones the app captured (assets/app/files/, assets/app/pre/ —
// byte-for-byte the files of samples/ and their preprocessed version), so nothing is copied here
console.log('wrote js/src.js', (fs.statSync(path.join(DIR, 'js/src.js')).size / 1024).toFixed(0) + ' KB', '— files', Object.keys(files).length, '— outputs', Object.keys(out).join(' '));
