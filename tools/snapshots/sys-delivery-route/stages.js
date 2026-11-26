// The stages of the project (project/) as the video goes through them — shared by capture.js (which writes each stage
// into the work folder and runs it) and by the video (js/project-src.js carries the same data and function).
//
//   stage 0  the code as typed in the video, with its three mistakes
//   stage 1  早く着いても待たずに渡していた → 指定の始まりまで待つ（schedule.ts）
//   stage 2  2-opt が走行時間だけを見て、時間指定に遅れる並びも採用していた → 守れる並びだけ ＋ そのテスト
//   stage 3  一方通行を両方向に通れる道として扱っていた → a → b だけ ＋ そのテスト = project/ as it is
// start: stage 0 without the parts the video types (the project as it was when the video begins).

/** a mistake: `good` (in project/) is `bad` before stage `n`; `remove`: the file does not exist before stage `n` */
const BUGS = [
  {
    n: 1, file: 'src/schedule.ts',
    good: '    const begin = Math.max(arrive, o.from); // 指定の時間より早く着いたら待つ\n',
    bad: '    const begin = arrive;\n',
  },
  { n: 2, file: 'src/improve.ts', good: '      if (s.drive < bestDrive - EPS && feasible(s, v)) {\n', bad: '      if (s.drive < bestDrive - EPS) {\n' },
  { n: 2, file: 'test/improve.test.ts', remove: true },
  { n: 3, file: 'src/graph.ts', good: '    if (!r.oneway) add(r.b, r.a, r);\n', bad: '    add(r.b, r.a, r);\n' },
  {
    n: 3, file: 'test/graph.test.ts',
    good: "\ntest('一方通行は逆向きに通らない', () => {\n  // 0 → 1 は一方通行 400 m。1 から 0 へは 1 → 3 → 0 と回り道（1,000 m）\n  const g = buildGraph(nodes, [road(1, 0, 1, 400, 'street', true), road(2, 1, 3, 500), road(3, 3, 0, 500)]);\n  assert.deepEqual(pathTo(shortest(g, 0), 1), [0, 1]);\n  const back = shortest(g, 1);\n  assert.deepEqual(pathTo(back, 0), [1, 3, 0]);\n  assert.equal(back.dist[0], 1000);\n});\n",
    bad: '',
  },
];

/** typed in the video: the text from `from` through `through` (stage-0 text), not there before */
const TYPED = [
  { file: 'src/graph.ts', from: '  for (let top = heap.pop(); top; top = heap.pop()) {\n', through: '        heap.push(time[e.to]!, e.to);\n      }\n    }\n  }\n' },
  { file: 'src/schedule.ts', from: '  for (const o of route) {\n', through: '    at = o.idx;\n  }\n' },
  { file: 'src/improve.ts', from: '  for (let i = 0; i < route.length - 1; i++) {\n', through: '        bestDrive = s.drive;\n      }\n    }\n  }\n' },
];

/** the files (path → text, as in project/) at a stage */
function atStage(files, stage, start) {
  const out = Object.assign({}, files);
  for (const b of BUGS) {
    if (b.n <= stage) continue;
    if (b.remove) { delete out[b.file]; continue; }
    if (out[b.file].indexOf(b.good) < 0) throw new Error('stage ' + stage + ': ' + b.file + ' has no ' + JSON.stringify(b.good));
    out[b.file] = out[b.file].replace(b.good, b.bad);
  }
  if (start) {
    for (const t of TYPED) {
      const text = out[t.file], a = text.indexOf(t.from), b = text.indexOf(t.through, a);
      if (a < 0 || b < 0) throw new Error('typed part not found in ' + t.file);
      out[t.file] = text.slice(0, a) + text.slice(b + t.through.length);
    }
  }
  return out;
}

/** the text the video types for TYPED[i] (as it is at stage 0) */
function typedText(files, i) {
  const t = TYPED[i], text = atStage(files, 0)[t.file];
  const a = text.indexOf(t.from), b = text.indexOf(t.through, a);
  return text.slice(a, b + t.through.length);
}

if (typeof module !== 'undefined') module.exports = { BUGS, TYPED, atStage, typedText };
