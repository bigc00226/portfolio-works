/*
 * ai-rag-knowledge: writes the video's data from the REAL project and its recorded runs
 *   node tools/snapshots/ai-rag-knowledge/build-video.js
 *
 * The project (a self-developed RAG chat — 社内ナレッジ窓口) lives outside this repo:
 *   C:/Users/Administrator/Documents/movie-work/ai-rag-knowledge   (npm i / npm run index / npm run eval / npm test / npm run dev)
 * Its .runs/ folder holds what was recorded while developing it for real:
 *   chunk.v1.mjs / chunk.test.v1.mjs / eval.v1.mjs   the first version (fixed-size chunks), as typed in the video
 *   test-v1.txt index-v1.txt eval-v1.txt show-v1.txt    its outputs (npm test / npm run index / npm run eval / show-chunk)
 *   test-v2.txt index-v2.txt eval-v2.txt                after the section-aware chunker
 *   eval-v3.txt                                         after the glossary (query expansion)
 *   ask-out.txt                                         node scripts/ask.mjs with 6 questions the rules do not cover
 *   demo-runs.json                                      the chat questions run through the real page (embed in Chrome, search)
 *   dev.txt                                             npm run dev (record-dev.mjs)
 *   net.json                                            DevTools › Network of the chat page (net-record.mjs)
 * Writes public/videos/ai-rag-knowledge/js/{files,runs,app-src}.js and assets/favicon.svg (the app's own favicon)
 */
const fs = require('fs');
const path = require('path');

const P = 'C:/Users/Administrator/Documents/movie-work/ai-rag-knowledge';
const OUT = path.join(__dirname, '..', '..', '..', 'public', 'videos', 'ai-rag-knowledge', 'js');
const rd = (p) => fs.readFileSync(path.join(P, p), 'utf8').replace(/\r\n/g, '\n');
const lines = (p) => rd(p).replace(/\n+$/, '').split('\n');

// --- the code (final state) and the states the video passes through
const FILES = {};
for (const p of [
  'package.json', 'README.md', '.env.example', '.gitignore', 'server.mjs', 'notes/request.md',
  'docs/shugyo-kisoku.md', 'docs/keihi-seisan.md', 'docs/it-guide.md', 'eval/questions.json',
  'src/docs.mjs', 'src/static.mjs', 'src/embedder.mjs', 'src/search.mjs', 'src/chunk.mjs', 'src/synonyms.mjs', 'src/llm.mjs',
  'scripts/build-index.mjs', 'scripts/eval.mjs', 'scripts/ask.mjs', 'scripts/show-chunk.mjs', 'scripts/fetch-assets.mjs',
  'test/chunk.test.mjs', 'public/index.html', 'public/app.css', 'public/app.js', 'public/render.js', 'public/embed.js', 'public/embed.html',
]) FILES[p] = rd(p);
const STATES = {
  chunkV1: rd('.runs/chunk.v1.mjs'),
  testV1: rd('.runs/chunk.test.v1.mjs'),
  evalV1: rd('.runs/eval.v1.mjs'),
};
// app.js before the "not found" threshold (the video adds it after the out-of-scope test)
const app = FILES['public/app.js'];
const thr = app.indexOf('// これより低い類似度しかなければ');
const thrEnd = app.indexOf('const THRESHOLD = 0.82;\n\n') + 'const THRESHOLD = 0.82;\n\n'.length;
let pre = app.slice(0, thr) + app.slice(thrEnd);
pre = pre.replace("  if (top[0].score < THRESHOLD) return renderNotFound(el, { best: top[0], debug });\n", '')
  .replace(', threshold: THRESHOLD', '')
  .replace("import { renderIndexInfo, renderUser, renderThinking, renderAnswer, renderNotFound } from './render.js';", "import { renderIndexInfo, renderUser, renderThinking, renderAnswer } from './render.js';");
STATES.appV1 = pre;
if (pre === app || /THRESHOLD/.test(pre)) throw new Error('app.js: could not derive the version without the threshold');

// --- outputs: real text lines (npm prints a blank line first)
const RUNS = {};
for (const k of ['test-v1', 'test-v2', 'index-v1', 'index-v2', 'eval-v1', 'eval-v2', 'eval-v3', 'show-v1', 'dev']) {
  RUNS[k.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = lines(`.runs/${k}.txt`);
}
// node scripts/ask.mjs "<6 questions the rules do not cover>"  (.runs/ask-out.txt; re-run 2026-11-26: identical)
RUNS.askQs = ['社員食堂の今日のメニューは？', '健康診断はいつありますか？', '会社の駐車場は使えますか？', 'インフルエンザの予防接種の補助はありますか？', '引っ越したら何か手続きが必要ですか？', '名刺を作りたい'];
RUNS.ask = lines('.runs/ask-out.txt');
if (!RUNS.askQs.every((q) => RUNS.ask.includes(q))) throw new Error('ask-out.txt does not hold the questions of askQs');
const demo = JSON.parse(rd('.runs/demo-runs.json'));
RUNS.demo = demo.res;
// DevTools › Network of the chat page (net-record.mjs): [name, status, type, initiator, transferred bytes, ms] in the
// order Chrome lists them (by start); the page's body for POST /api/answer as the page sent it
const net = JSON.parse(rd('.runs/net.json'));
RUNS.net = {};
for (const k of ['load', 'q1', 'reload', 'q4']) RUNS.net[k] = net[k].slice().sort((a, b) => a.t0 - b.t0).map((r) => [r.name, r.status, r.type, r.initiator, r.size, r.ms]);
RUNS.payload = JSON.parse(net.payload);

// --- the chat page: its real HTML / CSS / render.js (drawn in a frame, fed with the recorded runs) + the index's
// summary for the side bar (model, dimensions, chunks per document — data/index.json; its build time is the video's)
const index = JSON.parse(rd('data/index.json'));
const titles = [];
for (const c of index.chunks) { const t = titles.find((x) => x[0] === c.title); if (t) t[1]++; else titles.push([c.title, 1]); }
const APP = {
  html: FILES['public/index.html'], css: FILES['public/app.css'], render: FILES['public/render.js'],
  index: { model: index.model, dims: index.dims, titles },
};
fs.mkdirSync(path.join(OUT, '..', 'assets'), { recursive: true });
fs.copyFileSync(path.join(P, 'public/favicon.svg'), path.join(OUT, '..', 'assets', 'favicon.svg'));

const banner = (what) => `/* ${what} — generated by tools/snapshots/ai-rag-knowledge/build-video.js from the real project (do not edit) */\n`;
fs.writeFileSync(path.join(OUT, 'files.js'), banner('the project\'s files') + `window.FILES = ${JSON.stringify({ files: FILES, states: STATES })};\n`);
fs.writeFileSync(path.join(OUT, 'runs.js'), banner('what the commands printed / what the page found') + `window.RUNS = ${JSON.stringify(RUNS)};\n`);
fs.writeFileSync(path.join(OUT, 'app-src.js'), banner('the chat page (public/index.html, app.css, render.js)') + `window.APP = ${JSON.stringify(APP)};\n`);
console.log('files', Object.keys(FILES).length, '| runs', Object.keys(RUNS).join(' '), '| demo', Object.keys(RUNS.demo).join(' '));
