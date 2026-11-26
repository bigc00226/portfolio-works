// The stages of the project (project/) as the video goes through them — shared by capture.js (which writes each stage
// into the work folder and runs it) and by the video (js/project-src.js carries the same data and function).
//
//   stage 0  the code as typed in the video, with its three mistakes
//   stage 1  z が閾値をまたぐたびに発生・復旧をくり返していた（警報の嵐）→ ヒステリシス（復旧は z < 2 が 60 秒）・クールダウン 10 分 ＋ そのテスト
//   stage 2  ゆっくりした温度上昇は、平均がいっしょに上がるので z では見つからない → 正常時の基準からのずれ（温度 +8℃ など）＋ そのテスト
//   stage 3  グラフを 1 分ごとの平均だけで描いていて、2 秒のスパイクが見えない → 最小〜最大の帯も描く = project/ as it is
// start: stage 0 without the parts the video types (the project as it was when the video begins).
//
// BUGS are applied in this order (stage 2 → 1 first, then 1 → 0): an entry's `good` is the text at its own stage.

/** a mistake: `good` (in project/) is `bad` before stage `n` */
const BUGS = [
  // stage 3: the chart's min–max band
  { n: 3, file: 'src/views.ts', good: "  const band = [...pts('max'), ...pts('min').reverse()].join(' ');\n", bad: '' },
  { n: 3, file: 'src/views.ts', good: '<polygon class="band" points="${band}"/>', bad: '' },
  // stage 2: slow changes (drift from the normal baseline)
  { n: 2, file: 'src/detect.ts', good: "import type { Alert, Reading, Sensor } from './types.ts';", bad: "import type { Alert, Reading } from './types.ts';" },
  {
    n: 2, file: 'src/detect.ts',
    good: '/** ゆっくりした変化：学び終えたときの平均（正常時の基準）から、これだけ離れたら警報 */\nexport const DRIFT: Record<Sensor, number> = { vib: 3, temp: 8, cur: 4 };\n',
    bad: '',
  },
  { n: 2, file: 'src/detect.ts', good: '  base: number;\n', bad: '' },
  { n: 2, file: 'src/detect.ts', good: 'base: r.value, ', bad: '' },
  { n: 2, file: 'src/detect.ts', good: '    if (s.n === WARMUP) s.base = s.mean; // 学び終えたときの平均を、正常時の基準に\n', bad: '' },
  { n: 2, file: 'src/detect.ts', good: '    const drift = Math.abs(s.mean - s.base) >= DRIFT[r.sensor]; // ゆっくりした変化\n', bad: '' },
  { n: 2, file: 'src/detect.ts', good: '(Math.abs(z) >= ENTER || drift) && r.ts', bad: 'Math.abs(z) >= ENTER && r.ts' },
  { n: 2, file: 'src/detect.ts', good: "kind: drift ? 'drift' : 'spike'", bad: "kind: 'spike'" },
  { n: 2, file: 'src/detect.ts', good: 'Math.abs(z) < EXIT && !drift ? ', bad: 'Math.abs(z) < EXIT ? ' },
  {
    n: 2, file: 'test/detect.test.ts',
    good: "\ntest('ゆっくりした温度上昇も警報（正常時の基準 +8℃）', () => {\n  const v = wave(4000, 60).map((x, i) => x + Math.max(0, i - 600) * 0.004); // 10 分後から 1 秒 0.004℃\n  const [a] = run(v, 'temp');\n  assert.equal(a?.kind, 'drift');\n  assert.ok(a!.start >= T0 + 2_500_000 && a!.start <= T0 + 2_700_000);\n});\n",
    bad: '',
  },
  // stage 1: hysteresis and cooldown
  {
    n: 1, file: 'src/detect.ts',
    good: '/** 復旧：z が EXIT より小さい状態が CLEAR_SEC 秒つづいたら（ヒステリシス） */\nexport const EXIT = 2;\nexport const CLEAR_SEC = 60;\n/** 復旧のあと、同じセンサーで次の警報を出さない時間 */\nexport const COOLDOWN_SEC = 600;\n',
    bad: '',
  },
  { n: 1, file: 'src/detect.ts', good: '  below: number;\n  lastEnd: number;\n', bad: '' },
  { n: 1, file: 'src/detect.ts', good: 'below: 0, lastEnd: -Infinity, ', bad: '' },
  {
    n: 1, file: 'src/detect.ts',
    good: [
      '    if (!s.alert) {',
      '      if (Math.abs(z) >= ENTER && r.ts - s.lastEnd >= COOLDOWN_SEC * 1000) {',
      "        s.alert = { machine: r.machine, sensor: r.sensor, kind: 'spike', start: r.ts, end: null, peak: r.value };",
      '        s.below = 0;',
      '        s.ref = s.mean;',
      '        out.push(s.alert);',
      '      }',
      '    } else {',
      '      if (Math.abs(r.value - s.ref) > Math.abs(s.alert.peak - s.ref)) s.alert.peak = r.value;',
      '      s.below = Math.abs(z) < EXIT ? s.below + 1 : 0; // 落ち着いた状態がつづいたら復旧',
      '      if (s.below >= CLEAR_SEC) {',
      '        s.alert.end = r.ts;',
      '        s.lastEnd = r.ts;',
      '        out.push(s.alert);',
      '        s.alert = null;',
      '      }',
      '    }',
      '',
    ].join('\n'),
    bad: [
      '    if (!s.alert && Math.abs(z) >= ENTER) {',
      "      s.alert = { machine: r.machine, sensor: r.sensor, kind: 'spike', start: r.ts, end: null, peak: r.value };",
      '      s.ref = s.mean;',
      '      out.push(s.alert);',
      '    } else if (s.alert) {',
      '      if (Math.abs(r.value - s.ref) > Math.abs(s.alert.peak - s.ref)) s.alert.peak = r.value;',
      '      if (Math.abs(z) < ENTER) {',
      '        s.alert.end = r.ts;',
      '        out.push(s.alert);',
      '        s.alert = null;',
      '      }',
      '    }',
      '',
    ].join('\n'),
  },
  {
    n: 1, file: 'test/detect.test.ts',
    good: "\ntest('上がったり下がったりしても警報は 1 件（ヒステリシス・クールダウン）', () => {\n  const v = wave(1500, 15);\n  for (let t = 300; t < 1200; t += 20) v[t] = v[t + 1] = v[t + 2] = 18.5; // 20 秒ごとに 3 秒だけ上がる\n  const starts = run(v, 'cur').filter((a) => a.end === null);\n  assert.equal(starts.length, 1);\n});\n",
    bad: '',
  },
];

/** typed in the video: the text from `from` through `through` (stage-0 text), not there before */
const TYPED = [
  { file: 'src/ingest.ts', from: '  const m = /^plant', through: '  } catch {\n    return null;\n  }\n' },
  { file: 'src/detect.ts', from: '    const z = s.var > 0', through: '    s.n++;\n' },
  { file: 'src/server.ts', from: '  const r = parse(packet.topic, packet.payload);\n', through: '  for (const a of detector.push(r)) await onAlert(a);\n' },
  { file: 'src/store.ts', from: 'setInterval(async () => {\n', through: '}, 250);\n' },
];

/** the files (path → text, as in project/) at a stage */
function atStage(files, stage, start) {
  const out = Object.assign({}, files);
  for (const b of BUGS) {
    if (b.n <= stage) continue;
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
