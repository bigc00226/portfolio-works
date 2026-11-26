/*
 * Timeline: もちかえり — a takeout ordering app (self-developed, for restaurants' takeout; the shop, menu and orders are
 * fictional). A slice of the work on 2026-11-02: the cart's calculation (tax included, reduced rate 8%: the tax is
 * worked out once per rate — the first version rounded per item: 73 instead of 74 yen) → the app on the Android
 * emulator → pickup slots (a 5-item cart could pick a slot with 3 left: the server's check answered 409) → the order
 * reaches the store board in real time → the status does not reach the app (it subscribed with the order number, not
 * the id) → ready (push notification) → handed over → tests, commit.
 * Real: the code (movie-work/app-takeout-order/mochikaeri), every test run, the server's log, the git commit, the app's
 * screens (react-native-web renders of the real Expo code, js/app-snapshot.js) and the store board (js/board-snapshot.js)
 * — all from tools/snapshots/app-takeout-order/capture.mjs. Reconstructed: the Expo CLI / Metro output (its QR code is
 * real, qrcode-terminal), the emulator window and Android's own parts (status bar, dialogs, the notification), the
 * push delivery and its log line. See docs/videos/app-takeout-order.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const { Phone, TermTabs, Expo, Snap } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT, BOARD = window.BOARD_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\mochikaeri';
  const BOARD_URL = 'http://localhost:3000/board';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Board = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code) */
  const JA = {
    '消費税（内税）は1点ずつ計算して合計': [{ r: 'shouhizei(uchizei)ha', segs: ['消費税', '（', '内税', '）は'] }, { r: '1tenzutsukeisansitegoukei', segs: ['1点ずつ', '計算して', '合計'] }],
    '内消費税は税率ごとに1回だけ切り捨て（レジの例：': [{ r: 'uchishouhizeihazeiritsugotoni', segs: ['内消費税は', '税率', 'ごとに'] }, { r: '1kaidakekirisute(rejinorei:', segs: ['1回だけ', '切り捨て', '（', 'レジの', '例', '：'] }],
    '円': { r: 'en', segs: ['円'] },
    '→': { r: 'migi', segs: [{ c: ['右', '→'], p: 1 }] },
    '円）': { r: 'en)', segs: ['円', '）'] },
    'カートの品数がまるごと入る枠だけ選べる': [{ r: 'ka-tonohinsuuga', segs: ['カートの', '品数が'] }, { r: 'marugotohairuwakudakeeraberu', segs: ['まるごと', '入る', '枠だけ', '選べる'] }],
    'カートの品数が残りより多い枠は選べない': [{ r: 'ka-tonohinsuuga', segs: ['カートの', '品数が'] }, { r: 'nokoriyoriooiwakuhaerabenai', segs: ['残りより', '多い', '枠は', '選べない'] }],
  };
  const FIX_COMMENT = [{ r: 'shouhizeihazeiritsugotono', segs: ['消費税は', '税率', 'ごとの'] }, { r: 'goukeikara1kaidakekeisansi,', segs: ['合計から', '1回だけ', '計算し、'] }, { r: 'hasuuhakirisute(inboisuseidonoru-ru)', segs: ['端数は', '切り捨て', '（', 'インボイス', '制度の', 'ルール', '）'] }];
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'ka-tonokeisan(uchishouhizeiha', segs: ['カートの', '計算', '（', '内消費税は'] }, { r: 'zeiritsugotoni1kai)', segs: ['税率', 'ごとに', '1回', '）'] },
    { r: '/uketoriwakunohantei', segs: ['・', '受け取り', '枠の', '判定'] }, { r: '/chuumonjoukyounokoudoku', segs: ['・', '注文', '状況の', '購読'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const cb = lines(A.cartBug);
  const c0 = cb.findIndex((l) => l.startsWith('export function calcCart('));
  let c1 = cb.length - 1;
  while (cb[c1] !== '}') c1--;
  const CALC_BODY = cb.slice(c0 + 1, c1);
  const TAX_BUG = 'priced.filter((l) => l.taxRate === rate).reduce((s, l) => s + includedTax(l.unit, rate) * l.qty, 0)';
  const blocks = (t) => t.replace(/\n$/, '').split('\n\n').map(lines);
  const TB = blocks(A.cartTest);                     // [imports, test1, tax test, test3, test4]
  const ST = lines(A.slotsTest);
  const s0 = ST.findIndex((l) => l.startsWith("test('カートの品数が"));
  let s1 = s0;
  while (ST[s1] !== '});') s1++;
  const SLOT_TEST = ST.slice(s0, s1 + 1);

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    if (/^✔/.test(l)) return `<span class="tg">✔</span>${e.slice(1)}`;
    if (/^✖/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^ℹ/.test(l)) return `<span class="tc">ℹ</span>${e.slice(1)}`;
    if (/^\s+\+ actual - expected/.test(l)) return e.replace('+ actual', '<span class="tg">+ actual</span>').replace('- expected', '<span class="tr">- expected</span>');
    if (/^\s+\+\s/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s+-\s/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^> /.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^Restarting /.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\[server\]/.test(l)) return e.replace('[server]', '<span class="tc">[server]</span>');
    if (/^\[ws\]/.test(l)) return e.replace('[ws]', '<span class="tm">[ws]</span>');
    if (/^\[push\]/.test(l)) return e.replace('[push]', '<span class="tm">[push]</span>');
    if (/^\[api\]/.test(l)) return e.replace(/ (2\d\d) /, ' <span class="tg">$1</span> ').replace(/ (4\d\d) /, ' <span class="ty">$1</span> ');
    if (/^\[seed\]/.test(l)) return e.replace('[seed]', '<span class="tc">[seed]</span>');
    return e;
  };
  const out = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const SRV = O.server.filter((l) => l.line.trim() !== '');
  // (the capture tool read the order back once — a request of the tool, not of the app or the board: left out)
  const srv = (phase, from = 0, to) => SRV.filter((l) => l.phase === phase && !(phase === 'cooking' && /GET \/api\/orders /.test(l.line))).slice(from, to).map((l) => colour(l.line));
  const PUSH_LINE = colour('[push] 200 ご注文の準備ができました');   // RECONSTRUCTED: delivery needs a real device's push token

  /* ------------------------------------------------------------------ helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const RU = (els, pad = 0) => () => {
    const rs = (typeof els === 'function' ? els() : els).filter(Boolean).map(screenRect);
    if (!rs.length) return null;
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top)), r2 = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
    return { left: l - pad, top: t - pad, width: r2 - l + pad * 2, height: b - t + pad * 2 };
  };
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left - 4, top: x.top - 2, width: Math.min(x.width, w) + 8, height: y.bottom - x.top + 4 };
  };
  /** terminal lines matching a..b (regexps) */
  const termRect = (a, b = a, pad = 3) => () => {
    const rows = [...document.querySelectorAll('#vsTerm > div')];
    const i = rows.findIndex((d) => a.test(d.textContent));
    let j = -1;
    for (let k = rows.length - 1; k >= 0; k--) if (b.test(rows[k].textContent)) { j = k; break; }
    if (i < 0 || j < 0) return null;
    const t = $('#vsTerm').getBoundingClientRect();
    const r1 = rows[i].getBoundingClientRect(), r2 = rows[j].getBoundingClientRect();
    const top = Math.max(r1.top, t.top), bottom = Math.min(r2.bottom, t.bottom);
    if (bottom - top < 6) return null;
    const w = Math.max(...rows.slice(i, j + 1).map((d) => { const s = document.createRange(); s.selectNodeContents(d); return s.getBoundingClientRect().width; }));
    return { left: r1.left - pad, top: top - pad, width: Math.min(w, t.width - 30) + pad * 2 + 6, height: bottom - top + pad * 2 };
  };
  /** scrolls the terminal so the line matching `re` is near the top (as with the mouse wheel) */
  async function termScroll(re, ms = 700, above = 2) {
    const box = $('#vsTerm');
    const rows = [...box.children];
    const i = rows.findIndex((d) => re.test(d.textContent));
    if (i < 0) return;
    const from = box.scrollTop, to = Math.max(0, rows[Math.max(0, i - above)].offsetTop - box.offsetTop - 4);
    await D.tween(ms, (k) => { box.scrollTop = from + (to - from) * k; }, D.Ease.inOut);
  }
  async function collapse(path) {
    const n = Code.tree.find((x) => x.path === path);
    if (!n || !n.open) return;
    await clickUi(Code.node(path), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(180);
  }
  async function hover(el, ms = 800, o = {}) { const e = typeof el === 'function' ? el() : el; if (e) await hoverUi(e, { hold: ms, ...o }); else await wait(ms); }
  /** a tap on the emulator: the app screen that follows is the next capture */
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  async function board(key) { await Board.show(key); }
  const BE = (sel) => () => Board.el(sel);
  /** VS Code: the TypeScript files show TypeScript in the status bar */
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx?$/.test(path)) $('#vsLang').textContent = path.endsWith('x') ? 'TypeScript JSX' : 'TypeScript'; return r; };
  const BELL = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('もちかえり：飲食店のテイクアウト注文アプリ（自主開発）。今日はカートの計算・受け取り枠・注文状況の反映');
    await hover(Code.lineEl(3), 1200, { ax: 0.35 });
    const l = Code.findLine(/内消費税は税率ごとの合計から1回だけ/);
    if (l >= 0) { await hover(Code.lineEl(l), 700, { ax: 0.3 }); Issue.ok(linesRect(l, l + 1, 1060), '内消費税は税率ごとの合計から1回だけ計算し、切り捨て'); await hold(2600); Issue.hide(); }
    const k = Code.findLine(/12品まで/);
    if (k >= 0) { await hover(Code.lineEl(k), 700, { ax: 0.3 }); Issue.ok(linesRect(k, k, 900), '1つの枠でキッチンが作れるのは 12品まで'); await hold(2000); Issue.hide(); }
    const w = Code.findLine(/アプリは自分の注文だけを購読/);
    if (w >= 0) { await hover(Code.lineEl(w), 900, { ax: 0.3 }); }
    Caption.set('メニュー（packages/shared/src/menu.ts）：価格は税込、テイクアウトなので税率はすべて 8%');
    await Code.openFile('packages/shared/src/menu.ts', { top: 0 });
    const g = Code.findLine(/label: '大盛り'/);
    if (g >= 0) { await Code.reveal(g + 8, 600); await hover(Code.lineEl(g), 900, { ax: 0.3 }); Issue.ok(linesRect(g - 4, g + 12, 760), 'オプション：ご飯の量（1つ選択）・トッピング（複数）'); await hold(2200); Issue.hide(); }
    const m = Code.findLine(/id: 'karaage-bento'/);
    if (m >= 0) { await Code.reveal(m + 4, 600); await hover(Code.lineEl(m), 900, { ax: 0.55 }); Issue.ok(linesRect(m, m + 4, 1180), 'price は税込・taxRate: 8'); await hold(2200); Issue.hide(); }
    Caption.set('計算はアプリとサーバーで同じものを使う（packages/shared）。カートの計算 calcCart はまだ空');
    await Code.openFile(P.cart, { top: 0 });
    const it = Code.findLine(/export const includedTax/);
    if (it >= 0) { await hover(Code.lineEl(it), 900, { ax: 0.5 }); Issue.ok(linesRect(it - 1, it, 1100), '税込価格に含まれる消費税（1円未満は切り捨て）'); await hold(2000); Issue.hide(); }
    const up = Code.findLine(/export function unitPrice/);
    if (up >= 0) { await Code.reveal(up + 6, 600); await hover(Code.lineEl(up), 800, { ax: 0.4 }); }
    await collapse('docs');
    const s = Code.findLine(/export function calcCart\(/);
    await Code.reveal(s + 1, 700);
    Issue.show(linesRect(s, s + 2, 700), 'calcCart：これから');
    await hold(1800);
    Issue.hide();
  });

  /* 2 — calcCart and its tests */
  scene('cart', async () => {
    Caption.step(2);
    skip('16:03');
    Caption.set('calcCart：行ごとに単価（オプション込み）を出し、税率ごとに合計して内消費税を計算');
    const s = Code.findLine(/export function calcCart\(/);
    await Code.selectLines(s + 1, s + 1);
    await Code.type(K.codeScript(CALC_BODY, JA), { kps: 17 });
    await Code.save();
    check(P.cart, A.cartBug, 'cart-bug');
    const t = Code.findLine(/tax: priced\.filter/);
    if (t >= 0) { Issue.ok(linesRect(t - 4, t, 1100), '税率ごとの対象額と消費税'); await hold(1600); Issue.hide(); }
    skip('16:08');
    Caption.set('単体テスト（node:test）：仕様にあるレジの例（1,010円 → 内消費税 74円）から');
    await Code.newFile(P.cartTest);
    await Code.type(K.codeScript([...TB[0], '', ...TB[2]], JA), { kps: 18 });
    // (cut) the other three tests are the same shape
    skip('16:12');
    Code.insertLines(TB[0].length + 1, [...TB[1], '']);
    Code.insertLines(Code.files[P.cartTest].lines.length, ['', ...TB[3], '', ...TB[4], '']);
    await wait(700);
    await Code.save({ noStatus: true });
    check(P.cartTest, A.cartTest, 'cart-test');
    const ex = Code.findLine(/tax: 74 \}\]\);/);
    if (ex >= 0) { await hover(Code.lineEl(ex), 900, { ax: 0.5 }); Issue.ok(linesRect(ex - 1, ex, 1000), '390円×2 ＋ 230円 ＝ 1,010円 → 内消費税 74円'); await hold(1800); Issue.hide(); }
    Caption.set('テストを実行（npm test：共有パッケージとサーバーのテスト）');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 22 });
    Caption.issue('計算ミス', 'レジの例で内消費税が 73円（正しくは 74円）：1点ずつ切り捨ててから足していた');
    await termScroll(/^\s*\+ actual - expected/, 800, 4);
    Issue.show(termRect(/\+ actual - expected/, /tax: 74/), '1点ずつ切り捨て → 73円');
    await hold(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // the fix: once per rate, from the rate's total
    Caption.set('インボイスの端数処理：税率ごとの合計から1回だけ計算して切り捨てる');
    await Code.openFile(P.cart);
    await Code.overwrite('消費税（内税）は1点ずつ計算して合計', FIX_COMMENT, { kps: 16 });
    await Code.overwrite(TAX_BUG, [{ direct: 'includedTax(amount, rate)' }], { kps: 18 });
    await Code.save();
    check(P.cart, A.cart, 'cart-fix');
    await Term.run('npm test', out(O.tests.t2), { gap: 30 });
    Caption.fixed('8件すべて成功：1,010円 → 内消費税 74円');
    Issue.ok(termRect(/ℹ tests 8/, /ℹ fail 0/), 'tests 8 ・ pass 8 ・ fail 0');
    await hold(2200);
    Issue.hide();
    Caption.set('サーバーも注文の確定で同じ calcCart を使い、金額を計算し直す（アプリから届いた金額は使わない）');
    await Code.openFile('server/src/orders.ts', { top: 0 });
    const cc = Code.findLine(/const cart = calcCart\(input\.lines\)/);
    if (cc >= 0) { await Code.reveal(cc, 600); await hover(Code.lineEl(cc), 900, { ax: 0.35 }); Issue.ok(linesRect(cc - 1, cc, 1000), 'calcCart（packages/shared）'); await hold(2200); Issue.hide(); }
  });

  /* 3 — the server, the store board, the app on the emulator */
  scene('app', async () => {
    Caption.step(3);
    skip('16:21');
    Caption.set('開発用の注文データ（架空の 41件）を入れて、API サーバーを起動（保存すると自動で再起動：node --watch）');
    await Term.run('npm run seed', out(O.seed), { gap: 40 });
    await Code.openFile('server/src/seed.ts', { top: 0 });
    const up = Code.findLine(/const UPCOMING/);
    if (up >= 0) { await Code.reveal(up + 7, 600); await hover(Code.lineEl(up + 3), 900, { ax: 0.4 }); Issue.ok(linesRect(up + 3, up + 5, 820), '17:00 は 9品・17:15 は 10品・17:30 は 12品（満席）'); await hold(2400); Issue.hide(); }
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(600);
    // the store board in Chrome
    Caption.set('お店側の注文ボード：今日の注文を受け取り時間順に。新しい注文と変更は WebSocket で即時に届く');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000/board', { after: 100 });
    Browser.loading('board', true);
    await board('board');
    Browser.nav('board', { title: BOARD.pages.board.title, url: BOARD_URL, page: 'board', fav: 'dev' });
    await wait(400);
    Browser.loading('board', false);
    await TermTabs.out('server', srv('app'));
    await hover(BE('.col[data-status="received"] h2'), 900);
    Issue.ok(R(BE('.cols'), 2), '受付 → 調理中 → 受け取り待ち（ボタンで進める）');
    await hold(2200);
    Issue.hide();
    await hover(BE('#conn'), 900);
    // Expo: Metro and the emulator
    Caption.set('アプリは Expo（開発ビルド）。Metro を起動して、Android エミュレーターで開く');
    await Win.switchTo('code');
    await Code.openFile('app/.env', { top: 0 });
    Issue.ok(linesRect(0, 1, 760), 'エミュレーターから見た PC の localhost は 10.0.2.2');
    await hold(2200);
    Issue.hide();
    await TermTabs.add({ id: 'expo', name: 'expo', cwd: ROOT });
    await Term.run('cd app', [], { kps: 12 });
    TermTabs.get('expo').cwd = ROOT + '\\app';
    Term.prompt = `PS ${ROOT}\\app> `;
    await Term.run('npx expo start', Expo.startLines({ cwd: ROOT + '\\app', qr: O.qr, url: O.devUrl, devBuild: true, env: ['.env', 'EXPO_PUBLIC_API_URL'] }), { gap: 26, noPrompt: true });
    TermTabs.busy('expo', true);
    await hold(900);
    await Keycap.show(['A'], 500);
    await Term.out(Expo.openLines({ url: 'exp+mochikaeri://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 120 });
    Win.open('emu');
    Phone.splash({ bg: '#e8590c', img: 'assets/splash-icon.webp', size: 168 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(900);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1186, ms: 6382, dur: 3400, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('menu');
    Phone.splash(false);
    await wait(700);
    mark('app');
    // menu → item → options → cart
    Caption.set('メニュー → 商品 → オプション（ご飯の量・トッピング）→ 数量 → カートへ');
    await hover(PE('テイクアウト注文'), 700);
    await Phone.drag(420, { ms: 900 });
    await wait(700);
    await Phone.drag(-420, { ms: 800 });
    await tap('唐揚げ弁当', 'item-karaage', { after: 600 });
    await tap('大盛り', 'item-karaage-large');
    await tap('唐揚げ1個', 'item-karaage-topping');
    await tap('css:[aria-label="増やす"]', 'item-karaage-2', { after: 500 });
    Issue.ok(R(PE('カートに入れる'), 10), '(690 + 大盛り 60 + 唐揚げ 120) × 2 = 1,740円');
    await hold(2200);
    Issue.hide();
    await tap('カートに入れる', 'menu-cart1', { after: 600 });
    await Phone.drag(560, { ms: 900 });
    await tap('唐揚げ（3個）', 'item-k3', { after: 500 });
    await tap('css:[aria-label="増やす"]', 'item-k3-2');
    await tap('カートに入れる', 'menu-cart2', { after: 500 });
    await tap('豚汁', 'item-tonjiru', { after: 500 });
    await tap('カートに入れる', 'menu-cart3', { after: 500 });
    await hover(PE('カートを見る'), 700);
    await tap('カートを見る', 'cart', { after: 600 });
    Caption.set('カート：アプリも同じ calcCart で計算（注文の確定時はサーバーが計算し直す）');
    const taxEl = () => Phone.find(/^（8%対象 ¥2,750/, { press: false });
    await hover(taxEl, 900);
    Issue.ok(R(taxEl, 6), '8%対象 ¥2,750 ・ 内消費税 ¥203');
    await hold(2600);
    Issue.hide();
    D.Win.front('code');
    await Code.openFile('app/src/cart.tsx', { top: 0 });
    const u = Code.findLine(/useMemo\(\(\) => calcCart\(lines\)/);
    if (u >= 0) { await Code.reveal(u, 600); Issue.ok(linesRect(u - 1, u, 1000), 'packages/shared の calcCart'); await hold(2000); Issue.hide(); }
    await Code.openFile('app/src/screens/ItemScreen.tsx', { top: 0 });
    const un = Code.findLine(/const unit = unitPrice\(item, options\)/);
    if (un >= 0) { await Code.reveal(un, 600); await hover(Code.lineEl(un), 800, { ax: 0.4 }); Issue.ok(linesRect(un - 2, un, 1150), '単価も共有の unitPrice（普通盛りの +0円 は行に残さない）'); await hold(2400); Issue.hide(); }
  });

  /* 4 — pickup slots: a 5-item cart could pick a slot with 3 left */
  scene('pickup', async () => {
    Caption.step(4);
    skip('16:34');
    Caption.set('受け取り時間：15分ごとの枠と残りの品数（サーバーの /api/slots?count=5）');
    await tap('受け取り時間を選ぶ', 'pickup-bug', { after: 700 });
    await TermTabs.out('server', srv('pickup', 0, 1));
    await hover(PE('17:00'), 700);
    await hover(PE('17:15'), 700);
    await tap('17:00', 'pickup-bug-1700', { after: 500 });
    await tap('注文を確定する', null, { after: 200 });
    // the first order: Android asks for the notification permission (expo-notifications)
    await Phone.dialog({ icon: BELL, title: '「もちかえり」に通知の送信を許可しますか？', buttons: ['許可', '許可しない'], center: true, stack: true });
    await hold(900);
    await Phone.tapDialog('許可');
    await TermTabs.out('server', srv('pickup', 1));
    await Phone.show('pickup-bug-after');
    const al = (O.alerts && O.alerts[0]) || { title: '注文できませんでした', message: '' };
    await Phone.dialog({ title: al.title, message: al.message, buttons: ['OK'], accent: '#2c5f8a' });
    Caption.issue('枠の判定', '5点の注文なのに、残り3品の 17:00 が選べた（確定したときにサーバーが 409 で止めた）');
    await hold(2600);
    await TermTabs.show('server');
    Issue.show(termRect(/POST \/api\/orders 409/), '409：17:00 の枠は満席');
    await hold(2600);
    Issue.hide();
    await Phone.tapDialog('OK');
    Caption.set('サーバーは確定のときに枠の残りをトランザクションの中で確かめていた → 二重予約にはならず 409');
    await Code.openFile('server/src/orders.ts', { top: 0 });
    const bi = Code.findLine(/db\.exec\('BEGIN IMMEDIATE'\)/);
    if (bi >= 0) { await Code.reveal(bi + 3, 600); await hover(Code.lineEl(bi + 3), 900, { ax: 0.4 }); Issue.ok(linesRect(bi - 1, bi + 3, 1150), '残りの確認から登録までを1つのトランザクションに'); await hold(2600); Issue.hide(); }
    // the cause: the list the app shows
    Caption.set('アプリは available が false の枠を押せなくしている → available を作るのは共有の pickupSlots');
    await Code.openFile('app/src/screens/PickupScreen.tsx', { top: 0 });
    const dis = Code.findLine(/disabled=\{!sl\.available\}/);
    if (dis >= 0) { await Code.reveal(dis, 600); Issue.ok(linesRect(dis, dis, 1150), 'disabled={!sl.available}'); await hold(2000); Issue.hide(); }
    Caption.set('原因：「残りが 1品でもあれば選べる」になっていた。カートの品数がまるごと入る枠だけを選べるように');
    await Code.openFile(P.slots, { top: 0 });
    const a = Code.findLine(/available: remaining > 0/);
    await Code.reveal(a, 600);
    Issue.show(linesRect(a - 1, a, 1000), 'remaining > 0');
    await hold(2000);
    Issue.hide();
    // the test first: it fails on this code
    Caption.set('先にテスト：残り3・2・0 の枠は、5点の注文では選べない');
    await Code.openFile(P.slotsTest, { top: 0 });
    const at = Code.findLine(/^const at = /);
    const atLine = Code.files[P.slotsTest].lines[at];
    await Code.clickAt(at, atLine.length);
    await Code.type(K.codeScript(['', ...SLOT_TEST], JA, { after: atLine }), { kps: 18 });
    await Code.save();
    check(P.slotsTest, A.slotsTest, 'slots-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3a), { gap: 20 });
    await termScroll(/^\s*\+ actual - expected/, 800, 3);
    Issue.show(termRect(/\+ actual - expected/, /^\s+-\s+false/), '17:00・17:15 が選べる（true）になっている');
    await hold(2600);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('pickupSlots を直す：カートの品数が残りに入るか（remaining >= cartCount）');
    await Code.openFile(P.slots);
    await Code.overwrite('残りがある枠は選べる', JA['カートの品数がまるごと入る枠だけ選べる'], { kps: 16 });
    await Code.overwrite('remaining > 0', [{ direct: '>= cartCount' }], { offset: 10, len: 3, kps: 16 });
    await Code.save();
    check(P.slots, A.slots, 'slots-fix');
    await Term.run('npm test', out(O.tests.t3), { gap: 22 });
    Issue.ok(termRect(/ℹ tests 9/, /ℹ fail 0/), '追加したテストも含めて 9件成功');
    await hold(1800);
    Issue.hide();
    // node --watch restarted the server; Metro hot-reloaded the shared module in the app
    await TermTabs.out('expo', [Expo.bundledLine({ ms: 57, modules: 1 })]);
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-slots'), { gap: 60 });
    Issue.ok(termRect(/^Restarting/, /本日の注文/), '保存で自動的に再起動（node --watch）');
    await hold(1800);
    Issue.hide();
    // the app again
    Caption.set('アプリで空き状況を更新');
    await tap('css:[aria-label="空き状況を更新"]', 'pickup-fixed', { after: 500 });
    await TermTabs.out('server', srv('pickup-fixed'));
    Caption.fixed('17:00（残り3）・17:15（残り2）は選べなくなった。5点が入る 17:45 から');
    Issue.ok(RU(() => [Phone.find('17:00'), Phone.find('17:15')], 6), '5点が入らない枠');
    await hold(2400);
    Issue.hide();
    await hover(PE(/^5点のご注文です/), 1100, { ax: 0.4 });
    await tap('17:45', 'pickup-1745', { after: 500 });
  });

  /* 5 — the order reaches the store board */
  scene('order', async () => {
    Caption.step(5);
    skip('16:40');
    Caption.set('注文を確定 → お店の注文ボードに届くか（Chrome をエミュレーターの横に）');
    await Win.switchTo('browser');
    await hover(BE('.col[data-status="received"] .list'), 800, { ay: 0.7 });
    await tap('注文を確定する', 'order-received', { anim: 'fade', after: 200 });
    await board('board-new');
    await TermTabs.out('server', srv('order'));
    mark('order');
    Caption.set('ボードに即時に表示（WebSocket）。アプリは「受付済み」・注文番号 #1042');
    Issue.ok(R(BE('article[data-id="42"]'), 4), '新しい注文 #1042（17:45・5点・¥2,750）');
    await hold(2600);
    Issue.hide();
    await hover(PE('#1042'), 900);
    await hover(PE('受付済み'), 900);
    // the server: created → sent to the board
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.ok(termRect(/order\.created #1042/, /POST \/api\/orders 201/), 'POST 201 → ボードへ配信（1 clients）');
    await hold(2200);
    Issue.hide();
    Caption.set('配信（server/src/index.ts）：ボードには注文の内容、アプリには自分の注文の状態だけ（名前・電話番号は送らない）');
    await collapse('app');
    await Code.openFile('server/src/index.ts', { top: 0 });
    const bc = Code.findLine(/^function broadcast\(/);
    if (bc >= 0) { await Code.reveal(bc + 6, 600); await hover(Code.lineEl(bc + 5), 900, { ax: 0.45 }); Issue.ok(linesRect(bc + 4, bc + 5, 1150), 'board：注文（push トークン以外）／ アプリ：id と状態'); await hold(2600); Issue.hide(); }
    Caption.set('ボード（server/public/board.js）：WebSocket で届いた注文を一覧に入れ、新しい注文には「NEW」の印');
    await Code.openFile('server/public/board.js', { top: 0 });
    const om = Code.findLine(/ws\.onmessage = /);
    if (om >= 0) { await Code.reveal(om + 6, 600); await hover(Code.lineEl(om + 4), 900, { ax: 0.4 }); Issue.ok(linesRect(om, om + 8, 900), 'order.created / order.status をそのまま反映'); await hold(2400); Issue.hide(); }
    await collapse('server/public');
    await Win.switchTo('browser');
    await hover(BE('article[data-id="42"] .items'), 1800, { ax: 0.3 });
  });

  /* 6 — the status: cooking does not reach the app → the subscription → ready (push) */
  scene('status', async () => {
    Caption.step(6);
    skip('17:10');
    Caption.set('お店で調理を始めたら「調理開始」→ アプリに「調理中」と出るはず');
    await board('board-new-later');
    await hover(BE('article[data-id="42"] .go'), 700);
    await clickUi(Board.el('article[data-id="42"] .go'), { after: 120 });
    await board('board-cooking');
    await TermTabs.out('server', srv('cooking'));
    await wait(1600);
    Caption.issue('反映されない', 'ボードは「調理中」になったのに、アプリは「受付済み」のまま');
    Issue.show(R(PE('受付済み'), 8), '受付済み のまま');
    await hold(2600);
    Issue.hide();
    // the server's log
    await Win.switchTo('code');
    await TermTabs.show('server');
    Caption.set('サーバーのログ：アプリは order=1042 で購読 → 該当する注文なし。調理中の通知はボードにしか届いていない');
    Issue.show(termRect(/接続 order=1042/, /cooking → 1 clients/), 'order=1042（注文番号）・届いた先は 1');
    await hold(3200);
    Issue.hide();
    Caption.set('サーバー（server/src/index.ts）：アプリは /ws?order=<注文の id> で自分の注文だけを購読。つないだら今の状態をまず送る');
    await Code.openFile('server/src/index.ts', { top: 0 });
    const sb = Code.findLine(/searchParams\.get\('board'\) === '1'/);
    if (sb >= 0) { await Code.reveal(sb + 6, 700); await hover(Code.lineEl(sb + 5), 900, { ax: 0.45 }); Issue.ok(linesRect(sb + 4, sb + 9, 1150), 'order の id で注文を探す・今の状態を送る'); await hold(2800); Issue.hide(); }
    // the hook
    Caption.set('useOrderStatus：購読に注文番号（orderNo "1042"）を渡していた。サーバーが見るのは注文の id（42）');
    await Code.openFile(P.hook, { top: 0 });
    const w = Code.findLine(/new WebSocket\(/);
    await Code.reveal(w, 600);
    await hover(Code.lineEl(w + 2), 900, { ax: 0.4 });
    Issue.ok(linesRect(w + 1, w + 4, 1000), '届いた状態をそのまま表示（order.status）');
    await hold(1800);
    Issue.hide();
    Issue.show(linesRect(w, w, 1000), '?order=${order.orderNo}');
    await hold(1800);
    Issue.hide();
    await Code.overwrite('${order.orderNo}', [{ direct: 'id' }], { offset: 8, len: 7, kps: 12 });
    await Code.save();
    check(P.hook, A.hook, 'hook');
    // Fast Refresh: the effect runs again → subscribes with the id → the current status comes first
    await TermTabs.out('expo', [Expo.bundledLine({ ms: 41, modules: 1 })]);
    await TermTabs.out('server', srv('fix-hook'));
    await wait(500);
    await Phone.show('order-cooking', { anim: 'fade' });
    Caption.fixed('保存 → Fast Refresh でつなぎ直し、つないだ時点の状態「調理中」がすぐ届いた');
    Issue.ok(R(PE('調理中'), 8), '調理中');
    await hold(1600);
    Issue.ok(termRect(/接続 order=42/), 'order=42 で購読');
    await hold(2000);
    Issue.hide();
    // ready → the app, a push notification
    skip('17:36');
    Caption.set('料理ができたら「準備完了」→ アプリは「受け取り可能」に。プッシュ通知も届く');
    await Win.switchTo('browser');
    await hover(BE('article[data-id="42"] .go'), 700);
    await clickUi(Board.el('article[data-id="42"] .go'), { after: 120 });
    await board('board-ready');
    await TermTabs.out('server', [...srv('ready'), PUSH_LINE]);
    await wait(300);
    await Phone.show('order-ready', { anim: 'fade' });
    await Phone.notify({ app: 'もちかえり', title: 'ご注文の準備ができました', body: '#1042 受け取り 17:45', icon: 'assets/notification-icon.webp', color: '#e8590c', after: 300 });
    Issue.ok(R(() => Phone.el.heads, 2), 'プッシュ通知（Expo Push API）');
    await hold(2600);
    Issue.hide();
    Phone.hideNotify();
    await Win.switchTo('code');
    await collapse('app');
    await Code.openFile('server/src/push.ts', { top: 0 });
    Issue.ok(linesRect(3, 11, 1150), '受け取り可能になったら Expo Push API へ（注文と一緒に届いたトークン宛て）');
    await hold(2400);
    Issue.hide();
    Issue.ok(termRect(/ready → 2 clients/, /^\[push\]/), 'ボード・アプリ（2）とプッシュ通知');
    await hold(2000);
    Issue.hide();
    await Win.switchTo('browser');
    await hover(PE('受け取り可能'), 1200);
  });

  /* 7 — handed over, tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('17:46');
    Caption.set('受け取りに来たら「受け渡し済み」：ボードから外れ、アプリは完了の表示');
    await hover(BE('article[data-id="42"] .go'), 700);
    await clickUi(Board.el('article[data-id="42"] .go'), { after: 120 });
    await board('board-done');
    await TermTabs.out('server', srv('done'));
    await wait(300);
    await Phone.show('order-done', { anim: 'fade' });
    Issue.ok(R(PE('受け渡し済み'), 8), '受け渡し済み');
    await hold(1800);
    Issue.hide();
    await hover(BE('#done'), 900);
    skip('17:50');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t4), { gap: 18 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 60 });
    await hold(800);
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files changed/), 'コミット');
    await hold(1800);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(1200);
    Caption.allDone();
    Caption.set('もちかえり：カートの計算・受け取り枠・注文のリアルタイム反映（アプリ ⇄ お店の注文ボード）');
    await Win.switchTo('browser');
    await hover(BE('.col[data-status="ready"] h2'), 1000);
    await hover(PE('受け渡し済み'), 1400);
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/src', 'dir', 0], ['app/src/assets', 'dir', 0], ['app/src/hooks', 'dir', 0], ['app/src/hooks/useOrderStatus.ts'],
    ['app/src/screens', 'dir', 0], ['app/src/screens/CartScreen.tsx'], ['app/src/screens/ItemScreen.tsx'], ['app/src/screens/MenuScreen.tsx'], ['app/src/screens/OrderScreen.tsx'], ['app/src/screens/PickupScreen.tsx'],
    ['app/src/api.ts'], ['app/src/cart.tsx'], ['app/src/images.ts'], ['app/src/nav.ts'], ['app/src/push.ts'], ['app/src/theme.ts'], ['app/src/ui.tsx'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/shared', 'dir', 1], ['packages/shared/src', 'dir', 1], ['packages/shared/src/cart.ts'], ['packages/shared/src/index.ts'], ['packages/shared/src/menu.ts'], ['packages/shared/src/slots.test.ts'], ['packages/shared/src/slots.ts'], ['packages/shared/package.json'],
    ['server', 'dir', 0], ['server/public', 'dir', 0], ['server/public/board.css'], ['server/public/board.html'], ['server/public/board.js'],
    ['server/src', 'dir', 0], ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/index.ts'], ['server/src/orders.test.ts'], ['server/src/orders.ts'], ['server/src/push.ts'], ['server/src/seed.ts'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(FIX_COMMENT) + JSON.stringify(COMMIT) + JSON.stringify(O.alerts) + 'もちかえり ご注文の準備ができました #1042 受け取り 17:45 「もちかえり」に通知の送信を許可しますか？ 許可 許可しない',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      // the emulator (opened when Expo opens the app) and the app's real screens
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#faf7f4' }, nav: { bg: '#faf7f4' } });
      await Phone.preload(Object.keys(APP.pages));
      // the store board in Chrome: the real page (names / phone numbers blurred)
      Board = new Snap(BOARD, $('#boardPage'), { cls: 'mb-sf', onLoad: (doc) => doc.querySelectorAll('.who .name, .who .tel').forEach((e) => e.classList.add('pii')) });
      await Board.preload(Object.keys(BOARD.pages));
      Browser.addTab({ id: 'board', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('board');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
