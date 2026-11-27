/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the evaluation prints accuracy and the confusion matrix (threshold 0.5)
 *   1  mistake 1 fixed: PR-AUC and recall in the top 10% (churn/evaluate.py), with a test
 *   2  a new feature, cancel-page visits in the last 30 days — first written without the upper bound of the window
 *      (d.web.date >= s - 30 days), so visits after the snapshot (the cancellation itself) leak in
 *   3  the leak test (tests/test_features.py: features must not change when events after s are removed) — it fails
 *   4  mistake 2 fixed: the window helper (s - 30 days <= date < s)
 *   5  mistake 3 fixed: the gradient boosting model's probabilities (class_weight="balanced") are calibrated on the
 *      validation months (isotonic); the dashboard (app/) is added after a cut
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 5;

const EVAL0 = [
  '"""評価"""',
  'import numpy as np',
  'from sklearn.metrics import accuracy_score, confusion_matrix',
  '',
  '',
  'def report(y, p):',
  '    y, p = np.asarray(y), np.asarray(p)',
  '    pred = (p >= 0.5).astype(int)',
  '    return {"n": len(y), "churners": int(y.sum()), "accuracy": accuracy_score(y, pred), "confusion": confusion_matrix(y, pred).tolist()}',
  '',
  '',
  'def show(r, label):',
  '    return f"{label} {r[\'n\']:>6,} 人  正解率 {r[\'accuracy\']:.1%}  混同行列 {r[\'confusion\']}"',
  '',
].join('\n');

const CANCEL_OK = '    web = window(d.web, s, 30)\n';
const CANCEL_BAD = '    web = d.web[d.web.date >= s - 30 * DAY]\n';
const CANCEL_BLOCK = '    # 解約ページの閲覧\n' + CANCEL_OK + '    f["cancel_visits_30d"] = count(web[web.page == "cancel"], ids)\n\n';
const LIST = '    "support_90d", "support_playback_90d", "payfail_90d", "payfail_open",\n    "cancel_visits_30d",\n]';
const LIST0 = '    "support_90d", "support_playback_90d", "payfail_90d", "payfail_open",\n]';

const LEAK_TEST = [
  '',
  '',
  'def test_features_use_only_the_past(tiny):',
  '    """s より後の出来事を消しても特徴量は変わらない（未来の情報が入っていない）"""',
  '    full = features.snapshot(tiny, S)[features.FEATURES]',
  '    past = features.snapshot(tiny.until(S), S)[features.FEATURES]',
  '    pd.testing.assert_frame_equal(full, past)',
  '',
].join('\n');

const IMPORTS = 'import joblib\nfrom sklearn.calibration import CalibratedClassifierCV\nfrom sklearn.frozen import FrozenEstimator\n';
const CALIB = [
  '    if name == "hgb":',
  '        # 確率の校正：学習に使っていない後の期間（検証）で、予測した確率を実際の解約率に合わせる',
  '        model = CalibratedClassifierCV(FrozenEstimator(model), method="isotonic").fit(valid[F], valid.churn)',
  '',
].join('\n');
const CHECK = [
  '        print(f"  予測の解約数 {p.sum():,.0f} 人（実際 {r[\'churners\']} 人）  Brier {r[\'brier\']:.4f}")',
  '        out["p_raw"] = explain.tree_of(model).predict_proba(test[F])[:, 1].round(5).tolist()',
  '',
].join('\n');

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * whole: the whole file before stage 1. from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'churn/evaluate.py', whole: { 0: EVAL0 } },
  { file: 'tests/test_evaluate.py', from: 1 },
  { file: 'churn/features.py', v: { 0: LIST0, 2: LIST } },
  { file: 'churn/features.py', v: { 0: '', 2: CANCEL_BLOCK.replace(CANCEL_OK, CANCEL_BAD), 4: CANCEL_BLOCK } },
  { file: 'tests/test_features.py', v: { 0: '', 3: LEAK_TEST } },
  { file: 'churn/train.py', v: { 0: 'import joblib\n', 5: IMPORTS } },
  { file: 'churn/train.py', v: { 0: '', 5: CALIB } },
  { file: 'churn/train.py', v: { 0: '', 5: CHECK } },
  ...['app/__init__.py', 'app/main.py', 'app/charts.py', 'app/templates/base.html', 'app/templates/index.html',
    'app/templates/member.html', 'app/static/style.css', 'tests/test_app.py'].map((file) => ({ file, from: LAST })),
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
    if (e.whole && n < 1) return e.whole[0];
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

module.exports = { PROJECT, LAST, files, text, apply, EVAL0, CANCEL_OK, CANCEL_BAD, LEAK_TEST, CALIB, CHECK, IMPORTS };
