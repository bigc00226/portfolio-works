/*
 * Timeline: first-come ticket sales for an event (self-developed, fictional data) — the core of it, ~7.3 minutes:
 *   the rules and the tables (seat classes, reserved seats by seat, holds, tickets) → the hold API in Go and a load test
 *   (mistake 1: 1,000 buyers at once oversell — the remaining count was read, then written back, and free seats were
 *   picked with a SELECT, then an UPDATE; fixed with one transaction, a conditional UPDATE and FOR UPDATE SKIP LOCKED) →
 *   the payment notifications of the payment provider mock (mistake 2: a resent notification issued the tickets again;
 *   fixed with UPDATE … WHERE status = 'held') → the expiry worker (mistake 3: a hold paid while the worker was
 *   releasing expired holds lost its seats; fixed with one UPDATE … WHERE status = 'held' AND expires_at <= now) →
 *   through the screens: a hold, the payment, the tickets, the 4-ticket limit, the operator page, a load test with
 *   payments.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app and of the payment mock (js/site-snapshot.js) — tools/snapshots/sys-ticket-sales/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out } = window.Tk;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const HOLD = 'internal/ticket/hold.go', PAY = 'internal/ticket/payment.go', EXP = 'internal/ticket/expire.go';
  const URL0 = 'localhost:4740';
  const PAYURL = 'localhost:4743/checkout?hold=1&amount=15600&return=http%3A%2F%2Flocalhost%3A4740%2Fholds%2F1';

  /* ------------------------------------------------ Japanese typed through the IME (comments in the fixes) */
  const JA = {
    '同じ買い手の申込は': { r: 'onajikaitenomoushikomiha', segs: ['同じ', '買い手の', '申込は'] },
    'つずつ（二度押し・': { r: 'tsuzutsu(nidooshi/', segs: ['つずつ', '（', '二度押し', '・'] },
    '枚までの確認が同時に通らないように）': { r: 'maimadenokakuningadoujinitooranaiyouni)', segs: ['枚までの', '確認が', '同時に', '通らないように', '）'] },
    '人': { r: 'ninn', segs: ['人'] },
    '枚まで': { r: 'maimade', segs: ['枚まで'] },
    '残りがあるときだけ増やす（確かめるのと増やすのを': { r: 'nokorigaarutokidakefuyasu(tashikamerunotofuyasunowo', segs: ['残りが', 'あるときだけ', '増やす', '（', '確かめるのと', '増やすのを'] },
    '本の': { r: 'honno', segs: ['本の'] },
    'で）': { r: 'de)', segs: ['で）'] },
    '指定席：空いている席を前の列から': { r: 'shiteiseki:aiteirusekiwomaenoretsukara', segs: ['指定席', '：', '空いている', '席を', '前の', '列から'] },
    '空いている席だけをまとめて押さえる（同時の申込は、ロック中の席を飛ばして次の席へ）': { r: 'aiteirusekidakewomatometeosaeru(doujinomoushikomiha,rokkuchuunosekiwotobashitetsuginosekihe)', segs: ['空いている', '席だけを', 'まとめて', '押さえる', '（', '同時の', '申込は', '、', 'ロック中の', '席を', '飛ばして', '次の', '席へ', '）'] },
    '「仮押さえ」から「支払い済み」に変えられたときだけ発券する（送り直し・同時の': { r: '[kariosae]kara[shiharaizumi]nikaeraretatokidakehakkensuru(okurinaoshi/doujino', segs: ['「', '仮押さえ', '」から', '「', '支払い済み', '」に', '変えられた', 'ときだけ', '発券する', '（', '送り直し', '・', '同時の'] },
    '通目は': { r: 'tsuumeha', segs: ['通目は'] },
    '行）': { r: 'gyou)', segs: ['行', '）'] },
    '：もう「仮押さえ」ではない。同じ支払いの送り直しなら何もしない、ほか（期限切れ・別の支払い）は返金': { r: ':mou[kariosae]dehanai.onajishiharainookurinaoshinarananimoshinai,hoka(kigengire/betsunoshiharai)hahenkinn', segs: ['：', 'もう', '「', '仮押さえ', '」', 'ではない', '。', '同じ', '支払いの', '送り直しなら', '何もしない', '、', 'ほか', '（', '期限切れ', '・', '別の', '支払い', '）', 'は', '返金'] },
    'まだ「仮押さえ」のものだけを失効にする（支払いの確定と重なっても、通るのはどちらか一方）': { r: 'mada[kariosae]nomonodakewoshikkounisuru(shiharainokakuteitokasanattemo,toorunohadochirakaippou)', segs: ['まだ', '「', '仮押さえ', '」の', 'ものだけを', '失効にする', '（', '支払いの', '確定と', '重なっても', '、', '通るのは', 'どちらか', '一方', '）'] },
  };

  /**
   * like K.codeScript, for Go (indented with tabs): Enter + the editor's auto-indent (tabs), corrected with Backspace /
   * tabs; Japanese runs through the IME
   */
  function goScript(lines, o = {}) {
    const out = [];
    let prev = o.after != null ? o.after : null;
    for (const line of lines) {
      const ind = line.match(/^\t*/)[0];
      const body = line.slice(ind.length);
      if (prev != null) {
        out.push({ key: 'Enter' });
        const auto = K.indentAfter(prev, '\t').length;
        if (auto > ind.length) out.push({ key: 'Backspace', n: auto - ind.length });
        else if (auto < ind.length) out.push({ direct: '\t'.repeat(ind.length - auto) });
      } else if (ind) out.push({ direct: ind });
      const re = /[^\x00-\x7f]+(?:[0-9]+[^\x00-\x7f]+)*/g;
      let last = 0, m;
      while ((m = re.exec(body))) {
        if (m.index > last) out.push({ direct: body.slice(last, m.index) });
        const c = JA[m[0]];
        if (!c) throw new Error('goScript: no IME entry for 「' + m[0] + '」');
        out.push(c);
        last = re.lastIndex;
      }
      if (last < body.length) out.push({ direct: body.slice(last) });
      prev = line;
    }
    return out;
  }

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
  /** elements of the app's page (from the first to the last match) */
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  /** the block of n lines from the one containing `needle`, selected, then typed over (the fix) */
  async function retypeBlock(needle, n, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.scrollTo(Math.max(0, p.line - 3), 500); // room below for the new lines
    await Code.selectLines(p.line, p.line + n - 1);
    await Code.type(goScript(lines), { kps: o.kps || 44 });
  }
  /** new lines typed after the line containing `needle` */
  async function typeAfterLine(line, lines, o = {}) {
    await Code.scrollTo(Math.max(0, line - 4), 500); // room below for the new lines
    await Code.newLineAfter(line);
    await Code.type(goScript(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 44 });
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
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** a command that runs for a while: typed, a pause (the real run took that long), then its real output */
  const slow = (key, ms) => [ms, ...Out(key)];
  /** the app's page in the tab: navigated to (the captured page loaded) */
  async function go(key, url, o = {}) {
    Browser.nav('app', { url, title: App.title(key), page: 'app', fav: o.fav || 'app' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** a click in the app, then the page as the app drew it after that click */
  async function step(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    if (o.ms) await wait(o.ms);
    App.swap('app', key);
    await wait(o.after != null ? o.after : 450);
  }
  /** a <select> of the app: clicked, the option chosen (the open list is not shown) */
  async function choose(sel, value) {
    await clickUi(el(sel), { kind: 'hand', after: 160 });
    el(sel).value = value;
    await wait(380);
  }
  /** the app restarted in its terminal: Ctrl+C, then ↑ Enter (go run ./cmd/server) */
  async function restartApp(outKey) {
    await TT.pick('server');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(500);
    Term.render('<span class="tw2">go run ./cmd/server</span><span class="caret"></span>');
    await Keycap.show(['↑'], 500);
    await wait(250);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + '<span class="tw2">go run ./cmd/server</span>');
    Term.render(null);
    await Term.out([900, ...Out(outKey)], { gap: 60 });
    TT.serving(true);
  }
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const num = (key, re) => (plain(key).match(re) || [])[1] || '?';
  const tail = (key, n) => Out(key).slice(-n);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：イベントチケットの先着販売 API（Go ＋ PostgreSQL）。公演・会場・人はすべて架空');
    await hoverLine('- 仮押さえ（10 分）', { ax: 0.35, hold: 1300 });
    await hoverLine('go run ./cmd/loadtest', { ax: 0.35, hold: 1100 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('定員 300：S席・A席は指定席（席ごと、前の列から自動で割り当て）、自由席は枚数だけ');
    await hoverLine('| S席 | 指定席', { hold: 1000 });
    await hoverLine('| 自由席 | 枚数だけ', { hold: 900 });
    Caption.set('販売開始の瞬間に 1,000 人以上。定員より多く売らない・同じ通知が何度届いても発券は 1 回');
    await hoverLine('1. 販売開始の瞬間に', { hold: 1300 });
    await hoverLine('2. 申込は **10 分間の仮押さえ**', { hold: 1100 });
    await hoverLine('3. 支払いは決済代行', { hold: 1300 });
    await hoverLine('4. 1 人 **4 枚まで**', { hold: 900 });
    await hoverLine('5. 申込の送り直し', { hold: 1000 });

    await Code.openFile('db/migrations/001_init.sql', { top: 0 });
    Caption.set('テーブル：席種（枚数のカウンター taken）・指定席（1 席 1 行）・仮押さえ・チケット');
    await hoverLine('CREATE TABLE seat_classes (', { hold: 800 });
    await hoverLine('taken    integer NOT NULL DEFAULT 0', { ax: 0.5, hold: 1300 });
    await hoverLine('CREATE TABLE seats (', { hold: 700 });
    await hoverLine('hold_id   bigint,', { ax: 0.4, hold: 900 });
    await Code.scrollTo(24, 700);
    Caption.set('仮押さえは 10 分の期限つき。Idempotency-Key（買い手ごとに一意）で送り直しを 1 件に');
    await hoverLine("status     text NOT NULL DEFAULT 'held'", { ax: 0.5, hold: 1100 });
    await hoverLine('UNIQUE (buyer_id, idem_key)', { ax: 0.4, hold: 1000 });
    await hoverLine('CREATE TABLE tickets (', { hold: 800 });
    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('開発用データ（架空）：冬のアコースティックライブ 2026・みほん市民ホール、指定席は A〜J 列 × 20 席');
    await hoverLine("(1, 1, 'S', 'S席', 'reserved', 7800, 120)", { ax: 0.45, hold: 1200 });
    await hoverLine('CROSS JOIN generate_series(1, 20)', { ax: 0.45, hold: 1200 });

    skip('21:33');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    Caption.set('開発用の PostgreSQL は PGlite（WebAssembly）を pglite-server で起動。Go からは pgx で接続');
    await wait(900);
    await TT.add('powershell');
    await Term.run('go run ./cmd/devdb', slow('devdb1', 1400), { gap: 110 });
    Issue.ok(termRows(/migrated 001_init|seed: 公演/), 'テーブルと開発用データ');
    await readHold(2600);
    Issue.hide();
  });

  /* 2 — the hold API and the load test (mistake 1: oversell) */
  scene('holds', async () => {
    Caption.step(2);
    skip('21:38');
    await Code.panel(false);
    await collapse('db');
    await Code.openFile(HOLD, { top: 0 });
    Caption.set('仮押さえ：送り直しの確認（Idempotency-Key）→ 残りの確認 → 枚数を増やす → 指定席は前から');
    await hoverLine('func (s *Store) Hold(ctx context.Context', { ax: 0.4, hold: 1100 });
    await hoverLine('if h, err := holdByKey(ctx, s.db, r)', { ax: 0.45, hold: 1000 });
    await hoverLine('if c.Taken+r.Qty > c.Capacity {', { ax: 0.4, hold: 1100 });
    await hoverLine('UPDATE seat_classes SET taken = $2 WHERE id = $1', { ax: 0.55, hold: 1200 });
    await hoverLine('if h.Seats, err = pickSeats(ctx, s.db', { ax: 0.5, hold: 1000 });
    await hoverLine("rows, err := q.Query(ctx, `SELECT id, row_label", { ax: 0.5, hold: 1000 });
    await hoverLine('UPDATE seats SET hold_id = $1 WHERE id = ANY($2)', { ax: 0.55, hold: 1000 });
    await Code.openFile('internal/ticket/hold_test.go', { top: 0 });
    Caption.set('テスト：席は前の列から・101 枚目は売り切れ・1 人 4 枚まで・送り直しは同じ仮押さえ');
    await hoverLine('func TestHoldReservedFromFront', { ax: 0.35, hold: 800 });
    await hoverLine('func TestHoldIdempotencyKey', { ax: 0.35, hold: 800 });
    await Code.panel(true, { tall: true });
    skip('21:41');
    await Term.run('go test ./internal/ticket -run TestHold -v', slow('testHold0', 1600), { gap: 45 });
    Caption.set('go test はテスト用の PGlite をメモリ上に起動して、本物の SQL で確かめる（4 件とも合格）');
    Issue.ok(termRows(/--- PASS|^ok/, 900, 14), '4 件とも合格');
    await readHold(2500);
    Issue.hide();

    skip('21:43');
    await TT.add('server');
    await Term.run('go run ./cmd/server', slow('dev0', 1500), { noPrompt: true, gap: 60 });
    TT.serving(true);
    Caption.set('API サーバー（net/http・4740 番）。期限切れの仮押さえは goroutine が 5 秒ごとに解放');
    await wait(1500);
    await Code.panel(false);
    await Code.expand('cmd');
    await Code.expand('cmd/loadtest');
    await Code.openFile('cmd/loadtest/main.go', { top: 0 });
    Caption.set('負荷テスト：1,000 人の goroutine をそろえて一斉に申込（席種と枚数は人ごとにランダム）');
    await hoverLine('<-start // 全員そろってから一斉に', { ax: 0.4, hold: 1300 });
    await hoverLine('dup[seatClass(seat)]++', { ax: 0.4, hold: 900 });
    await collapse('cmd');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('21:45');
    await Term.run('go run ./cmd/loadtest -buyers 1000', slow('load0', 5200), { gap: 60 });
    TT.print('server', tail('devLoad0', 14));
    Caption.issue('売り越し', `定員 300 に ${num('load0', /定員 300 に (\d+) 枚/)} 枚を仮押さえ。同じ席を 2 人以上に ${num('load0', /2 人以上に (\d+) 席/)} 席`);
    Issue.show(termRows(/席種 |S席 指定席|A席 指定席|自由席 |合計 /, 900, 14), '売り越し');
    await wait(4000);
    Issue.hide();
    Caption.set(`DB の枚数は ${num('load0', /合計\s+\d+\s+\d+\s+\d+\s+\d+\s+(\d+)/)}：同時の申込が同じ残りを読んで、同じ値を書き戻していた（lost update）`);
    Issue.show(termRows(/^合計 /, 900, 6), '枚数が上書きされた');
    await wait(3400);
    Issue.hide();

    // the fix: one transaction, a conditional UPDATE, seats with FOR UPDATE SKIP LOCKED
    await Code.panel(false);
    await Code.openFile(HOLD);
    const a = Code.find('if c.Taken+r.Qty > c.Capacity {').line;
    const b = Code.find('UPDATE seat_classes SET taken = $2 WHERE id = $1').line;
    await Code.reveal(a, 500);
    Caption.set('原因：残りを読む SQL と書く SQL が別々。その間にほかの申込が割り込む（トランザクションもない）');
    Issue.show(linesRect(a, b + 2, 980), '読んでから書く', { below: true });
    await wait(3600);
    Issue.hide();
    Caption.set('直す：1 つのトランザクションで、残りの確認と枚数の追加を条件つきの UPDATE 1 本に');
    await retypeBlock('if err := checkLimit(ctx, s.db, r); err != nil {', F.typed.hold.bad.length, F.typed.hold.ok, { kps: 38 });
    Caption.set('指定席も、空いている席だけをまとめて押さえる（FOR UPDATE SKIP LOCKED：ロック中の席は飛ばす）');
    await retypeBlock("rows, err := q.Query(ctx, `SELECT id, row_label", F.typed.pick.bad.length, F.typed.pick.ok, { kps: 36 });
    await Code.save();
    check(HOLD, F.want[HOLD], 'hold');
    await hoverLine('WHERE id = $1 AND taken + $2 <= capacity', { ax: 0.5, hold: 1500 });
    await hoverLine('if tag.RowsAffected() == 0 {', { ax: 0.4, hold: 1100 });

    skip('21:52');
    Code.addFile('internal/ticket/hold_race_test.go', F.typed.raceTest, { indent: '\t' });
    await Code.openFile('internal/ticket/hold_race_test.go', { top: 0 });
    Caption.set('再発防止のテスト：200 人が同時に 2 枚ずつ → S席 120・自由席 100 ちょうど、同じ席は 1 人');
    await hoverLine('func TestHoldConcurrentNoOversell', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('21:53');
    await Term.run('go test ./internal/ticket -run TestHold -v', slow('testHold1', 2200), { gap: 40 });
    Issue.ok(termRows(/--- PASS: TestHoldConcurrentNoOversell/, 900, 14), '同時の申込のテストも合格');
    await readHold(2400);
    Issue.hide();
    skip('21:54');
    await restartApp('dev1');
    await TT.pick('powershell');
    skip('21:55');
    await Term.run('go run ./cmd/loadtest -buyers 1000', slow('load1', 2600), { gap: 60 });
    Issue.show(termRows(/^申込 |^応答時間/, 900, 14), '1,000 件');
    await wait(2200);
    Issue.hide();
    TT.print('server', tail('devLoad1', 14));
    Caption.fixed(`売り越しなし：300 枚ちょうど・どの席も 1 人だけ（応答 p95 ${num('load1', /p95 ([\d.]+ (?:秒|ms))/)}・開発用の PGlite で）`);
    Issue.ok(termRows(/席種 |S席 指定席|A席 指定席|自由席 |合計 |売り越しなし/, 900, 14), '売り越しなし');
    await readHold(3800);
    Issue.hide();
  });

  /* 3 — the payment notifications (mistake 2: a resent notification issues the tickets again) */
  scene('webhook', async () => {
    Caption.step(3);
    skip('22:05');
    await Code.panel(false);
    await Code.expand('cmd');
    await Code.expand('cmd/mockpay');
    await Code.openFile('cmd/mockpay/main.go', { top: 0 });
    Caption.set('決済は開発用のモック「サンプルペイ」：支払うと署名つきの通知（webhook）を送り、2xx でなければ送り直す');
    await hoverLine('// 支払うと、販売 API に署名つきの通知', { ax: 0.4, hold: 1300 });
    await hoverLine('req.Header.Set("Samplepay-Signature"', { ax: 0.5, hold: 1100 });
    await hoverLine('log.Printf("通知 %s → %d %s（%s 後に送り直し）"', { ax: 0.5, hold: 1100 });
    await collapse('cmd');
    await Code.openFile(PAY, { top: 0 });
    Caption.set('受け取る側：HMAC-SHA256 の署名と時刻（5 分以内）を確かめてから処理する');
    await hoverLine('func VerifySignature(', { ax: 0.4, hold: 1000 });
    await hoverLine('if d := now.Sub(time.Unix(ts, 0)); d > 5*time.Minute', { ax: 0.5, hold: 1200 });
    await hoverLine('if !hmac.Equal(mac.Sum(nil), sig) {', { ax: 0.45, hold: 1000 });
    Caption.set('確定：金額の確認 → 期限切れなら返金 → 「支払い済み」にして、席ごとにチケットを発券');
    await hoverLine('func (s *Store) ConfirmPayment(', { ax: 0.4, hold: 900 });
    await hoverLine('if h.Status == "expired" {', { ax: 0.4, hold: 900 });
    await hoverLine("UPDATE holds SET status = 'paid', paid_at = $2, payment_id = $3", { ax: 0.55, hold: 1000 });
    await hoverLine('if err := issueTickets(ctx, tx, h); err != nil {', { ax: 0.45, hold: 900 });
    await Code.openFile('internal/ticket/payment_test.go', { top: 0 });
    Caption.set('テスト：同じ通知が 2 通同時に、もう 1 通あとから届く（決済代行は送り直すことがある）');
    await hoverLine('func TestWebhookResentIssuesOnce', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('22:08');
    await Term.run('go test ./internal/ticket -run TestWebhook -v', slow('testHook1', 1600), { gap: 45 });
    Caption.issue('二重の発券', `同じ通知が 3 回届いて、チケットが ${num('testHook1', /チケットが (\d+) 枚/)} 枚（2 枚のはず）：届くたびに発券していた`);
    Issue.show(termRows(/payment_test\.go|--- FAIL/, 900, 12), `チケット ${num('testHook1', /チケットが (\d+) 枚/)} 枚`);
    await wait(3500);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(PAY);
    Caption.set('直す：「仮押さえ」のときだけ「支払い済み」に変える。変えられなかった（0 行）なら発券しない');
    await retypeBlock("if _, err := tx.Exec(ctx, `UPDATE holds SET status = 'paid'", F.typed.confirm.bad.length, F.typed.confirm.ok, { kps: 36 });
    Caption.set('0 行のとき：同じ支払いの送り直しなら何もしない、期限切れ・別の支払いなら返金');
    const end = Code.find('return Confirmed, tx.Commit(ctx)').line + 1;
    await typeAfterLine(end, ['', ...F.typed.handled], { kps: 38 });
    await Code.save();
    check(PAY, F.want[PAY], 'confirm');
    await hoverLine("WHERE id = $1 AND status = 'held'", { ax: 0.45, hold: 1300 });
    await hoverLine('if status == "paid" && paid != nil && *paid == paymentID {', { ax: 0.5, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('22:15');
    await Term.run('go test ./internal/ticket -run TestWebhook -v', slow('testHook2', 1600), { gap: 45 });
    Caption.fixed('3 件とも合格：同じ通知が何回届いても、発券は 1 回（2 通目からは duplicate）');
    Issue.ok(termRows(/--- PASS|^ok/, 900, 12), '合格');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the expiry worker (mistake 3: a hold paid at the deadline loses its seats) */
  scene('expiry', async () => {
    Caption.step(4);
    skip('22:24');
    await Code.panel(false);
    await Code.openFile(EXP, { top: 0 });
    Caption.set('期限切れの解放：サーバーの goroutine が 5 秒ごとに、期限の過ぎた仮押さえの席を販売に戻す');
    await hoverLine('func (s *Store) RunExpiry(', { ax: 0.4, hold: 1000 });
    await hoverLine('n, err := s.ReleaseExpired(ctx)', { ax: 0.45, hold: 900 });
    await hoverLine("rows, err := s.db.Query(ctx, `SELECT id, class_id, qty FROM holds", { ax: 0.5, hold: 1000 });
    await hoverLine("UPDATE holds SET status = 'expired' WHERE id = $1", { ax: 0.55, hold: 1000 });
    await Code.openFile('internal/ticket/expire_test.go', { top: 0 });
    Caption.set('テスト：期限の直後に、解放と支払いの通知（期限の直前に払った 100 人）が重なる');
    await hoverLine('func TestReleaseKeepsPaidHolds', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('22:27');
    await Term.run('go test ./internal/ticket -run TestRelease -v', slow('testRel2', 2000), { gap: 45 });
    Caption.issue('支払い済みの席を解放', `発券したのに失効した仮押さえが ${num('testRel2', /仮押さえ：(\d+) 件/)} 件：その席がまた売られてしまう`);
    Issue.show(termRows(/expire_test\.go|--- FAIL/, 900, 10), `${num('testRel2', /仮押さえ：(\d+) 件/)} 件`);
    await wait(3500);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(EXP);
    const a = Code.find("rows, err := s.db.Query(ctx, `SELECT id, class_id, qty FROM holds").line;
    const b = Code.find("UPDATE holds SET status = 'expired' WHERE id = $1").line;
    Caption.set('原因：先に探してから 1 件ずつ id だけで失効にしていた。その間に支払いが確定したものも失効に');
    Issue.show(linesRect(a, b, 980), '探す → 1 件ずつ失効', { below: true });
    await wait(3600);
    Issue.hide();
    Caption.set('直す：「仮押さえ」のままのものだけを 1 本の UPDATE で失効にして、戻す席はその結果（RETURNING）から');
    await retypeBlock('func (s *Store) ReleaseExpired(ctx context.Context) (int, error) {', F.typed.release.bad.length, F.typed.release.ok, { kps: 38 });
    await Code.save();
    check(EXP, F.want[EXP], 'release');
    await hoverLine("WHERE status = 'held' AND expires_at <= $1", { ax: 0.45, hold: 1400 });
    await hoverLine('RETURNING id, class_id, qty`, s.clock.Now())', { ax: 0.45, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('22:34');
    await Term.run('go test ./internal/ticket -run TestRelease -v', slow('testRel3', 1600), { gap: 45 });
    Caption.fixed('合格：支払いの確定と期限切れの解放が重なっても、通るのはどちらか一方');
    Issue.ok(termRows(/--- PASS|^ok/, 900, 8), '合格');
    await readHold(2800);
    Issue.hide();
  });

  /* 5 — through the screens, then a load test with payments */
  scene('final', async () => {
    Caption.allDone();
    skip('22:44');
    await TT.pick('powershell');
    await Term.run('go run ./cmd/devdb', slow('devdb2', 1000), { gap: 90 });
    await restartApp('dev3');
    await TT.add('mockpay');
    await Term.run('go run ./cmd/mockpay', slow('pay3', 1200), { noPrompt: true, gap: 60 });
    TT.serving(true);
    Caption.set('開発用データを入れ直して、最新のコードでサーバーを起動。サンプルペイ（4743 番）も起動');
    await wait(1600);

    skip('22:46');
    await Win.switchTo('browser');
    Caption.set('購入画面：席種と残り、座席表（指定席は前の列から自動で割り当て）');
    await Browser.typeUrl(URL0);
    await go('buy0', URL0 + '/', { ms: 800 });
    await hoverUi(el('tr[data-class="S"]'), { ax: 0.5, hold: 900 });
    await hoverUi(el('.map'), { ax: 0.3, ay: 0.2, hold: 900 });
    await choose('#qty', '2');
    App.swap('app', 'buy1');
    await step('#holdBtn', 'buy2', { ms: 300, after: 500 });
    TT.print('server', Out('devBuy1'));
    Caption.set('S席 2 枚（A-1・A-2）を 10 分間仮押さえ。期限はサーバーの時刻から');
    Issue.ok(inApp('#hold'), '仮押さえ');
    await readHold(2900);
    Issue.hide();

    skip('22:47');
    await clickUi(el('#hold .btn.pay'), { kind: 'hand', after: 80 });
    await go('pay1', PAYURL, { fav: 'pay', ms: 600 });
    Caption.set('サンプルペイ（開発用のモック）の支払い画面。支払うと、署名つきの通知が販売 API に届く');
    await hoverUi(el('.sp-amount'), { ax: 0.3, hold: 1000 });
    await clickUi(el('#payBtn'), { kind: 'hand', after: 80 });
    await go('buy3', URL0 + '/holds/1', { ms: 900 });
    TT.print('server', Out('devBuy2'));
    TT.print('mockpay', Out('payBuy2'));
    Caption.fixed('購入が確定：席ごとにチケット番号（入場用・推測できないランダムな番号）');
    Issue.ok(inApp('.tickets'), '発券');
    await readHold(3100);
    Issue.hide();

    skip('22:48');
    await clickUi(el('.back a'), { kind: 'hand', after: 80 });
    await go('buy4', URL0 + '/', { ms: 500 });
    Caption.set('もう一度、A席を 3 枚：仮押さえ・購入済みの 2 枚と合わせて 5 枚になる');
    await choose('#class', '2');
    await choose('#qty', '3');
    await step('#holdBtn', 'buy5', { ms: 300, after: 500 });
    Issue.ok(inApp('#msg'), '1 人 4 枚まで');
    await readHold(2900);
    Issue.hide();

    skip('22:50');
    await clickUi(el('.top nav a[href="/admin"]'), { kind: 'hand', after: 80 });
    await go('adm1', URL0 + '/admin', { ms: 500 });
    Caption.set('運営画面：席種ごとの購入済み・仮押さえ中・残り、通知の件数、期限切れの解放');
    await hoverUi(el('tr[data-class="S"]'), { ax: 0.4, hold: 1300 });
    await hoverUi(el('.hooks'), { ax: 0.5, hold: 1100 });
    await App.scroll('app', 420, 900);
    await hoverUi(el('table.recent tbody tr'), { ax: 0.4, hold: 1600 });

    skip('22:51');
    await Win.switchTo('code');
    await TT.pick('powershell');
    Caption.set('最後に、支払いまでの負荷テスト：仮押さえできた人は全員サンプルペイで支払う');
    await Term.run('go run ./cmd/loadtest -buyers 1000 -pay', slow('loadPay', 4200), { gap: 60 });
    TT.print('server', tail('devLoadPay', 14));
    TT.print('mockpay', tail('payLoadPay', 14));
    Caption.fixed(`通知 ${num('loadPay', /通知の受信 (\d+) 回/)} 回（送り直し ${num('loadPay', /送り直し (\d+) 回/)} 回は何もしない）・発券 ${num('loadPay', /発券 (\d+) 枚/)} 枚：売り越しも二重の発券もない`);
    Issue.ok(termRows(/売り越しなし|支払い \d+ 件|発券 \d+ 枚/, 1100, 16), '発券 300 枚');
    await readHold(3700);
    Issue.hide();
    await TT.pick('mockpay');
    Caption.set('サンプルペイの端末：1 割の通知はもう一度届く → 2 回目は duplicate（何もしない）');
    Issue.ok(termRows(/→ 200 duplicate/, 900, 14), '送り直し');
    await readHold(3000);
    Issue.hide();

    skip('22:52');
    await Win.switchTo('browser');
    await Browser.reload(async () => { await App.load('app', 'adm2'); });
    Caption.set('運営画面でも 300 席すべて購入済み・発券 300 枚、送り直された通知は処理済みとして何もしない');
    Issue.ok(inApp('table.sales tfoot tr, .hooks'), '300 枚');
    await readHold(3300);
    Issue.hide();

    skip('22:55');
    await Win.switchTo('code');
    await TT.pick('powershell');
    await Term.run('go test ./...', slow('testAll', 2400), { gap: 50 });
    Caption.set('テストすべて合格：同時の申込・通知の送り直し・期限と支払いの重なり');
    Issue.ok(termRows(/^ok /, 900, 10), '合格');
    await readHold(3000);
    Issue.hide();
    Caption.set('販売開始に 1,000 人が集まっても、定員どおりに売って、決済の通知が何度届いても発券は 1 回');
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 200;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.go')) Code.files[p].indent = '\t';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.FAV.pay = '<img class="br-fav img" src="assets/pay-icon.svg" alt="">';
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
