/*
 * Timeline: 賃貸管理の退去精算システム (self-developed, fictional data) — the core of it, ~8 minutes:
 *   the rules and the tables (Laravel 13, Eloquent, SQLite; PHP 8.4 in WebAssembly) → the daily rent of the move-out
 *   month with its Pest tests (mistake 1: the month's length taken from today, not from the move-out month) → the
 *   tenant's share of the restoration under the MLIT guideline (mistake 2: years lived cut to whole years) → the staff
 *   screens (Blade): a settlement, the inspection entered through the form, a case where the deposit is not enough
 *   (mistake 3: 返還額 shown as a negative number → 追加請求額) → the 精算書 PDF (dompdf, a Japanese font).
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js), every
 * screen of the app (js/site-snapshot.js) and the PDF in Chrome's viewer (js/pdf-view.js) —
 * tools/snapshots/sys-rent-settlement/. The tenants' names are blurred.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, PDFV, inputType, imeType } = window.Rent;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const RENT = 'app/Settlement/DailyRent.php', SHARE = 'app/Settlement/RestorationShare.php', RESULT = 'app/Settlement/Settlement.php';
  const BAL = 'resources/views/move-outs/_balance.blade.php', FTEST = 'tests/Feature/SettlementTest.php';
  const CALC = 'app/Settlement/SettlementCalculator.php';
  const HOST = '127.0.0.1:4700';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '日は数えない': { r: 'nichihakazoenai', segs: ['日は', '数えない'] },
    '耐用年数（年）': { r: 'taiyounensuu(nenn)', segs: ['耐用年数', '（年）'] },
    '経過年数（月にする）': { r: 'keikanensuu(tukinisuru)', segs: ['経過年数', '（月に', 'する）'] },
    '耐用年数の残りの月数': { r: 'taiyounensuunonokorinotukisuu', segs: ['耐用年数の', '残りの', '月数'] },
    '残存価値は': { r: 'zanzonkachiha', segs: ['残存価値は'] },
    '円まで': { r: 'enmade', segs: ['円まで'] },
    '経過月数（': { r: 'keikagessuu(', segs: ['経過月数', '（'] },
    'か月に満たない端数は切り上げ＝借主に有利な側）': { r: 'kagetunimitanaihasuuhakiriage=karinushiniyuurinagawa)', segs: ['か月に', '満たない', '端数は', '切り上げ', '＝', '借主に', '有利な', '側）'] },
    '返還額（敷金で足りないときは': { r: 'henkangaku(shikikindetarinaitokiha', segs: ['返還額', '（敷金で', '足りない', 'ときは'] },
    '）': { r: ')', segs: ['）'] },
    '追加請求額（敷金で足りない分）': { r: 'tsuikaseikyuugaku(shikikindetarinaibunn)', segs: ['追加請求額', '（敷金で', '足りない', '分）'] },
    '円': { r: 'enn', segs: ['円'] },
    '返還額': { r: 'henkangaku', segs: ['返還額'] },
    '敷金で足りないときは追加請求（返還額をマイナスにしない）': [
      { r: 'shikikindetarinaitokihatsuikaseikyuu', segs: ['敷金で', '足りない', 'ときは', '追加請求'] },
      { r: '(henkangakuwomainasunishinai)', segs: ['（返還額を', 'マイナスに', 'しない）'] },
    ],
    '追加請求額': { r: 'tsuikaseikyuugaku', segs: ['追加請求額'] },
  };
  /** what is typed into the app's inputs */
  const IN = {
    detail1: [{ r: 'shinshitsu', segs: ['寝室'] }, { direct: ' ' }, { r: 'higashimen', segs: ['東面'] }, { direct: ' ' }, { r: 'rakugaki', segs: ['落書き'] }],
    detail2: [{ r: 'reizoukonoura', segs: ['冷蔵庫の', '裏'] }, { direct: ' ' }, { r: 'denkiyake', segs: ['電気', 'ヤケ'] }],
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** the terminal lines whose text matches re (from the first to the last of the last `last` lines) */
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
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
  /** elements of the app's page (from the first to the last match) */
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
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle, o.last ? { last: true } : undefined);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
  }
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
  /** the app's page in the tab: navigated to (the captured page loaded) */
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
  /** a <select> of the app: clicked, the option picked (its open list is not shown) */
  async function pick(sel, value) {
    const s = el(sel);
    await clickUi(s, { kind: 'hand', after: 160 });
    s.value = value;
    await wait(380);
  }
  /** the server's lines of a step (js/runs.js), printed into the `serve` terminal up to the request of `path`
   *  (and the static files the browser fetched right after it); no path: the rest */
  const SV = {};
  const plainOf = (l) => l.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  function serveTo(key, path) {
    const L = Out(key), at = SV[key] || 0;
    let i = path ? L.findIndex((l, k) => k >= at && plainOf(l).includes(' ' + path + ' ')) : L.length - 1;
    if (i < 0) i = L.length - 1;
    while (i + 1 < L.length && /\.(css|ico|js|png|svg)\s/.test(plainOf(L[i + 1]))) i++;
    if (i >= at) TT.print('serve', L.slice(at, i + 1));
    SV[key] = i + 1;
  }
  /** PHP files: four spaces (PSR-12), as the editor shows them */
  function php4() { Object.values(Code.files).forEach((f) => { if (/\.php$/.test(f.path)) f.indent = '    '; }); }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：賃貸管理会社の退去精算（Laravel 13 + SQLite）。物件・入居者・金額はすべて架空');
    await hoverLine('賃貸管理会社（サンプル住宅管理）', { ax: 0.35, hold: 1300 });
    Caption.set('退去月の家賃は日割り（契約で「月の実日数」か「30 日」）。前払いの 1 か月分との差額を返す');
    await hoverLine('1 日から退去日まで', { hold: 1300 });
    await hoverLine('割る日数は契約で決める', { hold: 1400 });
    Caption.set('原状回復は国交省ガイドラインの考え方：故意・過失だけ借主の負担、耐用年数で減らし過ぎたら 1 円');
    await hoverLine('経年劣化・通常の使用による損耗は貸主の負担', { hold: 1200 });
    await hoverLine('耐用年数のある部位', { hold: 1300 });
    await hoverLine('耐用年数を過ぎたら残存価値 1 円', { hold: 1300 });
    Caption.set('敷金の精算：家賃は非課税、工事費は消費税 10%。敷金で足りなければ追加請求');
    await hoverLine('敷金 + 家賃の返金', { hold: 1300 });
    await hoverLine('住居の家賃・共益費は非課税', { hold: 1300 });

    await Code.openFile('database/migrations/2026_11_02_000001_create_rental_tables.php', { top: 0 });
    Caption.set('マイグレーション：物件・部屋・入居者・契約（家賃・共益費・敷金・日割りの方法）');
    await hoverLine("Schema::create('properties'", { hold: 800 });
    await hoverLine("Schema::create('rooms'", { hold: 700 });
    await Code.scrollTo(30, 700);
    await hoverLine("Schema::create('leases'", { hold: 900 });
    await hoverLine("$table->unsignedInteger('deposit');", { ax: 0.4, hold: 900 });
    await hoverLine("$table->string('proration')", { ax: 0.4, hold: 1300 });
    await Code.openFile('database/migrations/2026_11_02_000002_create_move_outs_tables.php', { top: 0 });
    Caption.set('退去と、立会いで決める原状回復の項目（部位・場所と状態・原因・工事費）');
    await hoverLine("Schema::create('move_outs'", { hold: 900 });
    await hoverLine("$table->string('cause');", { ax: 0.4, hold: 1500 });
    await hoverLine("$table->date('installed_on')", { ax: 0.4, hold: 1200 });
    await collapse('database');
    await collapse('docs');
    await Code.openFile('config/settlement.php', { top: 0 });
    Caption.set('部位ごとの耐用年数は設定ファイルに：クロス・クッションフロア 6 年、畳表・襖紙は考慮しない');
    await hoverLine("'wallpaper' =>", { ax: 0.45, hold: 1300 });
    await hoverLine("'tatami' =>", { ax: 0.45, hold: 1100 });
    await hoverLine("'tax_rate' => 10", { ax: 0.35, hold: 1100 });
    await collapse('config');
    await Code.openFile('app/Models/Lease.php', { top: 0 });
    Caption.set('Eloquent のモデル：契約は部屋・入居者・退去とつながり、1 か月分は家賃 + 共益費（非課税）');
    await hoverLine('public function moveOut(): HasOne', { ax: 0.4, hold: 1200 });
    await hoverLine('public function monthly(): int', { ax: 0.4, hold: 1500 });
    await Code.openFile('app/Models/RestorationItem.php', { top: 0 });
    await hoverLine("public const CAUSES = ['negligence' => '故意・過失'", { ax: 0.5, hold: 1600 });
    await collapse('app/Models');
    await Code.openFile('database/seeders/DatabaseSeeder.php', { top: 0 });
    Caption.set('開発用データ（架空）：3 年 10 か月の 203 号室・ペットの傷の 105 号室・今日立会いの 302 号室');
    await hoverLine('// 1. 3 年 10 か月', { hold: 1600 });
    await hoverLine('// 2. 6 年 7 か月', { hold: 1600 });
    await hoverLine('// 3. 今日の立会い', { hold: 1600 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    Caption.set('PHP はこの PC では WebAssembly 版（php-wasm）。ターミナルの php は php-wasm を呼ぶ');
    await Term.run('php -v', Out('phpv'), { gap: 60 });
    await readHold(2200);
    Caption.set('テーブルを作り、開発用データ（架空の 2 棟・3 件の退去）を入れる');
    await Term.run('php artisan migrate:fresh --seed', Out('migrate'), { gap: 90 });
    Issue.ok(termRows(/create_rental_tables|create_move_outs_tables|DatabaseSeeder/), 'テーブルと開発用データ');
    await readHold(3200);
    Issue.hide();
  });

  /* 2 — the daily rent (mistake 1: the month's length from today) */
  scene('rent', async () => {
    Caption.step(2);
    skip('10:44');
    await Code.panel(false);
    await collapse('database');
    await Code.openFile(RENT, { top: 0 });
    Caption.set('退去月の家賃の日割り：1 日から退去日まで（退去日を含む）。1 円未満は切り捨て');
    await hoverLine('public static function forMonth', { ax: 0.4, hold: 1300 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.rent), { kps: 22 });
    await Code.save();
    check(RENT, F.want[RENT][0], 'rent');
    await hoverLine('// 31 日は数えない', { ax: 0.5, hold: 1500 });
    await hoverLine('intdiv($lease->monthly() * $days, $base)', { ax: 0.5, hold: 1400 });

    await Code.openFile('tests/Unit/DailyRentTest.php', { top: 0 });
    Caption.set('Pest のテスト：30 日の月・2 月（28 日）・1 月 31 日、30 日で割る契約');
    await hoverLine("it('11 月 18 日退去", { hold: 900 });
    await hoverLine("it('2 月 14 日退去", { hold: 1100 });
    await hoverLine("it('1 月 31 日退去", { hold: 1100 });
    await hoverLine("it('30 日で割る契約：2 月 28 日", { hold: 900 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('php vendor/bin/pest tests/Unit/DailyRentTest.php', Out('rent1'), { gap: 40 });
    await termScroll(/FAIL\s+Tests/);
    Caption.issue('テスト失敗', '2 月 14 日退去と 1 月 31 日退去の 2 件が失敗');
    Issue.show(termRows(/⨯ it/, 900, 70), '2 件失敗');
    await wait(2200);
    Issue.hide();
    await termScroll(/'days' => 14/);
    Caption.issue('テスト失敗', '28 日の月を 30 で割って 39,200 円（正しくは 42,000 円）。1 月 31 日は 31/30 で家賃を超えた');
    Issue.show(termRows(/'base' => 28|'amount' => (42000|39200)/, 620, 70), '28 日の月を 30 で割った');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(RENT);
    Caption.set('原因：月の日数を「今日」（11 月＝30 日）から取っていた → 退去する月の日数に');
    const bl = Code.find(F.BASE_BAD).line;
    Issue.show(linesRect(bl, bl, 620), '今日の月の日数', { below: true });
    await wait(2600);
    Issue.hide();
    await Code.overwrite('now()->daysInMonth', '$moveOut->daysInMonth', { kps: 14 });
    await Code.save();
    check(RENT, F.want[RENT][1], 'rent-fix');
    Code.lineCls[bl] = 'good'; Code.render();
    await Code.panel(true, { tall: true });
    await again('php vendor/bin/pest tests/Unit/DailyRentTest.php', Out('rent2'), { gap: 40 });
    Caption.fixed('退去する月の実日数（28〜31 日）で割って、5 件とも合格');
    Issue.ok(termRows(/Tests:/, 900, 12), '5 件とも合格');
    await readHold(3000);
    Issue.hide();
    delete Code.lineCls[bl]; Code.render();
  });

  /* 3 — the tenant's share (mistake 2: years cut to whole years) */
  scene('share', async () => {
    Caption.step(3);
    skip('10:58');
    await Code.panel(false);
    await Code.openFile(SHARE, { top: 0 });
    Caption.set('原状回復の借主負担：経年劣化は 0 円、故意・過失は耐用年数で減らす、特約は合意した額');
    await hoverLine('経年劣化・通常損耗は貸主の負担', { ax: 0.4, hold: 1200 });
    await hoverLine('故意・過失は借主の負担', { ax: 0.4, hold: 1300 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.share), { kps: 20 });
    await Code.save();
    check(SHARE, F.want[SHARE][0], 'share');
    Caption.set('残りの月数 ÷ 耐用月数 を工事費に掛ける。耐用年数を過ぎても残存価値の 1 円');
    await hoverLine("'amount' => max(1, intdiv(", { ax: 0.5, hold: 1500 });

    await Code.openFile('tests/Unit/RestorationShareTest.php', { top: 0 });
    Caption.set('テスト：入居 3 年 9 か月と 21 日のクロス（46 か月）、6 年を過ぎたクロス、襖紙、特約');
    await hoverLine("it('経年劣化・通常損耗", { hold: 800 });
    await hoverLine("it('クロス：3 年 9 か月と 21 日", { hold: 1300 });
    await hoverLine("it('クロス：耐用年数の 6 年", { hold: 900 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('php vendor/bin/pest tests/Unit/RestorationShareTest.php', Out('share1'), { gap: 40 });
    await termScroll(/FAIL\s+Tests/);
    Issue.show(termRows(/⨯ it/, 900, 40), '1 件失敗');
    await wait(1800);
    Issue.hide();
    Caption.issue('テスト失敗', '46 か月のはずが 36 か月：3 年 9 か月を「3 年」に切り捨て → 借主の負担が多すぎる');
    Issue.show(termRows(/Failed asserting/, 760, 40), '経過が 36 か月');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(SHARE);
    Caption.set('原因：diffInYears を整数にして年で切り捨てていた → 月で数え、端数は借主に有利な切り上げ');
    const a = Code.find(F.MONTHS_BAD[0].trim()).line;
    Issue.show(linesRect(a, a + 1, 760), '年で切り捨て', { below: true });
    await wait(2600);
    Issue.hide();
    await selectWhole(a + 1);
    await Code.type(code(F.typed.months.slice(1)), { kps: 26 });
    await selectWhole(a);
    await Code.type(code(F.typed.months.slice(0, 1)), { kps: 22 });
    await Code.save();
    check(SHARE, F.want[SHARE][1], 'share-fix');
    await Code.panel(true, { tall: true });
    await again('php vendor/bin/pest tests/Unit/RestorationShareTest.php', Out('share2'), { gap: 40 });
    Caption.fixed('経過は 46 か月 → 残り 26/72 で 17,333 円。5 件とも合格');
    await termScroll(/✓ it クロス：3 年/);
    Issue.ok(termRows(/Tests:/, 900, 12), '5 件とも合格');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the staff screens, the inspection entered, a deposit that is not enough (mistake 3) */
  scene('screens', async () => {
    Caption.step(4);
    skip('11:08');
    await Code.panel(false);
    await collapse('tests');
    await Code.openFile(CALC, { top: 0 });
    Caption.set('敷金の精算：敷金 + 家賃の返金 − 借主負担 − 消費税（工事費だけ・1 円未満切り捨て）');
    await hoverLine('家賃は前払い', { ax: 0.4, hold: 1400 });
    const tc = Code.find('// TODO').line;
    await selectWhole(tc);
    await Code.type(code(F.typed.calc), { kps: 20 });
    await Code.save();
    check(CALC, F.want[CALC], 'calc');
    await hoverLine("$tax = intdiv($subtotal * config('settlement.tax_rate'), 100);", { ax: 0.5, hold: 1400 });
    await hoverLine('balance: $lease->deposit + $rentRefund - $subtotal - $tax', { ax: 0.5, hold: 1600 });
    await Code.openFile('tests/Feature/SettlementTest.php', { top: 0 });
    Caption.set('Feature テスト：203 号室の精算（日割りの返金 0 円・借主負担 50,333 円・消費税 5,033 円）');
    await hoverLine("it('敷金から差し引いて返還額を出す", { hold: 1300 });
    await hoverLine('->and($s->tax)->toBe(5033)', { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    Caption.set('全部のテスト（日割り・負担割合・敷金の精算）');
    await Term.run('php vendor/bin/pest', Out('all1'), { gap: 30 });
    Issue.ok(termRows(/Tests:/, 900, 12), '11 件すべて合格');
    await readHold(2800);
    Issue.hide();

    skip('11:16');
    await Code.panel(false);
    await collapse('tests');
    await Code.openFile('resources/views/move-outs/show.blade.php', { top: 0 });
    Caption.set('管理画面（Blade）：部位ごとの行に、経過の月数・残りの割合・借主負担を出す');
    await hoverLine('@forelse ($s->lines as $l)', { ax: 0.4, hold: 1200 });
    await hoverLine("{{ $l['months'] }} か月 / {{ $l['life'] }} 年", { ax: 0.5, hold: 1500 });
    await hoverLine('<form class="add" method="post"', { ax: 0.4, hold: 1200 });
    await collapse('resources');
    await Code.openFile('routes/web.php', { top: 0 });
    Caption.set('ルート：退去一覧・精算の画面・立会いの項目の追加・精算書 PDF');
    await hoverLine("Route::post('/move-outs/{moveOut}/items'", { ax: 0.5, hold: 1500 });
    await collapse('routes');
    await Code.openFile('app/Http/Controllers/MoveOutController.php', { top: 0 });
    Caption.set('項目の追加：部位と原因は設定の中から、工事費は 0 以上の整数（バリデーション）');
    await hoverLine("'part' => ['required', Rule::in(", { ax: 0.5, hold: 1400 });
    await hoverLine("'cost' => ['required', 'integer', 'min:0'],", { ax: 0.5, hold: 1400 });
    await collapse('app');

    await Code.panel(true);
    await TT.add('serve');
    await Term.run('php artisan serve --port=4700', Out('serve0'), { noPrompt: true, gap: 60 });
    TT.serving(true);
    await wait(500);
    skip('11:20');
    await Win.switchTo('browser');
    Caption.set('管理画面（Blade）：退去の一覧。入居者の名前はぼかしています');
    await Browser.typeUrl(`${HOST}/move-outs`);
    await go('list', `${HOST}/move-outs`, { ms: 900 });
    serveTo('serve1', '/move-outs');
    await hoverUi(el('tr[data-id="1"]'), { ax: 0.3, hold: 900 });
    await link('tr[data-id="1"] a.go', 'mo1', `${HOST}/move-outs/1`);
    serveTo('serve1');
    Caption.set('203 号室：クロスのヤニは故意・過失 → 46 か月 / 6 年で残り 36.1%、17,333 円');
    Issue.ok(inApp('.items tbody tr:first-child'), '17,333 円（残り 36.1%）');
    await readHold(3200);
    Issue.hide();
    Caption.set('台所の床の日焼けは経年劣化（0 円）、クリーニングは特約。敷金から差し引いて返還額 80,634 円');
    await hoverUi(el('.items tbody tr:nth-child(2)'), { ax: 0.4, hold: 1300 });
    await hoverUi(el('.items tbody tr:nth-child(3)'), { ax: 0.4, hold: 1300 });
    Issue.ok(inApp('.calc tr'), '返還額 80,634 円');
    await readHold(3400);
    Issue.hide();

    // today's inspection: 302 号室
    skip('11:31');
    Caption.set('今日立会いをした 302 号室に、原状回復の項目を入力する');
    await link('.crumb a', 'list2', `${HOST}/move-outs`, { after: 300 });
    serveTo('serve2', '/move-outs');
    await link('tr[data-id="3"] a.go', 'mo3', `${HOST}/move-outs/3`);
    serveTo('serve2', '/move-outs/3');
    await pick('#part', 'wallpaper');
    await imeType(el('#detail'), IN.detail1, { kps: 12 });
    await pick('#cause', 'negligence');
    await inputType(el('#cost'), '36000', { kps: 9 });
    await wait(300);
    await link('#add', 'mo3b', `${HOST}/move-outs/3`, { ms: 700 });
    serveTo('serve2', '/move-outs/3/items');
    serveTo('serve2', '/move-outs/3');
    Caption.set('寝室の落書き：入居 2024/08/01 から 28 か月 → 残り 44/72 で 22,000 円');
    Issue.ok(inApp('.items tbody tr:nth-child(2)'), '22,000 円');
    await readHold(3000);
    Issue.hide();
    await pick('#part', 'wallpaper');
    await imeType(el('#detail'), IN.detail2, { kps: 12 });
    await pick('#cause', 'wear');
    await inputType(el('#cost'), '18000', { kps: 9 });
    await wait(300);
    await link('#add', 'mo3d', `${HOST}/move-outs/3`, { ms: 700 });
    serveTo('serve2');
    Caption.set('冷蔵庫の裏の電気ヤケは通常損耗 → 貸主の負担。日割りの返金 84,000 円を足して返還額 181,400 円');
    Issue.ok(inApp('.calc tr'), '返還額 181,400 円');
    await readHold(3400);
    Issue.hide();

    // 105 号室: the deposit is not enough
    skip('11:42');
    Caption.set('105 号室（6 年 7 か月・ペットの傷）を開く');
    await link('.crumb a', 'list3', `${HOST}/move-outs`, { after: 300 });
    serveTo('serve3', '/move-outs');
    await hoverUi(el('tr[data-id="3"]'), { ax: 0.75, hold: 1500 });
    await link('tr[data-id="2"] a.go', 'mo2bug', `${HOST}/move-outs/2`);
    serveTo('serve3');
    await hoverUi(el('.items tbody tr:nth-child(2)'), { ax: 0.5, hold: 1300 });
    Caption.issue('マイナスの返還額', '敷金 54,000 円で足りないのに「返還額 -44,251 円」と出ている');
    Issue.show(inApp('.calc tr.total'), '返還額がマイナス');
    await wait(3000);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('app');
    await Code.openFile(RESULT, { top: 0 });
    Caption.set('結果に「返還額」と「追加請求額」を分けて持たせる（どちらかは 0）');
    await typeAfter('    ) {}', ['', ...F.typed.methods], { kps: 24 });
    await Code.save();
    check(RESULT, F.want[RESULT], 'methods');
    await Code.openFile(BAL, { top: 0 });
    Caption.set('画面と精算書で共通の行：足りないときは「追加請求額」として出す');
    await selectWhole(0);
    await Code.type(code(F.typed.balance), { kps: 26 });
    await Code.save();
    check(BAL, F.want[BAL], 'balance');
    await collapse('resources');
    await Code.openFile(FTEST, { top: 0 });
    Caption.set('テストにも追加：105 号室の画面に追加請求額 44,251 円が出て、マイナスは出ない');
    const last = Code.files[Code.active].lines.lastIndexOf('});');
    await Code.reveal(last, 500);
    await Code.newLineAfter(last);
    await Code.type(code(['', ...F.typed.test], { after: '});' }), { kps: 26 });
    await Code.save();
    check(FTEST, F.want[FTEST], 'test');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('php vendor/bin/pest', Out('all2'), { gap: 30 });
    Caption.fixed('12 件すべて合格');
    Issue.ok(termRows(/追加請求|Tests:/, 900, 20), '12 件すべて合格');
    await readHold(2800);
    Issue.hide();

    skip('11:58');
    await Win.switchTo('browser');
    await Keycap.show(['F5'], 500);
    await go('mo2fix', `${HOST}/move-outs/2`, { ms: 700 });
    serveTo('serve4');
    Caption.fixed('105 号室は「追加請求額 44,251 円」。襖紙・床の部分補修は経過年数を考慮せず、6 年を過ぎたクロスは 1 円');
    Issue.ok(inApp('.calc tr.total'), '追加請求額 44,251 円');
    await readHold(3400);
    Issue.hide();
    await hoverUi(el('.items tbody tr:nth-child(2) .life'), { ax: 0.4, hold: 1400 });
  });

  /* 5 — the 精算書 PDF */
  scene('pdf', async () => {
    Caption.step(5);
    skip('12:05');
    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('tests');
    await Code.openFile('app/Http/Controllers/MoveOutController.php', { top: 0 });
    Caption.set('精算書：Blade で HTML を作り、dompdf で A4 の PDF に。日本語フォントは使う文字だけを埋め込む');
    await hoverLine('public function pdf(MoveOut $moveOut)', { ax: 0.4, hold: 1200 });
    await hoverLine("'isFontSubsettingEnabled' => true", { ax: 0.45, hold: 1400 });
    await hoverLine("$pdf->setPaper('A4');", { ax: 0.4, hold: 1100 });
    await collapse('app');
    await Code.openFile('resources/views/move-outs/pdf.blade.php', { top: 0 });
    await hoverLine("@font-face { font-family: 'BIZ UDPGothic'; src:", { ax: 0.5, hold: 1500 });
    await hoverLine("@include('move-outs._balance')", { ax: 0.4, hold: 1200 });
    await Win.switchTo('browser');
    skip('12:06');
    await clickUi(el('#pdf'), { kind: 'hand', after: 80 });
    Browser.nav('app', { title: PDFV.data.title || 'seisan-C-2020-011.pdf', url: `${HOST}/move-outs/2/pdf`, page: 'pdf', fav: 'app' });
    Browser.loading('app', true);
    PDFV.show();
    await wait(900);
    Browser.loading('app', false);
    serveTo('serve5');
    Caption.set('敷金精算書（PDF・A4）：BIZ UDP ゴシック（SIL OFL）を埋め込み');
    await hoverUi(PDFV.spot('head'), { ax: 0.5, ay: 0.5, hold: 1400 });
    await hoverUi(PDFV.spot('lease'), { ax: 0.5, ay: 0.5, hold: 1500 });
    Issue.ok(() => screenRect(PDFV.spot('items')), '部位ごとの工事費とご負担');
    await readHold(3200);
    Issue.hide();
    Caption.set('敷金・家賃の返金（24/30 日分との差額）・ご負担・消費税（工事費だけ）');
    Issue.ok(() => screenRect(PDFV.spot('calc')), '敷金の精算');
    await readHold(3200);
    Issue.hide();
    if (PDFV.spot('total')) {
      Issue.ok(() => screenRect(PDFV.spot('total')), '追加請求額 44,251 円');
      await readHold(3000);
      Issue.hide();
    }
    await hoverUi(PDFV.spot('note'), { ax: 0.4, ay: 0.5, hold: 2400 });
    Caption.set('日割り家賃・ガイドラインの負担割合・非課税と課税を分けた敷金精算から、精算書 PDF まで');
    await wait(7000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(IN),
    async prepare() {
      Code.init(F.files, F.tree);
      php4();
      Code.show('docs/requirements.md', { top: 0 });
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
