/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the split shuffles images (the 4 views of a fruit land on both sides), the augmentation copies
 *      a common ColorJitter with hue / saturation, the loss has no class weights
 *   1  tests/test_split.py (the views of a fruit must stay together) — it fails
 *   2  mistake 1 fixed: split by fruit, stratified by grade (grading/split.py)
 *   3  grading/preview.py (a picture of the augmented images) and tests/test_data.py (the red must stay red) — it fails
 *   4  mistake 2 fixed: ColorJitter with brightness / contrast only
 *   5  mistake 3 fixed: class weights in the loss (grading/train.py); Grad-CAM, the ONNX export, the line screen (app/)
 *      and their tests are added after a cut
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 5;

const SPLIT_OLD = [
  'def split(rows, val_frac=0.2, seed=0):',
  '    """画像をシャッフルして 2 割を検証へ"""',
  '    rows = rows[:]',
  '    random.Random(seed).shuffle(rows)',
  '    n = round(len(rows) * val_frac)',
  '    return rows[n:], rows[:n]',
].join('\n');
const SPLIT_NEW = [
  'def split(rows, val_frac=0.2, seed=0):',
  '    """果実ごとに分ける（同じ果実の 4 枚は必ず同じ側に）。等級ごとに 2 割の果実を検証へ"""',
  '    by_grade = defaultdict(list)',
  '    for fid, g in sorted({(r["fruit_id"], r["grade"]) for r in rows}):',
  '        by_grade[g].append(fid)',
  '    rng = random.Random(seed)',
  '    val = set()',
  '    for g in sorted(by_grade):',
  '        fids = by_grade[g]',
  '        rng.shuffle(fids)',
  '        val |= set(fids[: round(len(fids) * val_frac)])',
  '    return [r for r in rows if r["fruit_id"] not in val], [r for r in rows if r["fruit_id"] in val]',
].join('\n');
const SPLIT_IMPORT_OLD = 'import random\n\nTRAIN_DAYS';
const SPLIT_IMPORT_NEW = 'import random\nfrom collections import defaultdict\n\nTRAIN_DAYS';

const JITTER_OLD = '    T.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.3, hue=0.15),   # 照明の違いに強く';
const JITTER_NEW = '    T.ColorJitter(brightness=0.15, contrast=0.1),          # 照明の明るさだけ。色相・彩度は変えない（着色が等級の基準）';

const LOSS_OLD = '    loss_fn = nn.CrossEntropyLoss()';
const LOSS_NEW = [
  '    # 等級ごとの重み：数の少ない等級（規格外）の間違いを重く数える',
  '    weight = torch.tensor([len(train) / (len(data.GRADES) * counts[g]) for g in data.GRADES])',
  '    print("  損失の重み  " + "  ".join(f"{g} {w:.2f}" for g, w in zip(data.GRADES, weight.tolist())))',
  '    loss_fn = nn.CrossEntropyLoss(weight=weight)',
].join('\n');

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'grading/split.py', v: { 0: SPLIT_IMPORT_OLD, 2: SPLIT_IMPORT_NEW } },
  { file: 'grading/split.py', v: { 0: SPLIT_OLD, 2: SPLIT_NEW } },
  { file: 'tests/test_split.py', from: 1 },
  { file: 'grading/preview.py', from: 3 },
  { file: 'tests/test_data.py', from: 3 },
  { file: 'grading/data.py', v: { 0: JITTER_OLD, 4: JITTER_NEW } },
  { file: 'grading/train.py', v: { 0: LOSS_OLD, 5: LOSS_NEW } },
  ...['grading/gradcam.py', 'grading/export.py', 'app/__init__.py', 'app/main.py', 'app/templates/base.html', 'app/templates/line.html',
    'app/templates/eval.html', 'app/static/style.css', 'tests/test_gradcam.py', 'tests/test_app.py'].map((file) => ({ file, from: LAST })),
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

/** writes the project at stage n into the working folder (data/, models/, reports/ and .venv stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, SPLIT_OLD, SPLIT_NEW, JITTER_OLD, JITTER_NEW, LOSS_OLD, LOSS_NEW };
