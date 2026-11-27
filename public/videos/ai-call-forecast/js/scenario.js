/*
 * Timeline: call-volume forecasting and staffing for a call centre (self-developed, fictional company, synthetic data),
 * ~8.7 min: the plan and the synthetic 30-minute data → Prophet on daily totals with regressors, the rolling-origin
 * backtest typed (mistake 1: no holidays — the worst days are all holidays, forecast like weekdays; fixed with Japanese
 * holidays and 年末年始) → the daily forecast spread over the 30-minute slots (mistake 2: one profile averaged over all
 * days flattens the weekday 10:00 peak; fixed with a profile per kind of day) → Erlang C (mistake 3: the traffic divided
 * by 30 minutes while the handle time is in seconds — the unit test fails; fixed) → the plan for November with
 * shrinkage and shifts → the dashboard (FastAPI) → pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and the
 * dashboard's screens (js/site-snapshot.js) — tools/snapshots/ai-call-forecast/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, Py } = window.Cp;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const MO = 'forecast/model.py', BT = 'forecast/backtest.py', ER = 'forecast/erlang.py';
  const URL0 = 'localhost:4841';
  const UV = 'uvicorn app.main:app --port 4841';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '祝日（翌日の反動も）と年末年始（': { r: 'shukujitsu(yokujitsunohandoumo)tonenmatsunenshi(', segs: ['祝日', '（', '翌日の', '反動も', '）と', '年末年始', '（'] },
    '〜': { r: '~', segs: ['〜'] },
    '）を': { r: ')wo', segs: ['）を'] },
    'の': { r: 'no', segs: ['の'] },
    'に': { r: 'ni', segs: ['に'] },
    '祝日': { r: 'shukujitsu', segs: ['祝日'] },
    '年末年始': { r: 'nenmatsunenshi', segs: ['年末年始'] },
    '日の中の割合（': { r: 'nichinonakanowariai(', segs: ['日の中の', '割合', '（'] },
    '分ごと）：平日と、土日・祝日・年末年始（休日）で分けて平均する': { r: 'bungoto):heijitsuto,donichi/shukujitsu/nenmatsunenshi(kyuujitsu)dewaketeheikinsuru', segs: ['分ごと', '）：', '平日と、', '土日', '・', '祝日', '・', '年末年始', '（休日）', 'で', '分けて', '平均する'] },
    '休日': { r: 'kyuujitsu', segs: ['休日'] },
    '平日': { r: 'heijitsu', segs: ['平日'] },
    '日の予測': { r: 'nichinoyosoku', segs: ['日の', '予測'] },
    '×': { r: 'kakeru', segs: ['×'] },
    'その日の種類の割合': { r: 'sonohinoshuruinowariai', segs: ['その日の', '種類の', '割合'] },
    '→': { r: 'yajirushi', segs: ['→'] },
    '分ごとの予測（': { r: 'bungotonoyosoku(', segs: ['分ごとの', '予測', '（'] },
    '）': { r: ')', segs: ['）'] },
    'コマ（': { r: 'koma(', segs: ['コマ', '（'] },
    '分）の秒数': { r: 'bun)nobyousuu', segs: ['分', '）の', '秒数'] },
    '（単位をそろえる）': { r: '(tanniwosoroeru)', segs: ['（', '単位を', 'そろえる', '）'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const total = (key) => { const m = plain(key).match(/全体\s+([\d.]+%)\s+([\d.]+%)/); return m ? { d: m[1], s: m[2] } : { d: '?', s: '?' }; };
  const bias = (key, slot) => grab(key, new RegExp(slot + '\\s+([+-]\\d+%)'));
  const uv = R.uv.html.map((l) => (l === '' ? ' ' : l)), P = R.uv.parts;

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  async function typeAt(line, lines, o = {}) {
    await Code.reveal(line, 500);
    await Code.newLineAfter(line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 24 });
  }
  const typeAfter = (needle, lines, o) => typeAt(Code.find(needle).line, lines, o);
  /** lines typed at the start of line `line` (the rest of that line follows them) */
  async function typeBefore(line, lines, o = {}) {
    await Code.reveal(line, 500, 12);
    await Code.clickAt(line, 0);
    await Code.type(code(lines), { kps: o.kps || 24 });
  }
  async function fillTodo(lines, o = {}) {
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(lines), { kps: o.kps || 24 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  async function again(cmd, out, o = {}) {
    Term.render(`<span class="tw2">${D.esc(cmd)}</span><span class="caret"></span>`);
    await Keycap.show(['↑'], 500);
    await wait(300);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + `<span class="tw2">${D.esc(cmd)}</span>`);
    Term.render(null);
    await Term.out(out, o);
    Term.render('<span class="caret"></span>');
  }
  async function runSlow(cmd, key, o = {}) {
    const lines = Out(key);
    const n = o.first != null ? o.first : 0;
    await Term.run(cmd, [...lines.slice(0, n), o.ms || 2200, ...lines.slice(n)], { gap: o.gap || 60 });
  }
  const check = (path, want, tag) => {
    const got = Code.text(path);
    if (got === want) return;
    const a = got.split('\n'), b = want.split('\n');
    const i = a.findIndex((l, k) => l !== b[k]);
    console.warn('[demo] ' + path + ' differs from the expected text (' + tag + ')');
    window.__typeDiff = (window.__typeDiff || []).concat(`${tag} L${i}: ${JSON.stringify(a[i])} != ${JSON.stringify(b[i])}`);
  };
  async function go(key, o = {}) {
    Browser.nav('app', { url: App.url(key), title: App.title(key), page: 'app', fav: 'dev' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) { Code.addFile(n.path, texts[n.path] || '', { silent: true }); if (open) Code.status[n.path] = 'U'; }
    Code.renderTree();
    Code.gitBadge();
  }
  function addLater(p, n) { Code.addFile(p, F.at[p][n]); Code.mark(p, 'U'); }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic data */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：コールセンターの入電予測と人員計画（Python・Prophet）。会社は架空、入電は合成データ');
    await hoverLine('サンプル通販 お客様センター（架空）', { ax: 0.35, hold: 2200 });
    await hoverLine('python -m forecast.backtest', { ax: 0.3, hold: 1600 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('受付は毎日 9:00〜21:00（30 分 × 24 コマ）。いまは「去年 × 伸び率」の表計算で、朝の山に電話がつながらない日がある');
    await hoverLine('受付は毎日 9:00〜21:00', { hold: 2000 });
    await hoverLine('朝の山で電話がつながらない日がある', { hold: 2000 });
    Caption.set('目標は 20 秒以内に 80%（80/20）。Prophet で日ごとの予測 → 30 分ごとに分ける → アーラン C で必要な人数');
    await hoverLine('目標のサービスレベル', { hold: 2000 });
    await hoverLine('Prophet で日ごとの入電数', { hold: 1800 });
    await hoverLine('精度はローリング・オリジン', { hold: 2000 });
    await hoverLine('アーラン C：30 分ごと', { hold: 1600 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('Python 3.12（uv の仮想環境）：Prophet 1.5（CmdStan）・holidays（日本の祝日）・pandas・FastAPI・pytest');
    await hoverLine('"prophet>=1.5"', { ax: 0.3, hold: 2000 });
    await hoverLine('"holidays>=0.109"', { ax: 0.3, hold: 1500 });

    await Code.openFile('scripts/make_data.py', { top: 0 });
    Caption.set('合成データ：伸び・曜日・季節・祝日と年末年始・月初の請求・月末・キャンペーン（3 日間）で日の入電数が動く');
    await hoverLine('def day_level(d, camp):', { ax: 0.35, hold: 1800 });
    await hoverLine('f *= 0.62  # 祝日は日曜より少し少ない', { ax: 0.45, hold: 2000 });
    await hoverLine('f *= 1.25  # 祝日・年末年始の明けは', { ax: 0.45, hold: 2000 });
    await hoverLine('f *= 1.15  # 月初：請求の案内', { ax: 0.45, hold: 1600 });
    Caption.set('1 日の中の形は平日（朝 10 時の山と昼休みのへこみ）と土日祝（昼すぎの山）で違う。数はポアソン分布でばらつく');
    await hoverLine('def profile(is_off):', { ax: 0.35, hold: 2000 });
    await hoverLine('w[(h > 12) & (h < 13)] *= 0.8', { ax: 0.45, hold: 1800 });
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('07:41');
    await runSlow('python scripts/make_data.py', 'makeData', { ms: 1800 });
    addFolder('data', ['data/calls_30min.csv', 'data/campaigns.csv'], R);
    Caption.set(`2 年 × 24 コマ ＝ ${grab('makeData', /= ([\d,]+) 行/)} 行。1 日 平均 ${grab('makeData', /1 日 平均 ([\d,]+) 件/)} 件、平日は ${grab('makeData', /いちばん多いのは (\d\d:\d\d)/)} のコマがいちばん多い`);
    Issue.ok(termRows(/日 × 24 コマ|1 日 平均|平日の 30 分ごと/, 900, 12), '合成データ');
    await readHold(5400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/calls_30min.csv', { top: 0 });
    Caption.set('30 分ごとの入電数（ds, calls）。2024-11-01 から 2026-10-31 まで。キャンペーンの日付は別の表に（11 月の予定も）');
    await hoverLine('2024-11-01 10:00', { ax: 0.25, hold: 2200 });
    await Code.openFile('data/campaigns.csv', { top: 0 });
    Caption.set('キャンペーンの予定（架空のセール）：日付は前もって分かるので、11/27 からのセールも説明変数に使える');
    await hoverLine('2026-11-27', { ax: 0.3, hold: 2600 });
  });

  /* 2 — Prophet, the rolling-origin backtest and the holidays (mistake 1) */
  scene('backtest', async () => {
    Caption.step(2);
    skip('07:50');
    await collapse('data');
    await Code.openFile('forecast/data.py', { top: 0 });
    Caption.set('説明変数：キャンペーン（3 日で 1.0 → 0.6 → 0.3）・月初（1〜3 日）・月末。どれも前もって分かるもの');
    await hoverLine('def regressors(days):', { ax: 0.35, hold: 2000 });
    await hoverLine('"month_start": (days.day <= 3)', { ax: 0.45, hold: 1600 });
    Caption.set('休日の形の日：土日・祝日・年末年始（12/29〜1/3）。祝日は holidays パッケージの日本の祝日（振替休日も）');
    await hoverLine('def is_off(d, jp):', { ax: 0.35, hold: 1800 });
    await hoverLine('YEAR_END = [', { ax: 0.35, hold: 1500 });
    await Code.openFile(MO, { top: 0 });
    Caption.set('Prophet は日ごとの合計で：曜日と季節は掛け算（multiplicative）、季節の滑らかさは 6 次まで');
    await hoverLine('m = Prophet(seasonality_mode="multiplicative"', { ax: 0.45, hold: 2400 });
    await hoverLine('m.add_regressor(r)', { ax: 0.4, hold: 1500 });
    Caption.set('30 分ごとは「日の予測 × 1 日の中の割合」：割合は過去の日の平均');
    await hoverLine('def shares(train):', { ax: 0.35, hold: 2000 });
    await hoverLine('def spread(daily_fc, sh):', { ax: 0.35, hold: 1600 });
    await Code.openFile(BT, { top: 0 });
    Caption.set('検証はローリング・オリジン：2026 年 5〜10 月の各月を、その 1 日より前のデータだけで学習して予測（6 回）');
    await hoverLine('CUTOFFS = pd.date_range("2026-05-01"', { ax: 0.4, hold: 2000 });
    await fillTodo(F.typed.loop, { kps: 15 });
    await Code.save();
    check(BT, F.at[BT][0], 'loop');
    Caption.set('割合も学習の期間（train）だけから作る：先の月の実績を混ぜない。指標は WAPE（誤差の絶対値の合計 ÷ 実際の合計）');
    await hoverLine('fc = model.spread(model.predict(m, days), model.shares(train))', { ax: 0.5, hold: 2400 });
    await hoverLine('def wape(f, a):', { ax: 0.35, hold: 1800 });
    await Code.panel(true, { tall: true });
    skip('08:05');
    await runSlow('python -m forecast.backtest', 'bt0', { ms: 3200 });
    addFolder('reports', ['reports/backtest.json']);
    const t0 = total('bt0');
    Caption.set('6 回とも、日の WAPE（日の合計の誤差）と 30 分の WAPE（コマごとの誤差）を出す');
    Issue.show(termRows(/^\s+2026-\d\d\s/, 900, 30), '6 回');
    await wait(3600);
    Issue.hide();
    Caption.issue('祝日が入っていない', `日の WAPE ${t0.d}・30 分の WAPE ${t0.s}。誤差の大きい日は全部祝日：ふつうの平日として予測して +80% 以上`);
    Issue.show(termRows(/誤差の大きい日|^\s+\d\d\/\d\d（/, 900, 30), '祝日');
    await wait(5700);
    Issue.hide();
    Caption.set('祝日は入電が少なく、明けの日は多い。モデルはそれを知らない（祝日もふつうの曜日の 1 日）');
    await readHold(4500);

    await Code.panel(false);
    await Code.openFile(MO);
    Caption.set('日本の祝日（holidays パッケージ、振替休日も）と翌日の反動、年末年始（12/29〜1/5）を Prophet の holidays に');
    await typeBefore(Code.find('def fit(train):').line, [...F.typed.holidayFrame, '', '', ''], { kps: 15 });
    await typeAfter('"""train：日ごとの ds, y"""', [F.typed.fitYears], { kps: 15 });
    await Code.overwrite('daily_seasonality=False)', 'daily_seasonality=False, holidays=holiday_frame(years))', { kps: 15 });
    await Code.save();
    check(MO, F.at[MO][1], 'holidays');
    await Code.panel(true, { tall: true });
    skip('08:21');
    await runSlow('python -m forecast.backtest', 'bt1', { ms: 3200 });
    const t1 = total('bt1');
    Caption.fixed(`日の WAPE ${t0.d} → ${t1.d}。残る大きな誤差は GW のような連休（祝日が続く日）`);
    Issue.ok(termRows(/^\s+全体|誤差の大きい日|^\s+\d\d\/\d\d（/, 900, 30), `日の WAPE ${t1.d}`);
    await readHold(5400);
    Issue.hide();
    Caption.set('GW は祝日が続き、「祝日の翌日の反動」が次の祝日に重なる：連休の扱いは次の改善の候補（データを足して確かめる）');
    await readHold(4200);
  });

  /* 3 — the intraday profile (mistake 2: the morning peak flattened) */
  scene('profile', async () => {
    Caption.step(3);
    skip('08:28');
    Caption.issue('朝の山がならされる', `でも 30 分の WAPE は ${total('bt1').s}。平日の 10:00 は ${bias('bt1', '10:00')}、12:00 は ${bias('bt1', '12:00')}、夕方も低い`);
    Issue.show(termRows(/^\s+\d\d:\d\d\s+[+-]/, 1100, 12), '平日の 30 分ごと');
    await wait(6000);
    Issue.hide();
    Caption.set('割合を全部の日で平均していた：土日祝の「昼すぎの山」が混ざり、平日の朝 10 時の山が低く、昼が高くなる');
    await readHold(5700);
    await Code.panel(false);
    await Code.openFile(MO);
    Caption.set('割合は平日と、土日・祝日・年末年始（休日）で分けて平均し、その日の種類の割合で分ける');
    const a = Code.find('def shares(train):').line;
    await Code.reveal(a, 400);
    await Code.selectLines(a, a + F.typed.profileFrom - 1);
    await Code.type(code(F.typed.profile), { kps: 15 });
    await Code.save();
    check(MO, F.at[MO][2], 'profile');
    await hoverLine('t["kind"] = t.day.map(', { ax: 0.45, hold: 2100 });
    await hoverLine('col = sh["休日" if data.is_off(d, jp) else "平日"]', { ax: 0.45, hold: 2000 });
    await Code.panel(true, { tall: true });
    skip('08:38');
    await runSlow('python -m forecast.backtest', 'bt2', { ms: 3200 });
    const t2 = total('bt2');
    Caption.fixed(`30 分の WAPE ${total('bt1').s} → ${t2.s}。平日の 10:00 のずれ ${bias('bt2', '10:00')}・12:00 ${bias('bt2', '12:00')}`);
    Issue.ok(termRows(/^\s+\d\d:\d\d\s+[+-]/, 1100, 12), 'ずれが小さい');
    await readHold(5400);
    Issue.hide();
    Caption.set(`30 分ごとの誤差 ${t2.s} の多くはポアソンのばらつき（1 コマ 30〜180 件）：日の WAPE ${t2.d} より大きくなるのは自然`);
    await readHold(5400);
    addLater('tests/test_model.py', 2);
    await Code.panel(false);
    await Code.openFile('tests/test_model.py', { top: 0 });
    Caption.set('テストも追加：割合は日の種類ごとに合計 1、平日は 10:00 がいちばん大きい、検証は 1 日より前のデータだけ');
    await hoverLine('def test_weekday_morning_peak_is_kept():', { ax: 0.4, hold: 2000 });
    await hoverLine('def test_backtest_uses_only_the_past():', { ax: 0.4, hold: 1800 });
  });

  /* 4 — Erlang C (mistake 3: units), shrinkage and shifts */
  scene('erlang', async () => {
    Caption.step(4);
    skip('08:45');
    await Code.panel(false);
    await collapse('docs');
    await Code.openFile(ER, { top: 0 });
    Caption.set('アーラン C：呼量（アーラン）→ n 人のとき待たされる確率 → 20 秒以内に出られる割合 → 80% を満たす最小の n');
    await hoverLine('def traffic(calls, aht_sec):', { ax: 0.35, hold: 2000 });
    await hoverLine('def erlang_c(n, a):', { ax: 0.35, hold: 1800 });
    await hoverLine('return 1 - erlang_c(n, a) * math.exp(', { ax: 0.5, hold: 2100 });
    Caption.set('サービスレベル ＝ 1 − 待たされる確率 × e^(−(人数 − 呼量) × 20 秒 ÷ 平均処理時間)。ここでも秒と秒をそろえる');
    await readHold(4200);
    await hoverLine('while service_level(n, a, aht_sec, target_sec) < sl:', { ax: 0.5, hold: 1800 });
    await Code.openFile('tests/test_erlang.py', { top: 0 });
    Caption.set('テスト：30 分に 100 件・平均処理時間 180 秒なら 10 アーラン。漸化式は階乗の式と同じ値か');
    await hoverLine('assert erlang.traffic(100, 180) == 10', { ax: 0.4, hold: 2200 });
    await hoverLine('def test_erlang_c_matches_the_formula():', { ax: 0.4, hold: 1600 });
    await Code.panel(true, { tall: true });
    skip('08:52');
    await Term.run('pytest tests/test_erlang.py', Out('erl2'), { gap: 30 });
    Caption.issue('単位の取り違え', '呼量が 10 ではなく 600：平均処理時間は「秒」なのに、30 分を「30」で割っていた（60 倍）');
    Issue.show(termRows(/assert 600|AssertionError|failed/, 900, 30), '600.0 == 10');
    await wait(5700);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(ER);
    Caption.set('コマの長さを秒で（30 × 60 ＝ 1,800 秒）。入電数 × 秒 ÷ 秒 ＝ アーラン（単位のない数）');
    await Code.overwrite('（30 分）', code(['（単位をそろえる）']), { kps: 15 });
    await Code.overwrite('/ 30', '/ INTERVAL_SEC', { kps: 15 });
    await typeBefore(Code.find('def traffic(calls, aht_sec):').line, [F.typed.interval, '', '', ''], { kps: 15 });
    await Code.save();
    check(ER, F.at[ER][3], 'interval');
    await Code.panel(true, { tall: true });
    skip('08:55');
    await again('pytest tests/test_erlang.py', Out('erl3'), { gap: 40 });
    Caption.set('呼量 ＝ 100 件 × 180 秒 ÷ 1,800 秒 ＝ 10。単位が「秒 ÷ 秒」でそろい、人数が現実的な値に');
    Caption.fixed('3 件とも合格：呼量 10 アーラン、80/20 を満たす最小の人数（1 人少ないと満たさない）');
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(3600);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile('forecast/plan.py', { top: 0 });
    Caption.set('人員計画：平均処理時間 330 秒・80/20・離席 30%（休憩・研修・欠勤）。シフトは早番・朝パート・中番・遅番');
    await hoverLine('SHRINKAGE = 0.30', { ax: 0.35, hold: 2000 });
    await hoverLine('SHIFTS = {', { ax: 0.4, hold: 2000 });
    Caption.set('シフトは遅い時間から順に埋め、朝 10 時の山は短時間の朝パートで受ける（その日の 30 分ごとの必要人数を必ず満たす）');
    await hoverLine('def shifts(need):', { ax: 0.35, hold: 2000 });
    await hoverLine('part = max(0, max(need[0:4]) - early', { ax: 0.5, hold: 2100 });
    Caption.set('全期間（2 年）で学習し直して 11 月を予測 → 30 分ごと → 呼量・電話に出る人数・シフトの人数 → JSON に保存');
    await hoverLine('def plan():', { ax: 0.35, hold: 1800 });
    await hoverLine('fi["agents"] = fi.forecast.map(', { ax: 0.5, hold: 1800 });
    addLater('tests/test_plan.py', 3);
    await Code.panel(true, { tall: true });
    skip('09:01');
    await runSlow('python -m forecast.plan', 'plan3', { ms: 2600 });
    addFolder('out', ['out/plan_2026-11.json']);
    Caption.set(`11 月の予測は合計 ${grab('plan3', /合計 ([\d,]+) 件/)} 件。11/02（月）は月初の月曜で、10:00 に ${grab('plan3', /10:00\s+[\d.]+\s+[\d.]+\s+(\d+) 人/)} 人が電話に出る必要`);
    Issue.ok(termRows(/^\s+(09:30|10:00|10:30)\s/, 900, 40), '朝の山');
    await readHold(5400);
    Issue.hide();
    Caption.set(`シフト（11/02）：${grab('plan3', /シフト（11\/02）：(.+)$/m)}`);
    Issue.ok(termRows(/^シフト/, 900, 6), 'シフト');
    await readHold(4800);
    Issue.hide();
    Caption.set('朝パート（9:00〜13:00）で 10 時の山を受けるので、早番・中番・遅番は午後と夜の人数に合わせられる');
    await readHold(4200);
  });

  /* 5 — the dashboard and the tests */
  scene('page', async () => {
    Caption.allDone();
    skip('09:10');
    await Code.panel(false);
    await collapse('forecast');
    await collapse('scripts');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/index.html', 'app/__init__.py', 'app/charts.py', 'app/main.py'],
      Object.fromEntries(['app/static/style.css', 'app/templates/base.html', 'app/templates/index.html', 'app/__init__.py', 'app/charts.py', 'app/main.py'].map((p) => [p, F.at[p][4]])), true);
    addLater('tests/test_app.py', 4);
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('人員計画の画面（FastAPI ＋ Jinja2）：保存した 11 月の計画と検証の結果を読む。日は URL（?day=）で選ぶ');
    await hoverLine('def index(request: Request, day: str = "2026-11-02"):', { ax: 0.45, hold: 2100 });
    await Code.openFile('app/charts.py', { top: 0 });
    Caption.set('グラフはサーバーで SVG に：日ごとの予測（休日は薄く）・30 分ごとの入電・必要な人数・検証のずれ');
    await hoverLine('def month(days, selected):', { ax: 0.35, hold: 1800 });
    await hoverLine('def slots(rows, key, unit, color, inner=None):', { ax: 0.4, hold: 1800 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    await Term.run(UV, uv.slice(0, P.dash1), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(600);

    skip('09:12');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('dash1', { ms: 900 });
    TT.print('uvicorn', uv.slice(P.dash1, P.dash2));
    Caption.set('上に検証の WAPE と 11 月の予測、選んだ日（11/02）の入電・電話に出る人数の山・シフトの人数');
    Issue.ok(inApp('.kpi'), '人員計画');
    await readHold(2400);
    Issue.hide();
    Caption.set(`検証の WAPE：日 ${(el('.kpi:nth-child(1) b') || { textContent: '' }).textContent}・30 分 ${(el('.kpi:nth-child(2) b') || { textContent: '' }).textContent}。人員計画の誤差の目安として画面に出しておく`);
    await hoverUi(el('.kpi:nth-child(1)'), { ax: 0.5, hold: 1800 });
    await hoverUi(el('.kpi:nth-child(2)'), { ax: 0.5, hold: 1800 });
    await hoverUi(el('.kpi:nth-child(5)'), { ax: 0.5, hold: 1600 });
    await readHold(4800);
    Issue.hide();
    Caption.set('11 月の日ごとの予測：土日・祝日は薄く、11/3（文化の日）・11/23（勤労感謝の日）は低い。月末のセールで高い');
    await hoverUi(el('.card:nth-of-type(2) svg'), { ax: 0.5, ay: 0.5, hold: 3900 });
    Caption.set('11/02 の 30 分ごと：朝 10 時の山。必要な人数は濃い棒（電話に出る）と薄い棒（離席 30% を足したシフト）');
    await hoverUi(el('.two .card:nth-child(1) svg'), { ax: 0.3, ay: 0.5, hold: 3300 });
    await hoverUi(el('.two .card:nth-child(2) svg'), { ax: 0.3, ay: 0.5, hold: 3300 });
    await App.scroll('app', 420, 1000);
    Caption.set('シフトの人数と 30 分ごとの表（入電・呼量・電話に出る人数・シフトの人数）。下は検証の平日の 30 分ごとのずれ');
    Issue.ok(inApp('.shifts'), 'シフト');
    await readHold(3900);
    Issue.hide();
    await hoverUi(el('.slots tr:nth-child(3)'), { ax: 0.5, hold: 2400 });
    Caption.set('検証のずれ：平日の 30 分ごとに ±2% ほど。朝 10 時の山も昼も、割合を分けてからは偏りがない');
    await hoverUi(el('.two:nth-of-type(2) .card:nth-child(1) svg'), { ax: 0.5, ay: 0.4, hold: 2800 });
    await App.scroll('app', 0, 800);
    Caption.set('月末のセール（11/27）の棒をクリック：その日の 30 分ごとと必要な人数');
    await clickUi(el('a[href="/?day=2026-11-27"] rect'), { kind: 'hand', after: 80 });
    await go('dash2', { ms: 700 });
    TT.print('uvicorn', uv.slice(P.dash2, P.dash3));
    Issue.ok(inApp('.kpi:nth-child(4), .kpi:nth-child(6)'), '11/27');
    await readHold(4500);
    Issue.hide();
    Caption.set('文化の日（11/3）：休日の形（昼すぎの山）で分けるので、朝の人数は少なくてよい');
    await clickUi(el('a[href="/?day=2026-11-03"] rect'), { kind: 'hand', after: 80 });
    await go('dash3', { ms: 700 });
    TT.print('uvicorn', uv.slice(P.dash3, P.end));
    Caption.set('祝日は入電が少なく、山は昼すぎ：同じ割合で分けていたら、朝に人を置きすぎ、昼に足りなくなるところ');
    await readHold(3600);
    await hoverUi(el('.two .card:nth-child(1) svg'), { ax: 0.5, ay: 0.5, hold: 3900 });
    Issue.ok(inApp('.kpi:nth-child(4), .kpi:nth-child(6)'), '11/03');
    await readHold(3900);
    Issue.hide();

    skip('09:40');
    await Win.switchTo('code');
    await TT.add('powershell 2');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：アーラン C・割合と検証・シフト・画面`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(3900);
    Issue.hide();
    Caption.set('祝日・月初・セールと朝の山まで 30 分ごとに予測し、20 秒以内に 80% に必要な人数とシフトに');
    await wait(13000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 160;
      Term.prompt = `(.venv) PS ${K.V.project.path}> `;
      Code.init(F.files, F.tree);
      Object.values(Code.files).forEach((f) => { if (/\.py$/.test(f.path)) f.indent = PY4; });
      const add = Code.addFile.bind(Code);
      Code.addFile = (p, t, o = {}) => add(p, t, /\.py$/.test(p) ? { indent: PY4, ...o } : o);
      Py.init("3.12.16 ('.venv': venv)");
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
