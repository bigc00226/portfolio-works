/*
 * Timeline: Google Apps Script automating Gmail and a spreadsheet (self-developed, fictional data) — ~7.5 minutes:
 * the design (clasp, the local runtime) → importing the order mails (mistake 1: only the unread mails were searched — the 19
 * mails someone had opened in Gmail were never imported; a 取込済み label, the mail ID against the sheet) → the morning
 * summary (mistake 2: the manifest's time zone America/New_York — the summary of 11/08 on the morning of 11/10, the 7 o'clock
 * trigger at 21:00 JST; Asia/Tokyo) → the quantity (mistake 3: parseInt(…) || 0 read full-width digits as 0; NFKC, the
 * unit, digits only) → the triggers, the sheet and the mail.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-gas-automation/.
 * The Apps Script, Google Sheets and Gmail screens are reconstructions (shared/gws/) of that data.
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
  const GWS = window.GWS;
  const C = R.meta.console;
  const CONFIG = 'src/config.js', ORDERS = 'src/orders.js', SUMMARY = 'src/summary.js', MANIFEST = 'src/appsscript.json';
  const TESTS = 'tests/orders.test.js', STEST = 'tests/summary.test.js';
  const ZERO = R.meta.zeroOrder;

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '受注ラベルのメールのうち、まだ取り込んでいないものを受注一覧に足す（同じメールは': {
      r: 'juchuraberunome-runouchi,madatorikondeinaimonowojuchuichiranitasu(onajime-ruha',
      segs: ['受注', 'ラベルの', 'メールのうち、', 'まだ', '取り込んでいない', 'ものを', '受注', '一覧に', '足す', '（同じ', 'メールは'],
    },
    '回入れない）': { r: 'kaiirenai)', segs: ['回', '入れない）'] },
    'シートに書けてからラベルを付ける': { r: 'shi-tonikaketekararaberuwotsukeru', segs: ['シートに', '書けてから', 'ラベルを', '付ける'] },
    '取込済み': { r: 'torikomizumi', segs: ['取込済み'] },
    '受注一覧に入れたメールに付ける': { r: 'juchuichiraniiretame-runitsukeru', segs: ['受注', '一覧に', '入れた', 'メールに', '付ける'] },
    '数量：全角の数字や単位が付いていても読める': { r: 'suuryou:zenkakunosuujiyatan\'igatsuiteitemoyomeru', segs: ['数量：', '全角の', '数字や', '単位が', '付いていても', '読める'] },
    '１２': { r: '12', segs: ['１２'] },
    '個': { r: 'ko', segs: ['個'] },
    '１０': { r: '10', segs: ['１０'] },
    '箱': { r: 'hako', segs: ['箱'] },
    '数量：': { r: 'suuryou:', segs: ['数量：'] },
    '数量': { r: 'suuryou', segs: ['数量'] },
    '数量：全角の数字や、単位（個・点・枚・本・箱）が付いていても数にする（数でなければ': {
      r: 'suuryou:zenkakunosuujiya,tan\'i(ko/ten/mai/hon/hako)gatsuiteitemokazunisuru(kazudenakereba',
      segs: ['数量：', '全角の', '数字や、', '単位', '（個', '・', '点', '・', '枚', '・', '本', '・', '箱）', 'が', '付いていても', '数にする', '（数で', 'なければ'],
    },
    '）': { r: ')', segs: ['）'] },
    '点': { r: 'ten', segs: ['点'] },
    '枚': { r: 'mai', segs: ['枚'] },
    '本': { r: 'hon', segs: ['本'] },
    '受注一覧': { r: 'juchuichiran', segs: ['受注', '一覧'] },
    '既読のメールも取り込む（営業の人が': { r: 'kidokunome-rumotorikomu(eigyounohitoga', segs: ['既読の', 'メールも', '取り込む', '（営業の', '人が'] },
    'で先に開いても漏れない）': { r: 'desakinihiraitemomorenai)', segs: ['で', '先に', '開いても', '漏れない）'] },
    '朝': { r: 'asa', segs: ['朝'] },
    '時台（日本時間）のまとめは、前日の注文': { r: 'jidai(nihonjikan)nomatomeha,zenjitsunochuumon', segs: ['時台', '（日本時間）', 'の', 'まとめは、', '前日の', '注文'] },
    '【受注】': { r: '[juchuu]', segs: ['【受注】'] },
    'の法人注文': { r: 'nohoujinchuumon', segs: ['の', '法人', '注文'] },
  };
  S.init({ JA, unit: '  ' });
  const { skip, hoverLine, typeAfter, retype, termRows, termScroll, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  /** a command with Japanese in it (typed through the IME) */
  const jcmd = (line, key, o = {}) => Term.run(K.codeScript([line], JA), Out(key), { gap: 60, ...o });
  async function newFile(path, lines, o = {}) {
    await Code.newFile(path);
    await Code.type(S.code(lines), { kps: o.kps || 16 });
    await Code.save();
  }
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }

  /* ------------------------------------------------ the reconstructed screens' data (the real runs) */
  const JST = 'Asia/Tokyo';
  const fmtDate = (iso, time) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: JST, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(iso)).filter((x) => x.type !== 'literal').map((x) => [x.type, x.value]));
    return `${p.year}/${p.month}/${p.day}` + (time ? ` ${Number(p.hour)}:${p.minute}:${p.second}` : '');
  };
  const sheetRows = () => C.sheet.sheets['受注一覧'].slice(1).map((r) => r.map((v, j) => (v && v.$date ? fmtDate(v.$date, j === 0) : v)));
  const qtyTotal = () => C.sheet.sheets['受注一覧'].slice(1).reduce((s, r) => s + r[6], 0);
  const lastMail = () => C.outbox[C.outbox.length - 1];
  const TRIG_EVENT = (t) => (t.every.minutes ? `時間主導型 - 分ベースのタイマー（${t.every.minutes} 分おき）` : `時間主導型 - 日付ベースのタイマー（午前 ${t.atHour} 時～${t.atHour + 1} 時）`);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空）の法人営業。注文フォームのメールを、Apps Script で受注一覧に入れる');
    await hoverLine('- **取り込み**', { ax: 0.4, hold: 1700 });
    await hoverLine('- **突き合わせ**', { ax: 0.4, hold: 1400 });
    await hoverLine('- **朝のまとめ**', { ax: 0.4, hold: 1700 });
    await Code.openFile('.clasp.json', { top: 0 });
    Caption.set('clasp のプロジェクト：src/ を Apps Script に送る。コードは VS Code と git で管理する');
    await hoverLine('"rootDir": "src"', { ax: 0.4, hold: 1500 });
    await Code.openFile(MANIFEST, { top: 0 });
    await hoverLine('"runtimeVersion": "V8"', { ax: 0.4, hold: 1300 });
    await Code.openFile(CONFIG, { top: 0 });
    Caption.set('ラベル・シート・宛先は設定に。シートの ID はスクリプト プロパティに置き、コードには書かない');
    await hoverLine("label: '受注'", { ax: 0.5, hold: 1500 });
    await hoverLine('const HEADER', { ax: 0.5, hold: 1500 });
    await Code.openFile(ORDERS, { top: 0 });
    Caption.set('本文から注文を読み、受注一覧には setValues でまとめて 1 回で書く（1 セルずつ書くと遅い）');
    await hoverLine('function parseOrder(body)', { ax: 0.4, hold: 1300 });
    await hoverLine('if (rows.length) sheet.getRange(', { ax: 0.5, hold: 1700 });
    Caption.set('突き合わせ：受注ラベルのメールが、すべて受注一覧にあるかを確かめる関数も最初から用意');
    await hoverLine('function auditOrders()', { ax: 0.4, hold: 1700 });
    await Code.openFile('tools/gas-local/runtime.js', { top: 0 });
    Caption.set('Apps Script は Google のサーバーで動くため、開発中は同じコードをローカルの実行環境で動かす（自作）');
    await hoverLine('Apps Script の V8 ランタイムと同じく', { ax: 0.5, hold: 1800 });
    await hoverLine('一部を Node で用意する', { ax: 0.5, hold: 1500 });
  });

  /* 2 — the import (mistake 1: unread only) */
  scene('import', async () => {
    Caption.step(2);
    skip('7:05');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Caption.set('開発用のメール（法人注文フォームから届いた架空の 116 件）と、見出しだけの受注一覧を作る');
    await S.cmd('npm run seed', 'seed1', { gap: 40 });
    addDir('data', 'devtools');
    Code.addFile('data/mailbox.json', F.typed.mailbox);
    Code.addFile('data/properties.json', F.typed.propsJson);
    Code.addFile('data/spreadsheet.json', F.typed.sheetJson);
    await readHold(1200);
    await Code.panel(false);
    await Code.openFile('data/mailbox.json', { top: 0 });
    Caption.set('注文メールの本文：注文番号・会社名・商品コード・数量・納品希望日。Gmail のフィルタで「受注」ラベル');
    await hoverLine('"body":', { ax: 0.6, hold: 1800 });
    await hoverLine('"labels": [', { ax: 0.3, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('7:07');
    caret();
    Caption.set('importOrders をローカルで実行する（実行ログは Apps Script と同じ形）');
    await S.cmd('npm run gas -- importOrders', 'imp1', { gap: 40 });
    await readHold(1400);
    skip('7:08');
    caret();
    Caption.set('突き合わせ：受注ラベルのメールが、すべて受注一覧にあるか');
    await S.cmd('npm run gas -- auditOrders', 'aud1', { gap: 40 });
    Caption.issue('取り込み漏れ', '受注メール 116 件のうち 19 件が受注一覧にない。19 件とも既読のメール');
    Issue.show(termRows(/受注一覧にないメール/, 1250, 6), '19 件ない');
    await wait(3800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(ORDERS, { top: 0 });
    Caption.issue('取り込み漏れ', '未読のメールだけを探していた：営業の人が Gmail で先に開いたメールは入らない');
    await hoverLine('is:unread', { ax: 0.6, hold: 2000 });
    await hoverLine('msg.markRead();', { ax: 0.4, hold: 1600 });
    Caption.set('取り込んだメールには「取込済み」ラベルを付け、ラベルで探す。メール ID で、同じメールを 2 回入れない');
    await Code.openFile(CONFIG);
    await typeAfter("  label: '受注', // Gmail のフィルタで、法人注文フォームのメールに付く", F.typed.doneLabel, { kps: 16 });
    await Code.save();
    check(CONFIG, F.want[CONFIG], 'config');
    await Code.openFile(ORDERS);
    await retype('/** 受注ラベルの未読のメールを受注一覧に足し、既読にする */', 'if (rows.length) sheet.getRange(', F.typed.importOk, { kps: 17 });
    await Code.save();
    check(ORDERS, F.want[ORDERS][0], 'import');
    Caption.set('ラベルは、シートに書けてから付ける（途中で止まっても、次の実行でもう一度取り込める）');
    await hoverLine('threads.forEach((t) => t.addLabel(done));', { ax: 0.5, hold: 1800 });
    await Code.panel(true, { tall: true });
    skip('7:16');
    caret();
    await S.cmd('npm run gas -- importOrders', 'imp2', { gap: 40 });
    caret();
    await S.cmd('npm run gas -- auditOrders', 'aud2', { gap: 40 });
    Caption.fixed('既読の 19 件を追加：受注メール 116 件と受注一覧 116 行が一致（同じメールは入っていない）');
    Issue.ok(termRows(/受注メール 116 件・受注一覧 116 行/, 1000, 4), '116 件 = 116 行');
    await readHold(2400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(TESTS, { top: 0 });
    Caption.set('直した点はテストにも：Gmail で先に開かれた（既読の）メールも取り込む');
    await retype('  assert.equal(g.ctx.orderRows_(g.ctx.orderSheet_()).length, n);', '});', F.typed.readTest, { kps: 17 });
    await Code.save();
    check(TESTS, F.want[TESTS][0], 'readTest');
    await Code.panel(true, { tall: true });
    skip('7:18');
    caret();
    await S.cmd('npm test', 't0', { gap: 30 });
    Caption.fixed('3 件とも合格');
    Issue.ok(termRows(/ℹ pass 3/, 600, 12), '合格');
    await readHold(1600);
    Issue.hide();
  });

  /* 3 — the morning summary (mistake 2: New York's time zone) */
  scene('summary', async () => {
    Caption.step(3);
    skip('7:20');
    await Code.panel(false);
    await Code.openFile(SUMMARY, { top: 0 });
    Caption.set('朝のまとめ：前日の注文の件数・合計数量と、納品希望日が近い注文を営業チームにメールで送る');
    await hoverLine('const day = ymd(', { ax: 0.5, hold: 1700 });
    await hoverLine('GmailApp.sendEmail(', { ax: 0.5, hold: 1400 });
    await Code.openFile('src/triggers.js', { top: 0 });
    Caption.set('トリガー：10 分おきに取り込み、毎朝 7 時台にまとめを送る');
    await hoverLine('atHour(7)', { ax: 0.6, hold: 1800 });
    await Code.panel(true, { tall: true });
    caret();
    Caption.set('今日（11/10）の朝に実行してみる。送ったメールはローカルの送信箱に入る');
    await S.cmd('npm run gas -- sendMorningSummary', 'sum1', { gap: 40 });
    Caption.issue('日付', '今日は 11/10 なのに「2026/11/08 の法人注文」。前日（11/09）の注文になっていない');
    Issue.show(termRows(/件名：/, 900, 20), '11/08？');
    await wait(3800);
    Issue.hide();
    skip('7:21');
    caret();
    Caption.set('トリガーを作って、次にいつ動くかを見る');
    await S.cmd('npm run gas -- setupTriggers', 'setup1', { gap: 40 });
    caret();
    await S.cmd('npm run triggers', 'trig1', { gap: 40 });
    Caption.issue('タイムゾーン', '毎朝 7 時のトリガーが日本時間の 21〜22 時に：タイムゾーンが America/New_York');
    Issue.show(termRows(/America\/New_York/, 1100, 4), '21:00？');
    await wait(4000);
    Issue.hide();
    await Code.panel(false);
    Caption.set('先にテスト：朝 7 時台（日本時間）のまとめは、前日の注文になる');
    await newFile(STEST, F.typed.sumTest, { kps: 17 });
    check(STEST, F.want[STEST], 'sumTest');
    await Code.panel(true, { tall: true });
    skip('7:24');
    caret();
    await S.cmd('npm test', 'ts1', { gap: 30 });
    await termScroll(/did not match/);
    Caption.issue('タイムゾーン', 'テストが失敗：日本時間 11/10 の 7 時 10 分に「2026/11/08」のまとめ');
    Issue.show(termRows(/did not match|2026\/11\/08 の法人注文/, 1100, 30), '11/08');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(MANIFEST, { top: 0 });
    Caption.issue('タイムゾーン', 'clasp が作ったマニフェストのまま。前日の計算もトリガーもニューヨーク時間');
    await hoverLine('"timeZone": "America/New_York"', { ax: 0.5, hold: 2200 });
    Caption.set('マニフェストのタイムゾーンを Asia/Tokyo に');
    await retype('"timeZone": "America/New_York"', '"timeZone": "America/New_York"', F.typed.tz, { kps: 15 });
    await Code.save();
    check(MANIFEST, F.want[MANIFEST], 'tz');
    await Code.panel(true, { tall: true });
    skip('7:26');
    caret();
    await S.cmd('npm test', 'ts2', { gap: 30 });
    Caption.fixed('4 件とも合格');
    Issue.ok(termRows(/ℹ pass 4/, 600, 12), '合格');
    await readHold(1600);
    Issue.hide();
    skip('7:27');
    caret();
    Caption.set('トリガーを作り直す（atHour は、作るときのスクリプトのタイムゾーンで決まる）');
    await S.cmd('npm run gas -- setupTriggers', 'setup2', { gap: 40 });
    caret();
    await S.cmd('npm run triggers', 'trig2', { gap: 40 });
    Caption.fixed('毎朝 7〜8 時（日本時間）に。次は 11/11 の 7 時台');
    Issue.ok(termRows(/sendMorningSummary/, 1000, 3), '日本時間の 7 時');
    await readHold(2200);
    Issue.hide();
    skip('7:28');
    caret();
    await S.cmd('npm run gas -- sendMorningSummary', 'sum2', { gap: 40 });
    Caption.fixed('まとめは前日（2026/11/09）の 18 件に');
    Issue.ok(termRows(/件名：/, 900, 20), '11/09');
    await readHold(2200);
    Issue.hide();
    Caption.issue('数量', 'まとめに「× 0」の注文が 2 件。0 個の注文はありえない');
    Issue.show(termRows(/× 0$/, 1000, 14), '× 0');
    await wait(3800);
    Issue.hide();
  });

  /* 4 — the quantity (mistake 3: full-width digits → 0) */
  scene('qty', async () => {
    Caption.step(4);
    skip('7:31');
    caret();
    Caption.set('受注一覧で、数量が 0 の行を探す');
    await jcmd('npm run sheet -- 受注一覧 --where 数量=0', 'sheet1', { gap: 40 });
    Caption.issue('数量', '受注一覧の 116 行のうち 8 行が数量 0（11/1〜11/9 に散らばっている）');
    Issue.show(termRows(/数量=0 は/, 900, 3), '8 行');
    await wait(3200);
    Issue.hide();
    skip('7:32');
    caret();
    await S.cmd(`npm run mail -- ${ZERO}`, 'mail1', { gap: 40 });
    Caption.issue('数量', 'メールの数量は「４０」：お客様がフォームに全角の数字で入れていた');
    Issue.show(termRows(/^数量：/, 600, 12), '全角の数字');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(ORDERS, { top: 0 });
    Caption.issue('数量', 'parseInt は全角の数字を読めず NaN。「|| 0」で 0 になり、エラーにもならなかった');
    await hoverLine("qty: parseInt(get('数量'), 10) || 0,", { ax: 0.5, hold: 2400 });
    await Code.openFile(TESTS, { top: 0 });
    Caption.set('先にテストへ：全角の数字・「個」・「箱」が付いた数量');
    await typeAfter('});', F.typed.caseOk, { kps: 16 });
    await Code.save();
    check(TESTS, F.want[TESTS][1], 'test');
    await Code.panel(true, { tall: true });
    skip('7:35');
    caret();
    await S.cmd('npm test', 't1', { gap: 30 });
    await termScroll(/0 !== 12/);
    Caption.issue('数量', 'テストが失敗：「１２」が 0 になる');
    Issue.show(termRows(/AssertionError|0 !== 12/, 900, 40), '0 !== 12');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(ORDERS);
    Caption.set('全角を半角にそろえ（NFKC）、単位を外して、数字だけを数にする');
    await retype("    qty: parseInt(get('数量'), 10) || 0,", "    qty: parseInt(get('数量'), 10) || 0,", F.typed.qty, { kps: 16 });
    Caption.set('読めない数量の注文はシートに入れず、突き合わせに出す（return の条件）');
    await retype('  return order.no && order.code ? order : null;', '}', F.typed.retToQty, { kps: 17 });
    await Code.save();
    check(ORDERS, F.want[ORDERS][1], 'qty');
    await Code.panel(true, { tall: true });
    skip('7:40');
    caret();
    await S.cmd('npm test', 't2', { gap: 30 });
    Caption.fixed('5 件とも合格');
    Issue.ok(termRows(/ℹ pass 5/, 600, 12), '合格');
    await readHold(1800);
    Issue.hide();
    skip('7:41');
    caret();
    Caption.set('開発用のメールとシートを作り直して、取り込みからやり直す');
    await S.cmd('npm run seed', 'seed2', { gap: 40 });
    skip('7:42');
    caret();
    await S.cmd('npm run gas -- importOrders', 'imp3', { gap: 40 });
    caret();
    await S.cmd('npm run gas -- auditOrders', 'aud3', { gap: 40 });
    skip('7:43');
    caret();
    await S.cmd('npm run gas -- sendMorningSummary', 'sum3', { gap: 40 });
    Caption.fixed('116 件すべて取り込み、数量 0 はなし。11/09 の合計数量は 499 → 603 点（× 40・× 21）');
    Issue.ok(termRows(/合計数量|× 40|× 21/, 1000, 14), '603 点');
    await readHold(3200);
    Issue.hide();
  });

  /* 5 — the screens (reconstructed) */
  scene('check', async () => {
    Caption.step(5);
    skip('7:46');
    await Win.switchTo('browser');
    const GAS_URL = 'script.google.com/home/projects/1x0Ab-mihon-houjin-gas-demo/triggers';
    await Browser.typeUrl(GAS_URL);
    Browser.nav('gas', { title: 'トリガー - 法人注文の取り込み - Apps Script', url: GAS_URL, page: 'gas', fav: 'gas' });
    Browser.loading('gas', true);
    await wait(700);
    GWS.gas('#gwGas', {
      project: '法人注文の取り込み',
      triggers: C.triggers.map((t) => ({ fn: t.fn, event: TRIG_EVENT(t), last: '—', deploy: 'Head', err: '—' })),
    });
    Browser.loading('gas', false);
    Caption.set('Apps Script のトリガー（画面は再現）：10 分おきの取り込みと、毎朝 7 時台のまとめ');
    await Con.hover(GWS.$('#gwGas', '.tbl .tr:nth-child(2) .ev'), { hold: 1800 });
    await Con.hover(GWS.$('#gwGas', '.tbl .tr:last-child .ev'), { hold: 2600 });
    await readHold(1400);

    await Browser.newTab('sheets');
    const SH_URL = `docs.google.com/spreadsheets/d/${C.sheet.id}/edit#gid=0`;
    await Browser.typeUrl(SH_URL);
    Browser.nav('sheets', { title: `${C.sheet.name} - Google スプレッドシート`, url: SH_URL, page: 'sheets', fav: 'sheets' });
    Browser.loading('sheets', true);
    await wait(700);
    const rows = sheetRows();
    GWS.sheets('#gwSheets', {
      title: C.sheet.name, sheet: '受注一覧', sel: 'A1',
      cols: [
        { name: '受信日時', w: 150 }, { name: '注文番号', w: 130 }, { name: '会社名', w: 150 }, { name: 'ご担当者', w: 120 },
        { name: '商品コード', w: 90 }, { name: '商品名', w: 220 }, { name: '数量', w: 60, num: true }, { name: '納品希望日', w: 100 },
        { name: 'メール ID', w: 150 },
      ],
      rows,
    });
    Browser.loading('sheets', false);
    Caption.set(`受注一覧（画面は再現。中身はローカルで取り込んだ ${rows.length} 行）：1 注文 1 行・メール ID 付き`);
    await readHold(2400);
    const qtyCell = GWS.$('#gwSheets', '[data-c="G2"]');
    await Con.click(qtyCell);
    GWS.select('#gwSheets', `G2:G${rows.length + 1}`, String(rows[0][6]));
    const status = document.createElement('span');
    status.className = 'sum';
    status.textContent = `合計: ${qtyTotal().toLocaleString('ja-JP')}`;
    GWS.$('#gwSheets', '.sh-tabs').appendChild(status);
    Caption.set(`数量の列：すべて数（合計 ${qtyTotal().toLocaleString('ja-JP')} 点）。0 の行はない`);
    Issue.ok(Con.rect(() => status), '合計');
    await readHold(2600);
    Issue.hide();

    await Browser.newTab('gmail');
    const GM_URL = 'mail.google.com/mail/u/0/#sent';
    await Browser.typeUrl(GM_URL);
    const m = lastMail();
    Browser.nav('gmail', { title: `${m.subject} - houjin@example.invalid - Gmail`, url: GM_URL, page: 'gmail', fav: 'gmail' });
    Browser.loading('gmail', true);
    await wait(700);
    GWS.gmail('#gwGmail', {
      nav: [
        { name: '受信トレイ', icon: 'inbox' }, { name: 'スター付き', icon: 'star' }, { name: 'スヌーズ中', icon: 'clock' },
        { name: '送信済み', icon: 'send', on: true }, { name: '下書き', icon: 'draft' },
        { sec: 'ラベル' }, { name: '受注', label: true, n: C.counts['受注'] }, { name: '取込済み', label: true, n: C.counts['取込済み'] },
      ],
      mail: {
        subject: m.subject, chips: ['送信済み'], fromName: 'みほん生活館 法人営業', from: m.from, to: m.to,
        when: `${fmtDate(m.date.$date, true).replace(/^\d+\/(\d+)\/(\d+) (\d+:\d+):\d+$/, (x, mo, d, hm) => `${Number(mo)}月${Number(d)}日 ${hm}`)}（0 分前）`,
        body: m.body, pos: '1 / 1',
      },
    });
    Browser.loading('gmail', false);
    Caption.set('営業チームへの朝のまとめ（画面は再現。本文はローカルで送ったメールそのまま）');
    await Con.hover(GWS.$('#gwGmail', '#gwMailBody'), { hold: 3200, ax: 0.3 });
    Caption.set('ラベル「受注」116 件はすべて「取込済み」。メールを開いても、取り込みから漏れない');
    await Con.hover(GWS.$('#gwGmail', '[data-nav="取込済み"]'), { hold: 2600 });
    Caption.set('取り込み漏れは突き合わせで、日付はマニフェストのタイムゾーン、数量は全角をそろえて防ぐ');
    await wait(4400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + F.typed.mailbox + Object.values(F.files).join('') + JSON.stringify(R.meta.console).slice(0, 20000),
    async prepare() {
      Term.keep = 260;
      Term.prompt = 'PS C:\\dev\\mihon-gas> ';
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'gas', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('gas');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
