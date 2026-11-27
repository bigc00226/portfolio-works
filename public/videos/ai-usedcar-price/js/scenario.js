/*
 * Timeline: a used-car buy-price appraisal model (self-developed, fictional car types, synthetic data), ~8 min:
 *   the plan and the synthetic trades (the same car is sold several times) → LightGBM on the log price, first evaluated
 *   on rows split at random (mistake 1: the same car in train and test — a test finds it; fixed with a split by car)
 *   → Optuna with GroupKFold → monotonicity (mistake 2: more km / an older year priced higher — a property test finds
 *   it; LightGBM refuses monotone constraints for the quantile models, so they go on the median) → the 10–90% range
 *   (mistake 3: only ~70% of new cars inside it — a test finds it; fixed with a conformal margin from the validation
 *   cars) → the appraisal page (FastAPI: price, range, SHAP reasons, the mileage curve) and pytest.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js) and the appraisal page's states
 * (js/site-snapshot.js) — tools/snapshots/ai-usedcar-price/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, inputType, Py } = window.Cp;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const MODEL = 'satei/model.py', SPLIT = 'satei/split.py', TUNE = 'satei/tune.py';
  const URL0 = 'localhost:4801';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '同じ車は同じ側に': { r: 'onajikurumahaonajigawani', segs: ['同じ', '車は', '同じ', '側に'] },
    '台の車が学習とテストの両方にある': { r: 'dainokurumagagakushuutotesutonoryouhouniaru', segs: ['台の', '車が', '学習と', 'テストの', '両方に', 'ある'] },
    '学習とテストの分け方：同じ車（車台番号）は、必ず学習かテストのどちらか一方に入れる': {
      r: 'gakushuutotesutonowakekata:onajikuruma(shadaibangou)ha,kanarazugakushuukatesutonodochirakaippouniireru',
      segs: ['学習と', 'テストの', '分け方', '：', '同じ', '車', '（車台番号）', 'は、', '必ず', '学習か', 'テストの', 'どちらか', '一方に', '入れる'],
    },
    '走行距離が増える・年式が古くなるだけで、査定額が上がってはいけない（テストの': {
      r: 'soukoukyorigafueru/nenshikigafurukunarudakede,sateigakugaagattehaikenai(tesutono',
      segs: ['走行距離が', '増える', '・', '年式が', '古くなるだけで、', '査定額が', '上がっては', 'いけない', '（テストの'],
    },
    '台で）': { r: 'daide)', segs: ['台で）'] },
    '走行距離が増えて高くなる': { r: 'soukoukyorigafuetetakakunaru', segs: ['走行距離が', '増えて', '高くなる'] },
    'か所・古い年式の方が高い': { r: 'kasho/furuinenshikinohougatakai', segs: ['か所', '・', '古い', '年式の', '方が', '高い'] },
    'か所': { r: 'kasho', segs: ['か所'] },
    '単調性の制約は査定額（中央値）に。': { r: 'tanchouseinoseiyakuhasateigaku(chuuouchi)ni.', segs: ['単調性の', '制約は', '査定額', '（中央値）', 'に。'] },
    'は分位点（': { r: 'habunniten(', segs: ['は', '分位点', '（'] },
    '）には付けられない': { r: ')nihatsukerarenai', segs: ['）には', '付けられない'] },
    '学習に出てこない車で、10〜': { r: 'gakushuunidetekonaikurumade,10~', segs: ['学習に', '出てこない', '車で、', '10〜'] },
    'の範囲に入る割合は': { r: 'nohanninihairuwariaiha', segs: ['の', '範囲に', '入る', '割合は'] },
    '前後（75〜': { r: 'zengo(75~', segs: ['前後', '（75〜'] },
    '）': { r: ')', segs: ['）'] },
    '範囲に入った割合': { r: 'hanninihaittawariai', segs: ['範囲に', '入った', '割合'] },
    '範囲の補正（': { r: 'hanninohosei(', segs: ['範囲の', '補正', '（'] },
    '）：学習に出てこない車（検証）で': { r: '):gakushuunidetekonaikuruma(kenshou)de', segs: ['）：', '学習に', '出てこない', '車', '（検証）で'] },
    'が入るように、上下に同じ幅だけ広げる': { r: 'gahairuyouni,jougenionajihabadakehirogeru', segs: ['が', '入るように、', '上下に', '同じ', '幅だけ', '広げる'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const mape = (key) => grab(key, /MAPE ([\d.]+%)/);
  const cover = (key) => grab(key, /入った割合 ([\d.]+%)/);
  const width = (key) => grab(key, /幅の平均 ([\d.]+ 万円)/);

  /* ------------------------------------------------------------- helpers (as ai-churn-predict) */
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
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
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
    await Code.type(code(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 26 });
  }
  const typeAfter = (needle, lines, o) => typeAt(Code.find(needle).line, lines, o);
  async function retype(from, to, lines, o = {}) {
    const a = Code.find(from).line;
    const L = Code.files[Code.active].lines;
    let b = a;
    while (b < L.length && !L[b].includes(to)) b++;
    await Code.reveal(a, 500);
    await Code.selectLines(a, b);
    await Code.type(code(lines), { kps: o.kps || 26 });
  }
  async function fillTodo(lines, o = {}) {
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(lines), { kps: o.kps || 26 });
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
    const n = o.first != null ? o.first : 1;
    await Term.run(cmd, [...lines.slice(0, n), o.ms || 1800, ...lines.slice(n)], { gap: o.gap || 70 });
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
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
  async function newTest(path, lines, o = {}) {
    await Code.newFile(path);
    await Code.type(code([...lines, '']), { kps: o.kps || 22 });
    await Code.save({ noStatus: true });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic trades */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：中古車の買取査定 AI（Python・LightGBM）。車種・メーカー・店は架空、取引データは合成');
    await hoverLine('LightGBM が対数の価格の中央値', { ax: 0.35, hold: 1400 });
    await hoverLine('python -m satei.tune --trials 25', { ax: 0.35, hold: 900 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('Python 3.12（uv の仮想環境 .venv）：LightGBM・Optuna・pandas・scikit-learn・FastAPI。テストは pytest');
    await hoverLine('"lightgbm>=4.7"', { ax: 0.3, hold: 1100 });
    await hoverLine('"optuna>=5.1"', { ax: 0.3, hold: 900 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('車の情報から、査定額の目安と「だいたいこの範囲」（10〜90%）を出し、根拠を添える');
    await hoverLine('査定額の目安と「だいたいこの範囲」', { hold: 1500 });
    Caption.set('同じ車（車台番号）が何度も売られるデータ。価格は対数で学習する（値下がりは掛け算で効く）');
    await hoverLine('同じ車（車台番号）が何度も売られる', { hold: 1300 });
    await hoverLine('価格は対数で学習する', { hold: 1100 });
    Caption.set('守ること：走行距離が増える・年式が古くなるだけで高くならない。範囲は 8 割が入るように');
    await hoverLine('走行距離が増える・年式が古くなるだけで高くならない', { hold: 1400 });
    Caption.set('評価は「学習に出てこない車」で：1 台ずつの誤差は MAPE、範囲は 10〜90% に入る割合');
    await hoverLine('テストは「学習に出てこない車」だけ', { hold: 1500 });

    await Code.openFile('scripts/make_data.py', { top: 0 });
    Caption.set('合成データ：架空の 8 車種の新車価格・年数と走行距離による値下がり（車種ごとの速さ）');
    await hoverLine('"コンパクト A": (180, 0.115, 0.045)', { ax: 0.45, hold: 1400 });
    Caption.set('その車だけの状態（内装・タイヤ…データにない）と、同じ車が 1〜4 回売られること');
    await hoverLine('condition = rng.normal(0, 0.07, n)', { ax: 0.45, hold: 1300 });
    await hoverLine('k = rng.choice([1, 2, 3, 4]', { ax: 0.45, hold: 1200 });
    Caption.set('価格（対数）＝ 新車価格 ＋ グレード・色・駆動 − 年数 − 走行距離（10 万 km から急に）− 修復歴 ＋ 車検 ＋ 相場 ＋ 状態');
    await hoverLine('- rate[i] * age ** 0.9', { ax: 0.45, hold: 1500 });
    await hoverLine('- 0.30 * repaired[i]', { ax: 0.45, hold: 1000 });
    Caption.set('相場は 2025 年の春に高く、その後は少しずつ落ち着く。年に走る距離は車ごとにばらつく（平均 8,500 km）');
    await hoverLine('def market(month):', { ax: 0.4, hold: 1200 });
    await hoverLine('km_per_year = np.exp(', { ax: 0.45, hold: 1300 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('11:58');
    await runSlow('python scripts/make_data.py', 'makeData', { first: 0, ms: 2000, gap: 70 });
    addFolder('data', ['data/listings.csv'], { 'data/listings.csv': R.listingsCsv });
    Caption.set(`取引 ${grab('makeData', /取引 ([\d,]+) 件/)} 件・車 ${grab('makeData', /車 ([\d,]+) 台/)} 台。同じ車が 2 回以上売られたのは ${grab('makeData', /2 回以上：([\d,]+) 台/)} 台`);
    Issue.ok(termRows(/取引 |^\s+\S+ \S\s+[\d,]+ 件|^\s+\S+\s+[\d,]+ 件/, 860, 14), '合成した取引');
    await readHold(2800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/listings.csv', { top: 0 });
    Caption.set('1 行＝1 回の取引：車台番号・取引日・車種・グレード・色・駆動・年式・走行距離・修復歴・車検の残り・価格');
    await hoverLine('listing_id,car_id,date', { ax: 0.3, hold: 1800 });
  });

  /* 2 — the same car in train and test (mistake 1) */
  scene('split', async () => {
    Caption.step(2);
    skip('12:04');
    await collapse('data');
    await Code.openFile('satei/features.py', { top: 0 });
    Caption.set('特徴量：車種・グレード・色・駆動はカテゴリー（LightGBM がそのまま扱う）、年式・走行距離・修復歴・車検・取引の月');
    await hoverLine('FEATURES = [*CATS', { ax: 0.35, hold: 1300 });
    await hoverLine('X["month"] = (df["date"].dt.year - 2024) * 12', { ax: 0.45, hold: 1300 });
    await hoverLine('return np.log(df["price"])', { ax: 0.4, hold: 1100 });
    await Code.openFile(MODEL, { top: 0 });
    Caption.set('モデル：対数の価格の中央値（査定額）と、10% と 90% の分位点（quantile）で範囲');
    await hoverLine('self.mid = regressor().fit(X, y)', { ax: 0.4, hold: 1100 });
    await hoverLine('objective="quantile", alpha=0.1', { ax: 0.45, hold: 1100 });
    await Code.openFile('satei/train.py', { top: 0 });
    Caption.set('評価：1 台ずつの誤差の平均（MAPE）、10〜90% の範囲に入った割合（80% が目安）、予測の合計 / 実際の合計');
    await hoverLine('"mape": float(np.mean(np.abs(p / y - 1)))', { ax: 0.45, hold: 1400 });
    await hoverLine('"cover": float(np.mean((lo <= y) & (y <= hi)))', { ax: 0.45, hold: 1300 });
    await Code.openFile(SPLIT, { top: 0 });
    Caption.set('まずは取引の行をランダムに 8:2 で学習とテストに分ける');
    await hoverLine('return train_test_split(', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('12:08');
    await runSlow('python -m satei.train', 'train0', { ms: 2400 });
    Caption.set(`テストの MAPE ${mape('train0')}（1 台ずつの誤差の平均）。……でも、同じ車台番号の取引が何度も出てくる`);
    Issue.show(termRows(/MAPE/, 900, 6), `MAPE ${mape('train0')}`);
    await readHold(2600);
    Issue.hide();

    await Code.panel(false);
    Caption.set('テストを書く：同じ車（車台番号）は、学習とテストの両方に入ってはいけない');
    await newTest('tests/test_split.py', F.typed.testSplit, { kps: 22 });
    check('tests/test_split.py', F.want['tests/test_split.py'], 'testSplit');
    await Code.panel(true, { tall: true });
    skip('12:12');
    await Term.run('pytest tests/test_split.py', Out('split1'), { gap: 30 });
    const both = grab('split1', /([\d,]+) 台の車が学習とテストの両方/);
    Caption.issue('同じ車が両方に', `${both} 台の車が学習とテストの両方に：テストに「学習で見た車」が入っていて、新しい車の査定を測れていない`);
    Issue.show(termRows(/台の車が学習とテストの両方/, 900, 30), `${both} 台`);
    await wait(4400);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(SPLIT);
    Caption.set('車台番号ごとに分ける（GroupShuffleSplit）：同じ車は必ずどちらか一方に');
    await Code.selectLines(0, Code.files[SPLIT].lines.length - 2);
    await Code.type(code(F.typed.split), { kps: 22 });
    await Code.save();
    check(SPLIT, F.want[SPLIT], 'split');
    await hoverLine('groups=df.car_id', { ax: 0.6, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('12:15');
    await again('pytest tests/test_split.py', Out('split2'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1400);
    Issue.hide();
    skip('12:16');
    await runSlow('python -m satei.train', 'train2', { ms: 2200 });
    Caption.fixed(`学習に出てこない車だけで測ると MAPE ${mape('train0')} → ${mape('train2')}：差は小さかったが、これが新しい車での実力`);
    Issue.ok(termRows(/MAPE/, 900, 6), `MAPE ${mape('train2')}`);
    await readHold(4200);
    Issue.hide();
  });

  /* 3 — Optuna */
  scene('optuna', async () => {
    Caption.step(3);
    skip('12:20');
    await Code.panel(false);
    await Code.openFile(TUNE, { top: 0 });
    Caption.set('Optuna でパラメーターを選ぶ。テストは使わず、学習の中で 3 つに分けて（GroupKFold：同じ車は同じ側に）');
    await hoverLine('train, _ = split.split(data.load())', { ax: 0.4, hold: 1300 });
    await fillTodo(F.typed.objective, { kps: 24 });
    await Code.save();
    check(TUNE, F.want[TUNE], 'objective');
    Caption.set('試すのは葉の数・学習率・葉の最小件数・使う列の割合・L2 正則化。TPE で 25 回');
    await hoverLine('sampler=optuna.samplers.TPESampler(seed=0)', { ax: 0.45, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('12:24');
    await Term.run('python -m satei.tune --trials 25', Out('tune2'), { gap: 420 });
    const best = grab('tune2', /最良（試行 \d+）MAPE ([\d.]+%)/);
    Caption.set(`25 回の試行で、交差検証の MAPE は最良 ${best}。選んだ値は models/params.json に`);
    Issue.ok(termRows(/最良（試行/, 900, 6), `最良 ${best}`);
    await readHold(2600);
    Issue.hide();
    await Code.panel(false);
    addFolder('models', ['models/model.joblib', 'models/params.json'], { 'models/params.json': JSON.stringify(R.params, null, 1) });
    await Code.openFile('models/params.json', { top: 0 });
    Caption.set('選ばれた値：葉 21・学習率 0.042・葉の最小件数 35・列の 6 割・L2 2.4（小さめの木を、少しずつ）');
    await hoverLine('"num_leaves"', { ax: 0.3, hold: 1300 });
    await hoverLine('"colsample_bytree"', { ax: 0.3, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('12:31');
    await runSlow('python -m satei.train', 'train2b', { ms: 2200 });
    Caption.fixed(`選んだパラメーターでテストの MAPE ${mape('train2')} → ${mape('train2b')}`);
    Issue.ok(termRows(/MAPE/, 900, 6), `MAPE ${mape('train2b')}`);
    await readHold(3600);
    Issue.hide();
  });

  /* 4 — monotonicity (mistake 2) */
  scene('mono', async () => {
    Caption.step(4);
    skip('12:38');
    await Code.panel(false);
    Caption.set('テストを書く：走行距離が増える・年式が古くなるだけで、査定額が上がってはいけない（テストの 30 台で）');
    await newTest('tests/test_monotone.py', F.typed.testMono, { kps: 24 });
    check('tests/test_monotone.py', F.want['tests/test_monotone.py'], 'testMono');
    await Code.panel(true, { tall: true });
    skip('12:42');
    await Term.run('pytest tests/test_monotone.py', Out('mono3'), { gap: 28 });
    const km = grab('mono3', /高くなる (\d+) か所/), yr = grab('mono3', /方が高い (\d+) か所/);
    Caption.issue('単調ではない', `走行距離が増えて高くなるところが ${km} か所、古い年式の方が高いところが ${yr} か所：データのばらつきを木が拾っている`);
    Issue.show(termRows(/走行距離が増えて高くなる/, 900, 40), `${km} か所・${yr} か所`);
    await wait(4200);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile('satei/features.py');
    Caption.set('制約の向き：年式 +1（新しいほど高い）、走行距離 −1、修復歴 −1、車検の残り +1');
    await hoverLine('MONOTONE = {"year": 1', { ax: 0.45, hold: 1600 });
    await Code.openFile(MODEL);
    Caption.set('LightGBM の monotone_constraints を、まずはすべてのモデルに付ける');
    await typeAfter('BASE = {', [F.typed.mono], { kps: 28 });
    await Code.overwrite(F.typed.regOk, F.typed.regBad, { kps: 26 });
    await Code.save();
    check(MODEL, F.want[MODEL][0], 'monoAll');
    await Code.panel(true, { tall: true });
    skip('12:50');
    await runSlow('python -m satei.train', 'train4', { ms: 2400, gap: 30 });
    Caption.issue('LightGBM のエラー', '「quantile の目的関数には monotone_constraints を使えない」：10%・90% のモデルには付けられない');
    Issue.show(termRows(/Cannot use ``monotone_constraints``/, 900, 10), 'quantile には付けられない');
    await wait(4000);
    Issue.hide();
    await Code.panel(false);
    await hoverLine('self.lo = regressor(objective="quantile", alpha=0.1)', { ax: 0.5, hold: 1600 });
    Caption.set('制約は査定額（中央値）のモデルに。範囲のモデルは制約なしで、中央値を越えないようにそろえる');
    await Code.overwrite(F.typed.regBad, F.typed.regOk, { kps: 26 });
    await retype('self.mid = regressor().fit(X, y)', 'self.mid = regressor().fit(X, y)', F.typed.mid, { kps: 28 });
    await Code.save();
    check(MODEL, F.want[MODEL][1], 'monoMid');
    await hoverLine('lo, hi = np.minimum(self.lo.predict(X), mid)', { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('12:54');
    Term.render('<span class="caret"></span>');
    await Term.run('pytest tests/test_monotone.py', Out('mono5'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();
    skip('12:56');
    await runSlow('python -m satei.train', 'train5', { ms: 2200 });
    Caption.fixed(`単調になった：走行距離・年式で逆転しない。MAPE は ${mape('train2b')} → ${mape('train5')}（制約の分の差）`);
    Issue.ok(termRows(/MAPE/, 900, 6), `MAPE ${mape('train5')}`);
    await readHold(3000);
    Issue.hide();
    Caption.set('少し精度を払っても、走行距離を増やすと査定額が上がる・古い方が高いという説明できない査定はしない');
    await readHold(2600);
  });

  /* 5 — the 10–90% range (mistake 3) */
  scene('range', async () => {
    Caption.step(5);
    skip('13:04');
    Caption.set(`範囲：10〜90% なら 8 割が入るはずが、テストでは ${cover('train5')}（幅の平均 ${width('train5')}）`);
    Issue.show(termRows(/入った割合/, 900, 6), `${cover('train5')}`);
    await readHold(3000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('tests/test_model.py', { top: 0 });
    Caption.set('テストを書く：学習に出てこない車で、範囲に入る割合が 75〜85%');
    await typeAfter('assert (lo <= p).all() and (p <= hi).all()', ['', '', ...F.typed.coverTest], { kps: 22 });
    await Code.save();
    check('tests/test_model.py', F.want['tests/test_model.py'], 'coverTest');
    await Code.panel(true, { tall: true });
    skip('13:08');
    await Term.run('pytest tests/test_model.py', Out('cover6'), { gap: 30 });
    const c6 = grab('cover6', /範囲に入った割合 ([\d.]+%)/);
    Caption.issue('範囲が狭い', `新しい車で範囲に入ったのは ${c6}：分位点のモデルが学習データに合わせすぎて、範囲が狭く出ている`);
    Issue.show(termRows(/範囲に入った割合/, 900, 30), c6);
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(MODEL);
    Caption.set('補正（conformal）：学習に出てこない検証の車で、範囲から外れた幅を測り、8 割が入るだけ上下に広げる');
    await typeAfter('self.hi = regressor(objective="quantile", alpha=0.9)', F.typed.cqr, { kps: 22 });
    await retype('lo, hi = np.minimum(self.lo.predict(X), mid)', 'lo, hi = np.minimum(self.lo.predict(X), mid)', F.typed.pred, { kps: 30 });
    await Code.save();
    check(MODEL, F.want[MODEL][2], 'cqr');
    Caption.set('e：検証の車が範囲の外にどれだけはみ出たか（中なら負）。その 8 割の値だけ、範囲の上下を広げる');
    await hoverLine('e = np.maximum(self.lo.predict(X_valid) - y_valid', { ax: 0.5, hold: 1800 });
    await hoverLine('self.margin = float(np.quantile(e', { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('13:13');
    await again('pytest tests/test_model.py', Out('cover7'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1400);
    Issue.hide();
    skip('13:14');
    await runSlow('python -m satei.train', 'train7', { ms: 2200 });
    Caption.fixed(`範囲に入る割合 ${cover('train5')} → ${cover('train7')}（幅の平均 ${width('train5')} → ${width('train7')}）。査定額の MAPE は変わらない`);
    Issue.ok(termRows(/入った割合/, 900, 6), cover('train7'));
    await readHold(3200);
    Issue.hide();
    Caption.set('範囲は広くなるが、「8 割が入る」と言える幅に。広い車は担当者が実車を見て確認する');
    await readHold(3000);
  });

  /* 6 — the appraisal page and the tests */
  scene('app', async () => {
    Caption.allDone();
    skip('13:27');
    await Code.panel(false);
    await collapse('tests');
    await collapse('scripts');
    await collapse('docs');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/index.html', 'app/__init__.py', 'app/charts.py', 'app/main.py'], F.later, true);
    Code.addFile('tests/test_app.py', F.later['tests/test_app.py']);
    Code.mark('tests/test_app.py', 'U');
    addFolder('models', ['models/model.joblib', 'models/params.json']);
    addFolder('reports', ['reports/eval.json']);
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('査定画面（FastAPI ＋ Jinja2）：査定額・10〜90% の範囲・根拠（SHAP）・走行距離と査定額のグラフ');
    await hoverLine('price, lo, hi = (v[0] / 10000', { ax: 0.45, hold: 1300 });
    await hoverLine('contrib = model.contributions(X)[0]', { ax: 0.45, hold: 1200 });
    await Code.openFile('satei/explain.py', { top: 0 });
    Caption.set('根拠：LightGBM の SHAP（pred_contrib）を倍率に。価格 ＝ 平均的な車 × 特徴量ごとの倍率');
    await hoverLine('out = [(shown(f, x[f]), float(np.expm1(c)))', { ax: 0.45, hold: 1500 });
    await Code.openFile('app/charts.py', { top: 0 });
    Caption.set('グラフはサーバーで SVG に：同じ車で走行距離だけを変えた査定額の線と、10〜90% の帯');
    await hoverLine('def curve(km, mid, lo, hi, at', { ax: 0.4, hold: 1300 });
    await hoverLine('def reasons(items, width=640):', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    const uv = Out('uv1');
    const ready = uv.findIndex((l) => /startup complete/.test(l));
    const i2 = uv.findIndex((l) => /repaired=0/.test(l)), i3 = uv.findIndex((l) => /repaired=1/.test(l));
    await Term.run('uvicorn app.main:app --port 4801', uv.slice(0, ready + 2), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(600);

    skip('13:30');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('app1', { ms: 900 });
    TT.print('uvicorn', uv.slice(ready + 2, i2));
    Caption.set(`ミニバン D・上級・2019 年・6.2 万 km：査定額 ${el('#price').textContent} 万円、10〜90% の範囲つき`);
    Issue.ok(inApp('.price'), '査定額と範囲');
    await readHold(3600);
    Issue.hide();
    Caption.set('左は車の情報（車種・グレード・色・駆動・年式・走行距離・修復歴・車検の残り）');
    await hoverUi(el('.form'), { ax: 0.5, ay: 0.4, hold: 1800 });
    await hoverUi(el('.rbar'), { ax: 0.6, hold: 1500 });
    Caption.set('根拠（SHAP）：平均的な車から、年式・走行距離・車種・グレードなどで何 % 上がる・下がるか');
    await hoverUi(el('.result figure:nth-of-type(1) svg'), { ax: 0.5, ay: 0.4, hold: 3800 });
    Caption.set('同じ車で走行距離だけを変えたときの査定額：右に行くほど下がるだけ（単調性）、帯は 10〜90% の範囲');
    await hoverUi(el('.result figure:nth-of-type(2) svg'), { ax: 0.4, ay: 0.5, hold: 3000 });

    Caption.set('走行距離を 9.8 万 km にして、もう一度査定する');
    await inputType(el('#mileage'), '98000', { kps: 8 });
    await clickUi(el('#apply'), { kind: 'hand', after: 80 });
    await go('app2', { ms: 600 });
    TT.print('uvicorn', uv.slice(i2, i3));
    Caption.set(`9.8 万 km：査定額 ${el('#price').textContent} 万円。根拠の「走行距離」が大きく下げている`);
    Issue.ok(inApp('.price'), `${el('#price').textContent} 万円`);
    await readHold(2800);
    Issue.hide();
    await hoverUi(el('.result figure:nth-of-type(2) svg'), { ax: 0.62, ay: 0.55, hold: 2200 });
    await hoverUi(el('.result figure:nth-of-type(1) svg'), { ax: 0.5, ay: 0.3, hold: 2200 });
    Caption.set('修復歴「あり」にすると');
    await clickUi(el('#repaired'), { kind: 'hand', after: 300 });
    await clickUi(el('#apply'), { kind: 'hand', after: 80 });
    await go('app3', { ms: 600 });
    TT.print('uvicorn', uv.slice(i3));
    Caption.set(`修復歴あり：査定額 ${el('#price').textContent} 万円。範囲も根拠も、この車に合わせて変わる`);
    Issue.ok(inApp('.price'), `${el('#price').textContent} 万円`);
    await readHold(3800);
    Issue.hide();
    await hoverUi(el('.result figure:nth-of-type(1) svg'), { ax: 0.5, ay: 0.3, hold: 2000 });

    skip('13:44');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('tests/test_app.py', { top: 0 });
    Caption.set('査定画面のテスト：SUV F・2020 年・4.8 万 km で、査定額と範囲が出ること');
    await hoverLine('r = TestClient(app).get("/"', { ax: 0.45, hold: 1500 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：分け方（同じ車）・単調性・範囲・査定画面`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(3600);
    Issue.hide();
    Caption.set('学習に出てこない車で確かめた査定額と範囲に、根拠を添えて。走行距離や年式で逆転しない査定 AI に');
    await wait(6500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 200;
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
