/*
 * The stages of the video's project (project/ = the finished code): the mistakes as first written, then fixed in the
 * order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code shows /
 * types), so the code on screen is the code that ran.
 *
 *   0  as first written: train_test_split (rows split at random), no monotone constraints, the 10–90% range straight
 *      from the quantile models
 *   1  the test "the same car is never in both train and test" (tests/test_split.py) — it fails
 *   2  mistake 1 fixed: GroupShuffleSplit by car_id (then Optuna runs with GroupKFold)
 *   3  the monotonicity test (tests/test_monotone.py) — it fails
 *   4  monotone constraints on every model — LightGBM refuses them for the quantile objective (a real error)
 *   5  mistake 2 fixed: the constraints on the median (the appraisal) only
 *   6  the coverage test (tests/test_model.py: 75–85% of new cars inside the 10–90% range) — it fails
 *   7  mistake 3 fixed: the range widened by a conformal margin measured on the validation cars
 *   8  the appraisal screen (app/) and its test, after a cut
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 8;

const SPLIT0 = [
  '"""学習とテストの分け方"""',
  'from sklearn.model_selection import train_test_split',
  '',
  '',
  'def split(df, test_size=0.2, seed=0):',
  '    return train_test_split(df, test_size=test_size, random_state=seed)',
  '',
].join('\n');

const MONO_LINE = 'MONO = [features.MONOTONE.get(f, 0) for f in features.FEATURES]\n';
const REG_OK = '    return lgb.LGBMRegressor(**params(), **kw)\n';
const REG_ALL = '    return lgb.LGBMRegressor(**params(), monotone_constraints=MONO, **kw)\n';
const MID0 = '        self.mid = regressor().fit(X, y)\n';
const MID = '        # 単調性の制約は査定額（中央値）に。LightGBM は分位点（quantile）には付けられない\n        self.mid = regressor(monotone_constraints=MONO).fit(X, y)\n';
const CQR = [
  '        # 範囲の補正（conformal）：学習に出てこない車（検証）で 80% が入るように、上下に同じ幅だけ広げる',
  '        e = np.maximum(self.lo.predict(X_valid) - y_valid, y_valid - self.hi.predict(X_valid))',
  '        self.margin = float(np.quantile(e, min(1.0, 0.8 * (1 + 1 / len(e)))))',
  '',
].join('\n');
const PRED0 = '        lo, hi = np.minimum(self.lo.predict(X), mid), np.maximum(self.hi.predict(X), mid)\n';
const PRED = '        lo = np.minimum(self.lo.predict(X) - self.margin, mid)\n        hi = np.maximum(self.hi.predict(X) + self.margin, mid)\n';
const COVER_TEST = [
  '',
  '',
  'def test_range_covers_about_80_percent_of_new_cars(trained, test_set):',
  '    """学習に出てこない車で、10〜90% の範囲に入る割合は 80% 前後（75〜85%）"""',
  '    _, lo, hi = trained.predict(features.frame(test_set))',
  '    cover = ((lo <= test_set.price) & (test_set.price <= hi)).mean()',
  '    assert 0.75 <= cover <= 0.85, f"範囲に入った割合 {cover:.1%}"',
  '',
].join('\n');

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * whole: the whole file before stage `until`. from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'satei/split.py', whole: SPLIT0, until: 2 },
  { file: 'tests/test_split.py', from: 1 },
  { file: 'tests/test_monotone.py', from: 3 },
  { file: 'satei/model.py', v: { 0: '', 4: MONO_LINE } },
  { file: 'satei/model.py', v: { 0: REG_OK, 4: REG_ALL, 5: REG_OK } },
  { file: 'satei/model.py', v: { 0: MID0, 5: MID } },
  { file: 'satei/model.py', v: { 0: '', 7: CQR } },
  { file: 'satei/model.py', v: { 0: PRED0, 7: PRED } },
  { file: 'tests/test_model.py', v: { 0: '', 6: COVER_TEST } },
  ...['app/__init__.py', 'app/main.py', 'app/charts.py', 'app/templates/base.html', 'app/templates/index.html',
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
    if (e.whole && n < e.until) return e.whole;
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

module.exports = { PROJECT, LAST, files, text, apply, SPLIT0, MONO_LINE, REG_OK, REG_ALL, MID0, MID, CQR, PRED0, PRED, COVER_TEST };
