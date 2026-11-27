/*
 * Timeline: a digital stamp rally for a hot-spring town, as a LINE MINI App (self-developed, fictional data), ~7 minutes:
 *   the tables (spots, stamps, prizes; PGlite served as a database server) → the position check with its unit test
 *   (mistake 1: the GPS accuracy ignored — a position 1,200 m uncertain still stamped) and the QR check-in through LIFF →
 *   the app in the LINE app on the emulator (LIFF SDK in mock mode) → a double tap gave two stamps (mistake 2: read then
 *   insert; fixed with a unique key and ON CONFLICT, the button disabled while it sends) → twenty people drawing at once
 *   gave more winners than the cap (mistake 3: read then add; fixed with one conditional UPDATE) → indoors the app asks
 *   for the QR code, a too-fast move is refused, eight stamps, the draw, the organisers' tally and CSV.
 * Real: every file VS Code shows (js/files.js), every command's output and the API's / Vite's logs (js/runs.js), every
 * screen of the app (js/app-snapshot.js) and the admin page (js/web-snapshot.js) — tools/snapshots/app-stamp-rally/.
 * Reconstructed: the emulator's frame, LINE's app chrome (the mini app's header, the permission sheet, the QR camera).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile, F = window.FILES, R = window.RUNS;
  const { $, esc, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  /** a pause to read what was just shown (a little longer than the kit's default) */
  const readHold = (ms) => K.readHold(Math.round(ms * 1.5));
  const { Phone, Snap } = M;
  const APP = window.APP_SNAPSHOT, WEB = window.WEB_SNAPSHOT;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const GEO = 'server/geo.ts', VUE = 'web/App.vue', APPTS = 'server/app.ts', DRAW = 'server/draw.ts', MIG1 = 'db/migrations/001_init.sql';
  let Admin = null;

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '同じスポットのスタンプは': { r: 'onajisupottonosutanpuha', segs: ['同じ', 'スポットの', 'スタンプは'] },
    '人': { r: 'nin', segs: ['人'] },
    '個（二度押し・通信の再送でも増やさない）': { r: 'ko(nidooshi/tsuushinnnosaisoudemofuyasanai)', segs: ['個', '（二度押し', '・', '通信の', '再送でも', '増やさない）'] },
    '当選数を': { r: 'tousensuuwo', segs: ['当選数を'] },
    'つ増やす：上限に届いていないときだけ（': { r: 'tsufuyasu:jougennnitodoiteinaitokidake(', segs: ['つ', '増やす：', '上限に', '届いていない', 'ときだけ', '（'] },
    '本の': { r: 'honno', segs: ['本の'] },
    'で確かめて増やす）': { r: 'detashikametefuyasu)', segs: ['で', '確かめて', '増やす）'] },
  };
  const code = (lines, o) => K.codeScript(lines, JA, o);

  /* ------------------------------------------------ VS Code's terminals (as sys-franchise-report) */
  const TT = {
    list: [], cur: null,
    init(name) { this.list = [{ name, lines: Term.lines, input: true }]; this.cur = this.list[0]; this.render(); },
    render() {
      let el = $('#ttList');
      if (!el) { el = document.createElement('div'); el.id = 'ttList'; el.className = 'tt-list'; $('#vsPanel').appendChild(el); }
      el.innerHTML = this.list.map((t) => `<div class="tt-i${t === this.cur ? ' on' : ''}" data-t="${esc(t.name)}"><span class="ci">&#xea85;</span>${esc(t.name)}</div>`).join('');
      $('#vsPanel').classList.toggle('tt-multi', this.list.length > 1);
      const sh = $('#vsPanel .vs-pt-sh');
      if (sh) sh.textContent = this.cur.name;
    },
    get(name) { return this.list.find((t) => t.name === name); },
    show(name) {
      this.cur.lines = Term.lines;
      this.cur = this.get(name);
      Term.lines = this.cur.lines;
      Term.render(this.cur.input ? '<span class="caret"></span>' : null);
      this.render();
    },
    async add(name) {
      await Keycap.show(['Ctrl', 'Shift', '@'], 600);
      this.cur.lines = Term.lines;
      const t = { name, lines: [], input: true };
      this.list.push(t);
      this.cur = t;
      Term.lines = t.lines;
      Term.render('<span class="caret"></span>');
      this.render();
      await wait(300);
    },
    async pick(name) { await clickUi($(`.tt-i[data-t="${name}"]`), { after: 60 }); this.show(name); await wait(200); },
    serving(on) { this.cur.input = !on; },
    clear(name) { const t = this.get(name); t.lines.length = 0; if (t === this.cur) Term.render(t.input ? '<span class="caret"></span>' : null); },
    print(name, lines) {
      const t = this.get(name);
      if (t === this.cur) { Term.lines.push(...lines); Term.render(t.input ? '<span class="caret"></span>' : null); } else t.lines.push(...lines);
    },
  };
  const Out = (key) => R[key].html.map((l) => (l === '' ? ' ' : l));
  const logLines = (key) => Out(key).filter((l) => l.trim() !== '');
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 900) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 760, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  const termRange = (a, b, w = 760) => () => {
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
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: Math.round((o.hold || 1200) * 1.45) });
  }
  /** the lines from the one containing `from` to the one containing `to`, selected and typed over */
  async function retype(from, to, lines, o = {}) {
    const a = Code.find(from).line;
    const L = Code.files[Code.active].lines;
    let b = a;
    while (b < L.length && !L[b].includes(to)) b++;
    await Code.reveal(a, 500);
    await Code.selectLines(a, b);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** n lines from the one containing `from`, selected and typed over */
  async function retypeN(from, n, lines, o = {}) {
    const a = Code.find(from).line;
    await Code.reveal(a + n - 1, 500);
    await Code.selectLines(a, a + n - 1);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  async function todo(lines, kps) {
    const t = Code.find('// TODO').line;
    await Code.reveal(t, 400);
    await Code.selectLines(t, t);
    await Code.type(code(lines), { kps });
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
    Term.render('<span class="caret"></span>');
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** a server's output after a change: its screen cleared first if the tool cleared it */
  const logPrint = (term, key) => { if (R[key].clear) TT.clear(term); TT.print(term, logLines(key)); };

  /* ------------------------------------------------ the phone: the LINE app's chrome around the LIFF app (reconstructed) */
  const LN = { H: 48 };
  function lineChrome() {
    const scr = Phone.el.screen, st = Phone.o.st.h, nv = Phone.o.nv.h, h = Phone.o.scr.h;
    Phone.el.app.style.top = st + LN.H + 'px';
    scr.style.height = st + LN.H + h + nv + 'px';
    scr.insertAdjacentHTML('beforeend', `
      <div class="ln-head" style="top:${st}px"><img src="assets/app-icon.svg" alt=""><span class="t">みほん温泉 湯めぐりスタンプ</span><span class="cap"><i>⋯</i><i>✕</i></span></div>
      <div class="ln-consent"><img src="assets/app-icon.svg" alt=""><h3>みほん温泉 湯めぐりスタンプ</h3>
        <p>このサービスは、あなたの次の情報へのアクセスを求めています。</p>
        <ul><li>プロフィール情報（表示名・ID）<b>必須</b></li></ul>
        <button type="button">許可する</button></div>
      <div class="ln-scan"><div class="frame"></div><span>QR コードを枠の中に合わせてください</span></div>`);
    LN.consent = $('.ln-consent', scr);
    LN.scan = $('.ln-scan', scr);
  }
  const P = (sel) => () => { const e = Phone.find('css:' + sel); return e ? screenRect(e) : null; };
  const pad = (r, n = 6) => () => { const x = r(); return x && { left: x.left - n, top: x.top - n, width: x.width + 2 * n, height: x.height + 2 * n }; };
  async function tapSpot(code) { await Phone.tap(`css:li[data-spot="${code}"]`, { after: 120 }); }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：温泉街のデジタルスタンプラリー（LINE ミニアプリ）。温泉街・参加者は架空');
    await hoverLine('LINE ミニアプリ（LIFF）として動く', { ax: 0.35, hold: 1500 });
    await hoverLine('- アプリ：Vue 3 + Vite', { ax: 0.35, hold: 1300 });
    await hoverLine('- API：Hono（Node.js）', { ax: 0.35, hold: 1200 });
    await Code.openFile('package.json', { top: 0 });
    Caption.set('LIFF SDK と、LINE 公式の LIFF Mock（ログインなしで LIFF の API を試せる）');
    await hoverLine('"@line/liff": "', { ax: 0.35, hold: 1300 });
    await hoverLine('"@line/liff-mock": "', { ax: 0.35, hold: 1400 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('温泉街の 8 か所。参加者は LINE のアカウントのまま、ミニアプリで参加');
    await hoverLine('- 温泉街の 8 か所のスポット', { hold: 1400 });
    Caption.set('位置情報は誤差の円まで含めてスポットの半径の中で。誤差が大きいときは QR コード');
    await hoverLine('- 位置情報で押す', { hold: 1400 });
    await hoverLine('誤差がスポットの半径より大きいとき', { hold: 1600 });
    await hoverLine('- QR コードで押す', { hold: 1300 });
    await hoverLine('前のスタンプからの移動が速すぎる', { hold: 1400 });
    await hoverLine('同じスポットのスタンプは 1 人 1 個', { hold: 1200 });
    Caption.set('8 か所そろったら抽選（1 人 1 回）。当選は全体で 30 人まで');
    await hoverLine('8 か所そろったら抽選', { hold: 1300 });
    await hoverLine('当選は全体で 30 人まで', { hold: 1500 });
    await hoverLine('- 集計画面：', { hold: 1200 });
    await Code.openFile(MIG1, { top: 0 });
    Caption.set('テーブル：スポット（座標と半径）・LINE の利用者・スタンプ・景品（上限）・応募');
    await hoverLine('radius_m integer', { ax: 0.4, hold: 1300 });
    await hoverLine("method     text NOT NULL CHECK (method IN ('gps', 'qr'))", { ax: 0.45, hold: 1200 });
    await hoverLine('accuracy   double precision', { ax: 0.4, hold: 1300 });
    await hoverLine('  cap  integer NOT NULL', { ax: 0.4, hold: 1200 });
    Caption.set('応募は利用者ごとに 1 行（主キー）：抽選は 1 人 1 回');
    await hoverLine('  user_id  text PRIMARY KEY REFERENCES users', { ax: 0.45, hold: 1500 });
    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('スポットの座標は、実在の場所を指さないよう海の上の架空の座標');
    await hoverLine("(1, 'S1', '駅前の観光案内所'", { ax: 0.4, hold: 1600 });
    await hoverLine("(8, 'S8', '湯の山展望台'", { ax: 0.4, hold: 1200 });
    Caption.set('11/1〜11/6 の参加者 180 人のスタンプも、架空のデータとして作る');
    await hoverLine('FROM generate_series(1, 180) AS i', { ax: 0.4, hold: 1500 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 70 });
    TT.serving(true);
    await TT.add('powershell');
    await Term.run('npm run db:reset', Out('dbReset'), { gap: 90 });
    Issue.ok(termRows(/migrated 001_init|seed: スポット/), 'テーブルと開発用データ');
    await readHold(1800);
    Issue.hide();
  });

  /* 2 — the position check (mistake 1: accuracy ignored), LIFF's QR reader, the app on the phone */
  scene('gps', async () => {
    Caption.step(2);
    skip('10:58');
    await Code.panel(false);
    await collapse('db');
    await Code.openFile(GEO, { top: 0 });
    Caption.set('位置の判定：スポットまでの距離（ハーバサインの式）と半径をくらべる');
    await hoverLine('export function distance(', { ax: 0.35, hold: 1500 });
    await hoverLine('export function canStamp(', { ax: 0.4, hold: 1200 });
    await todo(F.typed.geo, 14);
    await Code.save();
    check(GEO, F.want[GEO][0], 'geo');
    Caption.set('移動の速さ：前のスタンプのスポットから時速 60 km を超えたら押さない（位置の偽装の対策）');
    await hoverLine('export function tooFast(', { ax: 0.4, hold: 1600 });
    await hoverLine('return hours <= 0 || km / hours > MAX_KMH;', { ax: 0.45, hold: 1400 });
    await Code.openFile('server/geo.test.ts', { top: 0 });
    Caption.set('テスト：20 m 先・150 m 先・誤差 1,200 m・45 m 先で誤差 40 m、移動の速さ');
    await hoverLine("it('20 m 先・誤差 10 m", { ax: 0.4, hold: 1100 });
    await hoverLine("it('誤差 1,200 m", { ax: 0.4, hold: 1500 });
    await hoverLine("it('45 m 先・誤差 40 m", { ax: 0.4, hold: 1400 });
    await hoverLine("it('2.3 km を 1 分", { ax: 0.4, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('11:00');
    await Term.run('npm test -- server', Out('unit0'), { gap: 28 });
    Caption.issue('位置の誤差を無視', '誤差 1,200 m の位置でも「押せる」：どこにいるか分からないのに');
    await termScroll(/geo\.test\.ts \(6 tests/);
    Issue.show(termRows(/× (誤差 1,200|45 m 先)/, 760, 120), '2 件が失敗');
    await wait(2600);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(GEO);
    Caption.set('誤差の円まで半径の中か。誤差が半径より大きければ判定せず QR コードへ');
    await retype(F.typed.geoBad[0], F.typed.geoBad[1].trim(), F.typed.geoFix, { kps: 15 });
    await Code.save();
    check(GEO, F.want[GEO][1], 'geo-fix');
    await Code.panel(true, { tall: true });
    skip('11:02');
    await again('npm test -- server', Out('unit1'), { gap: 28 });
    Caption.fixed('9 件とも合格（移動の速さ・QR の署名と期限のテストも）');
    Issue.ok(termRows(/Tests {2}\d+ passed/, 760, 12), '9 件とも合格');
    await readHold(2400);
    Issue.hide();

    // the QR code and the check-in API
    await Code.panel(false);
    await Code.openFile('server/qr.ts', { top: 0 });
    Caption.set('スポットの QR コード：スポットと期限を HMAC-SHA256 で署名（書き換えると署名が合わない）');
    await hoverLine('export function signQr(', { ax: 0.4, hold: 1500 });
    await hoverLine('timingSafeEqual(got, want)', { ax: 0.5, hold: 1400 });
    await hoverLine("if (now > new Date(exp)) return { ok: false, reason: 'expired' };", { ax: 0.5, hold: 1400 });
    await Code.openFile(APPTS, { top: 0 });
    Caption.set('API（Hono）：LIFF の利用者 ID を受け取る。本番は ID トークンを LINE で確かめる');
    await hoverLine("const userId = c.req.header('x-line-user');", { ax: 0.45, hold: 1500 });
    Caption.set('チェックイン：QR なら署名と期限、位置なら canStamp。どちらも移動の速さを確かめる');
    await hoverLine('const v = verifyQr(b.qr, now);', { ax: 0.45, hold: 1300 });
    await hoverLine('const r = canStamp(spot,', { ax: 0.45, hold: 1300 });
    await hoverLine('if (prev && tooFast(prev', { ax: 0.45, hold: 1500 });

    // LIFF: the QR camera of LINE, and the mock
    await collapse('server');
    await Code.openFile(VUE);
    Caption.set('アプリ（Vue）：位置はスマホの位置情報。誤差（accuracy）も一緒に送る');
    await hoverLine('navigator.geolocation.getCurrentPosition(ok, ng', { ax: 0.45, hold: 1500 });
    await hoverLine("'x-line-user': me.value!.userId", { ax: 0.5, hold: 1300 });
    Caption.set('QR コードは LINE のカメラで読む（LIFF の scanCodeV2）。結果をサーバーへ送る');
    await todo(F.typed.qr, 14);
    await Code.save();
    check(VUE, F.want[VUE][0], 'qr');
    await Code.openFile('web/main.ts', { top: 0 });
    Caption.set('開発中は LIFF Mock：LINE アプリの外・ログインなしでも LIFF の API が動く');
    await hoverLine('liff.use(new LiffMockPlugin());', { ax: 0.4, hold: 1600 });
    await hoverLine("liff.$mock.set((p: object)", { ax: 0.5, hold: 1500 });
    await hoverLine('await liff.init(', { ax: 0.4, hold: 1400 });
    await Code.openFile('vite.config.ts', { top: 0 });
    Caption.set('Vite の開発サーバー（4750 番）。/api と /admin は Hono の API（4751 番）へ');
    await hoverLine("proxy: { '/api': 'http://localhost:4751'", { ax: 0.5, hold: 1500 });

    skip('11:05');
    await Code.panel(true);
    await TT.add('api');
    await Term.run('npm run dev:api', Out('api1'), { noPrompt: true, gap: 60 });
    TT.serving(true);
    await TT.add('web');
    await Term.run('npm run dev:web', Out('web1'), { noPrompt: true, gap: 50 });
    TT.serving(true);
    await wait(400);

    // the phone: LINE opens the mini app
    skip('11:07');
    Win.open('emu');
    Caption.set('エミュレーターの LINE でミニアプリを開く（LINE の画面は再現・アプリは本物）');
    LN.consent.classList.add('show');
    await wait(900);
    await Phone.show('book0');
    Caption.set('初めて開くと LINE の同意画面（プロフィール情報）。許可するとミニアプリへ');
    await hoverUi($('.ln-consent li'), { ax: 0.4, hold: 1800 });
    await clickUi($('.ln-consent button'), { kind: 'hand', after: 120 });
    LN.consent.classList.remove('show');
    await wait(500);
    TT.print('api', logLines('apiS1').slice(0, 2));
    Caption.set('スタンプ帳（0 / 8）。LIFF のプロフィール（モックの「テスト利用者」）で API を呼ぶ');
    await Phone.hover('css:.head', 1600);
    await Phone.hover('css:.grid', 1400);
    Caption.set('駅前の観光案内所で、位置情報で押す');
    await tapSpot('S1');
    await Phone.show('s1');
    await Phone.hover('css:.sheet .hint', 1300);
    await Phone.tap('ここでスタンプを押す', { after: 400 });
    await Phone.show('s1ok');
    TT.print('api', logLines('apiS1').slice(2));
    Caption.fixed('スポットの 12 m 先・誤差 15 m：スタンプ 1 個目');
    Issue.ok(pad(P('.note')), 'スタンプを押しました');
    await readHold(1800);
    Issue.hide();
    await TT.pick('api');
    Caption.set('API のログ：チェックイン（201）とスタンプ帳の読み直し');
    Issue.ok(termRows(/POST \/api\/checkins 201|GET \/api\/spots 200/, 760, 10), 'API のログ');
    await readHold(1600);
    Issue.hide();
  });

  /* 3 — a double tap (mistake 2): two stamps */
  scene('double', async () => {
    Caption.step(3);
    skip('11:15');
    Caption.set('足湯ひろばで、ボタンを素早く 2 回押してしまうと…');
    await tapSpot('S2');
    await Phone.show('s2');
    await Phone.tap('ここでスタンプを押す', { after: 40 });
    await Phone.tap('ここでスタンプを押す', { after: 300 });
    await Phone.show('s2double');
    TT.print('api', logLines('apiDouble'));
    Caption.issue('二度押し', 'スタンプが 3 個（押したのは 2 か所）：同じスポットに 2 個');
    Issue.show(pad(P('.count')), '3 / 8 個');
    await wait(2400);
    Issue.hide();
    await Win.switchTo('code');
    await TT.pick('api');
    Caption.set('API のログにも、同じスポットへのチェックインが 2 回とも 201');
    Issue.show(termRows(/POST \/api\/checkins 201/, 760, 12), '2 回とも 201');
    await wait(2000);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.expand('test');
    await Code.openFile('test/api.ts', { top: 0 });
    Caption.set('テストは API のサーバーを起動せず、Hono の app.request で直接呼ぶ（DB はテスト用）');
    await hoverLine('app.request(path, {', { ax: 0.45, hold: 1500 });
    await Code.openFile('test/double-tap.test.ts', { top: 0 });
    Caption.set('テストでも：同じ利用者・同じスポットへ 2 回同時に送る');
    await hoverLine('Promise.all([post(', { ax: 0.45, hold: 1500 });
    await hoverLine('expect(rows[0].n).toBe(1);', { ax: 0.45, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('11:18');
    await Term.run('npm test -- double', Out('tap1'), { gap: 28 });
    Issue.show(termRange(/AssertionError/, /^\+ \d+\s*$/), 'スタンプが 2 個');
    await wait(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await collapse('test');
    await Code.expand('server');
    await Code.openFile(APPTS);
    Caption.set('原因：「押してあるか」を読んでから INSERT。同時に来ると 2 つとも「まだ」と読む');
    const d0 = Code.find(F.typed.insertBad[0].trim()).line;
    await Code.reveal(d0 + 5, 400);
    Issue.show(linesRect(d0, d0 + 5, 900), '読んでから書く', { below: true });
    await wait(2400);
    Issue.hide();
    Caption.set('1 人 1 スポット 1 個をデータベースの一意制約に。INSERT は ON CONFLICT DO NOTHING');
    await collapse('server');
    await Code.expand('db');
    await Code.newFile('db/migrations/002_stamp_once.sql');
    await Code.type(code(F.typed.mig2), { kps: 17 });
    await Code.save({ noStatus: true });
    check('db/migrations/002_stamp_once.sql', F.want['db/migrations/002_stamp_once.sql'], 'mig2');
    await collapse('db');
    await Code.expand('server');
    await Code.openFile(APPTS);
    await retypeN(F.typed.insertBad[0].trim(), F.typed.insertBad.length, F.typed.insertFix, { kps: 20 });
    await Code.save();
    check(APPTS, F.want[APPTS], 'insert');
    Caption.set('2 回目は INSERT が 0 行 → 「押してあります」（200）を返す');
    await hoverLine('ON CONFLICT (user_id, spot_id) DO NOTHING RETURNING id', { ax: 0.5, hold: 1500 });
    await hoverLine("if (!ins.rowCount) return c.json({ status: 'already'", { ax: 0.5, hold: 1300 });
    await Code.openFile(VUE);
    Caption.set('アプリ側も：送っている間はボタンを押せないように');
    const b = Code.find('<button class="btn green" type="button"');
    await Code.reveal(b.line, 400);
    await Code.clickAt(b.line, b.col + '<button class="btn green" type="button"'.length);
    await Code.type(' :disabled="busy"', { kps: 16 });
    await Code.save();
    check(VUE, F.want[VUE][1], 'button');

    skip('11:24');
    await Code.panel(true, { tall: true });
    logPrint('api', 'apiS2');
    TT.print('web', logLines('webS2'));
    skip('11:25');
    await Term.run('npm run db:migrate', Out('migrate2'), { gap: 80 });
    skip('11:26');
    await again('npm test -- double', Out('tap2'), { gap: 28 });
    Caption.fixed('同時の 2 回は 201 と 200（押してあります）、スタンプは 1 個');
    Issue.ok(termRows(/✓ 同じスポットで|Tests {2}1 passed/, 760, 14), '合格');
    await readHold(1800);
    Issue.hide();
    skip('11:27');
    await Phone.show('book2');
    TT.print('api', logLines('apiBook2'));
    Caption.fixed('アプリを開き直すと 2 / 8 個（重複はマイグレーションで 1 個に）');
    Issue.ok(pad(P('.count')), '2 / 8 個');
    await readHold(2400);
    Issue.hide();
    await Phone.hover('css:li[data-spot="S2"]', 1200);
  });

  /* 4 — the draw (mistake 3): more winners than the cap */
  scene('draw', async () => {
    Caption.step(4);
    skip('11:35');
    await Code.panel(false);
    await Code.openFile(DRAW, { top: 0 });
    Caption.set('抽選：8 か所そろった人だけ・1 人 1 回。当たったら景品の当選数を 1 増やす');
    await hoverLine("if (c.mine < c.spots) return { status: 'incomplete'", { ax: 0.45, hold: 1400 });
    await hoverLine("'INSERT INTO entries", { ax: 0.4, hold: 1500 });
    await hoverLine('if (Math.random() >= rate)', { ax: 0.4, hold: 1300 });
    Caption.set('当選なら景品の当選数（won）を読み、上限（cap）未満なら 1 増やす');
    await hoverLine('if (p.won >= p.cap)', { ax: 0.4, hold: 1500 });
    await hoverLine("await db.query('UPDATE prizes SET won = won + 1 WHERE id = $1', [PRIZE]);", { ax: 0.5, hold: 1300 });
    await collapse('server');
    await Code.openFile('vitest.config.ts', { top: 0 });
    Caption.set('テストでは必ず当たる設定（WIN_RATE=1）。DB はテスト用のメモリ上の PGlite');
    await hoverLine("env: { NODE_ENV: 'test'", { ax: 0.55, hold: 1500 });
    await Code.expand('test');
    await Code.openFile('test/draw-race.test.ts', { top: 0 });
    Caption.set('テスト：8 か所そろった 20 人が同時に応募（上限は 5 人）');
    await hoverLine("await db.query('UPDATE prizes SET won = 0, cap = 5", { ax: 0.45, hold: 1400 });
    await hoverLine('const res = await Promise.all(users.map(', { ax: 0.45, hold: 1400 });
    await Code.panel(true, { tall: true });
    await Term.run('npm test -- draw', Out('draw1'), { gap: 28 });
    const m = plain('draw1').match(/\+\s+"当選の返事": (\d+)/);
    Caption.issue('当選数の上限', `上限 5 人のはずが、${m ? m[1] : '?'} 人に「当選」：上限を読んでから増やしていた`);
    Issue.show(termRange(/AssertionError/, /^\s*\}\s*$/), '上限を超えた');
    await wait(2600);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await collapse('test');
    await Code.expand('server');
    await Code.openFile(DRAW);
    Caption.set('上限の確かめと +1 を、1 本の UPDATE（won < cap のときだけ）にする');
    await retype(F.typed.drawBad[0].trim(), F.typed.drawBad[F.typed.drawBad.length - 1].trim(), F.typed.drawFix, { kps: 19 });
    await Code.save();
    check(DRAW, F.want[DRAW], 'draw');
    Caption.set('UPDATE が 0 行なら上限に達していた → はずれ（データベースが 1 行ずつ確かめる）');
    await hoverLine('WHERE id = $1 AND won < cap RETURNING name', { ax: 0.55, hold: 1600 });
    await hoverLine("if (!won.rowCount) return { status: 'lose', soldOut: true };", { ax: 0.5, hold: 1300 });
    skip('11:42');
    await Code.panel(true, { tall: true });
    logPrint('api', 'apiS3');
    skip('11:43');
    await again('npm test -- draw', Out('draw2'), { gap: 28 });
    Caption.fixed('20 人が同時に応募しても、当選は 5 人で止まる');
    Issue.ok(termRows(/✓ 8 か所そろった|Tests {2}1 passed/, 760, 14), '合格');
    await readHold(2000);
    Issue.hide();
  });

  /* 5 — through the app: indoors → QR, a too-fast move, eight stamps, the draw; the organisers' tally */
  scene('final', async () => {
    Caption.allDone();
    skip('11:55');
    await Code.panel(false);
    Caption.set('湯けむり橋のそば。屋内で位置の誤差が 650 m だと…');
    await tapSpot('S3');
    await Phone.show('s3');
    await Phone.tap('ここでスタンプを押す', { after: 400 });
    await Phone.show('s3low');
    Caption.set('判定できないので QR コードを案内。スポットの QR を LINE のカメラで読む');
    Issue.show(pad(P('.note')), '誤差 650 m');
    await wait(2000);
    Issue.hide();
    await Phone.tap('QR コードを読み取る', { after: 200 });
    LN.scan.classList.add('show');
    await wait(1500);
    LN.scan.classList.remove('show');
    await Phone.show('s3qr');
    TT.print('api', logLines('apiS3qr'));
    Caption.fixed('QR コード（スポット・期限つきの署名）で 3 個目');
    Issue.ok(pad(P('.note')), 'QR で押しました');
    await readHold(1500);
    Issue.hide();

    skip('11:56');
    Caption.set('1 分後、1.5 km 先の展望台で押そうとすると…');
    await tapSpot('S8');
    await Phone.tap('ここでスタンプを押す', { after: 400 });
    await Phone.show('s8fast');
    TT.print('api', logLines('apiFast'));
    Caption.fixed('移動が速すぎる（時速 60 km 超）：位置の偽装・共有を断る');
    Issue.ok(pad(P('.note')), '移動が速すぎます');
    await readHold(1800);
    Issue.hide();

    skip('12:40');
    await Phone.show('book7');
    Caption.set('温泉街を歩いて 7 か所。最後の展望台へ');
    await wait(1600);
    skip('12:50');
    await tapSpot('S8');
    await Phone.tap('ここでスタンプを押す', { after: 400 });
    await Phone.show('s8ok');
    Caption.set('8 か所そろって、抽選に応募できる');
    await wait(1100);
    skip('12:51');
    await Phone.tap('css:.btn.gold', { after: 400 });
    await Phone.show('drawn');
    TT.print('api', logLines('apiEnd'));
    const win = !!Phone.find('css:.win');
    Caption.fixed(win ? '当選！ 観光案内所で景品を受け取る' : 'はずれ（当選は 3 割）。結果はその場で分かる');
    Issue.ok(pad(P('.win, .lose')), win ? '当選' : 'はずれ');
    await readHold(2000);
    Issue.hide();
    await Win.switchTo('code');
    await Code.panel(true);
    await TT.pick('api');
    Caption.set('API のログ：8 か所目のチェックイン（201）と抽選の応募');
    Issue.ok(termRows(/POST \/api\/draw 200|POST \/api\/checkins 201/, 760, 10), '応募');
    await readHold(1600);
    Issue.hide();

    // the organisers' tally in Chrome
    skip('12:53');
    await Code.panel(false);
    await Code.expand('server');
    await Code.openFile('server/admin.ts', { top: 0 });
    Caption.set('運営の集計画面：スポットごとの数は FILTER で位置情報・QR に分けて 1 本の SQL');
    await hoverLine("count(st.id) FILTER (WHERE st.method = 'gps')::int AS gps", { ax: 0.5, hold: 1500 });
    await hoverLine("return '\\uFEFF' + ['日時,利用者 ID,スポット", { ax: 0.5, hold: 1500 });
    await Win.switchTo('browser');
    Browser.nav('admin', { url: 'localhost:4750/admin', title: WEB.titles ? WEB.titles.admin || '集計' : '集計', page: 'admin', fav: 'app' });
    await Admin.show('admin');
    Caption.set('運営（観光協会）の集計：スポットごとのスタンプ（位置情報・QR）、8 か所達成、当選');
    const ad = (sel) => () => { const d = Admin.doc && Admin.doc('admin'); const e = d && d.querySelector(sel); return e ? screenRect(e) : null; };
    Issue.ok(ad('.cards'), '参加者・スタンプ・達成・当選');
    await readHold(2800);
    Issue.hide();
    Caption.set('スポットごとのスタンプ（位置情報・QR）。駅前から遠いスポットほど少ない');
    await hoverUi(Admin.find('css:tr[data-spot="S1"]'), { ax: 0.3, hold: 1400 });
    await hoverUi(Admin.find('css:tr[data-spot="S5"]'), { ax: 0.3, hold: 1300 });
    await hoverUi(Admin.find('css:tr[data-spot="S8"]'), { ax: 0.3, hold: 1400 });
    await clickUi(Admin.find('css:header a'), { kind: 'hand', after: 120 });
    await Browser.download('stamps.csv', `${Math.max(1, Math.round(R.csv.bytes / 1024))} KB`);
    Caption.set('CSV（日時・利用者 ID・スポット・方法・誤差）をダウンロード');
    await wait(1600);
    // the downloaded CSV opened in VS Code (Ctrl+O): the rows the API returned
    await Win.switchTo('code');
    await Keycap.show(['Ctrl', 'O'], 700);
    const csv = R.csv.text.replace(/^﻿/, '').replace(/\r/g, '').replace(/\n$/, '');
    Code.addFile('Downloads/stamps.csv', csv, { silent: true });
    await Code.openFile('Downloads/stamps.csv', { top: 0 });
    Caption.set('Excel でも開けるよう BOM つき。今日の「テスト利用者」の 8 か所は最後の行に');
    await hoverLine('日時,利用者 ID,スポット', { ax: 0.4, hold: 1400 });
    const rows = csv.split('\n').length;
    await Code.scrollTo(Math.max(0, rows - 24), 900);
    await hoverLine('U-dev-0001,S3', { ax: 0.4, hold: 1700 });

    skip('12:56');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('npm test', Out('testAll'), { gap: 22 });
    Caption.set('テスト 11 件すべて合格：位置の判定・QR・移動の速さ・二度押し・抽選の上限');
    Issue.ok(termRows(/Test Files|Tests {2}/, 760, 8), '11 件とも合格');
    await readHold(2400);
    Issue.hide();
    Caption.set('位置の誤差・二度押し・同時の応募まで確かめた、LINE ミニアプリのスタンプラリーに');
    await wait(4500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + 'みほん温泉 湯めぐりスタンプ このサービスは、あなたの次の情報へのアクセスを求めています。プロフィール情報（表示名・ID）必須 許可する QR コードを枠の中に合わせてください ⋯✕',
    async prepare() {
      Term.keep = 320;
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 390, h: 760 }, scale: 0.9, status: { bg: '#ffffff', light: false }, nav: { bg: '#f7f1e8', light: false } });
      lineChrome();
      await Phone.preload(Object.keys(APP.pages));
      Admin = new Snap(WEB, $('#adminPage'), { cls: 'mb-sf' });
      await Admin.preload(Object.keys(WEB.pages));
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'admin', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('admin');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
