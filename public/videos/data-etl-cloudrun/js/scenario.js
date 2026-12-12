/*
 * Timeline: the daily data feed of a fictional household-goods chain (self-developed, fictional data) — ~8 minutes: the
 * design (Cloud Scheduler 5:30 → Cloud Run job → EC API + the carrier's S3 on AWS → BigQuery, a run log, alerts) → extract
 * and load (mistake 1: the page loop stops before the last page — 1,200 of 1,206 orders, caught by the count check) → run
 * again (mistake 2: the orders appended, a second run doubles them — fixed with a staging table and MERGE) → a failure
 * (mistake 3: the carrier's file is missing, the exception is logged but the job ends with code 0 and nobody is told —
 * fixed: recorded, notified to #data-alerts, exit code 1) → the container, the Cloud Run job and Cloud Scheduler.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-etl-cloudrun/.
 * The Google Cloud console is a reconstruction (shared/gcp/); the run, its JSON logs and ops.job_runs come from the runs.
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
  const GCP = window.GCP;
  const C = R.meta.console;
  const EC = 'etl/ec_api.py', LOAD = 'etl/load.py', MAIN = 'etl/main.py', MERGE = 'sql/merge_orders.sql';
  const VENV = '(.venv) PS C:\\dev\\mihon-etl> ';
  const RUN = 'python -m etl.main --date ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '最後のページ': { r: 'saigonope-ji', segs: ['最後の', 'ページ'] },
    '作業用のテーブルを毎回入れ替える': { r: 'sagyouyounote-buruwomaikaiirekaeru', segs: ['作業用の', 'テーブルを', '毎回', '入れ替える'] },
    '受注番号で突き合わせて更新・追加（何度実行しても同じ）': { r: 'juchuubangoudetsukiawasetekoushin/tsuika(nandojikkoushitemoonaji)', segs: ['受注番号で', '突き合わせて', '更新', '・', '追加', '（何度', '実行しても', '同じ）'] },
    '受注番号で突き合わせ、新しい更新だけを反映し、ない受注は追加する（再実行しても二重にならない）': { r: 'juchuubangoudetsukiawase,atarashiikoushindakewohanneishi,naijuchuuhatsuikasuru(saijikkoushitemonijuuninaranai)', segs: ['受注番号で', '突き合わせ、', '新しい', '更新だけを', '反映し、', 'ない', '受注は', '追加する', '（再実行しても', '二重に', 'ならない）'] },
    '取り込みに失敗しました': { r: 'torikominishippaishimashita', segs: ['取り込みに', '失敗しました'] },
    '失敗で終わる（': { r: 'shippaideowaru(', segs: ['失敗で', '終わる（'] },
    'が記録して再試行する）': { r: 'gakirokushitesaishikousuru)', segs: ['が', '記録して', '再試行する）'] },
  };
  S.init({ JA });
  const { skip, hoverLine, retype, hole, termRows, termRange, termScroll, again, check, plain } = S;

  /** a server started in a terminal of its own */
  async function server(name, cmd, key) {
    await TT.add(name, VENV);
    await Term.run(cmd, Out(key), { noPrompt: true, gap: 40 });
    TT.serving(true);
  }
  const lines = (key) => Out(key).filter((l) => l.trim() !== '');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空の生活雑貨チェーン）の日次のデータ連携。Cloud Run ジョブを Cloud Scheduler が毎朝 5:30 に起動');
    await hoverLine('毎朝 5:30（日本時間）に Cloud Scheduler が Cloud Run ジョブ', { ax: 0.45, hold: 1600 });
    Caption.set('前日に更新された受注は EC 基盤の API から、配送状況は物流会社が置く AWS の S3 から取り込んで BigQuery へ');
    await hoverLine('前日（日本時間）に更新された受注を EC 基盤の API から', { ax: 0.45, hold: 1500 });
    await hoverLine('実行ごとに `ops.job_runs` に 1 行', { ax: 0.45, hold: 1500 });
    await Code.openFile('docs/design.md', { top: 0 });
    Caption.set('決まり：何度実行しても同じ結果（冪等）・失敗は失敗として終わる・API の件数と取得件数を突き合わせる');
    await hoverLine('**再実行しても同じ結果**（冪等）', { ax: 0.45, hold: 1500 });
    await hoverLine('**失敗は失敗として終わる**', { ax: 0.45, hold: 1500 });
    await hoverLine('API の件数（`total`）と取得した件数が合わなければ失敗にする', { ax: 0.45, hold: 1300 });
    Caption.set('コンテナの時刻は UTC。「前日」はいつも日本時間で数える。秘密の値は Secret Manager から');
    await hoverLine('コンテナの時刻は UTC。「前日」は日本時間で数える', { ax: 0.45, hold: 1400 });
    await hoverLine('BigQuery のジョブの実行（プロジェクト）', { ax: 0.45, hold: 1300 });
    await Code.openFile('etl/config.py', { top: 0 });
    Caption.set('設定は環境変数（Cloud Run ジョブではシークレットから）。ローカルは .env（モックの API・S3 は moto・Webhook の受け口）');
    await hoverLine('JST = ZoneInfo("Asia/Tokyo")', { ax: 0.4, hold: 1300 });
    await hoverLine('S3_ENDPOINT = os.environ.get("S3_ENDPOINT") or None', { ax: 0.45, hold: 1300 });
    await hoverLine('EXECUTION = os.environ.get("CLOUD_RUN_EXECUTION", "local")', { ax: 0.45, hold: 1300 });
    await Code.openFile('etl/runlog.py', { top: 0 });
    Caption.set('実行の記録：開始で 1 行（RUNNING）、終わりに状態・件数・失敗の理由を書く。通知は Slack の Incoming Webhook');
    await hoverLine('def start_run(wh, job: str, day: dt.date)', { ax: 0.4, hold: 1300 });
    await hoverLine('def finish_run(wh, run: dict, status: str', { ax: 0.4, hold: 1200 });
    await hoverLine('def notify(run: dict, error: Exception)', { ax: 0.4, hold: 1300 });
    await Code.openFile('etl/warehouse.py', { top: 0 });
    Caption.set('書き込み口：ローカルの検証では bq_local（BigQuery の SQL を DuckDB で）、本番は BigQuery のクライアント');
    await hoverLine('class LocalWarehouse:', { ax: 0.35, hold: 1200 });
    await hoverLine('class BigQueryWarehouse:', { ax: 0.35, hold: 1300 });
  });

  /* 2 — extract and load (mistake 1) */
  scene('extract', async () => {
    Caption.step(2);
    skip('7:05');
    await Code.openFile(EC, { top: 0 });
    Caption.set('EC 基盤の受注 API：その日に更新された受注を 1 ページ 100 件ずつ、next_cursor で次のページへ');
    await hoverLine('"updated_from": start.isoformat(),', { ax: 0.45, hold: 1200 });
    await hole(F.typed.loop, { kps: 18 });
    check(EC, F.want[EC][0], 'loop0');
    Caption.set('最後に、API の件数（total）と取得した件数を突き合わせる');
    await hoverLine('if len(orders) != page["total"]:', { ax: 0.4, hold: 1400 });
    await Code.openFile('etl/carrier_s3.py', { top: 0 });
    Caption.set('物流会社の S3（AWS）：boto3 で status/<日付>.csv を読む。ローカルは moto（S3 のモック）');
    await hoverLine('obj = s3.get_object(Bucket=CARRIER_BUCKET', { ax: 0.45, hold: 1400 });
    await Code.openFile('devtools/mock_ec_api.py', { top: 0 });
    Caption.set('開発用の API のモック：架空の受注を日ごとに作り、本物と同じく 100 件ずつ・total と next_cursor を返す');
    await hoverLine('self._send(200, {"orders": page, "total": len(rows), "next_cursor": nxt})', { ax: 0.5, hold: 1500 });
    await Code.openFile(MAIN, { top: 0 });
    Caption.set('本体：実行を記録 → 受注 → 配送状況 → 成功を記録。失敗したら記録する');
    await hoverLine('run = start_run(wh, "mihon-etl-daily", day)', { ax: 0.45, hold: 1200 });
    await hoverLine('except Exception as e:', { ax: 0.35, hold: 1200 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('ec-api');
    skip('7:08');
    Caption.set('開発用のモックを起動：EC 基盤の API（4791）・S3（moto・4792）・Slack の Webhook の受け口（4793）');
    await Term.run('python devtools/mock_ec_api.py', Out('apiStart'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await server('s3', 'moto_server -p 4792', 's3Start');
    await server('webhook', 'python devtools/mock_webhook.py', 'hookStart');
    await TT.add('powershell', VENV);
    await Code.panel(false);
    await Code.openFile('devtools/seed_s3.py', { top: 0 });
    Caption.set('物流会社の CSV（status/<日付>.csv）をモックの S3 に置く開発用のスクリプト');
    await hoverLine('s3.put_object(Bucket=CARRIER_BUCKET, Key=key', { ax: 0.45, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('7:09');
    await S.cmd('python -m devtools.seed_s3 --put 2026-11-03', 'seed1');
    await S.cmd('python tools/bq_local.py apply sql/ddl/00_tables.sql', 'ddl1');
    skip('7:16');
    Caption.set('11/3 の分を取り込んでみる');
    await S.cmd(RUN + '2026-11-03', 'run1', { gap: 80 });
    TT.print('ec-api', lines('apiRun1'));
    Caption.issue('最後のページ', '件数が合わない：取得 1,200 件・API の件数 1,206 件。13 ページ目（6 件）が入っていない');
    Issue.show(termRows(/件数が合わない/, 1100, 4), '1,200 / 1,206 件');
    await wait(2800);
    Issue.hide();
    await TT.pick('ec-api');
    Caption.issue('最後のページ', 'API には 13 回とも取りに行っている：最後のページを取った後、足す前にループを抜けていた');
    Issue.show(termRows(/cursor=1200/, 900, 3), '13 ページ目は取得したが足していない');
    await wait(3200);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(EC);
    Caption.set('取ったページは必ず足してから、最後のページ（next_cursor がない）ならやめる');
    await retype('page = _get("/v1/orders", params)', '        page = _get("/v1/orders", params)', F.typed.loopOk, { kps: 14 });
    await Code.save();
    check(EC, F.want[EC][1], 'loop1');
    await Code.panel(true, { tall: true });
    skip('7:20');
    await again(RUN + '2026-11-03', Out('run2'), { gap: 70 });
    Caption.fixed('受注 1,206 件（13 ページ）・配送状況 655 件を取り込めた');
    Issue.ok(termRows(/受注：1206 件|配送状況：/, 900, 6), '1,206 件・655 件');
    await readHold(2800);
    Issue.hide();
    skip('7:21');
    await S.cmd('python tools/bq_local.py tables', 'tables1');
    Caption.set('raw_ec.orders に受注、raw_carrier.shipments に配送状況、ops.job_runs に実行の記録（失敗した 1 回目も）');
    await readHold(3200);
  });

  /* 3 — run again (mistake 2) */
  scene('rerun', async () => {
    Caption.step(3);
    skip('7:30');
    Caption.set('Cloud Run ジョブは失敗すると再試行し、取り直しで手で実行することもある：同じ日をもう一度');
    await again(RUN + '2026-11-03', Out('run3'), { gap: 70 });
    await S.cmd("python tools/bq_local.py query -e 'SELECT COUNT(*) AS n, COUNT(DISTINCT order_id) AS orders FROM `mihon-dwh-dev.raw_ec.orders`'", 'dup1');
    Caption.issue('二重の取り込み', '受注は 1,206 件なのに 2,412 行：2 回目の実行で全部もう一度追加された');
    Issue.show(termRows(/2412 \|/, 900, 4), '2,412 行・受注 1,206 件');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(LOAD, { top: 0 });
    Caption.issue('二重の取り込み', 'raw_ec.orders に追加しているだけ（受注は更新もされるので、日付で入れ替えることもできない）');
    await hoverLine('wh.insert("raw_ec.orders", ORDER_COLS, rows)', { ax: 0.45, hold: 2200 });
    skip('7:35');
    Caption.set('作業用のテーブル（orders_stage）に入れ替えてから、受注番号で MERGE する');
    await Code.newFile(MERGE);
    await Code.type(S.code(F.typed.merge), { kps: 15 });
    await Code.save({ status: 'U' });
    check(MERGE, F.want[MERGE], 'merge');
    Caption.set('同じ受注番号は新しい更新だけを反映し、ない受注は追加。何度実行しても同じ結果');
    await hoverLine('WHEN MATCHED AND s.updated_at > t.updated_at THEN', { ax: 0.45, hold: 1500 });
    await Code.openFile(LOAD);
    await retype('wh.insert("raw_ec.orders", ORDER_COLS, rows)', 'wh.insert("raw_ec.orders", ORDER_COLS, rows)', F.typed.loadOk, { kps: 15 });
    await S.typeAfter('SHIP_COLS = [', F.typed.mergeConst, { kps: 24 });
    await S.typeAfter('import datetime as dt', ['from pathlib import Path'], { kps: 20 });
    await Code.save();
    check(LOAD, F.want[LOAD], 'load');
    await Code.panel(true, { tall: true });
    skip('7:40');
    Caption.set('重なった行を消してから、同じ日を 2 回続けて取り込む');
    await S.cmd("python tools/bq_local.py query -e 'TRUNCATE TABLE `mihon-dwh-dev.raw_ec.orders`'", 'trunc');
    skip('7:41');
    await S.cmd(RUN + '2026-11-03', 'run4', { gap: 60 });
    await again(RUN + '2026-11-03', Out('run5'), { gap: 60 });
    skip('7:42');
    await S.cmd("python tools/bq_local.py query -e 'SELECT COUNT(*) AS n, COUNT(DISTINCT order_id) AS orders FROM `mihon-dwh-dev.raw_ec.orders`'", 'dup2');
    Caption.fixed('2 回実行しても 1,206 行・受注 1,206 件');
    Issue.ok(termRows(/1206 \|/, 900, 4), '1,206 行');
    await readHold(2400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('tests/test_daily.py', { top: 0 });
    Caption.set('テスト：再実行（Cloud Run の再試行・手での取り直し）しても行数と受注の件数が同じ');
    await hoverLine('def test_rerun_does_not_duplicate', { ax: 0.4, hold: 1300 });
    await hoverLine('assert (n, uniq) == (TOTAL, TOTAL)', { ax: 0.4, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('7:43');
    await S.cmd('pytest tests/test_daily.py -k "pages or rerun"', 'test1', { gap: 40 });
    Issue.ok(termRows(/2 passed/, 900, 4), '全ページ・再実行のテスト');
    await readHold(2200);
    Issue.hide();
  });

  /* 4 — a failure (mistake 3) */
  scene('failure', async () => {
    Caption.step(4);
    skip('7:50');
    Term.render('<span class="caret"></span>');
    Caption.set('11/2 の分を取り直す（物流会社の CSV がまだ S3 にない日）');
    await S.cmd(RUN + '2026-11-02', 'run6', { gap: 80 });
    await S.cmd('$LASTEXITCODE', 'code6', { gap: 20 });
    Caption.issue('成功のふり', 'S3 にファイルがない（NoSuchKey）のに終了コード 0：Cloud Run には「成功」と記録され、誰にも知らされない');
    Issue.show(termRows(/NoSuchKey|^0$/, 1100, 5), 'エラーなのに終了コード 0');
    await wait(3200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('.env', { top: 0 });
    Caption.issue('成功のふり', '失敗の通知は .env の Webhook（ローカルは受け口のモック、本番は Slack の #data-alerts）に送るはず');
    await hoverLine('WEBHOOK_URL=http://127.0.0.1:4793/hooks/data-alerts', { ax: 0.5, hold: 1800 });
    await Code.panel(true, { tall: true });
    await TT.pick('webhook');
    Caption.issue('成功のふり', '#data-alerts への通知も届いていない');
    Issue.show(termRows(/受け口/, 900, 2), '通知なし');
    await wait(2200);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile('tests/test_daily.py', { top: 0 });
    Caption.set('失敗のテストを足しておいた：S3 にファイルがない日は終了コード 1・FAILED の記録・通知が 1 件');
    await hoverLine('def test_failure_exits_1_and_notifies', { ax: 0.4, hold: 1400 });
    await hoverLine('assert main(["--date", str(DAY)]) == 1', { ax: 0.4, hold: 1200 });
    await hoverLine('assert len(hook) == 1 and "NoSuchKey" in hook[0]["text"]', { ax: 0.45, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('7:51');
    await S.cmd('pytest tests/test_daily.py', 'test2', { gap: 30 });
    Issue.show(termRows(/1 failed/, 900, 3), '失敗のテスト');
    await wait(1200);
    Issue.hide();
    await termScroll(/assert 0 == 1/);
    Issue.show(termRows(/assert 0 == 1/, 900, 40), 'main() が 0 を返した');
    await wait(2400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(MAIN);
    Caption.issue('成功のふり', '例外をログに書いて記録したあと、return 0。通知の関数（notify）は呼んでいない');
    await hoverLine('return 0', { ax: 0.2, hold: 1800 });
    Caption.set('記録して、#data-alerts に通知し、終了コード 1 で終わる（Cloud Run は失敗として記録して再試行する）');
    await retype('except Exception as e:', 'return 0', F.typed.excOk, { kps: 15 });
    await Code.overwrite('from .runlog import finish_run, start_run', 'from .runlog import finish_run, notify, start_run', { kps: 18 });
    await Code.save();
    check(MAIN, F.want[MAIN], 'main');
    await Code.panel(true, { tall: true });
    skip('7:58');
    Term.render('<span class="caret"></span>');
    await S.cmd(RUN + '2026-11-02', 'run7', { gap: 40 });
    await S.cmd('$LASTEXITCODE', 'code7', { gap: 20 });
    TT.print('webhook', lines('hook7'));
    Caption.fixed('失敗として終わる：スタックトレースを残し、ops.job_runs に FAILED、通知を送って終了コード 1');
    Issue.ok(termRows(/通知：|^1$/, 900, 6), '通知・終了コード 1');
    await readHold(2400);
    Issue.hide();
    await TT.pick('webhook');
    Issue.ok(termRows(/#data-alerts|NoSuchKey|rotating_light/, 1100, 5), '#data-alerts に届いた');
    await readHold(2600);
    Issue.hide();
    await TT.pick('powershell');
    skip('7:59');
    await S.cmd("python tools/bq_local.py query -e 'SELECT target_date, status, orders, shipments, error FROM `mihon-dwh-dev.ops.job_runs` ORDER BY started_at'", 'runs1');
    Caption.set('実行の記録：失敗の理由も 1 行ずつ残る（11/2 は FAILED と NoSuchKey）');
    Issue.show(termRows(/FAILED/, 900, 4), 'FAILED と理由');
    await readHold(3000);
    Issue.hide();
    skip('8:02');
    Caption.set('物流会社が CSV を置いたら（6 時ごろ）、もう一度');
    await S.cmd('python -m devtools.seed_s3 --put 2026-11-02', 'seed2');
    await S.cmd(RUN + '2026-11-02', 'run8', { gap: 60 });
    skip('8:04');
    await S.cmd('pytest', 'test3', { gap: 40 });
    Caption.fixed('3 件とも合格：全ページ・再実行しても二重にならない・失敗は終了コード 1 と通知');
    Issue.ok(termRows(/3 passed/, 900, 4), 'すべて合格');
    await readHold(2600);
    Issue.hide();
  });

  /* 5 — the container, the Cloud Run job and Cloud Scheduler */
  scene('deploy', async () => {
    Caption.step(5);
    skip('8:10');
    await Code.panel(false);
    await Code.openFile('etl/logs.py', { top: 0 });
    Caption.set('Cloud Run の上（CLOUD_RUN_JOB がある）ではログを 1 行 1 件の JSON に。Cloud Logging が重要度を読み取れる');
    await hoverLine('return json.dumps(d, ensure_ascii=False)', { ax: 0.45, hold: 1500 });
    await Code.openFile('Dockerfile', { top: 0 });
    Caption.set('コンテナ：python:3.12-slim に etl と sql だけ。起動すると前日（日本時間）の分を取り込む');
    await hoverLine('CMD ["python", "-m", "etl.main"]', { ax: 0.4, hold: 1300 });
    await Code.openFile('deploy/job.yaml', { top: 0 });
    Caption.set('Cloud Run ジョブ：タスク 1・失敗したら 1 回だけ再試行・15 分。トークンと Webhook の URL は Secret Manager から');
    await hoverLine('maxRetries: 1', { ax: 0.35, hold: 1300 });
    await hoverLine('serviceAccountName: etl-runner@', { ax: 0.45, hold: 1200 });
    await hoverLine('secretKeyRef: { name: slack-data-alerts, key: latest }', { ax: 0.5, hold: 1300 });
    await Code.openFile('deploy/deploy.ps1', { top: 0 });
    Caption.set('Cloud Scheduler は時刻の帯を必ず指定（省くと UTC の 5:30 = 日本時間の 14:30 に動く）');
    await hoverLine('--schedule "30 5 * * *" --time-zone "Asia/Tokyo"', { ax: 0.5, hold: 1700 });
    Caption.set('Scheduler はジョブの実行 API（jobs/…:run）を、起動専用のサービスアカウントで呼ぶ');
    await hoverLine('--oauth-service-account-email', { ax: 0.5, hold: 1500 });

    skip('8:16');
    await Win.switchTo('browser');
    const URL = 'console.cloud.google.com/run/jobs?project=mihon-dwh-dev';
    await Browser.typeUrl(URL);
    Caption.set('Cloud Run ジョブ（画面は再現。実行とログは、ジョブと同じ環境変数で実際に動かしたもの）');
    await Con.go('ジョブ – Cloud Run – mihon-dwh-dev – Google Cloud コンソール', URL, () => GCP.run.jobs({ jobs: [{ name: 'mihon-etl-daily', region: 'asia-northeast1', last: true, lastText: '2026/11/04 8:16', by: 'dev@example.invalid', label: 'team: data' }] }), { ms: 900 });
    await Con.click('[data-job="mihon-etl-daily"]');
    const sec = Math.max(1, Math.round(C.ms / 1000));
    const job = { name: 'mihon-etl-daily', region: 'asia-northeast1', retries: 1, executions: [{ id: 'mihon-etl-daily-6q8vz', created: '2026/11/04 8:16:02', tasks: '1/1 個のタスクが完了', ok: true, duration: `${sec} 秒`, by: 'dev@example.invalid' }] };
    await Con.go('mihon-etl-daily – Cloud Run – Google Cloud コンソール', 'console.cloud.google.com/run/jobs/details/asia-northeast1/mihon-etl-daily/executions?project=mihon-dwh-dev', () => GCP.run.job({ ...job, tab: '履歴' }));
    Caption.set('手で 1 回実行（11/3 の分）：1/1 タスク完了');
    Issue.ok(Con.rect('#gcExec tbody tr'), '成功');
    await wait(2600);
    Issue.hide();
    await Con.click(GCP.$('.gc-tabs span[data-tab="ログ"]'));
    const t0 = 8 * 3600 + 16 * 60 + 5;
    GCP.run.job({ ...job, tab: 'ログ', logs: C.logs.map((l, i) => ({ sev: l.severity, msg: l.message, t: `2026-11-04 ${['08', String(16).padStart(2, '0'), String(5 + Math.round((sec * i) / C.logs.length)).padStart(2, '0')].join(':')}.${String(120 + i * 87).padStart(3, '0')}` })) });
    Caption.set('ログ：Cloud Run では 1 行 1 件の JSON で出すので、Cloud Logging が重要度（severity）を読む');
    await wait(3400);
    await Con.click(GCP.$('.gc-tabs span[data-tab="YAML"]'));
    GCP.run.job({ ...job, tab: 'YAML', yaml: F.files['deploy/job.yaml'] });
    Caption.set('YAML：deploy/job.yaml と同じ（再試行 1 回・サービスアカウント・シークレット）');
    await wait(3200);
    skip('8:20');
    const SURL = 'console.cloud.google.com/cloudscheduler?project=mihon-dwh-dev';
    await Browser.typeUrl(SURL);
    await Con.go('Cloud Scheduler – mihon-dwh-dev – Google Cloud コンソール', SURL, () => GCP.scheduler.list({ jobs: [{ name: 'mihon-etl-daily-0530', region: 'asia-northeast1', on: true, freq: '30 5 * * *', tz: 'Asia/Tokyo', target: 'HTTP', last: '—', lastOk: null, next: '2026/11/05 5:30:00' }] }), { ms: 800 });
    Caption.set('Cloud Scheduler：毎日 5:30（Asia/Tokyo）。次回は 11/5 の 5:30');
    Issue.ok(Con.rect(() => [GCP.$('[data-freq]'), GCP.$('[data-next]')]), '5:30（日本時間）');
    await readHold(3000);
    Issue.hide();
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await S.cmd("python tools/bq_local.py query -e 'SELECT execution, target_date, status, orders, shipments FROM `mihon-dwh-dev.ops.job_runs` ORDER BY started_at'", 'runs2');
    Caption.set('毎朝 5:30 に前日の分を取り込み、何度実行しても同じ結果。失敗は記録して #data-alerts に知らせる');
    Issue.ok(termRows(/mihon-etl-daily-6q8vz/, 900, 6), 'Cloud Run の実行も記録');
    await wait(6000);
    Issue.hide();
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
      const add = Code.addFile.bind(Code);
      Code.addFile = (p, t, o = {}) => add(p, t, /\.py$/.test(p) ? { indent: '    ', ...o } : o);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Con.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
