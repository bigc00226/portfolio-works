/*
 * Timeline: a ryokan's room inventory and rates, connected to booking sites (self-developed, fictional data) — the
 * core of it, ~8 minutes: the rules and the tables (FastAPI + SQLAlchemy + PostgreSQL = PGlite served as a database
 * server) → the rates (平日・休前日・特定日 × 人数・連泊割) → the webhooks: HMAC signature, all nights or none (mistakes 1
 * and 2: たびサンプル's stay_to is the last night, not the check-out day; みほんトラベル's check-in taken as a UTC date) → a
 * resent event delivered three times at once (mistake 3: two or three bookings from one reservation; fixed by claiming
 * the event id first with a unique constraint) → the outbox and the worker (a site answering 503, retried; a change sent
 * as a diff) → through the admin screen (Jinja2 + HTMX): a room taken out of sale, a cancellation.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-hotel-inventory/.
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
  const RATES = 'app/rates.py', BOOK = 'app/booking.py', CH = 'app/channels.py', HOOK = 'app/webhooks.py', MODELS = 'app/models.py';
  const VENV = '(.venv) PS C:\\dev\\hotel-inventory> ';
  const HOST = 'localhost:4713';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '：空きのない夜があります': { r: ':akinonaiyorugaarimasu', segs: ['：', '空きのない', '夜が', 'あります'] },
    '→': { r: 'migi', segs: ['→'] },
    '宿の日付（宿の時刻に直してから日付にする）': { r: 'yadonohiduke(yadonojikokuninaoshitekarahidukenisuru)', segs: ['宿の', '日付', '（宿の', '時刻に', '直してから', '日付に', 'する）'] },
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
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('admin').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('admin', sel);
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
  async function hole(path, lines, o = {}) {
    const todo = Code.find('# TODO').line;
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
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, o = {}) {
    Browser.nav('admin', { url: HOST + App.url(key), title: App.title(key), page: 'admin', fav: 'dev' });
    Browser.loading('admin', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('admin', key);
    Browser.loading('admin', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** an HTMX request of the page: the part the server answered with swapped in (the page as captured after it) */
  async function htmx(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    await wait(o.ms != null ? o.ms : 350);
    App.swap('admin', key);
    await wait(o.after != null ? o.after : 400);
  }
  const lines = (key) => Out(key).filter((l) => l.trim() !== '');
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const RACE1 = (() => {
    const m = plain('race1').match(/予約が (\d+) 件/);
    return { n: m ? Number(m[1]) : 2 };
  })();

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the tables, the database */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：旅館の客室在庫・料金の一元管理 API（FastAPI ＋ PostgreSQL）。旅館・予約サイト・お客様はすべて架空');
    await hoverLine('旅館みほん（架空）', { ax: 0.35, hold: 1300 });
    await hoverLine('uvicorn app.main:app --port 4713', { ax: 0.35, hold: 1000 });
    await hoverLine('python -m app.worker', { ax: 0.35, hold: 1000 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('在庫は客室タイプ × 宿泊日。予約は check_in の夜から check_out の前の夜まで、全泊か 0 泊か');
    await hoverLine('1. 在庫は **客室タイプ × 宿泊日**', { hold: 1200 });
    await hoverLine('2. 予約は **check_in の夜から check_out の前の夜まで**', { hold: 1200 });
    await hoverLine('3. **全泊か 0 泊か**', { hold: 1300 });
    await hoverLine('4. 変更は **差分だけ**', { hold: 1100 });
    Caption.set('予約サイト 2 つ（架空）は Webhook の形が違う。みほんトラベルは時刻つき、たびサンプルの stay_to は最終泊');
    await hoverLine('| 宿泊の期間 |', { ax: 0.4, hold: 1700 });
    Caption.set('署名（HMAC-SHA256）を確かめる。3 秒以内に応答がないと同じイベントが再送される → 1 回だけ処理');
    await hoverLine('1. Webhook は本文の **HMAC-SHA256**', { hold: 1300 });
    await hoverLine('2. `X-Event-Id` はイベントごとに一意', { hold: 1400 });
    Caption.set('在庫が変わった日は、全部の予約サイトへ残室数を送る（outbox に書いて、ワーカーが送る）');
    await hoverLine('3. 宿泊日は **宿の日付**', { hold: 1200 });
    await hoverLine('4. 在庫が変わった日は', { hold: 1400 });

    await Code.openFile('app/config.py', { top: 0 });
    Caption.set('連携する予約サイト（どちらも架空）：名前・署名の鍵（開発用の値）・残室を送る先。宿泊日は日本時間で数える');
    await hoverLine('"name": "みほんトラベル"', { ax: 0.4, hold: 1100 });
    await hoverLine('"name": "たびサンプル"', { ax: 0.4, hold: 900 });
    await hoverLine('HOTEL_TZ = ZoneInfo("Asia/Tokyo")', { ax: 0.4, hold: 1200 });
    await Code.openFile('app/seed.py', { top: 0 });
    Caption.set('客室タイプ 3 つ（和室 8 畳 6 室・和室 10 畳 4 室・露天風呂付き 2 室）と 1 人あたりの料金。在庫は 12/1〜1/31');
    await hoverLine('("WA8", "和室 8 畳", 3, 6,', { ax: 0.45, hold: 1300 });
    await hoverLine('("ROT", "露天風呂付き客室", 2, 2,', { ax: 0.45, hold: 1200 });
    await Code.openFile(MODELS, { top: 0 });
    Caption.set('テーブル：客室タイプ・在庫（客室タイプ × 日付、販売済みは室数まで）・予約・受け取ったイベント・outbox');
    await hoverLine('class Inventory(Base):', { hold: 900 });
    await hoverLine('CheckConstraint("sold >= 0 AND sold <= total"', { ax: 0.45, hold: 1300 });
    await hoverLine('class WebhookEvent(Base):', { hold: 1000 });
    await hoverLine('class Outbox(Base):', { hold: 1100 });
    await Code.openFile('app/db.py', { top: 0 });
    Caption.set('DB は PostgreSQL。開発用は PGlite（pglite-server）。接続を 1 つのセッションに流すので、名前つきのプリペアドステートメントは使わない');
    await hoverLine('connect_args={"prepare_threshold": None', { ax: 0.45, hold: 1600 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    skip('20:06');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(500);
    await TT.add('powershell', VENV);
    skip('20:07');
    Caption.set('別のターミナル（仮想環境 .venv）：テーブルを作り、客室タイプ・12 月〜1 月の在庫・予約（架空）を入れる');
    await Term.run('python scripts/db.py reset', Out('reset1'), { gap: 140 });
    await Code.panel(false);
    await Code.openFile('scripts/db.py', { top: 0 });
    Caption.set('開発用の予約 5 件（架空）：年末年始は露天風呂付き客室の 12/31 が満室');
    await hoverLine('BOOKINGS = [', { ax: 0.3, hold: 1000 });
    await hoverLine('("mihon", "MT-251188", "ROT"', { ax: 0.45, hold: 1300 });
    await Code.panel(true);
    Issue.ok(termRows(/テーブル：|開発用データ/), '在庫 186 件・予約 5 件');
    await readHold(3500);
    Issue.hide();
  });

  /* 2 — the rates */
  scene('rates', async () => {
    Caption.step(2);
    skip('20:15');
    await Code.panel(false);
    await Code.openFile(RATES, { top: 0 });
    Caption.set('料金：1 人あたりの料金（平日・休前日・特定日）× 人数。1 名利用は加算、3 名以上は割引、2 泊目から連泊割');
    await hoverLine('PEAK_DAYS = {', { ax: 0.4, hold: 1100 });
    await hoverLine('SINGLE_EXTRA = 5_500', { ax: 0.35, hold: 1000 });
    await hoverLine('def day_type(day: date)', { ax: 0.35, hold: 1200 });
    await hoverLine('if day.weekday() == 5 or day + timedelta(days=1) in HOLIDAYS:', { ax: 0.45, hold: 1300 });
    await hole(RATES, F.typed.rates, { kps: 15 });
    check(RATES, F.want[RATES], 'rates');
    Caption.set('泊まる夜は check_in から check_out の前の日まで。合計は夜ごとの料金の和（2 泊目から連泊割）');
    await hoverLine('def nights(check_in: date, check_out: date)', { ax: 0.4, hold: 1300 });
    await hoverLine('return sum(night_price(rt, d, adults, i + 1)', { ax: 0.45, hold: 1300 });
    await Code.openFile('tests/test_rates.py', { top: 0 });
    Caption.set('テスト（pytest）：平日 2 名・休前日（土曜と祝日の前日）・人数・連泊割・特定日');
    await hoverLine('def test_holiday_eve', { ax: 0.35, hold: 1000 });
    await hoverLine('assert day_type(date(2027, 1, 10)) == "holiday_eve"', { ax: 0.45, hold: 1100 });
    await hoverLine('def test_persons', { ax: 0.35, hold: 1000 });
    await hoverLine('def test_long_stay', { ax: 0.35, hold: 1000 });
    await hoverLine('== 33_000 + 30_800', { ax: 0.5, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('20:21');
    await Term.run('pytest tests/test_rates.py', Out('tRates'), { gap: 60 });
    Caption.set('料金のテスト 5 件とも合格');
    Issue.ok(termRows(/5 passed/, 900, 6), '5 件合格');
    await readHold(3500);
    Issue.hide();
  });

  /* 3 — the webhooks: signature, all nights or none (mistakes 1 and 2: the sites' date formats) */
  scene('hooks', async () => {
    Caption.step(3);
    skip('20:35');
    await Code.panel(false);
    await Code.openFile(BOOK, { top: 0 });
    Caption.set('在庫を押さえる：全部の夜を 1 本の条件つき UPDATE で（売り切れの夜があれば件数が足りない → 満室）');
    await hoverLine('def reserve(', { ax: 0.35, hold: 1100 });
    await hole(BOOK, F.typed.reserve, { kps: 15 });
    check(BOOK, F.want[BOOK], 'reserve');
    Caption.set('満室ならトランザクションごとロールバックするので、どの夜も減らない（全泊か 0 泊か）');
    await hoverLine('if n != len(days):', { ax: 0.35, hold: 1300 });
    await hoverLine('def enqueue(', { ax: 0.35, hold: 1100 });
    await Code.openFile(HOOK, { top: 0 });
    Caption.set('Webhook：本文の HMAC-SHA256 を確かめ（合わなければ 401）、サイトごとの形を共通の形にして予約を作る');
    await hoverLine('expected = hmac.new(SITES[site]["secret"]', { ax: 0.45, hold: 1300 });
    await hoverLine('def handle(db: Session, site: str', { ax: 0.4, hold: 1100 });
    await hoverLine('if not signed(site, body, signature):', { ax: 0.4, hold: 1100 });
    await hoverLine('stay = ADAPTERS[site](json.loads(body))', { ax: 0.45, hold: 1200 });
    Caption.set('満室なら 409、作れたら 201（予約番号・泊数・料金）。同じイベントの 2 通目は「処理済み」で 200');
    await hoverLine('except SoldOut as e:', { ax: 0.4, hold: 1200 });
    await Code.openFile(CH, { top: 0 });
    Caption.set('予約サイトごとの変換：みほんトラベル（時刻つき）・たびサンプル（stay_from〜stay_to）');
    await hoverLine('def from_mihon(p: dict)', { ax: 0.35, hold: 1100 });
    await hoverLine('def from_tabisample(p: dict)', { ax: 0.35, hold: 1100 });

    await Code.openFile('tests/test_webhooks.py', { top: 0 });
    Caption.set('テスト：署名がなければ 401・たびサンプルの最終泊・みほんトラベルの日付・再送は 1 回だけ');
    await hoverLine('def test_tabisample_last_night', { ax: 0.35, hold: 1200 });
    await hoverLine('def test_mihon_local_date', { ax: 0.35, hold: 1200 });
    await hoverLine('def test_resend_is_ignored', { ax: 0.35, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('20:48');
    await Term.run('pytest tests/test_webhooks.py', Out('tHooks1'), { gap: 35 });
    Issue.show(termRows(/2 failed/, 900, 6), '4 件中 2 件が失敗');
    await wait(1500);
    Issue.hide();
    await termScroll(/_ test_tabisample_last_night _/);
    Caption.issue('最終泊', 'たびサンプルの 12/30〜1/1 が 2 泊に：stay_to（最終泊）をチェックアウトの日として扱った');
    Issue.show(termRange(/_ test_tabisample_last_night _/, /^E /), '3 泊のはずが 2 泊');
    await wait(3000);
    Issue.hide();
    await termScroll(/_ test_mihon_local_date _/);
    Caption.issue('宿泊日のずれ', 'みほんトラベルの 12/24 の予約が 12/23 の在庫を減らした：日本時間の 0 時を UTC にしてから日付にした');
    Issue.show(termRange(/_ test_mihon_local_date _/, /^E /), '12/23 にずれた');
    await wait(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await Code.openFile(CH);
    Caption.set('たびサンプル：stay_to は最終泊なので、チェックアウトはその翌日');
    await wait(2000);
    Caption.hide(); // the line is at the bottom of the editor, under the caption bar
    await Code.overwrite('date.fromisoformat(p["stay_to"]),', 'date.fromisoformat(p["stay_to"]) + timedelta(days=1),', { kps: 16 });
    await Code.overwrite('from datetime import date, datetime, timezone', 'from datetime import date, datetime, timedelta, timezone', { kps: 16 });
    Caption.set('みほんトラベル：日付は宿の時刻（日本時間）に直してから取る。UTC にすると 0〜9 時が前の日になる');
    await retype('→ 日付（保存は UTC にそろえる）', 'astimezone(timezone.utc)', F.typed.localOk, { kps: 16 });
    await Code.overwrite('from datetime import date, datetime, timedelta, timezone', 'from datetime import date, datetime, timedelta', { kps: 16 });
    await typeAfter('from datetime import date, datetime, timedelta', ['', 'from .config import HOTEL_TZ'], { kps: 16 });
    await Code.save();
    check(CH, F.want[CH][1], 'channels');
    await hoverLine('return datetime.fromisoformat(value).astimezone(HOTEL_TZ).date()', { ax: 0.5, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('20:56');
    await again('pytest tests/test_webhooks.py', Out('tHooks2'), { gap: 60 });
    Caption.fixed('4 件とも合格：たびサンプルは 3 泊、みほんトラベルは 12/24 の夜から、署名と再送も');
    Issue.ok(termRows(/4 passed/, 900, 6), '4 件合格');
    await readHold(3500);
    Issue.hide();
  });

  /* 4 — a resent event delivered three times at once (mistake 3: one reservation booked more than once) */
  scene('resend', async () => {
    Caption.step(4);
    skip('21:10');
    await Code.panel(false);
    await Code.openFile('scripts/resend_race.py', { top: 0 });
    Caption.set('予約サイトは応答が遅いと同じイベントを送り直す：同じイベントを 3 通、同時に送ってみる（本物の HTTP リクエスト）');
    await hoverLine('start.wait()', { ax: 0.35, hold: 1500 });
    await Code.openFile('samples/mihon_new.json', { top: 0 });
    await hoverLine('"event_id": "mt-evt-90017"', { ax: 0.35, hold: 1100 });
    await Code.panel(true, { tall: true });
    await TT.add('dev', VENV);
    skip('21:12');
    await Term.run('uvicorn app.main:app --port 4713', [], { noPrompt: true });
    TT.serving(true);
    await Term.out(Out('dev1'), { gap: 60 });
    Caption.set('開発サーバー（uvicorn・4713 番）。Webhook の処理はスレッドで並行に動く');
    await readHold(2600);
    await TT.pick('powershell');
    skip('21:14');
    await Term.run('python scripts/resend_race.py samples/mihon_new.json', Out('race1'), { gap: 260 });
    TT.print('dev', lines('devRace1'));
    Caption.issue('二重予約', `同じイベント（同じ予約番号）から予約が ${RACE1.n} 件できた：在庫も ${RACE1.n} 室分減った`);
    Issue.show(termRows(/通目：|二重予約/, 900, 8), `予約が ${RACE1.n} 件`);
    await wait(3200);
    Issue.hide();
    await TT.pick('dev');
    Issue.show(termRows(/POST \/webhooks\/mihon/, 900, 8), 'どれも 201');
    await wait(2000);
    Issue.hide();

    skip('21:16');
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST + '/admin');
    await go('adminBug', { ms: 800 });
    Caption.set(`管理画面：予約番号 MT-260117 が ${RACE1.n} 行。和室 10 畳の 12/26・27 も ${RACE1.n} 室分減っている`);
    Issue.show(inApp('.list tbody tr:nth-child(-n+' + RACE1.n + ')'), `同じ予約が ${RACE1.n} 件`);
    await wait(3400);
    Issue.hide();
    Caption.set(`和室 10 畳の 12/26：4 室のうち ${RACE1.n} 室が同じ予約で埋まっている（ほかのお客様に売れない）`);
    Issue.show(inApp('#c2-2026-12-26, #c2-2026-12-27'), `${RACE1.n} 室分減った`);
    await wait(3000);
    Issue.hide();

    skip('21:20');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(HOOK);
    const c0 = Code.find('if db.scalars(select(WebhookEvent)').line;
    await Code.reveal(c0, 400);
    Caption.set('原因：「処理済みか」を確かめてから予約を作り（コミット）、イベントの記録はその後。同時に来ると全部「まだ」');
    Issue.show(linesRect(c0, c0, 1000), '先に確かめる', { below: true });
    await wait(2600);
    Issue.hide();
    const r0 = Code.find('db.add(WebhookEvent(').line;
    Issue.show(linesRect(r0, r0 + 1, 900), '記録は予約の後', { below: true });
    await wait(2400);
    Issue.hide();
    Caption.set('先にイベント ID を記録する（一意制約・ON CONFLICT DO NOTHING）。記録できなかった 2 通目は処理済み');
    await retype('if db.scalars(select(WebhookEvent)', 'if db.scalars(select(WebhookEvent)', F.typed.claim, { kps: 18 });
    await retype('return 409, {"error": "sold out"', '    db.commit()', [F.typed.record], { kps: 30 });
    await typeAfter('from sqlalchemy import select', [F.typed.importInsert], { kps: 24 });
    await Code.save();
    check(HOOK, F.want[HOOK], 'claim');
    await Code.openFile(MODELS);
    Caption.set('一意制約：受け取ったイベント（サイト × イベント ID）と予約（サイト × 予約番号）');
    await typeAfter('__tablename__ = "bookings"', [F.typed.uniqueBooking], { kps: 24 });
    await typeAfter('__tablename__ = "webhook_events"', [F.typed.uniqueEvent], { kps: 24 });
    await Code.save();
    check(MODELS, F.want[MODELS], 'unique');
    await Code.openFile(HOOK);
    Caption.set('同時に来ても、イベント ID を記録できるのは 1 通だけ（一意制約）。残りは何もせず「処理済み」');
    await hoverLine('.on_conflict_do_nothing().returning(WebhookEvent.id)', { ax: 0.5, hold: 1600 });

    await Code.panel(true, { tall: true });
    skip('21:25');
    await TT.pick('dev');
    Caption.set('開発サーバーを止めて（Ctrl+C）、起動し直す');
    await Keycap.show(['Ctrl', 'C'], 700);
    await Term.out(Out('devStop'), { gap: 90 });
    TT.serving(false);
    await again('uvicorn app.main:app --port 4713', Out('dev2'), { gap: 70, noPrompt: true });
    TT.serving(true);
    Issue.ok(termRows(/Application startup complete|Uvicorn running/, 900, 8), '起動し直した');
    await readHold(2500);
    Issue.hide();
    await TT.pick('powershell');
    skip('21:27');
    Caption.set('テーブルを作り直して（一意制約）、もう一度 3 通同時に');
    await Term.run('python scripts/db.py reset', Out('reset2'), { gap: 140 });
    skip('21:28');
    await Term.run('python scripts/resend_race.py samples/mihon_new.json', Out('race2'), { gap: 260 });
    TT.print('dev', lines('devRace2'));
    Caption.fixed('予約は 1 件だけ：ほかの 2 通は「処理済み」で 200（サイトは再送をやめる）');
    Issue.ok(termRows(/通目：|予約は 1 件/, 900, 8), '1 件だけ');
    await readHold(3900);
    Issue.hide();
    skip('21:30');
    await Code.panel(false);
    await Code.openFile('tests/test_race.py', { top: 0 });
    Caption.set('テストにも：同じイベント 3 通を同時に（スレッドと DB の接続を 3 つ）・最後の 1 室に 2 サイトから同時に');
    await hoverLine('def test_same_event_at_once', { ax: 0.35, hold: 1100 });
    await hoverLine('results = at_once([("tabisample", payload, "evt-1")] * 3)', { ax: 0.5, hold: 1200 });
    await hoverLine('def test_last_room_two_sites', { ax: 0.35, hold: 1100 });
    await hoverLine('assert sorted(status for status, _ in results) == [201, 409]', { ax: 0.5, hold: 1200 });
    await Code.panel(true, { tall: true });
    await Term.run('pytest tests/test_race.py', Out('tRace'), { gap: 60 });
    Caption.set('2 件とも合格：再送は 1 件に、最後の 1 室は 1 件だけ成立（もう 1 件は満室で 409）');
    Issue.ok(termRows(/2 passed/, 900, 6), '2 件合格');
    await readHold(3500);
    Issue.hide();
    await collapse('tests');
  });

  /* 5 — the outbox: the worker sends the rooms left to each site (a 503 retried; a change sent as a diff) */
  scene('outbox', async () => {
    Caption.step(5);
    skip('21:45');
    await Code.panel(false);
    await Code.openFile(BOOK);
    Caption.set('在庫を変えたのと同じトランザクションで、変わった日の残室数を全部の予約サイトの分だけ outbox に書く');
    await hoverLine('def enqueue(', { ax: 0.35, hold: 1300 });
    await hoverLine('db.add(Outbox(site=site, room_type_code=rt.code, day=day, available=available))', { ax: 0.55, hold: 1300 });
    await Code.openFile('app/worker.py', { top: 0 });
    Caption.set('ワーカー：outbox の送信待ちを古い順に送る。ほかのワーカーが持つ行は飛ばす（SKIP LOCKED）。失敗したら少し待って再送');
    await hoverLine('.with_for_update(skip_locked=True)', { ax: 0.4, hold: 1300 });
    await hoverLine('row.next_try_at = datetime.now(UTC) + timedelta(seconds=wait)', { ax: 0.45, hold: 1300 });
    await hoverLine('signature = hmac.new(SITES[row.site]["secret"]', { ax: 0.45, hold: 1100 });
    await Code.openFile('scripts/mock_sites.py', { top: 0 });
    Caption.set('予約サイトの受け口は開発用のモック：署名を確かめて受信を表示。--flaky で 503 を返すこともできる');
    await hoverLine('if FLAKY.get(site):', { ax: 0.35, hold: 1200 });
    await Code.panel(true, { tall: true });
    await TT.add('sites', VENV);
    skip('21:47');
    Caption.set('予約サイトの受け口（開発用のモック）。たびサンプルは最初の 2 回 503 を返す設定');
    await Term.run('python scripts/mock_sites.py --flaky tabisample', Out('sites0'), { noPrompt: true });
    TT.serving(true);
    await TT.add('worker', VENV);
    await Term.run('python -m app.worker', Out('worker1'), { noPrompt: true, gap: 150 });
    TT.serving(true);
    TT.print('sites', lines('sites1'));
    Caption.set('さっきの予約の 12/26・27 を両方のサイトへ。たびサンプルは 503 → 2 秒後に再送して届いた');
    Issue.show(termRows(/たびサンプル/, 900, 12), '503 → 再送');
    await wait(3000);
    Issue.hide();
    await TT.pick('sites');
    Issue.ok(termRows(/残室を受信/, 900, 12), '両方のサイトに届いた');
    await readHold(3300);
    Issue.hide();

    await TT.pick('powershell');
    skip('21:50');
    await Code.panel(false);
    await Code.openFile('samples/mihon_change.json', { top: 0 });
    await hoverLine('"checkin": "2026-12-27T00:00:00+09:00"', { ax: 0.4, hold: 1200 });
    await Code.panel(true, { tall: true });
    Caption.set('みほんトラベルから変更（12/26〜28 → 12/27〜29）：外れた 26 日を戻し、増えた 28 日を押さえる');
    await Term.run('python scripts/send_webhook.py samples/mihon_change.json', Out('send2'), { gap: 120 });
    TT.print('dev', lines('devSend2'));
    TT.print('worker', lines('worker2'));
    TT.print('sites', lines('sites2'));
    await TT.pick('sites');
    Issue.ok(termRows(/2026-12-26|2026-12-28/, 900, 6), '両方のサイトが受信');
    await readHold(1800);
    Issue.hide();
    await TT.pick('worker');
    Caption.set('送るのは変わった日（26 日と 28 日）だけ。27 日は変わらないので送らない');
    Issue.ok(termRows(/12\/26|12\/28/, 900, 8), '差分の 2 日');
    await readHold(3700);
    Issue.hide();
    await TT.pick('powershell');
    skip('21:53');
    await Term.run('pytest tests/test_booking.py tests/test_outbox.py', Out('tBook'), { gap: 60 });
    Caption.set('在庫のテスト：全泊か 0 泊か・変更は差分・満室への変更は元のまま・取消と送信待ち・ワーカーの再送');
    Issue.ok(termRows(/5 passed/, 900, 6), '5 件合格');
    await readHold(3500);
    Issue.hide();
  });

  /* 6 — through the admin screen: the grid, a room taken out of sale (HTMX), a cancellation */
  scene('final', async () => {
    Caption.allDone();
    skip('22:10');
    await Win.switchTo('browser');
    await Browser.reload(async () => { await App.load('admin', 'admin1'); });
    Caption.set('管理画面：客室タイプ × 日付の残室と 2 名の料金。休前日・特定日は色つき、満室は赤');
    await hoverUi(el('.grid thead th.holiday_eve'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.grid thead th.peak'), { ax: 0.5, hold: 1200 });
    Caption.set('露天風呂付き客室の 12/31 は満室。料金は特定日（年末年始）の 2 名分');
    await hoverUi(el('#c3-2026-12-31'), { ax: 0.5, hold: 1800 });
    await hoverUi(el('#c2-2026-12-27'), { ax: 0.5, hold: 1300 });
    Caption.set('予約の一覧（変更後の MT-260117 は 12/27〜29）と、予約サイトへの送信');
    Issue.ok(inApp('.list tbody tr:first-child'), '変更後の予約');
    await readHold(3500);
    Issue.hide();

    skip('22:12');
    Caption.set('和室 8 畳の 12/26 を 1 室止める（修繕）：セルを押すと、その場で室数の入力（HTMX）');
    await htmx('#c1-2026-12-26', 'adminEdit');
    await inputType(el('#c1-2026-12-26 input[name="total"]'), '5', { kps: 6 });
    await htmx('#c1-2026-12-26 button', 'adminSaved', { ms: 450 });
    Caption.fixed('セルだけ書き換わり（残 5 / 5 室）、残室数は両方のサイトへの送信待ちに');
    Issue.ok(inApp('#c1-2026-12-26'), '室数 5');
    await readHold(3300);
    Issue.hide();
    await wait(1200);
    App.swap('admin', 'adminSent');
    TT.print('worker', lines('worker3'));
    TT.print('sites', lines('sites3'));
    Caption.set('2 秒ごとの更新（HTMX）で、送信済みに');
    Issue.ok(inApp('#outbox tbody tr:nth-child(-n+2)'), '送信済み');
    await readHold(1000);
    Issue.hide();
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('worker');
    Caption.set('ワーカーが和室 8 畳の 12/26（残 5）を両方のサイトへ送った');
    Issue.ok(termRows(/WA8 12\/26/, 900, 6), '残 5 を送信');
    await readHold(3300);
    Issue.hide();

    skip('22:14');
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile('samples/tabisample_cancel.json', { top: 0 });
    await hoverLine('"type": "CANCEL"', { ax: 0.35, hold: 1200 });
    await Code.panel(true, { tall: true });
    Caption.set('たびサンプルから取消（TS-0398）：全泊を戻して、両方のサイトへ');
    await Term.run('python scripts/send_webhook.py samples/tabisample_cancel.json', Out('send3'), { gap: 120 });
    TT.print('dev', lines('devCancel'));
    TT.print('worker', lines('worker4'));
    TT.print('sites', lines('sites4'));
    await TT.pick('worker');
    Issue.ok(termRows(/WA10 12\/3/, 900, 8), '12/30・31 を送信');
    await readHold(3100);
    Issue.hide();
    await Win.switchTo('browser');
    await Browser.reload(async () => { await App.load('admin', 'adminCancel'); });
    Caption.set('取消になった予約と、戻った和室 10 畳の 12/30・31');
    Issue.ok(inApp('.list tbody tr.cancelled'), '取消');
    await wait(1600);
    Issue.hide();
    Issue.ok(inApp('#c2-2026-12-30, #c2-2026-12-31'), '残 4 に戻った');
    await readHold(3500);
    Issue.hide();

    skip('22:17');
    await Win.switchTo('code');
    await TT.pick('powershell');
    await Term.run('pytest', Out('tAll'), { gap: 50 });
    Caption.set(`テスト ${(plain('tAll').match(/(\d+) passed/) || [])[1]} 件すべて合格：料金・Webhook・同時の再送・在庫の差分・ワーカー`);
    Issue.ok(termRows(/passed/, 900, 6), 'すべて合格');
    await readHold(3700);
    Issue.hide();
    Caption.set('予約サイトの Webhook を確かめて全泊まとめて在庫を押さえ、再送でも二重予約せず、残室を各サイトへ配信');
    await wait(7000);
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
      Browser.addTab({ id: 'admin', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('admin');
      Browser.tab('admin').onShow = () => App.fit('admin');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
