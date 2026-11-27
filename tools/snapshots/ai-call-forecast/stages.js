/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: Prophet without holidays; one intraday profile averaged over all days; the Erlang traffic
 *      divided by 30 (minutes) while the handle time is in seconds
 *   1  mistake 1 fixed: Japanese holidays (and the day after) and 年末年始 as Prophet holidays
 *   2  mistake 2 fixed: the intraday profile per kind of day (平日 / 土日祝), so the weekday 10:00 peak is kept;
 *      tests/test_model.py
 *   3  mistake 3 fixed: the traffic in Erlangs with the interval in seconds (INTERVAL_SEC); tests/test_plan.py
 *   4  the dashboard (app/) and its test, after a cut
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 4;

/* model.py */
const HOLIDAY_FRAME = [
  'def holiday_frame(years):',
  '    """祝日（翌日の反動も）と年末年始（12/29〜1/5）を Prophet の holidays に"""',
  '    jp = data.jp_holidays(years)',
  '    rows = [{"holiday": "祝日", "ds": pd.Timestamp(d), "lower_window": 0, "upper_window": 1} for d in jp]',
  '    rows += [{"holiday": "年末年始", "ds": pd.Timestamp(y, 12, 29), "lower_window": 0, "upper_window": 7} for y in years]',
  '    return pd.DataFrame(rows)',
  '',
  '',
  '',
].join('\n');
const FIT_F = [
  '    years = range(train.ds.dt.year.min(), train.ds.dt.year.max() + 2)',
  '    m = Prophet(seasonality_mode="multiplicative", yearly_seasonality=6, weekly_seasonality=True, daily_seasonality=False, holidays=holiday_frame(years))',
  '',
].join('\n');
const FIT_0 = '    m = Prophet(seasonality_mode="multiplicative", yearly_seasonality=6, weekly_seasonality=True, daily_seasonality=False)\n';
const PROFILE_F = [
  'def shares(train):',
  '    """1 日の中の割合（30 分ごと）：平日と、土日・祝日・年末年始（休日）で分けて平均する"""',
  '    jp = data.jp_holidays(range(train.ds.dt.year.min(), train.ds.dt.year.max() + 1))',
  '    t = train.assign(day=train.ds.dt.normalize(), slot=train.ds.dt.strftime("%H:%M"))',
  '    t["kind"] = t.day.map(lambda d: "休日" if data.is_off(d, jp) else "平日")',
  '    t["share"] = t.calls / t.groupby("day").calls.transform("sum")',
  '    return t.groupby(["kind", "slot"]).share.mean().unstack(level=0)',
  '',
  '',
  'def spread(daily_fc, sh):',
  '    """日の予測 × その日の種類の割合 → 30 分ごとの予測（ds, forecast）"""',
  '    jp = data.jp_holidays(range(daily_fc.ds.dt.year.min(), daily_fc.ds.dt.year.max() + 1))',
  '    rows = []',
  '    for d, y in zip(daily_fc.ds, daily_fc.yhat):',
  '        col = sh["休日" if data.is_off(d, jp) else "平日"]',
  '        rows += [(d + pd.Timedelta(f"{slot}:00"), y * s) for slot, s in col.items()]',
  '    return pd.DataFrame(rows, columns=["ds", "forecast"])',
  '',
].join('\n');
const PROFILE_0 = [
  'def shares(train):',
  '    """1 日の中の割合（30 分ごと）：過去の日の平均"""',
  '    t = train.assign(day=train.ds.dt.normalize(), slot=train.ds.dt.strftime("%H:%M"))',
  '    t["share"] = t.calls / t.groupby("day").calls.transform("sum")',
  '    return t.groupby("slot").share.mean()',
  '',
  '',
  'def spread(daily_fc, sh):',
  '    """日の予測 × 割合 → 30 分ごとの予測（ds, forecast）"""',
  '    rows = []',
  '    for d, y in zip(daily_fc.ds, daily_fc.yhat):',
  '        rows += [(d + pd.Timedelta(f"{slot}:00"), y * s) for slot, s in sh.items()]',
  '    return pd.DataFrame(rows, columns=["ds", "forecast"])',
  '',
].join('\n');
/* erlang.py */
const TRAFFIC_F = [
  'INTERVAL_SEC = 30 * 60  # 1 コマ（30 分）の秒数',
  '',
  '',
  'def traffic(calls, aht_sec):',
  '    """呼量（アーラン）＝ 入電数 × 平均処理時間 ÷ コマの長さ（単位をそろえる）"""',
  '    return calls * aht_sec / INTERVAL_SEC',
  '',
].join('\n');
const TRAFFIC_0 = [
  'def traffic(calls, aht_sec):',
  '    """呼量（アーラン）＝ 入電数 × 平均処理時間 ÷ コマの長さ（30 分）"""',
  '    return calls * aht_sec / 30',
  '',
].join('\n');

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'forecast/model.py', v: { 0: '', 1: HOLIDAY_FRAME } },
  { file: 'forecast/model.py', v: { 0: FIT_0, 1: FIT_F } },
  { file: 'forecast/model.py', v: { 0: PROFILE_0, 2: PROFILE_F } },
  { file: 'forecast/erlang.py', v: { 0: TRAFFIC_0, 3: TRAFFIC_F } },
  { file: 'tests/test_model.py', from: 2 },
  { file: 'tests/test_plan.py', from: 3 },
  ...['app/__init__.py', 'app/main.py', 'app/charts.py', 'app/templates/base.html', 'app/templates/index.html', 'app/static/style.css',
    'tests/test_app.py'].map((file) => ({ file, from: 4 })),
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

/** writes the project at stage n into the working folder (data/, reports/, out/ and .venv stay; unchanged files keep their time) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === t) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, HOLIDAY_FRAME, FIT_0, FIT_F, PROFILE_0, PROFILE_F, TRAFFIC_0, TRAFFIC_F };
