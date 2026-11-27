/*
 * Timeline: 保育所の入所選考（利用調整）システム (self-developed, fictional data) — the core of it, ~8.8 minutes:
 *   the fictional サンプル市's rules and the tables (Drizzle; PostgreSQL = PGlite served by pglite-server) → the order of
 *   selection with Vitest (mistake 1: the tie rules done as one sort per rule — the last sort, 受付番号, wins) → the
 *   class by the age on 1 April (mistake 2: the age on the application date) → the allocation (score first, then the
 *   preferences) and the staff screens in Nuxt → siblings who asked to enter together end up in two nurseries
 *   (mistake 3: tests first, then the group allocation: all in one nursery, or none) → the notice's print view.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-nursery-allocation/. The children's names are
 * blurred; a machine address nuxt dev prints would be too.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out } = window.Hoiku;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const RANK = 'shared/rank.ts', APPL = 'shared/applicant.ts', ALLOC = 'shared/allocate.ts', ATEST = 'tests/allocate.test.ts';
  const HOST = 'localhost:4700';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '上から順に並べ替える': { r: 'uekarajunninnarabekaeru', segs: ['上から', '順に', '並べ替える'] },
    '年齢でクラスを決める': { r: 'nenreidekurasuwokimeru', segs: ['年齢で', 'クラスを', '決める'] },
    '入所する年度の': { r: 'nyuushosurunendono', segs: ['入所する', '年度の'] },
    '月': { r: 'gatsu', segs: ['月'] },
    '日の年齢でクラスを決める': { r: 'nichinonenreidekurasuwokimeru', segs: ['日の', '年齢で', 'クラスを', '決める'] },
    '同時入所の希望：同じ世帯で希望している子をまとめて決める': [
      { r: 'doujinyuushonokibou:', segs: ['同時入所の', '希望：'] },
      { r: 'onajisetaidekibousiteirukowomatometekimeru', segs: ['同じ', '世帯で', '希望している', '子を', 'まとめて', '決める'] },
    ],
    'きょうだい同時入所：': { r: 'kyoudaidoujinyuusho:', segs: ['きょうだい', '同時入所：'] },
    '人とも入れる園（第': { r: 'nintomohaireruen(dai', segs: ['人とも', '入れる', '園', '（第'] },
    '希望）にそろって内定': { r: 'kibou)nisorottenaitei', segs: ['希望）に', 'そろって', '内定'] },
    'きょうだい同時入所：そろって入れる園がなければ': { r: 'kyoudaidoujinyuusho:sorottehaireruenganakereba', segs: ['きょうだい', '同時入所：', 'そろって', '入れる', '園が', 'なければ'] },
    '人とも保留': { r: 'nintomohoryuu', segs: ['人とも', '保留'] },
    '合計指数が高い': { r: 'goukeishisuugatakai', segs: ['合計', '指数が', '高い'] },
    '基準指数が高い': { r: 'kijunshisuugatakai', segs: ['基準', '指数が', '高い'] },
    'ひとり親世帯': { r: 'hitorioyasetai', segs: ['ひとり親', '世帯'] },
    'きょうだいが在園': { r: 'kyoudaigazaien', segs: ['きょうだいが', '在園'] },
    '市民税の所得割額が低い': { r: 'shiminzeinoshotokuwarigakugahikui', segs: ['市民税の', '所得割額が', '低い'] },
    '受付番号が早い': { r: 'uketsukebangougahayai', segs: ['受付番号が', '早い'] },
    '選考': { r: 'senkou', segs: ['選考'] },
    '人：内定': { r: 'nin:naitei', segs: ['人：', '内定'] },
    '人・保留': { r: 'nin/horyuu', segs: ['人・', '保留'] },
    '人': { r: 'nin', segs: ['人'] },
  };
  const code = (lines, o) => K.codeScript(lines, JA, o);

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, from + ls[0].getBoundingClientRect().top - box.getBoundingClientRect().top - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function selectWhole(line) { await Code.dragSelect(line, 0, Code.files[Code.active].lines[line].length); }
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  async function again(cmd, out, o = {}) {
    Term.render(`<span class="tw2">${D.esc(cmd)}</span><span class="caret"></span>`);
    await Keycap.show(['↑'], 500);
    await wait(300);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + `<span class="tw2">${D.esc(cmd)}</span>`);
    Term.render(null);
    await Term.out(out, o);
    Term.render(o.noPrompt ? null : '<span class="caret"></span>');
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, url, o = {}) {
    Browser.nav('app', { url, title: App.title(key), page: 'app', fav: 'app' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  async function link(sel, key, url, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    await go(key, url, o);
  }
  async function step(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    if (o.ms) await wait(o.ms);
    App.swap('app', key);
    await wait(o.after != null ? o.after : 450);
  }
  const devLines = (key) => Out(key).filter((l) => l.trim() !== '');
  /** Ctrl+L: the terminal cleared before a long output */
  async function clearTerm() { await Keycap.show(['Ctrl', 'L'], 500); Term.lines.length = 0; Term.render('<span class="caret"></span>'); await wait(900); }
  const lineOf = (path, needle) => Code.files[path].lines.findIndex((l) => l.includes(needle));

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：保育所の 4 月入所の利用調整（Nuxt + PostgreSQL）。市・園・世帯・子どもはすべて架空');
    await hoverLine('自治体が公開している一般的な利用調整基準を参考に', { ax: 0.35, hold: 1600 });
    Caption.set('架空のサンプル市の基準：保護者ごとの基準指数（就労時間など）を父母で合計し、世帯の調整指数を足す');
    await hoverLine('就労：月 160 時間以上 50', { hold: 1500 });
    await hoverLine('疾病・障害 45', { hold: 1100 });
    await hoverLine('ひとり親世帯は、いない方の保護者を 50', { hold: 1300 });
    await hoverLine('調整指数（世帯ごと）', { hold: 1500 });
    await hoverLine('（世帯ごと）：ひとり親 +10', { ax: 0.6, hold: 1600 });
    Caption.set('同点なら、上から順に比べる 6 つのルール。クラスは入所する年度の 4 月 1 日の年齢');
    await hoverLine('1. 合計指数が高い', { hold: 1000 });
    await hoverLine('6. 受付番号が早い', { hold: 1200 });
    await hoverLine('入所する年度の 4 月 1 日時点の年齢', { hold: 1500 });
    Caption.set('利用調整は指数優先：順番に第 1 希望から空きのある園へ。きょうだい同時入所は全員か、誰も入らないか');
    await hoverLine('選考の順番に 1 人ずつ', { hold: 1400 });
    await hoverLine('きょうだい同時入所を希望した世帯は', { hold: 1600 });

    await Code.openFile('shared/rules.ts', { top: 0 });
    Caption.set('基準はコードでも 1 か所に（shared/ は画面・サーバー・テストで共通）');
    await hoverLine('export const BASE = {', { ax: 0.4, hold: 1100 });
    await hoverLine('export const ADJUST = {', { ax: 0.4, hold: 1300 });
    await collapse('shared');
    await collapse('docs');
    await Code.openFile('server/db/schema.ts', { top: 0 });
    Caption.set('テーブル（Drizzle ORM）：園・園 × クラスの受け入れ可能数・世帯・申込（第 1〜第 5 希望）・選考の結果');
    await hoverLine("export const seats = pgTable('seats'", { ax: 0.45, hold: 1200 });
    await hoverLine("guardians: jsonb('guardians')", { ax: 0.45, hold: 1200 });
    await Code.scrollTo(32, 700);
    await hoverLine("prefs: jsonb('prefs')", { ax: 0.4, hold: 1100 });
    await hoverLine("together: boolean('together')", { ax: 0.4, hold: 1400 });
    await hoverLine("export const decisions = pgTable('decisions'", { ax: 0.45, hold: 1300 });
    await collapse('server');
    await Code.openFile('drizzle.config.ts', { top: 0 });
    Caption.set('drizzle-kit の設定：スキーマ（server/db/schema.ts）・マイグレーションの出力先・開発用の DB');
    await hoverLine("schema: './server/db/schema.ts'", { ax: 0.4, hold: 1500 });
    await Code.openFile('drizzle/0000_init.sql', { top: 0 });
    Caption.set('マイグレーションは drizzle-kit がスキーマから作った SQL（drizzle-kit generate）');
    await hoverLine('CREATE TABLE "children"', { ax: 0.4, hold: 1400 });
    await hoverLine('CREATE TABLE "seats"', { ax: 0.4, hold: 1300 });
    await collapse('drizzle');
    await Code.openFile('scripts/seed.ts', { top: 0 });
    Caption.set('開発用データ（架空）：4 園の 4 月の受け入れ可能数と、21 世帯・22 人の申込');
    await hoverLine('const SEATS: Record<string, number[]>', { ax: 0.5, hold: 1600 });
    await hoverLine("['H02', [work('母', 160)], { singleParent: true }", { ax: 0.5, hold: 1300 });
    await hoverLine('// きょうだい同時入所の希望（0 歳と 2 歳）', { ax: 0.4, hold: 1700 });
    await collapse('scripts');

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    Caption.set('開発用の PostgreSQL（PGlite を pglite-server で起動）。別のターミナルで、テーブルと開発用データ');
    await Term.run('npm run db', Out('db1').slice(0, 7), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(500);
    await TT.add('powershell');
    await Term.run('npm run db:migrate', Out('migrate'), { gap: 90 });
    await Term.run('npm run db:seed', Out('seed'), { gap: 90 });
    Issue.ok(termRows(/migrations applied|申込 \d+ 人/), 'テーブルと架空の申込 22 人');
    await readHold(4350);
    Issue.hide();
  });

  /* 2 — the order of selection (mistake 1: one sort per rule) */
  scene('rank', async () => {
    Caption.step(2);
    skip('20:52');
    await Code.panel(false);
    await Code.openFile('shared/score.ts', { top: 0 });
    Caption.set('世帯の指数：保護者ごとの基準指数の合計（ひとり親はいない方を 50）＋ 調整指数');
    await hoverLine('export function guardianPoints', { ax: 0.4, hold: 1200 });
    const ts = Code.find('// TODO').line;
    await selectWhole(ts);
    await Code.type(code(F.typed.score), { kps: 18 });
    await Code.save();
    check('shared/score.ts', F.want['shared/score.ts'], 'score');
    await hoverLine('const base = h.guardians.reduce(', { ax: 0.5, hold: 1400 });
    await Code.openFile(RANK, { top: 0 });
    Caption.set('同点時の優先順位を、上から順のルールの表に。選考の順番はこの表で並べる');
    const tc = Code.find('// TODO').line;
    await selectWhole(tc);
    await Code.type(code(F.typed.chain), { kps: 18 });
    await hoverLine("['合計指数が高い'", { ax: 0.4, hold: 1100 });
    await hoverLine("['受付番号が早い'", { ax: 0.4, hold: 1200 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.rank), { kps: 18 });
    await Code.save();
    check(RANK, F.want[RANK][0], 'rank');

    await Code.openFile('tests/rank.test.ts', { top: 0 });
    Caption.set('Vitest：合計 → 基準指数 → ひとり親 → 所得割額・受付番号の順に効くか');
    await hoverLine("it('合計指数が高い順'", { hold: 900 });
    await hoverLine("it('合計が同じなら、基準指数が高い方'", { hold: 1000 });
    await hoverLine("it('ここまで同じなら、所得割額が低い方", { hold: 1100 });
    await Code.panel(true, { tall: true });
    await clearTerm();
    await Term.run('npm test -- tests/rank.test.ts', Out('rank1'), { gap: 25 });
    Caption.issue('テスト失敗', '4 件とも失敗：どれも受付番号の順 [1, 2] のまま');
    Issue.show(termRows(/Tests\s+4 failed/, 900, 20), '4 件とも失敗');
    await wait(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(RANK);
    Caption.set('原因：ルールごとに並べ替えると、最後の並べ替え（受付番号）が勝つ → 1 回の並べ替えで上から比べる');
    const b0 = Code.find(F.RANK_BAD[0].trim()).line;
    Issue.show(linesRect(b0, b0 + 2, 780), '最後のルールで決まる', { below: true });
    await wait(2800);
    Issue.hide();
    await Code.selectLines(b0, b0 + 2);
    await Code.type(code(F.typed.rankFix), { kps: 15 });
    await Code.save();
    check(RANK, F.want[RANK][1], 'rank-fix');
    await Code.panel(true, { tall: true });
    await clearTerm();
    await again('npm test -- tests/rank.test.ts', Out('rank2'), { gap: 30 });
    Caption.fixed('差がついたルールで決まる（同じなら次へ）。4 件とも合格');
    Issue.ok(termRows(/Tests\s+4 passed/, 900, 14), '4 件とも合格');
    await readHold(4150);
    Issue.hide();
    await hoverUi($('#vsTerm'), { ax: 0.3, ay: 0.6, hold: 600 });
    await Code.panel(false);
    Caption.set('表の上のルールから比べ、同じなら次のルールへ（最後の受付番号は、全部同じときだけ）');
    await hoverLine('if (d !== 0) return d;', { ax: 0.4, hold: 1800 });
  });

  /* 3 — the class (mistake 2: the age on the application date) */
  scene('age', async () => {
    Caption.step(3);
    skip('21:06');
    await Code.panel(false);
    await Code.openFile(APPL, { top: 0 });
    Caption.set('申込者：世帯から指数を出し、生年月日から入所するクラス（0〜5 歳児）を決める');
    await hoverLine('export function ageOn(birth: string, date: string)', { ax: 0.4, hold: 1300 });
    const tg = Code.find('// TODO').line;
    await selectWhole(tg);
    await Code.type(code(F.typed.age), { kps: 16 });
    Caption.set('満年齢：誕生日の前なら 1 つ引く（4 月 1 日生まれは、4 月 1 日にもう 1 つ上）');
    await hoverLine('return y - by - (m < bm', { ax: 0.5, hold: 1600 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.appl), { kps: 18 });
    await Code.save();
    check(APPL, F.want[APPL][0], 'appl');
    await Code.openFile('tests/applicant.test.ts', { top: 0 });
    Caption.set('テスト：指数の合計と、11 月生まれ・4 月 1 日生まれのクラス');
    await hoverLine("it('基準指数は父母の合計", { hold: 1000 });
    await hoverLine("it('11 月生まれ", { hold: 1300 });
    await hoverLine("it('4 月 1 日生まれは", { hold: 1200 });
    await Code.panel(true, { tall: true });
    await clearTerm();
    await Term.run('npm test -- tests/applicant.test.ts', Out('age1'), { gap: 25 });
    await termScroll(/applicant\.test\.ts \(3 tests/);
    Caption.issue('テスト失敗', '11 月生まれの子が 0 歳児クラスに（2027 年 4 月 1 日には 1 歳）');
    Issue.show(termRows(/×|expected \+0 to be 1/, 900, 60), '1 歳児のはずが 0 歳児');
    await wait(2800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(APPL);
    Caption.set('原因：申込日（11/10）の年齢でクラスを決めていた → 入所する年度の 4 月 1 日の年齢に');
    const al = Code.find(F.AGE_BAD).line;
    Issue.show(linesRect(al, al, 700), '申込日の年齢', { below: true });
    await wait(2600);
    Issue.hide();
    await Code.overwrite('c.appliedOn), // 年齢でクラスを決める', code(['`${FISCAL_YEAR}-04-01`), // 入所する年度の 4 月 1 日の年齢でクラスを決める']), { kps: 16 });
    await Code.save();
    check(APPL, F.want[APPL][1], 'appl-fix');
    await Code.panel(true, { tall: true });
    await clearTerm();
    await again('npm test -- tests/applicant.test.ts', Out('age2'), { gap: 30 });
    Caption.fixed('2027-04-01 の年齢で 1 歳児クラスに。3 件とも合格');
    Issue.ok(termRows(/Tests\s+3 passed/, 900, 14), '3 件とも合格');
    await readHold(3750);
    Issue.hide();
  });

  /* 4 — the allocation and the screens */
  scene('alloc', async () => {
    Caption.step(4);
    skip('21:18');
    await Code.panel(false);
    await Code.openFile(ALLOC, { top: 0 });
    Caption.set('利用調整（指数優先）：選考の順番に 1 人ずつ、第 1 希望から、そのクラスに空きのある園に');
    await hoverLine('利用調整（指数優先）', { ax: 0.4, hold: 1300 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.alloc), { kps: 15 });
    await Code.save();
    check(ALLOC, F.want[ALLOC][0], 'alloc');
    await hoverLine('const pick = app.prefs.findIndex(', { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    Caption.set('全部のテスト');
    await clearTerm();
    await Term.run('npm test', Out('all1'), { gap: 30 });
    Issue.ok(termRows(/Tests\s+9 passed/, 900, 14), '9 件すべて合格');
    await readHold(3550);
    Issue.hide();

    await Code.panel(false);
    await collapse('shared');
    await Code.openFile('server/api/allocation.post.ts', { top: 0 });
    Caption.set('選考を実行する API：申込者を順番に並べて園を決め、結果を 1 つのトランザクションで保存');
    const ta = Code.find('// TODO').line;
    await selectWhole(ta);
    await Code.type(code(F.typed.api), { kps: 24 });
    await Code.save();
    check('server/api/allocation.post.ts', F.want['server/api/allocation.post.ts'], 'api');
    await hoverLine('const result = allocate(ranked, await loadSeats());', { ax: 0.5, hold: 1400 });
    await hoverLine('await db.transaction(async (tx) => {', { ax: 0.45, hold: 1200 });
    await collapse('server');
    await Code.openFile('app/pages/allocation.vue', { top: 0 });
    Caption.set('担当課の画面（Vue）：園 × クラスの内定数と、一人ずつの結果（第何希望か・保留）');
    await hoverLine('async function run()', { ax: 0.4, hold: 1200 });
    await hoverLine('<tr v-for="r in data.rows"', { ax: 0.45, hold: 1400 });
    await hoverLine('<td class="child-name">{{ r.name }}</td>', { ax: 0.45, hold: 1200 });
    await collapse('app');

    await Code.panel(true);
    await TT.add('dev');
    await Term.run('npm run dev', Out('dev1'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await wait(500);
    skip('21:27');
    await Win.switchTo('browser');
    Caption.set('申込と指数：選考の順番。子どもの名前はぼかしています');
    await Browser.typeUrl(`${HOST}/applications`);
    await go('apps', `${HOST}/applications`, { ms: 900 });
    await hoverUi(el('tbody tr:first-child'), { ax: 0.5, hold: 1300 });
    Caption.set('合計 100 が 6 人：基準指数 100 の世帯が先、その中は所得割額の低い順');
    Issue.ok(inApp('tr[data-id="C007"], tr[data-id="C022"]'), '同点時の優先順位');
    await readHold(4350);
    Issue.hide();
    Caption.set('2025 年 11 月生まれの子は 1 歳児クラス（2027 年 4 月 1 日の年齢）');
    Issue.ok(inApp('tr[data-id="C004"]'), '1 歳児');
    await readHold(3750);
    Issue.hide();
    Caption.set('下の方は指数の低い世帯（求職中・祖父母が同居など）。希望は第 1 から順に最大 5 つ');
    await App.scroll('app', 420, 1000);
    await hoverUi(el('tr[data-id="C020"]'), { ax: 0.5, hold: 1500 });
    await hoverUi(el('tr[data-id="C010"] .prefs'), { ax: 0.5, hold: 1400 });
    await App.scroll('app', 0, 800);

    skip('21:33');
    await link('.hd nav a[href="/allocation"]', 'alloc0', `${HOST}/allocation`);
    Caption.set('選考結果：「選考を実行」で、順番に希望の園を決める');
    await step('#run', 'alloc1', { ms: 900, after: 600 });
    TT.print('dev', devLines('devRun1'));
    Caption.set('園 × クラスの内定数 / 受け入れ可能数。いっぱいのクラスは赤');
    await hoverUi(el('.seats td.full'), { ax: 0.5, hold: 1300 });
    Issue.ok(inApp('.seats'), '内定 / 受け入れ可能数');
    await readHold(4150);
    Issue.hide();
    Caption.set('どの希望にも空きのない子は保留（2 人）');
    await App.scroll('app', 520, 1000);
    Issue.show(inApp('tr.pending'), '保留');
    await wait(2600);
    Issue.hide();
    await App.scroll('app', 0, 900);
    Caption.set('順番の早い子から第 1 希望に内定。空きのない希望は飛ばして次の希望へ');
    await hoverUi(el('tr[data-id="C002"]'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('tr[data-id="C016"]'), { ax: 0.55, hold: 1300 });
  });

  /* 5 — siblings who asked to enter together (mistake 3) */
  scene('siblings', async () => {
    Caption.step(5);
    Caption.issue('きょうだいが別々の園', '同時入所を希望した H07 の 2 人が、サンプル中央（第 1）とサンプル北（第 2）に分かれた');
    Issue.show(inApp('tr[data-id="C007"], tr[data-id="C008"]'), '別々の園に内定');
    await hoverUi(el('tr[data-id="C008"]'), { ax: 0.55, hold: 1500 });
    await wait(2000);
    Issue.hide();

    skip('21:41');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(ATEST, { top: 0 });
    Caption.set('先にテスト：2 人とも入れる第 2 希望にそろって内定、入れる園がなければ 2 人とも保留');
    const last = lineOf(ATEST, "expect(where(allocate([app(1), app(2)], { 'N1:1': 1 }))).toEqual(['N1', null]);") + 1;
    await Code.reveal(last, 500);
    await Code.newLineAfter(last);
    await Code.type(code(['', ...F.typed.sib], { after: '  });' }), { kps: 26 });
    await Code.save();
    check(ATEST, F.want[ATEST], 'sib-tests');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await clearTerm();
    await Term.run('npm test -- tests/allocate.test.ts', Out('sib1'), { gap: 25 });
    await termScroll(/allocate\.test\.ts \(4 tests/);
    Caption.issue('テスト失敗', '2 件とも失敗：1 人ずつ決めているので、きょうだいがばらばらになる');
    Issue.show(termRows(/×/, 900, 120), '2 件失敗');
    await wait(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(ALLOC);
    Caption.set('直す：同時入所の世帯はまとめて、全員分の空きがある園を希望順に探す（なければ全員保留）');
    const a0 = Code.find(F.ALLOC_BAD[0]).line;
    await Code.scrollTo(Math.max(0, a0 - 8), 600);
    await Code.selectLines(a0, a0 + F.ALLOC_BAD.length - 1);
    await Code.type(code(F.typed.allocFix), { kps: 20 });
    await Code.save();
    check(ALLOC, F.want[ALLOC][1], 'alloc-fix');
    await hoverLine('const pick = app.prefs.findIndex(fits);', { ax: 0.45, hold: 1300 });
    await hoverLine('for (const c of group) {', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    await clearTerm();
    await Term.run('npm test', Out('all2'), { gap: 30 });
    Caption.fixed('11 件すべて合格');
    Issue.ok(termRows(/Tests\s+11 passed/, 900, 14), '11 件すべて合格');
    await readHold(3750);
    Issue.hide();
    await TT.pick('dev');
    TT.print('dev', devLines('devHmr'));
    Caption.set('nuxt dev がサーバーのコードを読み直す');
    await readHold(3150);

    skip('21:52');
    await Win.switchTo('browser');
    Caption.set('もう一度、選考を実行');
    await step('#run', 'alloc2', { ms: 900, after: 600 });
    TT.print('dev', devLines('devRun2'));
    Caption.fixed('H07 の 2 人は、そろって入れる第 2 希望のサンプル北保育園に内定');
    Issue.ok(inApp('tr[data-id="C007"], tr[data-id="C008"]'), 'そろって第 2 希望');
    await readHold(4550);
    Issue.hide();
    Caption.set('空いたサンプル中央の 0 歳児の枠は、次の順番の子へ（第 2 希望 → 第 1 希望に）');
    await hoverUi(el('tr[data-id="C016"]'), { ax: 0.5, hold: 1800 });
    Caption.set('その分、0 歳児の枠が埋まり、H10 の世帯の 0 歳の子は保留に（内定 19 人・保留 3 人）');
    Issue.show(inApp('tr[data-id="C011"]'), '保留');
    await wait(2600);
    Issue.hide();
    await hoverUi(el('.seats'), { ax: 0.3, ay: 0.4, hold: 1600 });
  });

  /* 6 — the notice (print view) */
  scene('notice', async () => {
    Caption.step(6);
    skip('21:58');
    await link('tr[data-id="C008"] a[href="/notices/C008"]', 'notice', `${HOST}/notices/C008`);
    Caption.set('内定通知書の印刷画面（A4・印刷のときはヘッダーを出さない）。日付は開発用に固定した今日');
    await hoverUi(el('.paper h1'), { ax: 0.5, hold: 1400 });
    await hoverUi(el('.notice tr:nth-child(3)'), { ax: 0.4, hold: 1400 });
    Issue.ok(inApp('.notice tr'), '園・クラス・指数');
    await readHold(4350);
    Issue.hide();
    await hoverUi(el('.paper .no'), { ax: 0.5, hold: 1200 });
    await hoverUi(el('.notes li:nth-child(2)'), { ax: 0.4, hold: 1800 });
    await hoverUi(el('.notes li:last-child'), { ax: 0.4, hold: 1400 });
    Caption.set('架空のサンプル市の基準で、指数・同点時の順番・4 月 1 日のクラス・希望順・きょうだい同時入所まで');
    await wait(12000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Code.init(F.files, F.tree);
      Code.show('docs/rules.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
