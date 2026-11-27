/*
 * Timeline: the operations platform of a buy-now-pay-later credit model (self-developed, fictional applicants and
 * shops, synthetic data), ~8 min:
 *   the plan and the synthetic applications → the training pipeline logs to MLflow (params, AUC/KS, the monitoring
 *   reference, a model card) and registers the model; alias champion → the API (FastAPI) loads models by alias
 *   (mistake 1: a parity test finds 年収 in 円 fed to a model trained on 万円) → the challenger (MLflow 3 refuses the
 *   HistGradientBoosting types until they are trusted — a real error) → shadow → canary 10% (mistake 2: random routing
 *   changes one person's result — fixed with a hash of the customer id) → drift monitoring (mistake 3: PSI bins rebuilt
 *   on each sample, so PSI is always 0 — fixed with bins from the training data) → the retraining trigger (v3, no
 *   alias) → MLflow, the dashboard and pytest.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js), MLflow's screens and the dashboard
 * (js/app-snapshot.js) — tools/snapshots/ai-credit-mlops/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { Web, TT, Out, plain, Py } = window.Cm;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const TRAIN = 'credit/train.py', MAIN = 'app/main.py', CFG = 'config/serving.json', ROUTING = 'credit/routing.py', DRIFT = 'credit/drift.py';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'ドリフト監視の基準：学習データの値とスコア': { r: 'dorifutokanshinokijun:gakushuude-tanoataitosukoa', segs: ['ドリフト', '監視の', '基準', '：', '学習データの', '値と', 'スコア'] },
    '学習と': { r: 'gakushuuto', segs: ['学習と'] },
    'で、同じ申込のスコアが同じになること（学習と推論の食い違いを見つける）': {
      r: 'de,onajimoushikominosukoagaonajininarukoto(gakushuutosuironnokuichigaiwomitsukeru)',
      segs: ['で、', '同じ', '申込の', 'スコアが', '同じに', 'なること', '（', '学習と', '推論の', '食い違いを', '見つける', '）'],
    },
    'スコアの差': { r: 'sukoanosa', segs: ['スコアの', '差'] },
    '最大': { r: 'saidai', segs: ['最大'] },
    '（承認率': { r: '(shouninritsu', segs: ['（', '承認率'] },
    '学習時': { r: 'gakushuuji', segs: ['学習時'] },
    '／': { r: '/', segs: ['／'] },
    '）': { r: ')', segs: ['）'] },
    '学習データの年収は万円、チェックアウトは円': { r: 'gakushuude-tanonenshuuhamannen,chekkuautohaen', segs: ['学習データの', '年収は', '万円、', 'チェックアウトは', '円'] },
    'は': { r: 'ha', segs: ['は'] },
    'のモデルを': { r: 'nomoderuwo', segs: ['のモデルを'] },
    'の形式で保存する。': { r: 'nokeishikidehozonsuru.', segs: ['の', '形式で', '保存する。'] },
    'の中の型は、確かめたものだけを信頼する': { r: 'nonakanokataha,tashikametamonodakewoshinraisuru', segs: ['の中の', '型は、', '確かめた', 'ものだけを', '信頼する'] },
    'カナリア：申込者の': { r: 'kanaria:moushikomishano', segs: ['カナリア', '：', '申込者の'] },
    'を': { r: 'wo', segs: ['を'] },
    'に。同じ申込者は何度でも同じモデル': { r: 'ni.onajimoushikomishahanandodemoonajimoderu', segs: ['に。', '同じ', '申込者は', '何度でも', '同じ', 'モデル'] },
    '同じ申込者': { r: 'onajimoushikomisha', segs: ['同じ', '申込者'] },
    'に': { r: 'ni', segs: ['に'] },
    'カナリアの振り分け：申込者の一部（': { r: 'kanarianofuriwake:moushikomishanoichibu(', segs: ['カナリアの', '振り分け', '：', '申込者の', '一部', '（'] },
    '）を': { r: ')wo', segs: ['）を'] },
    '同じ申込者は、何度申し込んでも同じモデル（申込者': {
      r: 'onajimoushikomishaha,nandomoushikondemoonajimoderu(moushikomisha',
      segs: ['同じ', '申込者は、', '何度', '申し込んでも', '同じ', 'モデル', '（申込者'],
    },
    'のハッシュで': { r: 'nohasshude', segs: ['の', 'ハッシュで'] },
    '〜': { r: '~', segs: ['〜'] },
    'の番号を決める）': { r: 'nobangouwokimeru)', segs: ['の', '番号を', '決める', '）'] },
    '振り分けをやり直すときだけ変える': { r: 'furiwakewoyarinaosutokidakekaeru', segs: ['振り分けを', 'やり直す', 'ときだけ', '変える'] },
    '：分布が同じなら小さく、はっきりずれたら大きい': { r: ':bunpugaonajinarachiisaku,hakkirizuretaraookii', segs: ['：', '分布が', '同じなら', '小さく、', 'はっきり', 'ずれたら', '大きい'] },
    '年収が': { r: 'nenshuuga', segs: ['年収が'] },
    '割下がった申込：はっきりしたドリフト（': { r: 'warisagattamoushikomi:hakkirishitadorifuto(', segs: ['割', '下がった', '申込', '：', 'はっきりした', 'ドリフト', '（'] },
    '以上）': { r: 'ijou)', segs: ['以上', '）'] },
    'ビンの境目は基準（学習データ）の分位点で決めて固定する。本番のデータで作り直さない': {
      r: 'binnosakaimehakijun(gakushuude-ta)nobunnitendekimetekoteisuru.honbannode-tadetsukurinaosanai',
      segs: ['ビンの', '境目は', '基準', '（学習データ）', 'の', '分位点で', '決めて', '固定する。', '本番の', 'データで', '作り直さない'],
    },
    '境目': { r: 'sakaime', segs: ['境目'] },
    'で分けた割合（両端のビンは、基準の範囲の外まで含む）': {
      r: 'dewaketawariai(ryoutannobinha,kijunnohannnosotomadefukumu)',
      segs: ['で', '分けた', '割合', '（', '両端の', 'ビンは、', '基準の', '範囲の', '外まで', '含む', '）'],
    },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const auc = (key) => grab(key, /AUC ([\d.]+)/);
  const ks = (key) => grab(key, /KS ([\d.]+)/);
  const psi = (key, label) => grab(key, new RegExp(label.replace(/[()（）]/g, '.') + '\\s+PSI ([\\d.]+)'));

  /* ------------------------------------------------------------- helpers (as ai-usedcar-price) */
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  const inWeb = (sel, re, pad = 4) => () => {
    const els = re ? Web.els(sel).filter((e) => re.test(e.textContent.replace(/\s+/g, ' '))) : Web.els(sel);
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  async function hoverWeb(el, o = {}) {
    if (!el) { console.warn('[demo] hoverWeb: no element'); return; }
    await hoverUi(el, { ax: o.ax || 0.5, ay: o.ay || 0.5, hold: o.hold || 1400 });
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
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) { Code.addFile(n.path, texts[n.path] || '', { silent: true }); if (open) Code.status[n.path] = 'U'; }
    Code.renderTree();
    Code.gitBadge();
  }
  function addFile(p, text) { Code.addFile(p, text); Code.mark(p, 'U'); }
  async function newTest(path, lines, o = {}) {
    await Code.newFile(path);
    await Code.type(code([...lines, '']), { kps: o.kps || 24 });
    await Code.save({ noStatus: true });
  }
  async function newTab(tab) {
    await Browser.newTab(tab);
    Browser.tab(tab).onShow = () => { if (Web.cur[tab]) window.WP.show(Web.cur[tab]); };
  }
  const link = (re) => Web.text('a, span, div', re);
  /** the registered model's link on a run page (its text is the name and the version tag) */
  const modelLink = () => Web.els('a[href*="#/models/credit-scoring/versions/"]').filter((e) => e.getClientRects().length).pop();
  const firstLink = (re) => Web.els('a').find((e) => re.test(e.textContent.trim())) || link(re);
  /** the dashboard's requests in the API's log: the n-th visit (GET / and what the page loads with it) */
  const getLines = (n) => { const g = R.api7.get, at = g.map((l, i) => (/GET \/ HTTP/.test(l) ? i : -1)).filter((i) => i >= 0); return g.slice(at[n], n + 1 < at.length ? at[n + 1] : g.length); };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic applications */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：EC の後払い審査モデルの運用基盤（Python・MLflow・FastAPI）。申込者・加盟店は架空、データは合成');
    await hoverLine('シャドー → カナリア 10% → ドリフトの監視', { ax: 0.4, hold: 1300 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('Python 3.12（uv の仮想環境 .venv）：MLflow 3.18・scikit-learn・pandas・FastAPI。テストは pytest');
    await hoverLine('"mlflow>=3.18"', { ax: 0.3, hold: 700 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('予測するのは未払いの確率 PD。0.12 未満は承認、それ以外は保留（担当者が確認）で、モデルだけで否決はしない');
    await hoverLine('PD < 0.12 は承認', { hold: 1400 });
    Caption.set('モデルは別名で切り替える：本番は champion、次の候補は challenger。シャドー → カナリアで確かめる');
    await hoverLine('モデルレジストリの別名で切り替える', { hold: 1300 });
    Caption.set('本番の申込を学習データと PSI で比べ、0.25 以上なら再学習のトリガー');
    await hoverLine('PSI が 0.25 以上なら再学習のトリガー', { hold: 1200 });

    await Code.openFile('scripts/make_data.py', { top: 0 });
    Caption.set('合成データ：年齢・年収・職業・商品カテゴリー・注文金額・過去の利用と延滞。2026-07 からキャンペーンで若い申込者');
    await hoverLine('def campaign_share(day):', { ax: 0.4, hold: 1100 });
    Caption.set('未払いの確率は、月の収入に対する注文金額・延滞歴・初めての利用で届け先が別（なりすまし）などで決まる');
    await hoverLine('burden = np.minimum(', { ax: 0.45, hold: 1100 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('16:46');
    await runSlow('python scripts/make_data.py', 'makeData', { first: 0, ms: 2200, gap: 80 });
    addFolder('data', ['data/applications.csv', 'data/production.csv'], { 'data/applications.csv': R.csvHead, 'data/production.csv': R.prodHead });
    Caption.set(`申込と結果 ${grab('makeData', /申込と結果：([\d,]+) 件/)} 件（未払い ${grab('makeData', /）未払い ([\d.]+%)/)}）と、11/1〜11/14 の本番の申込 ${grab('makeData', /本番の申込：([\d,]+) 件/)} 件`);
    Issue.ok(termRows(/申込と結果|本番の申込/, 900, 6), '合成した申込');
    await readHold(2100);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/applications.csv', { top: 0 });
    Caption.set('データ基盤からの書き出し：年収は「万円」（income_man）。本番の申込はチェックアウトの形で、年収も「円」');
    await hoverLine('application_id,customer_id,applied_at', { ax: 0.3, hold: 1500 });
  });

  /* 2 — the training pipeline and MLflow */
  scene('mlflow', async () => {
    Caption.step(2);
    skip('16:49');
    await collapse('data');
    await Code.openFile(TRAIN, { top: 0 });
    Caption.set('学習のパイプライン：時間で分ける（テストは学習より後の 2 か月）→ ロジスティック回帰か HistGradientBoosting');
    await hoverLine('train, test = data.split(data.load(), until)', { ax: 0.4, hold: 1200 });
    Caption.set('MLflow に記録する：パラメーター・指標・監視の基準（学習データの値とスコア）・モデルカード → モデルを登録');
    await fillTodo(F.typed.mlflowBlock, { kps: 40 });
    await Code.save();
    check(TRAIN, F.want.train0, 'mlflowBlock');
    Caption.set('log_model の registered_model_name で、モデルレジストリの credit-scoring に新しいバージョンとして登録');
    await hoverLine('info = mlflow.sklearn.log_model(model, name="model"', { ax: 0.5, hold: 1300 });
    await Code.openFile('credit/registry.py', { top: 0 });
    Caption.set('API はバージョン番号を持たない：「models:/credit-scoring@champion」のように別名で読み込む');
    await hoverLine('return version(alias).version, mlflow.sklearn.load_model', { ax: 0.5, hold: 1400 });

    await Code.panel(true, { tall: true });
    await TT.add('mlflow');
    skip('16:55');
    const ms = Out('mlflowServer');
    await Term.run('mlflow server --backend-store-uri sqlite:///mlflow.db --artifacts-destination ./mlartifacts --port 4830 --workers 1', ms, { noPrompt: true, gap: 60 });
    TT.serving(true);
    Caption.set('MLflow の記録サーバー（SQLite と成果物のフォルダー）を 4830 番で起動');
    await readHold(1600);
    await TT.pick('powershell');
    skip('16:57');
    Caption.set('最初のモデルは HistGradientBoosting：学習して MLflow に記録し、別名 champion で登録する');
    await runSlow('python -m credit.train --model hgb --alias champion', 'train0', { first: 2, ms: 2600, gap: 18 });
    Caption.issue('MLflow のエラー', 'MLflow 3 は sklearn のモデルを skops の形式で保存する：HistGradientBoosting の中の型が「信頼されていない」');
    Issue.show(termRows(/untrusted types/, 900, 30), 'untrusted types');
    await wait(3600);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(TRAIN);
    Caption.set('自分で学習したモデルなので、エラーが挙げた 3 つの型だけを信頼する（skops_trusted_types）');
    await typeAfter('REQUIREMENTS = [', F.typed.trust, { kps: 38 });
    await Code.reveal(Code.find(F.typed.logOld).line, 400);
    await Code.overwrite(F.typed.logOld, F.typed.logNew, { kps: 28 });
    await Code.save();
    check(TRAIN, F.want.train1, 'trust');
    await Code.panel(true, { tall: true });
    skip('17:00');
    await again('python -m credit.train --model hgb --alias champion', [...Out('train1').slice(0, 2), 2400, ...Out('train1').slice(2)], { gap: 90 });
    Caption.fixed(`version 1（HistGradientBoosting）：テストの AUC ${auc('train1')}・KS ${ks('train1')}・承認率 ${grab('train1', /承認率 ([\d.]+%)/)}。別名 champion`);
    Issue.ok(termRows(/AUC|version 1/, 900, 12), `AUC ${auc('train1')}`);
    await readHold(2400);
    Issue.hide();

    skip('17:04');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:4830/#/experiments/1');
    await Web.show('ml', 'ml1Runs', { load: 900 });
    Caption.set('MLflow の画面：実験 credit-scoring の Runs。エラーで止まった run も、成功した run も記録に残る');
    await hoverWeb(firstLink(/^hgb-2026-08$/), { ax: 0.4, hold: 1100 });
    await clickUi(firstLink(/^hgb-2026-08$/), { kind: 'hand', after: 80 });
    await Web.show('ml', 'ml1Run', { load: 600 });
    Caption.set('記録された指標（AUC・KS・承認率・未払い率）とパラメーター、学習のきっかけ（reason）');
    await hoverWeb(Web.text('table, div', /^Metrics \(5\)/) || link(/^auc$/), { ax: 0.3, ay: 0.3, hold: 1500 });
    await hoverWeb(link(/^until$/), { ax: 0.3, hold: 1100 });
    Caption.set('登録されたモデル：credit-scoring の v1');
    await hoverWeb(modelLink(), { ax: 0.5, hold: 1200 });
    await clickUi(modelLink(), { kind: 'hand', after: 80 });
    await Web.show('ml', 'ml1Model', { load: 600 });
    Caption.set('モデルレジストリ：Version 1 に別名 @champion。API はこの別名で読み込む');
    Issue.ok(inWeb('span, div', /^@ ?champion$/), '@champion');
    await readHold(2200);
    Issue.hide();
  });

  /* 3 — the API: training/serving skew (mistake 1) */
  scene('api', async () => {
    Caption.step(3);
    skip('17:15');
    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('docs');
    await collapse('scripts');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/dashboard.html', 'app/__init__.py', 'app/charts.py', 'app/main.py'], F.later.api, true);
    addFolder('config', ['config/serving.json'], F.later.api, true);
    addFolder('tests', ['tests/conftest.py'], F.later.api, true);
    addFile(ROUTING, F.later.api[ROUTING]);
    addFile('scripts/replay.py', F.later.api['scripts/replay.py']);
    await Code.openFile(MAIN, { top: 0 });
    Caption.set('推論 API（FastAPI）：起動時に、MLflow のモデルレジストリから別名でモデルを読み込む');
    await hoverLine('models[alias] = registry.load(alias)', { ax: 0.45, hold: 1300 });
    Caption.set('チェックアウトから届く申込は、金額がすべて円。PD が 0.12 未満なら承認、それ以外は保留');
    await hoverLine('annual_income: int = Field(ge=0, description="年収（円）")', { ax: 0.5, hold: 1300 });
    await hoverLine('"decision": "承認" if p < metrics.THRESHOLD else "保留"}', { ax: 0.5, hold: 1200 });

    Caption.set('テストを書く：同じ申込なら、API のスコアと学習時のスコアは同じはず（テストの期間の 200 件）');
    await newTest('tests/test_parity.py', F.typed.testParity, { kps: 36 });
    check('tests/test_parity.py', F.want.parity, 'testParity');
    await Code.panel(true, { tall: true });
    skip('17:22');
    await Term.run('pytest tests/test_parity.py', Out('parity3'), { gap: 25 });
    const gap = grab('parity3', /スコアの差 最大 ([\d.]+)/), off = grab('parity3', /学習時 ([\d.]+%)/), on = grab('parity3', /API ([\d.]+%)/);
    Caption.issue('学習と推論の食い違い', `スコアの差は最大 ${gap}、API の承認率は ${on}（学習時 ${off}）：年収が円のまま、万円で学習したモデルに入っている`);
    Issue.show(termRows(/スコアの差 最大/, 900, 40), `差 ${gap}`);
    await wait(3800);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(MAIN);
    await Code.scrollTo(Math.max(0, Code.find('row["income_man"] = row.pop("annual_income")').line - 12), 500);
    Caption.set('API の入口で、学習データと同じ単位（万円）に直す');
    await Code.overwrite(F.typed.frameOld.trim(), code([F.typed.frameNew.trim()]), { kps: 26 });
    await Code.save();
    check(MAIN, F.want.main4, 'frame');
    await Code.panel(true, { tall: true });
    skip('17:26');
    await again('pytest tests/test_parity.py', Out('parity4'), { gap: 40 });
    Caption.fixed('年収を万円に直して、200 件すべてで学習時と同じスコアに（差 0）');
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(2100);
    Issue.hide();
  });

  /* 4 — the challenger and the shadow */
  scene('shadow', async () => {
    Caption.step(4);
    skip('17:31');
    Caption.set('challenger：ロジスティック回帰（判定の理由を説明しやすい）。同じデータ・同じテストの期間で学習');
    await runSlow('python -m credit.train --model logreg --alias challenger', 'train4', { first: 2, ms: 2400, gap: 80 });
    Caption.set(`version 2（ロジスティック回帰）：AUC ${auc('train1')} → ${auc('train4')}・KS ${ks('train1')} → ${ks('train4')}。別名 challenger`);
    Issue.ok(termRows(/AUC|version 2/, 900, 12), `AUC ${auc('train4')}`);
    await readHold(2600);
    Issue.hide();

    skip('17:35');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:4830/#/experiments/1/runs');
    await Web.show('ml', 'ml2Runs', { load: 800 });
    Caption.set('Runs：champion の HistGradientBoosting と、challenger のロジスティック回帰が並ぶ');
    await hoverWeb(firstLink(/^logreg-2026-08$/), { ax: 0.4, hold: 1200 });
    await Browser.typeUrl('localhost:4830/#/models/credit-scoring');
    await Web.show('ml', 'ml2Model', { load: 700 });
    Caption.set('モデルレジストリ：Version 1 が @champion、Version 2 が @challenger');
    Issue.ok(inWeb('span, div', /^@ ?(champion|challenger)$/), '別名');
    await readHold(2200);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(CFG, { top: 0 });
    Caption.set('まずはシャドー：判定は champion のまま、challenger は同じ申込を採点して記録するだけ');
    await Code.overwrite('"champion"', '"shadow"', { kps: 20 });
    await Code.save();
    check(CFG, F.want.cfg5, 'shadow');
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    skip('17:44');
    await Term.run('uvicorn app.main:app --port 4831', R.api5.head, { noPrompt: true, gap: 90 });
    TT.serving(true);
    await TT.pick('powershell');
    skip('17:45');
    Caption.set('11/1〜11/7 の本番の申込を、チェックアウトと同じ形で API に送る（scripts/replay.py）');
    await runSlow('python scripts/replay.py --from 2026-11-01 --to 2026-11-07', 'replay5', { first: 0, ms: 3200, gap: 120 });
    TT.print('uvicorn', R.api5.post);
    Issue.ok(termRows(/の申込 .* 件を送信|champion v1/, 900, 8), grab('replay5', /の申込 ([\d,]+) 件/) + ' 件');
    await readHold(1800);
    Issue.hide();

    skip('17:49');
    await Win.switchTo('browser');
    await newTab('api');
    await Browser.typeUrl('localhost:4831');
    await Web.show('api', 'dash1', { load: 700 });
    TT.print('uvicorn', R.api5.get);
    const agree = (Web.text('.note', /シャドー/) || { textContent: '' }).textContent.match(/([\d.]+%)/);
    Caption.set(`運用の画面：判定はすべて champion v1。シャドーの challenger の判定は ${agree ? agree[1] : '?'} が同じ`);
    Issue.ok(inWeb('.note', /シャドー/), 'シャドー');
    await readHold(2400);
    Issue.hide();
    await hoverWeb(Web.el('.panel.wide'), { ax: 0.5, ay: 0.55, hold: 1400 });
  });

  /* 5 — the canary (mistake 2) */
  scene('canary', async () => {
    Caption.step(5);
    skip('17:58');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(CFG);
    Caption.set('次はカナリア：申込者の 10% だけを challenger で判定する');
    await Code.overwrite('"shadow", "canary_share": 0.0', '"canary", "canary_share": 0.1', { kps: 20 });
    await Code.save();
    check(CFG, F.want.cfg6, 'canary');
    await Code.openFile(ROUTING, { top: 0 });
    Caption.set('振り分け：申込ごとに乱数で 10%');
    await hoverLine('return random.random() < share', { ax: 0.4, hold: 1200 });
    Caption.set('テストを書く：10% 前後になること、同じ申込者は何度申し込んでも同じモデル');
    await newTest('tests/test_routing.py', F.typed.testRouting, { kps: 40 });
    check('tests/test_routing.py', F.want.testRouting, 'testRouting');
    await Code.panel(true, { tall: true });
    skip('18:03');
    await Term.run('pytest tests/test_routing.py', Out('routing6'), { gap: 25 });
    const who = grab('routing6', /同じ申込者 (C-\d+) に/);
    const seen = [...plain('routing6').matchAll(/'(champion|challenger) v\d PD ([\d.]+) \S+': (\d+)/g)].slice(0, 2).map((m) => `${m[3]} 回は ${m[1]}（PD ${m[2]}）`).join('・');
    Caption.issue('同じ人の結果が変わる', `同じ申込者 ${who} の 30 回：${seen}。申し込むたびにスコアが変わる`);
    Issue.show(termRows(/同じ申込者 C-/, 900, 40), '両方のモデル');
    await wait(3800);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(ROUTING);
    Caption.set('申込者 ID のハッシュで 0〜99 の番号を決め、10 未満なら challenger（同じ人はいつも同じ番号）');
    await Code.selectLines(0, Code.files[ROUTING].lines.length - 2);
    await Code.type(code(F.typed.routing), { kps: 40 });
    await Code.save();
    check(ROUTING, F.want.routing7, 'routing');
    await Code.panel(true, { tall: true });
    skip('18:07');
    await again('pytest tests/test_routing.py', Out('routing7'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();

    await TT.pick('uvicorn');
    await Keycap.show(['Ctrl', 'C'], 500);
    TT.print('uvicorn', R.api5.stop);
    skip('18:09');
    TT.serving(false);
    await Term.run('uvicorn app.main:app --port 4831', R.api7.head, { gap: 90 });
    TT.serving(true);
    await TT.pick('powershell');
    skip('18:10');
    await runSlow('python scripts/replay.py --from 2026-11-08 --to 2026-11-14', 'replay7', { first: 0, ms: 3200, gap: 120 });
    TT.print('uvicorn', R.api7.post);
    const rep = grab('replay7', /2 回以上：(\d+) 人/), mixed = grab('replay7', /モデルが変わった人 (\d+) 人/);
    Caption.fixed(`11/8〜11/14：challenger は ${grab('replay7', /challenger v2\s+(\d+) 件/)} 件。2 回以上申し込んだ ${rep} 人で、モデルが変わった人は ${mixed} 人`);
    Issue.ok(termRows(/challenger v2|モデルが変わった/, 900, 8), `${mixed} 人`);
    await readHold(2400);
    Issue.hide();

    skip('18:14');
    await Win.switchTo('browser');
    await Browser.clickTab('api');
    Browser.loading('api', true);
    await wait(500);
    await Web.show('api', 'dash2', { after: 200 });
    TT.print('uvicorn', getLines(0));
    Browser.loading('api', false);
    Caption.set('日ごとの申込：橙が challenger で判定した分（約 1 割）。同じ申込者でモデルが変わった人は 0 人');
    await hoverWeb(Web.el('.panel.wide svg'), { ax: 0.75, ay: 0.5, hold: 1900 });
    Issue.ok(inWeb('.note', /カナリア/), 'カナリア');
    await readHold(2100);
    Issue.hide();
  });

  /* 6 — drift monitoring (mistake 3) */
  scene('drift', async () => {
    Caption.step(6);
    skip('18:30');
    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('app');
    await collapse('config');
    addFile(DRIFT, F.later.drift[DRIFT]);
    addFile('credit/monitor.py', F.later.drift['credit/monitor.py']);
    await Code.openFile('credit/monitor.py', { top: 0 });
    Caption.set('ドリフトの監視：直近 7 日の API のログと、champion の学習データ（MLflow に記録した基準）を比べる');
    await hoverLine('artifact_path="monitoring/reference.csv"', { ax: 0.55, hold: 1300 });
    await hoverLine('if report[worst]["psi"] >= ALERT:', { ax: 0.4, hold: 1100 });
    await Code.openFile(DRIFT, { top: 0 });
    Caption.set('PSI：値を 10 個のビンに分け、基準と本番の割合の差を足し合わせる');
    await hoverLine('def shares(x, bins=10):', { ax: 0.35, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('18:33');
    await runSlow('python -m credit.monitor', 'monitor8', { first: 0, ms: 2400, gap: 60 });
    Caption.set(`どの列も「安定」で PSI は年齢 ${psi('monitor8', '年齢')}・スコア ${psi('monitor8', 'スコア（PD）')}……でも、基準も本番も、どのビンもほぼ 10%`);
    Issue.show(termRows(/基準|本番 /, 900, 14), 'どのビンも 10%');
    await readHold(3200);
    Issue.hide();

    await Code.panel(false);
    Caption.set('テストを書く：同じ分布なら PSI は小さく、年収が 3 割下がったら 0.25 以上');
    await newTest('tests/test_drift.py', F.typed.testDrift, { kps: 40 });
    check('tests/test_drift.py', F.want.testDrift, 'testDrift');
    await Code.panel(true, { tall: true });
    skip('18:39');
    await Term.run('pytest tests/test_drift.py', Out('drift9'), { gap: 25 });
    Caption.issue('ドリフトが見えない', `はっきりずれた年収でも PSI ${grab('drift9', /PSI ([\d.]+)/)}：ビンの境目を本番のデータでも作り直すので、どちらも 10% ずつになる`);
    Issue.show(termRows(/PSI 0|AssertionError/, 900, 40), `PSI ${grab('drift9', /PSI ([\d.]+)/)}`);
    await wait(3800);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(DRIFT);
    Caption.set('ビンの境目は学習データ（基準）で決めて固定し、本番は同じ境目で数える');
    await retype('def shares(x, bins=10):', 'return {"psi"', F.typed.driftFix, { kps: 42 });
    await Code.save();
    check(DRIFT, F.want.drift10, 'drift');
    await Code.panel(true, { tall: true });
    skip('18:43');
    await again('pytest tests/test_drift.py', Out('drift10'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();
  });

  /* 7 — the retraining trigger, MLflow, the dashboard and the tests */
  scene('retrain', async () => {
    Caption.step(7);
    skip('18:45');
    await runSlow('python -m credit.monitor', 'monitor10', { first: 0, ms: 2400, gap: 70 });
    Caption.fixed(`本番では年齢の PSI ${psi('monitor10', '年齢')}・スコア ${psi('monitor10', 'スコア（PD）')}：大きな変化 → 再学習のトリガー`);
    Issue.ok(termRows(/PSI .*大きな変化|再学習のトリガー/, 900, 40), '再学習のトリガー');
    await readHold(2600);
    Issue.hide();
    Caption.set(`champion と同じ HistGradientBoosting で 9 月までの結果から学び直し、version 3（AUC ${auc('monitor10')}）。別名はまだ付けない`);
    Issue.ok(termRows(/version 3/, 900, 6), 'version 3');
    await readHold(2100);
    Issue.hide();

    skip('18:50');
    await Win.switchTo('browser');
    await Browser.clickTab('ml');
    await Web.show('ml', 'ml3Model', { load: 700 });
    Caption.set('モデルレジストリ：v1 @champion・v2 @challenger のまま、v3 は別名なし（シャドーで確かめてから人が付ける）');
    Issue.ok(inWeb('a, span', /^Version 3$/), 'Version 3');
    await readHold(2200);
    Issue.hide();
    await Browser.typeUrl('localhost:4830/#/experiments/1/runs');
    await Web.show('ml', 'ml3Runs', { load: 700 });
    Caption.set('Runs：監視のトリガーから学習した hgb-2026-10 が増えている');
    await hoverWeb(link(/^hgb-2026-10$/), { ax: 0.4, hold: 1200 });
    await clickUi(link(/^hgb-2026-10$/), { kind: 'hand', after: 80 });
    await Web.show('ml', 'ml3Run', { load: 600 });
    Caption.set('version 3 の run：きっかけ（reason）に、ドリフトの列と PSI が残る');
    await hoverWeb(Web.text('span, div', /^reason: drift/), { ax: 0.5, hold: 1500 });
    await clickUi(Web.text('button', /^Artifacts$/), { kind: 'hand', after: 80 });
    await Web.show('ml', 'ml3Card', { load: 600 });
    Caption.set('成果物：学習のたびに作るモデルカード（目的・使い方・データの期間・指標・監視・限界）');
    await hoverWeb(Web.text('h1', /モデルカード/), { ax: 0.4, hold: 1300 });
    await hoverWeb(Web.text('h2', /限界/), { ax: 0.3, hold: 1300 });

    skip('18:53');
    await Browser.clickTab('api');
    Browser.loading('api', true);
    await wait(500);
    await Web.show('api', 'dash3', { after: 200 });
    TT.print('uvicorn', getLines(1));
    Browser.loading('api', false);
    Caption.set('運用の画面にもドリフト：灰色が基準（学習データ）、青が本番。若い申込者が増え、スコアも高い方へ');
    await hoverWeb(Web.els('.drift figure')[0], { ax: 0.5, ay: 0.55, hold: 1700 });
    await hoverWeb(Web.els('.drift figure')[3], { ax: 0.5, ay: 0.55, hold: 1500 });
    Issue.ok(inWeb('.trigger'), '再学習のトリガー');
    await readHold(2100);
    Issue.hide();

    skip('19:04');
    await Win.switchTo('code');
    await Code.panel(false);
    addFile('tests/test_api.py', F.later.last['tests/test_api.py']);
    await Code.openFile('tests/test_api.py', { top: 0 });
    Caption.set('運用の画面のテストも足して、すべてのテストを実行');
    await hoverLine('assert "@champion" in r.text', { ax: 0.4, hold: 1200 });
    await Code.panel(true, { tall: true });
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.allDone();
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：学習と推論のスコア・カナリアの振り分け・PSI・運用の画面`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(2700);
    Issue.hide();
    Caption.set('記録して、別名で切り替え、少しずつ流し、ずれたら学び直す。審査モデルを安全に入れ替える仕組みに');
    await wait(4500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 220;
      Term.prompt = `(.venv) PS ${K.V.project.path}> `;
      Code.init(F.files, F.tree);
      Object.values(Code.files).forEach((f) => { if (/\.py$/.test(f.path)) f.indent = PY4; });
      const add = Code.addFile.bind(Code);
      Code.addFile = (p, t, o = {}) => add(p, t, /\.py$/.test(p) ? { indent: PY4, ...o } : o);
      Py.init("3.12.16 ('.venv': venv)");
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Web.add('ml');
      Browser.activate('ml');
      D.Win.open('code', 'max');
      K.hydrate();
      await window.WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
    },
  });
  window.__JA = JA;
})();
