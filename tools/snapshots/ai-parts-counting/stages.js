/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: YOLO at imgsz 320 (to save CPU time), NMS iou 0.3 (to be sure duplicates go), training images
 *      under the one light of line 1
 *   1  mistake 1 fixed: imgsz 480, the tray image's own size (the small nuts and washers were missed at 320)
 *   2  tests/test_count.py (two washers lying half on top of each other must stay two) — it fails
 *   3  NMS iou 0.7: the test passes, but the counts on validation are not better (now some parts are counted twice)
 *   4  mistake 2 fixed: conf and iou chosen on validation by count accuracy (counter/tune.py)
 *   5  mistake 3 fixed: domain randomisation of the light in scripts/render.py (--randomize); the inspection station
 *      (app/) and its test are added after a cut
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 5;

const IMG_OLD = 'IMGSZ = 320                                                 # YOLO に入れる大きさ（CPU の時間を節約）';
const IMG_NEW = 'IMGSZ = 480                                                 # YOLO に入れる大きさ（トレイの画像は 480×360）';
const IOU_OLD = 'IOU = 0.3                   # NMS：同じ種類でこれ以上重なった枠は 1 つに（重複を確実に消す）';
const IOU_NEW = 'IOU = 0.7                   # NMS：同じ種類でこれ以上重なった枠だけ 1 つに（重なって置かれた部品を 1 個にしない）';
const CONF_OLD = 'CONF = 0.4                  # これより自信の低い枠は数えない';
/** the finished lines of counter/count.py (the values counter/tune.py chose on validation) */
const finished = (start) => fs.readFileSync(path.join(PROJECT, 'counter/count.py'), 'utf8').replace(/\r\n/g, '\n').split('\n').find((l) => l.startsWith(start));
const CONF_T = finished('CONF = ');
const IOU_T = finished('IOU = ');

const DR_BLOCK = [
  '    if randomize and split in ("train", "val"):',
  '        return dict(temp=rng.uniform(-0.7, 0.7), grad=rng.uniform(0, 0.45), angle=rng.uniform(0, 2 * math.pi),',
  '                    shadow=rng.uniform(0.15, 0.6), offset=rng.uniform(1, 9), glare=int(rng.integers(0, 4)),',
  '                    exposure=rng.uniform(0.8, 1.15), noise=rng.uniform(1, 4))',
  '',
].join('\n');
const ARGS_NEW = [
  '    ap = argparse.ArgumentParser()',
  '    ap.add_argument("--randomize", action="store_true", help="学習・検証の照明をランダムに（ドメインランダム化）")',
  '    args = ap.parse_args()',
  '    for split, n in SPLITS.items():',
  '        if args.randomize and split not in ("train", "val"):',
  '            continue                                            # テストとラインの画像は描き直さない',
].join('\n');
const ARGS_OLD = '    for split, n in SPLITS.items():';

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const R = 'scripts/render.py';
const EDITS = [
  { file: 'counter/__init__.py', v: { 0: IMG_OLD, 1: IMG_NEW } },
  { file: 'tests/test_count.py', from: 2 },
  { file: 'counter/count.py', v: { 0: CONF_OLD, 4: CONF_T } },
  { file: 'counter/count.py', v: { 0: IOU_OLD, 3: IOU_NEW, 4: IOU_T } },
  { file: 'counter/tune.py', from: 4 },
  { file: R, v: { 0: '', 5: '    python scripts/render.py --randomize   学習用の照明をランダムに（ドメインランダム化）\n' } },
  { file: R, v: { 0: 'import json\n', 5: 'import argparse\nimport json\n' } },
  { file: R, v: { 0: 'def light_of(split, rng):', 5: 'def light_of(split, rng, randomize):' } },
  { file: R, v: { 0: '', 5: DR_BLOCK } },
  { file: R, v: { 0: 'def render(split, i, rng):\n    lt = light_of(split, rng)', 5: 'def render(split, i, rng, randomize):\n    lt = light_of(split, rng, randomize)' } },
  { file: R, v: { 0: ARGS_OLD, 5: ARGS_NEW } },
  { file: R, v: { 0: '[split]\n        rng', 5: '[split] + (10 if args.randomize else 0)\n        rng' } },
  { file: R, v: { 0: 'render(split, i, rng)\n', 5: 'render(split, i, rng, args.randomize)\n' } },
  ...['app/__init__.py', 'app/main.py', 'app/templates/base.html', 'app/templates/station.html', 'app/templates/eval.html',
    'app/static/style.css', 'tests/test_app.py'].map((file) => ({ file, from: LAST })),
];

function files() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(PROJECT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.name === '__pycache__' || e.name === '.pytest_cache') continue;
      if (e.isDirectory()) walk(rel); else out.push(rel);
    }
  })('');
  return out.sort();
}

const pick = (v, n) => v[Math.max(...Object.keys(v).map(Number).filter((k) => k <= n))];

/** the text of a file at stage n (null: the file does not exist yet) */
function text(file, n) {
  let s = fs.readFileSync(path.join(PROJECT, file), 'utf8').replace(/\r\n/g, '\n');
  for (const e of EDITS.filter((x) => x.file === file)) {
    if (e.from != null && n < e.from) return null;
    if (e.v) {
      const fin = pick(e.v, LAST);
      if (!s.includes(fin)) throw new Error(`stages: ${file} does not contain the finished text:\n${fin}`);
      s = s.replace(fin, () => pick(e.v, n));
    }
  }
  return s;
}

/** writes the project at stage n into the working folder (data/, models/, runs/, reports/ and .venv stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, IMG_OLD, IMG_NEW, IOU_OLD, IOU_NEW, CONF_OLD, CONF_T, IOU_T, DR_BLOCK, ARGS_NEW };
