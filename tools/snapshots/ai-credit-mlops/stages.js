/*
 * The stages of the video's project (project/ = the finished code): the mistakes as first written, then fixed in the
 * order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code shows /
 * types), so the code on screen is the code that ran.
 *
 *    0  the data and the training pipeline (MLflow logging; the video types that block) → training the
 *       HistGradientBoosting model fails: MLflow 3 saves sklearn models with skops and refuses the untrusted types
 *       (a real error)
 *    1  the trusted types (skops_trusted_types) → v1 hgb @champion
 *    2  after a cut: the API (app/), config (mode champion), routing.py (random), replay.py, tests/conftest.py
 *    3  the parity test (tests/test_parity.py) — it fails: the API passes 年収 in 円 where the model learned 万円
 *    4  mistake 1 fixed: / 10_000 in app/main.py to_frame → v2 logreg @challenger
 *    5  config: shadow → the API, the replay of 11/01–11/07
 *    6  config: canary 10% + the routing test (tests/test_routing.py) — it fails: random.random() per request
 *    7  mistake 2 fixed: a hash of the customer id (sticky) → the replay of 11/08–11/14
 *    8  after a cut: drift.py (bins rebuilt on each sample) + monitor.py → the monitor says "安定" everywhere
 *    9  the PSI test (tests/test_drift.py) — it fails: PSI 0.000 for a clear shift
 *   10  mistake 3 fixed: bins from the reference (training data) → the monitor fires the retraining trigger (v3)
 *   11  after a cut: tests/test_api.py → pytest
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 11;

const TRUST = [
  '# MLflow 3 は sklearn のモデルを skops の形式で保存する。HistGradientBoosting の中の型は、確かめたものだけを信頼する',
  'TRUSTED = ["sklearn.ensemble._hist_gradient_boosting.predictor.TreePredictor",',
  '           "sklearn.utils.validation.check_array", "functools.partial"]',
  '',
].join('\n');
const LOGMODEL0 = '                                        pip_requirements=REQUIREMENTS)\n';
const LOGMODEL = '                                        pip_requirements=REQUIREMENTS, skops_trusted_types=TRUSTED)\n';
const TOFRAME0 = '    row["income_man"] = row.pop("annual_income")\n';
const TOFRAME = '    row["income_man"] = row.pop("annual_income") / 10_000  # 学習データの年収は万円、チェックアウトは円\n';
const CFG = {
  0: '{"mode": "champion", "canary_share": 0.0}\n',
  5: '{"mode": "shadow", "canary_share": 0.0}\n',
  6: '{"mode": "canary", "canary_share": 0.1}\n',
};
const ROUTING0 = [
  '"""カナリアの振り分け：申込者の一部（canary_share）を challenger に"""',
  'import random',
  '',
  '',
  'def use_challenger(customer_id: str, share: float) -> bool:',
  '    return random.random() < share',
  '',
].join('\n');
const DRIFT_BUG = [
  'def shares(x, bins=10):',
  '    """10 個のビン（分位点で区切る）に分けた割合"""',
  '    e = np.quantile(x, np.linspace(0, 1, bins + 1))',
  '    counts, _ = np.histogram(x, e)',
  '    return counts / len(x), e[1:-1]',
  '',
  '',
  'def compare(ref, cur, bins=10):',
  '    p, e = shares(ref, bins)',
  '    q, _ = shares(cur, bins)',
  '    p, q = np.clip(p, EPS, None), np.clip(q, EPS, None)',
  '    return {"psi": float(np.sum((q - p) * np.log(q / p))), "edges": e.tolist(), "ref": p.tolist(), "cur": q.tolist()}',
  '',
].join('\n');
const DRIFT_FIX = [
  'def edges(ref, bins=10):',
  '    """ビンの境目は基準（学習データ）の分位点で決めて固定する。本番のデータで作り直さない"""',
  '    return np.unique(np.quantile(ref, np.linspace(0, 1, bins + 1))[1:-1])',
  '',
  '',
  'def shares(x, e):',
  '    """境目 e で分けた割合（両端のビンは、基準の範囲の外まで含む）"""',
  '    idx = np.searchsorted(e, np.asarray(x), side="right")',
  '    return np.bincount(idx, minlength=len(e) + 1) / len(x)',
  '',
  '',
  'def compare(ref, cur, bins=10):',
  '    e = edges(ref, bins)',
  '    p, q = np.clip(shares(ref, e), EPS, None), np.clip(shares(cur, e), EPS, None)',
  '    return {"psi": float(np.sum((q - p) * np.log(q / p))), "edges": e.tolist(), "ref": p.tolist(), "cur": q.tolist()}',
  '',
].join('\n');

/** what appears after the first cut (the API and its pieces) */
const API_FILES = ['app/__init__.py', 'app/main.py', 'app/charts.py', 'app/templates/dashboard.html', 'app/static/style.css',
  'config/serving.json', 'credit/routing.py', 'scripts/replay.py', 'tests/conftest.py'];

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * whole: the whole file before stage `until`. from: the file exists from that stage on (listed before the others).
 */
const EDITS = [
  ...API_FILES.map((file) => ({ file, from: 2 })),
  { file: 'tests/test_parity.py', from: 3 },
  { file: 'tests/test_routing.py', from: 6 },
  { file: 'credit/drift.py', from: 8 },
  { file: 'credit/monitor.py', from: 8 },
  { file: 'tests/test_drift.py', from: 9 },
  { file: 'tests/test_api.py', from: LAST },
  { file: 'credit/train.py', v: { 0: '', 1: TRUST } },
  { file: 'credit/train.py', v: { 0: LOGMODEL0, 1: LOGMODEL } },
  { file: 'app/main.py', v: { 0: TOFRAME0, 4: TOFRAME } },
  { file: 'config/serving.json', v: CFG },
  { file: 'credit/routing.py', whole: ROUTING0, until: 7 },
  { file: 'credit/drift.py', v: { 0: DRIFT_BUG, 10: DRIFT_FIX } },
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
    if (e.whole && n < e.until) return e.whole;
    if (e.v) {
      const fin = pick(e.v, LAST);
      if (!s.includes(fin)) throw new Error(`stages: ${file} does not contain the finished text:\n${fin}`);
      s = s.replace(fin, () => pick(e.v, n));
    }
  }
  return s;
}

/** writes the project at stage n into the working folder (data/, logs/, reports/, mlflow.db, .venv … stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, TRUST, LOGMODEL0, LOGMODEL, TOFRAME0, TOFRAME, CFG, ROUTING0, DRIFT_BUG, DRIFT_FIX, API_FILES };
