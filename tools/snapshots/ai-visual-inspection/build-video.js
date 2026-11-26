/*
 * ai-visual-inspection: writes the video's data from the REAL project and its recorded runs
 *   node tools/snapshots/ai-visual-inspection/build-video.js
 *
 * The project (a self-developed visual inspection of aluminium caps — 外観検査ステーション) lives outside this repo:
 *   C:/Users/Administrator/Documents/movie-work/ai-visual-inspection
 *   (npm run images / npm test / npm run fit / npm run eval / npm run dev)
 * Its .runs/ folder holds what was recorded while developing it for real (record.mjs runs every stage again):
 *   features.v1.js     preprocessing = resize only (the final public/features.js adds align())   → fit-v1, eval-v1
 *   patchcore.v1.mjs / fit.v1.mjs / patchcore.test.v1.mjs   the nearest patch anywhere in a thinned memory (coreset)
 *                      with align()                                                              → fit-v2, eval-v2
 *   fit.v2.mjs         + the final src/patchcore.mjs and test: only the same position (training: the lab's 40)
 *                                                                          → test-v2, fit-v3, eval-v3, station-line1.json
 *   (the final scripts/fit.mjs adds the line camera's 20 good parts)       → fit-v4, eval-v4, station-line2.json
 *   images.txt test-v1.txt test-v3.txt git-status.txt git.txt dev-line1.txt (npm run dev)
 * Writes public/videos/ai-visual-inspection/js/{files,runs,app-src}.js, assets/favicon.svg,
 * assets/line/*.jpg (the aligned views the station page made) and assets/data/*.jpg (the 学習データ view, resized)
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const P = 'C:/Users/Administrator/Documents/movie-work/ai-visual-inspection';
const VID = path.join(__dirname, '..', '..', '..', 'public', 'videos', 'ai-visual-inspection');
const OUT = path.join(VID, 'js');
const rd = (p) => fs.readFileSync(path.join(P, p), 'utf8').replace(/\r\n/g, '\n');
const lines = (p) => rd(p).replace(/\n+$/, '').split('\n');

(async () => {
  // --- the code (final state) and the states the video passes through
  const FILES = {};
  for (const p of [
    'package.json', 'README.md', '.gitignore', 'notes/request.md', 'server.mjs', 'data/labels.csv',
    'scripts/make-images.mjs', 'scripts/fit.mjs', 'scripts/eval.mjs',
    'src/static.mjs', 'src/features.mjs', 'src/labels.mjs', 'src/metrics.mjs', 'src/patchcore.mjs',
    'public/features.js', 'public/features.html', 'public/index.html', 'public/app.css', 'public/app.js', 'public/render.js',
    'test/patchcore.test.mjs',
  ]) FILES[p] = rd(p);
  const STATES = {
    featuresV1: rd('.runs/features.v1.js'), patchcoreV1: rd('.runs/patchcore.v1.mjs'), testV1: rd('.runs/patchcore.test.v1.mjs'),
    fitV1: rd('.runs/fit.v1.mjs'), fitV2: rd('.runs/fit.v2.mjs'),
  };
  if (STATES.featuresV1 === FILES['public/features.js'] || STATES.patchcoreV1 === FILES['src/patchcore.mjs'] || STATES.fitV2 === FILES['scripts/fit.mjs']) throw new Error('the project is not in its final state (run .runs/record.mjs)');

  // --- outputs: real text lines (npm prints a blank line first)
  const RUNS = {};
  for (const k of ['images', 'test-v1', 'fit-v1', 'eval-v1', 'fit-v2', 'eval-v2', 'test-v2', 'fit-v3', 'eval-v3', 'fit-v4', 'eval-v4', 'test-v3', 'git-status', 'git']) {
    RUNS[k.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = lines(`.runs/${k}.txt`).filter((l) => !/could not be terminated|no running instance of the task|^Reason: /.test(l));
  }
  RUNS.dev = lines('.runs/dev-line1.txt').filter((l) => !/^\[line\]/.test(l));

  // --- what the station page judged (window.RESULTS), before and after the light fix; its views → assets/line/
  fs.mkdirSync(path.join(VID, 'assets', 'line'), { recursive: true });
  fs.mkdirSync(path.join(VID, 'assets', 'data'), { recursive: true });
  RUNS.station = {};
  let samples = null;
  for (const run of ['line1', 'line2']) {
    const j = JSON.parse(rd(`.runs/station-${run}.json`));
    samples = samples || j.samples;
    RUNS.station[run] = { th: j.th, items: [] };
    RUNS.station[run].items = j.results.map((r) => {
      const file = `assets/line/${run}-${r.id}.jpg`;
      fs.writeFileSync(path.join(VID, file), Buffer.from(r.view.split(',')[1], 'base64'));
      return { id: r.id, time: r.time, score: +r.score.toFixed(4), ng: r.ng, heat: r.heat.map((v) => +v.toFixed(3)), view: file };
    });
  }
  // the 学習データ view: what /api/samples returned, the images resized for the frame
  for (const g of samples) {
    for (const it of g.items) {
      const rel = it.src.replace(/^\/data\/images\//, '');
      const file = `assets/data/${rel.replace('/', '-').replace(/\.png$/, '.jpg')}`;
      await sharp(path.join(P, 'data', 'images', rel)).resize(224, 224).jpeg({ quality: 86 }).toFile(path.join(VID, file));
      it.src = file;
    }
  }
  RUNS.samples = samples;

  // --- the station page: its real HTML / CSS / render.js (drawn in a frame, fed with the recorded results)
  const APP = { html: FILES['public/index.html'], css: FILES['public/app.css'], render: FILES['public/render.js'] };
  fs.copyFileSync(path.join(P, 'public/favicon.svg'), path.join(VID, 'assets', 'favicon.svg'));

  const banner = (what) => `/* ${what} — generated by tools/snapshots/ai-visual-inspection/build-video.js from the real project (do not edit) */\n`;
  fs.writeFileSync(path.join(OUT, 'files.js'), banner('the project\'s files') + `window.FILES = ${JSON.stringify({ files: FILES, states: STATES })};\n`);
  fs.writeFileSync(path.join(OUT, 'runs.js'), banner('what the commands printed / what the station page judged') + `window.RUNS = ${JSON.stringify(RUNS)};\n`);
  fs.writeFileSync(path.join(OUT, 'app-src.js'), banner('the station page (public/index.html, app.css, render.js)') + `window.APP = ${JSON.stringify(APP)};\n`);
  console.log('files', Object.keys(FILES).length, '| runs', Object.keys(RUNS).join(' '), '| station', RUNS.station.line1.items.length, RUNS.station.line2.items.length);
})();
