/*
 * Timeline: a restaurant's order terminal (self-developed, fictional data) — ~7.5 minutes: the .NET MAUI Blazor Hybrid
 * and Web App solution (the UI in a shared Razor class library) → the shared screens running in the Web app at phone
 * size (table map, order entry, kitchen / drink slips) → 飲み放題 (mistake 1: the 90 minutes counted from the time the
 * plan was ordered, not from the start) → 割り勘 (mistake 2: shares rounded each, not adding up to the bill) → two
 * terminals on one table (mistake 3: the check saved whole, Version not a concurrency token → an order lost) → the
 * Android build (a real build error: MenuItem ambiguous in the MAUI app) and every test.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js), every phone screen
 * (js/app-snapshot.js: the shared Razor UI in the Web app, captured as DOM) — tools/snapshots/app-restaurant-handy/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, APP = window.APP_SNAPSHOT;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { Phone } = window.Mobile;
  const { TT, Out, T2 } = window.Lib;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const RULES = 'Handy.Core/Rules.cs', DB = 'Handy.Web/Data/HandyDb.cs', STORE = 'Handy.Web/Services/DbHandyStore.cs', API = 'Handy/Services/ApiHandyStore.cs';
  const PS = 'PS C:\\dev\\order-handy> ';
  const RUN = 'dotnet run --project Handy.Web';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '飲み放題': { r: 'nomihoudai', segs: ['飲み放題'] },
    'ほかの端末が先に送っていた（': { r: 'hokanotanmatugasakiniokutteita(', segs: ['ほかの', '端末が', '先に', '送っていた（'] },
    'が変わっている）：伝票を読み直して、この端末の注文だけ足し直す': { r: 'gakawatteiru):denpyouwoyominaoshite,konotanmatunochuumondaketashinaosu', segs: ['が', '変わっている）：', '伝票を', '読み直して、', 'この', '端末の', '注文だけ', '足し直す'] },
    'にも': { r: 'nimo', segs: ['にも'] },
    'がある': { r: 'gaaru', segs: ['がある'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

  /* ------------------------------------------------------------- helpers */
  const termRows = (re, w = 860, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  const termRange = (a, b, w = 860) => () => {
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
  async function retypeLines(a, b, lines, o = {}) {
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
  async function ctrlC(key) {
    await Keycap.show(['Ctrl', 'C'], 700);
    await Term.out(Out(key), { gap: 90 });
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
  }
  /** the store server stopped (Ctrl+C) before the tests: they build Handy.Web too, whose files it holds */
  async function stopServer(key) {
    await TT.pick('dotnet run');
    Caption.set('テストは Handy.Web もビルドするので、先に店のサーバーを止める（Ctrl+C）');
    await ctrlC(key);
    await TT.pick('powershell');
  }
  /** the store server started again with the new code (↑ Enter in its terminal) */
  async function startServer(key) {
    await TT.pick('dotnet run');
    await again(RUN, Out(key), { gap: 60, noPrompt: true });
    TT.serving(true);
    await wait(400);
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** a tap on the phone (terminal 1), then the screen captured after it */
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    if (next) await Phone.show(next, { anim: o.anim || 'fade' });
    await wait(o.after != null ? o.after : 350);
  }
  const PE = (what) => () => Phone.find(what);
  const pageDoc = (key) => new DOMParser().parseFromString(APP.pages[key].html, 'text/html');
  const txt = (key, sel) => { const e = pageDoc(key).querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the solution, the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：居酒屋（架空）のオーダー端末。.NET MAUI Blazor Hybrid と Web アプリ');
    await hoverLine('居酒屋みほん（架空）のオーダー端末', { ax: 0.35, hold: 1300 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('卓の一覧・注文（コース・単品・飲み放題）・伝票・会計を、端末のスマホで');
    await hoverLine('1. 卓の一覧', { hold: 1100 });
    await hoverLine('2. 飲み放題は **90 分**', { hold: 1500 });
    Caption.set('会計は別会計と割り勘（100 円単位・端数は幹事）。2 台の端末で同じ卓を扱っても注文が消えない');
    await hoverLine('3. 割り勘は **100 円単位**', { hold: 1300 });
    await hoverLine('4. 2 台の端末が **同じ卓**', { hold: 1400 });
    Caption.set('送信した料理はキッチン、飲み物はドリンクの伝票に。店のサーバーは Web、端末は Android');
    await hoverLine('5. 送信した注文は', { hold: 1300 });
    await hoverLine('6. 店のサーバーは Web アプリ', { hold: 1300 });
    Caption.set('画面は共通の Razor クラスライブラリ（Shared）。店のサーバー（Web）と Android の端末（MAUI）が使う');
    await hoverUi(Code.node('Handy.Shared'), { ax: 0.4, hold: 1400 });
    await hoverUi(Code.node('Handy.Web'), { ax: 0.4, hold: 1100 });
    await hoverUi(Code.node('Handy'), { ax: 0.4, hold: 1100 });
    await Code.openFile('Handy.Core/IHandyStore.cs', { top: 0 });
    Caption.set('画面が使う店のデータは IHandyStore：Web アプリは DB、MAUI の端末は店のサーバーの API');
    await hoverLine('public interface IHandyStore', { ax: 0.35, hold: 1200 });
    await hoverLine('Task<SendResult> SendAsync(Check check, IReadOnlyList<OrderLine> cart, string terminal);', { ax: 0.5, hold: 1300 });
    await Code.openFile('Handy.Core/Models.cs', { top: 0 });
    Caption.set('伝票（卓ごと）：人数・着席・飲み放題の開始（乾杯）・注文の明細・更新の番号 Version');
    await hoverLine('public DateTime? DrinksStartedAt { get; set; }', { ax: 0.45, hold: 1200 });
    await hoverLine('public List<OrderLine> Lines { get; set; } = [];', { ax: 0.4, hold: 1100 });
    await hoverLine('public int Version { get; set; }', { ax: 0.4, hold: 1000 });
    await Code.openFile(DB, { top: 0 });
    Caption.set('EF Core（SQLite）：伝票の明細は JSON の列（OwnsMany … ToJson）');
    await hoverLine('b.Entity<Check>().OwnsMany(c => c.Lines, l => l.ToJson());', { ax: 0.45, hold: 1300 });
    await Code.openFile('Handy.Web/Program.cs', { top: 0 });
    Caption.set('Web アプリ：画面には DbHandyStore。MAUI の端末向けに同じ処理の API（/api）も出す');
    await hoverLine('builder.Services.AddScoped<IHandyStore, DbHandyStore>();', { ax: 0.45, hold: 1200 });
    await hoverLine('var api = app.MapGroup("/api");', { ax: 0.4, hold: 1000 });
    await hoverLine('api.MapPost("/send", (SendRequest r, IHandyStore s) => s.SendAsync(r.Check, r.Cart, r.Terminal));', { ax: 0.5, hold: 1300 });
    await Code.openFile('Handy.Web/Data/Seed.cs', { top: 0 });
    Caption.set('開発用のデータ（架空）：昼宴会 8 名はコースと飲み放題を 11:20 に入力、乾杯は 11:45');
    await hoverLine('// 昼宴会（8 名）：コースと飲み放題は予約の準備で 11:20 に入力', { ax: 0.45, hold: 1500 });
    await collapse('Handy.Web');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('powershell');
    skip('11:44');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('dotnet ef database update --project Handy.Web', Out('ef1'), { gap: 100 });
    Issue.ok(termRows(/Applying migration|Done\./), 'DB とデータ');
    await readHold(2600);
    Issue.hide();
  });

  /* 2 — the shared screens, running in the Web app at phone size */
  scene('screens', async () => {
    Caption.step(2);
    skip('11:48');
    await Code.panel(false);
    await Code.openFile(RULES, { top: 0 });
    Caption.set('飲み放題：90 分、ラストオーダーは終わりの 15 分前。その時刻を出す Window を書く');
    await hoverLine('public static readonly TimeSpan LastOrderBefore', { ax: 0.4, hold: 900 });
    await hole(F.typed.window, { kps: 12 });
    check(RULES, F.want[RULES][0], 'window');
    await Code.openFile('Handy.Shared/Pages/Tables.razor', { top: 0 });
    Caption.set('卓の一覧（Shared の Razor）：伝票ごとに飲み放題の時刻を出す');
    await hoverLine('var w = c is null ? null : AllYouCanDrink.Window(c);', { ax: 0.45, hold: 1200 });
    await Code.openFile('Handy.Shared/Pages/TablePage.razor', { top: 0 });
    Caption.set('注文の画面（Shared の Razor）：メニュー → 送信前 → 送信でキッチン・ドリンクへ');
    await hoverLine('<button class="item" @onclick="() => Add(item)">', { ax: 0.45, hold: 1100 });
    await hoverLine('var r = await Store.SendAsync(check!, [.. cart], Term.Name);', { ax: 0.5, hold: 1200 });
    await Code.openFile('Handy/MainPage.xaml', { top: 0 });
    Caption.set('MAUI は BlazorWebView で Shared の Routes を表示。Web アプリも同じ');
    await hoverLine('<RootComponent Selector="#app" ComponentType="{x:Type shared:Routes}" />', { ax: 0.5, hold: 1300 });
    await collapse('Handy');
    await Code.panel(true, { tall: true });
    await TT.add('dotnet run', PS);
    skip('11:56');
    await Term.run(RUN, [], { noPrompt: true });
    TT.serving(true);
    await Term.out(Out('run1'), { gap: 60 });
    Caption.set('店のサーバー（Web アプリ・4731 番）。画面をスマホの大きさで開く');
    await readHold(1400);
    await Win.open('emu');
    await Phone.show('tables0', { anim: 'fade' });
    Caption.set('卓の一覧：人数・着席からの分・いまの金額。飲み放題の卓は時刻も');
    await wait(2200);
    await tap('卓 2', 'table2', { anim: 'push' });
    Caption.set('卓 2 の注文：生ビールを 2 つと唐揚げ');
    await tap('生ビール', 'table2b1');
    await tap('生ビール', 'table2b2');
    await tap('フード', 'table2food');
    await tap('唐揚げ', 'table2cart');
    await wait(800);
    await tap('送信（キッチン・ドリンクへ）', 'table2sent');
    Caption.set('送信：キッチンとドリンクに 1 枚ずつ伝票が出る');
    Issue.ok(PE('css:.toast'), '送信');
    await readHold(2400);
    Issue.hide();
    await Phone.drag(360);
    Caption.set('注文済みの明細：時刻と送った端末も残る');
    Issue.ok(PE('css:.ordered'), '注文済み');
    await readHold(2600);
    Issue.hide();
    await tap('伝票', 'slips2', { anim: 'push' });
    Caption.set('伝票の印刷プレビュー（58 mm）：ドリンクは生ビール、キッチンは唐揚げ');
    await readHold(3200);
    await Code.panel(false);
    await Code.openFile('Handy.Shared/Pages/SlipsPage.razor', { top: 0 });
    Caption.set('伝票は出し先ごとに（Slips.For）。プレビューはレシートの幅で');
    await hoverLine('<pre>@s.Body</pre>', { ax: 0.35, hold: 1100 });
    await Code.openFile(RULES);
    await hoverLine('public static IEnumerable<Slip> For(int tableNo, IReadOnlyList<OrderLine> sent, string terminal, DateTime at) =>', { ax: 0.5, hold: 1300 });
  });

  /* 3 — 飲み放題 (mistake 1: counted from the time the plan was ordered) */
  scene('drinks', async () => {
    Caption.step(3);
    skip('11:57');
    await Phone.show('table6bug', { anim: 'fade' });
    const bad = txt('table6bug', '.head .drink');
    Caption.issue('飲み放題の時間', `座敷 6：${bad}。11:45 から 90 分なら 13:15 のはず`);
    Issue.show(PE('css:.head .drink'), '25 分早い');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('Handy.Tests/RulesTests.cs', { top: 0 });
    Caption.set('テスト：コースと飲み放題を 11:20 に入力、乾杯 12:05 → LO 13:20・終わり 13:35');
    await hoverLine('public void 飲み放題は開始の時刻から90分()', { ax: 0.35, hold: 1100 });
    await hoverLine('public void 飲み放題が始まる前は時間を出さない()', { ax: 0.35, hold: 900 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('12:10');
    await Term.run('dotnet test Handy.Tests --filter 飲み放題', Out('tDrink1'), { gap: 30 });
    await termScroll(/飲み放題は開始の時刻から90分 \[FAIL\]/);
    Caption.issue('飲み放題の時間', '飲み放題を頼んだ時刻（11:40）から数えていた：LO 12:55 になる');
    Issue.show(termRange(/飲み放題は開始の時刻から90分 \[FAIL\]/, /Actual/), '開始ではなく注文の時刻');
    await wait(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(RULES);
    Caption.set('開始（乾杯）の時刻 DrinksStartedAt から数える');
    await Code.overwrite('plan.OrderedAt + Length;', 'check.DrinksStartedAt.Value + Length;', { kps: 16 });
    await Code.save();
    check(RULES, F.want[RULES][1], 'drinks');
    await hoverLine('var end = check.DrinksStartedAt.Value + Length;', { ax: 0.45, hold: 1400 });
    await Code.panel(true, { tall: true });
    skip('12:17');
    await stopServer('stop1');
    skip('12:18');
    await again('dotnet test Handy.Tests --filter 飲み放題', Out('tDrink2'), { gap: 50 });
    Caption.fixed('2 件とも合格：LO 13:20・終わり 13:35、始まる前は時刻を出さない');
    Issue.ok(termRows(/Test summary/, 860, 6), '2 件合格');
    await readHold(2400);
    Issue.hide();
    skip('12:21');
    await startServer('run2');
    await Phone.show('table6ok', { anim: 'fade' });
    Caption.fixed(`座敷 6：${txt('table6ok', '.head .drink')}`);
    Issue.ok(PE('css:.head .drink'), '乾杯から 90 分');
    await readHold(3000);
    Issue.hide();
    await tap('卓の一覧', 'tables1', { anim: 'pop' });
    Caption.fixed('卓の一覧でも、座敷 6 は LO 13:00 ／ 終了 13:15');
    Issue.ok(PE('css:#t6'), '座敷 6');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — 割り勘 (mistake 2: the shares do not add up) */
  scene('split', async () => {
    Caption.step(4);
    skip('12:22');
    await Phone.show('bill6bug', { anim: 'push' });
    Caption.set(`会計：座敷 6 は ${txt('bill6bug', '.bill .total b')}。8 人で割り勘`);
    await Phone.drag(420);
    Caption.issue('割り勘', `${txt('bill6bug', '.split-sum')}：8 人とも同じ額に丸めた`);
    Issue.show(PE('css:.split-sum'), '合計が合わない');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(RULES);
    Caption.set('コメントは「端数は幹事」なのに、コードは 1 人分を四捨五入して 8 倍しただけ');
    await hoverLine('var each = (int)Math.Round((double)total / people / unit, MidpointRounding.AwayFromZero) * unit;', { ax: 0.5, hold: 1700 });
    await Code.openFile('Handy.Shared/Components/SplitBill.razor', { top: 0 });
    Caption.set('割り勘の部品（Shared）：Billing.Split で分けて、足した額がお会計と合うかも出す');
    await hoverLine('int[] shares => People > 0 ? Billing.Split(Total, People) : [];', { ax: 0.45, hold: 1200 });
    await hoverLine('string SumNote => Sum == Total', { ax: 0.4, hold: 1200 });
    await Code.openFile('Handy.Tests/SplitBillTests.cs', { top: 0 });
    Caption.set('bUnit：Shared の SplitBill.razor を描いて、足した額がお会計と一致するか');
    await hoverLine('var cut = Render<SplitBill>(p => p.Add(x => x.Total, 47_520).Add(x => x.People, 8));', { ax: 0.5, hold: 1300 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('12:36');
    await Term.run('dotnet test Handy.Tests --filter 割り勘', Out('tSplit1'), { gap: 25 });
    Issue.show(termRows(/Test summary/, 860, 6), '3 件が失敗');
    await wait(1500);
    Issue.hide();
    await termScroll(/割り勘を足すとお会計に一致する \[FAIL\]/);
    Caption.issue('割り勘', '47,520 円を 8 人で → 5,900 × 8 = 47,200 円（320 円足りない）');
    Issue.show(termRange(/割り勘を足すとお会計に一致する \[FAIL\]/, /Actual/), '47,200');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(RULES);
    Caption.set('100 円単位で切り捨てて等分し、残りは幹事（1 人目）に足す');
    const a = Code.find('var each = (int)Math.Round(').line;
    await retypeLines(a, a + 1, F.typed.splitOk, { kps: 13 });
    await Code.save();
    check(RULES, F.want[RULES][2], 'split');
    await hoverLine('shares[0] += total - each * people;', { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    skip('12:43');
    await stopServer('stop2');
    skip('12:44');
    await again('dotnet test Handy.Tests --filter 割り勘', Out('tSplit2'), { gap: 40 });
    Caption.fixed('3 件とも合格：xUnit の割り勘と、bUnit で描いた割り勘の画面');
    Issue.ok(termRows(/Test summary/, 860, 6), '合格');
    await readHold(2200);
    Issue.hide();
    skip('12:46');
    await startServer('run3');
    await Phone.show('bill6ok', { anim: 'fade' });
    await Phone.drag(420);
    Caption.fixed(`幹事 ${txt('bill6ok', '.shares li:first-child b')}・ほか 7 人 ${txt('bill6ok', '.shares li:nth-child(2) b')}。${txt('bill6ok', '.split-sum')}`);
    Issue.ok(PE('css:.split-sum'), '一致');
    await readHold(3000);
    Issue.hide();
    await tap('css:.bill label.line:nth-of-type(3) input', 'bill6sep');
    await Phone.drag(420);
    Caption.set(`別会計：刺身三点盛りだけ先に会計。残りの ${txt('bill6sep', '.split-sum b')} を割り勘`);
    await readHold(3200);
    await Code.panel(false);
    await Code.openFile('Handy.Shared/Pages/BillPage.razor', { top: 0 });
    Caption.set('会計の画面：チェックした品は別会計、残りを SplitBill に渡す');
    await hoverLine('<input type="checkbox" checked="@separate.Contains(k)" @onchange="() => Toggle(k)" />', { ax: 0.5, hold: 1200 });
    await hoverLine('<SplitBill Total="RestTotal" People="people" PeopleChanged="p => people = p" />', { ax: 0.5, hold: 1300 });
  });

  /* 5 — two terminals on one table (mistake 3: an order lost) */
  scene('terminals', async () => {
    Caption.step(5);
    skip('12:47');
    await Phone.show('c1a', { anim: 'fade' });
    await Win.switchTo('browser');
    await T2.show('c2a');
    Caption.set('端末 1（右）と端末 2（左：Chrome のスマホ表示）が、同じ卓 3 を開く');
    await wait(2600);
    await tap('ハイボール', 'c1h1');
    await tap('ハイボール', 'c1cart');
    await tap('送信（キッチン・ドリンクへ）', 'c1sent');
    Caption.set('端末 1：ハイボールを 2 つ送信');
    await readHold(1600);
    await Win.switchTo('browser');
    await T2.tap('フード', 'c2food');
    await T2.tap('枝豆', 'c2cart');
    await T2.tap('送信（キッチン・ドリンクへ）', 'c2sent');
    Caption.set('端末 2：その後で枝豆を送信（画面は開いたときの伝票のまま）');
    Issue.ok(() => T2.el('.toast'), '送信できた');
    await readHold(2400);
    Issue.hide();
    await Phone.show('c1reload', { anim: 'fade' });
    await Phone.drag(380);
    Caption.issue('注文が消えた', '卓 3 を開き直すと、端末 1 のハイボールがない');
    Issue.show(PE('css:.ordered'), 'ハイボールがない');
    await wait(3400);
    Issue.hide();
    await tap('伝票', 'c1slips', { anim: 'push' });
    Caption.issue('注文が消えた', 'ドリンクの伝票は出ている：作って出すのに、会計に載らない');
    Issue.show(PE('css:.slip.drink'), 'ハイボール × 2');
    await wait(3200);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(STORE, { top: 0 });
    const s0 = Code.find('db.Checks.Attach(check);').line;
    await Code.reveal(s0, 400);
    Caption.set('原因：端末が開いたときの伝票に足して、伝票ごと保存。Version は増やすだけで比べていない');
    await hoverLine('db.Checks.Attach(check);', { ax: 0.4, hold: 1500 });
    await hoverLine('check.Lines.AddRange(cart);', { ax: 0.35, hold: 1200 });
    await hoverLine('check.Version++;', { ax: 0.35, hold: 1200 });
    await Code.openFile(DB);
    Caption.set('明細は伝票の JSON の列に入るので、保存すると端末 2 が開いたときの明細で丸ごと上書き');
    await hoverLine('b.Entity<Check>().OwnsMany(c => c.Lines, l => l.ToJson());', { ax: 0.45, hold: 1600 });
    await Code.openFile('Handy.Tests/TwoTerminalsTests.cs', { top: 0 });
    Caption.set('テスト：2 台が同じ卓を開き、ハイボールと枝豆を順に送る');
    await hoverLine('public async Task 二台の端末が同じ卓に送っても注文が消えない()', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('13:05');
    await Term.run('dotnet test Handy.Tests --filter TwoTerminals', Out('tTwo1'), { gap: 30 });
    await termScroll(/二台の端末が同じ卓に送っても注文が消えない \[FAIL\]/);
    Caption.issue('注文が消えた', 'テストでも同じ：ハイボールが残らない');
    Issue.show(termRange(/二台の端末が同じ卓に送っても注文が消えない \[FAIL\]/, /Actual/), 'ハイボールがない');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(DB);
    Caption.set('Version を同時実行トークンに：保存のとき、開いたときの Version と比べる');
    await typeAfter('b.Entity<Check>().OwnsMany(c => c.Lines, l => l.ToJson());', [F.typed.token], { kps: 22 });
    await Code.save();
    check(DB, F.want[DB], 'token');
    await Code.openFile(STORE);
    Caption.set('ほかの端末が先に送っていたら、伝票を読み直して、この端末の注文だけ足し直す');
    const s1 = Code.find('db.Slips.AddRange(Slips.For(check.TableNo, cart, terminal, now));').line + 1;
    await retypeLines(s1, s1 + 1, F.typed.saveOk, { kps: 20 });
    await Code.save();
    check(STORE, F.want[STORE], 'retry');
    await Code.panel(true, { tall: true });
    skip('13:12');
    await stopServer('stop3');
    skip('13:13');
    await again('dotnet test Handy.Tests --filter TwoTerminals', Out('tTwo2'), { gap: 40 });
    Caption.fixed('合格：ハイボールと枝豆の両方が伝票に残る');
    Issue.ok(termRows(/Test summary/, 860, 6), '合格');
    await readHold(2200);
    Issue.hide();
    skip('13:15');
    await startServer('run4');

    skip('13:16');
    await Phone.show('r1a', { anim: 'fade' });
    await Win.switchTo('browser');
    await T2.show('r2a');
    Caption.set('もう一度：2 台で卓 3 を開き、端末 1 はハイボール、端末 2 は烏龍茶');
    await wait(2000);
    await tap('ハイボール', 'r1h1');
    await tap('ハイボール', 'r1cart');
    await tap('送信（キッチン・ドリンクへ）', 'r1sent');
    await Win.switchTo('browser');
    await T2.tap('烏龍茶', 'r2cart');
    await T2.tap('送信（キッチン・ドリンクへ）', 'r2retry');
    Caption.fixed(txt('r2retry', '.toast'));
    Issue.ok(() => T2.el('.toast'), '読み直して追加');
    await readHold(3400);
    Issue.hide();
    Caption.fixed('端末 2 の画面も、読み直した伝票（端末 1 のハイボールと、端末 2 の烏龍茶）');
    Issue.ok(() => T2.el('.ordered'), '両方');
    await readHold(3000);
    Issue.hide();
    await Phone.show('r1reload', { anim: 'fade' });
    await Phone.drag(380);
    Caption.fixed('端末 1 で開き直すと、ハイボールも烏龍茶も残っている');
    Issue.ok(PE('css:.ordered'), '両方');
    await readHold(3000);
    Issue.hide();
  });

  /* 6 — the MAUI app for Android, every test */
  scene('android', async () => {
    Caption.allDone();
    skip('13:30');
    await Win.switchTo('code');
    await Code.panel(false);
    for (const d of ['docs', 'Handy.Core', 'Handy.Shared', 'Handy.Tests', 'Handy.Web']) await collapse(d);
    await Code.openFile('Handy/MauiProgram.cs', { top: 0 });
    Caption.set('MAUI の端末は、同じ画面を店のサーバーの API（ApiHandyStore）でつなぐ');
    await hoverLine('builder.Services.AddSingleton(new HttpClient { BaseAddress = new Uri("http://10.0.2.2:4731/") });', { ax: 0.5, hold: 1300 });
    await hoverLine('builder.Services.AddSingleton<IHandyStore, ApiHandyStore>();', { ax: 0.45, hold: 1200 });
    await Code.openFile(API, { top: 0 });
    Caption.set('ApiHandyStore：同じ IHandyStore を HTTP で（送信は /api/send）');
    await hoverLine('await Post<SendResult>("api/send", new SendRequest(check, [.. cart], terminal));', { ax: 0.5, hold: 1300 });
    await Code.openFile('Handy/Handy.csproj', { top: 0 });
    Caption.set('この PC は Android だけビルド（iOS・Mac は Mac が必要）。店内 LAN の http を許可');
    await hoverLine('<TargetFrameworks>net10.0-android</TargetFrameworks>', { ax: 0.4, hold: 1300 });
    await Code.openFile('Handy/Platforms/Android/AndroidManifest.xml', { top: 0 });
    await hoverLine('android:usesCleartextTraffic="true"', { ax: 0.6, hold: 1100 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('13:32');
    await Term.run('dotnet test Handy.Tests', Out('tAll'), { gap: 30 });
    Caption.set(`テスト ${(plain('tAll').match(/total: (\d+)/) || [])[1]} 件すべて合格（xUnit・bUnit・2 台の端末）`);
    Issue.ok(termRows(/Test summary/, 860, 6), 'すべて合格');
    await readHold(2600);
    Issue.hide();
    skip('13:36');
    await Term.run('dotnet build Handy -f net10.0-android', Out('android1'), { gap: 20 });
    await termScroll(/error CS0104/);
    Caption.issue('ビルドエラー', 'Android 向けのビルド：MAUI にも MenuItem があり、名前がぶつかった');
    Issue.show(termRows(/error CS0(104|738)/, 860, 40), 'MenuItem');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(API, { top: 0 });
    Caption.set('using の別名で Handy.Core の MenuItem を使う');
    await typeAfter('using Handy.Core;', [F.typed.alias], { kps: 22 });
    await Code.save();
    check(API, F.want[API], 'alias');
    await hoverLine('using MenuItem = Handy.Core.MenuItem;', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('13:41');
    await again('dotnet build Handy -f net10.0-android', Out('android2'), { gap: 30 });
    Caption.fixed('Android 向けのビルドが通った。実機もエミュレーターもないので、動かしたのは Web アプリ');
    Issue.ok(termRows(/net10.0-android succeeded|Build succeeded/, 860, 8), 'ビルド成功');
    await readHold(3600);
    Issue.hide();
    await Phone.show('r1reload', { anim: 'fade' });
    Caption.set('卓・飲み放題の時間・伝票・割り勘を共通の画面で。2 台で同じ卓に送っても注文は消えない');
    await wait(8000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = F.tree;
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 220;
      Term.prompt = PS;
      Code.init(F.files, TREE);
      for (const p of Object.keys(Code.files)) if (/\.(cs|razor)$/.test(p)) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'オーダー端末 — localhost:4731（スマホの大きさ）', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#23272f', light: true }, nav: { bg: '#ffffff', light: false } });
      await Phone.preload(Object.keys(APP.pages).filter((k) => !/^(c2|r2)/.test(k)));
      Browser.addTab({ id: 't2', title: '卓 3 — 居酒屋みほん', url: 'localhost:4731/table/3?t=2', page: 'term2', fav: 'dev' });
      Browser.activate('t2');
      T2.mount();
      await T2.snap.preload(Object.keys(APP.pages).filter((k) => /^(c2|r2)/.test(k)));
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
