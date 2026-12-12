/*
 * Timeline: a data platform on BigQuery for a fictional household-goods chain (self-developed, fictional data) — the core of
 * it, ~8 minutes: the three layers and the rules for time (raw → stg → mart) → the 基幹's MySQL dump into raw_mysql
 * (mistake 1: MySQL's zero date crashes the loader; mistake 2: the DATETIME written without a time zone, read by BigQuery as
 * UTC — every day's sales after 15:00 move to the next day, found by the check against the 基幹's daily closing) → the
 * mart's daily sales, partitioned by day and clustered by store and product, a partition filter required → the monthly
 * report (mistake 3: FORMAT_DATE() around the partition column — no partition elimination, an error) → from scratch.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-bq-dwh/.
 * The Google Cloud console is a reconstruction (shared/gcp/); its numbers come from the same runs (RUNS.meta.console).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { wait, Caption, Issue, Keycap, Win, clickUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S, Con } = window.Data;
  const GCP = window.GCP, BQ = GCP.bq;
  const C = R.meta.console;
  const CONVERT = 'loader/convert.py', MART = 'sql/ddl/30_mart.sql', REPORT = 'sql/reports/monthly_store_sales.sql';
  const VENV = '(.venv) PS C:\\dev\\mihon-dwh> ';
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'のゼロ日付は「値なし」': { r: 'nozerohidukeha[atainashi]', segs: ['の', 'ゼロ', '日付は', '「値', 'なし」'] },
    '日本時間の時刻として': { r: 'nihonjikannojikokutoshite', segs: ['日本時間の', '時刻として'] },
    '基幹の': { r: 'kikanno', segs: ['基幹の'] },
    'は日本時間（時刻の帯なし）': { r: 'hanihonjikan(jikokunoobinashi)', segs: ['は', '日本時間', '（時刻の', '帯', 'なし）'] },
    '日次売上（店舗×商品・税込・キャンセル除く）': { r: 'nichijiuriage(tenpo*shouhin/zeikomi/kyanserunozoku)', segs: ['日次', '売上', '（店舗', '×', '商品', '・', '税込', '・', 'キャンセル', '除く）'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, hole, termRows, termRange, termScroll, again, check, codeRect, plain } = S;

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const DATASETS = ['mart', 'raw_mysql', 'stg'];
  function tree(open = {}, on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true }];
    for (const ds of DATASETS) {
      nodes.push({ id: ds, kind: 'dataset', name: ds, depth: 1, open: !!open[ds] });
      if (open[ds]) for (const fq of Object.keys(C.tables).filter((k) => k.startsWith(ds + '.')).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    }
    return nodes;
  }
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  function tablePage(fq, tab, at) {
    const t = T(fq);
    const when = `2026/11/02 ${at || { raw_mysql: '7:31:22', stg: '7:33:05', mart: '7:52:31' }[fq.split('.')[0]]} UTC+9`;
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: ['sales_date'].includes(f.name) ? 'NULLABLE' : 'NULLABLE' })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', when], ['最終更新日時', when], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
      partition: t.partition ? [['テーブルのタイプ', 'パーティション分割'], ['パーティショニング フィールド', t.partition_col], ['パーティション分割タイプ', 'DAY'], ['パーティション フィルタ', t.require ? '必須' : '必須ではない'], ['クラスタリングのフィールド', t.cluster.join(', ')]] : null,
      storage: [['行数', fmt(t.rows)], ['パーティションの数', t.partitions != null ? fmt(t.partitions) : null], ['論理バイト数合計', t.bytesH], ['アクティブな論理バイト数', t.bytesH]],
      preview: t.preview && { ...t.preview, num: t.preview.cols.map((c, i) => (/^(orders|qty|amount)$/.test(c) ? i : -1)).filter((i) => i >= 0) },
    };
  }
  const report = (q) => q.sql.replace(/^-- .*\n/, '-- 月次の店舗別売上（@month_start = 2026-10-01）\n');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the three layers and the rules */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空の生活雑貨チェーン：店舗 12・オンラインストア）の業務データを BigQuery に集める');
    await hoverLine('基幹（MySQL `mihon_core`）の毎朝 3:10 のダンプ', { ax: 0.35, hold: 1500 });
    Caption.set('ローカルでは BigQuery の SQL を DuckDB で確かめる（自作の bq_local：sqlglot で変換・読み取り量は BigQuery の数え方で見積もる）');
    await hoverLine('ローカルの検証：`tools/bq_local.py`', { ax: 0.4, hold: 2000 });
    Caption.set('手順：データセットと raw のテーブル → ダンプの読み込み → stg・mart → テスト（基幹の締めとの突き合わせ）');
    await hoverLine('python -m loader.load_core dumps/mihon_core_20261101.sql --local', { ax: 0.4, hold: 1500 });
    await hoverLine('pytest  ', { ax: 0.2, hold: 1200 });
    await Code.openFile('docs/design.md', { top: 0 });
    Caption.set('目的：売上を基幹の締めと同じ数字で見られること、レポートが何度読んでも費用が増えないこと');
    await hoverLine('**基幹の締めと同じ数字**', { ax: 0.5, hold: 1500 });
    await hoverLine('**読み取り量（費用）が増えない**', { ax: 0.5, hold: 1300 });
    Caption.set('3 層：raw（基幹のまま）→ stg（型・時刻・状態を整える）→ mart（集計。レポートはここを読む）');
    await hoverLine('| raw | `raw_mysql` |', { ax: 0.45, hold: 1200 });
    await hoverLine('| mart | `mart` |', { ax: 0.45, hold: 1100 });
    Caption.set('基幹の DATETIME は日本時間（時刻の帯なし）。BigQuery の TIMESTAMP は UTC → 読み込むときに日本時間として解釈する');
    await hoverLine('**日本時間の時刻（時刻の帯なし）**', { ax: 0.5, hold: 1700 });
    await hoverLine('営業日は `DATE(ordered_at, \'Asia/Tokyo\')`', { ax: 0.45, hold: 1300 });
    Caption.set('日付でパーティション分割・店舗と商品でクラスタリング。mart は期間を絞らないクエリをエラーにする');
    await hoverLine('**日付でパーティション分割**', { ax: 0.45, hold: 1400 });
    await hoverLine('`require_partition_filter = TRUE`', { ax: 0.5, hold: 1500 });
    Caption.set('パーティションの列は関数で包まずに絞る。確かめること：日別 × 店舗別の売上が基幹の締めと同じか、読み取りは 1 か月分か');
    await hoverLine('**関数で包まずに**', { ax: 0.5, hold: 1500 });
    await hoverLine('**日別 × 店舗別の売上が基幹の締めと同じ**', { ax: 0.5, hold: 1700 });
    await Code.openFile('sql/ddl/00_datasets.sql', { top: 0 });
    Caption.set('データセットは東京リージョン（asia-northeast1）に 3 つ');
    await hoverLine("CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_mysql`", { ax: 0.4, hold: 1100 });
    await Code.openFile('sql/ddl/10_raw_mysql.sql', { top: 0 });
    Caption.set('raw_mysql は基幹のテーブルと同じ列。DATETIME の列は TIMESTAMP（UTC）にする');
    await hoverLine('ordered_at TIMESTAMP NOT NULL,', { ax: 0.4, hold: 1300 });
    await hoverLine('shipped_at TIMESTAMP', { ax: 0.4, hold: 1000 });
    Caption.set('基幹の日次締め（店舗ごとの売上・件数）もそのまま読み込み、突き合わせに使う');
    await hoverLine('CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.daily_closing`', { ax: 0.45, hold: 1500 });
  });

  /* 2 — the dump into raw_mysql (mistakes 1 and 2) */
  scene('load', async () => {
    Caption.step(2);
    skip('7:08');
    await Code.openFile('dumps/mihon_core_20261101.sql', { top: 0 });
    Caption.set('基幹の毎朝のダンプ（mysqldump・架空のデータ：受注 40 万件・明細 86 万件の 2 年分）');
    await hoverLine('-- Host: 10.10.0.5    Database: mihon_core', { ax: 0.35, hold: 1100 });
    Caption.set('受注の ordered_at は DATETIME（日本時間）。shipped_at は古い作りで、未発送は 0000-00-00 のゼロ日付');
    await hoverLine("`ordered_at` datetime NOT NULL COMMENT '受注日時（日本時間）'", { ax: 0.4, hold: 1500 });
    await hoverLine("`shipped_at` datetime NOT NULL DEFAULT '0000-00-00 00:00:00'", { ax: 0.45, hold: 1500 });
    await Code.openFile('loader/mysql_dump.py', { top: 0 });
    Caption.set('ダンプの読み方：CREATE TABLE から列の型、INSERT の VALUES (...),(...) から値（文字列のエスケープ・NULL）');
    await hoverLine('def columns(path: str)', { ax: 0.35, hold: 1300 });
    await hoverLine('def _values(s: str)', { ax: 0.35, hold: 1300 });
    await Code.openFile('loader/load_core.py', { top: 0 });
    Caption.set('ローダー：ダンプの INSERT を 1 行ずつ読み、型ごとに変換して CSV に書く（本番は GCS に置いて bq load）');
    await hoverLine('w.writerow([to_bq(v, t) for v, t in zip(r, types)])', { ax: 0.45, hold: 1400 });
    await hoverLine('bq.load_csv(f"raw_mysql.{table}", str(path), replace=True)', { ax: 0.45, hold: 1100 });
    await Code.openFile(CONVERT, { top: 0 });
    Caption.set('値の変換を書く：NULL は空、DATETIME は BigQuery の TIMESTAMP の書き方に、TINYINT(1) は true / false');
    await hole(F.typed.convert, { kps: 17 });
    check(CONVERT, F.want[CONVERT][0], 'convert0');

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    skip('7:10');
    Caption.set('ローカルの検証環境にデータセットと raw のテーブルを作り、ダンプを読み込む');
    await S.cmd('python tools/bq_local.py apply sql/ddl/00_datasets.sql sql/ddl/10_raw_mysql.sql', 'apply1');
    skip('7:16');
    await S.cmd('python -m loader.load_core dumps/mihon_core_20261101.sql --local', 'load0', { gap: 70 });
    Caption.issue('ゼロ日付', 'orders の途中で止まった：未発送の受注の shipped_at「0000-00-00 00:00:00」は Python の日時にできない');
    Issue.show(termRows(/ValueError: year 0 is out of range/, 900, 4), 'year 0 is out of range');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    Caption.set('MySQL のゼロ日付は「値なし」：CSV では空（BigQuery では NULL）にする');
    await typeAfter('if mysql_type == "datetime":', F.typed.zero, { kps: 16 });
    await Code.save();
    check(CONVERT, F.want[CONVERT][1], 'convert1');
    await Code.panel(true, { tall: true });
    skip('7:19');
    await again('python -m loader.load_core dumps/mihon_core_20261101.sql --local', Out('load1'), { gap: 90 });
    Caption.fixed('5 つのテーブルを読み込めた：受注 406,337 件・明細 865,403 件');
    Issue.ok(termRows(/行 → out\//, 900, 8), '5 テーブル');
    await readHold(2600);
    Issue.hide();
    skip('7:21');
    Caption.set('stg を作り、基幹の日次締め（daily_closing）と日別 × 店舗別の売上を突き合わせる');
    await S.cmd('python tools/bq_local.py apply sql/ddl/20_stg.sql', 'apply2');
    await S.cmd('pytest tests/test_raw.py', 'test1', { gap: 30 });
    Issue.show(termRows(/1 failed/, 900, 4), '3 件中 1 件が失敗');
    await wait(1300);
    Issue.hide();
    await termScroll(/AssertionError: /);
    Caption.issue('日付のずれ', `${(plain('test1').match(/([\d,]+) 件（日 × 店舗）/) || [])[1]} 件の日 × 店舗が締めと合わない：10/31 のオンラインストアは締め 128 万円・DWH 75 万円`);
    Issue.show(termRows(/^E\s+AssertionError/, 900, 30), '基幹の締めと合わない');
    await wait(3600);
    Issue.hide();

    skip('7:25');
    Caption.set('10/31 23:53（日本時間）のオンラインの受注を見る：CSV の時刻に時刻の帯がない');
    await S.cmd("Select-String -Path out\\orders.csv -Pattern '^1406273,' | % Line", 'csv1');
    Issue.show(termRows(/^1406273,EC,2026-10-31 23:53:43/, 900, 3), '時刻の帯なし');
    await wait(2400);
    Issue.hide();
    await S.cmd("python tools/bq_local.py query -e 'SELECT order_id, store_code, ordered_at, order_date FROM `mihon-dwh-dev.stg.orders` WHERE order_id = 1406273'", 'q1');
    Caption.issue('日付のずれ', '時刻の帯のない TIMESTAMP を BigQuery は UTC として読む → 日本時間では 11/1 8:53、営業日も 11/1 に');
    Issue.show(termRows(/1406273 \| EC/, 900, 6), '23:53 UTC → 11/01');
    await wait(3800);
    Issue.hide();

    await Code.panel(false);
    Caption.set('基幹の DATETIME は日本時間：日本時間の時刻として読み、+09:00 を付けて書く');
    await retype('return dt.datetime.fromisoformat(value).isoformat(sep=" ")', '# 2026-10-31 23:30:00', F.typed.tz, { kps: 17 });
    await typeAfter('import datetime as dt', F.typed.imp, { kps: 17 });
    await Code.save();
    check(CONVERT, F.want[CONVERT][2], 'convert2');
    await hoverLine('return local.isoformat(sep=" ")  # 2026-10-31 23:30:00+09:00', { ax: 0.5, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('7:31');
    Term.render('<span class="caret"></span>');
    await S.cmd('python -m loader.load_core dumps/mihon_core_20261101.sql --local', 'load2', { gap: 70 });
    skip('7:33');
    await S.cmd('python tools/bq_local.py apply sql/ddl/20_stg.sql', 'apply3');
    await S.cmd('pytest tests/test_raw.py', 'test2', { gap: 40 });
    Caption.fixed('3 件とも合格：日別 × 店舗別の売上が 9,490 件すべて基幹の締めと同じ');
    Issue.ok(termRows(/3 passed/, 900, 4), '3 件合格');
    await readHold(2500);
    Issue.hide();
    await S.cmd("python tools/bq_local.py query -e 'SELECT order_id, store_code, ordered_at, order_date FROM `mihon-dwh-dev.stg.orders` WHERE order_id = 1406273'", 'q2');
    Caption.fixed('23:53（日本時間）は 14:53 UTC として保存され、営業日は 10/31');
    Issue.ok(termRows(/1406273 \| EC/, 900, 6), '営業日 10/31');
    await readHold(2800);
    Issue.hide();
  });

  /* 3 — the mart: partitions and clustering */
  scene('mart', async () => {
    Caption.step(3);
    skip('7:45');
    await Code.panel(false);
    await Code.openFile('sql/ddl/20_stg.sql', { top: 0 });
    Caption.set('stg の受注は営業日（日本時間の日付）でパーティション分割済み。mart はレポートが読む日次売上');
    await hoverLine('PARTITION BY order_date', { ax: 0.35, hold: 1200 });
    await Code.openFile(MART, { top: 0 });
    Caption.set('日次売上（店舗 × 商品）：売上日で 1 日 1 パーティション、よく絞り込む店舗・商品でクラスタリング');
    await typeAfter('-- 日次売上（店舗 × 商品）', F.typed.mart, { kps: 19 });
    await Code.save();
    check(MART, F.want[MART], 'mart');
    Caption.set('期間を絞らないクエリはエラーにする（require_partition_filter）：全期間を読むレポートを作らせない');
    await hoverLine('require_partition_filter = TRUE,', { ax: 0.45, hold: 1500 });
    await hoverLine('CLUSTER BY store_code, product_code', { ax: 0.4, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('7:52');
    Term.render('<span class="caret"></span>');
    await S.cmd('python tools/bq_local.py apply sql/ddl/30_mart.sql', 'apply4');
    await S.cmd('python tools/bq_local.py show mart.sales_daily', 'show1');
    Issue.ok(termRows(/パーティション分割：|クラスタリング：/, 900, 4), '日付で分割・店舗と商品');
    await readHold(2200);
    Issue.hide();

    skip('7:54');
    Caption.set('BigQuery のコンソール（画面は再現。数字はローカルで実際に作ったテーブルのもの）');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL);
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('mart').querySelector('.tw'));
    BQ.tree(tree({ mart: 1 }));
    await wait(300);
    await Con.click(BQ.node('mart.sales_daily'));
    BQ.tree(tree({ mart: 1 }, 'mart.sales_daily'));
    BQ.table('sales_daily', tablePage('mart.sales_daily', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'sales_daily – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    await wait(1600);
    await Con.click('[data-tt="詳細"]');
    BQ.tableTab('詳細');
    await wait(400);
    Caption.set('日付でパーティション分割（730 日分）・パーティション フィルタ必須・店舗と商品でクラスタリング');
    Issue.ok(Con.rect('#gcDetPart'), 'パーティショニングとクラスタリング');
    await wait(3000);
    Issue.hide();
    Issue.ok(Con.rect('#gcDetStore'), `${fmt(T('mart.sales_daily').rows)} 行・${T('mart.sales_daily').bytesH}`);
    await readHold(2600);
    Issue.hide();
    await Con.click('[data-tt="プレビュー"]');
    BQ.tableTab('プレビュー');
    Caption.set('プレビュー（クエリの費用はかからない）：売上日 × 店舗 × 商品ごとの件数・数量・金額');
    await wait(3400);
  });

  /* 4 — the monthly report (mistake 3) */
  scene('report', async () => {
    Caption.step(4);
    skip('8:04');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(REPORT, { top: 0 });
    Caption.set('Looker Studio「店舗別売上」のデータソースのクエリ：月を 1 つ選ぶと、その月の店舗別の売上');
    await hoverLine("WHERE FORMAT_DATE('%Y-%m', d.sales_date) = FORMAT_DATE('%Y-%m', @month_start)", { ax: 0.5, hold: 1700 });
    await Code.panel(true, { tall: true });
    skip('8:05');
    Term.render('<span class="caret"></span>');
    await S.cmd('python tools/bq_local.py query sql/reports/monthly_store_sales.sql --param month_start:DATE:2026-10-01', 'rep0');
    Caption.issue('パーティションの絞り込み', 'エラー：sales_date を FORMAT_DATE() で包んでいて、パーティションを絞り込めない（全 730 日分を読むことになる）');
    Issue.show(termRows(/Cannot query over table/, 1100, 3), 'without a filter … partition elimination');
    await wait(3600);
    Issue.hide();

    skip('8:06');
    await Win.switchTo('browser');
    await Con.click('#gcAdd');
    const q0 = C.queries.report0;
    BQ.query('q0', { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    Caption.set('コンソールで同じクエリ（@month_start に 2026-10-01）を貼り付けると、実行する前の検証で同じエラー');
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(report(q0));
    await wait(700);
    BQ.valid({ ok: false, text: q0.error });
    Issue.show(Con.rect('#gcVal'), '実行前の検証でエラー');
    await wait(3200);
    Issue.hide();

    skip('8:10');
    await Win.switchTo('code');
    await Code.panel(false);
    Caption.set('パーティションの列はそのままで比べる：月の初日以上、翌月の初日より前（DATE_ADD は定数なので絞り込める）');
    await retype("WHERE FORMAT_DATE('%Y-%m', d.sales_date)", "FORMAT_DATE('%Y-%m', @month_start)", F.typed.range, { kps: 17 });
    await Code.save();
    check(REPORT, F.want[REPORT], 'report');
    await Code.panel(true, { tall: true });
    skip('8:11');
    Term.render('<span class="caret"></span>');
    await S.cmd('python tools/bq_local.py query sql/reports/monthly_store_sales.sql --param month_start:DATE:2026-10-01 --dry-run', 'rep1dry');
    Caption.fixed(`読むのは 730 パーティションのうち 10 月の 31 だけ・列は 3 つ：${C.queries.report1.dry.bytesH}（テーブルごとの最小 10 MB で課金 ${C.queries.report1.dry.billedH}）`);
    Issue.ok(termRows(/パーティション 31\/730/, 1000, 4), '31 / 730 パーティション');
    await readHold(3400);
    Issue.hide();
    await S.cmd('python tools/bq_local.py query sql/reports/monthly_store_sales.sql --param month_start:DATE:2026-10-01', 'rep1', { gap: 40 });
    Issue.ok(termRows(/行（/, 900, 3), '13 行');
    await readHold(1800);
    Issue.hide();

    skip('8:12');
    await Win.switchTo('browser');
    const q1 = C.queries.report1;
    await Con.click(BQ.tabEl('q0'));
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'A'], 400);
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(report(q1));
    await wait(700);
    BQ.valid({ ok: true, text: `このクエリを実行すると、${q1.dry.bytesH} が処理されます。` });
    Caption.fixed('コンソールの検証も通った：このクエリを実行すると ' + q1.dry.bytesH + ' が処理される');
    Issue.ok(Con.rect('#gcVal'), q1.dry.bytesH);
    await wait(2600);
    Issue.hide();
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(900);
    BQ.running(false);
    BQ.result('q0', { cols: q1.cols, rows: q1.rows, num: [1, 2] });
    Caption.set('10 月の店舗別売上（13 行）。ローカルで実行した結果と同じ');
    await wait(2600);
    await Con.click('[data-rt="ジョブ情報"]');
    BQ.result('q0', {
      cols: q1.cols, rows: q1.rows, num: [1, 2], tab: 'ジョブ情報',
      job: { id: 'mihon-dwh-dev:asia-northeast1.bquxjob_5e1c7a20_19a43f1d2c8', user: 'dev@example.invalid', created: '2026/11/02 8:12:41 UTC+9', started: '2026/11/02 8:12:41 UTC+9', ended: '2026/11/02 8:12:42 UTC+9', duration: '1 秒', processed: q1.dry.bytesH, billed: q1.dry.billedH },
    });
    Caption.set('処理されたバイト数は 1 か月分・3 列だけ。課金はテーブルごとの最小 10 MB × 2 テーブル');
    Issue.ok(Con.rect(() => [GCP.$('dd[data-k="処理されたバイト数"]'), GCP.$('dd[data-k="課金されたバイト数"]')]), '1 か月分だけ');
    await readHold(3200);
    Issue.hide();

    skip('8:14');
    await Win.switchTo('code');
    Term.render('<span class="caret"></span>');
    Caption.set('フィルタ必須でない stg.orders で比べる：FORMAT_DATE() で包むと全 730 日、日付の範囲なら 31 日だけ');
    await S.cmd("python tools/bq_local.py query -e 'SELECT store_code, SUM(total_amount) AS amount FROM `mihon-dwh-dev.stg.orders` WHERE FORMAT_DATE(''%Y-%m'', order_date) = ''2026-10'' GROUP BY store_code' --dry-run", 'cmp0');
    Issue.show(termRows(/パーティション 730\/730/, 1000, 3), '730 / 730：全期間');
    await wait(2600);
    Issue.hide();
    await S.cmd("python tools/bq_local.py query -e 'SELECT store_code, SUM(total_amount) AS amount FROM `mihon-dwh-dev.stg.orders` WHERE order_date BETWEEN ''2026-10-01'' AND ''2026-10-31'' GROUP BY store_code' --dry-run", 'cmp1');
    Caption.set('同じ集計で読み取りは 24 分の 1（730 ÷ 31）。データが増えるほど、この差がそのまま費用の差になる');
    Issue.ok(termRows(/パーティション 31\/730/, 1000, 3), '31 / 730');
    await readHold(3400);
    Issue.hide();
  });

  /* 5 — from scratch */
  scene('verify', async () => {
    Caption.step(5);
    skip('8:24');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    Caption.set('最初から作り直して確かめる：データセット → ダンプの読み込み → stg・mart → テスト');
    await Term.run('Remove-Item -Recurse data, out', [], { gap: 10 });
    await S.cmd('python tools/bq_local.py apply sql/ddl/00_datasets.sql sql/ddl/10_raw_mysql.sql', 'all1');
    await S.cmd('python -m loader.load_core dumps/mihon_core_20261101.sql --local', 'all2', { gap: 60 });
    skip('8:25');
    await S.cmd('python tools/bq_local.py apply sql/ddl/20_stg.sql sql/ddl/30_mart.sql', 'all3');
    skip('8:26');
    await S.cmd('pytest', 'all4', { gap: 40 });
    Caption.set('5 件すべて合格：件数・未発送・基幹の締めとの突き合わせ・mart と stg・レポートは 31 パーティションだけ');
    Issue.ok(termRows(/5 passed/, 900, 4), 'すべて合格');
    await readHold(3000);
    Issue.hide();
    skip('8:27');
    await S.cmd('python tools/bq_local.py tables', 'all5');
    await readHold(1600);
    await Win.switchTo('browser');
    await Con.click(BQ.node('raw_mysql').querySelector('.tw'));
    BQ.tree(tree({ mart: 1, raw_mysql: 1 }));
    await wait(300);
    await Con.click(BQ.node('stg').querySelector('.tw'));
    BQ.tree(tree({ mart: 1, raw_mysql: 1, stg: 1 }));
    await wait(600);
    await Con.click(BQ.node('stg.orders'));
    BQ.tree(tree({ mart: 1, raw_mysql: 1, stg: 1 }, 'stg.orders'));
    BQ.table('stg.orders', tablePage('stg.orders', '詳細', '8:25:14'));
    Caption.set('stg.orders も営業日（日本時間の日付）でパーティション分割・店舗でクラスタリング');
    await wait(3200);
    Caption.set('基幹のダンプ → raw_mysql → stg → mart。レポートは日付で分割した mart の 1 か月分だけを読む');
    await wait(6500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 220;
      Term.prompt = VENV;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.py')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Con.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
