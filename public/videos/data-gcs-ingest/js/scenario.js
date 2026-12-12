/*
 * Timeline: the event-driven load of the suppliers' files for a fictional household-goods chain (self-developed, fictional
 * data) — ~8 minutes: the design (a CSV in gs://mihon-supplier-inbox → Eventarc → the Cloud Run function ingest-asn →
 * BigQuery; the schema in sources.yaml) → bad rows (mistake 1: parse() lets check_row's ValueError out — one bad row fails
 * the whole file with a 500 and Eventarc sends it again and again; the bad rows go to the quarantine, the rest are loaded;
 * the dates Excel writes are accepted and the quarantine reprocessed) → the encoding (mistake 2: supplier B sends
 * Shift_JIS, the file is quarantined as a whole — the encoding per supplier, the file reprocessed) → the same event twice
 * (mistake 3: a second delivery loads the file twice — write() replaces the file's rows) → BigQuery (a reconstruction of
 * the console; the tables and the queries come from the runs).
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-gcs-ingest/.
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
  const PARSE = 'ingest/parse.py', LOAD = 'ingest/load.py', YAML = 'sources.yaml';
  const A15 = 'samples/sup-a/asn_20261115.csv', B15 = 'samples/sup-b/asn_20261115.csv';
  const VENV = '(.venv) PS C:\\dev\\mihon-supplier-ingest> ';
  const SERVE = 'functions-framework --target on_finalize --signature-type cloudevent --host 127.0.0.1';
  const UP = (f) => `python -m devtools.gcs_local upload samples/${f}`;
  const BYFILE = 'python tools/bq_local.py query sql/check/by_file.sql';
  const QUAR = 'python tools/bq_local.py query sql/check/quarantine.sql';
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';

  /* every non-ASCII run typed in the editor → its romaji and IME segments */
  const JA = {
    '行目は見出し': { r: 'gyoumehamidashi', segs: ['行目は', '見出し'] },
    'で保存すると': { r: 'dehozonsuruto', segs: ['で', '保存すると'] },
    'になる': { r: 'ninaru', segs: ['になる'] },
    '基幹システムの出力のまま': { r: 'kikanshisutemunoshutsuryokunomama', segs: ['基幹', 'システムの', '出力の', 'まま'] },
    '（': { r: '(', segs: ['（'] },
    'の': { r: 'no', segs: ['の'] },
    '）': { r: ')', segs: ['）'] },
    '同じファイル（世代）の行を消してから入れる：同じイベントが何回届いても、結果は同じ': { r: 'onajifairu(sedai)nogyouwokeshitekaraireru:onajiibentoganankaitodoitemo,kekkahaonaji', segs: ['同じ', 'ファイル', '（', '世代', '）', 'の', '行を', '消してから', '入れる', '：', '同じ', 'イベントが', '何回', '届いても', '、', '結果は', '同じ'] },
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
  /** a command in the PowerShell tab; the function's log goes to its own tab */
  async function send(cmd, key, srv, o = {}) {
    await S.cmd(cmd, key, { gap: 50, ...o });
    if (srv) TT.print('functions', lines(srv));
  }
  /** Ctrl+C in the function's tab, ↑ Enter: the function with the new code */
  async function restart(key, hhmm) {
    await TT.pick('functions');
    Caption.set('関数を起動し直す（Ctrl+C → ↑ Enter）');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    caret();
    await wait(500);
    skip(hhmm);
    await again(SERVE, Out(key), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await wait(900);
    await TT.pick('powershell');
  }
  /** types lines after the first line containing `needle` below the line containing `below` */
  async function typeBelow(below, needle, typed, o = {}) {
    const p = Code.find(needle, Code.find(below).line);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(S.code(typed, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
  }

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  const DATASETS = ['ops', 'raw_supplier'];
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
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', '2026/11/15 19:15:20 UTC+9'], ['最終更新日時', '2026/11/15 20:13:20 UTC+9'], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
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
    Caption.set('自主開発：みほん生活館（架空）に、取引先が納品予定（ASN）の CSV を送ってくる。届いたら、その場で取り込む');
    await hoverLine('取引先は `gs://mihon-supplier-inbox/<取引先>/` に CSV を置く', { ax: 0.4, hold: 2200 });
    Caption.set('Cloud Storage にファイルが置かれると、Eventarc が Cloud Run 関数 ingest-asn を呼ぶ（イベント駆動）');
    await hoverLine('置かれると Eventarc', { ax: 0.45, hold: 2300 });
    Caption.set('列や型をスキーマと照らし、正しい行は raw_supplier.asn、不正な行は隔離用の raw_supplier.quarantine へ');
    await hoverLine('列や型を `sources.yaml` のスキーマと照らし', { ax: 0.45, hold: 2400 });
    Caption.set('原因を直したら、隔離した行を再処理で取り込み直す');
    await hoverLine('原因を直したら `python -m ingest.reprocess', { ax: 0.4, hold: 1900 });
    Caption.set('関数が 2xx を返さないと、Eventarc は時間をおいて同じイベントを送り直す（最大 24 時間）');
    await hoverLine('関数が 2xx を返さないと', { ax: 0.45, hold: 2300 });
    Caption.set('デプロイは Cloud Run 関数と Eventarc のトリガー。この動画ではローカルで動かして確かめる');
    await hoverLine('gcloud eventarc triggers create ingest-asn-finalized', { ax: 0.4, hold: 2100 });

    await Code.openFile(YAML, { top: 0 });
    Caption.set('sources.yaml：取引先はバケットのフォルダーで分ける。取引先 B（タオル・寝具）は今日（11/15）から');
    await hoverLine('sup-a:', { ax: 0.3, hold: 1700 });
    await hoverLine('sup-b:', { ax: 0.3, hold: 1700 });
    Caption.set('スキーマ：見出し・列・型・必須・形式（取引先と決めた仕様書のとおり）');
    await hoverLine("header: JANコード, type: STRING, required: true, pattern: '\\d{13}'", { ax: 0.45, hold: 2000 });
    await hoverLine('header: 納品予定日, type: DATE', { ax: 0.45, hold: 1700 });

    await Code.openFile('main.py', { top: 0 });
    Caption.set('main.py：CloudEvent を受ける関数。data は置かれたファイルのバケット・名前・世代（generation）');
    await hoverLine('@functions_framework.cloud_event', { ax: 0.35, hold: 1800 });
    await hoverLine('ingest_object(d["bucket"], d["name"]', { ax: 0.45, hold: 1800 });
    await Code.openFile(LOAD, { top: 0 });
    Caption.set('世代を指定して読む：同じ名前で置き直されても、イベントが届いたときのファイル');
    await hoverLine('data = storage.read(bucket, name, generation)', { ax: 0.45, hold: 2000 });
    Caption.set('ファイル全体が読めない（文字コード・見出し）ときは、ファイルごと隔離する（行番号 0）');
    await hoverLine('except FileError as e:', { ax: 0.4, hold: 2000 });
    Caption.set('1 回の処理ごとに ops.ingest_log に記録');
    await hoverLine('wh.insert(LOG, LOG_COLS', { ax: 0.4, hold: 1600 });

    await Code.openFile(PARSE, { top: 0 });
    Caption.set('parse.py：1 行を照らす check_row。必須・型・形式が合わなければ ValueError（どの列の、どの値か）');
    await hoverLine('def check_row(schema', { ax: 0.35, hold: 1900 });
    await hoverLine('raise ValueError(f"{col[\'header\']}：{text!r} が', { ax: 0.5, hold: 1700 });
    Caption.set('parse の最後：1 行ずつ照らして、正しい行（good）と不正な行（bad）に分ける');
    await S.hole(F.typed.loop, { kps: 14 });
    check(PARSE, F.want[PARSE][0], 'loop');

    await Code.openFile('sql/ddl/raw_supplier.sql', { top: 0 });
    Caption.set('取り込み先は納品予定日で分割。_file（gs://…#世代）と _row で、どのファイルの何行目かわかる');
    await hoverLine('_file STRING NOT NULL,', { ax: 0.4, hold: 1900 });
    await hoverLine('PARTITION BY delivery_date', { ax: 0.35, hold: 1600 });
    Caption.set('隔離用のテーブル：理由と元の値。再処理で取り込んだら resolved_at');
    await hoverLine('reason STRING NOT NULL,', { ax: 0.35, hold: 1600 });
    await hoverLine('resolved_at TIMESTAMP', { ax: 0.4, hold: 1700 });

    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('functions');
    skip('19:14');
    Caption.set('Cloud Run 関数のローカルのサーバー（functions-framework）を、別のターミナルで起動');
    await Term.run(SERVE, Out('srvStart'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(2400);
    await TT.add('powershell', VENV);
    skip('19:15');
    Caption.set('取り込み先・隔離・記録のテーブルを作る（BigQuery の代わりに、ローカルの bq_local）');
    await S.cmd('python tools/bq_local.py apply sql/ddl/*.sql', 'ddl1', { gap: 40 });
    await readHold(2400);
    skip('19:16');
    Caption.set('Cloud Storage と Eventarc の代わり（devtools/gcs_local.py）：data/gcs に置いて、関数に CloudEvent を送る');
    await send(UP('sup-a/asn_20261114.csv'), 'up1', 'srv1');
    await readHold(3000);
    await TT.pick('functions');
    Caption.fixed('関数のログ：取引先 A の 11/14 のファイルを、120 行取り込んだ（隔離 0）');
    Issue.ok(termRows(/取り込み 120 行/, 1100, 3), '200');
    await readHold(3400);
    Issue.hide();
    await TT.pick('powershell');
    skip('19:17');
    await S.cmd(BYFILE, 'byfile1', { gap: 40 });
    Caption.set('ファイルごとの行数（ファイル名の # のあとは世代）');
    await readHold(3200);
  });

  /* 2 — a bad row (mistake 1) */
  scene('rows', async () => {
    Caption.step(2);
    skip('19:24');
    caret();
    Caption.set('19:24、取引先 A の 11/15 のファイル（118 行）が届いた');
    await send(UP('sup-a/asn_20261115.csv'), 'up2', 'srv2');
    Caption.issue('1 行で全部', '関数が 500 を返した');
    Issue.show(termRows(/→ 500/, 900, 4), '500');
    await wait(3200);
    Issue.hide();
    await TT.pick('functions');
    Caption.issue('1 行で全部', '2026/11/18 の行の ValueError が、そのまま関数の外へ。118 行が 1 行も入らない');
    Issue.show(termRows(/ValueError: |check_row\(schema, row\)/, 1100, 8), "'2026/11/18'");
    await wait(6200);
    Issue.hide();
    await TT.pick('powershell');
    skip('19:27');
    Caption.set('Eventarc は時間をおいて、同じイベントを送り直す（ここでは retry で）');
    await send('python -m devtools.gcs_local retry', 'retry1', 'srv3');
    Caption.issue('1 行で全部', '再送も同じ失敗。直すまで最大 24 時間送り続け、そのあいだ、ほかの行も入らない');
    Issue.show(termRows(/→ 500/, 900, 4), 'また 500');
    await wait(5200);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(A15, { top: 25 });
    Caption.set('ファイルを見ると、3 行だけ形が違う：担当者が Excel で直して保存した行');
    await hoverLine('2026/11/18,S002', { ax: 0.35, hold: 2200 });
    await hoverLine('2026/11/18,S012', { ax: 0.35, hold: 1600 });
    Caption.set('102 行目は JAN コードが 2.11E+12（Excel の指数の表示のまま保存され、元の数字が消えている）');
    await hoverLine('2.11E+12', { ax: 0.25, hold: 2600 });

    await Code.openFile(PARSE);
    Caption.issue('1 行で全部', '不正な行は bad に入れるつもりが、check_row の例外を受けていなかった');
    await hoverLine('good.append({**check_row(schema, row)', { ax: 0.4, hold: 3000 });
    Caption.set('行ごとに受ける：不正な行は bad へ（行番号・理由・元の値）。残りの行は取り込む');
    await retype('good.append({**check_row(schema, row)', 'good.append({**check_row(schema, row)', F.typed.loopOk, { kps: 14 });
    await Code.save();
    check(PARSE, F.want[PARSE][1], 'loop-fix');
    await panelUp();
    await restart('srvRestart1', '19:31');
    skip('19:32');
    Caption.set('止まっていたイベントの、次の再送');
    await send('python -m devtools.gcs_local retry', 'retry2', 'srv4');
    await TT.pick('functions');
    Caption.fixed('200：115 行を取り込み、3 行を隔離');
    Issue.ok(termRows(/取り込み 115 行/, 1100, 3), '115 行・隔離 3');
    await readHold(3800);
    Issue.hide();
    await TT.pick('powershell');
    skip('19:33');
    await S.cmd(QUAR, 'quar1', { gap: 40 });
    Caption.set('隔離した行と理由：37・81 行目は日付の書き方、102 行目は JAN が指数の表示');
    Issue.show(termRows(/\| +(37|81|102) \|/, 1000, 8), '3 行');
    await readHold(5200);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(PARSE);
    Caption.set('2026/11/18 は、日付として間違いなく読める（Excel で保存すると / になる）。受け付けて、再処理する');
    await retype('return dt.date.fromisoformat(text)', 'return dt.date.fromisoformat(text)', F.typed.dateOk, { kps: 14 });
    await Code.save();
    check(PARSE, F.want[PARSE][2], 'date');
    await panelUp();
    await restart('srvRestart2', '19:38');
    skip('19:39');
    Caption.set('隔離した行の再処理：いまのスキーマで照らし直して、通った行だけ取り込む');
    await S.cmd('python -m ingest.reprocess sup-a/asn_20261115.csv', 'rep1', { gap: 50 });
    Caption.fixed('37・81 行目は取り込み、102 行目は隔離のまま');
    Issue.ok(termRows(/✓|✗|取り込み 2 行/, 1000, 6), '2 行を取り込み');
    await readHold(4600);
    Issue.hide();
    Caption.set('102 行目は元の JAN がわからない：取引先 A に、正しい JAN で送り直してもらう');
    await readHold(3800);
  });

  /* 3 — the encoding (mistake 2) */
  scene('encoding', async () => {
    Caption.step(3);
    skip('19:48');
    caret();
    Caption.set('19:48、取引先 B（タオル・寝具）の最初のファイルが届いた');
    await send(UP('sup-b/asn_20261115.csv'), 'up3', 'srv5');
    await readHold(2400);
    await TT.pick('functions');
    Caption.issue('文字コード', '200 だが、取り込み 0 行・隔離 1 行');
    Issue.show(termRows(/取り込み 0 行/, 1100, 3), '0 行');
    await wait(3600);
    Issue.hide();
    await TT.pick('powershell');
    skip('19:49');
    await S.cmd(QUAR, 'quar2', { gap: 40 });
    Caption.issue('文字コード', '行番号 0 はファイル全体：utf-8-sig として読めない（1 バイト目が 0x94）');
    Issue.show(termRows(/文字コード/, 1000, 6), 'ファイル全体');
    await wait(5200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(B15, { top: 0 });
    Caption.issue('文字コード', 'VS Code で開いても文字化け：取引先 B の基幹システムは Shift_JIS で書き出す');
    await hoverLine(',JAN', { ax: 0.3, hold: 3800 });
    Caption.issue('文字コード', 'どの取引先も UTF-8 だと思い込んでいた（取引先 A は UTF-8）');
    await hoverLine('PO-26111501,2120000001499', { ax: 0.3, hold: 3000 });

    await Code.openFile(YAML, { top: 0 });
    Caption.set('文字コードは取引先ごとに設定する：取引先 B は cp932（Windows の Shift_JIS）');
    await typeBelow('sup-b:', 'table: raw_supplier.asn', F.typed.encYaml, { kps: 14 });
    await Code.save();
    check(YAML, F.want[YAML], 'encoding');
    await Code.openFile(LOAD);
    Caption.set('parse に取引先の文字コードを渡す（書いていない取引先は UTF-8）');
    await Code.overwrite('parse(data, src["table"])', ', src.get("encoding", "utf-8-sig")', { offset: 24, len: 0, kps: 14 });
    await Code.save();
    check(LOAD, F.want[LOAD][0], 'encoding-load');
    await panelUp();
    await restart('srvRestart3', '19:56');
    skip('19:57');
    Caption.set('ファイル全体の隔離の再処理：そのファイル（の世代）を、いまの設定で取り込み直す');
    await S.cmd('python -m ingest.reprocess sup-b/asn_20261115.csv', 'rep2', { gap: 50 });
    Caption.fixed('取引先 B のファイルを 80 行取り込んだ');
    Issue.ok(termRows(/取り込み 80 行/, 1100, 4), '80 行');
    await readHold(4000);
    Issue.hide();
    skip('19:58');
    await S.cmd(BYFILE, 'byfile2', { gap: 40 });
    Caption.set('A の 11/14 は 120 行、11/15 は 117 行と隔離 1 行、B は 80 行');
    Issue.ok(termRows(/sup-[ab]\//, 1000, 8), 'ファイルごと');
    await readHold(4600);
    Issue.hide();
  });

  /* 4 — the same event twice (mistake 3) */
  scene('twice', async () => {
    Caption.step(4);
    skip('20:05');
    caret();
    Caption.set('Eventarc の届け方は「少なくとも 1 回」：同じイベントが 2 回届くことがある。試してみる');
    await readHold(2800);
    await send('python -m devtools.gcs_local redeliver', 'redeliver1', 'srv6');
    await readHold(2600);
    skip('20:06');
    await S.cmd(BYFILE, 'byfile3', { gap: 40 });
    Caption.issue('2 回届くと', '取引先 B のファイルが 160 行：同じ 80 行が 2 回入った');
    Issue.show(termRows(/sup-b\//, 1000, 8), '160 行');
    await wait(4800);
    Issue.hide();
    Caption.issue('2 回届くと', '取り込みが冪等でない：本番で起きると、納品予定の数量が 2 倍になる');
    await wait(4200);

    await Code.panel(false);
    await Code.openFile(LOAD);
    Caption.issue('2 回届くと', '取り込み先にも隔離にも、届くたびに足していた');
    await hoverLine('wh.insert(src["table"], cols + META', { ax: 0.45, hold: 3000 });
    Caption.set('同じファイル（世代）の行を消してから入れる：何回届いても、結果は同じ');
    await typeAfter('LOG_COLS = [', F.typed.writeFn, { kps: 14 });
    await Code.overwrite('from .config import SCHEMAS', 'PROJECT, ', { offset: 20, len: 0, kps: 14 });
    Caption.set('取り込み先も隔離も、_file（gs://…#世代）で入れ替える');
    await Code.overwrite('wh.insert(src["table"], ', 'write(wh, src["table"], file, ', { kps: 14 });
    await Code.overwrite('wh.insert(QUARANTINE, ', 'write(wh, QUARANTINE, file, ', { kps: 14 });
    await Code.save();
    check(LOAD, F.want[LOAD][1], 'write');
    await panelUp();
    await restart('srvRestart4', '20:12');
    skip('20:13');
    Caption.set('もう一度、同じイベントを送る');
    await send('python -m devtools.gcs_local redeliver', 'redeliver2', 'srv7');
    await readHold(2400);
    skip('20:14');
    await S.cmd(BYFILE, 'byfile4', { gap: 40 });
    Caption.fixed('3 回目が届いても 80 行：前の 160 行を消して、80 行を入れ直した');
    Issue.ok(termRows(/sup-b\//, 1000, 8), '80 行');
    await readHold(5200);
    Issue.hide();
  });

  /* 5 — BigQuery */
  scene('bigquery', async () => {
    Caption.step(5);
    skip('20:20');
    Caption.set('コンソールで、取り込み先と記録を見る');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL);
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('raw_supplier').querySelector('.tw'));
    BQ.tree(tree(['raw_supplier']));
    await wait(300);
    await Con.click(BQ.node('raw_supplier.asn'));
    BQ.tree(tree(['raw_supplier'], 'raw_supplier.asn'));
    BQ.table('asn', tablePage('raw_supplier.asn', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'asn – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`raw_supplier.asn：取引先の納品予定（${fmt(T('raw_supplier.asn').rows)} 行）。_source・_file・_row・_loaded_at で、どこから来た行かわかる`);
    await readHold(5000);
    await Con.click('[data-tt="詳細"]');
    BQ.tableTab('詳細');
    await wait(400);
    Caption.set('納品予定日で分割し、取引先と納品先の店舗でクラスタ化');
    Issue.ok(Con.rect('#gcDetPart'), 'delivery_date で分割');
    await readHold(4400);
    Issue.hide();

    await runQuery('q1', C.queries.supb, [3]);
    Caption.fixed('取引先 B（Shift_JIS のファイル）の品名も、正しく読めている');
    Issue.ok(resRows(0, 8), '品名');
    await readHold(4600);
    Issue.hide();

    await runQuery('q2', C.queries.log, [4, 5]);
    Caption.set('ops.ingest_log：1 回の処理で 1 行。19:24・19:27 の 500 は記録の前に止まったので、ここにはない');
    await readHold(5600);
    Caption.set('同じイベント ID が 3 回：隔離（19:48）→ 2 回目で重複（20:05）→ 直したあとの 3 回目（20:13）');
    Issue.show(resRows(3, 7), '同じイベント');
    await readHold(6200);
    Issue.hide();

    await runQuery('q3', C.queries.open, [1]);
    Caption.set('未解決の隔離は 1 行：取引先 A の 102 行目。元の値（raw）も残っている');
    Issue.show(resRows(0, 1), '取引先 A に依頼');
    await readHold(5600);
    Issue.hide();
    Caption.set('到着のイベントで取り込み・不正な行は隔離して再処理・文字コードは取引先ごと・何回届いても同じ結果');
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
})();
