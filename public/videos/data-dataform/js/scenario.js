/*
 * Timeline: a Dataform workflow for a fictional household-goods chain's EC orders (self-developed, fictional data) — ~8
 * minutes: the design (raw → staging → marts, declarations, ref(), assertions, an incremental table) → the assertions
 * (mistake 1: raw gets an order again every time it is updated, the uniqueness assertion fails but Dataform still builds
 * the KPI table on top — the tables wait for their assertions (dependOnDependencyAssertions), the newest row with QUALIFY,
 * a full refresh) → the incremental table (mistake 2: without a uniqueKey an updated order is INSERTed again — the
 * uniqueKey makes it a MERGE) → CI (mistake 3: the CI only compiled, and a renamed column passed — it now builds
 * everything on empty raw tables) → BigQuery (a reconstruction of the console; the tables and the query come from the runs).
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-dataform/.
 * The GitHub Actions pages are a reconstruction; the logs in them are the same commands run locally.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { wait, Caption, Issue, Keycap, Win } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S, Con } = window.Data;
  const GCP = window.GCP, BQ = GCP.bq, GH = window.GH;
  const C = R.meta.console;
  const STG = 'definitions/staging/stg_orders.sqlx', FCT = 'definitions/marts/fct_orders.sqlx', KPI = 'definitions/marts/kpi_daily_sales.sqlx';
  const CI = '.github/workflows/dataform.yml';
  const VENV = '(.venv) PS C:\\dev\\mihon-dataform> ';
  const REPO = 'mihon-demo-org/mihon-dataform';
  const GH_RUNS = `github.com/${REPO}/actions/workflows/dataform.yml`;
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';

  /* every non-ASCII run typed in the editor or the terminal → its romaji and IME segments */
  const JA = {
    'キャンセル': { r: 'kyanseru', segs: ['キャンセル'] },
    '同じ注文が、更新されるたびに届く。いちばん新しい行だけを使う': { r: 'onajichuumonga,koushinsarerutabinitodoku.ichibanatarashiigyoudakewotsukau', segs: ['同じ', '注文が、', '更新される', 'たびに', '届く。', 'いちばん', '新しい', '行だけを', '使う'] },
    'コンパイルは': { r: 'konpairuha', segs: ['コンパイルは'] },
    'と設定しか確かめない。空の': { r: 'tosetteishikatashikamenai.karano', segs: ['と', '設定しか', '確かめない。', '空の'] },
    'に対して全部を作り、': { r: 'nitaishitezenbuwotsukuri,', segs: ['に対して', '全部を', '作り、'] },
    'の誤りを見つける': { r: 'noayamariwomitsukeru', segs: ['の', '誤りを', '見つける'] },
    '空のテーブルで実行': { r: 'karanote-burudejikkou', segs: ['空の', 'テーブルで', '実行'] },
    '売上から送料を除く': { r: 'uriagekarasouryouwonozoku', segs: ['売上から', '送料を', '除く'] },
    '：空のテーブルで実行する': { r: ':karanote-burudejikkousuru', segs: ['：', '空の', 'テーブルで', '実行する'] },
    'も送料を除いた金額で': { r: 'mosouryouwonozoitakingakude', segs: ['も', '送料を', '除いた', '金額で'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, termRows, check } = S;
  const jcmd = (line, key, o = {}) => Term.run(K.codeScript([line], JA), Out(key), { gap: 60, ...o });
  const caret = () => Term.render('<span class="caret"></span>');
  /** open the tall terminal; first scroll the editor so its caret stays above the panel */
  async function panelUp() {
    const p = document.querySelector('#vsPanel');
    const ln = Code.ins ? Code.ins.line : -1;
    if (!p.classList.contains('show') && ln >= 0) {
      const rows = Code.rows() - Math.ceil(360 / 21);
      if (ln > Code.top + rows - 3) await Code.scrollTo(Math.max(0, ln - rows + 5), 500);
    }
    await Code.panel(true, { tall: true });
  }
  const df = (args, key, o = {}) => S.cmd(`python tools/df_local.py ${args}`, key, { gap: 50, ...o });

  /* ------------------------------------------------ GitHub Actions (a reconstruction; the logs are the local runs) */
  const secs = (ms) => `${Math.max(1, Math.round(ms / 1000))}s`;
  const SETUP = [['Set up job', 2], ['Run actions/checkout@v4', 1], ['Run actions/setup-node@v4', 3], ['Run npm install -g @dataform/cli@3.2.1', 9]];
  const PY = [['Run actions/setup-python@v5', 2], ['Run pip install -r requirements.txt', 6]];
  function ciRun(no, compileKey, emptyKey, open) {
    const meta = R.meta.ci[no];
    const ok = !emptyKey || R[emptyKey].code === 0;
    const step = (name, s, status = 'success', log = [], isOpen = false) => ({ name, dur: `${s}s`, status, log, open: isOpen });
    const steps = SETUP.map(([n, s]) => step(n, s));
    steps.push({ name: 'コンパイル', dur: secs(R[compileKey].ms), status: 'success', log: R[compileKey].html, open: open === 'compile' });
    if (emptyKey) {
      steps.push(...PY.map(([n, s]) => step(n, s)));
      /* a step whose command exits non-zero ends with GitHub's own line */
      const log = ok ? R[emptyKey].html : [...R[emptyKey].html, '<span class="tr">Error: Process completed with exit code 1.</span>'];
      steps.push({ name: '空のテーブルで実行', dur: secs(R[emptyKey].ms), status: ok ? 'success' : 'failure', log, open: open === 'empty' });
    }
    steps.push(step('Post Run actions/checkout@v4', 0), step('Complete job', 0));
    const total = steps.reduce((n, s) => n + parseInt(s.dur, 10), 0);
    return { no, ok, meta, steps, dur: `${total}s` };
  }
  const RUNNO = { 12: 15, 13: 16, 14: 17 };
  async function showRun(no, compileKey, emptyKey, open) {
    const r = ciRun(no, compileKey, emptyKey, open);
    const url = `github.com/${REPO}/actions/runs/1168${RUNNO[no]}042/job/3290${RUNNO[no]}117`;
    await Browser.typeUrl(url);
    Browser.nav('gh', { title: `売上から送料を除く · ${REPO}@${r.meta.sha}`, url, page: 'gh', fav: 'github' });
    Browser.loading('gh', true);
    await wait(700);
    GH.job({
      workflow: 'dataform', no: RUNNO[no], title: '売上から送料を除く', event: `Pull request #8 synchronize ${r.meta.sha}`,
      branch: 'sales-without-shipping', sha: r.meta.sha, ago: 'now', status: r.ok ? 'success' : 'failure', dur: r.dur,
      job: { name: 'check', steps: r.steps },
    });
    Browser.loading('gh', false);
    await wait(400);
    return r;
  }
  const openStep = () => GH.$('.gh-step.open .hd');

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  const DATASETS = ['dataform_assertions', 'marts', 'raw', 'staging'];
  function tree(open = [], on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true }];
    for (const ds of DATASETS) {
      nodes.push({ id: ds, kind: 'dataset', name: ds, depth: 1, open: open.includes(ds) });
      if (open.includes(ds)) for (const fq of Object.keys(C.tables).filter((k) => k.startsWith(ds + '.')).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    }
    return nodes;
  }
  function tablePage(fq, tab) {
    const t = T(fq);
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: f.mode })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', '2026/11/14 21:01:24 UTC+9'], ['最終更新日時', '2026/11/14 21:01:24 UTC+9'], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
      storage: [['行数', fmt(t.rows)], ['論理バイト数合計', t.bytesH], ['アクティブな論理バイト数', t.bytesH]],
      preview: { ...t.preview, num: t.preview.cols.map((c, i) => (/orders|sales|value|cancel/.test(c) ? i : -1)).filter((i) => i >= 0) },
    };
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の EC の注文から、日別の売上（KPI）を Dataform で作る');
    await hoverLine('ETL が毎晩 2 時に、前日に', { ax: 0.4, hold: 1500 });
    Caption.set('raw（ETL が読み込む）→ staging（1 注文 1 行のビュー）→ marts（増分のテーブルと、KPI のテーブル）');
    await hoverLine('増分：前回より後に更新', { ax: 0.4, hold: 1500 });
    await hoverLine('→ marts.kpi_daily_sales', { ax: 0.4, hold: 1300 });
    Caption.set('本番は Dataform のワークフロー構成で毎晩 3 時。アサーションが失敗したら通知。CI は GitHub Actions');
    await hoverLine('- アサーション：主キーの重複', { ax: 0.4, hold: 1500 });

    await Code.openFile('workflow_settings.yaml', { top: 0 });
    Caption.set('workflow_settings.yaml：プロジェクト・リージョン・データセットと、@dataform/core のバージョン');
    await hoverLine('dataformCoreVersion: 3.2.1', { ax: 0.4, hold: 1300 });
    await Code.openFile('includes/constants.js', { top: 0 });
    Caption.set('includes：SQLX から使う定数（タイムゾーン・注文の状態）');
    await hoverLine('const STATUSES', { ax: 0.4, hold: 1200 });
    await Code.openFile('definitions/sources/ec_orders.sqlx', { top: 0 });
    Caption.set('raw の表は declaration（Dataform は作らない）。ref("ec_orders") で参照すると依存関係になる');
    await hoverLine('type: "declaration"', { ax: 0.4, hold: 1300 });

    await Code.openFile(STG, { top: 0 });
    Caption.set('stg_orders：ビュー。アサーションは、注文番号の重複・必須の列・状態の値と金額の範囲');
    await hoverLine('uniqueKey: ["order_id"]', { ax: 0.4, hold: 1400 });
    await hoverLine('rowConditions: [', { ax: 0.4, hold: 1100 });
    await hoverLine('from ${ref("ec_orders")}', { ax: 0.4, hold: 1200 });
    await Code.openFile(FCT, { top: 0 });
    Caption.set('fct_orders：増分のテーブル。2 回目からは、前回より後に更新された注文だけを足す');
    await hoverLine('type: "incremental"', { ax: 0.4, hold: 1200 });
    await hoverLine('${when(incremental()', { ax: 0.5, hold: 1600 });
    await Code.openFile(KPI, { top: 0 });
    Caption.set('kpi_daily_sales：ダッシュボードが読むテーブル。ref("fct_orders") から日別に集計する');
    await hoverLine('-- TODO: 日別の件数', { ax: 0.4, hold: 1200 });
    Caption.set('日別の件数・売上・客単価・キャンセル数・キャンセル率（件数と売上はキャンセルを除く）');
    await S.hole(F.typed.kpi, { kps: 19 });
    check(KPI, F.want[KPI][0], 'kpi');
    await hoverLine('from ${ref("fct_orders")}', { ax: 0.4, hold: 1300 });

    await Code.openFile('tools/df_local.py', { top: 0 });
    Caption.set('ローカルでは BigQuery の代わりの bq_local で動かす（自作）。実行する SQL は Dataform CLI と同じ作り方');
    await hoverLine('dataform compile（Dataform CLI）でコンパイルし', { ax: 0.45, hold: 1600 });

    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('20:00');
    Caption.set('開発用の raw（架空のデータ）：10/02〜11/12 の夜に ETL が読み込んだ分');
    await S.cmd('python devtools/make_raw.py', 'seed1', { gap: 40 });
    await readHold(2700);
    skip('20:01');
    await S.cmd('dataform compile', 'compile1', { gap: 60 });
    Caption.set('コンパイル：ビュー・テーブル 3 つと、アサーション 5 つ');
    Issue.ok(termRows(/Compiled|assertion\(s\)/, 700, 14), 'アクション 8');
    await readHold(3500);
    Issue.hide();
  });

  /* 2 — the assertions (mistake 1) */
  scene('assertions', async () => {
    Caption.step(2);
    skip('20:03');
    caret();
    Caption.set('依存関係の順に実行してみる');
    await df('run', 'run1');
    Caption.issue('注文の重複', 'stg_orders の重複のアサーションが失敗（6,421 件）。それでも KPI のテーブルは作られた');
    Issue.show(termRows(/✗|kpi_daily_sales  /, 1100, 10), '失敗しても次へ');
    await wait(5400);
    Issue.hide();
    skip('20:04');
    Caption.set('アサーションで実行する SQL を見る');
    await df('plan staging_stg_orders_assertions_uniqueKey_0', 'planA', { gap: 40 });
    Caption.set('アサーションは、違反する行を返すビュー（同じ注文番号が 2 行以上）。1 行でも返したら失敗');
    Issue.show(termRows(/index_row_count > 1|row_count from/, 900, 20), '違反する行');
    await wait(5200);
    Issue.hide();
    skip('20:05');
    Caption.set('KPI と、raw にある注文の数をくらべる');
    await S.cmd('python tools/bq_local.py query sql/check/kpi_vs_raw.sql', 'kpi1', { gap: 40 });
    Caption.issue('注文の重複', '11/10 は 223 + 6 件なのに、raw の注文は 138 件。同じ注文を 2 回数えている');
    Issue.show(termRows(/2026-11-10/, 760, 12), '223 + 6 ≠ 138');
    await wait(4800);
    Issue.hide();
    Caption.issue('注文の重複', 'raw には、同じ注文が更新されるたびに届く（受注の夜と、出荷済みの夜）');
    await readHold(4500);

    await Code.panel(false);
    await Code.openFile(FCT, { top: 0 });
    Caption.set('Dataform は、アサーションが失敗しても後のテーブルを作る。読むテーブルのアサーションを待たせる');
    await typeAfter('description: "注文（1 注文 1 行）', F.typed.wait, { kps: 17 });
    await Code.save();
    check(FCT, F.want[FCT][0], 'wait-fct');
    await Code.openFile(KPI, { top: 0 });
    await typeAfter('description: "日別の売上', F.typed.wait, { kps: 17 });
    await Code.save();
    check(KPI, F.want[KPI][1], 'wait-kpi');
    await panelUp();
    skip('20:09');
    caret();
    await df('run', 'run2');
    Caption.fixed('アサーションが失敗したところで止まり、KPI まで進まない（まちがった数字を出さない）');
    Issue.ok(termRows(/スキップ/, 1100, 10), 'スキップ');
    await readHold(4500);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(STG, { top: 0 });
    Caption.set('stg_orders：注文ごとに、いちばん新しい行だけを使う（QUALIFY）');
    await typeAfter('from ${ref("ec_orders")}', F.typed.qualify, { kps: 18 });
    await Code.save();
    check(STG, F.want[STG][0], 'qualify');
    await panelUp();
    skip('20:13');
    caret();
    Caption.set('fct_orders は増分なので、重複した行が残っている。--full-refresh で作り直す');
    await df('run --full-refresh', 'run3');
    Caption.fixed('アサーションはすべて OK');
    Issue.ok(termRows(/成功 8/, 700, 3), '成功 8');
    await readHold(3300);
    Issue.hide();
    skip('20:14');
    await S.cmd('python tools/bq_local.py query sql/check/kpi_vs_raw.sql', 'kpi2', { gap: 40 });
    Caption.fixed('11/10 は 132 + 6 = 138 件。raw の注文の数と一致');
    Issue.ok(termRows(/2026-11-10/, 760, 12), '132 + 6 = 138');
    await readHold(4300);
    Issue.hide();
  });

  /* 3 — the incremental table (mistake 2) */
  scene('incremental', async () => {
    Caption.step(3);
    skip('20:20');
    caret();
    Caption.set('次の夜（11/13 の 2 時）に ETL が読み込んだ分を足して、毎晩の実行を試す');
    await S.cmd('python devtools/make_raw.py --add-night 2026-11-13', 'night1', { gap: 40 });
    skip('20:21');
    await df('run', 'run4');
    Caption.issue('増分の重複', 'fct_orders の重複のアサーションが失敗（139 件）。KPI は止まった');
    Issue.show(termRows(/INSERT|fct_orders_assertions_uniqueKey/, 1100, 10), 'INSERT 275 行');
    await wait(4600);
    Issue.hide();
    skip('20:23');
    Caption.set('fct_orders で実行する SQL を見る（Dataform CLI と同じ作り方）');
    await df('plan fct_orders', 'plan1', { gap: 40 });
    Caption.issue('増分の重複', 'uniqueKey がないと INSERT。出荷済みになった注文が、もう 1 行足される');
    Issue.show(termRows(/^insert into/, 900, 24), 'insert into');
    await wait(4600);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(FCT, { top: 0 });
    Caption.set('uniqueKey：注文番号が同じ行は、足さずに更新する');
    await typeAfter('description: "注文（1 注文 1 行）', F.typed.key, { kps: 17 });
    await Code.save();
    check(FCT, F.want[FCT][1], 'key');
    await panelUp();
    skip('20:27');
    caret();
    await df('plan fct_orders', 'plan2', { gap: 40 });
    Caption.fixed('MERGE：注文番号が同じなら update、なければ insert');
    Issue.ok(termRows(/^merge |^on DATAFORM_DEST/, 900, 26), 'merge');
    await readHold(4300);
    Issue.hide();
    skip('20:28');
    caret();
    Caption.set('重複した行を消すために、もう一度作り直す');
    await df('run --full-refresh', 'run5');
    skip('20:30');
    Caption.set('その次の夜（11/14）の分を足して、もう一度');
    await S.cmd('python devtools/make_raw.py --add-night 2026-11-14', 'night2', { gap: 40 });
    skip('20:31');
    await df('run', 'run6');
    Caption.fixed('MERGE 292 行。アサーションはすべて OK、KPI も作られた');
    Issue.ok(termRows(/MERGE|成功 8/, 1100, 10), 'MERGE');
    await readHold(4100);
    Issue.hide();
    skip('20:32');
    await S.cmd('python tools/bq_local.py query sql/check/kpi_vs_raw.sql', 'kpi3', { gap: 40 });
    Caption.fixed('11/13 まで、KPI の件数とキャンセルの合計が raw の注文の数と一致');
    await readHold(4100);
  });

  /* 4 — CI (mistake 3) */
  scene('ci', async () => {
    Caption.step(4);
    skip('20:40');
    await Code.panel(false);
    await Code.openFile(STG, { top: 0 });
    Caption.set('経理から：売上は、送料を除いた商品の金額にしてほしい');
    await Code.overwrite('  amount,', 'amount - shipping_fee as item_amount', { offset: 2, len: 6, kps: 18 });
    await Code.overwrite('"amount >= 0"', 'item_amount', { offset: 1, len: 6, kps: 18 });
    await Code.save();
    check(STG, F.want[STG][1], 'item-stg');
    await Code.openFile(FCT, { top: 0 });
    await Code.overwrite('  amount,', 'item_amount', { offset: 2, len: 6, kps: 18 });
    await Code.save();
    check(FCT, F.want[FCT][2], 'item-fct');
    await panelUp();
    skip('20:44');
    caret();
    await S.cmd('dataform compile', 'compile2', { gap: 60 });
    Caption.set('コンパイルは通る。ブランチを作って PR へ');
    await readHold(2700);
    skip('20:45');
    await S.cmd('git switch -c sales-without-shipping', 'git1', { gap: 40 });
    await jcmd('git commit -am "売上から送料を除く"', 'git2', { gap: 40 });
    await readHold(800);

    await Win.switchTo('browser');
    skip('20:47');
    Caption.set('GitHub Actions（画面は再現。ログは同じコマンドをローカルで実行した結果）');
    const r12 = await showRun(12, 'ci12', null, 'compile');
    Caption.set('PR の CI はコンパイルだけ。緑になった');
    Issue.ok(Con.rect(() => GH.$('.gh-runhead h1')), r12.ok ? '成功' : '失敗');
    await readHold(4100);
    Issue.hide();

    await Win.switchTo('code');
    skip('20:50');
    caret();
    Caption.set('ローカルでも実行する。列を変えたので、増分のテーブルも作り直す（--full-refresh）');
    await df('run --full-refresh', 'run7');
    Caption.issue('CI はコンパイルだけ', 'KPI のテーブルがエラー：amount という列はもうない');
    Issue.show(termRows(/Unrecognized name/, 700, 10), 'Unrecognized name: amount');
    await wait(4600);
    Issue.hide();
    Caption.issue('CI はコンパイルだけ', 'コンパイルは ref と設定しか確かめない。SQL の列の誤りは、実行するまでわからない');
    await readHold(4500);

    await Code.panel(false);
    await Code.openFile(CI, { top: 0 });
    Caption.set('GitHub Actions のワークフロー：PR と main への push で動く');
    await hoverLine('pull_request:', { ax: 0.3, hold: 1300 });
    Caption.set('今は、Dataform CLI を入れてコンパイルするだけ');
    await hoverLine('run: npm install -g @dataform/cli', { ax: 0.4, hold: 1300 });
    await hoverLine('run: dataform compile', { ax: 0.4, hold: 1300 });
    Caption.set('CI に足す：空の raw に対して全部を作って、SQL の誤りを見つける');
    await typeAfter('run: dataform compile', F.typed.ciOk, { kps: 19 });
    await Code.save();
    check(CI, F.want[CI], 'ci');
    await panelUp();
    skip('20:55');
    caret();
    await df('run --empty', 'empty1');
    Caption.fixed('空のテーブルでも、KPI の SQL の誤りが見つかる');
    Issue.ok(termRows(/Unrecognized name/, 700, 10), '見つかる');
    await readHold(3700);
    Issue.hide();
    skip('20:56');
    await jcmd('git commit -am "CI：空のテーブルで実行する"', 'git3', { gap: 40 });
    await Win.switchTo('browser');
    skip('20:58');
    const r13 = await showRun(13, 'ci13', 'ci13e', 'empty');
    Caption.fixed('PR の CI が赤になった：同じエラーで止まる（マージできない）');
    Issue.show(Con.rect(() => GH.$('.gh-step.open .hd')), r13.ok ? '成功' : '失敗');
    await readHold(4300);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(KPI, { top: 0 });
    Caption.set('KPI も、送料を除いた金額（item_amount）で集計する');
    await Code.overwrite('amount, 0)) as sales', 'item_amount', { len: 6, kps: 18 });
    await Code.overwrite('amount, 0)), countif', 'item_amount', { len: 6, kps: 18 });
    await Code.save();
    check(KPI, F.want[KPI][2], 'item-kpi');
    await panelUp();
    skip('21:00');
    caret();
    await df('run --empty', 'empty2');
    skip('21:01');
    await df('run', 'run8');
    Caption.fixed('ローカルの実行も、成功 8');
    Issue.ok(termRows(/成功 8/, 700, 3), '成功 8');
    await readHold(3100);
    Issue.hide();
    skip('21:02');
    await jcmd('git commit -am "KPI も送料を除いた金額で"', 'git4', { gap: 40 });
    await Win.switchTo('browser');
    skip('21:04');
    const r14 = await showRun(14, 'ci14', 'ci14e', 'empty');
    Caption.fixed('CI は緑：コンパイルと、空のテーブルでの実行');
    Issue.ok(Con.rect(() => GH.$('.gh-runhead h1')), r14.ok ? '成功' : '失敗');
    await readHold(3900);
    Issue.hide();
    await Browser.typeUrl(GH_RUNS);
    Browser.nav('gh', { title: `Workflow runs · ${REPO}`, url: GH_RUNS, page: 'gh', fav: 'github' });
    Browser.loading('gh', true);
    await wait(600);
    const list = [14, 13, 12].map((no) => ciRun(no, `ci${no}`, no === 12 ? null : `ci${no}e`));
    GH.runs({
      workflow: 'dataform', file: '.github/workflows/dataform.yml',
      runs: list.map((r) => ({ no: RUNNO[r.no], title: '売上から送料を除く', event: `Pull request #8 synchronize by mihon-dev · ${r.meta.sha}`, branch: 'sales-without-shipping', ago: `${r.meta.at} JST`, dur: r.dur, status: r.ok ? 'success' : 'failure' })),
    });
    Browser.loading('gh', false);
    Caption.set('#15 はコンパイルだけで緑・#16 は空のテーブルで実行して赤・#17 は直して緑');
    Issue.ok(Con.rect(() => GH.$$('.gh-runs .tr')), '3 回の CI');
    await readHold(4500);
    Issue.hide();
  });

  /* 5 — BigQuery */
  scene('bigquery', async () => {
    Caption.step(5);
    skip('21:06');
    await Browser.newTab(Con.TAB);
    await Browser.typeUrl(URL);
    Caption.set('BigQuery のコンソール（画面は再現。テーブルの中身とクエリの結果は、ローカルで実際に作ったもの）');
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('marts').querySelector('.tw'));
    BQ.tree(tree(['marts']));
    await wait(300);
    await Con.click(BQ.node('dataform_assertions').querySelector('.tw'));
    BQ.tree(tree(['marts', 'dataform_assertions']));
    Caption.set('Dataform が作ったデータセット：staging・marts と、アサーションのビュー（dataform_assertions）');
    await readHold(3700);
    await Con.click(BQ.node('marts.fct_orders'));
    BQ.tree(tree(['marts', 'dataform_assertions'], 'marts.fct_orders'));
    BQ.table('fct_orders', tablePage('marts.fct_orders', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'fct_orders – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`fct_orders：注文 ${fmt(T('marts.fct_orders').rows)} 件。order_date で分割・status でクラスタ化（Dataform の bigquery の設定）`);
    await readHold(4500);
    await Con.click(GCP.$('[data-tt="プレビュー"]'));
    BQ.tableTab('プレビュー');
    Caption.set('プレビュー：1 注文 1 行。出荷済み・キャンセルになった注文は、毎晩の MERGE で更新される');
    await readHold(4500);
    await Con.click(BQ.node('marts.kpi_daily_sales'));
    BQ.tree(tree(['marts', 'dataform_assertions'], 'marts.kpi_daily_sales'));
    BQ.table('kpi_daily_sales', tablePage('marts.kpi_daily_sales', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'kpi_daily_sales – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set('kpi_daily_sales：日別の件数・売上・客単価・キャンセル率');
    await readHold(3700);

    await Con.click('#gcAdd');
    const q = C.queries.kpi;
    BQ.query('q1', { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(q.sql);
    await wait(600);
    BQ.valid({ ok: true, text: `このクエリを実行すると、${q.dry.bytesH} が処理されます。` });
    await wait(1400);
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(900);
    BQ.running(false);
    BQ.result('q1', { cols: q.cols, rows: q.rows, num: [1, 2, 3, 4, 5] });
    Caption.fixed('直近 14 日の売上（送料を除く・キャンセルを除く）。毎晩 MERGE で更新される');
    Issue.ok(Con.rect(() => [...GCP.$$('#gcRes tbody tr')].slice(0, 3)), '日別の売上');
    await readHold(4900);
    Issue.hide();
    Caption.set('重複は QUALIFY・アサーションを待つ・増分は uniqueKey（MERGE）・CI は空のテーブルで実行');
    await wait(7500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 240;
      Term.prompt = VENV;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.py')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'gh', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('gh');
      GH.mount('#ghRoot', { repo: REPO, user: 'M', prs: 1 });
      GCP.mount('#gcRoot', { project: 'mihon-dwh-dev', user: 'D' });
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
