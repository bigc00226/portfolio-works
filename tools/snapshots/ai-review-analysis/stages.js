/*
 * The stages of the video's project (project/ = the finished code): the mistakes as first written, then fixed in the
 * order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code shows /
 * types), so the code on screen is the code that ran.
 *
 *   0  as first written: the keyword baseline ignores negation; data.split shuffles the rows of the export;
 *      model.MAX_LEN = 64 (86% of the reviews fit)
 *   1  mistake 1 fixed: the baseline flips a polar word followed by a negation (〜ない・〜なかった・〜ず・〜ません)
 *   2  tests/test_split.py — a review must not be in two of train / valid / test (it fails: the copies of a review on
 *      本品 and 詰め替え land on both sides)
 *   3  mistake 2 fixed: data.normalize (NFKC, no spaces) and one row per text before the split
 *   4  mistake 3 fixed: MAX_LEN = 128 (the longest review is 111 tokens; the cut at 64 dropped the end of long reviews)
 *   5  the negation checklist for the model (absa/checklist.py), batch prediction and the dashboard (after a cut)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 5;

const NOT_BLOCK = [
  'NOT = re.compile(r"^[^。、]{0,6}?(ない|なく|ず|ません|なかっ)")',
  '',
  '',
  'def negated(clause, end):',
  '    """評価の言葉のすぐ後ろが否定（〜ない・〜なかった・〜ず・〜ません）か"""',
  '    return bool(NOT.match(clause[end:]))',
  '',
].join('\n');
const POL_OK = '                score += -sign if negated(clause, m.end()) else sign\n';
const POL_BAD = '                score += sign\n';

const NORM = [
  'def normalize(text):',
  '    """全角・半角と空白の違いをなくす（同じレビューかどうかを見分けるため）"""',
  '    return "".join(unicodedata.normalize("NFKC", text).split())',
  '',
  '',
  '',
].join('\n');
const SPLIT_OK = [
  '    """同じ文のレビューは 1 件にまとめてから分ける（本品と詰め替えに同じ文が投稿されていることがある）"""',
  '    uniq = {}',
  '    for r in reviews:',
  '        uniq.setdefault(normalize(r.text), r)',
  '    rows = sorted(uniq.values(), key=lambda r: r.review_id)',
  '',
].join('\n');
const SPLIT_BAD = '    """学習・検証・テストに分ける（乱数の種は固定）"""\n    rows = list(reviews)\n';
const IMPORT_OK = 'import statistics\nimport unicodedata\n';
const IMPORT_BAD = 'import statistics\n';

const LEN_OK = 'MAX_LEN = 128          # トークン数の上限（いちばん長いレビューも入る）\n';
const LEN_BAD = 'MAX_LEN = 64           # トークン数の上限（85% のレビューが入る）\n';

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'absa/baseline.py', v: { 0: '', 1: NOT_BLOCK } },
  { file: 'absa/baseline.py', v: { 0: POL_BAD, 1: POL_OK } },
  { file: 'tests/test_split.py', from: 2 },
  { file: 'absa/data.py', v: { 0: IMPORT_BAD, 3: IMPORT_OK } },
  { file: 'absa/data.py', v: { 0: '', 3: NORM } },
  { file: 'absa/data.py', v: { 0: SPLIT_BAD, 3: SPLIT_OK } },
  { file: 'absa/model.py', v: { 0: LEN_BAD, 4: LEN_OK } },
  ...['absa/checklist.py', 'absa/predict.py', 'app/main.py', 'app/templates/base.html', 'app/templates/_bars.html',
    'app/templates/index.html', 'app/templates/product.html', 'app/templates/analyze.html', 'app/static/style.css',
    'tests/test_app.py'].map((file) => ({ file, from: LAST })),
];

function files() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(PROJECT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (['__pycache__', '.pytest_cache', 'models', 'reports'].includes(e.name)) continue;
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

/** writes the project at stage n into the working folder (models/, reports/ and .venv stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, NOT_BLOCK, POL_OK, POL_BAD, NORM, SPLIT_OK, SPLIT_BAD, LEN_OK, LEN_BAD };
