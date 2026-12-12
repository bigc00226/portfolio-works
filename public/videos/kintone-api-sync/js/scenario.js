/*
 * Timeline: a nightly sync from the core system's customer CSV to kintone (self-developed, fictional data) — ~7 minutes:
 * the design (the CSV, the 取引先マスタ app with 12,180 records, the kintone stand-in) → the read (mistake 1: a
 * hand-written offset loop — offset may not be over 10,000; getAllRecords reads by record ID) → the update (mistake 2:
 * "1,200,000" typed by hand in the core system stops updateAllRecords after 10,000 of 12,180 records — 2,000 per
 * bulkRequest, the chunks before it stay; the amounts made numbers, the unreadable ones reported) → the sales team's
 * 担当営業 (mistake 3: every record, every column — the 担当営業 changed in kintone went back; only the core system's
 * columns, only what changed) → once more (nothing changes).
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js) and every kintone screen
 * (js/site-snapshot.js: the stand-in tools/kintone-local — a reconstructed look — with the records the sync wrote).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES;
  const { wait, Caption, Issue, Keycap, Win } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S } = window.Data;
  const { App, go, link, inApp, Srv } = window.KT;
  const SYNC = 'src/sync.ts', RECORD = 'src/record.ts', TESTS = 'tests/record.test.ts';
  const PS = 'PS C:\\dev\\torihiki-sync> ';
  const CSV = 'data\\torihiki_20261110.csv';
  const SYNC_CMD = 'npm run sync -- data/torihiki_20261110.csv';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'の取引先を全件（': { r: 'notorihikisakiwozenken(', segs: ['の', '取引先を', '全件（'] },
    'は': { r: 'ha', segs: ['は'] },
    'までなので、レコード': { r: 'madenanode,reko-do', segs: ['までなので、', 'レコード'] },
    'の順に': { r: 'nojunni', segs: ['の', '順に'] },
    '件ずつ：': { r: 'kenzutsu:', segs: ['件', 'ずつ：'] },
    '）': { r: ')', segs: ['）'] },
    '金額': { r: 'kingaku', segs: ['金額'] },
    '→': { r: 'migi', segs: ['→'] },
    '数値フィールドの値。全角・桁区切りのカンマ・「円」は直し、読めなければ': { r: 'suuchifi-rudonoatai.zenkaku/ketakugirinokanma/[en]hanaoshi,yomenakereba', segs: ['数値', 'フィールドの', '値。', '全角', '・', '桁区切りの', 'カンマ', '・', '「円」は', '直し、', '読めなければ'] },
    '円': { r: 'en', segs: ['円'] },
    'の': { r: 'no', segs: ['の'] },
    '行': { r: 'gyou', segs: ['行'] },
    '取引先マスタのレコード（読めない値は送らずに': { r: 'torihikisakimasutanoreko-do(yomenaiataihaokurazuni', segs: ['取引先', 'マスタの', 'レコード（', '読めない', '値は', '送らずに'] },
    'へ）': { r: 'he)', segs: ['へ）'] },
    '取引先コード': { r: 'torihikisakiko-do', segs: ['取引先', 'コード'] },
    '取引先名': { r: 'torihikisakimei', segs: ['取引先名'] },
    '住所': { r: 'juusho', segs: ['住所'] },
    '支払条件': { r: 'shiharaijouken', segs: ['支払', '条件'] },
    '取引区分': { r: 'torihikikubun', segs: ['取引', '区分'] },
    '担当営業': { r: 'tantoueigyou', segs: ['担当', '営業'] },
    '担当者コード': { r: 'tantoushako-do', segs: ['担当者', 'コード'] },
    '基幹更新日': { r: 'kikankoushinbi', segs: ['基幹', '更新日'] },
    '更新日': { r: 'koushinbi', segs: ['更新日'] },
    '与信限度額': { r: 'yoshingendogaku', segs: ['与信', '限度額'] },
    '与信限度額「': { r: 'yoshingendogaku[', segs: ['与信', '限度額「'] },
    '」': { r: ']', segs: ['」'] },
    '行目（': { r: 'gyoume(', segs: ['行目（'] },
    '・': { r: '/', segs: ['・'] },
    '読めない値（送らない）：': { r: 'yomenaiatai(okuranai):', segs: ['読めない', '値', '（送らない）：'] },
    '全角・桁区切りのカンマ・「円」を直す': { r: 'zenkaku/ketakugirinokanma/[en]wonaosu', segs: ['全角', '・', '桁区切りの', 'カンマ', '・', '「円」を', '直す'] },
    '３，０００，０００': { r: '3,000,000', segs: ['３，０００，０００'] },
    '空は空のまま、読めない値は': { r: 'karahakaranomama,yomenaiataiha', segs: ['空は', '空の', 'まま、', '読めない', '値は'] },
    '（送らない）': { r: '(okuranai)', segs: ['（送らない）'] },
    '要確認': { r: 'youkakunin', segs: ['要確認'] },
    '与信限度額「要確認」': { r: 'yoshingendogaku[youkakunin]', segs: ['与信', '限度額', '「要確認」'] },
    '同期する項目：基幹が正の項目だけ。担当営業・メモは': { r: 'doukisurukoumoku:kikangaseinokoumokudake.tantoueigyou/memoha', segs: ['同期する', '項目：', '基幹が', '正の', '項目だけ。', '担当', '営業', '・', 'メモは'] },
    'で営業が変えるので入れない': { r: 'deeigyougakaerunodeirenai', segs: ['で', '営業が', '変えるので', '入れない'] },
    'の今の値と比べて、変わった項目だけ（変わっていなければ空）': { r: 'noimanoataitokurabete,kawattakoumokudake(kawatteinakerebakara)', segs: ['の', '今の', '値と', '比べて、', '変わった', '項目だけ', '（変わっていなければ', '空）'] },
    '変わった項目だけ。担当営業は送らない': { r: 'kawattakoumokudake.tantoueigyouhaokuranai', segs: ['変わった', '項目だけ。', '担当', '営業は', '送らない'] },
    '虹ヶ丘市栄町': { r: 'nijigaokashisakaemachi', segs: ['虹ヶ丘市', '栄町'] },
    '件・変わらない': { r: 'ken/kawaranai', segs: ['件', '・', '変わらない'] },
    '件': { r: 'ken', segs: ['件'] },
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
  /** drag over `text` (searched from the line containing `from`) and type `script` over it */
  async function over(text, script, from) {
    const at = from ? Code.find(from).line : 0;
    await Code.overwrite(text, script, { from: at });
  }
  /** a command whose output ends with a long error: the program's own lines one by one, then the error at once */
  async function runBig(cmd, key, untilRe, pause) {
    const out = Out(key);
    const k = out.findIndex((l) => untilRe.test(l)) + 1;
    await Term.run(cmd, [...out.slice(0, k), pause, () => { Term.lines.push(...out.slice(k)); Term.render(null); }], { gap: 50 });
    caret();
  }
  async function cls() {
    await Term.run('cls', [], { gap: 10 });
    Term.lines.length = 0;
    caret();
  }
  /** VS Code ⇄ Chrome (the taskbar) */
  const toBrowser = () => Win.switchTo('browser');
  const toCode = () => Win.switchTo('code');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の基幹システムの取引先を、毎晩 kintone の取引先マスタに反映する');
    await hoverLine('- **毎晩 22:00**', { ax: 0.4, hold: 1700 });
    await hoverLine('- 新しい取引先は **追加**', { ax: 0.4, hold: 1700 });
    Caption.set('担当営業とメモは、営業が kintone で変える項目。同期では変えない');
    await hoverLine('- **担当営業・メモは kintone の項目**', { ax: 0.4, hold: 2000 });
    await hoverLine('- TypeScript（Node.js 22）', { ax: 0.4, hold: 1400 });
    await Code.openFile('devtools/apps.mjs', { top: 0 });
    Caption.set('開発用の取引先マスタ（フィールドコードは本番と同じ）。同期は API トークン（閲覧・追加・編集）で');
    await hoverLine("tokens: [{ token:", { ax: 0.45, hold: 1400 });
    await hoverLine("取引先コード: { type: 'SINGLE_LINE_TEXT'", { ax: 0.45, hold: 1400 });
    await hoverLine("担当営業: { type: 'USER_SELECT'", { ax: 0.45, hold: 1500 });
    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('19:11');
    Caption.set('開発用のデータ（取引先 12,180 件）と、今夜の基幹の CSV（12,400 行）を作る');
    await S.cmd('npm run seed', 'seed', { gap: 40 });
    addDir('data', 'devtools');
    addDir('dev-data', 'devtools');
    Code.addFile('data/torihiki_20261110.csv', '');
    Code.addFile('dev-data/apps.json', F.typed.appsJson);
    await readHold(900);
    skip('19:12');
    Caption.set('開発用の kintone を別のターミナルで起動（kintone-local：仕様どおりに動く代わり・自作）');
    await TT.add(Srv.name, PS);
    await Term.run('npm run kintone', Out('srv0'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(1200);
    await TT.pick('powershell');
    skip('19:13');
    caret();
    Caption.set('基幹の CSV：取引先コード・取引先名・住所・与信限度額・支払条件・取引区分・担当者コード・更新日');
    await S.cmd(`Get-Content ${CSV} -TotalCount 6`, 'head', { gap: 60 });
    Issue.ok(termRows(/^取引先コード,/, 1100, 8), '見出し');
    await readHold(2000);
    Issue.hide();

    skip('19:14');
    await toBrowser();
    await Browser.typeUrl(App.url('list1'));
    await go('list1');
    Caption.set('kintone の取引先マスタ：12,180 件（10/13 に基幹から入れた）。担当営業はそのあと営業が変えている');
    Issue.ok(inApp('.kl-pager, .kl-count'), '12,180 件');
    await readHold(2400);
    Issue.hide();
    await toCode();
    await Code.panel(false);
    await Code.openFile(SYNC, { top: 0 });
    Caption.set('同期：CSV を読み、kintone の全件を読んで、取引先コードで突き合わせる');
    await hoverLine('async function fetchAll()', { ax: 0.4, hold: 1500 });
    await hoverLine('for (let offset = 0; ; offset += 500) {', { ax: 0.45, hold: 1500 });
    Caption.set('kintone にない取引先は追加、ある取引先は更新（2,000 件を超えても、ライブラリが分けて送る）');
    await hoverLine('if (cur) updates.push', { ax: 0.45, hold: 1500 });
    await hoverLine('await client.record.updateAllRecords', { ax: 0.45, hold: 1500 });
    await Code.openFile(RECORD, { top: 0 });
    Caption.set('CSV の 1 行 → kintone のレコード');
    await hoverLine('export function toRecord(row: Row): Fields {', { ax: 0.4, hold: 1600 });
  });

  /* 2 — the read (mistake 1: offset over 10,000) */
  scene('offset', async () => {
    Caption.step(2);
    skip('19:18');
    await panelUp();
    caret();
    Caption.set('開発用の kintone で、今夜の CSV を同期してみる');
    await S.cmd(SYNC_CMD, 'sync1', { gap: 50 });
    Caption.issue('読み出し', 'kintone の取引先を読むところで 400（CB_VA01）：offset の値は 10000 以下');
    Issue.show(termRows(/KintoneRestAPIError|offset の値は/, 1100, 30), 'CB_VA01');
    await wait(3400);
    Issue.hide();
    await TT.pick(Srv.name);
    Srv.print('srvB1');
    Srv.print('srv1');
    Caption.issue('読み出し', '500 件ずつ読み、22 回目（offset 10,500）が 400。offset は 1 万まで');
    Issue.show(termRows(/records\.json 400/, 900, 4), '22 回目');
    await wait(3600);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(SYNC);
    Caption.set('offset を使わず、レコード ID の順に読む getAllRecords に（ライブラリが「$id > 最後の ID」で 500 件ずつ読む）');
    await retype('/** kintone の取引先を全件（500 件ずつ） */', '}', F.typed.fetch, { kps: 26, exact: true });
    await Code.save();
    check(SYNC, F.want[SYNC][0], 'fetch');
    await readHold(800);
  });

  /* 3 — the update (mistake 2: "1,200,000" after 10,000 records) */
  scene('amount', async () => {
    Caption.step(3);
    skip('19:24');
    await panelUp();
    await cls();
    Caption.set('もう一度。12,180 件を読めて、追加 220 件・更新 12,180 件');
    await runBig(SYNC_CMD, 'sync2', /追加 220 件/, 2600);
    Caption.issue('更新', '更新の途中で止まった：12,180 件のうち 10,000 件だけ処理（records[10450] でエラー）');
    Issue.show(termRows(/errorIndex|numOfProcessedRecords|numOfAllRecords/, 700, 6), '10,000 件まで');
    await wait(3400);
    Issue.hide();
    await termScroll(/数字でなければ/, 700);
    Caption.issue('更新', '原因は与信限度額：「数字でなければなりません」');
    Issue.show(termRows(/数字でなければ/, 1100, 2000), '与信限度額');
    await wait(2800);
    Issue.hide();
    await termScroll(/An error occurred at records/, 900);
    Caption.issue('更新', 'updateAllRecords は 2,000 件ずつ bulkRequest で送る。止まる前の 10,000 件は更新済み');
    Issue.show(termRows(/An error occurred at records/, 1100, 2000), '途中まで反映');
    await wait(3600);
    Issue.hide();
    await TT.pick(Srv.name);
    Srv.print('srv2');
    Caption.set('開発用の kintone のログ：読み出し 25 回、追加の bulkRequest、更新の bulkRequest は 5 回 200 のあと 400');
    Issue.show(termRows(/bulkRequest\.json 400/, 900, 4), '6 回目');
    await wait(3000);
    Issue.hide();
    await TT.pick('powershell');
    await cls();
    skip('19:26');
    Caption.set('records[10450] は、見出しの次から数えて 10,451 行目（0 から数えて [10451]）');
    await S.cmd(`(Get-Content ${CSV} -Encoding UTF8)[10451]`, 'row', { gap: 60 });
    Caption.issue('与信限度額', '"1,200,000"：基幹の画面で手で入力した値。全角の数字・「円」付きもある');
    Issue.show(termRows(/^C-20451/, 1100, 4), '"1,200,000"');
    await wait(3400);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(RECORD);
    Caption.set('金額は数値に直す（全角・桁区切りのカンマ・「円」）。読めない値は送らずに報告して、ほかの行は止めない');
    await retype('/** CSV の 1 行 → 取引先マスタのレコード */', '}', F.typed.amount, { kps: 30, exact: true });
    await Code.save();
    check(RECORD, F.want[RECORD][0], 'amount');
    await Code.openFile(SYNC);
    Caption.set('読めなかった値は、CSV の行と取引先コードを出す（基幹で直してもらう）');
    await retype('for (const row of rows) {', '  const record = toRecord(row);', F.typed.loopHead, { kps: 28 });
    await typeAfter('console.log(`追加', F.typed.problemsOut, { kps: 28 });
    await Code.save();
    check(SYNC, F.want[SYNC][1], 'problems');
    await Code.openFile(TESTS);
    Caption.set('テスト：手で入力された値と、読めない値');
    await over('{ toRecord }', '{ toAmount, toRecord }');
    await over('toRecord(row))', 'toRecord(row).record)');
    await appendEnd(F.typed.tAmount, { kps: 30 });
    await Code.save();
    check(TESTS, F.want[TESTS][0], 'tAmount');
    await panelUp();
    skip('19:33');
    caret();
    await S.cmd('npm test', 't1', { gap: 30 });
    Caption.fixed('3 件とも合格');
    Issue.ok(termRows(/Tests\s+3 passed/, 700, 12), '合格');
    await readHold(1400);
    Issue.hide();
    skip('19:35');
    caret();
    await S.cmd(SYNC_CMD, 'sync3', { gap: 50 });
    Caption.fixed('最後まで完了：追加 0 件（220 件は前回追加済み）、読めない値は 1 件（C-21890）');
    Issue.ok(termRows(/追加 0 件|読めない値|完了/, 1000, 8), '完了');
    await readHold(2600);
    Issue.hide();
  });

  /* 4 — the sales team's 担当営業 (mistake 3: every record, every column) */
  scene('owned', async () => {
    Caption.step(4);
    skip('19:37');
    await toBrowser();
    Caption.set('README のとおり担当営業が残っているか：11/6 に高橋さんが引き継いだ取引先（C-10457・レコード番号 457）');
    await Browser.typeUrl(App.url('rec457b'));
    await go('rec457b');
    await App.reveal('.kl-field[data-code="メモ"]', 0.2);
    Caption.issue('担当営業', 'メモは「伊藤さんから引き継ぎ」なのに、担当営業が基幹の古い担当（伊藤 大輔）に戻った');
    Issue.show(inApp('.kl-field[data-code="担当営業"], .kl-field[data-code="メモ"]'), '戻った');
    await wait(3600);
    Issue.hide();
    Caption.issue('担当営業', '更新者は同期の API トークン（19:35）。12,400 件を毎回、全項目で上書きしていた');
    Issue.show(inApp('.kl-field[data-code="更新者"], .kl-field[data-code="更新日時"]'), '19:35');
    await wait(3400);
    Issue.hide();
    await toCode();
    await Code.panel(false);
    await Code.openFile(RECORD);
    Caption.issue('担当営業', '基幹の担当者コードを担当営業に入れていた');
    await hoverLine('    担当営業: { value: row.担当者コード', { ax: 0.5, hold: 2200 });
    Caption.set('同期するのは基幹が正の項目だけ（OWNED）。担当営業は送らない');
    await typeAfter('export type Fields = Record<string, { value: unknown }>;', F.typed.owned, { kps: 30 });
    await retype('    取引区分: { value: row.取引区分 },', '    担当営業:', F.typed.tantoGone, { kps: 30 });
    Caption.set('kintone の今の値と比べて、変わった項目だけを送る');
    await appendEnd(F.typed.diff, { kps: 30 });
    await Code.save();
    check(RECORD, F.want[RECORD][1], 'owned');
    await Code.openFile(SYNC);
    Caption.set('kintone からは基幹の項目だけ読み、変わった取引先の、変わった項目だけ更新する');
    await over('{ toRecord, type Fields }', '{ OWNED, diff, toRecord, type Fields }');
    await over('getAllRecords({ app })', "getAllRecords({ app, fields: ['$id', ...OWNED] })");
    await typeAfter('const problems: string[] = [];', ['let same = 0;'], { kps: 24 });
    await retype('  if (cur) updates.push', '  else adds.push(record);', F.typed.branch, { kps: 30 });
    await over('件`);', ja('件・変わらない ${same.toLocaleString()} 件`);'), 'console.log(`追加');
    await Code.save();
    check(SYNC, F.want[SYNC][2], 'diffSync');
    await Code.openFile(TESTS);
    await over('{ toAmount, toRecord }', '{ diff, toAmount, toRecord }');
    await over("}, 担当営業: { value: [{ code: 'ito' }] },", '},');
    await appendEnd(F.typed.tDiff, { kps: 30 });
    await Code.save();
    check(TESTS, F.want[TESTS][1], 'tDiff');
    await panelUp();
    skip('19:44');
    caret();
    await S.cmd('npm test', 't2', { gap: 30 });
    Caption.fixed('4 件とも合格');
    Issue.ok(termRows(/Tests\s+4 passed/, 700, 12), '合格');
    await readHold(1200);
    Issue.hide();

    /* the dev data as it was before tonight's runs */
    skip('19:46');
    await TT.pick(Srv.name);
    Srv.print('srv3');
    Srv.print('srvB2');
    Caption.set('開発用のデータを今夜の前に戻す：kintone を止めて（Ctrl+C）、データを作り直して、起動');
    await Keycap.show(['Ctrl', 'C'], 600);
    Term.lines.push('^C');
    TT.serving(false);
    caret();
    await S.cmd('npm run seed', 'seed2', { gap: 40 });
    skip('19:47');
    await Term.run('npm run kintone', Out('srv4'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await TT.pick('powershell');
    skip('19:48');
    await cls();
    await S.cmd(SYNC_CMD, 'sync4', { gap: 50 });
    Caption.fixed('追加 220 件・更新 689 件・変わらない 11,491 件：基幹で変わった取引先だけ');
    Issue.ok(termRows(/追加 220 件/, 900, 8), '689 件');
    await readHold(2600);
    Issue.hide();
    await TT.pick(Srv.name);
    Srv.print('srv5');
    Caption.set('更新は bulkRequest 1 回（689 件）。前は 7 回（12,400 件）');
    Issue.ok(termRows(/bulkRequest/, 900, 6), '1 回');
    await readHold(2200);
    Issue.hide();
    await TT.pick('powershell');

    skip('19:50');
    await toBrowser();
    await Keycap.show(['F5'], 500);
    await go('rec457c', { url: App.url('rec457c') });
    await App.reveal('.kl-field[data-code="メモ"]', 0.2);
    Caption.fixed('担当営業は高橋 遥のまま（更新者も 11/06 の高橋さん：同期は触っていない）');
    Issue.ok(inApp('.kl-field[data-code="担当営業"], .kl-field[data-code="更新者"]'), 'そのまま');
    await readHold(2600);
    Issue.hide();
    Caption.set('基幹で "1,200,000" と入力された取引先（C-20451・レコード番号 10451）');
    await Browser.typeUrl(App.url('rec10451'));
    await go('rec10451');
    Caption.fixed('与信限度額 1,200,000 円・基幹更新日 2026-11-09。担当営業はそのまま');
    Issue.ok(inApp('.kl-field[data-code="与信限度額"], .kl-field[data-code="基幹更新日"]'), '1,200,000 円');
    await readHold(2400);
    Issue.hide();
  });

  /* 5 — once more */
  scene('check', async () => {
    Caption.step(5);
    skip('19:51');
    await link('.kl-crumb a', 'list2');
    Caption.set('取引先マスタ：12,400 件（新しい取引先 220 件が入った）');
    Issue.ok(inApp('.kl-pager, .kl-count'), '12,400 件');
    await readHold(2200);
    Issue.hide();
    await toCode();
    skip('19:52');
    await cls();
    Caption.set('毎晩動くので、同じ CSV でもう一度：何も変わらないはず');
    await S.cmd(SYNC_CMD, 'sync5', { gap: 50 });
    Caption.fixed('追加 0 件・更新 0 件・変わらない 12,400 件（何度実行しても同じ）');
    Issue.ok(termRows(/変わらない 12,400 件/, 900, 8), '変わらない');
    await readHold(2400);
    Issue.hide();
    await TT.pick(Srv.name);
    Srv.print('srvB3');
    Srv.print('srv6');
    Caption.set('読み出しだけ（25 回）で、追加・更新の bulkRequest は 0 回');
    Issue.ok(termRows(/records\.json 200/, 900, 4), '読み出しだけ');
    await readHold(2200);
    Issue.hide();
    Caption.set('offset は 1 万まで → getAllRecords、読めない値は報告して止めない、基幹が正の項目の差分だけ更新');
    await wait(4400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F.files).join('') + F.typed.appsJson,
    async prepare() {
      Term.keep = 1600; // the client's long error (every unprocessed record) stays scrollable, as in a real terminal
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
