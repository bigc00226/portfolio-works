/*
 * Copies what the video shows from the real project (C:/Users/Administrator/Documents/movie-work/ai-demand-forecast) into
 * public/videos/ai-demand-forecast/js/src.js (window.DF_SRC): the code as written (final, and the earlier stages the video
 * goes through: stages/v1, stages/v2) and the outputs recorded by really running each stage (video/record.mjs).
 *   node tools/snapshots/ai-demand-forecast/build-src.js
 * The only change to the outputs: the project's folder on this PC → C:\dev\prep-forecast (the folder the video shows).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..');
const P = process.env.DF_PROJECT || 'C:/Users/Administrator/Documents/movie-work/ai-demand-forecast';
const DIR = path.join(ROOT, 'public/videos/ai-demand-forecast');
const read = (rel) => fs.readFileSync(path.join(P, rel), 'utf8').replace(/\r\n/g, '\n');

const FILES = [
  '.gitignore', 'README.md', 'package.json', 'docs/plan.md', 'docs/model.md',
  'data/README.md', 'data/pos-daily.csv', 'data/weather.csv', 'data/events.csv', 'data/recipes.csv', 'data/stock.csv',
  'src/calendar.js', 'src/data.js', 'src/metrics.js', 'src/baseline.js', 'src/features.js', 'src/model.js', 'src/backtest.js', 'src/forecast.js', 'src/prep.js',
  'scripts/backtest.mjs', 'scripts/forecast.mjs',
  'test/metrics.test.js', 'test/features.test.js', 'test/prep.test.js',
  'server.js', 'public/index.html', 'public/app.css', 'public/app.js',
];
const files = Object.fromEntries(FILES.map((f) => [f, read(f)]));
const pkg0 = JSON.parse(files['package.json']);
delete pkg0.dependencies;
const v0 = { 'package.json': JSON.stringify(pkg0, null, 2) + '\n' };
const v1 = {
  'src/metrics.js': read('stages/v1/metrics.js'), 'src/backtest.js': read('stages/v1/backtest.js'), 'scripts/backtest.mjs': read('stages/v1/backtest.mjs'),
  'src/calendar.js': read('stages/v1/calendar.js'), 'src/features.js': read('stages/v1/features.js'), 'test/features.test.js': read('stages/v1/features.test.txt'),
};
const v2 = { 'src/backtest.js': read('stages/v2/backtest.js'), 'scripts/backtest.mjs': read('stages/v2/backtest.mjs'), 'src/features.js': read('stages/v2/features.js') };

const winP = P.replace(/\//g, '\\');
const local = (s) => s.replace(/\r/g, '')
  .replace(/file:\/\/\/C:\/Users\/Administrator\/Documents\/movie-work\/ai-demand-forecast(\/\.work\/stages\/b\d)?\//g, 'file:///C:/dev/prep-forecast/')
  .split(winP + '\\.work\\stages').join('C:\\dev\\prep-forecast')
  .split(winP).join('C:\\dev\\prep-forecast')
  .split(P).join('C:/dev/prep-forecast');
const out = {};
for (const f of fs.readdirSync(path.join(P, 'video/out')).filter((x) => x.endsWith('.txt'))) {
  const t = local(read('video/out/' + f));
  if (/movie-work|Administrator/.test(t)) throw new Error('a local path is left in ' + f);
  out[f.replace(/\.txt$/, '')] = t.replace(/\n+$/, '').split('\n');
}
if (read('video/out/package-after-install.json') !== files['package.json']) console.warn('note: package.json after `npm install` differs from the project\'s');

fs.mkdirSync(path.join(DIR, 'js'), { recursive: true });
fs.writeFileSync(path.join(DIR, 'js/src.js'), '/* prep-forecast: the code and the recorded outputs (tools/snapshots/ai-demand-forecast/build-src.js) — generated, do not edit */\nwindow.DF_SRC = ' + JSON.stringify({ project: 'C:\\dev\\prep-forecast', files, v0, v1, v2, out }) + ';\n');
console.log('wrote js/src.js', (fs.statSync(path.join(DIR, 'js/src.js')).size / 1024).toFixed(0) + ' KB — files', FILES.length, '— outputs', Object.keys(out).join(' '));
