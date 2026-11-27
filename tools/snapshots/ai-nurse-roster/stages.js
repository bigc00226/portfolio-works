/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the model starts on 12/1 and knows nothing of November — "1 日目は前の日がないので明けにはならない"
 *      (the objective: wished-for days off and new nurses with their preceptor)
 *   1  mistake 1 fixed: the last 5 days of November are in the model as fixed shifts (night → 明け → 休 and the run of
 *      work days carry over the month boundary); tests/test_model.py
 *   2  fairness of nights and weekend work added to the objective — first written as a sum
 *   3  mistake 2 fixed: max − min (spread)
 *   4  the roster page (app/) and its test, after a cut
 *   5  mistake 3 fixed: when it is infeasible, the named constraints are switched on by assumption literals and the
 *      conflicting set is reported (roster/explain.py) — in the terminal and on the page
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 5;

/* model.py */
const INIT_F = '    def __init__(self, p: Problem, explain=False):\n        self.p, self.explain = p, explain\n        self.m = cp_model.CpModel()\n        self.lits = {}  # 制約の名前と仮定のリテラル\n';
const INIT_0 = '    def __init__(self, p: Problem):\n        self.p = p\n        self.m = cp_model.CpModel()\n';
const T_F = '        H = 5  # 11 月の最後の 5 日も含める\n        self.T = range(-H, len(p.days))\n';
const T_0 = '        self.T = range(len(p.days))\n';
const TAIL_F = '        self.hard()\n        if explain:\n            self.m.add_assumptions(self.lits.values())\n        else:\n            self.soft()\n';
const TAIL_0 = '        self.hard()\n        self.soft()\n';
const NEED_F = [
  '        """制約に名前を付ける（書き出したモデルやログで読めるように）"""',
  '        ct.with_name(name)',
  '        # 解けない理由を探すとき：仮定（assumption）のリテラルが真のときだけ効く制約にする',
  '        if self.explain:',
  '            ct.only_enforce_if(self.lits.setdefault(name, self.m.new_bool_var(name)))',
  '',
].join('\n');
const NEED_0 = '        """制約に名前を付ける（書き出したモデルやログで読めるように）"""\n        ct.with_name(name)\n';
const HIST = [
  '        # 11 月の最後の 5 日は、確定した勤務で固定する',
  '        for i in ids:',
  '            for t, s in zip(range(self.T.start, 0), p.last[i]):',
  '                m.add(x[i, t, SHIFTS.index(s)] == 1)',
  '',
].join('\n');
const IMPL = '                m.add_implication(x[i, t - 1, A], x[i, t, O])\n';
const DAY0 = '            m.add(x[i, 0, A] == 0)  # 1 日目は前の日がないので明けにはならない\n';
const FAIR_HEAD = [
  '        nights = [sum(x[n.id, t, N] for t in month) for n in p.nurses if n.role in ("リーダー", "一般")]',
  '        weekend = [sum(x[n.id, t, D] + x[n.id, t, N] for t in month if p.holiday(t)) for n in p.nurses]',
  '',
].join('\n');
const FAIR_F = FAIR_HEAD + [
  '        # 公平さ：いちばん多い人と少ない人の差',
  '        fair_night = self.spread(nights)',
  '        fair_weekend = self.spread(weekend)',
  '',
].join('\n');
const FAIR_SUM = FAIR_HEAD + [
  '        # 公平さ：夜勤と土日・年末の勤務',
  '        fair_night = sum(nights)',
  '        fair_weekend = sum(weekend)',
  '',
].join('\n');
const MIN_F = '        m.minimize(R.W_WISH * sum(missed) + R.W_NIGHT * fair_night + R.W_WEEKEND * fair_weekend + R.W_PAIR * sum(alone))\n';
const MIN_0 = '        m.minimize(R.W_WISH * sum(missed) + R.W_PAIR * sum(alone))\n';
const SPREAD = [
  '',
  '    def spread(self, counts):',
  '        """最多と最少の差"""',
  '        hi, lo = self.m.new_int_var(0, 31, ""), self.m.new_int_var(0, 31, "")',
  '        self.m.add_max_equality(hi, counts)',
  '        self.m.add_min_equality(lo, counts)',
  '        return hi - lo',
  '',
].join('\n');
/* solve.py, report.py */
const IMPORT_F = 'from . import data, explain, report\n';
const IMPORT_0 = 'from . import data, report\n';
const ELSE_F = '    else:\n        res["why"] = explain.why(p)\n';
const WHY_F = [
  '        if res.get("why"):',
  '            out.append(f"解けない理由：次の {len(res[\'why\'])} 件の条件は同時には満たせません")',
  '            out += [f"  ・{w}" for w in res["why"]]',
  '',
].join('\n');

