/*
 * Timeline: a metal-working factory's production planning (self-developed, fictional data) — the core of it, ~8.5
 * minutes: the rules and the tables (ASP.NET Core + Blazor Server + EF Core SQLite) → the work calendar (mistake 1:
 * AddWork added the work time to the clock, so work ran through the lunch break and past the end of the shift) → the
 * setups and the forward finite-capacity scheduler (mistake 2: Place() booked the machine while it was only being tried,
 * so an operation of the lathes was booked on both NL-1 and NL-2) → the Gantt chart, the machines' load and the late
 * order → 納期回答 (mistake 3: the answer was the completion date with the inquiry made first; accepted and planned by
 * due date, other orders became late; fixed by searching the first day that, planned by the same rule, makes no order
 * late) → every test.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-production-schedule/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, S = window.SITE_SNAPSHOT;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, inputType } = window.Lib;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const CAL = 'src/SeisanPlan.Core/WorkCalendar.cs', SCH = 'src/SeisanPlan.Core/Scheduler.cs', PRO = 'src/SeisanPlan.Core/Promise.cs';
  const PS = 'PS C:\\dev\\seisan-plan> ';
  const HOST = 'localhost:4730';
  const RUN = 'dotnet run --project src/SeisanPlan.Web';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '年先まで稼働日がありません': { r: 'nensakimadekadoubigaarimasenn', segs: ['年先まで', '稼働日が', 'ありません'] },
    'で始めた場合の段取り・加工の時刻（予定にはまだ入れない）': { r: 'dehajimetabaainodandori/kakounojikoku(yoteinihamadairenai)', segs: ['で', '始めた', '場合の', '段取り・', '加工の', '時刻', '（予定には', 'まだ', '入れない）'] },
    'いま遅れている注文は、回答のせいではないので数えない': { r: 'imaokureteiruchuumonha,kaitounoseidehanainodekazoenai', segs: ['いま', '遅れている', '注文は、', '回答の', 'せいでは', 'ないので', '数えない'] },
    '：': { r: ':', segs: ['：'] },
    '・': { r: '/', segs: ['・'] },
    'が遅れる': { r: 'gaokureru', segs: ['が', '遅れる'] },
    '日先まで回答できる日がありません': { r: 'nichisakimadekaitoudekiruhigaarimasenn', segs: ['日先まで', '回答できる', '日が', 'ありません'] },
    '、いまの注文を遅らせずに納められるいちばん早い日': { r: ',imanochuumonwookurasezuniosamerareruichibanhayaihi', segs: ['、', 'いまの', '注文を', '遅らせずに', '納められる', 'いちばん', '早い日'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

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
  const termRange = (a, b, w = 900) => () => {
    const ls = [...$('#vsTerm').children];
    const i = ls.findIndex((e) => a.test(e.textContent));
    if (i < 0) return null;
    let j = i + 1;
    while (j < ls.length - 1 && !b.test(ls[j].textContent)) j++;
    const r1 = screenRect(ls[i]), r2 = screenRect(ls[j]);
    return { left: r1.left, top: r1.top, width: w, height: r2.bottom - r1.top };
  };
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  /** the union of elements of the app's page (a selector, or a function returning elements) */
  const inApp = (sel, pad = 4) => () => {
    const els = typeof sel === 'function' ? sel(App.doc('plan')) : [...App.doc('plan').querySelectorAll(sel)];
    if (!els.length) return null;
    const rs = els.map((e) => screenRect(e));
    const left = Math.min(...rs.map((r) => r.left)), top = Math.min(...rs.map((r) => r.top));
    const right = Math.max(...rs.map((r) => r.left + r.width)), bottom = Math.max(...rs.map((r) => r.top + r.height));
    return { left: left - pad, top: top - pad, width: right - left + pad * 2, height: bottom - top + pad * 2 };
  };
  const el = (sel) => App.$('plan', sel);
  /** the bars of an order in a machine's row (rows: SAW-1, NL-1, NL-2, MC-1, QC-1 → y of the bars 12 below the row) */
  const ROW_Y = { 'SAW-1': 54, 'NL-1': 108, 'NL-2': 162, 'MC-1': 216, 'QC-1': 270 };
  const bars = (order, ...machines) => (doc) => [...doc.querySelectorAll(`g.bk[data-order="${order}"] rect.run, g.bk[data-order="${order}"] rect.setup`)]
    .filter((r) => machines.some((m) => Number(r.getAttribute('y')) === ROW_Y[m]));
  /** the setup part of an order's bar in a machine's row */
  const setupOf = (order, machine) => () => bars(order, machine)(App.doc('plan')).filter((r) => r.classList.contains('setup'));
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: (o.hold || 1300) + 760 });
  }
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
  }
  async function retype(from, to, lines, o = {}) {
    const a = Code.find(from).line;
    const L = Code.files[Code.active].lines;
    let b = a;
    while (b < L.length && !L[b].includes(to)) b++;
    await Code.reveal(a, 500);
    await Code.selectLines(a, b);
    await Code.type(code(lines), { kps: o.kps || 26 });
  }
  async function hole(lines, o = {}) {
    const todo = Code.find('// TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(lines), { kps: o.kps || 22 });
    await Code.save();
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
  /** Ctrl+C in the app's terminal: its real shutdown lines, then the prompt */
  async function ctrlC(key) {
    await Keycap.show(['Ctrl', 'C'], 700);
    await Term.out(Out(key), { gap: 90 });
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, o = {}) {
    Browser.nav('plan', { url: HOST + App.url(key), title: App.title(key), page: 'plan', fav: 'dev' });
    Browser.loading('plan', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('plan', key);
    Browser.loading('plan', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** a click in the app (Blazor re-renders over its circuit): the page as captured after it */
  async function tap(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    await wait(o.ms != null ? o.ms : 450);
    if (o.nav) await go(key, { ms: 200 }); else App.swap('plan', key);
    await wait(o.after != null ? o.after : 400);
  }
  /** text of a captured page */
  const pageDoc = (key) => new DOMParser().parseFromString(S.pages[key].pc, 'text/html');
  const txt = (key, sel) => { const e = pageDoc(key).querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const lateNos = (key) => [...pageDoc(key).querySelectorAll('.orders tr.late td.no')].map((e) => e.textContent.trim());
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const NEW_NO = (S.urls.planBug3.match(/order=([^&]+)/) || [])[1] || '';
  const NEW_OK = (S.urls.planOk.match(/order=([^&]+)/) || [])[1] || '';
  const LATE0 = lateNos('plan2');
  const LATE3 = lateNos('planBug3').filter((n) => n !== NEW_NO && !LATE0.includes(n));
  const short = (nos) => nos.map((n) => n.slice(-3)).join('・');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the tables, the database */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：金属加工工場（みほん製作所・架空）の生産計画システム。ASP.NET Core ＋ Blazor ＋ EF Core（SQLite）');
    await hoverLine('みほん製作所（架空）の金属加工の生産計画システム', { ax: 0.35, hold: 1300 });
    await hoverLine('dotnet watch --project src/SeisanPlan.Web', { ax: 0.35, hold: 900 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('工程は 切断 → 旋盤 → マシニング → 検査。設備は 1 度に 1 つの作業、旋盤は 2 台のうち早く終わる方');
    await hoverLine('1. 工程は **切断 → 旋盤 → マシニング → 検査**', { hold: 1300 });
    await hoverLine('3. 1 つの設備は **同時に 1 つの作業**', { hold: 1300 });
    Caption.set('稼働カレンダー：日勤 8:30〜17:15・休憩 3 回、マシニングは残業 19:30 まで、休みの時間は作業に数えない');
    await hoverLine('1. 日勤は **8:30〜17:15**', { hold: 1300 });
    await hoverLine('2. マシニングは **残業 17:30〜19:30**', { hold: 1100 });
    await hoverLine('3. 土日と祝日は休み。会社カレンダーの **土曜出勤日（11/21）**', { hold: 1100 });
    await hoverLine('4. 作業は休憩や終業をまたいでよいが', { hold: 1500 });
    Caption.set('段取りは、その設備で直前に加工した品目で決まる：同じ品目 ＜ 同じ材質 ＜ 材質が変わる');
    await hoverLine('1. 段取り時間は **その設備で直前に加工した品目**', { hold: 1300 });
    await hoverLine('| マシニング | 15 分 | 40 分 | 75 分 |', { ax: 0.25, hold: 1300 });
    Caption.set('計画は納期の早い順に前詰め。納期回答は「いまの注文を遅らせずに」納められるいちばん早い日');
    await hoverLine('1. 注文を **納期の早い順**', { hold: 1300 });
    await hoverLine('1. 引合い（品目・数量）に、**いまの注文を遅らせずに**', { hold: 1600 });

    await Code.openFile('src/SeisanPlan.Core/Model.cs', { top: 0 });
    Caption.set('Core（DB に依存しないクラスライブラリ）：品目と工程・設備・稼働時間帯・会社カレンダー・段取り時間・注文');
    await hoverLine('public class RoutingStep', { hold: 1000 });
    await hoverLine('public class CalendarDay', { hold: 1000 });
    await hoverLine('public class SetupTime', { hold: 1100 });
    await Code.openFile('src/SeisanPlan.Web/Data/PlanDb.cs', { top: 0 });
    Caption.set('EF Core の DbContext（SQLite）：キー・品目と工程の関係・同じ品目の工程番号は一意');
    await hoverLine('b.Entity<Item>().HasMany(i => i.Routing)', { ax: 0.45, hold: 1200 });
    await Code.openFile('src/SeisanPlan.Web/Data/Seed.cs', { top: 0 });
    Caption.set('開発用のデータ（架空）：品目 6 つ・設備 5 台・稼働カレンダー・段取り時間・注文 16 件（納期 11/10〜11/26）');
    await hoverLine('Item("SH-20", "シャフト φ20", "S45C"', { ax: 0.45, hold: 1200 });
    await hoverLine('db.WorkPeriods.Add(P("日勤＋残業", 17, 30, 19, 30));', { ax: 0.45, hold: 1200 });
    await hoverLine('S("切断", 5, 5, 15), S("旋盤", 10, 30, 60), S("マシニング", 15, 40, 75)', { ax: 0.45, hold: 1200 });
    await hoverLine('O("SO-2611-001", "SH-20", 80, 11, 10, 10, 20)', { ax: 0.45, hold: 1100 });
    await Code.openFile('src/SeisanPlan.Web/Migrations/20261105093012_Initial.cs', { top: 0 });
    Caption.set('マイグレーション（dotnet ef migrations add で昨日生成）：テーブル 7 つ・外部キー・インデックス');
    await hoverLine('name: "Orders",', { ax: 0.35, hold: 1200 });
    await hoverLine('name: "IX_RoutingSteps_ItemCode_Seq",', { ax: 0.4, hold: 1100 });
    await Code.openFile('src/SeisanPlan.Web/Program.cs', { top: 0 });
    Caption.set('Program.cs：Blazor Server では DbContext をファクトリで。開発用データは UseSeeding で入れる');
    await hoverLine('builder.Services.AddDbContextFactory<PlanDb>', { ax: 0.4, hold: 1100 });
    await hoverLine('.UseSeeding((db, _) => Seed.Run((PlanDb)db)));', { ax: 0.45, hold: 1200 });
    Caption.set('計画の「いま」は TimeProvider。開発中は launchSettings の APP_NOW で動画の日（11/6 7:00）に合わせる');
    await hoverLine('builder.Services.AddSingleton(AppClock.From(builder.Configuration["APP_NOW"]));', { ax: 0.5, hold: 1300 });
    await collapse('src/SeisanPlan.Web');

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('powershell');
    skip('07:09');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('dotnet ef database update --project src/SeisanPlan.Web', Out('ef1'), { gap: 110 });
    Caption.set('マイグレーション（昨日作成）を適用して seisan.db を作り、開発用のデータを入れる');
    Issue.ok(termRows(/Applying migration|Done\./), 'DB とデータ');
    await readHold(3300);
    Issue.hide();
  });

  /* 2 — the work calendar (mistake 1: the work time added to the clock) */
  scene('calendar', async () => {
    Caption.step(2);
    skip('07:15');
    await Code.panel(false);
    await Code.openFile(CAL, { top: 0 });
    Caption.set('稼働カレンダー：1 日の稼働時間帯（休憩はその間）・土日・会社の休日と土曜出勤日');
    await hoverLine('public bool IsWorkday(DateOnly day)', { ax: 0.35, hold: 1100 });
    await hoverLine('public IEnumerable<(DateTime Start, DateTime End)> PeriodsFrom(DateTime from)', { ax: 0.4, hold: 1200 });
    await hoverLine('public DateTime NextWorking(DateTime t)', { ax: 0.35, hold: 1100 });
    Caption.set('AddWork：作業を始める時刻から、稼働時間で work だけ進めた時刻（作業の終わり）');
    await hoverLine('public DateTime AddWork(DateTime start, TimeSpan work)', { ax: 0.4, hold: 900 });
    await hole(F.typed.addWork, { kps: 15 });
    check(CAL, F.want[CAL][0], 'addWork');
    await Code.openFile('tests/SeisanPlan.Tests/WorkCalendarTests.cs', { top: 0 });
    Caption.set('テスト（xUnit）：昼休みをまたぐ・終業をまたぐ（金曜 16:45 から 1 時間 → 月曜 9:00）・休日・稼働時間');
    await hoverLine('public void 稼働時間の中ならそのまま進む()', { ax: 0.35, hold: 900 });
    await hoverLine('public void 昼休みをまたぐと休憩の分だけ遅く終わる()', { ax: 0.35, hold: 1000 });
    await hoverLine('Assert.Equal(At(11, 6, 13, 15), cal.AddWork(At(11, 6, 11, 30), Min(60)));', { ax: 0.5, hold: 1200 });
    await hoverLine('Assert.Equal(At(11, 9, 9, 0), cal.AddWork(At(11, 6, 16, 45), Min(60)));', { ax: 0.5, hold: 1300 });
    await hoverLine('public void 休憩や休日なら次の稼働時間から()', { ax: 0.35, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('07:24');
    await Term.run('dotnet test --filter WorkCalendar', Out('tCal1'), { gap: 30 });
    Issue.show(termRows(/Test summary/, 900, 6), '5 件中 2 件が失敗');
    await wait(1500);
    Issue.hide();
    await termScroll(/昼休みをまたぐと休憩の分だけ遅く終わる \[FAIL\]/);
    Caption.issue('休憩をまたぐ', '11:30 から 1 時間の作業が 12:30 に終わった：時計の時刻に足しただけで、昼休み 45 分も作業に数えた');
    Issue.show(termRange(/昼休みをまたぐと休憩の分だけ遅く終わる \[FAIL\]/, /Actual/), '13:15 のはずが 12:30');
    await wait(3200);
    Issue.hide();
    await termScroll(/終業をまたぐと次の稼働日の朝に続く \[FAIL\]/);
    Caption.issue('終業をまたぐ', '金曜 16:45 から 1 時間が金曜 17:45 に：終業後の夜と土日も作業に数えた');
    Issue.show(termRange(/終業をまたぐと次の稼働日の朝に続く \[FAIL\]/, /Actual/), '月曜 9:00 のはずが金曜 17:45');
    await wait(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(CAL);
    Caption.set('稼働時間帯を順にたどる：その時間帯で終わらなければ、残りを次の時間帯へ（休憩・夜・休日は飛ばす）');
    await retype('return NextWorking(start) + work;', 'return NextWorking(start) + work;', F.typed.addWorkOk, { kps: 16 });
    await Code.save();
    check(CAL, F.want[CAL][1], 'addWorkOk');
    await hoverLine('if (from + work <= e) return from + work;', { ax: 0.45, hold: 1300 });
    await hoverLine('work -= e - from;', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('07:33');
    await again('dotnet test --filter WorkCalendar', Out('tCal2'), { gap: 50 });
    Caption.fixed('5 件とも合格：11:30 からの 1 時間は 13:15、金曜 16:45 からの 1 時間は月曜 9:00 に終わる');
    Issue.ok(termRows(/Test summary/, 900, 6), '5 件合格');
    await readHold(3300);
    Issue.hide();
    await collapse('tests');
  });

  /* 3 — setups and the forward scheduler (mistake 2: a lathe operation booked on both lathes) */
  scene('scheduler', async () => {
    Caption.step(3);
    skip('07:45');
    await Code.panel(false);
    await Code.openFile('src/SeisanPlan.Core/Setups.cs', { top: 0 });
    Caption.set('段取り時間：その設備で直前に加工した品目と比べる（同じ品目・同じ材質・材質が変わる）');
    await hoverLine('var minutes = previousItem == item ? r.SameItem', { ax: 0.4, hold: 1300 });
    await Code.openFile('src/SeisanPlan.Core/Plan.cs', { top: 0 });
    Caption.set('Plan：割り付けた工程（段取りの開始・加工の開始・終わり）。設備が空く時刻と、最後に加工した品目');
    await hoverLine('public (DateTime Free, string? LastItem) State(string machine)', { ax: 0.4, hold: 1200 });
    await hoverLine('public IEnumerable<Order> Late(IEnumerable<Order> orders)', { ax: 0.4, hold: 1100 });
    await Code.openFile(SCH, { top: 0 });
    Caption.set('前詰めの有限能力スケジューリング：納期の早い注文から順に、工程を設備へ割り付ける');
    await hoverLine('foreach (var o in orders.OrderBy(o => o.Due).ThenBy(o => o.No))', { ax: 0.45, hold: 1200 });
    Caption.set('Place：前の工程の終わりと設備の空きの遅い方から、段取り（直前の品目で決まる）→ 加工。どちらも稼働時間で');
    await hoverLine('var setup = factory.Setups.Of(step.Process, last, order.ItemCode);', { ax: 0.5, hold: 1200 });
    await hoverLine('var setupStart = cal.NextWorking(free > ready ? free : ready);', { ax: 0.5, hold: 1200 });
    Caption.set('Add：工程の順に、その工程の設備で試して（旋盤は 2 台）、いちばん早く終わる設備へ');
    await hole(F.typed.add, { kps: 14 });
    check(SCH, F.want[SCH][0], 'add');
    await Code.openFile('tests/SeisanPlan.Tests/SchedulerTests.cs', { top: 0 });
    Caption.set('テスト：段取り・前の工程の後に次の工程・各工程は 1 回だけ・設備で重ならない・遅れがわかる');
    await hoverLine('public void 各工程はちょうど1回だけ割り付ける()', { ax: 0.35, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('07:58');
    await Term.run('dotnet test --filter Scheduler', Out('tSch1'), { gap: 30 });
    Issue.show(termRows(/Test summary/, 900, 6), '5 件中 2 件が失敗');
    await wait(1400);
    Issue.hide();
    await termScroll(/各工程はちょうど1回だけ割り付ける \[FAIL\]/);
    Caption.issue('二重の割り付け', '旋盤の工程が NL-1 と NL-2 の両方に入っている（T-1・T-2・T-3 とも）。前後の工程の数も合わない');
    Issue.show(termRange(/各工程はちょうど1回だけ割り付ける \[FAIL\]/, /Collection:/), '旋盤が 2 台とも');
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await TT.add('dotnet run', PS);
    skip('08:01');
    await Term.run(RUN, [], { noPrompt: true });
    TT.serving(true);
    await Term.out(Out('run1'), { gap: 70 });
    Caption.set('開発サーバー（Kestrel・4730 番）で画面を見る');
    await readHold(1800);
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST);
    await go('planDup', { ms: 900 });
    Caption.issue('二重の割り付け', 'ガントチャート：注文 001 の旋盤が NL-1 と NL-2 に同時に並ぶ（ほかの注文も）');
    Issue.show(inApp(bars('SO-2611-001', 'NL-1', 'NL-2')), '同じ工程が 2 台に');
    await wait(3400);
    Issue.hide();
    Caption.set(`段取りの合計も ${txt('planDup', '.kpi:nth-child(3) b')}：使われない方の旋盤の段取りまで数えている`);
    Issue.show(inApp('.kpi:nth-child(3)'), '段取りが多すぎる');
    await wait(2600);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(SCH);
    const sel = Code.find('.Select(m => Place(plan, m, order, step, ready))').line;
    await Code.reveal(sel, 400);
    Caption.set('原因：比べるために全部の旋盤で Place を呼ぶ（MinBy は 2 台とも試す）。Place は試すたびに予定に入れていた');
    Issue.show(linesRect(sel, sel + 1, 900), '2 台とも試す', { below: true });
    await wait(2800);
    Issue.hide();
    const add = Code.find('        plan.Add(b);', sel).line;
    await Code.reveal(add, 400);
    Issue.show(linesRect(add, add, 600), '試しでも予定に入る', { below: true });
    await wait(2600);
    Issue.hide();
    Caption.set('試すだけの Try（予定に入れない）に分け、選んだ設備だけを Add で予定に入れる');
    await retype('        var b = new Booking(', '        return b;', [F.want[SCH][1].split('\n').find((l) => l.startsWith('        return new Booking('))], { kps: 40 });
    await Code.overwrite('に割り付ける（段取りはその設備で直前に加工した品目で決まる）', code(['で始めた場合の段取り・加工の時刻（予定にはまだ入れない）']), { kps: 20 });
    await Code.overwrite('Booking Place(', 'Booking Try(', { kps: 16 });
    await Code.overwrite('.Select(m => Place(', '.Select(m => Try(', { kps: 16 });
    await typeAfter('.MinBy(b => b.End)!;', ['            plan.Add(b);'], { kps: 18 });
    await Code.save();
    check(SCH, F.want[SCH][1], 'try');
    await hoverLine('Booking Try(Plan plan, Machine m, Order order, RoutingStep step, DateTime ready)', { ax: 0.45, hold: 1200 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('08:10');
    await again('dotnet test --filter Scheduler', Out('tSch2'), { gap: 50 });
    Caption.fixed('5 件とも合格：各工程は 1 台だけに入り、前の工程の後に次の工程');
    Issue.ok(termRows(/Test summary/, 900, 6), '5 件合格');
    await readHold(2600);
    Issue.hide();

    await TT.pick('dotnet run');
    skip('08:11');
    Caption.set('開発サーバーを止めて（Ctrl+C）、起動し直す');
    await ctrlC('stop1');
    await again(RUN, Out('run2'), { gap: 70, noPrompt: true });
    TT.serving(true);
    await wait(600);
    await Win.switchTo('browser');
    await Browser.reload(async () => { await App.load('plan', 'plan2'); });
    Caption.fixed(`旋盤の工程は 1 台ずつに。段取りの合計は ${txt('planDup', '.kpi:nth-child(3) b')} → ${txt('plan2', '.kpi:nth-child(3) b')}`);
    Issue.ok(inApp(bars('SO-2611-001', 'NL-1', 'NL-2')), '1 台だけ');
    await readHold(3000);
    Issue.hide();
    Caption.set('2 台の旋盤で別々の注文を並行して：001 は NL-1、003 は NL-2（早く終わる方）');
    Issue.ok(inApp(bars('SO-2611-003', 'NL-2')), '003 は NL-2');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the Gantt chart: breaks, setups, the machines' load and the late order */
  scene('load', async () => {
    Caption.step(4);
    skip('08:20');
    Caption.set('ガントチャート：網かけは休憩と稼働しない時間。斜線が段取り、色は材質（加工の中身）');
    await hoverUi(el('g.bk[data-order="SO-2611-001"] rect.setup'), { ax: 0.5, hold: 1500 });
    await hoverUi(el('g.bk[data-order="SO-2611-002"] rect.run'), { ax: 0.5, hold: 1300 });
    Caption.set('段取りは直前の品目しだい：NL-2 で SH-32 の次の SH-20 は同じ S45C で 30 分、その次の BU-35（SUS304）は 60 分');
    Issue.ok(inApp(() => setupOf('SO-2611-008', 'NL-2')()), '30 分');
    await wait(2200);
    Issue.hide();
    Issue.ok(inApp(() => setupOf('SO-2611-011', 'NL-2')()), '60 分');
    await wait(2400);
    Issue.hide();
    Caption.set('マシニング MC-1 は残業（17:30〜19:30）まで動き、昼休みをまたぐ作業は休憩の後に続く');
    Issue.ok(inApp(bars('SO-2611-003', 'MC-1')), '休憩をはさんで続く');
    await wait(3000);
    Issue.hide();
    skip('08:24');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('src/SeisanPlan.Web/Components/Gantt.razor', { top: 0 });
    Caption.set('ガントチャートは Blazor のコンポーネントが描く SVG：設備ごとの行、稼働日ごとの列（8:00〜20:00）');
    await hoverLine('@for (var r = 0; r < View.Factory.Machines.Count; r++)', { ax: 0.4, hold: 1100 });
    await hoverLine('foreach (var (a, b) in OffTimes(cal))', { ax: 0.45, hold: 1100 });
    Caption.set('棒は稼働時間帯ごとに分けて描く（休憩・夜には描かない）。段取りは斜線、納期に遅れる注文は赤い枠');
    await hoverLine('IEnumerable<Piece> Pieces(Booking b, WorkCalendar cal)', { ax: 0.4, hold: 1200 });
    await hoverLine('if (a < b.Start) yield return new(X(i, a), X(i, z < b.Start ? z : b.Start), true);', { ax: 0.5, hold: 1300 });
    await hoverLine('string Css(Booking b) =>', { ax: 0.4, hold: 1100 });
    await Code.openFile('src/SeisanPlan.Core/Plan.cs');
    Caption.set('設備の負荷：段取り＋加工の稼働時間を日ごとに分けて足し、その日の稼働時間で割る（日をまたぐ作業は両方の日に）');
    await hoverLine('public Dictionary<DateOnly, TimeSpan> Load(string machine, WorkCalendar calendar)', { ax: 0.45, hold: 1300 });
    await hoverLine('.SelectMany(b => calendar.WorkByDay(b.SetupStart, b.End))', { ax: 0.5, hold: 1200 });
    await collapse('src/SeisanPlan.Web');
    await Win.switchTo('browser');
    await App.scroll('plan', 420, 900);
    Caption.set('設備の負荷：MC-1 は毎日ほぼ 100%（いちばん混む設備）。旋盤・切断は前半に集中');
    Issue.show(inApp('table.load tbody tr:nth-child(4)'), 'MC-1 がボトルネック');
    await wait(3200);
    Issue.hide();
    await App.scroll('plan', 900, 900);
    Caption.set(`納期遅れ：${LATE0.join('・')}（納期 ${txt('plan2', '.orders tr.late td:nth-child(5)')}）は MC-1 が空かず、完了が ${txt('plan2', '.orders tr.late td:nth-child(6)')}`);
    Issue.show(inApp('.orders tr.late'), txt('plan2', '.orders tr.late .tag'));
    await wait(3600);
    Issue.hide();
    await App.scroll('plan', 0, 800);
    Caption.set('次の週：MC-1 の残りの注文。同じ材質が続くところは段取りが短い');
    await tap('.pager button:last-child', 'plan2next');
    await readHold(2600);
  });

  /* 5 — 納期回答 (mistake 3: the answer made the inquiry first; planned by due date, other orders became late) */
  scene('promise', async () => {
    Caption.step(5);
    skip('08:40');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(PRO, { top: 0 });
    Caption.set('納期回答（最初の版）：新しい注文を先に割り付け、残りを納期順に。その注文の完了日を答える');
    await hoverLine('scheduler.Add(plan, inquiry);', { ax: 0.4, hold: 1200 });
    await hoverLine('var done = plan.Completion(inquiry.No)!.Value;', { ax: 0.45, hold: 1100 });
    await Code.openFile('src/SeisanPlan.Web/Components/Pages/Promise.razor', { top: 0 });
    Caption.set('画面（Blazor）：品目と数量 →「納期を調べる」→「この納期で受注する」で注文になる');
    await hoverLine('<button class="primary" @onclick="Ask">納期を調べる</button>', { ax: 0.4, hold: 1100 });
    await hoverLine('await Plans.AcceptAsync(', { ax: 0.4, hold: 1000 });
    await Code.openFile('src/SeisanPlan.Web/Services/PlanService.cs', { top: 0 });
    Caption.set('PlanService：DB の基準情報と注文から計算するだけ。回答しただけでは計画は変わらない');
    await hoverLine('public async Task<PromiseResult> PromiseAsync(Order inquiry)', { ax: 0.45, hold: 1200 });
    await hoverLine('public async Task AcceptAsync(Order order)', { ax: 0.4, hold: 1000 });
    await collapse('src/SeisanPlan.Web');

    skip('08:45');
    await Win.switchTo('browser');
    await tap('.top nav a:nth-child(2)', 'proBug0', { nav: true });
    Caption.set('引合い：フランジ FL-80 を 80 個。いつ納められるか');
    await clickUi(el('.ask select'), { after: 300 });
    el('.ask select').value = 'FL-80';
    await wait(500);
    await inputType(el('.ask input'), '80', { kps: 5 });
    await tap('.ask button.primary', 'proBug', { ms: 700 });
    Caption.set(`回答：${txt('proBug', '.answer .due b')}（完了予定 ${txt('proBug', '.answer .done b')}）。これで受注する`);
    await hoverUi(el('.answer .due b'), { ax: 0.5, hold: 2600 });
    await tap('.answer .accept button', 'planBug3', { nav: true });
    Caption.issue('ほかの注文が遅れる', `受注して計画し直すと、遅れが ${LATE0.length} 件 → ${lateNos('planBug3').length} 件：${short(LATE3)} が新しい注文に押し出された`);
    Issue.show(inApp('.kpi.warn'), `遅れ ${lateNos('planBug3').length} 件`);
    await wait(2600);
    Issue.hide();
    Issue.show(inApp((doc) => [...doc.querySelectorAll('g.bk.late')].filter((g) => LATE3.includes(g.getAttribute('data-order')))), '新しく遅れた');
    await wait(3200);
    Issue.hide();
    await App.scroll('plan', 900, 900);
    Caption.set('回答は「先に作ったら」の日。でも計画は納期順なので、早い納期の注文はほかの注文の前に入る');
    Issue.show(inApp('.orders tr.late'), '遅れ');
    await wait(3000);
    Issue.hide();
    Caption.set(`いったん受注を取り消す（${NEW_NO}）`);
    await tap(`#o-${NEW_NO} button.link`, 'planCancel');
    await wait(1200);
    await App.scroll('plan', 0, 700);

    skip('09:00');
    await Win.switchTo('code');
    await Code.openFile('tests/SeisanPlan.Tests/PromiseTests.cs', { top: 0 });
    Caption.set('テスト：回答した納期で受けて計画し直しても、ほかの注文が遅れないこと');
    await hoverLine('public void 回答した納期で受けてもほかの注文が遅れない()', { ax: 0.35, hold: 1200 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('09:03');
    await Term.run('dotnet test --filter Promise', Out('tPro1'), { gap: 30 });
    await termScroll(/回答した納期で受けてもほかの注文が遅れない \[FAIL\]/);
    Caption.issue('ほかの注文が遅れる', 'テストでも同じ：回答の日で受けると、ほかの注文が遅れる');
    Issue.show(termRange(/回答した納期で受けてもほかの注文が遅れない \[FAIL\]/, /Collection:/), 'ほかが遅れる');
    await wait(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(PRO);
    Caption.set('回答も計画と同じ規則で：その日を納期にして全部を計画し直し、どの注文も遅れない最初の稼働日を探す');
    await retype('// 新しい注文を先に割り付けて、残りを納期順に', 'return new(day, done, []);', F.typed.answerOk, { kps: 20 });
    await Code.overwrite('いつまでに作れるか', code(['、いまの注文を遅らせずに納められるいちばん早い日']), { kps: 20 });
    await Code.save();
    check(PRO, F.want[PRO], 'answer');
    await hoverLine('var plan = scheduler.Run([.. orders, trial], from);', { ax: 0.5, hold: 1300 });
    await hoverLine('notes.Add($"{day:M/d}：', { ax: 0.5, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('09:13');
    await again('dotnet test --filter Promise', Out('tPro2'), { gap: 50 });
    Caption.fixed('2 件とも合格：回答した納期で受けても、ほかの注文は遅れない');
    Issue.ok(termRows(/Test summary/, 900, 6), '2 件合格');
    await readHold(2600);
    Issue.hide();
    await TT.pick('dotnet run');
    skip('09:14');
    await ctrlC('stop2');
    await again(RUN, Out('run3'), { gap: 70, noPrompt: true });
    TT.serving(true);
    await wait(500);

    skip('09:16');
    await Win.switchTo('browser');
    await go('proOk0', { ms: 600 });
    Caption.set('同じ引合い（フランジ FL-80・80 個）でもう一度');
    await clickUi(el('.ask select'), { after: 300 });
    el('.ask select').value = 'FL-80';
    await wait(400);
    await inputType(el('.ask input'), '80', { kps: 5 });
    await tap('.ask button.primary', 'proOk', { ms: 1100 });
    Caption.fixed(`回答は ${txt('proOk', '.answer .due b')}。それより早い日は、どの注文が遅れるかも出る`);
    Issue.ok(inApp('.answer .due'), '回答できる納期');
    await wait(2200);
    Issue.hide();
    Issue.show(inApp('.notes'), 'それより早い日は');
    await wait(1800);
    for (const li of [...App.doc('plan').querySelectorAll('.notes li')].slice(0, 3)) await hoverUi(li, { ax: 0.3, hold: 1100 });
    Issue.hide();
    await tap('.answer .accept button', 'planOk', { nav: true });
    Caption.fixed(`受注（${NEW_OK}）して計画し直しても、遅れは元の ${lateNos('planOk').length} 件のまま`);
    Issue.ok(inApp('.kpi:nth-child(2)'), `遅れ ${lateNos('planOk').length} 件`);
    await readHold(3200);
    Issue.hide();
  });

  /* 6 — the next week with the new order, every test */
  scene('final', async () => {
    Caption.allDone();
    skip('09:40');
    Caption.set(`次の週：新しい注文 ${NEW_OK}（太い枠）の完了は ${txt('planOk', '#o-' + NEW_OK + ' td:nth-child(6)')}。回答した ${txt('proOk', '.answer .due b')} に間に合う`);
    await tap('.pager button:last-child', 'planOkNext');
    Issue.ok(inApp((doc) => [...doc.querySelectorAll(`g.bk[data-order="${NEW_OK}"] rect`)]), NEW_OK.slice(-3));
    await readHold(3200);
    Issue.hide();
    Caption.set('MC-1 では新しい注文（FL-80）の次が同じ品目 FL-80 の 009：段取りは 75 分ではなく 15 分');
    Issue.ok(inApp(() => setupOf('SO-2611-009', 'MC-1')()), '段取り 15 分');
    await readHold(3200);
    Issue.hide();
    await App.scroll('plan', 900, 900);
    Caption.set('注文の一覧：新しい注文は回答した納期に間に合う');
    Issue.ok(inApp(`#o-${NEW_OK}`), '予定どおり');
    await readHold(3000);
    Issue.hide();

    skip('09:42');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('dotnet test', Out('tAll'), { gap: 50 });
    Caption.set(`テスト ${(plain('tAll').match(/total: (\d+)/) || [])[1]} 件すべて合格：稼働カレンダー・段取りと割り付け・納期回答`);
    Issue.ok(termRows(/Test summary/, 900, 6), 'すべて合格');
    await readHold(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('src/SeisanPlan.Core/Scheduler.cs');
    Caption.set('休憩と休日を数えずに前詰めで割り付け、段取り・負荷・遅れを見て、ほかの注文を遅らせない納期を回答する');
    await hoverLine('Booking Try(Plan plan, Machine m, Order order, RoutingStep step, DateTime ready)', { ax: 0.45, hold: 2000 });
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 220;
      Term.prompt = PS;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (/\.(cs|razor)$/.test(p)) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'plan', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('plan');
      Browser.tab('plan').onShow = () => App.fit('plan');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
