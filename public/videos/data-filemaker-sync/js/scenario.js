/*
 * Timeline: the FileMaker → BigQuery sync of a fictional household-goods chain's corporate sales (self-developed,
 * fictional data) — ~8 minutes: the design (Data API, API layouts, the portal as a child table with a foreign key) → the
 * lines from the portal (mistake 1: the Data API returns 50 portal rows by default — 3 quotes lose 113 lines, caught by
 * the count and total check → the lines from their own layout) → dates (mistake 2: the Data API sends MM/DD/YYYY by
 * default and the parser turned every date into NULL — dateformats=2 and a strict parser, tests first) → the token
 * (mistake 3: the saved token expires 15 minutes after its last use → 952 — a session per run, log out, log in again
 * once) → BigQuery (a reconstruction of the console; the tables and the query result come from the runs).
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-filemaker-sync/.
 * The FileMaker side is the development stand-in tools/fms_local.py (self-made from Claris's public guide).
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
  const SYNC = 'fmsync/sync.py', CLIENT = 'fmsync/fm_client.py', TRANSFORM = 'fmsync/transform.py', CHECK = 'tools/check_load.py';
  const TTR = 'tests/test_transform.py', TFM = 'tests/test_fm_client.py';
  const VENV = '(.venv) PS C:\\dev\\mihon-fm-sync> ';
  const NO = R.meta.bigQuote;
  const FIND = (rows, extra = '') => `python -m devtools.fm_get 見積_API --find 見積番号=${NO} --portal-rows ${rows}${extra}`;
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '見積と、ポータル「明細」の行': { r: 'mitsumorito,po-taru[meisai]nogyou', segs: ['見積と、', 'ポータル', '「明細」の', '行'] },
    '明細': { r: 'meisai', segs: ['明細'] },
    'フィールド名の「見積明細': { r: 'fi-rudomeino[mitsumorimeisai', segs: ['フィールド名の', '「見積明細'] },
    '」を外し、見積番号を外部キーに': { r: ']wohazushi,mitsumoribangouwogaibuki-ni', segs: ['」を', '外し、', '見積番号を', '外部キーに'] },
    '見積番号': { r: 'mitsumoribangou', segs: ['見積番号'] },
    '件（ポータル「明細」': { r: 'ken(po-taru[meisai]', segs: ['件（', 'ポータル', '「明細」'] },
    '行）': { r: 'gyou)', segs: ['行）'] },
    '明細は、ポータル（既定で': { r: 'meisaiha,po-taru(kiteide', segs: ['明細は、', 'ポータル', '（既定で'] },
    '行まで）ではなく、明細のレイアウトから全件を取る': { r: 'gyoumade)dehanaku,meisainoreiautokarazenkenwotoru', segs: ['行まで）', 'ではなく、', '明細の', 'レイアウトから', '全件を', '取る'] },
    'の日付（': { r: 'nohiduke(', segs: ['の', '日付（'] },
    '：': { r: ':', segs: ['：'] },
    '）': { r: ')', segs: ['）'] },
    '読めない日付は': { r: 'yomenaihidukeha', segs: ['読めない', '日付は'] },
    'にせず、エラーにする': { r: 'nisezu,era-nisuru', segs: ['にせず、', 'エラーにする'] },
    '日付は': { r: 'hidukeha', segs: ['日付は'] },
    'で受け取る（': { r: 'deuketoru(', segs: ['で', '受け取る（'] },
    '見積': { r: 'mitsumori', segs: ['見積'] },
    '見積日': { r: 'mitsumoribi', segs: ['見積日'] },
    'の': { r: 'no', segs: ['の'] },
    '）。空は': { r: ').karaha', segs: ['）。', '空は'] },
    '、読めない値はエラー': { r: ',yomenaiataihaera-', segs: ['、', '読めない', '値は', 'エラー'] },
    'レコードの範囲（日付は': { r: 'reko-donohanni(hidukeha', segs: ['レコードの', '範囲', '（日付は'] },
    '見積日（': { r: 'mitsumoribi(', segs: ['見積日（'] },
    'が空でない）': { r: 'gakaradenai)', segs: ['が', '空でない）'] },
    '件': { r: 'ken', segs: ['件'] },
    'トークンは最後に使ってから': { r: 'to-kunhasaigonitsukattekara', segs: ['トークンは', '最後に', '使ってから'] },
    '分で切れる（952）。ログインし直して続け、最後はログアウトする': { r: 'fundekireru(952).roguinshinaoshitetsuduke,saigoharoguautosuru', segs: ['分で', '切れる', '（952）。', 'ログインし直して', '続け、', '最後は', 'ログアウトする'] },
    'ログインしてトークンを受け取る（トークンは、最後に使ってから': { r: 'roguinshiteto-kunwouketoru(to-kunha,saigonitsukattekara', segs: ['ログインして', 'トークンを', '受け取る', '（トークンは、', '最後に', '使ってから'] },
    '分で切れる）': { r: 'fundekireru)', segs: ['分で', '切れる）'] },
    'セッションを閉じる（': { r: 'sesshonwotojiru(', segs: ['セッションを', '閉じる（'] },
    'にセッションを残さない）': { r: 'nisesshonwonokosanai)', segs: ['に', 'セッションを', '残さない）'] },
    'トークンが切れた（952）ので、ログインし直して': { r: 'to-kungakireta(952)node,roguinshinaoshite', segs: ['トークンが', '切れた', '（952）ので、', 'ログインし直して'] },
    '回だけやり直す': { r: 'kaidakeyarinaosu', segs: ['回だけ', 'やり直す'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, hole, termRows, termScroll, check } = S;
  const jcmd = (line, key, o = {}) => Term.run(K.codeScript([line], JA), Out(key), { gap: 60, ...o });
  const lines = (key) => Out(key).filter((l) => l.trim() !== '');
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
  /** whole lines from the one containing `needle` (n lines) deleted */
  async function delLines(needle, n) {
    const p = Code.find(needle);
    await Code.reveal(p.line, 400);
    await Code.selectLines(p.line, p.line + n - 1);
    await Code.type([{ key: 'Backspace' }]);
  }

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  function tree(open = false, on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true },
      { id: 'filemaker_raw', kind: 'dataset', name: 'filemaker_raw', depth: 1, open }];
    if (open) for (const fq of Object.keys(C.tables).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    return nodes;
  }
  function tablePage(fq, tab) {
    const t = T(fq);
    const when = '2026/11/12 8:20:07 UTC+9';
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: f.mode })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', '2026/11/12 7:07:05 UTC+9'], ['最終更新日時', when], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
      storage: [['行数', fmt(t.rows)], ['論理バイト数合計', t.bytesH], ['アクティブな論理バイト数', t.bytesH]],
      preview: { ...t.preview, num: t.preview.cols.map((c, i) => (/qty|price|amount|line_no/.test(c) ? i : -1)).filter((i) => i >= 0) },
    };
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の法人営業が FileMaker で作る見積を、BigQuery で分析したい');
    await hoverLine('その取引先・見積・見積明細を **FileMaker Data API** で取り出し', { ax: 0.45, hold: 1500 });
    Caption.set('見積明細（見積の画面のポータル「明細」）は、quote_id で見積につながる子テーブル quote_lines に');
    await hoverLine('`quote_lines` は `quote_id` で見積につながる子テーブル（外部キー）', { ax: 0.45, hold: 1500 });
    await hoverLine('取り込みのあとに確認：FileMaker の件数と BigQuery の行数', { ax: 0.45, hold: 1400 });
    await Code.openFile('docs/design.md', { top: 0 });
    Caption.set('ODBC はドライバを入れる必要がある。Data API なら HTTPS だけで、Cloud Run ジョブから呼べる');
    await hoverLine('**Data API**（HTTPS と JSON）を使う', { ax: 0.4, hold: 1500 });
    Caption.set('FileMaker 側に API 用のレイアウトを作ってもらう。レイアウトにあるフィールドだけが返る');
    await hoverLine('**API 用のレイアウト** を作ってもらう', { ax: 0.4, hold: 1400 });
    Caption.set('Data API：ログインでトークン。レコードは _offset と _limit でページ送り');
    await hoverLine('ログイン：`POST …/sessions`', { ax: 0.4, hold: 1200 });
    await hoverLine('レコードの範囲：`GET …/layouts/', { ax: 0.4, hold: 1300 });
    await hoverLine('ポータルの行は `portalData` に入り', { ax: 0.4, hold: 1300 });

    await Code.openFile('fmsync/config.py', { top: 0 });
    Caption.set('設定：レイアウトごとに、BigQuery のテーブルと列名（FileMaker のフィールド名 → 英語の列名）');
    await hoverLine('QUOTES = ("見積_API", "quotes"', { ax: 0.45, hold: 1300 });
    await hoverLine('LINES = ("明細_API", "quote_lines"', { ax: 0.45, hold: 1300 });
    await Code.openFile(CLIENT, { top: 0 });
    Caption.set('クライアント：受け取ったトークンはファイルに保存して、次の実行でも使う（セッションを増やさない）');
    await hoverLine('TOKEN_FILE = Path("data/.fm_token")', { ax: 0.45, hold: 1500 });
    Caption.set('ページ送り：foundCount（見つかった件数）に届くまで、_offset を進めて取る');
    await hoverLine('offset += res["dataInfo"]["returnedCount"]', { ax: 0.45, hold: 1400 });
    await Code.openFile(TRANSFORM, { top: 0 });
    Caption.set('日付は FileMaker の画面と同じ YYYY/MM/DD として読む。空は NULL に');
    await hoverLine('return dt.datetime.strptime(s, "%Y/%m/%d").date() if s else None', { ax: 0.5, hold: 1500 });
    await Code.openFile('sql/ddl/filemaker_raw.sql', { top: 0 });
    Caption.set('BigQuery：主キーと外部キーは NOT ENFORCED（BigQuery は確かめない）。だから取り込みのあとに確かめる');
    await hoverLine('PRIMARY KEY (line_id) NOT ENFORCED,', { ax: 0.4, hold: 1300 });
    await hoverLine('FOREIGN KEY (quote_id) REFERENCES `mihon-dwh-dev.filemaker_raw.quotes` (quote_id) NOT ENFORCED', { ax: 0.5, hold: 1600 });
    await Code.openFile('tools/fms_local.py', { top: 0 });
    Caption.set('開発用には、Claris の Data API ガイドどおりに動く代わりのサーバーを用意（自作）');
    await hoverLine('POST   /fmi/data/vLatest/databases/{db}/sessions', { ax: 0.5, hold: 1500 });
    await hoverLine('ガイドに書かれている決まり', { ax: 0.45, hold: 1500 });

    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('7:05');
    Caption.set('開発用の FileMaker のデータ（架空）：取引先・見積・見積明細');
    await S.cmd('python devtools/make_fm_data.py', 'seed1', { gap: 40 });
    await readHold(1400);
    skip('7:06');
    Caption.set('開発用の Data API を別のターミナルで起動（4794）');
    await TT.add('fms-local', VENV);
    await Term.run('python tools/fms_local.py', Out('fmsStart'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(1400);
    await TT.pick('powershell');
    skip('7:07');
    await S.cmd('python tools/bq_local.py apply sql/ddl/filemaker_raw.sql', 'ddl1');
    await S.cmd('python tools/bq_local.py show filemaker_raw.quote_lines', 'show1');
    Caption.set('quote_lines：line_id と quote_id は必須（REQUIRED）。quote_id が見積への外部キー');
    Issue.ok(termRows(/主キー|外部キー/, 900, 3), '主キー・外部キー');
    await readHold(2200);
    Issue.hide();
  });

  /* 2 — the portal: 50 rows (mistake 1) */
  scene('portal', async () => {
    Caption.step(2);
    skip('7:09');
    await Code.panel(false);
    await Code.openFile(SYNC, { top: 0 });
    Caption.set('本体：取引先を取り、見積のレイアウトから見積と、ポータル「明細」の行を取り出す');
    await hoverLine('def fetch(fm: FileMakerClient, spec)', { ax: 0.35, hold: 1200 });
    await hole(F.typed.portal, { kps: 19 });
    check(SYNC, F.want[SYNC][0], 'portal0');
    Caption.set('ポータルの行のフィールド名は「見積明細::商品コード」。「見積明細::」を外し、親の見積番号を外部キーに');
    await hoverLine('line = {k.split("::")[1]: v', { ax: 0.5, hold: 1600 });
    await panelUp();
    skip('7:12');
    caret();
    Caption.set('取り込んでみる');
    await S.cmd('python -m fmsync.sync', 'sync1', { gap: 80 });
    TT.print('fms-local', lines('fmsSync1'));
    Caption.set('取り込めた：見積 1,248 件・ポータルの明細 14,623 行');
    await readHold(1800);
    skip('7:13');
    Caption.set('確認：FileMaker の件数と BigQuery の行数、見積の合計金額と明細の金額の合計');
    await S.cmd('python -m tools.check_load', 'check1', { gap: 40 });
    Caption.issue('ポータルの行', '明細が 113 行足りない。合計金額が合わない見積 3 件は、どれも明細が 50 行');
    Issue.show(termRows(/NG/, 1000, 10), '113 行・3 件');
    await wait(3600);
    Issue.hide();
    skip('7:15');
    Caption.set('その見積を、Data API の応答のまま見る');
    await jcmd(FIND(2), 'fmget1', { gap: 30 });
    await termScroll(/portalDataInfo/);
    Caption.issue('ポータルの行', 'ポータルの明細は 63 行あるのに、返ってきたのは 50 行（returnedCount）');
    Issue.show(termRows(/"foundCount": 63|"returnedCount": 50/, 700, 14), '63 行 → 50 行');
    await wait(3400);
    Issue.hide();
    Caption.issue('ポータルの行', 'ポータルの行は、既定で 50 行まで（Claris の Data API ガイドに記載）');
    await readHold(3000);

    await Code.panel(false);
    Caption.set('明細は、ポータルではなく明細のレイアウト（明細_API）から、ページ送りで全件を取る');
    await retype('customers = fetch(fm, config.CUSTOMERS)', 'got = [(config.CUSTOMERS, customers)', F.typed.syncOk, { kps: 18 });
    await Code.save();
    check(SYNC, F.want[SYNC][1], 'portal1');
    await panelUp();
    skip('7:23');
    caret();
    await S.cmd('python -m fmsync.sync', 'sync2', { gap: 80 });
    TT.print('fms-local', lines('fmsSync2'));
    skip('7:24');
    await S.cmd('python -m tools.check_load', 'check2', { gap: 40 });
    Caption.fixed('明細 14,736 行がそろい、合計金額もすべて一致');
    Issue.ok(termRows(/quote_lines|合計金額|すべて OK/, 1000, 8), 'すべて OK');
    await readHold(2400);
    Issue.hide();
    await TT.pick('fms-local');
    Caption.set('明細_API は 500 件ずつ 30 ページ。トークンは 7:12 に保存したものを使っている（ログインなし）');
    await readHold(2400);
    await TT.pick('powershell');
  });

  /* 3 — dates (mistake 2) */
  scene('dates', async () => {
    Caption.step(3);
    skip('7:29');
    await Code.panel(false);
    await Code.openFile('sql/report/quotes_by_month.sql', { top: 0 });
    Caption.set('営業の月次の会議用：月ごとの見積の件数・金額・受注率');
    await hoverLine("FORMAT_DATE('%Y-%m', quote_date) AS month,", { ax: 0.4, hold: 1400 });
    await panelUp();
    skip('7:30');
    caret();
    await S.cmd('python tools/bq_local.py query sql/report/quotes_by_month.sql', 'month1');
    Caption.issue('日付', '月が NULL の 1 行だけ：1,248 件すべての見積日（quote_date）が空');
    Issue.show(termRows(/NULL/, 700, 6), '見積日が全部 NULL');
    await wait(3200);
    Issue.hide();
    skip('7:32');
    await jcmd(FIND(0), 'fmget2', { gap: 30 });
    await termScroll(/"見積日"/);
    Caption.issue('日付', 'Data API の日付は 03/10/2026（MM/DD/YYYY）。FileMaker の画面の 2026/03/10 とは違う');
    Issue.show(termRows(/"見積日"|"有効期限"/, 700, 30), 'MM/DD/YYYY');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(TRANSFORM, { top: 0 });
    Caption.issue('日付', 'YYYY/MM/DD として読めない値を、エラーにせず None にしていた：全部 NULL で入った');
    await hoverLine('except ValueError:', { ax: 0.35, hold: 1400 });
    await hoverLine('return None', { ax: 0.3, hold: 1400 });
    Caption.set('Data API の dateformats：0＝US（既定）・1＝ファイルのロケール・2＝ISO 8601。2 にしてみる');
    await panelUp();
    skip('7:34');
    await jcmd(FIND(0, ' --dateformats 2'), 'fmget3', { gap: 30 });
    await termScroll(/"見積日"/);
    Issue.ok(termRows(/"見積日"|"有効期限"/, 700, 30), 'ISO 8601（YYYY-MM-DD）');
    await readHold(2400);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(TTR, { top: 0 });
    Caption.set('先にテスト：見本のレコードは手で書いた YYYY/MM/DD だった。Data API と同じ形（ISO 8601）に');
    await Code.overwrite('2026/11/02', '2026-11-02', { kps: 12 });
    Caption.set('ISO 8601 の日付を読める・読めない日付は NULL にせずエラーにする');
    await typeAfter('assert to_row(fd, LINES[2]) ==', F.typed.dateTests, { kps: 21 });
    await Code.save();
    check(TTR, F.want[TTR], 'ttr');
    await Code.openFile(TFM, { top: 0 });
    Caption.set('クライアント：日付を ISO 8601 で受け取る（dateformats=2）');
    await typeAfter('assert e.value.code == "212"', F.typed.isoTest, { kps: 21 });
    await Code.save();
    check(TFM, F.want[TFM][0], 'tfm0');
    await panelUp();
    skip('7:40');
    caret();
    await S.cmd('python -m pytest', 'test1', { gap: 30 });
    Caption.issue('日付', 'テストが 4 件失敗：ISO 8601 が None・読めない日付でもエラーなし・日付が 11/07/2025');
    Issue.show(termRows(/FAILED/, 1100, 8), '4 件失敗');
    await wait(3400);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(TRANSFORM);
    Caption.set('ISO 8601 だけを読む。読めない値は ValueError（Data API の形が変わったら、取り込みが止まって気づく）');
    await retype('"""FileMaker の日付（YYYY/MM/DD）', 'return None', F.typed.todateOk, { kps: 18 });
    await Code.save();
    check(TRANSFORM, F.want[TRANSFORM], 'transform');
    await Code.openFile(CLIENT);
    Caption.set('レコードを取るときは、いつも dateformats=2');
    await retype('"""レコードの範囲"""', 'return self._get(f"/layouts/{layout}/records"', F.typed.getrecOk, { kps: 18 });
    await Code.save();
    check(CLIENT, F.want[CLIENT][0], 'client0');
    await Code.openFile(CHECK, { top: 0 });
    Caption.set('取り込みのあとの確認にも：見積日が空の見積がないこと');
    await typeAfter('print("外部キー（明細の quote_id が見積にある）', F.typed.checkDate, { kps: 21 });
    await Code.save();
    check(CHECK, F.want[CHECK], 'check');
    await panelUp();
    skip('7:45');
    caret();
    await S.cmd('python -m pytest', 'test2', { gap: 30 });
    Issue.ok(termRows(/7 passed/, 700, 3), '7 件合格');
    await readHold(1600);
    Issue.hide();
    skip('7:46');
    await S.cmd('python -m fmsync.sync', 'sync3', { gap: 80 });
    skip('7:47');
    await S.cmd('python tools/bq_local.py query sql/report/quotes_by_month.sql', 'month2');
    Caption.fixed('月ごとに 13 か月分（2025-11〜2026-11）');
    Issue.ok(termRows(/^\| 20\d\d-\d\d/, 800, 20), '13 か月');
    await readHold(2200);
    Issue.hide();
    skip('7:48');
    await S.cmd('python -m tools.check_load', 'check3', { gap: 40 });
    Issue.ok(termRows(/見積日|すべて OK/, 900, 4), '見積日も OK');
    await readHold(1800);
    Issue.hide();
  });

  /* 4 — the token (mistake 3) */
  scene('token', async () => {
    Caption.step(4);
    skip('8:05');
    caret();
    Caption.set('8:05：本番では毎時 5 分に実行する。その回と同じく、もう一度取り込む');
    await S.cmd('python -m fmsync.sync', 'sync4', { gap: 60 });
    TT.print('fms-local', lines('fmsSync4'));
    Caption.issue('トークン', 'エラー 952「Invalid FileMaker Data API token」：保存しておいたトークンが使えない');
    Issue.show(termRows(/952/, 1300, 3), '952');
    await wait(3400);
    Issue.hide();
    await TT.pick('fms-local');
    Caption.issue('トークン', 'トークンは最後に使ってから 15 分で切れる。最後に使ったのは 7:48（17 分前）');
    Issue.show(termRows(/952/, 1300, 3), '401  952');
    await wait(3400);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(CLIENT, { top: 0 });
    Caption.issue('トークン', '保存したトークンを使い回し、ログアウトもしない。毎時の実行では毎回 952 で止まる');
    await hoverLine('TOKEN_FILE = Path("data/.fm_token")', { ax: 0.45, hold: 1400 });
    await hoverLine('pass  # トークンは次の実行でも使う', { ax: 0.4, hold: 1500 });

    await Code.openFile(TFM);
    Caption.set('先にテスト：途中でトークンが切れても（16 分進める）最後まで取り、最後はログアウト');
    await typeAfter('assert re.fullmatch(r"\\d{4}-\\d{2}-\\d{2}"', F.typed.tokenTest, { kps: 21 });
    await Code.save();
    check(TFM, F.want[TFM][1], 'tfm1');
    await panelUp();
    skip('8:12');
    caret();
    await S.cmd('python -m pytest tests/test_fm_client.py', 'test3', { gap: 30 });
    Issue.show(termRows(/FAILED/, 1100, 4), '952 で失敗');
    await wait(2600);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(CLIENT);
    Caption.set('実行ごとにログインし、最後にログアウト（with を抜けるとき）。トークンは保存しない');
    await retype('from pathlib import Path', 'import requests', ['import requests'], { kps: 18 });
    await delLines('TOKEN_FILE = Path("data/.fm_token")', 3);
    await retype('pass  # トークンは次の実行でも使う', 'pass  # トークンは次の実行でも使う', ['        self.logout()'], { kps: 16 });
    await retype('"""保存したトークンがあれば使い回す', 'TOKEN_FILE.write_text(self.token)', F.typed.loginOk, { kps: 20 });
    Caption.set('途中で切れたら（952）、ログインし直して 1 回だけやり直す');
    await retype('r = self.http.get(self.base + path', 'return self._check(r)', F.typed.getOk, { kps: 20 });
    await Code.save();
    check(CLIENT, F.want[CLIENT][1], 'client1');
    await panelUp();
    skip('8:18');
    caret();
    await S.cmd('python -m pytest', 'test4', { gap: 30 });
    Issue.ok(termRows(/8 passed/, 700, 3), '8 件合格');
    await readHold(1800);
    Issue.hide();
    skip('8:20');
    await Term.run('Remove-Item data\\.fm_token', [], { gap: 20 });
    await S.cmd('python -m fmsync.sync', 'sync5', { gap: 80 });
    TT.print('fms-local', lines('fmsSync5'));
    await TT.pick('fms-local');
    Caption.fixed('ログイン → 取引先・見積・明細 → ログアウト。FileMaker Server にセッションを残さない');
    Issue.ok(termRows(/POST\s+\/sessions|DELETE/, 1100, 40), 'ログイン・ログアウト');
    await readHold(3000);
    Issue.hide();
    await TT.pick('powershell');
    skip('8:21');
    await S.cmd('python -m tools.check_load', 'check4', { gap: 40 });
    Issue.ok(termRows(/すべて OK/, 600, 2), 'すべて OK');
    await readHold(1400);
    Issue.hide();
  });

  /* 5 — BigQuery */
  scene('bigquery', async () => {
    Caption.step(5);
    skip('8:24');
    await S.cmd('python tools/bq_local.py tables', 'tables1');
    await readHold(1200);
    await Win.switchTo('browser');
    await Browser.typeUrl(URL);
    Caption.set('BigQuery のコンソール（画面は再現。テーブルの中身とクエリの結果は、ローカルで実際に取り込んだもの）');
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('filemaker_raw').querySelector('.tw'));
    BQ.tree(tree(true));
    await wait(400);
    await Con.click(BQ.node('filemaker_raw.quote_lines'));
    BQ.tree(tree(true, 'filemaker_raw.quote_lines'));
    BQ.table('quote_lines', tablePage('filemaker_raw.quote_lines', 'スキーマ'));
    Browser.setTitle(Con.TAB, 'quote_lines – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set('quote_lines：見積明細。line_id と quote_id は必須（REQUIRED）');
    Issue.ok(Con.rect('tr[data-f="line_id"], tr[data-f="quote_id"]'), 'REQUIRED');
    await readHold(2600);
    Issue.hide();
    await Con.click(GCP.$('[data-tt="プレビュー"]'));
    BQ.tableTab('プレビュー');
    Caption.set(`プレビュー：明細 ${fmt(T('filemaker_raw.quote_lines').rows)} 行。quote_id で見積につながる`);
    await readHold(3000);

    await Con.click('#gcAdd');
    const q = C.queries.big;
    BQ.query('q1', { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(q.sql);
    await wait(600);
    BQ.valid({ ok: true, text: `このクエリを実行すると、${q.dry.bytesH} が処理されます。` });
    Caption.set('明細の多い見積：見積・取引先・明細を、主キーと外部キーで結合');
    await wait(1600);
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(900);
    BQ.running(false);
    BQ.result('q1', { cols: q.cols, rows: q.rows, num: [4, 5, 6] });
    Caption.fixed(`ホテルの一括の見積：明細 ${q.rows[0][5]}・${q.rows[1][5]}・${q.rows[2][5]} 行も全件。合計金額と一致`);
    Issue.ok(Con.rect(() => [...GCP.$$('#gcRes tbody tr')].slice(0, 3)), '50 行を超える明細');
    await readHold(3600);
    Issue.hide();
    Caption.set('ポータルは子テーブルに・日付は ISO 8601・トークンは実行ごとに。取り込み後は件数と合計を確認');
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