const FAIR_TEST = [
  '',
  '',
  'def test_nights_and_weekends_are_fair(december):',
  '    """夜勤の回数（リーダー・一般）と土日・年末の勤務の差は 1 まで"""',
  '    p, res = december',
  '    s = stats(p, res["roster"])',
  '    assert s["night_range"][1] - s["night_range"][0] <= 1',
  '    assert s["weekend_range"][1] - s["weekend_range"][0] <= 1',
  '',
].join('\n');

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const M = 'roster/model.py';
const EDITS = [
  { file: M, v: { 0: INIT_0, 5: INIT_F } },
  { file: M, v: { 0: T_0, 1: T_F } },
  { file: M, v: { 0: TAIL_0, 5: TAIL_F } },
  { file: M, v: { 0: NEED_0, 5: NEED_F } },
  { file: M, v: { 0: '', 1: HIST } },
  { file: M, v: { 0: IMPL + DAY0, 1: IMPL } },
  { file: M, v: { 0: '', 2: FAIR_SUM, 3: FAIR_F } },
  { file: M, v: { 0: MIN_0, 2: MIN_F } },
  { file: M, v: { 0: '', 3: SPREAD } },
  { file: 'roster/solve.py', v: { 0: IMPORT_0, 5: IMPORT_F } },
  { file: 'roster/solve.py', v: { 0: '', 5: ELSE_F } },
  { file: 'roster/report.py', v: { 0: '', 5: WHY_F } },
  { file: 'roster/explain.py', from: 5 },
  { file: 'tests/conftest.py', from: 1 },
  { file: 'tests/test_model.py', from: 1 },
  { file: 'tests/test_model.py', v: { 0: '', 3: 'from roster.report import stats\n' } },
  { file: 'tests/test_model.py', v: { 0: '', 3: FAIR_TEST } },
  { file: 'tests/test_explain.py', from: 5 },
  ...['app/__init__.py', 'app/main.py', 'app/templates/base.html', 'app/templates/index.html', 'app/static/style.css',
    'tests/test_app.py'].map((file) => ({ file, from: 4 })),
];
/* the page's explanation of an infeasible result (stage 5) */
const PAGE_WHY_START = '{# why #}';
const PAGE_WHY_END = '{# /why #}';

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
  if (file === 'app/templates/index.html') {
    const L = s.split('\n');
    const a = L.findIndex((l) => l.includes(PAGE_WHY_START)), b = L.findIndex((l) => l.includes(PAGE_WHY_END));
    if (a < 0 || b < 0) throw new Error('stages: index.html has no why block');
    s = (n < 5 ? [...L.slice(0, a), ...L.slice(b + 1)] : [...L.slice(0, a), ...L.slice(a + 1, b), ...L.slice(b + 1)]).join('\n');
  }
  return s;
}

/** writes the project at stage n into the working folder (data/, out/ and .venv stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === t) continue;   // unchanged: keep the file time (uvicorn --reload)
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, HIST, DAY0, T_0, T_F, FAIR_SUM, FAIR_F, MIN_0, MIN_F, SPREAD, NEED_0, NEED_F, ELSE_F, IMPORT_F, IMPORT_0 };
