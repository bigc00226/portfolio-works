/*
 * Timeline: data-quality monitoring for a fictional household-goods chain's DWH (self-developed, fictional data) — ~8
 * minutes: the design (checks.yaml, a Cloud Run job at 7:00, ops.dq_results, #data-alerts) → the volume check (mistake 1:
 * compared with the day before, a 28-day backtest fails every Saturday and Monday — compared with the median of the same
 * weekday of the past 4 weeks, only the real outage of 10/29 is left) → the arrival (mistake 2: the day to check is
 * DATE_SUB(CURRENT_DATE(), …) — UTC, at 7:43 in Japan still 11/14, so a missing load of 11/14 passes — CURRENT_DATE("Asia/
 * Tokyo")) → the cost by user (mistake 3: INFORMATION_SCHEMA.JOBS summed with the scripts' parent rows, the load counted
 * twice — statement_type != "SCRIPT"; the promotion dashboard reading the whole access log is left) → BigQuery (a
 * reconstruction of the console; the tables and the queries come from the runs).
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-quality-watch/.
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
  const GCP = window.GCP, BQ = GCP.bq;
  const C = R.meta.console;
  const CHECKS = 'dqwatch/checks.py', YAML = 'checks.yaml', COST = 'sql/cost_by_user.sql';
  const VENV = '(.venv) PS C:\\dev\\mihon-dq-watch> ';
  const BACKTEST = 'python -m dqwatch.main backtest raw_ec.orders --to 2026-11-14 --days 28';
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';

  /* every non-ASCII run typed in the editor → its romaji and IME segments */
  const JA = {
    '件数：前の日と比べる': { r: 'kensuu:maenohitokuraberu', segs: ['件数', '：', '前の', '日と', '比べる'] },
    '件（基準': { r: 'ken(kijun', segs: ['件', '（', '基準'] },
    '・': { r: '/', segs: ['・'] },
    '）': { r: ')', segs: ['）'] },
    '件数：同じ曜日の過去': { r: 'kensuu:onajiyoubinokako', segs: ['件数', '：', '同じ', '曜日の', '過去'] },
    '週の中央値と比べる（週末は平日より多い）': { r: 'shuunochuuouchitokuraberu(shuumatsuhaheijitsuyoriooi)', segs: ['週の', '中央値と', '比べる', '（', '週末は', '平日より', '多い', '）'] },
    '親のスクリプトの行は、子のジョブの合計（足すと二重になる）': { r: 'oyanosukuriputonogyouha,konojobunogoukei(tasutonijuuninaru)', segs: ['親の', 'スクリプトの', '行は、', '子の', 'ジョブの', '合計', '（', '足すと', '二重に', 'なる', '）'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, termRows, again, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  const lines = (key) => Out(key).filter((l) => l.trim() !== '');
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

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  const DATASETS = ['marts', 'ops', 'raw_carrier', 'raw_ec', 'raw_web'];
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
    const when = '2026/11/15 7:14:20 UTC+9';
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: f.mode })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', when], ['最終更新日時', '2026/11/15 7:54:21 UTC+9'], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
      partition: t.partition ? [['テーブルのタイプ', 'パーティション分割'], ['パーティショニング フィールド', t.partition_col], ['パーティション分割タイプ', 'DAY'], ['パーティション フィルタ', t.require ? '必須' : '必須ではない'], ['クラスタリングのフィールド', t.cluster.join(', ')]] : null,
      storage: [['行数', fmt(t.rows)], ['パーティションの数', t.partitions != null ? fmt(t.partitions) : null], ['論理バイト数合計', t.bytesH], ['アクティブな論理バイト数', t.bytesH]],
      preview: t.preview,
    };
  }
  /** a new query tab: paste, run, the result */
  async function runQuery(id, q, num) {
    await Con.click('#gcAdd');
    BQ.query(id, { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(q.sql);
    await wait(1400);
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(900);
    BQ.running(false);
    BQ.result(id, { cols: q.cols, rows: q.rows, num });
    await wait(300);
  }
  const resRows = (a, b) => Con.rect(() => [...GCP.$$('#gcRes tbody tr')].slice(a, b));

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の DWH の、データ品質の監視。Cloud Run ジョブを毎朝 7:00 に起動');
    await hoverLine('毎朝 7:00（日本時間）に Cloud Scheduler', { ax: 0.45, hold: 1900 });
    Caption.set('チェックは 4 種類：前日の分が届いているか（到着）・件数がふだんどおりか・キーの重複・必須の列の NULL');
    await hoverLine('**チェック**（`checks.yaml`）', { ax: 0.45, hold: 2200 });
    Caption.set('クエリの費用：INFORMATION_SCHEMA.JOBS（ジョブの履歴）から、利用者ごと・日ごとに集計する');
    await hoverLine('**クエリの費用**', { ax: 0.45, hold: 2100 });
    Caption.set('結果は ops.dq_results に 1 チェック 1 行。失敗と、上限を超えた費用は Slack の #data-alerts へ');
    await hoverLine('結果は `ops.dq_results`', { ax: 0.45, hold: 1900 });
    Caption.set('サービスアカウント dq-watch は必要な権限だけ。ジョブの履歴を読むので、BigQuery リソース閲覧者も付ける');
    await hoverLine('ジョブの履歴を読むので', { ax: 0.4, hold: 2000 });

    await Code.openFile(YAML, { top: 0 });
    Caption.set('checks.yaml：テーブルごとに、日付の列と、確かめること（件数の幅・一意のキー・必須の列）');
    await hoverLine('raw_ec.orders:', { ax: 0.3, hold: 1600 });
    await hoverLine('date: DATE(ordered_at, "Asia/Tokyo")', { ax: 0.4, hold: 1600 });
    await hoverLine('volume: 0.3', { ax: 0.4, hold: 1600 });
    await hoverLine('marts.kpi_daily_sales:', { ax: 0.3, hold: 1600 });
    Caption.set('確かめる日は、BigQuery で計算する式で書く：前日');
    await hoverLine('day: DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)', { ax: 0.4, hold: 1800 });

    await Code.openFile('dqwatch/main.py', { top: 0 });
    Caption.set('main.py：今の時刻と確かめる日を BigQuery で計算 → テーブルごとにチェック → 結果を書いて、失敗は通知');
    await hoverLine('def clock(wh):', { ax: 0.35, hold: 1600 });
    await hoverLine('wh.insert("ops.dq_results", COLS, results)', { ax: 0.45, hold: 1600 });
    await hoverLine('notify(f"データ品質の監視', { ax: 0.45, hold: 1600 });
    await Code.openFile('dqwatch/notify.py', { top: 0 });
    Caption.set('通知は Slack の Incoming Webhook（#data-alerts）。URL は秘密の値なので環境変数から');
    await hoverLine('text = f":warning: {title}', { ax: 0.45, hold: 1800 });
    await Code.openFile('deploy/job.yaml', { top: 0 });
    Caption.set('Cloud Run ジョブ：サービスアカウント dq-watch で動き、Webhook の URL は Secret Manager から');
    await hoverLine('serviceAccountName: dq-watch@', { ax: 0.45, hold: 1900 });
    await hoverLine('secretKeyRef: { name: slack-data-alerts', { ax: 0.45, hold: 1800 });

    await Code.openFile(CHECKS, { top: 0 });
    Caption.set('checks.py：チェックの中身。どれも、確かめる日（と比べる日）の行だけを数える');
    await hoverLine('def counts(wh, table: str', { ax: 0.4, hold: 1600 });
    await hoverLine('def arrival(', { ax: 0.35, hold: 1200 });
    await hoverLine('# TODO: 件数のチェック', { ax: 0.4, hold: 1100 });
    Caption.set('件数のチェック：まずは前の日の件数と比べる。増減が ±30%（volume）を超えたら失敗');
    await S.hole(F.typed.volume, { kps: 14 });
    check(CHECKS, F.want[CHECKS][0], 'volume');
    await hoverLine('def unique(', { ax: 0.35, hold: 1100 });
    await hoverLine('def not_null(', { ax: 0.35, hold: 1100 });

    await Code.openFile('devtools/make_dwh.py', { top: 0 });
    Caption.set('開発用の DWH は架空のデータ：受注は平日 145〜165 件・土日 235〜265 件。10/29 は EC サイトが半日止まった日');
    await hoverLine('受注は平日 145〜165 件', { ax: 0.45, hold: 2300 });
    await hoverLine('INFORMATION_SCHEMA.JOBS（ジョブの履歴）は', { ax: 0.45, hold: 1900 });

    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('webhook');
    skip('7:13');
    Caption.set('開発用の Slack の受け口（4795）を、別のターミナルで起動しておく');
    await Term.run('python devtools/mock_webhook.py', Out('hookStart'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await TT.add('powershell', VENV);
    skip('7:14');
    Caption.set('開発用の DWH（架空のデータ）：受注・配送状況・日別の売上と、本番を模したジョブの履歴');
    await S.cmd('python -m devtools.make_dwh', 'make1', { gap: 40 });
    await readHold(4100);
    await Code.panel(false);
    await Code.openFile('sql/ddl/ops.sql', { top: 0 });
    Caption.set('結果のテーブル ops.dq_results：1 チェック 1 行。確かめた日（target_date）で分割');
    await hoverLine('PARTITION BY target_date', { ax: 0.35, hold: 1900 });
    await panelUp();
    await S.cmd('python tools/bq_local.py apply sql/ddl/ops.sql', 'ddl1', { gap: 40 });
    await readHold(3200);
  });

  /* 2 — the volume check (mistake 1) */
  scene('volume', async () => {
    Caption.step(2);
    await Code.panel(false);
    await Code.openFile('dqwatch/main.py');
    Caption.set('バックテスト：同じ件数のチェックを過去の日ごとに当てはめ、失敗した日を出す');
    await hoverLine('def backtest(wh, table: str', { ax: 0.4, hold: 1800 });
    await hoverLine('ok, detail = checks.volume(wh, table, conf, d)', { ax: 0.45, hold: 1600 });
    await panelUp();
    skip('7:24');
    caret();
    Caption.set('件数のチェックを、過去 28 日に当てはめてみる（バックテスト：毎朝これで通知が来ていたら）');
    await S.cmd(BACKTEST, 'back1', { gap: 50 });
    Caption.issue('週末の誤報', '28 日のうち 10 日が失敗。土曜と月曜が毎週：週末は平日より 1.6 倍ほど多い');
    Issue.show(termRows(/（土）|（月）/, 760, 14), '毎週 土曜・月曜');
    await wait(6100);
    Issue.hide();
    Caption.issue('週末の誤報', '10/29 は EC サイトが半日止まった日（61 件）で本当の異常。翌日の 10/30 も、61 件と比べて失敗');
    Issue.show(termRows(/10\/29|10\/30/, 760, 14), '本当の異常と、その翌日');
    await wait(6100);
    Issue.hide();
    Caption.issue('週末の誤報', 'これでは毎週 2 回は誤報が届き、そのうち誰も見なくなる');
    await wait(3700);
    await Code.panel(false);
    await Code.openFile(CHECKS);
    Caption.set('同じ曜日の過去 4 週の中央値と比べる（1 回だけの異常に引っぱられない）');
    await retype('"""件数：前の日と比べる"""', 'n, base = c.get(day, 0), c.get(prev, 0)', F.typed.volOk, { kps: 13 });
    await typeAfter('import datetime as dt', ['import statistics'], { kps: 18 });
    await typeAfter('from .config import PROJECT', ['', 'WEEK = dt.timedelta(weeks=1)'], { kps: 18 });
    await Code.save();
    check(CHECKS, F.want[CHECKS][1], 'volume-fix');
    Caption.set('中央値なので、4 週のうち 1 回だけの外れ（10/29 の 61 件）は基準に響かない');
    await hoverLine('statistics.median(c.get(d, 0) for d in weeks)', { ax: 0.55, hold: 2500 });
    await panelUp();
    skip('7:31');
    await again(BACKTEST, Out('back2'), { gap: 60 });
    Caption.fixed('失敗は 10/29 の 1 日だけ：本当の異常だけが残った');
    Issue.ok(termRows(/10\/29|失敗 1 日/, 760, 4), '10/29 だけ');
    await readHold(4900);
    Issue.hide();
    skip('7:32');
    Caption.set('配送状況も当てはめてみる');
    await S.cmd('python -m dqwatch.main backtest raw_carrier.shipments --to 2026-11-14 --days 28', 'back3', { gap: 50 });
    Caption.set('配送状況は失敗 0 日。10/29 の分は翌日と翌々日に分かれて出荷されるので、どちらの日も ±30% の内');
    Issue.ok(termRows(/失敗 0 日/, 760, 3), '失敗 0 日');
    await readHold(5400);
    Issue.hide();
  });

  /* 3 — the arrival: the day to check (mistake 2) */
  scene('arrival', async () => {
    Caption.step(3);
    skip('7:38');
    caret();
    Caption.set('毎朝 7:00 の実行と同じチェックを、今（7:38）動かしてみる');
    await S.cmd('python -m dqwatch.main checks', 'chk1', { gap: 50 });
    Caption.set('10 件とも成功。結果は ops.dq_results に 10 行');
    Issue.ok(termRows(/成功 10/, 700, 3), '成功 10');
    await readHold(3800);
    Issue.hide();
    skip('7:42');
    Caption.set('テスト：今朝 5:30 の取り込みが動かなかった状態を作る（11/14 の分が届いていない）');
    await S.cmd('python -m devtools.make_dwh --skip-load 2026-11-15', 'skip1', { gap: 40 });
    await readHold(4000);
    skip('7:43');
    await S.cmd('python -m dqwatch.main checks', 'chk2', { gap: 50 });
    Caption.issue('確かめる日', '昨日の分が届いていないのに、10 件とも成功');
    Issue.show(termRows(/成功 10/, 700, 3), '失敗なし');
    await wait(3700);
    Issue.hide();
    Caption.issue('確かめる日', '見ていたのは 11/13：対象日 2026-11-13（今日は 11/15 なので、前日は 11/14 のはず）');
    Issue.show(termRows(/対象日 2026-11-13/, 1000, 14), '対象日 11/13');
    await wait(5700);
    Issue.hide();
    await TT.pick('webhook');
    Caption.issue('確かめる日', '#data-alerts にも、何も届いていない');
    Issue.show(termRows(/受け口/, 900, 3), '通知なし');
    await wait(3500);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(YAML);
    Caption.issue('確かめる日', 'CURRENT_DATE() はタイムゾーンを書かないと UTC。日本時間の 7:43 は、UTC ではまだ 11/14 の 22:43');
    await hoverLine('day: DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)', { ax: 0.4, hold: 3900 });
    Caption.issue('確かめる日', 'コメントは「日本時間」のつもり。バックテストは日付を渡すので、この式を通らず気づかなかった');
    await hoverLine('# 確かめる日：前日（日本時間）', { ax: 0.35, hold: 3300 });
    Caption.set('日本時間の日付にする：CURRENT_DATE("Asia/Tokyo")');
    await Code.overwrite('CURRENT_DATE()', '("Asia/Tokyo")', { offset: 12, len: 2, kps: 12 });
    await Code.save();
    check(YAML, F.want[YAML], 'day');
    await panelUp();
    skip('7:50');
    await again('python -m dqwatch.main checks', Out('chk3'), { gap: 50 });
    TT.print('webhook', lines('hook3'));
    Caption.fixed('対象日 11/14：受注・配送状況・日別の売上が届いていない（失敗 5）。重複と NULL は行がないので成功');
    Issue.ok(termRows(/✗/, 1000, 14), '11/14 の分がない');
    await readHold(5600);
    Issue.hide();
    await TT.pick('webhook');
    Caption.fixed('#data-alerts に通知が届いた（本番は Slack の Incoming Webhook）');
    Issue.ok(termRows(/#data-alerts に届いた|•|:warning:/, 1000, 8), '#data-alerts');
    await readHold(4600);
    Issue.hide();
    await TT.pick('powershell');
    skip('7:53');
    Caption.set('取り込みが動いた状態に戻して、もう一度');
    await S.cmd('python -m devtools.make_dwh', 'make2', { gap: 40 });
    skip('7:54');
    await S.cmd('python -m dqwatch.main checks', 'chk4', { gap: 50 });
    Caption.fixed('対象日 2026-11-14：10 件とも成功（件数は、同じ曜日の中央値と比べて +0%）');
    Issue.ok(termRows(/対象日 2026-11-14|成功 10/, 1000, 14), '11/14・成功 10');
    await readHold(4800);
    Issue.hide();
  });

  /* 4 — the cost by user (mistake 3) */
  scene('cost', async () => {
    Caption.step(4);
    skip('8:08');
    await Code.panel(false);
    await Code.openFile(COST, { top: 0 });
    Caption.set('クエリの費用：INFORMATION_SCHEMA.JOBS（このプロジェクトのジョブの履歴）から、利用者ごと・日ごとの課金バイト');
    await hoverLine('FROM `region-asia-northeast1`.INFORMATION_SCHEMA.JOBS', { ax: 0.45, hold: 2100 });
    await hoverLine('SUM(total_bytes_billed) AS bytes_billed', { ax: 0.4, hold: 1700 });
    await Code.openFile('dqwatch/cost.py', { top: 0 });
    Caption.set('確かめる日の分が、利用者ごとの上限（1 日 100 GiB）を超えたら通知する');
    await hoverLine('alerts.append(f"費用', { ax: 0.45, hold: 1900 });
    await Code.openFile(YAML);
    Caption.set('ダッシュボードは、データソースごとにサービスアカウントを分けてある（だから、ダッシュボードごとにわかる）');
    await hoverLine('limit_gib_per_day: 100', { ax: 0.4, hold: 1800 });
    await hoverLine('looker-promo@mihon-dwh-dev', { ax: 0.45, hold: 2000 });
    await panelUp();
    skip('8:10');
    caret();
    await S.cmd('python -m dqwatch.main cost', 'cost1', { gap: 50 });
    TT.print('webhook', lines('hook4'));
    Caption.set('上限を超えたのは 2 つ：販促ダッシュボード（680 GiB）と、日次の取り込み（126 GiB）');
    Issue.show(termRows(/✗ 上限を超えた/, 1180, 12), '2 件');
    await wait(4700);
    Issue.hide();
    Caption.issue('二重に数えた', '取り込みは 1 日 1 回のスクリプト（約 60 GiB）なのに 126 GiB。ジョブも 7 日で 35（1 日 5）');
    Issue.show(termRows(/etl-runner/, 1180, 12), '126 GiB・35 ジョブ？');
    await wait(5900);
    Issue.hide();

    skip('8:14');
    Caption.set('コンソールで、11/14 の取り込みのジョブを見る');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL);
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await runQuery('q1', C.queries.etl, [3]);
    Caption.issue('二重に数えた', '親のジョブ（SCRIPT）の 63.08 GiB は、子のジョブ 4 つの合計。両方を足すと 2 倍になる');
    Issue.show(resRows(0, 1), '親：子の合計');
    await wait(4300);
    Issue.hide();
    Issue.show(resRows(1, 5), '子のジョブ（parent_job_id）');
    await wait(4700);
    Issue.hide();

    skip('8:18');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(COST);
    Caption.set('親のスクリプトの行を除く（BigQuery のドキュメントも、費用を集計するときは SCRIPT を除くよう書いている）');
    await typeAfter('AND job_type = "QUERY"', F.typed.scriptOk, { kps: 14 });
    await Code.save();
    check(COST, F.want[COST], 'script');
    await panelUp();
    skip('8:21');
    await again('python -m dqwatch.main cost', Out('cost2'), { gap: 50 });
    TT.print('webhook', lines('hook5'));
    Caption.fixed('取り込みは 1 日 63 GiB（ジョブ 28）で上限の内。残ったのは販促ダッシュボードだけ');
    Issue.ok(termRows(/looker-promo|etl-runner/, 1180, 12), '取り込みは上限の内');
    await readHold(5400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(YAML);
    Caption.set('概算の $ は、設定の単価 × TiB。単価はロケーションと契約で違うので、請求の明細の値に合わせる');
    await hoverLine('usd_per_tib: 6.25', { ax: 0.4, hold: 2300 });
    await panelUp();
    await TT.pick('webhook');
    Caption.fixed('#data-alerts：直す前は 2 件、直したあとは 1 件（販促ダッシュボード）');
    Issue.ok(termRows(/費用 販促/, 1100, 14), '販促ダッシュボード');
    await readHold(4800);
    Issue.hide();
    await TT.pick('powershell');
    skip('8:24');
    Caption.set('Cloud Run ジョブと同じく、引数なしで動かす：チェック → 費用 → まとめて 1 回通知');
    await S.cmd('python -m dqwatch.main', 'all1', { gap: 50 });
    TT.print('webhook', lines('hook6'));
    Caption.fixed('チェックは 10 件とも成功、費用は販促ダッシュボードだけが上限を超えた → #data-alerts に 1 件');
    Issue.ok(termRows(/成功 10|✗ 上限を超えた|通知：/, 1180, 26), '毎朝 7:00 に届く内容');
    await readHold(5200);
    Issue.hide();
  });

  /* 5 — BigQuery */
  scene('bigquery', async () => {
    Caption.step(5);
    skip('8:28');
    await Win.switchTo('browser');
    await Con.click(BQ.node('ops').querySelector('.tw'));
    BQ.tree(tree(['ops']));
    await wait(300);
    await Con.click(BQ.node('ops.dq_results'));
    BQ.tree(tree(['ops'], 'ops.dq_results'));
    BQ.table('dq_results', tablePage('ops.dq_results', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'dq_results – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`ops.dq_results：チェックの結果（今朝の 5 回の実行で ${fmt(T('ops.dq_results').rows)} 行）`);
    await readHold(4400);
    await Con.click('[data-tt="詳細"]');
    BQ.tableTab('詳細');
    await wait(400);
    Caption.set('確かめた日（target_date）で分割：11/13 と 11/14 の 2 つ。あとから日付で絞って読むのが安い');
    Issue.ok(Con.rect('#gcDetPart'), 'target_date で分割');
    await readHold(5000);
    Issue.hide();
    await runQuery('q2', C.queries.results, [2, 3]);
    Caption.set('実行ごとの結果：7:38・7:43 は対象日が 11/13（直す前）。7:43 は 11/14 の分がないのに失敗 0');
    Issue.show(resRows(0, 2), '対象日 11/13');
    await wait(5000);
    Issue.hide();
    Caption.fixed('7:50 は取り込みを止めたテストで失敗 5（到着と件数）。7:54 と 8:24 は 10 件とも成功');
    Issue.ok(resRows(2, 5), '11/14 の分');
    await readHold(5400);
    Issue.hide();

    skip('8:31');
    await runQuery('q3', C.queries.promo, [1]);
    Caption.set('販促ダッシュボードのクエリ：Web のアクセスログ（raw_web.events）を、日付で絞らずに読んでいる（1 回 60 GiB 近く）');
    Issue.show(resRows(0, 5), '日付の絞り込みがない');
    await readHold(6400);
    Issue.hide();
    Caption.set('ダッシュボードの担当に連絡：データソースのクエリに期間のパラメータを入れ、event_date のパーティションで絞る');
    await readHold(5800);
    Caption.set('件数は同じ曜日の中央値・確かめる日は日本時間・費用は SCRIPT を除く。毎朝 7:00 に確かめて #data-alerts へ');
    await wait(8400);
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
      Con.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
