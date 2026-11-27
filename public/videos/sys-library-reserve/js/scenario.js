/*
 * Timeline: the reservations and loans of a public library (self-developed, fictional data) — the core of it, ~8 minutes:
 *   the rules and the models (Django + PostgreSQL = PGlite served as a database server) → returns go to the head of the
 *   title's queue (mistake 1: .first() with no order takes the 受付番号 order, and migrated reservations are not in
 *   予約日時 order; fixed with order_by) → the hold deadline (mistake 2: counted in calendar days; fixed with the pickup
 *   branch's open days from ClosedDay) and the daily job → returns at the same moment (mistake 3: three self-return
 *   machines → all three copies allocated to one reservation; fixed with @transaction.atomic + select_for_update) →
 *   through the screens: the Django admin's counter (arrival, an overdue patron refused, a held copy lent) and a
 *   patron's my page.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-library-reserve/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, inputType } = window.Lib;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const SRV = 'library/services.py', OPEN = 'library/opening.py';
  const VENV = '(.venv) PS C:\\dev\\library-reserve> ';
  const HOST = { staff: 'localhost:4710', patron: '127.0.0.1:4710' };
  const M = R.meta;

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '予約日時の順（受付番号の順ではない）': { r: 'yoyakunichijinojun(uketsukebangounojundehanai)', segs: ['予約', '日時の', '順', '（受付番号の', '順ではない）'] },
    'の翌日から数えて、開館日で': { r: 'noyokujitsukarakazoete,kaikanbide', segs: ['の', '翌日から', '数えて、', '開館日で'] },
    '日目（休館日は数えない）': { r: 'nichime(kyuukanbihakazoenai)', segs: ['日目', '（休館日は', '数えない）'] },
  };
  /** whole lines of Python typed (Enter keeps the indentation; the rest typed) */
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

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
  /** the terminal lines from the first one matching a to the next one matching b */
  const termRange = (a, b, w = 900) => () => {
    const ls = [...$('#vsTerm').children];
    const i = ls.findIndex((e) => a.test(e.textContent));
    if (i < 0) return null;
    let j = i + 1;
    while (j < ls.length - 1 && !b.test(ls[j].textContent)) j++;
    const r1 = screenRect(ls[i]), r2 = screenRect(ls[j]);
    return { left: r1.left, top: r1.top, width: w, height: r2.bottom - r1.top };
  };
  /** the terminal scrolled up (mouse wheel) so that the first line matching re sits near its top */
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  /** elements of an app page (from the first to the last match) */
  const inApp = (page, sel, pad = 4) => () => {
    const els = [...App.doc(page).querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (page, sel) => App.$(page, sel);
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: (o.hold || 1300) + 350 });
  }
  /** a new line typed after the line containing `needle` */
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 24 });
  }
  /** a new line typed right before the line containing `needle` (the caret at the end of the line above, Enter) */
  async function typeBefore(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line - 1);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line - 1] }), { kps: o.kps || 24 });
  }
  /** the lines from the one containing `from` to the one containing `to` selected, then typed over */
  async function retype(from, to, lines, o = {}) {
    const a = Code.find(from).line;
    const L = Code.files[Code.active].lines;
    let b = a;
    while (b < L.length && !L[b].includes(to)) b++;
    await Code.reveal(a, 500);
    await Code.selectLines(a, b);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** a folder of the explorer closed (click) */
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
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
  /** the tab navigates: the page captured at that step loaded (its own stylesheets) */
  async function go(page, key, o = {}) {
    Browser.nav(page, { url: HOST[page] + App.url(key), title: App.title(key), page, fav: 'dev' });
    Browser.loading(page, true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load(page, key);
    Browser.loading(page, false);
    await wait(o.after != null ? o.after : 450);
  }
  /** a click on a link / button of the app, then the page the app answered with */
  async function nav(page, sel, key, o = {}) {
    await clickUi(el(page, sel), { kind: 'hand', after: 80 });
    await go(page, key, o);
  }
  /** a select of the app set (its open list is not shown) */
  async function choose(page, sel, value) {
    const s = el(page, sel);
    await clickUi(s, { kind: 'hand', after: 160 });
    s.value = value;
    await wait(380);
  }
  const devLines = (key) => Out(key).filter((l) => l.trim() !== '');
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  /** the run with the double allocation: the reservation that got more than one copy, the head of the queue still waiting */
  const RACE1 = (() => {
    const count = {};
    for (const m of plain('race1').matchAll(/^(\d+) → 予約 #(\d+)/gm)) count[m[2]] = (count[m[2]] || 0) + 1;
    const dup = Object.keys(count).find((k) => count[k] > 1);
    return { dup, n: count[dup], waiting: ['2', '4', '5'].filter((r) => !count[r]) };   // #2・#4・#5: the first three by 予約日時
  })();
  const resOf = (key, barcode) => (plain(key).match(new RegExp(barcode + ' → 予約 #(\\d+)')) || [])[1];

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the models, the database */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：公共図書館の予約・貸出システム（Django ＋ PostgreSQL）。図書館・本・利用者はすべて架空');
    await hoverLine('みほん市立図書館（架空）', { ax: 0.35, hold: 1400 });
    await hoverLine('python manage.py runserver 4710', { ax: 0.35, hold: 1100 });
    await hoverLine('python manage.py daily', { ax: 0.35, hold: 1100 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('館は 3 つ。休館日は館ごと（中央館・北分館は月曜、駅前分館は木曜）。本はどの館でも返せる');
    await hoverLine('- 中央館・北分館・駅前分館', { hold: 1300 });
    await hoverLine('- 休館日は館ごと', { hold: 1300 });
    Caption.set('予約は書誌ごとの待ち行列。順番は予約日時の順（旧システムからの移行分は受付番号の順と違う）');
    await hoverLine('1. 予約は書誌（タイトル）ごとの待ち行列', { hold: 1400 });
    await hoverLine('旧システムから移行した予約は', { hold: 1300 });
    Caption.set('返却された本は先頭の予約へ：受取館なら取り置き、ほかの館なら回送。期限は受取館の開館日で 7 日目');
    await hoverLine('2. 返却された資料は、その書誌の', { hold: 1300 });
    await hoverLine('ほかの館で返却された', { hold: 1200 });
    await hoverLine('3. **取り置き期限**', { hold: 1500 });
    await hoverLine('4. 期限までに受け取られなかった', { hold: 1200 });
    Caption.set('同時に返却されても二重に割り当てない。延滞中の利用者には新しく貸出しない');
    await hoverLine('5. 返却が同時に重なっても', { hold: 1400 });
    await hoverLine('2. **延滞中の資料がある利用者には', { hold: 1300 });

    await Code.openFile('library/models.py', { top: 0 });
    Caption.set('モデル：館・休館日（館 × 日付）・書誌・資料（1 冊ごと）・利用者・貸出・予約');
    await hoverLine('class Branch(models.Model):', { hold: 900 });
    await hoverLine('class ClosedDay(models.Model):', { hold: 1100 });
    await hoverLine('class Copy(models.Model):', { hold: 1000 });
    await hoverLine('HELD = "held", "取り置き中"', { ax: 0.4, hold: 1000 });
    await hoverLine('class Reservation(models.Model):', { hold: 1100 });
    Caption.set('予約：受取館・予約日時・状態（順番待ち → 回送中 → 取り置き中 → 貸出済み／期限切れ）・取り置き期限');
    await hoverLine('reserved_at = models.DateTimeField("予約日時")', { ax: 0.4, hold: 1300 });
    await hoverLine('hold_until = models.DateField("取り置き期限"', { ax: 0.4, hold: 1100 });
    await hoverLine('name="one_hold_per_copy"', { ax: 0.45, hold: 1300 });
    await Code.openFile('library/management/commands/seed.py', { top: 0 });
    Caption.set('開発用データ：休館日は月曜（祝日なら次の平日）・館内整理日・年末年始から作る');
    await hoverLine('def closed_days(weekday: int', { ax: 0.4, hold: 1400 });
    await hoverLine('while moved in HOLIDAYS', { ax: 0.4, hold: 1200 });
    Caption.set('『星降る町の時計師』の予約 6 件は旧システムからの移行分：受付番号（移行の順）と予約日時の順が違う');
    await hoverLine('QUEUE = [', { ax: 0.3, hold: 1200 });
    await hoverLine('("20010004", "10/20 10:10", "CEN")', { ax: 0.4, hold: 1300 });
    await hoverLine('("20010001", "10/12 09:30", "CEN")', { ax: 0.4, hold: 1300 });
    await collapse('library/management');
    await Code.openFile('config/settings.py', { top: 0 });
    Caption.set('DB は PostgreSQL。開発用は PGlite（WebAssembly の PostgreSQL）を pglite-server で起動し、psycopg 3 で接続');
    await hoverLine('"ENGINE": "django.db.backends.postgresql"', { ax: 0.4, hold: 1500 });
    await hoverLine('"PORT": os.environ.get("DB_PORT", "4711")', { ax: 0.4, hold: 1000 });
    Caption.set('pglite-server はデータベース名を区別しないので、テストはメモリ上の別の PGlite（4712 番）で動かす');
    await hoverLine('TEST_RUNNER = ', { ax: 0.35, hold: 1400 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    skip('10:24');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(600);
    await TT.add('powershell', VENV);
    skip('10:26');
    Caption.set('別のターミナル（仮想環境 .venv）：モデルからマイグレーションを作って、テーブルと開発用データ');
    await Term.run('python manage.py makemigrations library', Out('makemig'), { gap: 80 });
    Code.addFile(F.migrationPath, F.migration, { indent: '    ' });
    await wait(500);
    await Code.panel(false);
    await Code.openFile(F.migrationPath, { top: 0 });
    Caption.set('makemigrations が書き出したマイグレーション（テーブル・制約）');
    await hoverLine('name="Reservation"', { ax: 0.35, hold: 1300 });
    const c = Code.find('name="one_hold_per_copy"');
    if (c) await hoverLine('name="one_hold_per_copy"', { ax: 0.45, hold: 1200 });
    await Code.panel(true);
    skip('10:27');
    await Term.run('python manage.py migrate', Out('migrate'), { gap: 45 });
    Issue.ok(termRows(/Applying library\.0001_initial/, 900, 6), 'テーブルを作成');
    await readHold(1600);
    Issue.hide();
    await Term.run('python manage.py seed', Out('seed1'), { gap: 140 });
    Issue.ok(termRows(/開発用データ|館 3/), '館 3・書誌 4・予約 9');
    await readHold(3200);
    Issue.hide();
  });

  /* 2 — returns: the head of the queue (mistake 1: by 受付番号) */
  scene('queue', async () => {
    Caption.step(2);
    skip('10:40');
    await Code.panel(false);
    await collapse('library/migrations');
    await Code.openFile(SRV, { top: 0 });
    Caption.set('返却の中心：返ってきた本を、その書誌の予約の先頭に割り当てる（受取館が違えば回送）');
    await hoverLine('def return_copy(', { ax: 0.35, hold: 1300 });
    await hoverLine('Loan.objects.filter(copy=copy, returned_on=None)', { ax: 0.45, hold: 1100 });
    await hoverLine('def allocate(', { ax: 0.35, hold: 1100 });
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(F.typed.allocate), { kps: 22 });
    await Code.save();
    check(SRV, F.want[SRV][0], 'allocate');
    Caption.set('予約がなければ所蔵館へ（ほかの館で返却されたら回送）');
    await hoverLine('if res is None:', { ax: 0.3, hold: 1300 });
    Caption.set('受取館で返却 → その館で取り置き（期限は hold_deadline）。違う館 → 受取館へ回送');
    await hoverLine('if res.pickup_id == at.id:', { ax: 0.35, hold: 1300 });
    await hoverLine('res.status, res.hold_until = R.TRANSIT, None', { ax: 0.45, hold: 1200 });

    await Code.openFile('library/tests/test_returns.py', { top: 0 });
    Caption.set('テスト：予約日時がいちばん早い予約へ。移行データは受付番号（id）が先でも予約日時は後');
    await hoverLine('def test_first_in_queue_gets_copy', { ax: 0.35, hold: 1000 });
    await hoverLine('later = self.reserve(', { ax: 0.45, hold: 1400 });
    await hoverLine('first = self.reserve(', { ax: 0.45, hold: 1300 });
    await hoverLine('def test_other_branch_goes_to_transit', { ax: 0.35, hold: 1000 });
    await hoverLine('def test_no_reservation_goes_home', { ax: 0.35, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('10:52');
    await Term.run('python manage.py test library.tests.test_returns', Out('tReturns1'), { gap: 55 });
    Issue.show(termRows(/^FAILED/, 900, 8), '3 件中 1 件が失敗');
    await wait(1500);
    Issue.hide();
    Caption.issue('割り当ての順番', '10/12 の予約より先に、受付番号が小さい 10/20 の予約（#1）に割り当てた');
    Issue.show(termRange(/^FAIL: test_first_in_queue/, /AssertionError/), '受付番号の順で割り当て');
    await wait(3400);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(SRV);
    const q = Code.find('.first()').line;
    await Code.reveal(q, 400);
    Caption.set('原因：並び順のない .first() は id（受付番号）の順。予約日時の順に並べる');
    Issue.show(linesRect(q, q, 1000), '.first() だけ', { below: true });
    await wait(2600);
    Issue.hide();
    await retype('res = Reservation.objects.filter(', '.first()', F.typed.q1, { kps: 22 });
    await Code.save();
    check(SRV, F.want[SRV][1], 'q1');
    await hoverLine('.order_by("reserved_at", "id")', { ax: 0.45, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('10:57');
    await again('python manage.py test library.tests.test_returns', Out('tReturns2'), { gap: 55 });
    Caption.fixed('3 件とも合格：予約日時の順に割り当て、受取館が違えば回送、予約がなければ所蔵館へ');
    Issue.ok(termRows(/^Ran 3 tests|^OK$/, 900, 10), '合格');
    await readHold(3200);
    Issue.hide();
  });

  /* 3 — the hold deadline (mistake 2: calendar days) and the daily job */
  scene('holds', async () => {
    Caption.step(3);
    skip('11:10');
    await Code.panel(false);
    await Code.openFile('library/tests/base.py', { top: 0 });
    Caption.set('テストの休館日：中央館・北分館は月曜（23 日は祝日なので 24 日）、北分館は 6 日が館内整理日、駅前分館は木曜');
    await hoverLine('"CEN": [2, 9, 16, 24, 30]', { ax: 0.4, hold: 1300 });
    await hoverLine('"KIT": [2, 6, 9, 16, 24, 30]', { ax: 0.4, hold: 1200 });
    await hoverLine('"EKI": [5, 12, 19, 26]', { ax: 0.4, hold: 1000 });
    await Code.openFile('library/tests/test_holds.py', { top: 0 });
    Caption.set('取り置き期限：受取館の開館日で 7 日目。11/4 からなら中央館は 11/12（9 日は月曜で休館）');
    await hoverLine('CLOSED', { ax: 0.3, hold: 600 });
    await hoverLine('self.assertEqual(a.hold_until, date(2026, 11, 12)', { ax: 0.5, hold: 1500 });
    await hoverLine('self.assertEqual(b.hold_until, date(2026, 11, 13)', { ax: 0.5, hold: 1300 });
    Caption.set('回送の本は受取館に着いた日から。期限の当日はまだ受け取れて、翌朝に次の予約へ');
    await hoverLine('arrive(self.copies[0].barcode, self.eki', { ax: 0.45, hold: 1200 });
    await hoverLine('expire_holds(date(2026, 11, 12))', { ax: 0.4, hold: 1200 });
    await hoverLine('expire_holds(date(2026, 11, 13))', { ax: 0.4, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('11:12');
    await Term.run('python manage.py test library.tests.test_holds', Out('tHolds1'), { gap: 30 });
    Issue.show(termRows(/^FAILED/, 900, 8), '3 件とも失敗');
    await wait(1500);
    Issue.hide();
    await termScroll(/^FAIL: test_hold_counts_open_days/);
    Caption.issue('取り置き期限', '期限が 11/11（暦で 7 日後）：休館日も数えていた');
    Issue.show(termRange(/^FAIL: test_hold_counts_open_days/, /AssertionError/), '11/11 ≠ 11/12');
    await wait(3200);
    Issue.hide();
    await termScroll(/^FAIL: test_expired_hold_goes_to_next/);
    Caption.issue('取り置き期限', '期限の当日（11/12）の朝に、もう期限切れにしてしまう');
    Issue.show(termRange(/^FAIL: test_expired_hold_goes_to_next/, /AssertionError/), '当日に期限切れ');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await collapse('library/tests');
    await Code.openFile(SRV);
    const h = Code.find(F.typed.holdBad).line;
    await Code.reveal(h, 400);
    Caption.set('原因：取り置き期限を暦の日数（7 日後）で計算していた');
    Issue.show(linesRect(h, h, 900), '暦の 7 日後', { below: true });
    await wait(2400);
    Issue.hide();
    await Code.openFile(OPEN, { top: 0 });
    Caption.set('開館日の計算：その館の休館日（ClosedDay）を除いて、翌日から数える');
    await hoverLine('def closed_days(', { ax: 0.35, hold: 1100 });
    await hoverLine('def next_open_day(', { ax: 0.35, hold: 1000 });
    const last = Code.files[OPEN].lines.length - 2;
    await Code.reveal(last, 400);
    await Code.newLineAfter(last);
    await Code.type(code(F.typed.addOpenDays, { after: Code.files[OPEN].lines[last] }), { kps: 20 });
    await Code.save();
    check(OPEN, F.want[OPEN], 'addOpenDays');
    await Code.openFile(SRV);
    Caption.set('取り置き期限は、受取館の開館日で数える');
    await Code.overwrite(F.typed.holdBad.replace('return ', ''), 'add_open_days(branch, start, HOLD_DAYS)', { kps: 20 });
    await Code.overwrite('import next_open_day', 'import add_open_days, next_open_day', { kps: 20 });
    await Code.save();
    check(SRV, F.want[SRV][2], 'openDays');
    await Code.panel(true, { tall: true });
    skip('11:21');
    await again('python manage.py test library.tests.test_holds', Out('tHolds2'), { gap: 55 });
    Caption.fixed('3 件とも合格：中央館 11/12・北分館 11/13、着いた日から、期限の翌朝に次の予約へ');
    Issue.ok(termRows(/^Ran 3 tests|^OK$/, 900, 10), '合格');
    await readHold(3200);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile('library/management/commands/daily.py', { top: 0 });
    Caption.set('日次処理（毎朝、開館前）：期限を過ぎた取り置きを期限切れにして、次の予約へ。延滞の数も');
    await hoverLine('expired = expire_holds(today)', { ax: 0.4, hold: 1400 });
    await hoverLine('late = Loan.objects.filter(', { ax: 0.4, hold: 1100 });
    await Code.panel(true);
    skip('11:24');
    await Term.run('python manage.py daily', Out('daily1'), { gap: 160 });
    Caption.set('きょう 11/4：期限 11/3 の取り置きが期限切れ → 次の予約（受取館は北分館）へ回送');
    Issue.ok(termRows(/期限切れ|北分館へ回送/, 900, 8), '次の予約へ');
    await readHold(3600);
    Issue.hide();
    await collapse('library/management');
  });

  /* 4 — returns at the same moment (mistake 3: one reservation got all three copies) */
  scene('race', async () => {
    Caption.step(4);
    skip('11:40');
    await Code.panel(false);
    await Code.openFile('library/views.py', { top: 0 });
    Caption.set('自動返却機（館の端末）は API で返却を送る（端末のトークンで確かめる）。中央館には 3 台');
    await hoverLine('def api_return(request):', { ax: 0.35, hold: 1300 });
    await hoverLine('copy, res = return_copy(body["barcode"]', { ax: 0.45, hold: 1200 });
    await Code.openFile('scripts/race_returns.py', { top: 0 });
    Caption.set('同じ本の 3 冊を、3 台から同時に返却する（開発サーバーへ本物の HTTP リクエストを同時に）');
    await hoverLine('BARCODES = [', { ax: 0.35, hold: 1200 });
    await hoverLine('start.wait()', { ax: 0.35, hold: 1500 });
    await hoverLine('twice = [', { ax: 0.35, hold: 1000 });
    await Code.panel(true, { tall: true });
    await TT.add('dev', VENV);
    skip('11:43');
    await Term.run('python manage.py runserver 4710', [], { noPrompt: true });
    TT.serving(true);
    await Term.out(Out('dev1'), { gap: 55 });
    Caption.set('開発サーバー（4710 番）。リクエストはスレッドで並行に処理される');
    await readHold(2200);
    await TT.pick('powershell');
    skip('11:45');
    await Term.run('python scripts/race_returns.py', Out('race1'), { gap: 180 });
    TT.print('dev', devLines('devRace1'));
    Caption.issue('二重の割り当て', `${RACE1.n === 3 ? '3 冊とも' : RACE1.n + ' 冊が'}同じ予約 #${RACE1.dup} に割り当てられた：#${RACE1.waiting.join('・#')} の人は待ったまま`);
    Issue.show(termRows(/→ 予約 #|二重の割り当て/, 900, 8), `予約 #${RACE1.dup} に ${RACE1.n} 冊`);
    await wait(3200);
    Issue.hide();
    await TT.pick('dev');
    Caption.set('開発サーバーのログ：3 本の返却が同じ秒に届いている');
    Issue.show(termRows(/POST \/api\/returns/, 900, 8), '同時に 3 本');
    await wait(2400);
    Issue.hide();
    await TT.pick('powershell');

    skip('11:47');
    await Win.switchTo('browser');
    Caption.set('管理画面（職員の業務画面）で確かめる');
    await Browser.typeUrl(HOST.staff + '/admin/');
    await go('staff', 'login', { ms: 800 });
    await inputType(el('staff', '#id_username'), 'staff', { kps: 9 });
    await inputType(el('staff', '#id_password'), 'staff-dev-pass', { kps: 13 });
    await nav('staff', 'input[type="submit"]', 'index', { ms: 600 });
    TT.print('dev', devLines('devAdmin1'));
    await hoverUi(el('staff', '#content-main a[href="/admin/library/reservation/"]'), { hold: 600 });
    await nav('staff', '#content-main a[href="/admin/library/reservation/"]', 'resBug');
    Caption.set(`予約一覧：#${RACE1.dup} に記録された資料は 1 冊だけ。#${RACE1.waiting.join('・#')} は順番待ちのまま`);
    Issue.show(inApp('staff', '#result_list tbody tr:nth-child(-n+3)'), `#${RACE1.waiting.join('・#')} は順番待ち`);
    await wait(3200);
    Issue.hide();
    await nav('staff', '#nav-sidebar a[href="/admin/library/copy/"]', 'copiesBug');
    Caption.issue('二重の割り当て', `資料は 3 冊とも取り置き・回送になったのに、予約は ${4 - RACE1.n} 件：${RACE1.n - 1} 冊はどの予約にもつながっていない`);
    Issue.show(inApp('staff', '#result_list tbody tr:nth-child(-n+3)'), `3 冊に予約は ${4 - RACE1.n} 件`);
    await wait(3400);
    Issue.hide();

    skip('11:55');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(SRV);
    const a0 = Code.find('res = (').line;
    await Code.reveal(a0, 400);
    Caption.set('原因：複数の返却が同時に「先頭の予約」を読み、それぞれ同じ予約に書く（読んでから書くまでに割り込まれる）');
    Issue.show(linesRect(a0, a0 + 4, 1000), '同時に同じ先頭を読む', { below: true });
    await wait(3000);
    Issue.hide();
    const sv = Code.find('    res.save()').line;
    await Code.reveal(sv, 400);
    Issue.show(linesRect(sv - 1, sv, 900), 'それぞれ書く', { below: true });
    await wait(2200);
    Issue.hide();
    Caption.set('トランザクション（@transaction.atomic）と行ロック（select_for_update）：COMMIT まで、ほかの返却を待たせる');
    await typeBefore('from django.db.models import Q', ['from django.db import transaction'], { kps: 18 });
    for (const f of ['def return_copy(', 'def arrive(', 'def check_out(', 'def expire_holds(']) await typeBefore(f, ['@transaction.atomic'], { kps: 18 });
    await Code.overwrite('objects.filter(biblio_id', [{ direct: 'objects.select_for_update()' }, { key: 'Enter' }, { direct: '.filter(biblio_id' }], { kps: 18 });
    await Code.overwrite('objects.get(barcode=barcode)', 'objects.select_for_update().get(barcode=barcode)', { kps: 20 });
    await Code.save();
    check(SRV, F.want[SRV][3], 'lock');
    await hoverLine('Reservation.objects.select_for_update()', { ax: 0.4, hold: 1300 });

    await Code.panel(true, { tall: true });
    skip('12:02');
    await TT.pick('dev');
    TT.print('dev', devLines('devS3'));
    Issue.ok(termRows(/changed, reloading|Starting WSGI/, 900, 16), '自動で再起動');
    await readHold(2400);
    Issue.hide();
    await TT.pick('powershell');
    skip('12:04');
    Caption.set('開発用データを入れ直して、もう一度 3 台から同時に返却');
    await Term.run('python manage.py seed', Out('seed2'), { gap: 140 });
    skip('12:05');
    await Term.run('python scripts/race_returns.py', Out('race2'), { gap: 180 });
    TT.print('dev', devLines('devRace2'));
    await TT.pick('dev');
    Issue.ok(termRows(/POST \/api\/returns/, 900, 5), '同時に 3 本・すべて 200');
    await readHold(1400);
    Issue.hide();
    await TT.pick('powershell');
    Caption.fixed(`重複なし：#2 は中央館で取り置き、#${resOf('race2', M.toKit)} は北分館へ・もう 1 冊は駅前分館へ回送`);
    Issue.ok(termRows(/→ 予約 #|重複なし/, 900, 8), '3 件に 1 冊ずつ');
    await readHold(3600);
    Issue.hide();
    skip('12:07');
    await Code.panel(false);
    await Code.openFile('library/tests/test_race.py', { top: 0 });
    Caption.set('テストにも：スレッド 3 本・DB の接続 3 本で同時に返却して、3 件の予約に 1 冊ずつ');
    await hoverLine('start, errors = threading.Barrier(3), []', { ax: 0.45, hold: 1300 });
    await hoverLine('"3 件の予約に 1 冊ずつ"', { ax: 0.55, hold: 1100 });
    await Code.panel(true, { tall: true });
    await Term.run('python manage.py test library.tests.test_race', Out('tRace'), { gap: 55 });
    Issue.ok(termRows(/^Ran 1 test|^OK$/, 900, 10), '合格');
    await readHold(2600);
    Issue.hide();
    await collapse('library/tests');
  });

  /* 5 — through the screens: the counter, the title's queue and a patron's my page */
  scene('final', async () => {
    Caption.allDone();
    skip('12:18');
    await Code.panel(false);
    await Code.openFile('library/admin.py', { top: 0 });
    Caption.set('職員の業務画面は Django の管理画面：一覧（list_display・絞り込み）と、カウンターの画面を足しただけ');
    await hoverLine('class ReservationAdmin(admin.ModelAdmin):', { ax: 0.35, hold: 1100 });
    await hoverLine('def counter(self, request):', { ax: 0.35, hold: 1200 });
    Caption.set('カウンター：回送の本が宛先の館に着いたら「到着」、それ以外は「返却」。貸出は延滞・上限・取り置きを確認');
    await hoverLine('if copy.status == Copy.Status.TRANSIT and copy.to_branch_id == at.id:', { ax: 0.5, hold: 1500 });
    await hoverLine('loan = check_out(card, barcode, at, today)', { ax: 0.45, hold: 1200 });
    skip('12:20');
    await Win.switchTo('browser');
    await nav('staff', '#nav-sidebar a[href="/admin/library/reservation/"]', 'resFixed');
    Caption.set('予約一覧：#2 は中央館で取り置き（期限 11/12）、ほかの 2 件は受取館へ回送中');
    Issue.ok(inApp('staff', '#result_list tbody tr:nth-child(-n+3)'), '1 件に 1 冊');
    await readHold(3600);
    Issue.hide();
    await nav('staff', '#user-tools a[href="/admin/library/copy/counter/"]', 'counter0');
    TT.print('dev', devLines('devFinal1'));
    Caption.set('カウンター（北分館）：回送されてきた本の資料番号を読み取る');
    await choose('staff', '#branch', 'KIT');
    await inputType(el('staff', '#barcode'), M.toKit, { kps: 9 });
    await nav('staff', 'input[name="return"]', 'counterArrive', { ms: 500 });
    Caption.fixed('北分館に到着 → 取り置き開始。期限 11/13（6 日の館内整理日と 9 日の休館を数えない）');
    Issue.ok(inApp('staff', '.messagelist li'), '到着・取り置き');
    await readHold(3600);
    Issue.hide();

    skip('12:24');
    Caption.set('中央館の窓口：延滞中の本がある利用者が、新しく借りようとすると…');
    await choose('staff', '#branch', 'CEN');
    await inputType(el('staff', '#barcode'), '1000401', { kps: 9 });
    await inputType(el('staff', '#card'), '20010003', { kps: 9 });
    await nav('staff', 'input[name="lend"]', 'counterRefused', { ms: 500 });
    Caption.fixed('延滞中の資料があるため貸出できない（返却期限 10/28 の本を返していない）');
    Issue.ok(inApp('staff', '.messagelist li'), '貸出できない');
    await readHold(3400);
    Issue.hide();
    Caption.set('予約 #2 の人が来館：取り置きの本を貸出');
    await inputType(el('staff', '#barcode'), M.held, { kps: 9 });
    await inputType(el('staff', '#card'), '20010001', { kps: 9 });
    await nav('staff', 'input[name="lend"]', 'counterLent', { ms: 500 });
    Caption.fixed('貸出：返却期限は 14 日後の 11/18（休館日なら次の開館日）');
    Issue.ok(inApp('staff', '.messagelist li'), '貸出');
    await readHold(3200);
    Issue.hide();

    skip('12:26');
    await nav('staff', '#nav-sidebar a[href="/admin/library/biblio/"]', 'biblios');
    Caption.set('書誌の一覧：所蔵の冊数と、順番待ちの人数');
    await hoverUi(el('staff', '#result_list tbody tr:first-child'), { ax: 0.5, hold: 1600 });
    await nav('staff', '#result_list tbody tr:first-child th a', 'biblio1');
    TT.print('dev', devLines('devBiblio'));
    await App.scroll('staff', 520, 1200);
    Caption.set('『星降る町の時計師』の待ち行列：予約日時の順（受付番号は #4・#5・#1・#3・#6 と前後する）');
    Issue.ok(inApp('staff', '#reservations-group tbody tr'), '予約日時の順');
    await readHold(4000);
    Issue.hide();

    skip('12:28');
    Caption.set('利用者（予約 #4 の人）のマイページ');
    await Browser.newTab('patron');
    Browser.tab('patron').onShow = () => App.fit('patron');
    await Browser.typeUrl(HOST.patron + '/mypage/');
    await go('patron', 'myLogin', { ms: 800 });
    await inputType(el('patron', '#id_username'), '20010002', { kps: 9 });
    await inputType(el('patron', '#id_password'), 'library-dev', { kps: 13 });
    await nav('patron', 'form.login button[type="submit"]', 'myPage', { ms: 600 });
    TT.print('dev', devLines('devFinal2'));
    Caption.set('取り置き中：11 月 13 日（金）までに北分館で受け取れる');
    Issue.ok(inApp('patron', 'section.box:first-of-type tbody tr:first-child'), 'ご用意できました');
    await readHold(3600);
    Issue.hide();
    Caption.set('もう 1 冊は順番待ちの 2 番目（前の人の取り置きが期限切れになると繰り上がる）');
    await hoverUi(el('patron', 'section.box:first-of-type tbody tr:last-child'), { ax: 0.6, hold: 2600 });

    skip('12:31');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('python manage.py test', Out('tAll'), { gap: 55 });
    Caption.set('テスト 12 件すべて合格：予約の順番・取り置き期限・貸出・同時の返却');
    Issue.ok(termRows(/^Ran 12 tests|^OK$/, 900, 10), '12 件とも合格');
    await readHold(3600);
    Issue.hide();
    Caption.set('予約の順番どおりに割り当て、開館日で取り置きを数え、同時の返却でも二重に割り当てない予約・貸出に');
    await wait(5500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 200;
      Term.prompt = VENV;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.py')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'staff', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('staff');
      Browser.tab('staff').onShow = () => App.fit('staff');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
