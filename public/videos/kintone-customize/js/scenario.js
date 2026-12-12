/*
 * Timeline: a kintone JavaScript customization in TypeScript (self-developed, fictional data) — ~7 minutes: the design
 * (the dev data, the kintone stand-in, the field types from dts-gen) → the estimate (mistake 1: the consumption tax
 * rounded line by line — the accounting team's sample is 1 yen off; once per tax rate, the invoice rule) → the customer
 * (mistake 2: an async change handler — the change event does not wait for a Promise, 取引先名 stays empty;
 * record.get / set after the await) → the date (mistake 3: new Date('2026-11-09') is 9:00 in Japan, so today is "past"
 * by noon; the date as a string, today in Japan) → the list.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js) and every kintone screen
 * (js/site-snapshot.js: the stand-in tools/kintone-local — a reconstructed look — with this code running in it).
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
  const { App, go, link, pick, type, ime, inApp, Srv } = window.KT;
  const CALC = 'src/calc.ts', DESKTOP = 'src/desktop.ts', TESTS = 'tests/calc.test.ts', DATE = 'src/date.ts', DTEST = 'tests/date.test.ts';
  const TYPES = 'src/types/anken.d.ts';
  const PS = 'PS C:\\dev\\anken-customize> ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '小計': { r: 'shoukei', segs: ['小計'] },
    '消費税': { r: 'shouhizei', segs: ['消費税'] },
    '合計': { r: 'goukei', segs: ['合計'] },
    '経理の見本：': { r: 'keirinomihon:', segs: ['経理の', '見本：'] },
    'と': { r: 'to', segs: ['と'] },
    '（軽減税率）が混ざった見積': { r: '(keigenzeiritsu)gamazattamitsumori', segs: ['（軽減税率）', 'が', '混ざった', '見積'] },
    '事務用チェア': { r: 'jimuyouchea', segs: ['事務用', 'チェア'] },
    '×': { r: 'kakeru', segs: ['×'] },
    'デスクマット': { r: 'desukumatto', segs: ['デスクマット'] },
    'ミネラルウォーター': { r: 'mineraruwo-ta-', segs: ['ミネラルウォーター'] },
    'コーヒー豆': { r: 'ko-hi-mame', segs: ['コーヒー', '豆'] },
    '税率ごと': { r: 'zeiritsugoto', segs: ['税率', 'ごと'] },
    '対象': { r: 'taishou', segs: ['対象'] },
    '小計・消費税・合計。消費税は税率ごとに合計してから、': { r: 'shoukei/shouhizei/goukei.shouhizeihazeiritsugotonigoukeishitekara,', segs: ['小計', '・', '消費税', '・', '合計。', '消費税は', '税率', 'ごとに', '合計してから、'] },
    '回だけ': { r: 'kaidake', segs: ['回だけ'] },
    '円未満を切り捨てる': { r: 'enmimanwokirisuteru', segs: ['円未満を', '切り捨てる'] },
    '取引先コード': { r: 'torihikisaki ko-do', segs: ['取引先', 'コード'] },
    '取引先名': { r: 'torihikisakimei', segs: ['取引先名'] },
    '支払条件': { r: 'shiharaijouken', segs: ['支払', '条件'] },
    '値を変更したときのイベントは': { r: 'ataiwohenkoushitatokinoibentoha', segs: ['値を', '変更した', 'ときの', 'イベントは'] },
    'を待たない：': { r: 'womatanai:', segs: ['を', '待たない：'] },
    'のあとは': { r: 'noatoha', segs: ['のあとは'] },
    'で入れる': { r: 'deireru', segs: ['で', '入れる'] },
    '日付フィールドの値（': { r: 'hidukefi-rudonoatai(', segs: ['日付', 'フィールドの', '値（'] },
    '）は、日本の日付の文字列のまま比べる': { r: ')ha,nihonnohidukenomojiretsunomamakuraberu', segs: ['）は、', '日本の', '日付の', '文字列の', 'まま', '比べる'] },
    '今日（日本時間）の': { r: 'kyou(nihonjikan)no', segs: ['今日', '（日本時間）', 'の'] },
    'その日付が今日より前か（今日は過去ではない）': { r: 'sonohidukegakyouyorimaeka(kyouhakakodehanai)', segs: ['その', '日付が', '今日より', '前か', '（今日は', '過去ではない）'] },
    '今日の日付は過去ではない（日本時間の昼）': { r: 'kyounohidukehakakodehanai(nihonjikannohiru)', segs: ['今日の', '日付は', '過去ではない', '（日本時間の', '昼）'] },
    '日本時間の': { r: 'nihonjikanno', segs: ['日本時間の'] },
    '時〜': { r: 'ji~', segs: ['時', '〜'] },
    '時（': { r: 'ji(', segs: ['時（'] },
    'ではまだ前の日）': { r: 'dehamadamaenohi)', segs: ['では', 'まだ', '前の日）'] },
    '受注予定日': { r: 'juchuuyoteibi', segs: ['受注', '予定日'] },
    '過去の日付は入れられません': { r: 'kakonohidukehaireraremasen', segs: ['過去の', '日付は', '入れられません'] },
    // the screen
    '本社': { r: 'honsha', segs: ['本社'] },
    '階': { r: 'kai', segs: ['階'] },
    '執務室の照明': { r: 'shitsumushitsunoshoumei', segs: ['執務室の', '照明'] },
    'デスクライト': { r: 'desukuraito', segs: ['デスクライト'] },
  };
  S.init({ JA, unit: '  ' });
  const { skip, hoverLine, retype, termRows, termScroll, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  const ja = (text) => K.codeScript([text], JA);
  async function newFile(path, lines, o = {}) {
    await Code.newFile(path);
    await Code.type(S.code(lines), { kps: o.kps || 18 });
    await Code.save();
  }
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }
  function openDir(dir) { const n = Code.tree.find((x) => x.path === dir); if (n) { n.open = true; Code.renderTree(); } }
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
    Caption.set('自主開発：みほん生活館（架空）法人営業の kintone「案件管理」アプリに、見積の入力を助けるカスタマイズを入れる');
    await hoverLine('- **見積明細の計算**', { ax: 0.4, hold: 1600 });
    await hoverLine('- **消費税**', { ax: 0.4, hold: 1800 });
    await hoverLine('- **取引先の自動入力**', { ax: 0.4, hold: 1400 });
    await hoverLine('- **受注予定日**', { ax: 0.4, hold: 1300 });
    Caption.set('TypeScript で書いて esbuild で 1 つのファイルに。cli-kintone でアプリに適用する');
    await hoverLine('- TypeScript で書き', { ax: 0.4, hold: 1600 });
    await Code.openFile('devtools/apps.mjs', { top: 0 });
    Caption.set('開発用のアプリの定義：フィールドコードは本番のアプリと同じ。見積明細はテーブル（税率は 10% と 8%）');
    await hoverLine("見積明細: {", { ax: 0.4, hold: 1400 });
    await hoverLine("税率: { type: 'DROP_DOWN'", { ax: 0.45, hold: 1600 });
    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('11:31');
    Caption.set('開発用のアプリとデータ（架空の取引先 18 件・案件 15 件）を作る');
    await S.cmd('npm run seed', 'seed', { gap: 40 });
    addDir('dev-data', 'devtools');
    Code.addFile('dev-data/apps.json', F.typed.appsJson);
    await readHold(900);
    skip('11:32');
    Caption.set('開発用の kintone を別のターミナルで起動（kintone-local：仕様どおりに動く代わり・自作）');
    await TT.add(Srv.name, PS);
    await Term.run('npm run kintone', Out('srv0'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(1600);
    await TT.pick('powershell');
    skip('11:34');
    caret();
    Caption.set('アプリのフィールドから、TypeScript の型を作る（@kintone/dts-gen）');
    await S.cmd('npm run typegen', 'typegen', { gap: 40 });
    Srv.print('srv1');
    openDir('src/types');
    Code.addFile(TYPES, F.typed.types);
    await readHold(800);
    await Code.panel(false);
    await Code.openFile(TYPES, { top: 0 });
    Caption.set('フィールドコードがそのまま型に。数値フィールドの値は文字列（kintone.fieldTypes.Number の value: string）');
    await hoverLine('単価: kintone.fieldTypes.Number;', { ax: 0.5, hold: 1900 });
    await Code.openFile(CALC, { top: 0 });
    Caption.set('計算は画面から切り離して calc.ts に（見積書の PDF でも同じ関数を使う）。文字列は数にしてから計算');
    await hoverLine('export function toNumber(value: string)', { ax: 0.4, hold: 1500 });
    await hoverLine('export function lineAmount(price: string, qty: string)', { ax: 0.4, hold: 1500 });
  });

  /* 2 — the estimate (mistake 1: the tax line by line) */
  scene('estimate', async () => {
    Caption.step(2);
    skip('11:38');
    Caption.set('小計・消費税・合計：消費税は明細ごとに出して足す、と書いていた');
    await hoverLine('by[r].消費税 += Math.floor(', { ax: 0.5, hold: 1800 });
    await Code.openFile(TESTS, { top: 0 });
    Caption.set('経理から、実際の見積書の見本をもらってテストに：10% と 8%（軽減税率）が混ざった見積');
    await retype('    expect(t).toMatchObject({ 小計: 103460', '  });', F.typed.sample, { kps: 24 });
    await Code.save();
    check(TESTS, F.want[TESTS], 'sample');
    await panelUp();
    skip('11:41');
    caret();
    await S.cmd('npm test', 't1', { gap: 30 });
    await termScroll(/AssertionError/);
    Caption.issue('消費税', '8% の消費税が 730 円のはずが 729 円。見本の見積書と 1 円ずれる');
    Issue.show(termRows(/AssertionError|"消費税": 7/, 1000, 40), '729 ≠ 730');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(CALC);
    Caption.issue('消費税', '明細ごとに切り捨てていた（253.92 → 253・476.8 → 476）。インボイスは税率ごとに 1 回だけ端数処理');
    await hoverLine('by[r].消費税 += Math.floor(', { ax: 0.5, hold: 2200 });
    Caption.set('税率ごとに対象の金額を合計してから、1 回だけ 1 円未満を切り捨てる');
    await retype('/** 小計・消費税・合計。消費税は明細ごとに出して足す */', '/** 小計・消費税・合計。', F.typed.taxDoc, { kps: 22 });
    await retype('    by[r].消費税 += Math.floor(', '  }', F.typed.taxFix, { kps: 22 });
    await Code.save();
    check(CALC, F.want[CALC], 'tax');
    await panelUp();
    skip('11:45');
    caret();
    await S.cmd('npm test', 't2', { gap: 30 });
    Caption.fixed('4 件とも合格：8% の対象 9,134 円 → 消費税 730 円、消費税の合計 11,076 円（見本どおり）');
    Issue.ok(termRows(/Tests\s+4 passed/, 700, 12), '合格');
    await readHold(1800);
    Issue.hide();
    skip('11:46');
    caret();
    Caption.set('ビルドして、cli-kintone でアプリに適用（JavaScript をアップロード → 設定 → 運用環境に反映）');
    await S.cmd('npm run deploy', 'deploy1', { gap: 40 });
    Srv.print('srv2');
    Issue.ok(termRows(/Setting has been deployed/, 700, 4), '反映');
    await readHold(1600);
    Issue.hide();

    /* the record in the browser */
    skip('11:47');
    await toBrowser();
    await Browser.typeUrl(App.url('list1'));
    await go('list1');
    Caption.set('案件一覧（開発用の kintone）。経理の見本と同じ見積の案件を開く');
    await D.hoverUi(App.$('tr[data-id="15"] .kl-cell[data-code="案件名"]'), { hold: 1200 });
    await link('tr[data-id="15"] .kl-op-edit', 'edit15a');
    await App.reveal('.kl-subtable', 0.08);
    Caption.set('コーヒー豆を 2 → 3 袋に：金額・小計・消費税・合計がその場で変わる');
    await type('見積明細.3.数量', '3', { kps: 6 });
    App.swap('edit15b');
    Issue.ok(inApp('.kl-field[data-code="消費税"], .kl-field[data-code="合計"]'), '消費税 11,315 円');
    Caption.fixed('8% の対象 12,114 円 → 消費税 969 円。10% の 10,346 円と合わせて 11,315 円');
    await readHold(2600);
    Issue.hide();
    await link('#kl-save', 'show15');
    Srv.print('srv3');
    await readHold(1000);
  });

  /* 3 — the customer (mistake 2: an async change handler) */
  scene('customer', async () => {
    Caption.step(3);
    skip('11:51');
    await link('.kl-crumb a', 'list1b');
    await link('.kl-add', 'new1');
    Caption.set('新しい案件：取引先コードを入れたら、取引先名と支払条件が入るはず（ルックアップのように「取得」は押さない）');
    await type('取引先コード', 'C-1008', { kps: 8 });
    App.swap('new1b');
    await wait(900);
    Caption.issue('取引先', '取引先名と支払条件が空のまま。エラーも出ない');
    Issue.show(inApp('.kl-field[data-code="取引先名"], .kl-field[data-code="支払条件"]'), '空のまま');
    await wait(3400);
    Issue.hide();
    await toCode();
    await panelUp();
    await TT.pick(Srv.name);
    Srv.print('srv4');
    Caption.issue('取引先', '取引先マスタは読めている（GET /k/v1/records.json 200）。読んだ値が画面に入っていない');
    Issue.show(termRows(/records\.json/, 900, 3), '200');
    await wait(3200);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(DESKTOP, { top: 0 });
    Caption.issue('取引先', 'async のハンドラーは Promise を返す。値の変更のイベントは Promise に対応していない（return は無視）');
    await hoverLine("kintone.events.on(onEdit('change.取引先コード'), async (event) => {", { ax: 0.5, hold: 2600 });
    Caption.set('ハンドラーはすぐ event を返し、マスタを読んだあとで kintone.app.record.get / set で入れる');
    await retype("kintone.events.on(onEdit('change.取引先コード'), async (event) => {", '});', F.typed.customer, { kps: 28, exact: true });
    await Code.save();
    check(DESKTOP, F.want[DESKTOP][0], 'customer');
    Caption.set('record.get / set はイベントハンドラーの中では使えない。await のあと（ハンドラーを抜けたあと）なら使える');
    await hoverLine('const { record } = kintone.app.record.get()', { ax: 0.5, hold: 2200 });
    await panelUp();
    skip('11:56');
    caret();
    await S.cmd('npm run deploy', 'deploy2', { gap: 40 });
    Srv.print('srv5');
    await readHold(1000);
  });

  /* 4 — the date (mistake 3: new Date('YYYY-MM-DD') is 9:00 in Japan) */
  scene('date', async () => {
    Caption.step(4);
    skip('11:57');
    await toBrowser();
    await Keycap.show(['F5'], 500);
    await go('new2', { url: App.url('new2') });
    await type('取引先コード', 'C-1008', { kps: 8 });
    App.swap('new2b');
    await wait(500);
    Caption.fixed('取引先名「港南ロジ株式会社」・支払条件が入った');
    Issue.ok(inApp('.kl-field[data-code="取引先名"], .kl-field[data-code="支払条件"]'), '自動で入る');
    await readHold(2000);
    Issue.hide();
    Caption.set('続けて入力：受注予定日は今日（11/09）');
    await ime('案件名', ja('本社 2 階 執務室の照明'));
    await pick('確度', 'B');
    await type('受注予定日', '2026-11-09', { kps: 14 });
    await ime('見積明細.0.品名', ja('LED デスクライト'));
    await type('見積明細.0.単価', '6480', { kps: 12 });
    await type('見積明細.0.数量', '24', { kps: 10 });
    App.swap('new2c');
    await readHold(900);
    await D.clickUi(App.$('#kl-save'), { kind: 'hand', after: 120 });
    App.swap('new2err');
    Caption.issue('受注予定日', '今日の日付なのに「過去の日付は入れられません」で保存できない');
    Issue.show(inApp('.kl-field[data-code="受注予定日"]'), '今日なのに');
    await wait(3600);
    Issue.hide();
    await toCode();
    await Code.openFile(DESKTOP);
    Caption.issue('受注予定日', "new Date('2026-11-09') は UTC の 0 時 = 日本時間の 9 時。正午の今は、もう「過去」");
    await hoverLine('if (date && new Date(date) < new Date())', { ax: 0.5, hold: 2800 });
    Caption.set('日付は YYYY-MM-DD の文字列のまま、日本時間の今日の日付と比べる（date.ts に分けてテストする）');
    await newFile(DATE, F.typed.date, { kps: 24 });
    check(DATE, F.want[DATE], 'date');
    await newFile(DTEST, F.typed.dateTest, { kps: 24 });
    check(DTEST, F.want[DTEST], 'dateTest');
    await Code.openFile(DESKTOP);
    await retype("import { lineAmount, totals } from './calc';", "import { lineAmount, totals } from './calc';", F.typed.importDate, { kps: 22 });
    await retype('  if (date && new Date(date) < new Date())', '  if (date && new Date(date) < new Date())', F.typed.past, { kps: 24 });
    await Code.save();
    check(DESKTOP, F.want[DESKTOP][1], 'past');
    await panelUp();
    skip('12:06');
    caret();
    await S.cmd('npm test', 't3', { gap: 30 });
    Caption.fixed('6 件とも合格（日本時間の朝 7 時半も「今日」は 11/09）');
    Issue.ok(termRows(/Tests\s+6 passed/, 700, 12), '合格');
    await readHold(1600);
    Issue.hide();
    skip('12:07');
    caret();
    await S.cmd('npm run deploy', 'deploy3', { gap: 40 });
    Srv.print('srv7');
    await readHold(800);
    skip('12:08');
    await toBrowser();
    await Keycap.show(['F5'], 500);
    await go('new2', { url: App.url('new2') });
    Caption.set('もう一度入力して保存');
    await type('取引先コード', 'C-1008', { kps: 14 });
    App.swap('new2b');
    await ime('案件名', ja('本社 2 階 執務室の照明'), { kps: 16 });
    await pick('確度', 'B');
    await type('受注予定日', '2026-11-09', { kps: 20 });
    await ime('見積明細.0.品名', ja('LED デスクライト'), { kps: 16 });
    await type('見積明細.0.単価', '6480', { kps: 16 });
    await type('見積明細.0.数量', '24', { kps: 14 });
    App.swap('new3c');
    await link('#kl-save', 'show16');
    Caption.fixed('今日の受注予定日で保存できた（ANKEN-16）。金額・消費税・合計もカスタマイズが計算した値');
    Issue.ok(inApp('.kl-field[data-code="受注予定日"]'), '11/09 で保存');
    await readHold(2400);
    Issue.hide();
  });

  /* 5 — the list */
  scene('check', async () => {
    Caption.step(5);
    skip('12:10');
    await link('.kl-crumb a', 'list2');
    Caption.set('案件一覧：今日の案件 ANKEN-16 と、コーヒー豆を 3 袋にした ANKEN-15 の合計');
    Issue.ok(inApp('tr[data-id="16"], tr[data-id="15"]'), 'ANKEN-16・15');
    await readHold(2600);
    Issue.hide();
    await toCode();
    await panelUp();
    await TT.pick(Srv.name);
    Srv.print('srv8');
    Caption.set('開発用の kintone のログ：画面からの API（保存は POST /k/v1/record.json）');
    Issue.ok(termRows(/POST\s+\/k\/v1\/record\.json/, 900, 6), '保存');
    await readHold(2200);
    Issue.hide();
    Caption.set('消費税はインボイスの決まりどおりに、変更イベントは Promise を待たないことを、日付は文字列のまま比べる');
    await wait(4400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F.files).join('') + F.typed.types + F.typed.appsJson,
    async prepare() {
      Term.keep = 240;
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
