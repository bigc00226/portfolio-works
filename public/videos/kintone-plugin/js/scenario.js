/*
 * Timeline: a kintone plug-in in JavaScript (self-developed, fictional data) — ~8 minutes: the design (cli-kintone's
 * template, the dev app, the kintone stand-in, the Cabinet Office's holiday CSV) → the business days (mistake 1:
 * toISOString is the date in UTC — 0:00 in Japan is the day before, every due date one day early) → the holidays
 * (mistake 2: the CSV writes 2026/1/1 without zeros — 元日 is missed, 11/23 matched by luck) → the package (the signing
 * key and the plug-in ID, upload, the plug-in's settings screen, 「アプリを更新」, a request from a shop) → the year end
 * (mistake 3: 12/29–1/3 are not national holidays — only 元日 is; the company holidays in the plug-in's settings) → the list.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js) and every kintone screen
 * (js/site-snapshot.js: the stand-in tools/kintone-local — a reconstructed look — with this plug-in running in it).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, META = window.RUNS.meta;
  const { wait, Caption, Issue, Keycap, Win } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S } = window.Data;
  const { App, go, link, pick, type, ime, inApp, Srv } = window.KT;
  const EIGYOBI = 'js/eigyobi.js', DESKTOP = 'js/desktop.js', CONFIG = 'js/config.js', HTML = 'html/config.html';
  const HOLIDAYS = 'scripts/holidays.mjs', TESTS = 'tests/eigyobi.test.js', CSS = 'css/config.css', MANIFEST = 'manifest.json';
  const HOLIDAYS_JS = 'js/holidays.js';
  const PS = 'PS C:\\dev\\eigyobi-plugin> ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '（その日の日本時間の日付）': { r: '(sonohinonihonjikannohiduke)', segs: ['（その', '日の', '日本時間の', '日付）'] },
    '祝日は数えない：勤労感謝の日（': { r: 'shukujitsuhakazoenai:kinroukanshanohi(', segs: ['祝日は', '数えない：', '勤労感謝の日（'] },
    '）': { r: ')', segs: ['）'] },
    '祝日は数えない：元日': { r: 'shukujitsuhakazoenai:ganjitsu', segs: ['祝日は', '数えない：', '元日'] },
    '（ゼロで埋めていない）': { r: '(zerodeumeteinai)', segs: ['（ゼロで', '埋めていない）'] },
    '会社の休業日（設定の': { r: 'kaishanokyuugyoubi(setteino', segs: ['会社の', '休業日', '（設定の'] },
    '行に': { r: 'gyouni', segs: ['行に'] },
    '日か「開始〜終了」）を日付の': { r: 'nichika[kaishi~shuuryou])wohidukeno', segs: ['日か', '「開始〜終了」）', 'を', '日付の'] },
    'に。〜は': { r: 'ni.~ha', segs: ['に。', '〜は'] },
    '～': { r: '~', segs: ['～'] },
    'や': { r: 'ya', segs: ['や'] },
    'でもよい': { r: 'demoyoi', segs: ['でもよい'] },
    '〜～': { r: '~~', segs: ['〜', '～'] },
    '会社の休業日は数えない：年末年始（': { r: 'kaishanokyuugyoubihakazoenai:nenmatsunenshi(', segs: ['会社の', '休業日は', '数えない：', '年末年始（'] },
    '〜': { r: '~', segs: ['〜'] },
    'の': { r: 'no', segs: ['の'] },
    '会社の休業日': { r: 'kaishanokyuugyoubi', segs: ['会社の', '休業日'] },
    '日（': { r: 'nichi(', segs: ['日（'] },
    '）か、期間（': { r: ')ka,kikan(', segs: ['）か、', '期間（'] },
    '）。': { r: ').', segs: ['）。'] },
    '休業日の書き方が違います：': { r: 'kyuugyoubinokakikatagachigaimasu:', segs: ['休業日の', '書き方が', '違います：'] },
    // the screen
    '階': { r: 'kai', segs: ['階'] },
    'トイレの水が止まらない': { r: 'toirenomizugatomaranai', segs: ['トイレの', '水が', '止まらない'] },
    '男子トイレ': { r: 'danshitoire', segs: ['男子', 'トイレ'] },
    '奥の個室の水が流れっぱなし。元栓は閉めて「使用中止」の貼り紙をしています。': { r: 'okunokoshitsunomizuganagareppanashi.motosenhashimete[shiyouchuushi]noharigamiwoshiteimasu.', segs: ['奥の', '個室の', '水が', '流れっぱなし。', '元栓は', '閉めて', '「使用中止」の', '貼り紙を', 'しています。'] },
  };
  S.init({ JA, unit: '  ' });
  const { skip, hoverLine, retype, typeAfter, termRows, termScroll, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  const ja = (text) => K.codeScript([text], JA);
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }
  /** the terminal panel up (tall); the code scrolls first so that the caret stays above it */
  async function panelUp() {
    const p = document.querySelector('#vsPanel');
    const ln = Code.ins ? Code.ins.line : -1;
    if (!p.classList.contains('show') && ln >= 0) {
      const rows = Code.rows() - Math.ceil(360 / 21);
      if (ln > Code.top + rows - 3) await Code.scrollTo(Math.max(0, ln - rows + 5), 500);
    }
    await Code.panel(true, { tall: true });
  }
  /** types at the end of the active file (its last line is the empty one after the final newline) */
  async function appendEnd(lines, o = {}) {
    const last = Code.files[Code.active].lines.length - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, 0);
    await Code.type(S.code(lines), { kps: o.kps || 26 });
  }
  /** types lines below the first line from `needle` on that is exactly `end` (e.g. the `  }` closing a function) */
  async function typeBelow(needle, end, lines, o = {}) {
    const L = Code.files[Code.active].lines;
    let b = Code.find(needle).line;
    while (b < L.length && L[b] !== end) b++;
    await Code.reveal(b, 500);
    await Code.newLineAfter(b);
    await Code.type(S.code(lines, { after: L[b] }), { kps: o.kps || 26 });
  }
  /** drag over `text` (searched from the line containing `from`) and type `script` over it */
  async function over(text, script, from) {
    const at = from ? Code.find(from).line : 0;
    await Code.overwrite(text, script, { from: at });
  }
  async function cls() {
    await Term.run('cls', [], { gap: 10 });
    Term.lines.length = 0;
    caret();
  }
  /** a <select> of the plug-in's settings screen: clicked, the option picked */
  async function pickSel(sel, value) {
    const s = App.$(sel);
    await D.clickUi(s, { kind: 'hand', after: 160 });
    s.value = value;
    await wait(380);
  }
  /** VS Code ⇄ Chrome (the taskbar) */
  const toBrowser = () => Win.switchTo('browser');
  const toCode = () => Win.switchTo('code');
  const due = () => inApp('.kl-field[data-code="対応期限"]');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の「修繕依頼」アプリ。対応期限は総務が手で数えていた');
    await hoverLine('- 期限は **受付日の次の営業日から数えて N 営業日目**', { ax: 0.4, hold: 2000 });
    Caption.set('営業日でない日：土日と国民の祝日。総務からは「年末年始 12/29〜1/3 も休み」と聞いている');
    await hoverLine('- 営業日でない日：', { ax: 0.4, hold: 1700 });
    await hoverLine('- 祝日は内閣府の「国民の祝日」の CSV から作る', { ax: 0.4, hold: 1500 });
    Caption.set('フィールドと営業日数はプラグインの設定画面で選ぶ（ほかのアプリでも使える）');
    await hoverLine('- 使うフィールドと営業日数は、プラグインの設定で選ぶ', { ax: 0.4, hold: 1500 });
    Caption.set('cli-kintone の plugin init（JavaScript のテンプレート）で作った');
    await hoverLine('- `cli-kintone plugin init`', { ax: 0.4, hold: 1300 });
    await Code.openFile(MANIFEST, { top: 0 });
    Caption.set('manifest.json：画面の JavaScript（祝日 → 営業日の計算 → 画面の処理の順）と設定画面');
    await hoverLine('"js/holidays.js",', { ax: 0.5, hold: 1500 });
    await hoverLine('"html": "html/config.html",', { ax: 0.5, hold: 1300 });
    await Code.openFile('devtools/apps.mjs', { top: 0 });
    Caption.set('開発用のアプリ：受付日（初期値は今日）・緊急度（高・中・低）・対応期限。コードは本番と同じ');
    await hoverLine("受付日: { type: 'DATE'", { ax: 0.45, hold: 1500 });
    await hoverLine("緊急度: { type: 'DROP_DOWN'", { ax: 0.45, hold: 1300 });
    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('11:27');
    Caption.set('開発用のアプリとデータ（これまでの修繕依頼 15 件・架空）を作る');
    await S.cmd('npm run seed', 'seed', { gap: 40 });
    addDir('dev-data', 'devtools');
    Code.addFile('dev-data/apps.json', META.appsJson);
    await readHold(800);
    skip('11:28');
    Caption.set('開発用の kintone を別のターミナルで起動（kintone-local：仕様どおりに動く代わり・自作）');
    await TT.add(Srv.name, PS);
    await Term.run('npm run kintone', Out('srv0'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(1400);
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(HOLIDAYS, { top: 0 });
    Caption.set('祝日は内閣府の CSV（data/ に保存。Shift_JIS）から js/holidays.js を作る。日付は 2026/11/23 の形');
    await hoverLine("const csv = new TextDecoder('shift_jis')", { ax: 0.5, hold: 1700 });
    await hoverLine("holidays[date.replaceAll('/', '-')] = name;", { ax: 0.5, hold: 1800 });
    await panelUp();
    skip('11:31');
    caret();
    await S.cmd('npm run holidays', 'hol1', { gap: 40 });
    Code.addFile(HOLIDAYS_JS, META.holidays1);
    Caption.set('2025 年からの祝日 54 日分');
    await readHold(1200);
  });

  /* 2 — the business days (mistake 1: toISOString is the date in UTC) */
  scene('days', async () => {
    Caption.step(2);
    skip('11:33');
    await Code.panel(false);
    await Code.openFile(EIGYOBI, { top: 0 });
    Caption.set('営業日の計算は eigyobi.js に。画面では <script> で、テストでは require で読む（同じファイル）');
    await hoverLine('(function (root, factory) {', { ax: 0.4, hold: 1700 });
    Caption.set('受付日の次の日から 1 日ずつ進めて、営業日だけ数える');
    await hoverLine('function addBusinessDays(start, n) {', { ax: 0.4, hold: 1700 });
    await hoverLine('return d.toISOString().slice(0, 10);', { ax: 0.5, hold: 1400 });
    await Code.openFile(TESTS, { top: 0 });
    Caption.set('テスト（node:test）：金曜 11/13 に受付 → 3 営業日目は水曜 11/18。月末をまたぐ場合も');
    await hoverLine("assert.equal(addBusinessDays('2026-11-13', 3), '2026-11-18');", { ax: 0.5, hold: 1800 });
    await panelUp();
    skip('11:36');
    caret();
    await S.cmd('npm test', 't1', { gap: 30 });
    await termScroll(/actual: '2026-12-06'/);
    Caption.issue('営業日', '2 件とも失敗：11/18 のはずが 11/17、12/07 のはずが 12/06。どれも 1 日早い');
    Issue.show(termRows(/actual: '2026-12-06'|expected: '2026-12-07'/, 700, 40), '1 日早い');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(EIGYOBI);
    Caption.issue('営業日', 'toISOString は UTC の日付。日本時間の 11/18 0:00 は UTC では 11/17 15:00 → 前の日');
    await hoverLine('return d.toISOString().slice(0, 10);', { ax: 0.5, hold: 2800 });
    Caption.set('日付は getFullYear・getMonth・getDate（その日の日本時間の日付）から作る');
    await over("'YYYY-MM-DD' */", ja("'YYYY-MM-DD'（その日の日本時間の日付） */"), "/** Date → 'YYYY-MM-DD'");
    await retype('    return d.toISOString().slice(0, 10);', '    return d.toISOString().slice(0, 10);', F.typed.toKey, { kps: 24 });
    await Code.save();
    check(EIGYOBI, F.want[EIGYOBI][0], 'toKey');
    await panelUp();
    skip('11:39');
    await cls();
    await S.cmd('npm test', 't2', { gap: 30 });
    Caption.fixed('2 件とも合格：11/13 → 11/18、11/30 → 12/07');
    Issue.ok(termRows(/pass 2/, 600, 12), '合格');
    await readHold(1600);
    Issue.hide();
  });

  /* 3 — the holidays (mistake 2: the CSV's 2026/1/1 is not padded) */
  scene('holidays', async () => {
    Caption.step(3);
    skip('11:40');
    await Code.panel(false);
    await Code.openFile(TESTS);
    Caption.set('祝日のテストを足す：勤労感謝の日（11/23・月）と、元日（2027/1/1・金）');
    await appendEnd(F.typed.tHolidays, { kps: 26 });
    await Code.save();
    check(TESTS, F.want[TESTS][0], 'tHolidays');
    await panelUp();
    skip('11:42');
    await cls();
    await S.cmd('npm test', 't3', { gap: 30 });
    await termScroll(/actual: '2027-01-01'/);
    Caption.issue('祝日', '勤労感謝の日は合格。元日だけ失敗：1/1 を営業日として数えて 2027-01-01 になる');
    Issue.show(termRows(/actual: '2027-01-01'|expected: '2027-01-04'/, 700, 40), '元日が営業日に');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(HOLIDAYS_JS, { top: 0 });
    Caption.issue('祝日', 'キーが 2027-1-1：CSV の日付は月と日をゼロで埋めていない（2026/1/1 の形）');
    const k = Code.find('"2027-1-1"');
    if (k) await Code.reveal(k.line, 500);
    Issue.show(S.codeRect('"2027-1-1"', null, 420), '2027-1-1');
    await wait(2200);
    Issue.hide();
    Caption.set('11/23 は月も日も 2 桁なので、たまたま合っていた');
    Issue.ok(S.codeRect('"2027-11-23"', null, 420), '2 桁は合う');
    await wait(1800);
    Issue.hide();
    await Code.openFile(HOLIDAYS);
    Caption.set('年・月・日に分けて、月と日を 2 桁にそろえる');
    await retype("  const [y] = date.split('/');", "  const [y] = date.split('/');", F.typed.split, { kps: 24 });
    await retype("  holidays[date.replaceAll('/', '-')] = name;", "  holidays[date.replaceAll('/', '-')] = name;", F.typed.key, { kps: 24 });
    await Code.save();
    check(HOLIDAYS, F.want[HOLIDAYS][0], 'holidays');
    await panelUp();
    skip('11:45');
    await cls();
    await S.cmd('npm run holidays', 'hol2', { gap: 40 });
    Code.setText(HOLIDAYS_JS, META.holidays2);
    Caption.fixed('作り直した：2025-01-01〜2027-11-23');
    await readHold(900);
    skip('11:46');
    caret();
    await S.cmd('npm test', 't4', { gap: 30 });
    Caption.fixed('4 件とも合格：元日の次の営業日は 1/4（月）');
    Issue.ok(termRows(/pass 4/, 600, 12), '合格');
    await readHold(1500);
    Issue.hide();
  });

  /* 4 — the package and the plug-in's settings */
  scene('package', async () => {
    Caption.step(4);
    skip('11:48');
    await cls();
    Caption.set('プラグインは秘密鍵で署名する。鍵を作る（最初の 1 回だけ）');
    await S.cmd('npm run keygen', 'keygen', { gap: 40 });
    Code.addFile('private.ppk', '');
    await readHold(700);
    await Code.panel(false);
    await Code.openFile('.gitignore', { top: 0 });
    Caption.set('プラグイン ID は鍵で決まる。なくすと更新できないので、リポジトリに入れずチームで保管');
    await hoverLine('private.ppk', { ax: 0.3, hold: 2200 });
    await panelUp();
    skip('11:49');
    caret();
    await S.cmd('npm run build', 'build1', { gap: 40 });
    addDir('dist', 'html');
    Code.addFile('dist/plugin.zip', '');
    await readHold(600);
    caret();
    Caption.set('kintone に読み込む（cli-kintone plugin upload）');
    await S.cmd('npm run upload', 'upload1', { gap: 40 });
    Issue.ok(termRows(/Plugin is installed successfully/, 700, 4), '読み込んだ');
    await readHold(1400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('devtools/add-plugin.mjs', { top: 0 });
    Caption.set('アプリに追加：本番は「アプリの設定 → プラグイン → 追加する」。ここでは REST API で');
    await hoverLine('// プラグイン ID は署名の鍵で決まる', { ax: 0.4, hold: 2000 });
    await panelUp();
    skip('11:50');
    caret();
    await S.cmd('npm run add-plugin', 'add', { gap: 40 });
    await TT.pick(Srv.name);
    Srv.print('srv1');
    await readHold(1100);
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(CONFIG, { top: 0 });
    Caption.set('設定画面：フィールドの一覧を REST API で読んで、選択肢にする');
    await hoverLine("const url = kintone.api.url('/k/v1/preview/app/form/fields.json', true);", { ax: 0.5, hold: 1600 });
    Caption.set('設定の値は文字列だけ：日数は JSON の文字列にして保存');
    await hoverLine('days: JSON.stringify(days),', { ax: 0.5, hold: 1800 });

    /* the settings screen in the browser */
    skip('11:51');
    await toBrowser();
    await Browser.typeUrl(App.url('set1'));
    await go('set1');
    Caption.set('アプリの設定 → プラグイン：追加した「営業日で期限を入れる」。歯車から設定画面へ');
    await link('.kl-set-gear', 'conf1');
    Caption.set('プラグインの設定画面（html/config.html と js/config.js）。フィールドを選ぶ');
    await pickSel('.js-received', '受付日');
    await pickSel('.js-urgency', '緊急度');
    App.swap('conf2');
    for (const sel of ['input[data-option="高"]', 'input[data-option="中"]', 'input[data-option="低"]']) App.$(sel).value = '';
    App.$('.js-due').value = '';
    await App.reveal('.js-days', 0.35);
    Caption.set('緊急度の選択肢（高・中・低）ごとに営業日数：高 1・中 3・低 5');
    await type(App.$('input[data-option="高"]'), '1', { kps: 6 });
    await type(App.$('input[data-option="中"]'), '3', { kps: 6 });
    await type(App.$('input[data-option="低"]'), '5', { kps: 6 });
    await pickSel('.js-due', '対応期限');
    await readHold(600);
    await link('.kintoneplugin-button-dialog-ok', 'set2');
    Caption.set('保存しただけでは運用環境に反映されない。「アプリを更新」で反映');
    Issue.ok(inApp('.kl-set-note'), 'まだ反映されていない');
    await readHold(1800);
    Issue.hide();
    skip('11:53');
    await link('#kl-deploy', 'list1');

    /* a request from a shop */
    skip('11:54');
    Caption.set('店舗からの依頼を入れてみる');
    await link('.kl-add', 'new1');
    Caption.fixed('受付日は今日 11/13（金）、緊急度は中 → 対応期限 11/18（水）が入った（手では変えられない）');
    Issue.ok(due(), '11/18');
    await readHold(2400);
    Issue.hide();
    Caption.set('依頼の中身を入れる（駅前店のトイレ）');
    await ime('件名', ja('2 階 トイレの水が止まらない'), { kps: 14 });
    await pick('店舗', '駅前店');
    await ime('場所', ja('2 階 男子トイレ'), { kps: 14 });
    await ime('内容', ja('奥の個室の水が流れっぱなし。元栓は閉めて「使用中止」の貼り紙をしています。'), { kps: 18, tab: false });
    Caption.set('水が止まらないので緊急度は高に');
    await pick('緊急度', '高');
    App.swap('new1b');
    Caption.fixed('緊急度を高にすると、対応期限は次の営業日 11/16（月）に');
    Issue.ok(due(), '11/16');
    await readHold(2000);
    Issue.hide();
    skip('11:56');
    await link('#kl-save', 'show16');
    await readHold(900);

    /* the year end (mistake 3: 12/29–1/3 are not national holidays) */
    skip('11:57');
    await link('.kl-crumb a', 'list1b');
    await link('.kl-add', 'new2a');
    Caption.set('年末に受け付けた場合も見ておく：受付日 12/25（金）・緊急度は中');
    await type('受付日', '2026-12-25', { kps: 12 });
    App.swap('new2');
    Caption.issue('年末年始', '対応期限が 12/30 に。総務によると 12/29〜1/3 は会社が休み');
    Issue.show(due(), '12/30 は休み');
    await wait(3600);
    Issue.hide();
  });

  /* 5 — the company holidays, then the list */
  scene('yearend', async () => {
    Caption.step(5);
    skip('11:58');
    await toCode();
    await Code.openFile(HOLIDAYS_JS);
    const k = Code.find('"2026-11-23"');
    if (k) await Code.reveal(k.line, 500);
    Caption.issue('年末年始', '国民の祝日に年末年始はない（元日だけ）。会社の休業日はプラグインの設定で入れる');
    Issue.show(S.codeRect('"2026-11-23"', '"2027-01-01"', 420), '12/29〜1/3 はない');
    await wait(3400);
    Issue.hide();
    await Code.openFile(EIGYOBI);
    Caption.set('設定の休業日を日付の Set に。Windows の IME の「～」も「〜」と同じに扱う');
    await typeBelow('function fromKey(key) {', '  }', F.typed.closedFn, { kps: 28 });
    Caption.set('営業日の判定に会社の休業日を足す');
    await over('function isBusinessDay(d) {', 'function isBusinessDay(d, closed) {');
    await retype('    return !HOLIDAYS[toKey(d)];', '    return !HOLIDAYS[toKey(d)];', F.typed.isRet, { kps: 26 });
    await over('function addBusinessDays(start, n) {', 'function addBusinessDays(start, n, closed = new Set()) {');
    await over('if (isBusinessDay(d)) left--;', 'if (isBusinessDay(d, closed)) left--;');
    await over('{ toKey, fromKey, isBusinessDay', '{ toKey, fromKey, closedDays, isBusinessDay');
    await Code.save();
    check(EIGYOBI, F.want[EIGYOBI][1], 'closedFn');
    await Code.openFile(TESTS);
    Caption.set('テスト：12/25 に受付 → 12/28 が 1 日目、1/4・1/5 で 3 営業日目。～ で書いても同じ');
    await over('{ addBusinessDays }', '{ addBusinessDays, closedDays }');
    await appendEnd(F.typed.tClosed, { kps: 28 });
    await Code.save();
    check(TESTS, F.want[TESTS][1], 'tClosed');
    await panelUp();
    skip('12:03');
    await cls();
    await S.cmd('npm test', 't5', { gap: 30 });
    Caption.fixed('5 件とも合格');
    Issue.ok(termRows(/pass 5/, 600, 12), '合格');
    await readHold(1200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(DESKTOP);
    Caption.set('画面：設定の休業日を読んで、期限の計算に渡す');
    await typeAfter('const days = JSON.parse(config.days);', F.typed.dClosed, { kps: 26 });
    await retype("      received && n !== undefined ? Eigyobi.addBusinessDays(received, n) : '';", "      received && n !== undefined ? Eigyobi.addBusinessDays(received, n) : '';", F.typed.dDue, { kps: 26 });
    await Code.save();
    check(DESKTOP, F.want[DESKTOP][0], 'desktop');
    await Code.openFile(HTML);
    Caption.set('設定画面に「会社の休業日」の欄');
    await typeBelow('<div class="kintoneplugin-label">緊急度ごとの営業日数</div>', '    </div>', F.typed.hClosed, { kps: 30 });
    await Code.save();
    check(HTML, F.want[HTML][0], 'html');
    await Code.openFile(CSS);
    await appendEnd(F.typed.cssClosed, { kps: 34 });
    await Code.save();
    check(CSS, F.want[CSS][0], 'css');
    await Code.openFile(CONFIG);
    Caption.set('保存の前に書き方を確かめる（日付か「日付〜日付」）。休業日も文字列のまま保存');
    await typeAfter("const daysEl = document.querySelector('.js-days');", F.typed.cEl, { kps: 28 });
    await typeAfter('const saved = config.days ? JSON.parse(config.days) : {};', F.typed.cLoad, { kps: 28 });
    await typeAfter('e.preventDefault();', F.typed.cCheck, { kps: 28 });
    await typeAfter('days: JSON.stringify(days),', F.typed.cSave, { kps: 28 });
    await Code.save();
    check(CONFIG, F.want[CONFIG][0], 'config');
    await Code.openFile(MANIFEST, { top: 0 });
    Caption.set('バージョンを 2 に（読み込むと、同じプラグインの更新になる）');
    await over('"version": 1,', '"version": 2,');
    await Code.save();
    check(MANIFEST, F.want[MANIFEST][0], 'manifest');
    await panelUp();
    skip('12:04');
    await cls();
    await S.cmd('npm run lint', 'lint', { gap: 40 });
    Caption.fixed('ESLint（@cybozu/eslint-config）も問題なし');
    await readHold(900);
    skip('12:05');
    caret();
    await S.cmd('npm run build', 'build2', { gap: 40 });
    caret();
    await S.cmd('npm run upload', 'upload2', { gap: 40 });
    Caption.fixed('同じプラグイン ID のまま、バージョン 1 → 2 に更新');
    Issue.ok(termRows(/Current version: 1|Target version: 2/, 700, 6), '1 → 2');
    await readHold(1800);
    Issue.hide();
    await TT.pick(Srv.name);
    Srv.print('srv3');
    await readHold(700);
    await TT.pick('powershell');

    /* the settings again */
    skip('12:06');
    await toBrowser();
    await Browser.typeUrl(App.url('set3'));
    await go('set3');
    await link('.kl-set-gear', 'conf3');
    await App.reveal('.js-closed', 0.4);
    Caption.set('設定画面に「会社の休業日」。前に保存した日数はそのまま。年末年始を期間で入れる');
    await ime(App.$('.js-closed'), ja('2026-12-29〜2027-01-03'), { kps: 14, tab: false });
    App.swap('conf4');
    await App.reveal('.js-closed', 0.4, 10);
    await readHold(700);
    await link('.kintoneplugin-button-dialog-ok', 'set4');
    skip('12:08');
    await link('#kl-deploy', 'list2');
    await link('.kl-add', 'new3a');
    Caption.set('もう一度、受付日 12/25・緊急度は中');
    await type('受付日', '2026-12-25', { kps: 12 });
    App.swap('new3');
    Caption.fixed('対応期限は 2027/1/5（火）：12/28 が 1 日目、休み明けの 1/4・1/5');
    Issue.ok(due(), '1/5');
    await readHold(2600);
    Issue.hide();

    /* the list */
    skip('12:10');
    await link('.kl-crumb a', 'list3');
    Caption.set('一覧：さっきの依頼 SHUZEN-16（緊急度 高 → 対応期限 11/16）');
    Issue.ok(inApp('tr[data-id="16"]'), 'プラグインが入れた');
    await readHold(2200);
    Issue.hide();
    Caption.set('手で数えていたころの SHUZEN-7：文化の日（11/3）も数えて 11/04（正しくは 11/05）');
    await App.reveal('tr[data-id="7"]', 0.45);
    Issue.show(inApp('tr[data-id="7"]'), '11/3 を数えていた');
    await wait(3000);
    Issue.hide();
    Caption.set('日付は日本時間の日付で、祝日の CSV は月日をそろえて、会社の休業日は設定で');
    await wait(4200);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F.files).join('') + META.holidays1 + META.appsJson,
    async prepare() {
      Term.keep = 400;
      Term.prompt = PS;
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      window.KT.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
