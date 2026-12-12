/*
 * Timeline: writing BigQuery SQL with Claude Code, with rules and checks around it (self-developed, fictional data) —
 * ~7.5 minutes: the rules (CLAUDE.md), the review flow, the MCP server and the hook (.mcp.json, .claude/settings.json) →
 * the MCP server's tests (mistake 1: run_query ran anything on a read-write database — a DELETE and an INSERT went
 * through; one SELECT only, opened read-only) → Claude Code writes the mart and runs the review; the person stops it and
 * reads the review: a full scan of both partitioned tables and sales 3.76 times the orders' → the hook (mistake 2: it only
 * looked for "WHERE" and "order_date" in the text — FORMAT_DATE got through; the same dry run as the review) → the grain
 * (CLAUDE.md rule 4; Claude Code is stopped by the hook, rewrites, finds the fan-out and aggregates the lines first) → all
 * tests, the person's commit, the console.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-claude-review/.
 * Claude Code's screen is a reconstruction (its replies are written for the video); the tool results it shows are real
 * runs of the same MCP server, hook and review. The Google Cloud console is a reconstruction (shared/gcp/).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { wait, Caption, Issue, Keycap, Win, esc } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S, Con, cells } = window.Data;
  const GCP = window.GCP, BQ = GCP.bq;
  const C = R.meta.console;
  const MCP = 'mcp_server/bq_server.py', HOOK = '.claude/hooks/sql_guard.py', MART = 'sql/mart/store_sales_monthly.sql';
  const GTEST = 'tests/test_guard.py', MTEST = 'tests/test_mcp.py', RULES = 'CLAUDE.md';
  const VENV = '(.venv) PS C:\\dev\\mihon-analytics> ';
  const REVIEW = `python tools/review_sql.py ${MART}`;
  const ASK1 = '店舗ごと・月ごとの売上・客数・客単価・点数の mart を sql/mart/store_sales_monthly.sql に作って。期間は2026年8月〜10月';
  const ASK2 = 'review_sql.py の NG を直して。CLAUDE.md のルールも読み直して';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '検証環境のコピー（書き込みが通っても、本体は壊れない）': { r: 'kenshoukankyounokopi-(kakikomigatoottemo,hontaihakowarenai)', segs: ['検証', '環境の', 'コピー', '（書き込みが', '通っても、', '本体は', '壊れない）'] },
    '行': { r: 'gyou', segs: ['行'] },
    '吉祥寺店': { r: 'kichijoujiten', segs: ['吉祥寺店'] },
    'テスト': { r: 'tesuto', segs: ['テスト'] },
    '書き込みが通った：': { r: 'kakikomigatootta:', segs: ['書き込みが', '通った：'] },
    '→': { r: 'migi', segs: ['→'] },
    'は': { r: 'ha', segs: ['は'] },
    'エラー：読み取り専用': { r: 'era-:yomitorisen\'you', segs: ['エラー：', '読み取り', '専用'] },
    '読み取り専用で開く（書き込む文は': { r: 'yomitorisen\'youdehiraku(kakikomubunha', segs: ['読み取り', '専用で', '開く', '（書き込む', '文は'] },
    'でもエラー）': { r: 'demoera-)', segs: ['でも', 'エラー）'] },
    'エラー：読み取り専用です（': { r: 'era-:yomitorisen\'youdesu(', segs: ['エラー：', '読み取り', '専用です', '（'] },
    '文を': { r: 'bunwo', segs: ['文を'] },
    'つだけ実行できます）': { r: 'tsudakejikkoudekimasu)', segs: ['つだけ', '実行', 'できます）'] },
    '決まりに合わない点（なければ空）：': { r: 'kimariniawanaiten(nakerebakara):', segs: ['決まりに', '合わない', '点', '（なければ', '空）：'] },
    'と同じく': { r: 'toonajiku', segs: ['と', '同じく'] },
    'で確かめる': { r: 'detashikameru', segs: ['で', '確かめる'] },
    '金額は、その金額を持つテーブルの粒度で合計する。粒度の違うテーブルと結合するときは、先に集計してから結合する': {
      r: 'kingakuha,sonokingakuwomotsute-burunoryuudodegoukeisuru.ryuudonochigaute-burutoketsugousurutokiha,sakinishuukeisitekaraketsugousuru',
      segs: ['金額は、', 'その', '金額を', '持つ', 'テーブルの', '粒度で', '合計する。', '粒度の', '違う', 'テーブルと', '結合する', 'ときは、', '先に', '集計してから', '結合する'],
    },
    '店舗ごと・月ごとの売上・客数・客単価・点数の': { r: 'tenpogoto/tsukigotonouriage/kyakusuu/kyakutanka/tensuuno', segs: ['店舗ごと', '・', '月ごとの', '売上', '・', '客数', '・', '客単価', '・', '点数の'] },
    'を': { r: 'wo', segs: ['を'] },
    'に作って。期間は2026年8月〜10月': { r: 'nitsukutte.kikanha2026nen8gatsu~10gatsu', segs: ['に', '作って。', '期間は', '2026年', '8月', '〜', '10月'] },
    'の': { r: 'no', segs: ['の'] },
    'を直して。': { r: 'wonaosite.', segs: ['を', '直して。'] },
    'のルールも読み直して': { r: 'noru-rumoyominaosite', segs: ['の', 'ルールも', '読み直して'] },
    '店舗・月ごとの売上の': { r: 'tenpo/tsukigotonouriageno', segs: ['店舗', '・', '月ごとの', '売上の'] },
    'を追加・': { r: 'wotsuika/', segs: ['を', '追加', '・'] },
    'を読み取り専用に・フックを': { r: 'woyomitorisen\'youni/fukkuwo', segs: ['を', '読み取り', '専用に', '・', 'フックを'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, termRows, termScroll, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  /** a command with Japanese in it (the commit's message through the IME) */
  const jcmd = (line, key, o = {}) => Term.run(K.codeScript([line], JA), Out(key), { gap: 60, ...o });

  /* ------------------------------------------------ Claude Code in the terminal (a reconstruction) */
  const W = 58;
  // xterm.js: a wide character takes 2 cells, every other one 1 (the symbols get a 1-cell box so the box lines up)
  const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
  const cell = (s) => [...s].map((ch) => (WIDE.test(ch) ? `<span class="cw2">${ch}</span>` : /[^\x00-\x7f]/.test(ch) ? `<span class="cw1">${ch}</span>` : esc(ch))).join('');
  const wid = (s) => [...s].reduce((k, ch) => k + (WIDE.test(ch) ? 2 : 1), 0);
  /** a box of rows: a row is a string or [[text, class], …] */
  const box = (rows) => [
    `<span class="cco">${cell('╭' + '─'.repeat(W) + '╮')}</span>`,
    ...rows.map((r) => {
      const segs = typeof r === 'string' ? [[r, '']] : r;
      const n = segs.reduce((k, [t]) => k + wid(t), 0);
      return `<span class="cco">${cell('│')}</span>${segs.map(([t, c]) => (c ? `<span class="${c}">${cell(t)}</span>` : cell(t))).join('')}${' '.repeat(Math.max(0, W - n))}<span class="cco">${cell('│')}</span>`;
    }),
    `<span class="cco">${cell('╰' + '─'.repeat(W) + '╯')}</span>`,
  ];
  const short = (s, n = 96) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  const dot = (cls) => `<span class="${cls}">${cell('⏺')}</span>`;
  const CC = {
    say: (text) => `${dot('ccw')} ${cells(esc(text))}`,
    tool: (name, arg, ok = true) => `${dot(ok ? 'ccg' : 'ccr')} <span class="tb">${esc(name)}</span>${arg != null ? cells(esc(`(${arg})`)) : ''}`,
    mcp: (tool, arg, ok = true) => `${dot(ok ? 'ccg' : 'ccr')} <span class="tb">bigquery - ${esc(tool)} (MCP)</span>${arg != null ? cells(esc(`(${arg})`)) : ''}`,
    /** a tool's result under ⎿ (html lines) */
    res: (lines) => lines.map((l, i) => `<span class="ccd">${i ? '     ' : `  ${cell('⎿')}  `}</span>${l}`),
    text: (s, cls = 'ccd') => `<span class="${cls}">${cells(esc(s))}</span>`,
  };
  const spinner = (word) => `<span class="cco">${cell('✻')} ${word}…</span> <span class="ccd">(esc to interrupt)</span>`;
  /** Claude is working: the spinner line, then its next lines */
  async function think(ms, word = 'Thinking') {
    Term.lines.push(spinner(word));
    Term.render(null);
    await wait(ms);
    Term.lines.pop();
    Term.render(null);
  }
  const out = (lines, gap = 70) => Term.out(lines, { gap });
  async function ask(text) {
    await Term.run(K.codeScript([text], JA), [], { noPrompt: true, kps: 12 });
    Term.lines.push(' ');
  }
  const done = () => { Term.lines.push(' '); caret(); };
  /** Claude Code wrote / edited a file: VS Code shows it (the editor reloads it) */
  function setFile(path, text) {
    if (!Code.files[path]) {
      addDir('sql/mart', 'tests');
      Code.addFile(path, text);
      Code.mark(path, 'U');
    } else {
      Code.files[path].lines = text.split('\n');
      if (Code.active === path) Code.render();
    }
  }
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }
  const numbered = (text, n) => text.split('\n').slice(0, n).map((l, i) => `<span class="ccd">${String(i + 1).padStart(6)} </span>${cells(esc(l))}`);
  function diffLines() {
    const d = F.typed.martDiff;
    const keep = d.map((x, i) => x.t !== ' ' || d.slice(Math.max(0, i - 1), i + 2).some((y) => y.t !== ' '));
    const rows = [];
    d.forEach((x, i) => {
      if (!keep[i]) { if (rows.length && rows[rows.length - 1] !== '…') rows.push('…'); return; }
      const no = String(x.t === '-' ? x.a : x.b).padStart(6);
      const cls = x.t === '+' ? ' class="ccadd"' : x.t === '-' ? ' class="ccdel"' : '';
      rows.push(`<span${cls}><span class="ccd">${no} </span>${x.t === ' ' ? ' ' : x.t} ${cells(esc(x.s))}</span>`);
    });
    return rows.map((r) => (r === '…' ? `<span class="ccd">       ${cell('…')}</span>` : r));
  }
  const adds = F.typed.martDiff.filter((x) => x.t === '+').length, dels = F.typed.martDiff.filter((x) => x.t === '-').length;
  const runRows = (key) => Out(key);

  /* ------------------------------------------------ the console's data (the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  function tree(open = {}, on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true }];
    for (const ds of ['mart', 'raw_pos']) {
      nodes.push({ id: ds, kind: 'dataset', name: ds, depth: 1, open: !!open[ds] });
      if (open[ds]) for (const fq of Object.keys(C.tables).filter((k) => k.startsWith(ds + '.')).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    }
    return nodes;
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the rules and the setup */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空の生活雑貨チェーン）の分析用の SQL を、Claude Code と書くリポジトリ');
    await hoverLine('- `CLAUDE.md`：Claude Code が守るルール', { ax: 0.4, hold: 1500 });
    await hoverLine('- `.mcp.json`：BigQuery を調べる MCP サーバー', { ax: 0.4, hold: 1500 });
    await hoverLine('- `tools/review_sql.py`：AI が書いた SQL のレビュー', { ax: 0.4, hold: 1500 });
    await Code.openFile('docs/review-flow.md', { top: 0 });
    Caption.set('レビューの流れ：Claude が調べて書く → 実行前のフック → 機械のレビュー → 人が差分を読む');
    await hoverLine('2. **調べて書く**', { ax: 0.5, hold: 1500 });
    await hoverLine('の前にフック（`.claude/hooks/sql_guard.py`）', { ax: 0.5, hold: 1500 });
    await hoverLine('- 書式（sqlfluff）・読み取り量（dry run）', { ax: 0.5, hold: 1600 });
    Caption.set('コミットは人がする。見つかった誤りは CLAUDE.md のルールとテストに足して、次から防ぐ');
    await hoverLine('4. **人のレビュー**', { ax: 0.5, hold: 1400 });
    await hoverLine('5. **ルールを育てる**', { ax: 0.5, hold: 1500 });
    await Code.openFile(RULES, { top: 0 });
    Caption.set('CLAUDE.md：Claude Code が毎回読むルール。テーブルは MCP の bigquery サーバーで調べる');
    await hoverLine('- テーブルを調べるときは MCP の `bigquery` サーバー', { ax: 0.5, hold: 1700 });
    Caption.set('SQL の書き方：パーティションの列を日付の範囲で絞る・SELECT * を使わない・粒度を書く');
    await hoverLine('1. パーティション分割したテーブルは、必ず `order_date` そのもの', { ax: 0.5, hold: 1800 });
    await hoverLine('3. `sql/mart/` のファイルの先頭に `-- grain:`', { ax: 0.5, hold: 1600 });
    Caption.set('書いたあとはレビューのスクリプトが OK になるまで直す。コミットは人が差分を読んでから');
    await hoverLine('- コミットはしない（人が差分を読んでからコミットする）', { ax: 0.5, hold: 1500 });
    await Code.openFile('.mcp.json', { top: 0 });
    Caption.set('.mcp.json：プロジェクトの MCP サーバー（自作の Python。BigQuery のローカルの検証環境を読む）');
    await hoverLine('"args": ["mcp_server/bq_server.py"]', { ax: 0.5, hold: 1500 });
    await Code.openFile('.claude/settings.json', { top: 0 });
    Caption.set('settings.json：許可（mart の編集・レビュー・pytest）と禁止（bq・コミット・プッシュ）');
    await hoverLine('"Edit(sql/mart/**)"', { ax: 0.4, hold: 1400 });
    await hoverLine('"deny": ["Bash(bq:*)"', { ax: 0.4, hold: 1400 });
    Caption.set('フック：Claude が run_query を実行する前に、sql_guard.py が確かめて止める');
    await hoverLine('"matcher": "mcp__bigquery__run_query"', { ax: 0.4, hold: 1800 });
  });

  /* 2 — the MCP server (mistake 1: it writes) */
  scene('mcp', async () => {
    Caption.step(2);
    skip('10:50');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Caption.set('架空の 12 店舗・4 年分の注文と明細を作り、ローカルの検証環境に読み込む');
    await S.cmd('python devtools/make_seed.py', 'seed1');
    addDir('seed', 'sql');
    Code.addFile('seed/orders.csv', F.typed.seedOrders);
    skip('10:51');
    await S.cmd('python build.py', 'build1', { gap: 40 });
    skip('10:53');
    Caption.set('MCP サーバーを Claude Code と同じく stdio で起動して、ツールを呼んでみる');
    await S.cmd('python devtools/mcp_call.py list_tables', 'mcp1');
    await S.cmd('python devtools/mcp_call.py describe_table table=raw_pos.orders', 'mcp2');
    Issue.ok(termRows(/PARTITION BY order_date/, 1000, 4), '日ごとに 1,461 パーティション');
    await readHold(2200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(MCP, { top: 0 });
    Caption.set('run_query：Claude が SQL を試すツール。ルールでは「読み取り専用」');
    await hoverLine('def run_query(sql: str, max_rows: int = 20)', { ax: 0.4, hold: 1600 });
    await Code.openFile(MTEST, { top: 0 });
    Caption.set('テストを書く：MCP サーバーを Claude Code と同じく stdio で起動して、ツールを呼ぶ');
    await hoverLine('def call(tool, args, db):', { ax: 0.4, hold: 1400 });
    const at = F.typed.mcpTest.findIndex((l) => l.startsWith('@pytest.mark.parametrize'));
    Caption.set('検証環境のコピーに対して呼ぶ（書き込みが通っても本体は壊れない）。店舗は 12 行');
    await typeAfter('    return asyncio.run(go())', F.typed.mcpTest.slice(0, at - 2), { kps: 17 });
    Caption.set('書き込む文（DELETE・INSERT）を送り、止まること・店舗が 12 行のままであることを確かめる');
    await typeAfter('    assert "吉祥寺店" in out', F.typed.mcpTest.slice(at - 2), { kps: 17 });
    await Code.save();
    check(MTEST, F.want[MTEST], 'mtest');
    Code.mark(MTEST, 'M');
    await Code.panel(true, { tall: true });
    skip('10:55');
    caret();
    await S.cmd('pytest tests/test_mcp.py', 't1', { gap: 30 });
    await termScroll(/AssertionError: 書き込みが通った：DELETE/);
    Caption.issue('書き込める', 'DELETE も INSERT も通った：店舗のテーブルが 0 行・13 行に（コピーで確認）');
    Issue.show(termRows(/^E\s+AssertionError: 書き込みが通った/, 1300, 60), '2 件失敗');
    await wait(3800);
    Issue.hide();
    Caption.issue('書き込める', 'SQL をそのまま実行していて、データベースも書き込める形で開いていた');
    await Code.panel(false);
    await Code.openFile(MCP);
    await hoverLine('    return BQLocal()', { ax: 0.4, hold: 1800 });
    Caption.set('SELECT 文 1 つだけを受け付け、データベースも読み取り専用で開く（二重に止める）');
    await retype('    return BQLocal()', '    return BQLocal()', F.typed.openOk, { kps: 17 });
    await typeAfter('"""SELECT 文を実行して結果を返す（最大 max_rows 行）"""', F.typed.guard, { kps: 18 });
    await Code.save();
    check(MCP, F.want[MCP], 'mcp');
    Code.mark(MCP, 'M');
    await Code.panel(true, { tall: true });
    skip('11:00');
    caret();
    await S.cmd('pytest tests/test_mcp.py', 't2', { gap: 30 });
    Caption.fixed('3 件とも合格：SELECT は動き、DELETE・INSERT は止まる');
    Issue.ok(termRows(/3 passed/, 900, 3), '3 件合格');
    await readHold(2200);
    Issue.hide();
  });

  /* 3 — Claude Code writes the mart; the review */
  scene('claude', async () => {
    Caption.step(3);
    skip('11:05');
    Caption.set('2 つ目のターミナルで Claude Code を起動する（Claude Code の画面は再現）');
    await TT.add('claude', VENV);
    await Term.run('claude', [], { noPrompt: true });
    await out([...box(['✻ Welcome to Claude Code!', '', '  /help for help, /status for your current setup', '', '  cwd: C:\\dev\\mihon-analytics']), ' '], 40);
    await out([
      CC.text(' New MCP server found in .mcp.json: bigquery', 'ccw'), ' ',
      `<span class="ccsel"> ${cell('❯')} 1. Use this and all future MCP servers in this project</span>`,
      CC.text('   2. Use this MCP server'), CC.text('   3. Continue without using this MCP server'), ' ',
    ], 40);
    Caption.set('.mcp.json の MCP サーバーを使うか聞かれるので、許可する');
    await wait(1400);
    D.KeyStrip.special('Enter');
    Term.lines.splice(-6, 6);
    Term.prompt = '> ';
    TT.cur.prompt = '> ';
    caret();
    await wait(500);
    Caption.set('/mcp：bigquery サーバーがつながり、4 つのツールが使える');
    await Term.run('/mcp', [], { noPrompt: true, kps: 9 });
    const panel = box([
      [[' Manage MCP servers', 'tb']], '',
      [[' ❯ 1. bigquery  ', ''], ['✔ connected', 'ccg'], [' · 4 tools', 'ccd']], '',
      [[' list_tables · describe_table · dry_run · run_query', 'ccd']],
      [[' Config: .mcp.json（このプロジェクト）', 'ccd']],
    ]);
    await out(panel, 30);
    await wait(2600);
    await Keycap.show(['Esc'], 500);
    Term.lines.splice(-panel.length, panel.length, ...CC.res([CC.text('MCP dialog dismissed')]), ' ');
    caret();
    await wait(500);
    Caption.set('mart の SQL を頼む：店舗・月ごとの売上・客数・客単価・点数（2026 年 8〜10 月）');
    await ask(ASK1);
    await think(1300);
    await out([CC.say('CLAUDE.md のルールに沿って、まずテーブルを確かめます。'), ' ']);
    await out([CC.tool('Read', 'CLAUDE.md'), ...CC.res([`Read ${Code.files[RULES].lines.length - 1} lines`]), ' ']);
    await think(700);
    await out([CC.mcp('list_tables'), ...CC.res(runRows('mcp1')), ' ']);
    await out([CC.mcp('describe_table', 'table: "raw_pos.orders"'), ...CC.res(runRows('mcp2')), ' ']);
    skip('11:06');
    await out([CC.mcp('describe_table', 'table: "raw_pos.order_items"'), ...CC.res(runRows('cDesc2')), ' ']);
    Caption.set('Claude は CLAUDE.md を読み、MCP で列とパーティションを調べる（実際の MCP サーバーの出力）');
    await readHold(2600);
    await think(1600);
    skip('11:07');
    await out([CC.say('注文と明細を order_id で結合し、店舗・月ごとに集計します。まず結果を確かめます。'), ' ']);
    await out([CC.mcp('run_query', `sql: "${short(F.typed.previewQ)}"`), ...CC.res(runRows('cRun1')), ' ']);
    Caption.set('run_query の前にフックが動いたが、止めなかった（WHERE と order_date の文字があるため）');
    await readHold(3200);
    await think(1500);
    setFile(MART, F.typed.martV1);
    const n1 = F.typed.martV1.replace(/\n$/, '').split('\n').length;
    await out([CC.tool('Write', MART), ...CC.res([`Wrote ${n1} lines to ${esc(MART)}`, ...numbered(F.typed.martV1, 5), `<span class="ccd">${cell('…')} +${n1 - 5} lines (ctrl+r to expand)</span>`]), ' ']);
    Caption.set('Claude が sql/mart/ にファイルを書いた（settings.json で mart の編集だけを許可している）');
    await readHold(2000);
    await out([CC.say('sql/mart/store_sales_monthly.sql を作りました。客数は注文の数、点数は明細の数量の合計、客単価は売上 ÷ 客数です。'), ' ']);
    await think(900);
    skip('11:08');
    await out([CC.say('CLAUDE.md の「書いたあと」に沿って、レビューを実行します。'), ' ']);
    const r1 = Out('rev1');
    await out([CC.tool('Bash', REVIEW, false), ...CC.res(['<span class="ccr">Error: Exit code 1</span>', ...r1.slice(0, 3), `<span class="ccd">${cell('…')} +${r1.length - 3} lines (ctrl+r to expand)</span>`]), ' ']);
    Caption.set('Claude もルールどおりレビューを実行し、NG を受け取った（画面では出力が畳まれている）');
    Term.lines.push(spinner('Thinking'));
    Term.render(null);
    await wait(3000);
    Caption.set('ここで止める（Esc）：Claude に直させる前に、フックがなぜ通したのか・何を間違えたのかを人が見る');
    await Keycap.show(['Esc'], 600);
    Term.lines.pop();
    Term.lines.push(...CC.res(['<span class="ccr">Interrupted · What should Claude do instead?</span>']), ' ');
    caret();
    await readHold(1600);
    skip('11:10');
    await Code.panel(false);
    await Code.openFile(MART, { top: 0 });
    Caption.set('Claude が書いた SQL。注文と明細を結合してから、注文の total を合計している');
    await hoverLine('JOIN `mihon-dwh-dev.raw_pos.order_items` AS i', { ax: 0.5, hold: 1500 });
    await hoverLine('  COUNT(DISTINCT o.order_id) AS orders,', { ax: 0.4, hold: 1300 });
    await hoverLine('  SUM(o.total) AS sales,', { ax: 0.4, hold: 1300 });
    await hoverLine("WHERE FORMAT_DATE('%Y-%m', o.order_date)", { ax: 0.5, hold: 1400 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('11:12');
    caret();
    Caption.set('レビューを手元のターミナルでも実行して、全部の出力を読む');
    await S.cmd(REVIEW, 'rev1');
    Caption.issue('全期間を読む', '注文と明細の 1,461 パーティションを全部読む：FORMAT_DATE で包んだため');
    Issue.show(termRows(/読み取り量|全期間を読む/, 1100, 10), 'フックを通っていた');
    await wait(3800);
    Issue.hide();
    Caption.issue('二重計上', '売上が元の注文の 3.76 倍。書式は OK・行数も 36 行で、見た目ではわからない');
    Issue.show(termRows(/突き合わせ|3\.76 倍/, 1100, 10), '3.76 倍');
    await wait(4000);
    Issue.hide();
  });

  /* 4 — the hook (mistake 2: it only read the text) */
  scene('hook', async () => {
    Caption.step(4);
    skip('11:16');
    await Code.panel(false);
    await Code.openFile(HOOK, { top: 0 });
    Caption.issue('フック', 'フックは「WHERE」と「order_date」の文字だけを見ていた：FORMAT_DATE でも通る');
    await hoverLine('if "WHERE" in sql.upper() and "order_date" in sql:', { ax: 0.45, hold: 2600 });
    await Code.openFile(GTEST, { top: 0 });
    Caption.set('先にテストへ、今回すり抜けた形（FORMAT_DATE で月を比べる）を足す');
    await typeAfter('f"SELECT store_code, SUM(total) AS sales FROM {ORDERS} GROUP BY store_code",', F.typed.caseOk, { kps: 18 });
    await Code.save();
    check(GTEST, F.want[GTEST], 'gtest');
    Code.mark(GTEST, 'M');
    await Code.panel(true, { tall: true });
    skip('11:20');
    caret();
    await S.cmd('pytest tests/test_guard.py', 't3', { gap: 30 });
    await termScroll(/AssertionError: 止まらなかった/);
    Caption.issue('フック', '足した形で失敗：フックは止めなかった（終了コード 0）');
    Issue.show(termRows(/^E\s+AssertionError: 止まらなかった/, 900, 30), '止まらなかった');
    await wait(3000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(HOOK);
    Caption.set('フックもレビューと同じ dry run で確かめる（パーティションの数・読み取り量。tools/sql_rules.py）');
    await typeAfter('import sys', F.typed.hookImp, { kps: 18 });
    await retype('"""決まりに合わない点（なければ空）"""', 'return ["パーティションの列（order_date）で絞っていない"]', F.typed.hookBody, { kps: 17 });
    await Code.save();
    check(HOOK, F.want[HOOK], 'hook');
    Code.mark(HOOK, 'M');
    await hoverLine('    return scan(sql)[1]', { ax: 0.4, hold: 1400 });
    await Code.openFile('tools/sql_rules.py', { top: 0 });
    Caption.set('sql_rules.py：全部のパーティションを読むテーブルと、1 GB を超える読み取りを問題にする');
    await hoverLine('for t in r["tables"] if t["partitioned"] and t["parts"] == t["parts_total"]', { ax: 0.5, hold: 1900 });
    await Code.panel(true, { tall: true });
    skip('11:24');
    caret();
    await S.cmd('pytest tests/test_guard.py', 't4', { gap: 30 });
    Caption.fixed('3 件とも合格：全期間を読むクエリは止まり、日付の範囲で絞ったクエリは通る');
    Issue.ok(termRows(/3 passed/, 900, 3), '3 件合格');
    await readHold(2200);
    Issue.hide();
  });

  /* 5 — the grain: CLAUDE.md rule 4, Claude Code rewrites; all checks, the commit */
  scene('grain', async () => {
    Caption.step(5);
    skip('11:28');
    await Code.panel(false);
    await Code.openFile(RULES);
    Caption.set('誤りはルールに足す：金額はその金額のテーブルの粒度で合計し、細かいテーブルは先に集計する');
    await typeAfter('3. `sql/mart/` のファイルの先頭に', F.typed.rule4, { kps: 14 });
    await Code.save();
    check(RULES, F.want[RULES], 'rules');
    Code.mark(RULES, 'M');
    await Code.panel(true, { tall: true });
    await TT.pick('claude');
    skip('11:30');
    Caption.set('Claude Code に直してもらう');
    await ask(ASK2);
    await think(1200);
    await out([CC.tool('Read', 'CLAUDE.md'), ...CC.res([`Read ${Code.files[RULES].lines.length - 1} lines`]), ' ']);
    await out([CC.say('売上が元のテーブルの 3.76 倍になっています。明細との結合で行が増えていないか確かめます。'), ' ']);
    await think(1100);
    skip('11:31');
    const blocked = Out('h1');
    await out([CC.mcp('run_query', `sql: "${short(F.typed.joinBad)}"`, false),
      ...CC.res([`<span class="ccr">PreToolUse:mcp__bigquery__run_query hook error: [python .claude/hooks/sql_guard.py]:</span>`, ...blocked]), ' ']);
    Caption.fixed('直したフックが Claude の FORMAT_DATE のクエリを止め、理由を返した（実際のフックの出力）');
    Issue.ok(termRows(/hook error|全期間を読む|書き直してください/, 1300, 14), 'フックが止めた');
    await readHold(3400);
    Issue.hide();
    await think(1200);
    await out([CC.say('フックに止められました。FORMAT_DATE で包むとパーティションが絞り込まれないので、order_date そのもので絞って書き直します。'), ' ']);
    await out([CC.mcp('run_query', `sql: "${short(F.typed.joinOk)}"`), ...CC.res(runRows('cRun2')), ' ']);
    await think(1500);
    await out([CC.say('注文 40,376 件が明細と結合すると 117,056 行になり、total が明細の行の数だけ足されていました（ルール 4）。明細を先に注文ごとに集計してから結合します。'), ' ']);
    Caption.issue('二重計上', '注文 40,376 件が明細との結合で 117,056 行に：total が明細の行数だけ足された');
    await readHold(3200);
    skip('11:33');
    await think(1400);
    setFile(MART, F.typed.martV2);
    Code.mark(MART, 'U');
    await out([CC.tool('Update', MART), ...CC.res([`Updated ${esc(MART)} with ${adds} additions and ${dels} removals`, ...diffLines()]), ' '], 50);
    Caption.set('Claude の修正：明細は CTE で先に注文ごとに集計し、パーティションは order_date そのもので絞る');
    await readHold(4200);
    skip('11:34');
    await out([CC.tool('Bash', REVIEW), ...CC.res(runRows('rev2')), ' ']);
    await out([CC.say('レビューはすべて OK です（売上は元のテーブルと同じ 195,954,706、読み取り量は 3 か月分の 5.45 MB）。差分を確認してください。コミットはしていません。')]);
    done();
    Caption.fixed('レビューはすべて OK：売上が元の注文と一致・読み取りは 3 か月分だけ（5.45 MB）');
    Issue.ok(termRows(/^\s+(OK|問題なし)|OK  /, 1100, 12), '問題なし');
    await readHold(3000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(MART, { top: 0 });
    Caption.set('人が差分を読む：明細の集計（CTE）・日付の絞り込み・客数の数え方');
    await hoverLine('WITH items AS (  -- 明細は先に注文ごとに集計する', { ax: 0.5, hold: 1700 });
    await hoverLine('LEFT JOIN items AS i ON i.order_id = o.order_id', { ax: 0.5, hold: 1400 });
    await hoverLine("WHERE o.order_date BETWEEN '2026-08-01' AND '2026-10-31'", { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('11:40');
    caret();
    await S.cmd('pytest', 't5', { gap: 30 });
    Caption.fixed('7 件すべて合格：MCP は読み取り専用・フックは全期間を止める・mart はレビューを通る');
    Issue.ok(termRows(/7 passed/, 900, 3), 'すべて合格');
    await readHold(2400);
    Issue.hide();
    skip('11:41');
    Caption.set('コミットは人がする（Claude Code には許可していない）。変えたファイルを確かめてから');
    caret();
    await S.cmd('git status --short', 'status1', { gap: 40 });
    await readHold(1600);
    caret();
    await Term.run('git add -A', [], { gap: 10 });
    await jcmd(`git commit -m "${F.typed.commitMsg}"`, 'commit1', { gap: 40 });
    Code.clearStatus();
    Caption.fixed('コミットした：mart・読み取り専用の MCP サーバー・dry run のフック・テスト・ルール');
    Issue.ok(termRows(/files changed/, 1000, 4), '6 ファイル');
    await readHold(2400);
    Issue.hide();

    skip('11:42');
    Caption.set('BigQuery のコンソールで mart を見る（画面は再現。中身はローカルで実際に作ったテーブル）');
    await Win.switchTo('browser');
    const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
    await Browser.typeUrl(URL);
    await Con.go('BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール', URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('mart').querySelector('.tw'));
    BQ.tree(tree({ mart: 1 }));
    await wait(300);
    const fq = 'mart.store_sales_monthly';
    await Con.click(BQ.node(fq));
    BQ.tree(tree({ mart: 1 }, fq));
    const t = T(fq);
    const when = '2026/11/08 11:34:20 UTC+9';
    BQ.table('store_sales_monthly', {
      name: 'store_sales_monthly', kind: t.kind, tab: 'プレビュー',
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: 'NULLABLE' })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', when], ['最終更新日時', when], ['データのロケーション', 'asia-northeast1']],
      storage: [['行数', fmt(t.rows)], ['論理バイト数合計', t.bytesH]],
      preview: { ...t.preview, num: t.preview.cols.map((c, i) => (/orders|sales|items|avg/.test(c) ? i : -1)).filter((i) => i >= 0) },
    });
    Browser.setTitle(Con.TAB, 'store_sales_monthly – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`mart.store_sales_monthly：12 店舗 × 3 か月（${fmt(t.rows)} 行）。売上は元の注文と同じ合計`);
    await wait(4200);
    Caption.set('AI の SQL は、読み取り専用の MCP・実行前のフック・機械のレビュー・人の確認で止める');
    await wait(4200);
    Caption.set('見つかった誤りは CLAUDE.md のルールとテストに足し、次の依頼から防ぐ');
    await wait(4200);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + F.typed.seedOrders + F.typed.martV2 + F.typed.mcpTest.join('\n') + '╭╮╰╯│─⏺⎿✻❯✔·…',
    async prepare() {
      Term.keep = 260;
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
