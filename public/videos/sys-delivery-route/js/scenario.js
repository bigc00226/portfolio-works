/*
 * Timeline: 配車計画（ネットスーパーの夕方便・自主開発）— Node.js 22 running TypeScript as is, PostgreSQL (PGlite).
 * The rules and the fictional town (a river with three bridges, one-way streets east of the station) → the road graph
 * and Dijkstra's shortest paths → one van's schedule (handed over before the time window opened) → the insertion
 * heuristic and the local search (2-opt took shorter orders that are late) → the dispatch screens (a van driving
 * against a one-way street: the graph added both directions) → type check, tests, commit.
 * Everything on screen is the real project, run for real (tools/snapshots/sys-delivery-route/capture.js): the code at
 * each stage (js/project-src.js), the terminal output (js/run-log.js), the app's pages as Chrome loaded them
 * (js/site-snapshot.js). The town, the centre, the orders and every figure are invented; no person's name appears.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, W11 = window.Win11;
  const P = window.PROJECT_SRC, LOG = window.RUN_LOG;
  const { $, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Browser, Store, Term } = K;
  const HOST = 'localhost:4630';
  const DAY = '2026-11-08';
  const PLAN = `/plan?day=${DAY}`;
  const GRAPH = 'src/graph.ts', SCHED = 'src/schedule.ts', IMPROVE = 'src/improve.ts', VIEWS = 'src/views.ts';
  const T_GRAPH = 'test/graph.test.ts', T_SCHED = 'test/schedule.test.ts', T_IMP = 'test/improve.test.ts';
  const at = (stage, file) => P.files(stage)[file];
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));
  const TITLE = (k) => ((S.pages[k] && S.pages[k].pc || '').match(/<title>([^<]*)<\/title>/) || [])[1] || '配車計画';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'もっと早く着く道が見つかっている': { r: 'mottohayakutsukumichigamitsukatteiru', segs: ['もっと', '早く', '着く', '道が', '見つかっている'] },
    '指定の時間より早く着いたら待つ': { r: 'shiteinojikanyorihayakutsuitaramatsu', segs: ['指定の', '時間より', '早く', '着いたら', '待つ'] },
    '一方通行は逆向きに通らない': { r: 'ippoutsuukouhagyakumukinitooranai', segs: ['一方通行は', '逆向きに', '通らない'] },
    '→': { r: 'migi', segs: ['→'] },
    'は一方通行': { r: 'haippoutsuukou', segs: ['は', '一方通行'] },
    '。': { r: '.', segs: ['。'] },
    'から': { r: 'kara', segs: ['から'] },
    'へは': { r: 'heha', segs: ['へは'] },
    'と回り道（': { r: 'tomawarimichi(', segs: ['と', '回り道', '（'] },
    '）': { r: ')', segs: ['）'] },
  };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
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
  /** a command typed in the terminal and its real output (js/run-log.js) */
  async function run(log, o = {}) {
    const out = [o.pause != null ? o.pause : 500, ...log.lines];
    if (o.hold) out.splice(o.hold[0] + 1, 0, o.hold[1]);
    await Term.run(o.cmd || log.cmd, out, { kps: o.kps || 18, gap: o.gap || 28, noPrompt: o.noPrompt });
  }
  /** typed after line `after` (Enter + the editor's indent), as the stage-0 text has it */
  async function typeAfter(path, after, i, kps = 15) {
    const ln = lineOf(Code.text(path), after);
    await Code.reveal(ln + 8, 500);
    await Code.newLineAfter(ln, { clickCol: 6 });
    const lines = P.typed(i).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(lines, JA, { after: Code.files[path].lines[ln] }), { kps });
  }

  /* ------------------------------------------------------- the dev server's log (npm run dev) */
  const DEV = LOG.dev;
  const devQueue = [];
  function devLog(re) {
    while (devQueue.length) {
      const l = devQueue.shift();
      Term.lines.push(l);
      if (re.test(l.replace(/<[^>]+>/g, ''))) break;
    }
    Term.render(null);
  }

  /* ------------------------------------------------------------ the app in Chrome */
  const q = (sel) => Store.doc && Store.doc.querySelector(sel);
  const qa = (sel) => (Store.doc ? [...Store.doc.querySelectorAll(sel)] : []);
  async function appPage(key, path, o = {}) {
    Browser.nav('app', { title: TITLE(key), url: HOST + path, page: 'store', fav: 'dev' });
    Browser.loading('app', true);
    await Store.load(key);
    await wait(o.ms || 360);
    Browser.loading('app', false);
    if (o.log) devLog(o.log);
    await wait(o.after != null ? o.after : 400);
  }
  /** the one-way roads (base map lines) the highlighted route drives against: a leg goes n[i-1] → n[i] on a road b → a */
  function againstOneway() {
    const ow = new Map(qa('line.road[data-oneway]').map((l) => [l.dataset.a + '-' + l.dataset.b, l]));
    const out = [];
    for (const leg of qa('polyline.leg:not(.dim)')) {
      const n = leg.dataset.nodes.split(' ');
      for (let i = 1; i < n.length; i++) { const l = ow.get(n[i] + '-' + n[i - 1]); if (l) out.push(l); }
    }
    return out;
  }
  let against = [];
  const roadLines = (ids) => ids.map((id) => q(`line.road[data-road="${id}"]`));

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the town and the orders */
  scene('data', async () => {
    Caption.step(1);
    Caption.set('自主開発：ネットスーパーの夕方便（16〜21 時）の配車 — 今は担当者が町ごとに手作業で決めている');
    const req = Code.text('docs/requirements.md');
    await hover(Code.lineEl(lineOf(req, '軽バン 5 台で夕方便')), 1800, { ax: 0.35 });
    await hover(Code.lineEl(lineOf(req, '町ごとに車が決まって')), 1600, { ax: 0.3 });
    await hover(Code.lineEl(lineOf(req, '注文の少ない日も')), 1500, { ax: 0.3 });
    await hover(Code.lineEl(lineOf(req, '早く着いたら待つ')), 1700, { ax: 0.3 });
    const k0 = lineOf(req, '## 守ること');
    Caption.set('守ること：時間指定・早く着いたら待つ・コンテナ 36 個まで・15:40 に出て 21:30 までに戻る');
    await flash(linesRect(k0 + 2, k0 + 6, 1000), '時間指定・積載量・戻る時刻・手渡しの時間', 3400);
    Caption.set('道は道路網どおり：一方通行を守る・川は橋でしか渡れない — 直線の距離では計算できない');
    await flash(linesRect(k0 + 7, k0 + 8, 1150), '一方通行・橋・走る速さ', 2800);
    const g0 = lineOf(req, '## 目標');
    Caption.set('目標：遅れ 0 件のまま、使う車の台数と走行時間を減らす（車 1 台 = 走行 60 分として比べる）');
    await flash(linesRect(g0 + 2, g0 + 4, 1150), '目標', 2800);
    const h0 = lineOf(req, '## 作り方');
    await Code.reveal(h0 + 4, 400);
    Caption.set('作り方：最短経路で距離・時間の表 → 挿入法で初期解 → 2-opt と移動で改善（局所探索）');
    await flash(linesRect(h0 + 2, h0 + 4, 1150), '表 → 初期解 → 改善', 3200);
    // the tables, the data
    Caption.set('PostgreSQL のテーブル：交差点・届け先（nodes）・道（roads）・地図・センター・車・注文');
    await openAt('db/schema.sql', { top: 0 });
    const sql = Code.text('db/schema.sql');
    const r0 = lineOf(sql, 'CREATE TABLE roads');
    await flash(linesRect(r0, r0 + 8, 1000), '道：長さ・幹線 / 生活道路・一方通行（a → b だけ）', 3000);
    const o0 = lineOf(sql, 'CREATE TABLE orders');
    await Code.reveal(o0 + 9, 400);
    await flash(linesRect(o0 - 1, o0 + 9, 1000), '注文：届け先・時間指定・コンテナの数', 2800);
    Caption.set('開発用のデータ（scripts/seed.ts・すべて架空）：12 × 8 の街区・サンプル川と橋 3 本・駅の東の一方通行');
    await openAt('scripts/seed.ts', { top: 22 });
    const sd = Code.text('scripts/seed.ts');
    const b0 = lineOf(sd, 'サンプル川を渡れるのは橋 3 本');
    await Code.reveal(b0 + 18, 400);
    await flash(linesRect(b0, b0, 1100), '橋は 3 本', 2200);
    await flash(linesRect(b0 + 1, b0 + 1, 1250), '駅の東：東向き・西向きの一方通行', 2400);
    const v0 = lineOf(sd, '駅の東：南向き');
    await flash(linesRect(v0, v0, 1250), '南向き・北向きの一方通行', 2200);
    const dn = lineOf(sd, 'const DENSITY');
    await Code.reveal(dn + 12, 400);
    await flash(linesRect(dn - 1, dn, 1300), '注文の多い町・少ない町（駅前・桜台が多い）', 2800);
    Caption.set('手渡しの時間（src/db.ts）：1 件 3 分 ＋ コンテナ 1 個ごとに 1 分 — 時刻表に入る');
    await openAt('src/db.ts', { top: 0 });
    const st = lineOf(Code.text('src/db.ts'), 'export const serviceTime');
    await flash(linesRect(st - 1, st, 1000), '手渡し 3 分 ＋ 1 分 × コンテナ', 2600);
    // db:reset, two queries
    await openAt('package.json', { top: 0 });
    const pk = lineOf(Code.text('package.json'), '"scripts"');
    await flash(linesRect(pk, pk + 7, 900), 'db:reset・plan・dev・test・typecheck', 2800);
    Caption.set('データを作り直す：地点 160・道 211 本・軽バン 5 台・11/8 夕方便の注文 72 件（PGlite = WebAssembly の PostgreSQL）');
    await Code.panel(true);
    await run(LOG.dbReset, { pause: 300, hold: [4, 2200] });
    mark('db');
    await wait(1400);
    await Code.panel(true, { tall: true });
    await run(LOG.sqlRoads, { kps: 34, pause: 600 });
    await flash(termRect(/street \| t/, null, 360), '一方通行 25 本', 2400);
    await run(LOG.sqlWindows, { kps: 38, pause: 700 });
    Caption.set('明日（11/8）の注文：18〜20 時が 31 件と多い・コンテナは 120 個（1 台 36 個 → 4 台なら入る）');
    await flash(termRect(/16:00-18:00/, /19:00-21:00/, 420), '時間指定ごとの件数・コンテナ', 3200);
    await run(LOG.sqlAreas, { kps: 38, pause: 700 });
    Caption.set('町ごとの注文：駅前 14 件、東町と桜台で 22 件（コンテナ 40 個）— 町ごとに車を決めると偏る');
    await flash(termRect(/^ 駅前/, /^ 川西町/, 420), '町ごとの件数・コンテナ', 3400);
  });

  /* 2 — the road graph, shortest paths */
  scene('graph', async () => {
    Caption.step(2);
    W11.skipTo('17:52');
    Caption.set('src/graph.ts：道路網を「地点ごとに出ていく道」の表に — 時間 = 長さ ÷ 速さ（幹線 30・生活道路 18 km/h）');
    await Code.panel(false);
    await openAt(GRAPH, { top: 0 });
    const g = Code.text(GRAPH);
    const sp = lineOf(g, 'export const SPEED');
    await flash(linesRect(sp - 1, sp, 1000), '走る速さ', 2200);
    const bg = lineOf(g, 'export function buildGraph');
    await flash(linesRect(bg, bg + 8, 1150), '道を 1 本ずつ、a → b と b → a に足す', 3000);
    Caption.set('最短経路はダイクストラ法：まだ確定していない地点のうち、いちばん早く着ける地点から広げていく');
    await typeAfter(GRAPH, 'heap.push(0, from);', 0, 11);
    await Code.save();
    check(GRAPH, at(0, GRAPH), 'graph typed');
    mark('graph-typed');
    const lp = lineOf(Code.text(GRAPH), 'for (let top = heap.pop()');
    await flash(linesRect(lp + 2, lp + 2, 1100), 'もっと早く着く道が見つかっていれば飛ばす', 2600);
    await flash(linesRect(lp + 3, lp + 8, 1100), '出ていく道で、到着時刻・距離・ひとつ前の地点を更新', 3000);
    const pt = lineOf(Code.text(GRAPH), 'export function pathTo');
    await Code.reveal(pt + 4, 400);
    await flash(linesRect(pt - 1, pt + 3, 1100), 'prev をたどると経路（地図に線を引く）', 2600);
    const hp = lineOf(Code.text(GRAPH), 'class MinHeap');
    await Code.reveal(hp + 12, 400);
    await flash(linesRect(hp - 1, hp, 1000), '最小ヒープ：いちばん早く着ける地点を取り出す', 2600);
    // the test
    Caption.set('テスト：1,200 m の生活道路（4.0 分）より、1,500 m の幹線（3.0 分）を通る');
    await openAt(T_GRAPH, { top: 0 });
    const t1 = lineOf(Code.text(T_GRAPH), "test('距離が長くても速い幹線を通る'");
    await flash(linesRect(t1, t1 + 6, 1150), '距離より時間で選ぶ', 2800);
    await Code.panel(true, { tall: true });
    await run(LOG.graph0, { pause: 700, gap: 30 });
    mark('graph-ok');
    await flash(termRect(/ℹ pass 1/, null, 300), 'テスト成功', 2000);
    // the matrix
    await Code.panel(false);
    Caption.set('src/matrix.ts：センターと届け先 72 件 = 73 地点の、走行時間と距離の表（地点の数だけダイクストラ法）');
    await openAt('src/matrix.ts', { top: 0 });
    const mx = lineOf(Code.text('src/matrix.ts'), 'export function buildMatrix');
    await flash(linesRect(mx - 1, mx + 8, 1250), '地点ごとに最短経路の木 → 表', 3000);
    await hover(Code.lineEl(mx + 3), 1800, { ax: 0.3 });
  });

  /* 3 — one van's schedule */
  scene('schedule', async () => {
    Caption.step(3);
    W11.skipTo('18:21');
    Caption.set('1 台の時刻表（src/schedule.ts）：センターを出て順に届け、戻るまで — 到着・待ち・遅れ・積載量');
    await openAt(SCHED, { top: 0 });
    const c0 = lineOf(Code.text(SCHED), '1 台の時刻表');
    await flash(linesRect(c0, c0 + 1, 1100), '出発は最初の届け先の指定に合わせる', 2800);
    await typeAfter(SCHED, 'let t = depart, at = 0', 1, 11);
    await Code.save();
    check(SCHED, at(0, SCHED), 'schedule typed');
    mark('schedule-typed');
    const fz = lineOf(Code.text(SCHED), 'export const feasible');
    await Code.reveal(fz + 2, 400);
    await flash(linesRect(fz - 1, fz + 1, 1100), '積載量・時間指定・戻る期限', 2400);
    // the test
    await openAt(T_SCHED, { top: 0 });
    const ts = Code.text(T_SCHED);
    const m0 = lineOf(ts, 'const time = [');
    Caption.set('テスト用の小さな表（センターと届け先 3 か所）で、時刻表の決まりを確かめる');
    await flash(linesRect(m0 - 1, m0 + 5, 1000), '走行時間（分）', 2400);
    const d0 = lineOf(ts, "test('出発は最初の届け先の指定に合わせる");
    await flash(linesRect(d0, d0 + 4, 1200), '16:00 の A に合わせて 15:48 に出る', 2600);
    const w0 = lineOf(ts, "test('指定の時間より早く着いたら待つ");
    await Code.reveal(w0 + 5, 400);
    await flash(linesRect(w0, w0 + 4, 1200), '18〜20 時の B に 16:13 に着いたら、18:00 まで待つ', 3000);
    const l0 = lineOf(ts, "test('指定の終わりを過ぎた分が遅れ");
    await Code.reveal(l0 + 12, 400);
    await flash(linesRect(l0, l0 + 5, 1200), '〜16:10 の C に 16:18 → 遅れ 8 分', 2600);
    await flash(linesRect(l0 + 7, l0 + 11, 1300), 'コンテナ 11 個は積めない・21:30 までに戻れない', 2800);
    await Code.panel(true, { tall: true });
    await run(LOG.schedule0, { pause: 900, gap: 16 });
    mark('schedule-fail');
    Caption.issue('時間指定', '18〜20 時の荷物を 16:13 に渡している — 早く着いても待たずに次へ進んでいた');
    Issue.show(termRect(/actual: \[/, /expected: \[/, 660), '待ち 0 分・16:13 に手渡し');
    await wait(4400);
    Issue.hide();
    // the fix
    await Code.panel(false);
    await openAt(SCHED);
    const b0 = lineOf(Code.text(SCHED), 'const begin = arrive;');
    await Code.reveal(b0, 500);
    Issue.show(linesRect(b0, b0, 900), '着いた時刻にすぐ渡している');
    await wait(2400);
    Issue.hide();
    Caption.set('始めるのは「着いた時刻」と「指定の始まり」の遅い方 — 待った分は次の届け先にも響く');
    await Code.overwrite('const begin = arrive;', K.codeScript(['Math.max(arrive, o.from); // 指定の時間より早く着いたら待つ'], JA), { offset: 14, len: 7, kps: 16 });
    await Code.save();
    check(SCHED, at(1, SCHED), 'schedule fix');
    await Code.panel(true, { tall: true });
    await run(LOG.schedule1, { pause: 800, gap: 30 });
    mark('schedule-ok');
    Caption.fixed('B は 16:13 に着いて 18:00 まで待つ（107 分）・戻りは 18:25 — テスト 4 件成功');
    await flash(termRect(/ℹ pass 4/, null, 300), 'テスト 4 件成功', 2600);
    await Code.panel(false);
    const nx = lineOf(Code.text(SCHED), 't = begin + o.service;');
    await flash(linesRect(nx, nx, 900), '次の出発は、手渡しが終わってから', 2600);
  });

  /* 4 — the insertion heuristic, the local search */
  scene('routes', async () => {
    Caption.step(4);
    W11.skipTo('18:58');
    Caption.set('初期解（src/construct.ts）：時間指定の早い順に、走行時間の増え方がいちばん小さい位置へ挿入');
    await Code.panel(false);
    await openAt('src/construct.ts', { top: 0 });
    const c = Code.text('src/construct.ts');
    const vc = lineOf(c, 'export const VEHICLE_COST');
    await flash(linesRect(vc - 1, vc, 1100), '車を 1 台増やす重み = 走行 60 分', 2600);
    const qu = lineOf(c, 'const queue = ');
    await flash(linesRect(qu, qu, 1300), '時間指定の早い順・同じならセンターから遠い順', 2800);
    const fe = lineOf(c, 'if (!feasible(s, v)) continue;');
    await flash(linesRect(fe - 1, fe + 1, 1150), '守れる位置だけ・増え方が最小の位置', 2800);
    Caption.set('改善（src/improve.ts）：2-opt と移動を、どちらも改善しなくなるまでくり返す（局所探索）');
    await openAt(IMPROVE, { top: 0 });
    const im = lineOf(Code.text(IMPROVE), 'export function improve');
    await flash(linesRect(im - 1, im + 14, 1000), '2-opt → 移動 → …', 2600);
    Caption.set('2-opt：ルートの i〜j 番目を逆順にした並びを全部ためして、走行時間が短くなれば採用');
    await typeAfter(IMPROVE, 'let best = route, bestDrive', 2, 11);
    await Code.save();
    check(IMPROVE, at(0, IMPROVE), 'improve typed');
    mark('improve-typed');
    const rl = lineOf(Code.text(IMPROVE), 'export function relocate');
    await Code.reveal(rl + 14, 400);
    await flash(linesRect(rl - 1, rl + 3, 1150), '移動：1 件を別の位置・別の車へ（移した先で守れるときだけ）', 3000);
    const af = lineOf(Code.text(IMPROVE), 'const after = ');
    await flash(linesRect(af, af, 1100), '車が空になれば 60 分ぶん得（台数が減る）', 2800);
    // run it
    Caption.set('明日の夕方便で計算（npm run plan）：今の配車の決め方・初期解・改善後をくらべる');
    await openAt('scripts/plan.ts', { top: 0 });
    const mp = lineOf(Code.text('scripts/plan.ts'), 'const r = makePlans(');
    await flash(linesRect(mp - 2, mp, 1100), '注文と道路網を読んで、3 とおりを計算', 2600);
    await Code.panel(true, { tall: true });
    await run(LOG.plan1, { pause: 900, gap: 40 });
    mark('plan-bug');
    Caption.issue('改善で遅れ', '改善後は 73.3 km と短いのに、時間指定に 8 件（計 343 分）遅れる — 初期解は 0 件');
    Issue.show(termRect(/^改善後\s+4 台/, null, 780), '遅れ 8 件');
    await wait(4000);
    Issue.show(termRect(/^\s+1号車/, /^\s+3号車/, 780), '3 台に遅れ');
    await wait(2600);
    Issue.hide();
    // the fix
    await Code.panel(false);
    await openAt(IMPROVE);
    const f0 = lineOf(Code.text(IMPROVE), 'if (s.drive < bestDrive - EPS) {');
    await Code.reveal(f0, 500);
    await flash(linesRect(f0 - 1, f0 - 1, 900), '時刻表（遅れ）は計算している', 2400, false);
    Issue.show(linesRect(f0, f0, 900), '走行時間しか見ていない');
    await wait(2600);
    Issue.hide();
    Caption.set('逆順にすると到着時刻が変わる — 短くなっても、時間指定・積載量・戻る期限を守れる並びだけ採用');
    await Code.overwrite('if (s.drive < bestDrive - EPS) {', ' && feasible(s, v)', { offset: 29, len: 0, kps: 14 });
    await Code.save();
    check(IMPROVE, at(2, IMPROVE), 'improve fix');
    // a test for it
    W11.skipTo('19:21');
    Caption.set('テストを追加（test/improve.test.ts）：短くなっても遅れる並びは採用しない・改善しても守れたまま');
    await Code.newFile(T_IMP);
    Code.setText(T_IMP, at(2, T_IMP));
    await Code.save();
    const tw = lineOf(Code.text(T_IMP), "test('2-opt は短くなっても");
    await flash(linesRect(tw, tw + 4, 1150), '1 → 3 → 2 は 15 分短いが、2 に 9 分遅れる', 3000);
    await Code.panel(true, { tall: true });
    await run(LOG.improve2, { pause: 800, gap: 30 });
    await flash(termRect(/ℹ pass 2/, null, 300), 'テスト 2 件成功', 2400);
    await run(LOG.plan2, { pause: 900, gap: 40 });
    mark('plan-ok');
    Caption.fixed('遅れ 0 件：4 台・69.9 km・走行 3:30（今の配車の決め方では 5 台・88.6 km・4:17）');
    await flash(termRect(/^今の配車\s+5 台/, /^改善後\s+4 台/, 780), '5 台 → 4 台・遅れ 0 件', 3400);
    await flash(termRect(/^\s+1号車/, /^\s+4号車/, 780), '1・2・4 号車は 15:50 台に出発、3 号車は 17:56 に出て夜の便', 3000);
    Caption.set('今の配車の決め方では、東町・桜台の 5号車がコンテナ 40 個 — 36 個までの車に積み切れない');
    await flash(termRect(/積み切れない/, null, 780), '今の配車の問題', 2800, false);
  });

  /* 5 — the dispatch screens; a van against a one-way street */
  scene('screens', async () => {
    Caption.step(5);
    W11.skipTo('19:46');
    Caption.set('配車画面（src/views.ts）：地図は SVG（1 単位 = 1 m）— 道路網・一方通行の向き・車ごとのルート');
    await Code.panel(false);
    await openAt(VIEWS, { top: 0 });
    const vw = Code.text(VIEWS);
    const lg = lineOf(vw, '// ルート：区間ごと');
    const ow = lineOf(vw, 'for (const r of b.map.roads.filter((x) => x.oneway))');
    await Code.reveal(ow - 4, 500);
    await flash(linesRect(ow, ow + 4, 1250), '一方通行の道に向きの矢印', 2600);
    await Code.reveal(lg + 9, 300);
    await flash(linesRect(lg, lg + 8, 1250), '区間ごとに最短経路をたどって線を引く', 3000);
    Caption.set('npm run dev：明日（11/8）の夕方便を、今の配車の決め方と自動の配車で見くらべる');
    await Code.panel(true);
    devQueue.push(...DEV.start);
    await Term.run(DEV.cmd, [], { kps: 16, noPrompt: true });
    devLog(/http:\/\/localhost:4630/);
    await wait(1200);
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST + PLAN + '&mode=manual');
    await appPage('manual', PLAN + '&mode=manual', { log: /GET \/favicon/ });
    mark('manual');
    Caption.set('今の配車の決め方（町ごと）：5 台・88.6 km — 東町と桜台の 5号車は 22 件・コンテナ 40 個');
    await flash(R(q('.cards'), 4), '5 台・88.6 km・走行 4:17', 2600);
    await flash(R(q('.veh[data-v="v5"]'), 3), '積み切れない（40 / 36）', 3000, false);
    await hover(q('.veh[data-v="v4"]'), 1600, { ax: 0.3 });
    await hover(q('.map svg'), 1600, { ax: 0.85, ay: 0.55 });
    await hover(q('.key'), 1800, { ax: 0.3 });
    await click(q(`.seg a[href="${PLAN}"]`));
    await appPage('auto-bug', PLAN, { log: /GET \/plan 200/ });
    mark('auto-bug');
    Caption.set('自動の配車：4 台・69.9 km・遅れ 0 件 — 1・2 号車は 16 時の便、3 号車は 17:56 に出て夜の便');
    await flash(R(q('.cards'), 4), '4 台・69.9 km・遅れ 0 件', 3000);
    await hover(q('.veh[data-v="v1"]'), 1400, { ax: 0.3 });
    await hover(q('.veh[data-v="v3"]'), 1400, { ax: 0.3 });
    await flash(R(q('table.steps'), 4), '初期解 97.6 km → 改善後 69.9 km', 2600);
    await click(q('a.veh[data-v="v1"]'));
    await appPage('v1-bug', `/plan/v1?day=${DAY}`, { log: /GET \/plan\/v1/ });
    mark('v1-bug');
    Caption.set('1号車：20 件の順番と到着予定 — 18〜20 時の東町 1-16-5 は 17:58 に着いて 2 分待つ');
    await hover(q('tbody tr:nth-child(1)'), 1300, { ax: 0.3 });
    await Store.scroll(Math.max(0, Store.yOf(q('tbody tr:nth-child(20)'), 820)), 900);
    await hover(q('tbody tr:nth-child(18)'), 1700, { ax: 0.3 });
    await Store.scroll(0, 900);
    // the one-way
    against = againstOneway().slice(0, 3).map((l) => l.dataset.road);
    Caption.issue('一方通行', '駅の東で、1号車が一方通行（駅東通り・駅東二番街）を矢印と逆に走っている');
    Issue.show(RS(() => roadLines(against), 26), '一方通行を逆走');
    await wait(5000);
    Issue.hide();
    const more = againstOneway().slice(3).map((l) => l.dataset.road);
    if (more.length) await flash(RS(() => roadLines(more.slice(-1)), 26), 'ここも逆向き', 2600, false);
    // the fix
    await Win.switchTo('code');
    await Code.panel(false);
    await openAt(GRAPH);
    const a0 = lineOf(Code.text(GRAPH), 'add(r.b, r.a, r);');
    await Code.reveal(a0, 500);
    Caption.set('buildGraph が一方通行の道にも逆向き（b → a）を足していた — 要件には「一方通行を守る」とあったのに');
    Issue.show(linesRect(a0 - 1, a0, 900), 'b → a も足していた');
    await wait(3000);
    Issue.hide();
    await Code.overwrite('add(r.b, r.a, r);', 'if (!r.oneway) ', { offset: 0, len: 0, kps: 14 });
    await Code.save();
    check(GRAPH, at(3, GRAPH), 'graph fix');
    // node --watch restarts the server (it clears the terminal first)
    await wait(500);
    devQueue.length = 0;
    devQueue.push(...DEV.restart[0]);
    Term.lines = [];
    devLog(/http:\/\/localhost:4630/);
    await wait(1200);
    Caption.set('テストを追加：0 → 1 が一方通行なら、1 から 0 へは 1 → 3 → 0 と回り道（1,000 m）');
    await openAt(T_GRAPH);
    const last = Code.files[T_GRAPH].lines.length - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, 0);
    const test = at(3, T_GRAPH).slice(at(2, T_GRAPH).length).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(['', ...test.slice(1), ''], JA), { kps: 18 });
    await Code.save();
    check(T_GRAPH, at(3, T_GRAPH), 'graph test');
    // again in the browser
    await Win.switchTo('browser');
    await Browser.reload(async () => { await Store.load('v1'); devLog(/GET \/plan\/v1/); }, { key: 'F5' });
    mark('v1-ok');
    Caption.fixed('一方通行を守ると、1号車は 19 件・23.8 km に組み直し — 矢印の向きどおりに回る');
    await flash(RS(() => roadLines(against), 26), '矢印の向きどおり', 3400);
    await hover(q('tbody tr:nth-child(15)'), 1500, { ax: 0.3 });
    await hover(q('tbody tr:nth-child(16)'), 1500, { ax: 0.3 });
    await click(q('.crumbs a'));
    await appPage('auto', PLAN, { log: /GET \/plan 200/ });
    mark('auto');
    Caption.set('一方通行を守ると全体は 69.9 → 75.9 km — それでも今の配車（5 台・90.9 km）より 1 台少なく 15 km 短い');
    await flash(R(q('.cards'), 4), '4 台・75.9 km・走行 3:43・遅れ 0 件', 3600);
    await flash(R(q('table.steps'), 4), '初期解 99.3 km → 改善後 75.9 km', 2800);
    await hover(q('.veh[data-v="v2"]'), 1600, { ax: 0.3 });
    await click(q('a.veh[data-v="v3"]'));
    await appPage('v3', `/plan/v3?day=${DAY}`, { log: /GET \/plan\/v3/ });
    mark('v3');
    Caption.set('3号車：17:56 に出て、18〜20 時と 19〜21 時の 17 件 — 19 時からの桜台の家は 18:49 に着いて 11 分待つ');
    await hover(q('tbody tr:nth-child(1)'), 1300, { ax: 0.3 });
    await flash(R(q('tbody tr:nth-child(7)'), 2), '11 分待ち', 2600);
    await hover(q('tbody tr:nth-child(17)'), 1500, { ax: 0.3 });
    await hover(q('.map svg'), 1800, { ax: 0.4 });
    // the two side by side once more
    await click(q('.crumbs a'));
    await appPage('auto-2', PLAN, { log: /GET \/plan 200/ });
    await click(q(`.seg a[href="${PLAN}&mode=manual"]`));
    await appPage('manual-2', PLAN + '&mode=manual', { log: /GET \/plan 200/ });
    mark('manual-2');
    Caption.set('今の配車の決め方：5 台・90.9 km・走行 4:24 で、5号車は積み切れない ↔ 自動：4 台・75.9 km・3:43');
    await flash(R(q('.cards'), 4), '5 台・90.9 km・走行 4:24', 3000, false);
    await flash(R(q('.veh[data-v="v5"]'), 3), '積み切れない（40 / 36）', 2600, false);
  });

  /* 6 — the final numbers, type check, all the tests, commit */
  scene('finish', async () => {
    Caption.step(6);
    W11.skipTo('21:24');
    Caption.set('仕上げ：開発サーバーを止めて、最終の計算・型チェック・テストをまとめて実行');
    await Win.switchTo('code');
    await openAt(GRAPH);
    await Code.panel(true, { tall: true });
    await wait(800);
    await Keycap.show(['Ctrl', 'C'], 700);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await run(LOG.plan3, { pause: 900, gap: 30 });
    await flash(termRect(/^今の配車\s+5 台/, /^改善後\s+4 台/, 780), '5 台・90.9 km → 4 台・75.9 km・遅れ 0 件', 3000);
    await run(LOG.typecheck, { pause: 2000 });
    await flash(termRect(/> tsc --noEmit/, null, 360), '型エラーなし（tsc 6・strict）', 1600);
    await run(LOG.testAll, { pause: 1400, gap: 22, kps: 20 });
    mark('tests');
    Caption.set('テスト 8 件すべて成功：最短経路・一方通行・時刻表（待ち・遅れ）・2-opt が時間指定を守る');
    await flash(termRect(/✔ 距離が長くても/, /✔ 積載量と戻る期限/, 640), '8 件成功', 3000);
    await run(LOG.status, { pause: 300, kps: 18 });
    await Term.run('git add -A', [], { kps: 18 });
    await run(LOG.commit, { pause: 500, kps: 22 });
    Code.clearStatus();
    await flash(termRect(/^\[main /, /create mode/, 620), 'コミット', 2200);
    await run(LOG.gitLog, { pause: 300, kps: 18 });
    await wait(2600);
    Caption.allDone();
    Caption.set('配車計画：最短経路の表 → 挿入法 → 2-opt と移動 — 時間指定・積載量・一方通行を守って 5 台 → 4 台');
    await wait(10000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['data', 'dir', 0], ['db', 'dir', 1], ['db/schema.sql'], ['docs', 'dir', 1], ['docs/requirements.md'], ['node_modules', 'dir', 0],
    ['scripts', 'dir', 1], ['scripts/plan.ts'], ['scripts/seed.ts'], ['scripts/sql.ts'],
    ['src', 'dir', 1], ['src/construct.ts'], ['src/db.ts'], ['src/graph.ts'], ['src/improve.ts'], ['src/matrix.ts'], ['src/plan.ts'], ['src/schedule.ts'], ['src/server.ts'], ['src/time.ts'], ['src/types.ts'], ['src/views.ts'],
    ['test', 'dir', 1], ['test/graph.test.ts'], ['test/schedule.test.ts'],
    ['.gitignore'], ['package.json'], ['README.md'], ['tsconfig.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: ['manual', 'auto-bug', 'v1-bug', 'v1', 'auto', 'v3'],
    fontText: JSON.stringify(JA) + P.FILES['docs/requirements.md'] + '配車計画',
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
