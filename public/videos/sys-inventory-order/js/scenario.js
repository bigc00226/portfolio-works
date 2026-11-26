/*
 * Timeline: 食品卸の在庫・発注管理システム（自主開発）— Node.js 22 running TypeScript as is, PostgreSQL (PGlite), pdf-lib.
 * The requirements and the development data (an expired lot still in stock) → the reorder point and the safety stock
 * (the arrival date counted in calendar days, not business days) → allocation by best-before date (FEFO: the expired
 * lot allocated first) → the stock and reorder screens (the order quantity in pieces taken for cases) → the purchase
 * orders and the PDF → type check, tests, commit.
 * Everything on screen is the real project, run for real (tools/snapshots/sys-inventory-order/capture.js): the code at
 * each stage (js/project-src.js), the terminal output (js/run-log.js), the app's pages as Chrome loaded them
 * (js/site-snapshot.js) and the PDF in Chrome's viewer (js/po-pdf.js). Every company, product and figure is invented.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, W11 = window.Win11;
  const P = window.PROJECT_SRC, LOG = window.RUN_LOG, PV = window.PDFV;
  const { $, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Browser, Store, Term } = K;
  const HOST = 'localhost:8080';
  const PO = PV.data.no;
  const REORDER = 'src/reorder.ts', ALLOC = 'src/allocate.ts', T_REORDER = 'test/reorder.test.ts', T_ALLOC = 'test/allocate.test.ts';
  const at = (stage, file) => P.files(stage)[file];
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));
  const TITLE = (k) => ((S.pages[k] && S.pages[k].pc || '').match(/<title>([^<]*)<\/title>/) || [])[1] || '在庫・発注管理';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '安全在庫': { r: 'anzenzaiko', segs: ['安全', '在庫'] },
    '安全係数': { r: 'anzenkeisuu', segs: ['安全', '係数'] },
    '×': { r: 'kakeru', segs: ['×'] },
    '標準偏差': { r: 'hyoujunhensa', segs: ['標準', '偏差'] },
    '√リードタイム': [{ r: 'ru-to', segs: ['√'] }, { r: 'ri-doataimu', segs: ['リードタイム'] }],
    '発注点': { r: 'hacchuuten', segs: ['発注点'] },
    '平均': { r: 'heikin', segs: ['平均'] },
    'リードタイム': { r: 'ri-doataimu', segs: ['リードタイム'] },
    '納品予定日：リードタイムは営業日で数える': [{ r: 'nouhinyoteibi:', segs: ['納品', '予定日：'] }, { r: 'ri-doataimuha', segs: ['リードタイムは'] }, { r: 'eigyoubidekazoeru', segs: ['営業日で', '数える'] }],
    'ケース単位に切り上げる（入数': [{ r: 'ke-sutanninikiriageru', segs: ['ケース', '単位に', '切り上げる'] }, { r: '(nyuusuu', segs: ['（', '入数'] }],
    '）': { r: ')', segs: ['）'] },
    '袋': { r: 'fukuro', segs: ['袋'] },
    '→': { r: 'yajirushi', segs: ['→'] },
    'ケース': { r: 'ke-su', segs: ['ケース'] },
    '発注提案：有効在庫': [{ r: 'hacchuuteian:', segs: ['発注', '提案：'] }, { r: 'yuukouzaiko', segs: ['有効', '在庫'] }],
    '発注残が発注点を下回ったら、発注点': [{ r: 'hacchuuzanga', segs: ['発注残が'] }, { r: 'hacchuutenwoshitamawattara,', segs: ['発注点を', '下回ったら、'] }, { r: 'hacchuuten', segs: ['発注点'] }],
    '営業日分まで（ケース単位に切り上げ）': [{ r: 'eigyoubibunmade', segs: ['営業日分', 'まで'] }, { r: '(ke-sutanninikiriage)', segs: ['（', 'ケース', '単位に', '切り上げ', '）'] }],
  };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  /** several elements as one box */
  const RS = (els, pad = 2) => () => {
    const list = (typeof els === 'function' ? els() : els).filter(Boolean);
    if (!list.length) return null;
    const rs = list.map((e) => screenRect(e));
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top)), r2 = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
    return { left: l - pad, top: t - pad, width: r2 - l + pad * 2, height: b - t + pad * 2 };
  };
  const linesRect = (a, b, w = 1100) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** terminal rows (the last ones matching) as one box */
  const termRows = (re) => [...document.querySelectorAll('#vsTerm > div')].filter((x) => re.test(x.textContent));
  const termRect = (reA, reB, w = 820) => () => {
    const a = termRows(reA).pop(), b = reB ? termRows(reB).pop() : a;
    if (!a || !b) return null;
    const r1 = screenRect(a), r2 = screenRect(b);
    return { left: r1.left - 4, top: r1.top, width: w, height: r2.bottom - r1.top };
  };
  const openAt = async (path, o) => { if (Code.files[path]) Code.files[path].lastLeft = 0; await Code.openFile(path, o); };
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  async function flash(rect, label, ms = 2400, ok = true) { (ok ? Issue.ok : Issue.show).call(Issue, rect, label); await wait(ms); Issue.hide(); }

  /** a command typed in the terminal and its real output (js/run-log.js); `pause`: ms before the output starts */
  async function run(log, o = {}) {
    const out = [o.pause != null ? o.pause : 500, ...log.lines];
    if (o.hold) out.splice(o.hold[0] + 1, 0, o.hold[1]); // [line, ms]: the command works before that line comes

    await Term.run(o.cmd || log.cmd, out, { kps: o.kps || 18, gap: o.gap || 28, noPrompt: o.noPrompt });
  }

  /* ------------------------------------------------------- the dev server's log (npm run dev) */
  const DEV = LOG.dev;
  const devQueue = [];
  /** the server's log lines up to (and with) the next one matching `re` — added while the browser is in front */
  function devLog(re) {
    while (devQueue.length) {
      const l = devQueue.shift();
      Term.lines.push(l);
      if (re.test(l.replace(/<[^>]+>/g, ''))) break;
    }
    Term.render(null);
  }

  /* ------------------------------------------------------------ the app in Chrome */
  const app = () => Store.doc;
  const q = (sel) => app() && app().querySelector(sel);
  const qa = (sel) => (app() ? [...app().querySelectorAll(sel)] : []);
  /** a page of the app as the dev server sent it (js/site-snapshot.js) in the tab "app" */
  async function appPage(key, path, o = {}) {
    Browser.nav('app', { title: TITLE(key), url: HOST + path, page: 'store', fav: 'dev' });
    Browser.loading('app', true);
    await Store.load(key);
    await wait(o.ms || 320);
    Browser.loading('app', false);
    if (o.log) devLog(o.log);
    await wait(o.after != null ? o.after : 400);
  }
  const navLink = (href) => q(`nav a[href="${href}"]`);
  const row = (sku) => q(`tr[data-sku="${sku}"]`);
  const lotRow = (lot) => q(`tr[data-lot="${lot}"]`);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the requirements, the development data */
  scene('data', async () => {
    Caption.step(1);
    Caption.set('自主開発：食品卸（業務用食材）の在庫・発注管理 — 発注は担当者の勘と Excel、欠品と期限切れの廃棄が両方起きている');
    const req = Code.text('docs/requirements.md');
    await hover(Code.lineEl(lineOf(req, '発注は担当者')), 1800, { ax: 0.35 });
    await hover(Code.lineEl(lineOf(req, '冷蔵品')), 1600, { ax: 0.35 });
    const r0 = lineOf(req, '## 発注点');
    Caption.set('発注点：出荷実績の平均とばらつきから安全在庫を足し、リードタイム（営業日）分の出荷に備える');
    await flash(linesRect(r0 + 2, r0 + 7, 980), '発注点・安全在庫・ケース単位の発注数', 3000);
    await hover(Code.lineEl(lineOf(req, 'リードタイムは仕入先ごと')), 1600, { ax: 0.3 });
    const a0 = lineOf(req, '## 引当');
    Caption.set('引当：賞味期限の早いロットから出す（FEFO）・最低残存日数を満たさないロットは出さない');
    await flash(linesRect(a0 + 2, a0 + 3, 980), '賞味期限の早い順・最低残存日数', 2600);
    const p0 = lineOf(req, '## 発注書');
    await hover(Code.lineEl(p0 + 2), 1300, { ax: 0.3 });
    await hover(Code.lineEl(p0 + 3), 1300, { ax: 0.3 });
    // the business-day calendar (written already)
    Caption.set('営業日のカレンダー（src/calendar.ts）：2026 年の祝日と、営業日を数える関数はできている');
    await openAt('src/calendar.ts', { top: 0 });
    const cal = Code.text('src/calendar.ts');
    const h0 = lineOf(cal, 'export const HOLIDAYS');
    await flash(linesRect(h0 - 1, h0 + 4, 1000), '2026 年の祝日（11/03 文化の日・11/23 勤労感謝の日）', 2800);
    const ab = lineOf(cal, 'export function addBusinessDays');
    await Code.reveal(ab + 6, 500);
    await flash(linesRect(ab - 1, ab + 7, 900), 'addBusinessDays：土日・祝日を飛ばして n 営業日後', 2600);
    // the tables
    Caption.set('PostgreSQL のテーブル：仕入先・商品（入数・最低残存日数）・ロット（賞味期限）・出荷実績・発注書');
    await openAt('db/schema.sql', { top: 0 });
    const sql = Code.text('db/schema.sql');
    const i0 = lineOf(sql, 'CREATE TABLE items');
    await flash(linesRect(i0 + 5, i0 + 7, 900), '入数・ケース単価・最低残存日数', 2400);
    const l0 = lineOf(sql, 'CREATE TABLE lots');
    await flash(linesRect(l0, l0 + 6, 900), 'ロットごとの数量・製造日・賞味期限', 2400);
    // the development data
    Caption.set('開発用のデータ（scripts/seed.ts）：会社・商品・ロットはすべて架空、出荷実績は種を固定した乱数で 13 週分');
    await openAt('scripts/seed.ts', { top: 0 });
    const sd = Code.text('scripts/seed.ts');
    const sp0 = lineOf(sd, "['S01',");
    await flash(linesRect(sp0, sp0 + 2, 700), '仕入先（架空）とリードタイム（営業日）', 2600);
    const it0 = lineOf(sd, "['M-1101',");
    await flash(linesRect(it0, it0 + 7, 1250), '入数・ケース単価・最低残存日数・1 日の出荷（平均, ばらつき）', 3200);
    Caption.set('開発用のデータを作り直す：仕入先 3・商品 8・ロット 15・出荷実績 13 週分（PGlite：WebAssembly の PostgreSQL）');
    await Code.panel(true);
    await run(LOG.dbReset, { pause: 300, hold: [4, 2800] });
    mark('db');
    await wait(1200);
    Caption.set('商品マスタ：在庫と出荷は本・袋・パック（バラ）、仕入はケース（入数）— 単位が 2 つある');
    await Code.panel(true, { tall: true });
    await run(LOG.sqlItems, { kps: 26, pause: 700 });
    await wait(500);
    Issue.ok(termRect(/^ E-1201 |/, /^ D-3305 |/, 760), 'unit（バラの単位）・case_qty（入数）');
    await wait(3400);
    Issue.hide();
    Caption.set('生クリーム（M-1101）の出荷実績：日ごとの合計を SQL で');
    await run(LOG.sqlDaily, { kps: 26, pause: 700 });
    await wait(500);
    Caption.set('日によって 8〜18 本 — このばらつき（標準偏差）を安全在庫で吸収する');
    Issue.ok(termRect(/2026-10-19 \|/, /2026-10-30 \|/, 230), '日ごとの出荷数');
    await wait(3200);
    Issue.hide();
    Caption.set('生クリーム（M-1101）のロットを SQL で確認');
    await run(LOG.sqlLots, { kps: 24, pause: 700 });
    await wait(600);
    Caption.issue('期限切れのロット', '10/31 期限の M1101-1018（12 本）がまだ在庫に — 古い順に出すだけだと、これを出荷してしまう');
    Issue.show(termRect(/M1101-1018 \| M-1101/, null, 470), '賞味期限 2026-10-31');
    await wait(3600);
    Issue.hide();
  });

  /* 2 — the reorder point: safety stock, lead time in business days */
  scene('reorder', async () => {
    Caption.step(2);
    W11.skipTo('17:18');
    Caption.set('テストから（test/reorder.test.ts・node:test）：平均 14・標準偏差 2.67 → 安全在庫 7・発注点 35');
    await Code.panel(false);
    await openAt(T_REORDER, { top: 0 });
    const tr0 = Code.text(T_REORDER);
    const ms0 = lineOf(tr0, "test('出荷の平均と標準偏差'");
    await flash(linesRect(ms0, ms0 + 4, 900), '平均 14・標準偏差 2.67', 2600);
    await flash(linesRect(ms0 + 6, ms0 + 10, 900), '1.65 × 2.67 × √2 = 6.23 → 7・14 × 2 + 7 = 35', 3200);
    Caption.set('発注点の計算（src/reorder.ts）：出荷の平均と標準偏差はできている — 安全在庫・発注点・納品予定日を書く');
    await openAt(REORDER, { top: 0 });
    const t = Code.text(REORDER);
    const d0 = lineOf(t, 'export function demandStats');
    await flash(linesRect(d0 - 1, d0 + 6, 980), '1 営業日あたりの平均・標準偏差（標本）', 2200);
    const blank = lineOf(Code.text(REORDER), '/** 有効在庫') - 1;
    await Code.reveal(blank + 6, 500);
    await Code.clickAt(blank, 0);
    const fns = P.typed(0).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(['', ...fns], JA), { kps: 15 });
    const s0 = lineOf(Code.text(REORDER), 'export function safetyStock');
    await flash(linesRect(s0 - 1, s0 + 7, 1000), '安全在庫 = 1.65 × σ × √LT・発注点 = 平均 × LT + 安全在庫', 2600);
    // usableQty is there; then the suggestion
    Caption.set('発注提案（suggest）：有効在庫 + 発注残が発注点を下回ったら、発注点 + 5 営業日分まで発注');
    const u0 = lineOf(Code.text(REORDER), 'export function usableQty');
    await Code.reveal(u0 + 4, 500);
    await flash(linesRect(u0 - 1, u0 + 4, 1000), '有効在庫：最低残存日数を満たすロットだけ', 2200);
    const blank2 = lineOf(Code.text(REORDER), '/** 出荷実績（日付') - 1;
    await Code.reveal(blank2 + 9, 500);
    await Code.clickAt(blank2, 0);
    const sug = P.typed(2).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(['', ...sug], JA), { kps: 15 });
    await Code.save();
    check(REORDER, at(0, REORDER), 'reorder typed');
    mark('reorder-typed');
    // the tests were written first
    Caption.set('テストは先に書いてある（node:test）：営業日・祝日をまたぐ納品予定日も');
    await openAt(T_REORDER, { top: 0 });
    const tt = Code.text(T_REORDER);
    const a0 = lineOf(tt, "describe('納品予定日");
    await flash(linesRect(a0, a0 + 7, 900), '11/03（文化の日）・土日をまたぐ', 2600);
    await Code.panel(true, { tall: true });
    await run(LOG.reorder0, { pause: 900, gap: 16 });
    mark('reorder-fail');
    Caption.issue('リードタイムの数え方', '納品予定日が早い：11/06（金）の 2 営業日後は 11/10 なのに 11/08（日）— 暦日で計算');
    Issue.show(termRect(/actual: '2026-11-08'/, /expected: '2026-11-10'/, 420), '11/08（日曜）');
    await wait(3600);
    Issue.hide();
    // the fix
    await Code.panel(false);
    await openAt(REORDER);
    const b0 = lineOf(Code.text(REORDER), 'return addDays(orderDate, leadDays);');
    await Code.reveal(b0, 500);
    Issue.show(linesRect(b0, b0, 900), 'addDays：土日・祝日も数える');
    await wait(2200);
    Issue.hide();
    Caption.set('calendar.ts の addBusinessDays（土日と祝日を除いて数える）に替える');
    await Code.overwrite('addDays(orderDate', 'addBusinessDays', { len: 7, kps: 16 });
    await Code.save();
    check(REORDER, at(1, REORDER), 'reorder fix 1');
    await Code.panel(true, { tall: true });
    await run(LOG.reorder1, { pause: 800, gap: 30 });
    mark('reorder-ok');
    Caption.fixed('納品予定日をリードタイムの営業日で — 11/02 の 3 営業日後は 11/06（11/03 文化の日を除く）');
    Issue.ok(termRect(/ℹ pass 5/, null, 300), 'テスト 5 件成功');
    await wait(2800);
    Issue.hide();
  });

  /* 3 — allocation by best-before date (FEFO) */
  scene('allocate', async () => {
    Caption.step(3);
    W11.skipTo('17:52');
    Caption.set('出荷の引当（src/allocate.ts）：賞味期限の早いロットから順に、必要な数だけ');
    await Code.panel(false);
    await openAt(ALLOC, { top: 0 });
    const sig = lineOf(Code.text(ALLOC), 'export function allocate(');
    await hover(Code.lineEl(sig - 3), 1400, { ax: 0.3 });
    await Code.newLineAfter(sig, { clickCol: 20 });
    const body = P.typed(1).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(body, JA, { after: Code.files[ALLOC].lines[sig] }), { kps: 15 });
    await Code.save();
    check(ALLOC, at(0, ALLOC), 'allocate typed');
    mark('allocate-typed');
    const lp = lineOf(Code.text(ALLOC), 'for (const lot of usable)');
    await flash(linesRect(lp, lp + 5, 1000), '期限の早い順に、残りの数だけ取る（足りなければ short）', 2800);
    Caption.set('テスト：生クリームの 3 ロット（10/31・11/06・11/11 期限）を、11/02 納品・最低残存 3 日で');
    await openAt(T_ALLOC, { top: 0 });
    const ta = Code.text(T_ALLOC);
    const f0 = lineOf(ta, 'const L1029');
    await flash(linesRect(f0 - 1, f0 + 2, 1150), '10/31 期限のロット（M1101-1018）を含む', 2600);
    const t1 = lineOf(ta, "test('期限切れのロットは引き当てない'");
    await Code.reveal(t1 + 10, 500);
    await hover(Code.lineEl(t1), 1500, { ax: 0.25 });
    await hover(Code.lineEl(lineOf(ta, "test('残存日数が足りない")), 1500, { ax: 0.25 });
    await Code.panel(true, { tall: true });
    await run(LOG.allocate1, { pause: 900, gap: 14 });
    mark('allocate-fail');
    Caption.issue('期限切れロットの引当', '10/31 期限の M1101-1018 を最初に引当 — 古い順に並べただけで、期限を見ていない');
    Issue.show(termRect(/actual: \[ 'M1101-1018×12', 'M1101-1024×12' \]/, /expected: \[ 'M1101-1029×24' \]/, 520), '期限切れ・残存不足のロット');
    await wait(3800);
    Issue.hide();
    // the fix
    await Code.panel(false);
    await openAt(ALLOC);
    Caption.set('並べる前に、納品日に最低残存日数を満たさないロット（期限切れを含む）を除く');
    await Code.lineAfter('  const usable = lots', [{ direct: '  .filter((l) => daysBetween(deliveryDate, l.bestBefore) >= minRemainDays)' }], { kps: 16 });
    await Code.save();
    check(ALLOC, at(2, ALLOC), 'allocate fix 2');
    const u0 = lineOf(Code.text(ALLOC), '.filter((l) => daysBetween(deliveryDate');
    Issue.ok(linesRect(u0, u0, 900), '納品日の残り日数 ≧ 最低残存日数');
    await wait(2000);
    Issue.hide();
    await Code.panel(true, { tall: true });
    await run(LOG.allocate2, { pause: 800, gap: 30 });
    mark('allocate-ok');
    Caption.fixed('期限切れ・残存日数の足りないロットは引き当てない — 11/06 期限 18 本 → 11/11 期限 6 本の順');
    Issue.ok(termRect(/ℹ pass 4/, null, 300), 'テスト 4 件成功');
    await wait(2800);
    Issue.hide();
    Caption.set('在庫画面の出荷順も同じ allocate()：翌営業日（納品日）の時点で、商品ごとに全ロットを引き当てて並べる');
    await Code.panel(false);
    await openAt('src/server.ts', { top: 0 });
    const st0 = lineOf(Code.text('src/server.ts'), "url.pathname === '/stock'");
    await Code.reveal(st0 + 8, 500);
    await flash(linesRect(st0, st0 + 7, 1250), '/stock：allocate(ロット, 全数, 納品日, 最低残存日数)', 3000);
  });

  /* 4 — the screens: stock, reorder suggestions (pieces taken for cases) */
  scene('screens', async () => {
    Caption.step(4);
    W11.skipTo('18:40');
    Caption.set('画面は node:http（src/server.ts）がサーバー側で HTML を返す — 発注提案は今日の時点で全商品を計算');
    await Code.panel(false);
    await openAt('src/server.ts', { top: 0 });
    const sv = Code.text('src/server.ts');
    const rr = lineOf(sv, 'async function reorderRows');
    await Code.reveal(rr + 10, 500);
    await flash(linesRect(rr - 1, rr + 10, 1250), '出荷実績・ロット・発注残 → suggest()', 3000);
    Caption.set('画面で確認：npm run dev（node --watch：TypeScript をそのまま実行・保存で再起動）');
    await Code.panel(true);
    devQueue.push(...DEV.start);
    await Term.run(DEV.cmd, [], { kps: 16, noPrompt: true });
    devLog(/http:\/\/localhost:8080/);
    await wait(1200);
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST + '/stock');
    await appPage('stock', '/stock', { log: /GET \/favicon/ });
    mark('stock');
    Caption.set('在庫：11/02（月）納品分の出荷順 — 期限切れ・残存日数の足りないロットは「出荷不可」');
    await flash(R(q('.cards .card.warn'), 4), '出荷不可のロット 4', 2000);
    await flash(RS(() => [row('M-1101'), lotRow('M1101-1029')], 2), '生クリーム：11/06 → 11/11 の順・10/31 は出荷不可', 3000);
    await hover(lotRow('E1201-1027'), 1500, { ax: 0.85 });
    await hover(lotRow('M1102-1025'), 1500, { ax: 0.85 });
    await Store.scroll(330, 1100);
    await hover(lotRow('D3305-0315'), 1600, { ax: 0.85 });
    await Store.scroll(0, 900);
    // the reorder suggestions
    await click(navLink('/reorder'));
    await appPage('reorder-bug', '/reorder', { log: /GET \/reorder/ });
    mark('reorder-bug');
    Caption.set('発注提案：有効在庫 + 発注残が発注点を下回った商品にチェック・提案数と金額');
    await hover(q('.note'), 1800, { ax: 0.3 });
    await hover(row('M-1102'), 1400, { ax: 0.45 });
    await hover(q('tr[data-sku="M-1102"] td.qty'), 1200);
    await hover(q('tr[data-sku="F-2203"] td.qty'), 1200);
    Caption.issue('単位の取り違え', '牛乳が 233 ケース（2,796 本）・発注金額 ¥2,527,800 — バラの数をそのままケース数に');
    Issue.show(RS(() => [...qa('tr.low td.qty'), ...qa('tr.low td.amt')], 3), '提案数がバラの数のまま');
    await wait(3400);
    Issue.hide();
    await flash(R(q('.bar .sum'), 4), '¥2,527,800', 1800, false);
    // the fix
    await Win.switchTo('code');
    await Code.panel(true);
    await openAt(REORDER);
    const c0 = lineOf(Code.text(REORDER), 'const cases = Math.max(0, Math.ceil(need));');
    await Code.reveal(c0, 500);
    Caption.set('need は本・袋（バラ）の数 — 入数で割ってからケースに切り上げる');
    Issue.show(linesRect(c0 - 2, c0, 1000), 'need：本・袋の数');
    await wait(2600);
    Issue.hide();
    await Code.overwrite('Math.ceil(need));', 'need / item.caseQty', { offset: 10, len: 4, kps: 16 });
    await Code.save();
    check(REORDER, at(3, REORDER), 'reorder fix 3');
    // node --watch restarts the server (it clears the terminal first)
    await wait(500);
    devQueue.length = 0;
    devQueue.push(...DEV.restart[0]);
    Term.lines = [];
    devLog(/http:\/\/localhost:8080/);
    await wait(1600);
    // the test for it
    Caption.set('テストを追加：入数 10 の冷凍むきえび、57 袋 → 6 ケース');
    await openAt(T_REORDER);
    const last = Code.files[T_REORDER].lines.length - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, 0);
    const test = at(3, T_REORDER).slice(at(2, T_REORDER).length).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(['', ...test.slice(1), ''], JA), { kps: 16 });
    await Code.save();
    check(T_REORDER, at(3, T_REORDER), 'reorder test');
    mark('case-test');
    // again in the browser
    await Win.switchTo('browser');
    await Browser.reload(async () => { await Store.load('reorder'); devLog(/GET \/reorder/); }, { key: 'F5' });
    mark('reorder-ok');
    Caption.fixed('牛乳 20 ケース・液卵 4・むきえび 7・ポテト 12・しょうゆ 5 — 発注金額 ¥260,020（税抜）');
    Issue.ok(RS(() => [...qa('tr.low td.qty'), ...qa('tr.low td.amt')], 3), 'ケース単位');
    await wait(3000);
    Issue.hide();
    Caption.set('牛乳：平均 39.2 本／日・安全在庫 18・発注点 97 — 有効在庫 60 本 < 97 → 97 + 5 営業日分 196 − 60 = 233 本 → 12 本入り 20 ケース');
    await flash(R(row('M-1102'), 2), '233 本 ÷ 12 → 20 ケース（¥45,600）', 4200);
    await hover(row('M-1101'), 1500, { ax: 0.45 });
    Caption.set('生クリームは有効在庫 48 本 ≧ 発注点 36 — 今回は発注しない（10/31 期限の 12 本は有効在庫に数えない）');
    await wait(2600);
    await flash(R(q('.bar .sum'), 4), '¥260,020', 1800);
  });

  /* 5 — purchase orders and the PDF */
  scene('po', async () => {
    Caption.step(5);
    W11.skipTo('19:26');
    Caption.set('発注書（src/purchase-order.ts）：提案を仕入先ごとにまとめ、発注番号 PO-日付-連番・納品予定日は営業日で');
    await Win.switchTo('code');
    await Code.panel(false);
    await openAt('src/purchase-order.ts', { top: 0 });
    const po = Code.text('src/purchase-order.ts');
    const tx = lineOf(po, 'export const taxOf');
    await flash(linesRect(tx - 1, tx, 1100), '飲食料品：軽減税率 8%・1 円未満切り捨て', 2600);
    const bp = lineOf(po, 'export function buildPurchaseOrders');
    await Code.reveal(bp + 26, 500);
    await flash(linesRect(bp + 15, bp + 25, 1100), '仕入先ごとに 1 枚・PO-YYYYMMDD-連番・arrivalDate()', 3000);
    await Win.switchTo('browser');
    Caption.set('チェックした 5 商品で発注書を作成：仕入先ごとに 1 枚・発注番号 PO-日付-連番');
    await hover(row('E-1201'), 900, { ax: 0.02 });
    await hover(row('F-2203'), 900, { ax: 0.02 });
    await click(q('form button[type="submit"]'));
    await appPage('po-list', '/purchase-orders?created=PO-20261101-001,PO-20261101-002,PO-20261101-003', { log: /GET \/purchase-orders/ });
    mark('po-list');
    await flash(R(q('.flash'), 3), '3 件作成', 2000);
    await flash(R(q('.panel table'), 3), 'サンプル乳業・サンプル冷凍食品・サンプル食品工業', 2600);
    for (const no of ['PO-20261101-001', 'PO-20261101-002', 'PO-20261101-003']) await hover(q(`tr[data-po="${no}"]`), 1100, { ax: 0.55 });
    await click(q('a[href="/purchase-orders/PO-20261101-001"]'));
    await appPage('po-detail-001', '/purchase-orders/PO-20261101-001', { log: /GET \/purchase-orders\/PO-20261101-001 / });
    Caption.set('PO-20261101-001（サンプル乳業）：リードタイム 2 営業日 → 納品予定 11/4（水）— 11/03 の祝日は数えない');
    await flash(R(q('dl'), 6), '11/1 発注 → 11/4（水）納品', 2600);
    await hover(q('.panel tbody tr'), 1200, { ax: 0.4 });
    await click(navLink('/purchase-orders'));
    await appPage('po-list-plain', '/purchase-orders', { log: /GET \/purchase-orders \d/ });
    await click(q(`a[href="/purchase-orders/${PO}"]`));
    await appPage('po-detail', '/purchase-orders/' + PO, { log: new RegExp(`GET /purchase-orders/${PO} `) });
    mark('po-detail');
    Caption.set(`${PO}（サンプル冷凍食品）：冷凍品はリードタイム 4 営業日 → 納品予定 11/6（金）`);
    await flash(R(q('dl'), 6), '11/1 発注 → 11/6（金）納品', 2600);
    await hover(q('.panel tbody tr'), 1300, { ax: 0.4 });
    await flash(RS(() => qa('tr.total'), 2), '小計 ¥177,020・消費税 8% ¥14,161・合計 ¥191,181', 2800);
    // the PDF
    await click(q(`a.btn[href="/purchase-orders/${PO}.pdf"]`));
    Browser.nav('app', { title: `発注書 ${PO}`, url: `${HOST}/purchase-orders/${PO}.pdf`, page: 'pdf', fav: 'dev' });
    Browser.loading('app', true);
    PV.show();
    await wait(700);
    Browser.loading('app', false);
    devLog(/\.pdf /);
    mark('pdf');
    Caption.set('発注書の PDF（pdf-lib・A4）：日本語フォントは使う文字だけを埋め込む（BIZ UDPゴシック）');
    await hover(PV.spot('title'), 1400);
    await flash(R(PV.spot('supplier'), 4), '仕入先ごとの宛名', 1800);
    await flash(R(PV.spot('arrival'), 4), '納品予定日 2026年11月6日（金）', 2200);
    await flash(R(PV.spot('table'), 4), 'ケース単位の数量・税抜の単価と金額', 2400);
    await flash(R(PV.spot('totals'), 4), '消費税：軽減税率 8%・1 円未満切り捨て', 2400);
    await hover(PV.spot('note'), 1800, { ax: 0.3 });
    // how the PDF is made
    Caption.set('src/pdf.ts：pdf-lib の subset は日本語の字形が欠けるので、harfbuzz（WebAssembly）で使う文字だけに絞って埋め込む');
    await Win.switchTo('code');
    await openAt('src/pdf.ts', { top: 0 });
    const pd = lineOf(Code.text('src/pdf.ts'), 'async function embed');
    await Code.reveal(pd + 3, 500);
    await flash(linesRect(pd - 4, pd + 2, 1250), 'フォントのサブセット（BIZ UDPゴシック）', 3000);
    await Win.switchTo('browser');
    // the suggestions again: what was ordered counts as on order
    Caption.set('発注したあとの発注提案：発注残を数えるので、同じ商品を二重に発注しない');
    await Browser.typeUrl(HOST + '/reorder');
    await appPage('reorder-after', '/reorder', { log: /GET \/reorder/ });
    mark('reorder-after');
    await flash(RS(() => qa('tr td:nth-child(9)').filter((td) => /ケース/.test(td.textContent)), 3), '発注残（ケース）', 2600);
    await hover(q('.bar .sum'), 1400);
    Caption.set('発注残の分だけ在庫の見込みが増え、5 商品とも発注点を上回った — 提案はなし（¥0）');
    await wait(3000);
  });

  /* 6 — type check, all the tests, commit */
  scene('finish', async () => {
    Caption.step(6);
    W11.skipTo('20:31');
    Caption.set('仕上げ：開発サーバーを止めて、型チェックとテストをまとめて実行');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await wait(900);
    await Keycap.show(['Ctrl', 'C'], 700);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await run(LOG.typecheck, { pause: 2200 });
    Issue.ok(termRect(/> tsc --noEmit/, null, 360), '型エラーなし（tsc 6・strict）');
    await wait(2000);
    Issue.hide();
    await run(LOG.testAll, { pause: 1400, gap: 22, kps: 20 });
    mark('tests');
    Caption.set('テスト 14 件すべて成功：営業日・安全在庫と発注点・ケース単位・FEFO の引当・発注書と消費税');
    Issue.ok(termRect(/ℹ start of coverage report/, /ℹ end of coverage report/, 780), 'カバレッジ（行 97.86%）');
    await wait(3000);
    Issue.hide();
    Caption.set('カバレッジ：reorder.ts の usableQty（37–40 行）と dailySeries（55–56 行）は、まだテストがない — 次に足す');
    Issue.show(termRect(/^ℹs+reorder.tss+|/, null, 780), '37-40・55-56 行が未テスト');
    await wait(3600);
    Issue.hide();
    await run(LOG.status, { pause: 300, kps: 18 });
    await wait(1200);
    await Term.run('git add -A', [], { kps: 18 });
    await run(LOG.commit, { pause: 500, kps: 22 });
    Code.clearStatus(); // committed: the explorer drops the M marks, the source control badge goes
    Issue.ok(termRect(/^\[main /, /files changed/, 620), 'コミット');
    await wait(2200);
    Issue.hide();
    await run(LOG.gitLog, { pause: 300, kps: 18 });
    await wait(1800);
    Caption.allDone();
    Caption.set('食品卸の在庫・発注管理：出荷実績からの発注点（営業日のリードタイム）・賞味期限の早い順の引当・ケース単位の発注提案・仕入先ごとの発注書 PDF');
    await wait(9000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['assets', 'dir', 0], ['data', 'dir', 0], ['db', 'dir', 1], ['db/schema.sql'], ['docs', 'dir', 1], ['docs/requirements.md'], ['node_modules', 'dir', 0],
    ['scripts', 'dir', 0], ['scripts/seed.ts'], ['scripts/sql.ts'],
    ['src', 'dir', 1], ['src/allocate.ts'], ['src/calendar.ts'], ['src/clock.ts'], ['src/db.ts'], ['src/pdf.ts'], ['src/purchase-order.ts'], ['src/reorder.ts'], ['src/server.ts'], ['src/subset-font.d.ts'], ['src/types.ts'], ['src/views.ts'],
    ['test', 'dir', 1], ['test/allocate.test.ts'], ['test/calendar.test.ts'], ['test/purchase-order.test.ts'], ['test/reorder.test.ts'],
    ['.gitignore'], ['package.json'], ['README.md'], ['tsconfig.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: ['stock', 'reorder-bug', 'reorder', 'po-list', 'po-detail', 'reorder-after'],
    fontText: JSON.stringify(JA) + P.FILES['docs/requirements.md'] + '在庫・発注管理発注書',
    async prepare() {
      Code.init(P.files(0, true), TREE);
      Code.show('docs/requirements.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
