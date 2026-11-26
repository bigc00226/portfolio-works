/*
 * Timeline: a salon chain's booking system (self-developed, fictional data) — the core of it, ~7.5 minutes:
 *   the booking rules and the tables (PostgreSQL = PGlite served as a database server) → the free-slot calculation
 *   with its unit test (mistake 1: a slot running past the end of the shift) and the busy times in SQL → the booking
 *   API (the slot checked again, customer + booking in one transaction) and the customer's booking screen → the staff
 *   screen (mistake 2: the times in UTC) → five customers booking the same slot at once (mistake 3: double-booked;
 *   fixed with an exclusion constraint, 23P01 → 409) → two customers on the same slot through the screens.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-salon-booking/. Customers' names and phone
 * numbers are blurred; the machine's network address in `next dev`'s output too.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi, Cursor } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, Json, TT, Out, inputType, imeType } = window.Salon;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '空き枠と同じ判定（シフト・休憩・ほかの予約）': [{ r: 'akiwakutoonajihantei', segs: ['空き枠と', '同じ', '判定'] }, { r: '(shifuto/kyuukei/hokanoyoyaku)', segs: ['（シフト・', '休憩・', 'ほかの', '予約）'] }],
    'お客様の登録と予約を': { r: 'okyakusamanotourokutoyoyakuwo', segs: ['お客様の', '登録と', '予約を'] },
    'つのトランザクションで': { r: 'tsunotoranzakushonde', segs: ['つの', 'トランザクションで'] },
    '時間が重なる予約は、排他制約（': [{ r: 'jikangakasanaruyoyakuha,', segs: ['時間が', '重なる', '予約は、'] }, { r: 'haitaseiyaku(', segs: ['排他', '制約（'] }],
    '）でデータベースが弾く': { r: ')dede-tabe-sugahajiku', segs: ['）で', 'データベースが', '弾く'] },
    '時間が重なる「確定」の予約を': { r: 'jikangakasanaru[kakutei]noyoyakuwo', segs: ['時間が', '重なる', '「確定」の', '予約を'] },
    'で拒否する': { r: 'dekyohisuru', segs: ['で', '拒否する'] },
    '日本時間の': { r: 'nihonjikannno', segs: ['日本時間の'] },
  };
  const NAME = {
    sasaki: [{ r: 'sasaki', segs: ['佐々木'] }, { direct: ' ' }, { r: 'haruka', segs: [{ c: ['春香', '遥', 'はるか'], p: 1 }] }],
    ito: [{ r: 'itou', segs: ['伊藤'] }, { direct: ' ' }, { r: 'aoi', segs: [{ c: ['葵', '蒼', '青い'], p: 1 }] }],
    mori: [{ r: 'mori', segs: ['森'] }, { direct: ' ' }, { r: 'sakura', raw: true }],
  };
  const code = (lines, o) => K.codeScript(lines, JA, o);

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** the terminal lines whose text matches re (from the first to the last) */
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  /** the terminal scrolled up (mouse wheel) so that the last line matching re sits near its top */
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[ls.length - 1].offsetTop - box.offsetTop - 44);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  /** elements of the app's page (from the first to the last match) */
  const inApp = (page, sel, pad = 4) => () => {
    const els = [...App.doc(page).querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (page, sel) => App.$(page, sel);
  async function selectWhole(line) { await Code.dragSelect(line, 0, Code.files[Code.active].lines[line].length); }
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) return;
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  /** new lines typed after the line containing `needle` (indentation like the editor) */
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
  }
  /** ↑ in the terminal: the last command again */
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
  /** a page of the app in a tab: the address typed, the captured page loaded */
  async function openApp(tab, page, url, key, o = {}) {
    if (o.newTab) await Browser.newTab(tab);
    await Browser.typeUrl(url);
    Browser.nav(tab, { url, title: App.title(key), page, fav: 'app' });
    Browser.tab(tab).onShow = () => App.fit(page);
    Browser.loading(tab, true);
    await App.load(page, key);
    Browser.loading(tab, false);
    await wait(o.after != null ? o.after : 500);
  }
  /** a click in the app, then the page as the app drew it after that click */
  async function step(page, sel, key, o = {}) {
    const t = el(page, sel);
    await clickUi(t, { kind: 'hand', after: 80 });
    if (o.ms) await wait(o.ms);
    App.swap(page, key);
    await wait(o.after != null ? o.after : 450);
  }
  /** the name and phone typed into the form (the captured page `key` is the form as it was after typing) */
  async function fillForm(page, key, name, phone) {
    App.swap(page, key);
    const n = el(page, '#name'), p = el(page, '#phone'), b = el(page, '#toConfirm');
    n.value = ''; p.value = ''; n.classList.remove('cust'); p.classList.remove('cust');
    if (b) b.disabled = true;
    await imeType(n, name, { pii: true, kps: 11 });
    await inputType(p, phone, { pii: true, kps: 13 });
    App.swap(page, key);
    await wait(300);
  }
  const devLines = (key, from = 0, to) => Out(key).slice(from, to).filter((l) => l !== '');
  const race1 = (R.race1.html.join('\n').replace(/<[^>]+>/g, '').match(/201（予約できた）: (\d+) 件/) || [])[1] || '2';

  const API = 'localhost:3000/api/availability?date=2026-11-05&menu=color&stylist=misaki';

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：美容室チェーンの Web 予約と予約台帳（Next.js + PostgreSQL）。データはすべて架空');
    await hoverLine('美容室チェーン向け', { ax: 0.4, hold: 1600 });
    await hoverLine('npm run db ', { ax: 0.35, hold: 1300 });
    await hoverLine('npm run dev', { ax: 0.35, hold: 1300 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('まず予約のルール：枠はシフトの中・休憩やほかの予約と重ならない・30 分ごと');
    await hoverLine('シフトの中', { hold: 1500 });
    await hoverLine('休憩・研修', { hold: 1200 });
    await hoverLine('ほかの確定済みの予約', { hold: 1400 });
    Caption.set('同じ時間に 2 人が同時に申し込んでも、確定するのは先の 1 件だけ。時刻はすべて日本時間');
    await hoverLine('確定するのは先の 1 件だけ', { hold: 1700 });
    await hoverLine('日本時間', { hold: 1200 });

    await Code.openFile('db/migrations/001_init.sql', { top: 0 });
    Caption.set('テーブル：スタイリスト・メニュー（所要時間）・シフト・休憩などのブロック・お客様・予約');
    await hoverLine('minutes int', { hold: 1300 });
    await hoverLine('CREATE TABLE shifts', { hold: 1100 });
    await hoverLine('CREATE TABLE blocks', { hold: 1100 });
    await Code.scrollTo(30, 900);
    Caption.set('予約の時刻はタイムゾーン付き（timestamptz）で持ち、取り消しは status で残す');
    await hoverLine('starts_at   timestamptz', { hold: 1500 });
    await hoverLine("status      text", { hold: 1500 });

    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('開発用データ：スタイリスト 3 人・メニュー 5 つ、11/2〜11/15 のシフト（火曜は定休日）と休憩、11/5 の予約');
    await hoverLine("generate_series(date '2026-11-02'", { ax: 0.4, hold: 1700 });
    await hoverLine('extract(isodow FROM d) <> 2', { ax: 0.35, hold: 1400 });
    await hoverLine("('misaki', time '13:00'", { ax: 0.35, hold: 1300 });
    await hoverLine("('misaki', 'cut',", { ax: 0.4, hold: 1500 });

    await Code.openFile('package.json', { top: 0 });
    Caption.set('開発用の PostgreSQL は PGlite（WebAssembly で動く PostgreSQL）を、データベースサーバーとして起動する');
    await hoverLine('"db": "pglite-server', { ax: 0.4, hold: 1700 });
    await hoverLine('"pg":', { hold: 1100 });
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(700);
    Caption.set('別のターミナルで、テーブルの作成（マイグレーション）と開発用のデータ');
    await TT.add('powershell');
    await Term.run('npm run db:reset', Out('dbReset'), { gap: 110 });
    TT.print('db', devLines('dbLog1'));
    Caption.set('PostgreSQL 19.0（PGlite）にテーブルと開発用データ（11/2〜11/15 のシフトと休憩、11/5 の予約 6 件）が入った');
    Issue.ok(termRows(/PostgreSQL 19|001_init|seed\.sql/), 'PostgreSQL 19.0（PGlite）');
    await readHold(2600);
    Issue.hide();
    await TT.pick('db');
    Caption.set('アプリやスクリプトは、普通の PostgreSQL と同じく接続（pg）で DB サーバーにつながる');
    Issue.ok(termRows(/Client connected/, 900, 3), 'Client connected');
    await readHold(2200);
    Issue.hide();
    await TT.pick('powershell');
  });

  /* 2 — the free slots (mistake 1: a slot running past the end of the shift) */
  scene('slots', async () => {
    Caption.step(2);
    skip('13:14');
    await Code.panel(false);
    await Code.openFile('lib/availability.ts', { top: 0 });
    Caption.set('空き枠：シフトの中を 30 分ごとに見て、休憩・ほかの予約と重ならない開始時刻を集める');
    await hoverLine('シフトの中に収まり', { ax: 0.4, hold: 1500 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.av), { kps: 17 });
    await Code.save();
    check('lib/availability.ts', F.want['lib/availability.ts'][0], 'availability');

    await Code.openFile('tests/availability.test.ts', { top: 0 });
    Caption.set('単体テスト：30 分ごと・休憩と重ならない・隣り合う予約は OK・シフトの終わりを越えない');
    await hoverLine("test('シフトの中で 30 分ごと", { hold: 900 });
    await hoverLine("test('休憩と重なる", { hold: 900 });
    await hoverLine("test('ほかの予約とぴったり", { hold: 900 });
    await hoverLine("test('シフトの終わりを越える", { hold: 1100 });
    await hoverLine("assert.equal(got.at(-1), '17:30')", { ax: 0.4, hold: 1500 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('npm test', Out('test1'), { gap: 45 });
    Caption.issue('テスト失敗', 'シフトの終わり（19:00）を越える 18:30 開始の枠が出ている（90 分なら 20:00 まで）');
    Issue.show(termRows(/actual: '18:30'|expected: '17:30'/), "'18:30' !== '17:30'");
    await wait(2800);
    Issue.hide();
    await Code.openFile('lib/availability.ts');
    Caption.set('原因：開始時刻がシフト内かしか見ていない → 終わり（開始 + 所要時間）までシフトに収まるかで判定');
    const ll = Code.find(F.BAD_LOOP).line;
    Issue.show(linesRect(ll, ll, 640), '開始時刻しか見ていない', { below: true });
    await wait(2600);
    Issue.hide();
    await Code.overwrite(F.BAD_LOOP, F.OK_LOOP, { kps: 14 });
    await Code.save();
    check('lib/availability.ts', F.want['lib/availability.ts'][1], 'availability-fix');
    Code.lineCls[ll] = 'good'; Code.render();
    await again('npm test', Out('test2'), { gap: 45 });
    Caption.fixed('メニューの終わりまでシフトに収まる枠だけにして、4 件とも合格');
    Issue.ok(termRows(/ℹ pass 4|ℹ fail 0/), '4 件とも合格');
    await readHold(2200);
    Issue.hide();
    delete Code.lineCls[ll]; Code.render();

    // the busy times, in SQL
    await Code.panel(false);
    await Code.openFile('lib/schedule.ts', { top: 0 });
    Caption.set('埋まっている時間はデータベースから：その日の休憩と確定済みの予約を、日本時間の分にして取り出す');
    await hoverLine('const jstMinutes', { hold: 1300 });
    const t2 = Code.find('// TODO').line;
    await selectWhole(t2);
    await Code.type(code(F.typed.sched), { kps: 23 });
    await Code.save();
    check('lib/schedule.ts', F.want['lib/schedule.ts'], 'schedule');
    await hoverLine('UNION ALL', { hold: 1300 });
    await hoverLine("status = 'confirmed'", { ax: 0.45, hold: 1300 });

    // the dev server, the API in the browser
    await Code.panel(true);
    await TT.add('dev');
    await Term.run('npm run dev', Out('dev1'), { noPrompt: true, gap: 70 });
    TT.serving(true);
    await wait(600);
    await Win.switchTo('browser');
    Caption.set('空き枠の API で確認：11/5（木）MISAKI のカラー（90 分）');
    await Browser.typeUrl(API);
    Browser.nav('api', { url: API, title: API, page: 'json', fav: 'dev' });
    Browser.loading('api', true);
    await wait(900);
    Json.show(R.api.body);
    Browser.loading('api', false);
    TT.print('dev', devLines('devApi'));
    await hoverUi('#cjPre', { ax: 0.42, ay: 0.3, hold: 900 });
    Caption.fixed('空き枠は 11:00・11:30・14:00・14:30・15:00（休憩 13〜14 時と予約を避け、19:00 を越える枠は出ない）');
    Issue.ok(() => { const r = screenRect($('#cjPre')); return { left: r.left - 4, top: r.top - 4, width: 760, height: 28 }; }, '実際の API の応答');
    await readHold(3200);
    Issue.hide();
    await Win.switchTo('code');
    Caption.set('開発サーバーのログ：GET /api/availability 200（初回はルートのコンパイル込み）');
    Issue.ok(termRows(/availability/, 900, 4), 'GET 200');
    await readHold(2200);
    Issue.hide();
  });

  /* 3 — the booking API and the customer's booking screen */
  scene('booking', async () => {
    Caption.step(3);
    skip('13:38');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('app/api/bookings/route.ts', { top: 0 });
    Caption.set('予約の API（POST /api/bookings）：届いた枠を空き枠と同じ判定でもう一度確かめてから登録する');
    await hoverLine('parseBooking(await req.json())', { hold: 1100 });
    const t3 = Code.find('// TODO').line;
    await selectWhole(t3);
    await Code.type(code(F.typed.route), { kps: 20 });
    await Code.save();
    check('app/api/bookings/route.ts', F.want['app/api/bookings/route.ts'][0], 'route');
    Caption.set('お客様と予約を 1 つのトランザクションで登録：途中で失敗したら両方取り消す');
    await hoverLine('const id = await transaction', { hold: 1400 });
    await Code.openFile('lib/db.ts', { top: 0 });
    await hoverLine("await c.query('BEGIN')", { hold: 1100 });
    await hoverLine("await c.query('ROLLBACK')", { hold: 1300 });
    Caption.set('顧客管理：お客様は電話番号で名寄せ（2 回目からは同じお客様に予約が付く）');
    await Code.openFile('lib/customers.ts', { top: 0 });
    await hoverLine('ON CONFLICT (phone)', { ax: 0.4, hold: 1800 });
    Caption.set('届いた値のチェック：日付・時刻の形式、メニュー・スタイリスト、お名前、電話番号');
    await Code.openFile('lib/validate.ts', { top: 0 });
    await hoverLine('if (!/^\\d{4}-\\d{2}-\\d{2}$/', { ax: 0.4, hold: 1300 });
    await hoverLine('if (!/^0\\d{1,4}', { ax: 0.4, hold: 1300 });

    await Win.switchTo('browser');
    Caption.set('お客様の Web 予約：メニュー → スタイリスト → 日時 → お客様情報');
    await openApp('book', 'book', 'localhost:3000/book', 'book0', { newTab: true });
    TT.print('dev', devLines('devBook', 0, 2));
    await hoverUi(el('book', '.bk-menu[data-id="cut"]'), { hold: 700 });
    await step('book', '.bk-menu[data-id="color"]', 'book1');
    await hoverUi(el('book', '.bk-stylist[data-id="misaki"] span'), { hold: 700 });
    await step('book', '.bk-stylist[data-id="misaki"]', 'book2');
    Caption.set('日にちは明日から 7 日間（火曜は定休日で選べない）');
    await hoverUi(el('book', '.bk-day[data-date="2026-11-03"]'), { hold: 1300 });
    await step('book', '.bk-day[data-date="2026-11-05"]', 'book3', { ms: 350 });
    TT.print('dev', devLines('devBook', 2, 3));
    Caption.set('空き枠は API と同じ 5 つ。15:00 を選んで、お名前と電話番号（お客様の情報はぼかし）');
    await hoverUi(el('book', '.bk-slots'), { ax: 0.3, hold: 1400 });
    await step('book', '.bk-slot[data-start="15:00"]', 'book4');
    await App.scrollTo('book', '#name', 420, 800);
    await fillForm('book', 'book5', NAME.sasaki, '090-0000-5678');
    await step('book', '#toConfirm', 'book6', { after: 600 });
    Caption.set('確認画面：日時・メニュー・スタイリスト・料金');
    await hoverUi(el('book', '.bk-sum'), { ax: 0.4, hold: 1900 });
    await step('book', '#submit', 'book7', { ms: 300, after: 500 });
    TT.print('dev', devLines('devBook', 3));
    Caption.set('予約できた：11/5（木）15:00〜16:30 カラー・MISAKI（API は 201）');
    Issue.ok(inApp('book', '.bk-done h1, .bk-done .bk-sum'), '予約を承りました');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the staff screen (mistake 2: the times in UTC) */
  scene('staff', async () => {
    Caption.step(4);
    skip('14:02');
    await Win.switchTo('code');
    await Code.openFile('app/staff/page.tsx', { top: 0 });
    Caption.set('スタッフ画面（予約台帳）：日ごとに、スタイリスト別のタイムライン（10:00〜20:00）と予約一覧');
    await hoverLine("WHERE b.status = 'confirmed'", { ax: 0.4, hold: 1400 });
    await hoverLine('const span = (r: Row)', { ax: 0.4, hold: 1400 });
    await Win.switchTo('browser');
    await openApp('staff', 'staff', 'localhost:3000/staff?date=2026-11-05', 'staffUtc', { newTab: true, after: 700 });
    TT.print('dev', devLines('devStaff1'));
    Caption.issue('時刻のずれ', '予約一覧の時刻が 01:00〜 になり、タイムラインにも予約が出ない（9 時間ずれている）');
    Issue.show(inApp('staff', '.sf-list td.t'), '01:00〜？');
    await hoverUi(el('staff', '.sf-list tbody tr td.t'), { hold: 1500 });
    await wait(1300);
    Issue.hide();
    await hoverUi(el('staff', '.sf-row[data-stylist="misaki"] .sf-track'), { ax: 0.45, hold: 1600 });

    await Win.switchTo('code');
    await Code.openFile('lib/time.ts', { top: 0 });
    Caption.set('原因：toISOString() は UTC（世界標準時）。日本時間の 10:00 は UTC では 01:00');
    Issue.show(linesRect(1, 1, 700), 'UTC のまま', { below: true });
    await wait(2600);
    Issue.hide();
    Caption.set('予約はタイムゾーン付きで保存しているので、表示のときに日本時間（Asia/Tokyo）にする');
    await Code.clickAt(0, 4);
    await Code.type([...[].concat(JA['日本時間の']), { direct: ' ' }], { kps: 14 });
    await typeAfter('/** 日本時間の "HH:mm" */', ["const fmt = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });"], { kps: 19 });
    await Code.overwrite('d.toISOString().slice(11, 16)', 'fmt.format(d)', { kps: 16 });
    await Code.save();
    check('lib/time.ts', F.want['lib/time.ts'], 'time');
    await hoverLine("timeZone: 'Asia/Tokyo'", { ax: 0.45, hold: 1500 });

    await Win.switchTo('browser');
    await Browser.reload(async () => { await wait(400); await App.load('staff', 'staff'); });
    TT.print('dev', devLines('devStaff2'));
    Caption.fixed('日本時間で表示するように直して、予約が 10:00〜 のタイムラインに並んだ（さきほど入れた 15:00 のカラーも）');
    Issue.ok(inApp('staff', '.sf-row[data-stylist="misaki"] .sf-track'), 'MISAKI の 11/5');
    await readHold(2600);
    Issue.hide();
    const bar = [...App.doc('staff').querySelectorAll('.sf-row[data-stylist="misaki"] .sf-bk')].find((b) => /15:00/.test(b.textContent));
    if (bar) await hoverUi(bar, { ax: 0.4, hold: 1500 });
    const mine = [...App.doc('staff').querySelectorAll('.sf-list tbody tr')].find((tr) => /15:00〜16:30/.test(tr.textContent));
    if (mine) await hoverUi(mine, { ax: 0.3, hold: 1700 });
  });

  /* 5 — five bookings of the same slot at once (mistake 3: double-booked) */
  scene('race', async () => {
    Caption.step(5);
    skip('14:21');
    await Win.switchTo('code');
    await Code.openFile('tests/booking-race.test.ts', { top: 0 });
    Caption.set('同時予約のテスト：同じ枠（11/6 AOI の 11:00）に 5 人分の予約を同時に送る → 確定は 1 件だけのはず');
    await hoverLine('Promise.all([1, 2, 3, 4, 5]', { ax: 0.45, hold: 1700 });
    await hoverLine('assert.equal(created.length, 1)', { hold: 1400 });
    await hoverLine('// テストで入った予約は取り消しておく', { ax: 0.3, hold: 1500 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('npm run test:race', Out('race1'), { gap: 50 });
    TT.print('dev', devLines('devRace1'));
    Issue.show(termRows(/actual: \d|expected: 1/, 900, 12), `${race1} !== 1`);
    await wait(1600);
    Issue.hide();
    await termScroll(/201（予約できた）/);
    Caption.issue('二重予約', `${race1 === '5' ? '同時に送った 5 件がすべて' : `同時に送った 5 件のうち ${race1} 件が`} 201：同じ 11:00 に ${race1} 件の予約が入った`);
    Issue.show(termRows(/201（予約できた）|409（先に予約あり）/), `${race1} 件とも確定`);
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await TT.pick('dev');
    Caption.set(`開発サーバーのログでも、POST /api/bookings が ${race1} 回とも 201（テストの後始末で取り消し：PATCH）`);
    Issue.show(termRows(/POST \/api\/bookings 201/, 900, 12), `201 × ${race1}`);
    await wait(2600);
    Issue.hide();
    await TT.pick('powershell');

    await Code.panel(false);
    await Code.openFile('app/api/bookings/route.ts');
    Caption.set('原因：どの申込みも「空き枠のチェック」を通ってから登録する → チェックと登録の間に、ほかの申込みが入り込む');
    const fl = Code.find('const free = await freeStarts').line;
    await Code.reveal(fl, 500);
    Issue.show(linesRect(fl, fl + 1, 820), 'ここは 5 件とも通る', { below: true });
    await wait(2800);
    Issue.hide();

    Caption.set('データベースで防ぐ：同じスタイリストで時間が重なる「確定」の予約を、排他制約（EXCLUDE USING gist）で拒否');
    await Code.newFile('db/migrations/002_no_double_booking.sql');
    await Code.type(code(F.typed.mig), { kps: 20 });
    await Code.save({ noStatus: true });
    check('db/migrations/002_no_double_booking.sql', F.want['db/migrations/002_no_double_booking.sql'], 'migration');
    Caption.set('同じ stylist_id で、時間の範囲（tstzrange）が重なる（&&）行は入れられない。取り消した予約は対象外');
    await hoverLine('EXCLUDE USING gist', { ax: 0.62, hold: 2000 });
    await hoverLine("WHERE (status = 'confirmed')", { ax: 0.3, hold: 1600 });

    Caption.set('API：重なって拒否されたとき（23P01）は 409 で「先に予約が入りました」を返す');
    await Code.openFile('app/api/bookings/route.ts');
    const tl = Code.find('return rows[0].id;').line + 1;
    await Code.reveal(tl, 500);
    await Code.dragSelect(tl, 3, 5);
    await Code.type([{ direct: F.typed.tail[1].trim().slice(1) }, ...code(F.typed.tail.slice(2, 7), { after: F.typed.tail[1] })], { kps: 20 });
    await Code.save();
    check('app/api/bookings/route.ts', F.want['app/api/bookings/route.ts'][1], 'route-fix');

    Caption.set('stylist_id（text）の「=」を排他制約で使うため、データベースサーバーで btree_gist 拡張を読み込む');
    await Code.openFile('package.json', { top: 0 });
    const pl = Code.find('--port=5432"');
    await Code.clickAt(pl.line, pl.col + '--port=5432'.length);
    await Code.type(F.GIST, { kps: 16 });
    await Code.save();
    check('package.json', F.want['package.json'], 'package');

    // the database server again, the migration, the test again
    await Code.panel(true, { tall: true });
    await TT.pick('db');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await again('npm run db', Out('db2'), { noPrompt: true, gap: 70 });
    TT.serving(true);
    Issue.ok(termRows(/Imported extension: btree_gist/), 'btree_gist を読み込んだ');
    await readHold(1800);
    Issue.hide();
    await TT.pick('powershell');
    await Term.run('npm run db:migrate', Out('migrate'), { gap: 110 });
    await Term.run('npm run test:race', Out('race2'), { gap: 50 });
    TT.print('dev', devLines('devRace2'));
    await termScroll(/201（予約できた）/);
    Caption.fixed('もう一度 5 人分を同時に送ると、確定は 1 件（201）だけ。ほかの 4 件は排他制約で拒否されて 409');
    Issue.ok(termRows(/✔ 同じ枠に|201（予約できた）|409（先に予約あり）/, 900, 16), '確定は 1 件だけ');
    await readHold(2600);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await TT.pick('dev');
    Caption.set('開発サーバーのログ：POST /api/bookings が 201 は 1 回、ほかは 409');
    Issue.ok(termRows(/POST \/api\/bookings (201|409)/, 900, 8), '201 × 1・409 × 4');
    await readHold(2200);
    Issue.hide();
  });

  /* 6 — two customers, the same slot, through the screens */
  scene('final', async () => {
    Caption.allDone();
    skip('14:52');
    await Code.panel(false);
    await Code.openFile('app/book/BookingForm.tsx', { top: 40 });
    Caption.set('予約画面の側：409 が返ったら、そのメッセージを出して確認画面から戻し、空き枠を読み直す');
    await hoverLine('setError(j.error', { ax: 0.4, hold: 1700 });
    await hoverLine('setReload((n) => n + 1)', { ax: 0.35, hold: 1500 });
    await Win.switchTo('browser');
    await Browser.clickTab('book');
    Caption.set('2 人のお客様で確認：B さんが 11/7（土）RYO のカットで 13:00 を選び、確認画面へ');
    await Browser.reload(async () => { await wait(300); await App.load('book', 'fB1'); });
    await hoverUi(el('book', '.bk-slots'), { ax: 0.3, hold: 900 });
    await step('book', '.bk-slot[data-start="13:00"]', 'fB2', { after: 200 });
    await App.scrollTo('book', '#name', 420, 700);
    await fillForm('book', 'fB2', NAME.ito, '090-0000-2468');
    await step('book', '#toConfirm', 'fB3', { after: 900 });

    Caption.set('その間に、A さんが別の端末で同じ 13:00 を予約');
    await Browser.newTab('book2');
    await Browser.typeUrl('localhost:3000/book');
    Browser.nav('book2', { url: 'localhost:3000/book', title: App.title('fA1'), page: 'book2', fav: 'app' });
    Browser.tab('book2').onShow = () => App.fit('book2');
    Browser.loading('book2', true);
    await App.load('book2', 'fA1');
    Browser.loading('book2', false);
    await wait(400);
    await step('book2', '.bk-slot[data-start="13:00"]', 'fA2', { after: 200 });
    await App.scrollTo('book2', '#name', 420, 700);
    await fillForm('book2', 'fA2', NAME.mori, '090-0000-1357');
    await step('book2', '#toConfirm', 'fA3', { after: 500 });
    await step('book2', '#submit', 'fA4', { ms: 250, after: 600 });
    Caption.set('A さんの予約が先に確定（13:00〜14:00）');
    await hoverUi(el('book2', '.bk-done h1'), { hold: 1300 });

    await Browser.clickTab('book');
    Caption.set('確認画面のままだった B さんが「予約する」を押すと…');
    await hoverUi(el('book', '#submit'), { hold: 900 });
    await step('book', '#submit', 'fB4', { ms: 300, after: 600 });
    Caption.fixed('409：「この時間は先に予約が入りました」と出て、空き枠が出し直された（13:00 と重なる 12:30 も消えた）');
    Issue.ok(inApp('book', '.bk-error'), '先に予約が入りました');
    await readHold(2800);
    Issue.hide();
    await hoverUi(el('book', '.bk-slots'), { ax: 0.25, hold: 1400 });
    Caption.set('B さんは 15:00 を選び直して予約（お名前・電話番号は入力したまま）');
    await step('book', '.bk-slot[data-start="15:00"]', 'fB5', { after: 300 });
    await App.scrollTo('book', '#toConfirm', 640, 700);
    await step('book', '#toConfirm', 'fB6', { after: 600 });
    await step('book', '#submit', 'fB7', { ms: 300, after: 900 });

    await Browser.clickTab('staff');
    await openApp('staff', 'staff', 'localhost:3000/staff?date=2026-11-07', 'staff07', { after: 600 });
    TT.print('dev', devLines('devFinal'));
    Caption.set('予約台帳（11/7）：RYO の 13:00 は A さん、15:00 は B さん。1 つの枠に予約は 1 件だけ');
    Issue.ok(inApp('staff', '.sf-row[data-stylist="ryo"] .sf-track'), 'RYO の 11/7');
    await readHold(2800);
    Issue.hide();
    await hoverUi(el('staff', '.sf-list tbody tr'), { ax: 0.3, hold: 1300 });
    await hoverUi(el('staff', '.sf-list tbody tr:last-child'), { ax: 0.3, hold: 1300 });
    Caption.set('空き枠の計算・予約のトランザクション・データベースの排他制約で、同じ枠に予約が重ならない予約システムに');
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(NAME),
    async prepare() {
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'api', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('api');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
