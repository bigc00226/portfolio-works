/*
 * Timeline: ひだまりポイント — a shopping street's shared point card (self-developed; the street, the shops and the members
 * are fictional). A slice of the work on 2026-11-06 (a "6 のつく日": points ×2): the ledger's use() (the lots were used
 * oldest-earned first: the limited-time bonus points, which expire sooner, were left — the test found it) → the app on
 * the Android emulator and the store register in Chrome (scan, 1,280 yen → 24 pt) → two stores at once: over HTTP the
 * requests do not overlap (PGlite runs inside the server's process), the test that calls redeem() twice at the same
 * moment does: both went through → a transaction + FOR UPDATE on the member → the month-end settlement charged the
 * stores for the ×2 bonus (the association pays it) → tests, commit.
 * Real: the code (movie-work/app-point-card/hidamari-point), every test run, the seed / server / race output, the git
 * commit, the app's screens (react-native-web renders of the real Expo code, js/app-snapshot.js), the register and the
 * settlement page (js/web-snapshot.js) — all from tools/snapshots/app-point-card/capture.mjs. Reconstructed: the Expo CLI
 * / Metro output (its QR code is real, qrcode-terminal), the emulator window and Android's own parts, the QR reader's
 * key presses. See docs/videos/app-point-card.md.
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
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT, WEB = window.WEB_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\hidamari-point';
  const REG_URL = 'http://localhost:3000/register?store=S01';
  const SET_URL = 'http://localhost:3000/admin/settlement?month=2026-10';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Reg = null, Set = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code) */
  const JA = {
    'ポイントが足りません（残高': [{ r: 'pointogatarimasen', segs: ['ポイントが', '足りません'] }, { r: '(zandaka', segs: ['（', '残高'] }],
    '）': { r: ')', segs: ['）'] },
    '使うときは期限の近いポイントから（期間限定の上乗せ分が先）': [{ r: 'tsukautokihakigennnochikaipointokara', segs: ['使うときは', '期限の', '近い', 'ポイントから'] }, { r: '(kikangenteinouwanosebungasaki)', segs: ['（', '期間限定の', '上乗せ分が', '先', '）'] }],
    'つの店で同時に使っても、残高より多くは使えない': [{ r: 'tsunomisededoujinitsukattemo,', segs: ['つの', '店で', '同時に', '使っても', '、'] }, { r: 'zandakayoriookuhatsukaenai', segs: ['残高より', '多くは', '使えない'] }],
    '同じ会員の利用は': { r: 'onajikaiinnnoriyouha', segs: ['同じ', '会員の', '利用は'] },
    '件ずつ（別の店で同時に使われても二重に使わない）': [{ r: 'kenzutsu(betsunomisede', segs: ['件ずつ', '（', '別の', '店で'] }, { r: 'doujinitsukawaretemonijuunitsukawanai)', segs: ['同時に', '使われても', '二重に', '使わない', '）'] }],
    '加盟店の負担は通常分だけ（': [{ r: 'kameitennnofutanhatsuujoubundake', segs: ['加盟店の', '負担は', '通常分', 'だけ'] }, { r: '(', segs: ['（'] }],
    '倍デーの上乗せ分は商店会の負担）': [{ r: 'baide-nouwanosebunha', segs: ['倍', 'デーの', '上乗せ分は'] }, { r: 'shoutenkainofutan)', segs: ['商店会の', '負担', '）'] }],
    '精算：上乗せ分は商店会の負担（加盟店の負担は通常分だけ）': [{ r: 'seisan:uwanosebunhashoutenkainofutan', segs: ['精算', '：', '上乗せ分は', '商店会の', '負担'] }, { r: '(kameitennnofutanhatsuujoubundake)', segs: ['（', '加盟店の', '負担は', '通常分', 'だけ', '）'] }],
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'pointonoriyou(kigennnochikaijun', segs: ['ポイントの', '利用', '（', '期限の', '近い', '順'] }, { r: '/onajikaiinha1kenzutsu)', segs: ['・', '同じ', '会員は', '1件ずつ', '）'] },
    { r: '/seisannnofutanwoshuusei', segs: ['・', '精算の', '負担を', '修正'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const USE_BUG = A.useBody.map((l) => l.replace('ORDER BY expires_at, id', 'ORDER BY earned_at, id'));
  const testOf = (text, re) => { const L = lines(text); const a = L.findIndex((l) => re.test(l)); let b = a; while (L[b] !== '});') b++; return L.slice(a, b + 1); };
  const FIFO_TEST = testOf(A.testFifo, /^test\('使うときは/);
  const RACE_TEST = testOf(A.ledgerTest, /^test\('2 つの店で/);
  const TX_LINES = ["    // 同じ会員の利用は 1 件ずつ（別の店で同時に使われても二重に使わない）", "    await tx.query('SELECT id FROM members WHERE id = $1 FOR UPDATE', [memberId]);", '    return use(tx, memberId, storeId, points, at);', '  });'];
  const SETTLE_TEST = lines(A.settleTest.replace(/\n$/, ''));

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
    if (/^\[web\]/.test(l)) return e.replace('[web]', '<span class="tm">[web]</span>');
    if (/^\[api\]/.test(l)) return e.replace('[api]', '<span class="tc">[api]</span>').replace(/ (2\d\d) /, ' <span class="tg">$1</span> ').replace(/ (4\d\d) /, ' <span class="ty">$1</span> ');
    if (/^\[seed\]/.test(l)) return e.replace('[seed]', '<span class="tc">[seed]</span>');
    if (/^S0\d 2\d\d /.test(l)) return e.replace(/^(S0\d) (2\d\d)/, '$1 <span class="tg">$2</span>');
    if (/^S0\d 4\d\d /.test(l)) return e.replace(/^(S0\d) (4\d\d)/, '$1 <span class="ty">$2</span>');
    return e;
  };
  const out = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const SRV = O.server.filter((l) => l.line.trim() !== '');
  const srv = (phase, from = 0, to) => SRV.filter((l) => l.phase === phase).slice(from, to).map((l) => colour(l.line));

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
  const RE = (sel) => () => Reg.el(sel);
  const SE = (sel) => () => Set.el(sel);
  /** VS Code: the TypeScript files show TypeScript in the status bar */
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx?$/.test(path)) $('#vsLang').textContent = path.endsWith('x') ? 'TypeScript JSX' : 'TypeScript'; return r; };
  /** the end of a file (its last line is empty): types a test after it */
  async function appendTest(path, testLines, o = {}) {
    await Code.openFile(path);
    const f = Code.files[path];
    const last = f.lines.length - 1;
    await Code.reveal(last, 600);
    await Code.clickAt(last, 0);
    await Code.type(K.codeScript([...testLines, ''], JA, { after: '' }), { kps: o.kps || 17 });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('ひだまりポイント：商店街の共通ポイントカード（自主開発）。今日はポイントの利用と月末の精算');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const a = Code.findLine(/6 のつく日/);
    if (a >= 0) { await hover(Code.lineEl(a), 700, { ax: 0.3 }); Issue.ok(linesRect(a, a + 1, 1080), '2 倍デーの上乗せ分は商店会の負担・期限は 3 か月'); await hold(2400); Issue.hide(); }
    const u = Code.findLine(/使うときは期限の近いポイントから/);
    if (u >= 0) { await hover(Code.lineEl(u), 700, { ax: 0.3 }); Issue.ok(linesRect(u, u + 1, 1000), '期限の近いポイントから使う・残高を超えては使えない'); await hold(2400); Issue.hide(); }
    const s = Code.findLine(/精算額 = 利用/);
    if (s >= 0) { await hover(Code.lineEl(s), 900, { ax: 0.3 }); }
    Caption.set('ポイントのルール（packages/shared）：アプリ・レジ・サーバーで同じ関数を使う');
    await Code.openFile('packages/shared/src/points.ts', { top: 0 });
    const pf = Code.findLine(/export function pointsFor/);
    if (pf >= 0) { await Code.reveal(pf + 5, 600); await hover(Code.lineEl(pf + 1), 900, { ax: 0.4 }); Issue.ok(linesRect(pf - 1, pf + 4, 1000), '通常分（店の負担）と上乗せ分（商店会の負担）'); await hold(2200); Issue.hide(); }
    const ex = Code.findLine(/export const expiresAt/);
    if (ex >= 0) { await hover(Code.lineEl(ex), 900, { ax: 0.5 }); Issue.ok(linesRect(ex - 1, ex, 1150), '通常分は 12 か月後の月末・上乗せ分は 3 か月後の月末'); await hold(2200); Issue.hide(); }
    Caption.set('テーブル（server/src/db.ts）：台帳の entries と、付与ごとの残りと期限を持つ lots');
    await Code.openFile('server/src/db.ts', { top: 0 });
    const en = Code.findLine(/CREATE TABLE IF NOT EXISTS entries/);
    if (en >= 0) { await Code.reveal(en + 9, 600); await hover(Code.lineEl(en + 5), 900, { ax: 0.4 }); Issue.ok(linesRect(en - 1, en + 9, 900), '付与・利用・失効をすべて行で残す（残高はこの合計）'); await hold(2400); Issue.hide(); }
    const lo = Code.findLine(/CREATE TABLE IF NOT EXISTS lots/);
    if (lo >= 0) { await Code.reveal(lo + 9, 600); await hover(Code.lineEl(lo + 4), 900, { ax: 0.4 }); Issue.ok(linesRect(lo, lo + 8, 900), 'remaining（残り）・limited（期間限定）・expires_at（期限）'); await hold(2400); Issue.hide(); }
    Caption.set('台帳（server/src/ledger.ts）：付与ごとの「ロット」に残りを持つ。利用の use() はこれから');
    await Code.openFile(P.ledger, { top: 0 });
    const bl = Code.findLine(/^export async function balance\(/);
    if (bl >= 0) { await hover(Code.lineEl(bl), 800, { ax: 0.4 }); Issue.ok(linesRect(bl - 1, bl + 3, 1180), '残高＝台帳の合計（残高の列は持たない）'); await hold(1800); Issue.hide(); }
    const ea = Code.findLine(/^export async function earn\(/);
    if (ea >= 0) { await Code.reveal(ea + 10, 600); await hover(Code.lineEl(ea + 9), 900, { ax: 0.5 }); Issue.ok(linesRect(ea + 9, ea + 10, 1180), '通常分と上乗せ分は期限が違うので別のロット'); await hold(2200); Issue.hide(); }
    const us = Code.findLine(/^async function use\(/);
    await Code.reveal(us + 3, 700);
    Issue.show(linesRect(us, us + 2, 900), 'use()：これから');
    await hold(1600);
    Issue.hide();
  });

  /* 2 — use(): the lots, the order */
  scene('ledger', async () => {
    Caption.step(2);
    skip('15:03');
    Caption.set('use()：残高を確かめ、ロットを順に減らして、台帳に「利用」の行を書く');
    const us = Code.findLine(/^async function use\(/);
    await Code.selectLines(us + 1, us + 1);
    await Code.type(K.codeScript(USE_BUG, JA), { kps: 18 });
    await Code.save();
    check(P.ledger, A.ledgerBug1, 'use');
    const lp = Code.findLine(/for \(const lot of open\)/);
    if (lp >= 0) { Issue.ok(linesRect(lp, lp + 5, 1000), '必要な分だけロットから減らす'); await hold(1600); Issue.hide(); }
    skip('15:09');
    Caption.set('テスト：上乗せ分（期間限定・3 か月）は、前に貯めた通常分より期限が早い → 先に使われるはず');
    await appendTest(P.ledgerTest, FIFO_TEST);
    await Code.save();
    check(P.ledgerTest, A.testFifo, 'fifo-test');
    const ft = Code.findLine(/l\.remaining\), \[0, 190, 40\]/);
    if (ft >= 0) { await hover(Code.lineEl(ft), 900, { ax: 0.55 }); Issue.ok(linesRect(ft - 4, ft, 1150), '上乗せ 40 → 0 ・ 通常 200 → 190 ・ 通常 40 はそのまま'); await hold(2200); Issue.hide(); }
    Caption.set('テストを実行（npm test：node:test、データベースはメモリ上の PGlite）');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 22 });
    Caption.issue('使う順番', '期間限定の 40 pt が残り、通常分から 50 pt 減っていた（ロットを貯めた順に並べていた）');
    await termScroll(/^\s*\+ actual - expected/, 800, 3);
    Issue.show(termRect(/\+ actual - expected/, /^\s+\]$/), '[40, 150, 40]：上乗せ分が残っている');
    await hold(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('並べる順を「期限の近い順」に（earned_at → expires_at）');
    await Code.openFile(P.ledger);
    const ob = Code.findLine(/ORDER BY earned_at, id/);
    await Code.reveal(ob, 600);
    Issue.show(linesRect(ob, ob, 1180), 'ORDER BY earned_at（貯めた順）');
    await hold(1800);
    Issue.hide();
    await Code.overwrite('earned_at, id', [{ direct: 'expires_at' }], { len: 9, kps: 14 });
    await Code.save();
    check(P.ledger, A.ledgerFix1, 'fifo-fix');
    await Code.clickAt(ob, 4);
    await Term.run('npm test', out(O.tests.t2), { gap: 26 });
    Caption.fixed('7 件すべて成功：期限の近い上乗せ分から使う');
    Issue.ok(termRect(/ℹ tests 7/, /ℹ fail 0/), 'tests 7 ・ pass 7 ・ fail 0');
    await hold(2000);
    Issue.hide();
  });

  /* 3 — the server, the app on the emulator, the store register */
  scene('app', async () => {
    Caption.step(3);
    skip('15:20');
    Caption.set('開発用のデータ（加盟店 6 店・会員 41 人、すべて架空）を入れて、API サーバーを起動');
    await Term.run('npm run seed', out(O.seed), { gap: 60 });
    Issue.ok(termRect(/開発用の会員/), '開発用の会員：残高 475 pt・今月末に 18 pt 失効');
    await hold(1800);
    Issue.hide();
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(500);
    // Expo: Metro and the emulator
    Caption.set('アプリは Expo（開発ビルド）。Metro を起動して、Android エミュレーターで開く');
    await TermTabs.add({ id: 'expo', name: 'expo', cwd: ROOT });
    await Term.run('cd app', [], { kps: 12 });
    TermTabs.get('expo').cwd = ROOT + '\\app';
    Term.prompt = `PS ${ROOT}\\app> `;
    await Term.run('npx expo start', Expo.startLines({ cwd: ROOT + '\\app', qr: O.qr, url: O.devUrl, devBuild: true, env: ['.env', 'EXPO_PUBLIC_API_URL'] }), { gap: 26, noPrompt: true });
    TermTabs.busy('expo', true);
    await hold(700);
    await Keycap.show(['A'], 500);
    await Term.out(Expo.openLines({ url: 'exp+hidamari-point://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 120 });
    Win.open('emu');
    Phone.splash({ bg: '#2f6f57', img: 'assets/splash-icon.svg', size: 150 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(900);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1042, ms: 5874, dur: 3200, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('home');
    Phone.splash(false);
    await TermTabs.out('server', srv('app', 0, 1));
    await wait(600);
    Caption.set('会員カード：残高 475 pt・今月末に失効する 18 pt・会員番号の QR。今日は 6 のつく日');
    const bal = () => Phone.find('475', { press: false });
    await hover(bal, 900);
    Issue.ok(R(bal, 8), '残高＝台帳の合計');
    await hold(1800);
    Issue.hide();
    await hover(PE('11/30 に 18 pt が失効します'), 900);
    await hover(PE('今日は 6 のつく日'), 800);
    await tap('ポイントの履歴', 'history', { after: 500 });
    await TermTabs.out('server', srv('app', 1, 2));
    Caption.set('履歴：付与・利用・失効（台帳の行がそのまま並ぶ）');
    await hover(PE('有効期限切れ'), 1000);
    Issue.ok(R(PE('有効期限切れ'), 10), '11/1 0:05 の失効（7 月の上乗せ分 26 pt）');
    await hold(2000);
    Issue.hide();
    await Phone.drag(380, { ms: 900 });
    await wait(700);
    await Phone.drag(-380, { ms: 800 });
    await tap('css:[aria-label="戻る"]', 'home-back', { after: 400 });
    // the store register in Chrome
    skip('15:30');
    Caption.set('加盟店のレジ（レジ横のタブレットのブラウザー）：会員の QR を読み取り機で読む');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000/register?store=S01', { after: 100 });
    Browser.loading('reg', true);
    await Reg.show('reg');
    Browser.nav('reg', { title: WEB.pages.reg.title, url: REG_URL, page: 'reg', fav: 'dev' });
    await wait(400);
    Browser.loading('reg', false);
    await TermTabs.out('server', srv('register', 0, 2));
    await hover(RE('.scanbox'), 700);
    // the QR reader sends the member number as key presses, then Enter
    await hover(PE('会員番号 1024-4420'), 700);
    await D.typeInto(Reg.typeInto('code'), [{ direct: '1024-4420' }], { kps: 45, quietMode: true });
    await Keycap.show(['Enter'], 400);
    await Reg.show('reg-member');
    await TermTabs.out('server', srv('register', 2, 3));
    Caption.set('お会計 1,280 円（税込）→ 付けるポイントはサーバーの pointsFor で計算（2 倍デー）');
    await clickUi(Reg.el('[data-demo-input="amount"]'), { kind: 'text', after: 120 });
    await D.typeInto(Reg.typeInto('amount'), [{ direct: '1280' }], { kps: 7, quietMode: true });
    await Reg.show('reg-amount');
    await TermTabs.out('server', srv('register', 3, 7));
    Issue.ok(R(RE('#preview'), 6), '12 pt ＋ 2 倍デー 12 pt ＝ 24 pt');
    await hold(2000);
    Issue.hide();
    await clickUi(Reg.el('#earnBtn'), { after: 150 });
    await Reg.show('reg-earned');
    await TermTabs.out('server', srv('register', 7));
    Issue.ok(R(RE('#result'), 4), '24 pt（うち 12 pt は期間限定）・残高 499 pt');
    await hold(2200);
    Issue.hide();
    Caption.set('付与の API（server/src/index.ts）：金額だけを受け取り、ポイントはサーバーが計算する');
    await Win.switchTo('code');
    await Code.openFile('server/src/index.ts', { top: 0 });
    const pe = Code.findLine(/url\.pathname === '\/api\/earn'/);
    if (pe >= 0) { await Code.reveal(pe + 6, 600); await hover(Code.lineEl(pe + 2), 900, { ax: 0.5 }); Issue.ok(linesRect(pe + 1, pe + 2, 1100), 'レジからは金額（税込）だけ → earn() が付与'); await hold(2200); Issue.hide(); }
    await Win.switchTo('browser');
    // the app
    Caption.set('アプリで残高を更新 → 499 pt。履歴にも 2 倍デーの付与');
    await tap('css:[aria-label="残高を更新"]', 'home-earned', { after: 500 });
    await TermTabs.out('server', srv('app2', 0, 1));
    await tap('ポイントの履歴', 'history-earned', { after: 500 });
    await TermTabs.out('server', srv('app2', 1, 2));
    await hover(PE(/うち 2 倍デー 12 pt/), 1200, { ax: 0.4 });
    await tap('css:[aria-label="戻る"]', 'home-earned', { after: 300 });
  });

  /* 4 — two stores at once */
  scene('race', async () => {
    Caption.step(4);
    skip('15:52');
    Caption.set('家族で 1 枚の会員証を使うと、別々の店で同時に使われることがある（仕様：残高を超えては使えない）');
    await Win.switchTo('code');
    await Code.openFile('server/scripts/race.ts', { top: 0 });
    const pa = Code.findLine(/Promise\.all\(\[use\('S03'\), use\('S04'\)\]\)/);
    if (pa >= 0) { await hover(Code.lineEl(pa), 900, { ax: 0.4 }); Issue.ok(linesRect(pa, pa, 1100), '2 つの店から同時に POST /api/redeem（300 pt ずつ）'); await hold(2200); Issue.hide(); }
    await TermTabs.show('sh');
    await Term.run('npm run race', out(O.race.r1), { gap: 40 });
    await TermTabs.out('server', srv('race1', 0, 4));
    Issue.ok(termRect(/^S03 200/, /^S04 409/), '1 件目 200・2 件目 409（残高 199 pt）');
    await hold(2000);
    Issue.hide();
    Caption.set('HTTP では重ならない：開発用の PGlite はサーバーと同じプロセスで動き、1 件を処理し終えてから次へ');
    await TermTabs.show('server');
    Issue.ok(termRect(/redeem 200/, /redeem 409/), 'サーバーの中では 1 件ずつ');
    await hold(2600);
    Issue.hide();
    Caption.set('本番の PostgreSQL では、クエリを待つ間に別のリクエストが割り込む → テストで 2 件を同時に呼んで確かめる');
    await appendTest(P.ledgerTest, RACE_TEST, { kps: 20 });
    await Code.save();
    check(P.ledgerTest, A.ledgerTest, 'race-test');
    const pr = Code.findLine(/Promise\.allSettled/);
    if (pr >= 0) { await hover(Code.lineEl(pr), 900, { ax: 0.5 }); Issue.ok(linesRect(pr, pr + 2, 1180), '400 pt に 300 pt ずつ同時に → 片方は断られるはず'); await hold(2200); Issue.hide(); }
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3), { gap: 22 });
    Caption.issue('同時の利用', '2 件とも通った（400 pt なのに 600 pt 使えた）：残高の確認と書き込みの間に、もう 1 件が割り込む');
    await termScroll(/^\s*\+ actual - expected/, 800, 3);
    Issue.show(termRect(/\+ actual - expected/, /^\s+\]$/), "['fulfilled', 'fulfilled']");
    await hold(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // where the other call cuts in: between reading the balance and writing the row
    Caption.set('use() の中：残高を読んでから「利用」の行を書くまでの間に、もう 1 件も同じ 400 pt を読んで OK と判断');
    await Code.openFile(P.ledger);
    const rb = Code.findLine(/const before = await balance\(q, memberId\);/);
    const ri = Code.findLine(/INSERT INTO entries \(member_id, store_id, kind, points, at\)/);
    if (rb >= 0 && ri >= 0) {
      await Code.reveal(ri, 600);
      await Code.clickAt(rb, 2);
      Issue.show(linesRect(rb, rb + 1, 1100), '① 2 件とも残高 400 pt を読む');
      await hold(1900);
      Issue.show(linesRect(ri, ri, 1180), '② 2 件とも書く → 600 pt 使える');
      await hold(1900);
      Issue.hide();
    }
    // the fix: one transaction, the member's row locked
    Caption.set('残高の確認から書き込みまでを 1 つのトランザクションに。会員の行を FOR UPDATE でロック');
    await Code.openFile(P.ledger);
    const ru = Code.findLine(/^  return use\(db, memberId, storeId, points, at\);/);
    await Code.reveal(ru + 2, 600);
    Issue.show(linesRect(ru, ru, 900), 'トランザクションなし');
    await hold(1600);
    Issue.hide();
    await Code.overwrite('return use(db, memberId, storeId, points, at);', [{ direct: 'return db.transaction(async (tx) => {' }, ...K.codeScript(TX_LINES, JA, { after: '  return db.transaction(async (tx) => {' })], { kps: 20 });
    await Code.save();
    check(P.ledger, A.ledger, 'tx-fix');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-tx'), { gap: 60 });
    Issue.ok(termRect(/^Restarting/, /今日は/), '保存で自動的に再起動（node --watch）');
    await hold(1500);
    Issue.hide();
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t4), { gap: 24 });
    Caption.fixed('8 件すべて成功：同時に使っても 1 件目だけが通り、残高は 100 pt');
    Issue.ok(termRect(/ℹ tests 8/, /ℹ fail 0/), 'tests 8 ・ pass 8 ・ fail 0');
    await hold(2000);
    Issue.hide();
    Caption.set('PostgreSQL サーバーでは、2 件目は FOR UPDATE で 1 件目のコミットを待ち、待ったあとの残高で判断する');
    await Code.openFile(P.ledger);
    const fu = Code.findLine(/FOR UPDATE/);
    if (fu >= 0) { await hover(Code.lineEl(fu), 900, { ax: 0.55 }); Issue.ok(linesRect(fu - 1, fu + 1, 1180), '同じ会員の利用は 1 件ずつ'); await hold(2200); Issue.hide(); }
    Caption.set('アプリ：残高 199 pt（精肉まるやまの 300 pt だけが使われた）');
    await tap('css:[aria-label="残高を更新"]', 'home-race', { after: 500 });
    await TermTabs.out('server', srv('race1', 4, 5));
    await tap('ポイントの履歴', 'history-race', { after: 500 });
    await TermTabs.out('server', srv('race1', 5, 6));
    await hover(PE('精肉まるやま'), 1200);
    await tap('css:[aria-label="戻る"]', 'home-race', { after: 300 });
  });

  /* 5 — the month-end settlement */
  scene('settle', async () => {
    Caption.step(5);
    skip('16:22');
    Caption.set('月末の精算（商店会の事務局）：10 月分を加盟店ごとに');
    await Win.switchTo('browser');
    await Browser.newTab('admin');
    await Browser.typeUrl('localhost:3000/admin/settlement?month=2026-10', { after: 100 });
    Browser.loading('admin', true);
    await Set.show('settle-bug');
    Browser.nav('admin', { title: WEB.pages['settle-bug'].title, url: SET_URL, page: 'settle', fav: 'dev' });
    await wait(400);
    Browser.loading('admin', false);
    await TermTabs.out('server', srv('settle'));
    await hover(SE('tbody tr:first-child td:nth-child(2)'), 800);
    await hover(SE('tbody tr:first-child td:nth-child(4)'), 900);
    Caption.issue('精算の負担', '「加盟店の負担」が付与と同じ：2 倍デーの上乗せ分まで加盟店に請求していた（仕様では商店会の負担）');
    Issue.show(RU(() => [Set.el('thead th:nth-child(4)'), Set.el('tfoot td:nth-child(4)')], 4), '付与 4,172 pt → 負担 ¥4,172（上乗せ 389 pt 込み）');
    await hold(3400);
    Issue.hide();
    await Win.switchTo('code');
    await Code.openFile(P.settle, { top: 0 });
    const sp = Code.findLine(/const storePays = r\.issued;/);
    await Code.reveal(sp + 2, 600);
    Issue.show(linesRect(sp, sp, 900), 'r.issued（上乗せ分を含む）');
    await hold(1800);
    Issue.hide();
    Caption.set('加盟店の負担は通常分だけ（付与 − 上乗せ）');
    await Code.overwrite('const storePays = r.issued;', K.codeScript(['// 加盟店の負担は通常分だけ（2 倍デーの上乗せ分は商店会の負担）', 'const storePays = r.issued - r.bonus;'], JA), { kps: 20 });
    await Code.save();
    check(P.settle, A.settle, 'settle-fix');
    // the test for it
    skip('16:27');
    Caption.set('テスト：10 月に 1,280 円（2 倍デー）と 2,000 円 → 付与 44 pt・上乗せ 12 pt・加盟店の負担 32 円');
    await Code.newFile(P.settleTest);
    const t0 = SETTLE_TEST.findIndex((l) => /^test\(/.test(l));
    await Code.type(K.codeScript(SETTLE_TEST.slice(0, t0 + 2), JA), { kps: 22 });
    // (cut) the rest of the test
    skip('16:30');
    Code.insertLines(Code.files[P.settleTest].lines.length, [...SETTLE_TEST.slice(t0 + 2), '']);
    await wait(600);
    await Code.save({ noStatus: true });
    check(P.settleTest, A.settleTest, 'settle-test');
    const as = Code.findLine(/\[44, 12, 32, -32\]/);
    if (as >= 0) { await hover(Code.lineEl(as), 900, { ax: 0.6 }); Issue.ok(linesRect(as, as, 1180), '付与 44・上乗せ 12・負担 32・精算額 −32'); await hold(1800); Issue.hide(); }
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-settle'), { gap: 50 });
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t5), { gap: 22 });
    Issue.ok(termRect(/ℹ tests 9/, /ℹ fail 0/), '9 件すべて成功');
    await hold(1600);
    Issue.hide();
    await Win.switchTo('browser');
    await Browser.reload(() => Set.show('settle-fixed'));
    await TermTabs.out('server', srv('settle2'));
    Caption.fixed('加盟店の負担は通常分だけ（ひだまりベーカリー ¥3,783）。上乗せ 1,778 pt は商店会の負担');
    Issue.ok(RU(() => [Set.el('thead th:nth-child(4)'), Set.el('tfoot td:nth-child(4)')], 4), '付与 − 上乗せ');
    await hold(2600);
    Issue.hide();
    await hover(SE('tfoot td:nth-child(6)'), 1200);
    Issue.ok(R(SE('tbody tr:nth-child(6) td:nth-child(6)'), 4), '利用の多い店は商店会から受け取る（プラス）');
    await hold(1800);
    Issue.hide();
  });

  /* 6 — tests, commit */
  scene('done', async () => {
    Caption.step(6);
    skip('16:50');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t6), { gap: 18 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 60 });
    await hold(800);
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1800);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(1000);
    Caption.allDone();
    Caption.set('ひだまりポイント：期限の近い順に使う・同時に使っても残高を超えない・上乗せ分は商店会の負担');
    await Win.switchTo('browser');
    await hover(SE('tfoot td:nth-child(3)'), 1000);
    await hover(PE('199'), 1400);
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/src', 'dir', 0], ['app/src/screens', 'dir', 0], ['app/src/screens/HistoryScreen.tsx'], ['app/src/screens/HomeScreen.tsx'], ['app/src/screens/StoresScreen.tsx'],
    ['app/src/api.ts'], ['app/src/member.ts'], ['app/src/MemberQr.tsx'], ['app/src/nav.ts'], ['app/src/theme.ts'], ['app/src/ui.tsx'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 0], ['packages/shared', 'dir', 0], ['packages/shared/src', 'dir', 0], ['packages/shared/src/index.ts'], ['packages/shared/src/points.test.ts'], ['packages/shared/src/points.ts'], ['packages/shared/src/stores.ts'], ['packages/shared/package.json'],
    ['server', 'dir', 1], ['server/public', 'dir', 0], ['server/public/admin.css'], ['server/public/register.css'], ['server/public/register.html'], ['server/public/register.js'],
    ['server/scripts', 'dir', 1], ['server/scripts/race.ts'],
    ['server/src', 'dir', 1], ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/index.ts'], ['server/src/ledger.test.ts'], ['server/src/ledger.ts'], ['server/src/pages.ts'], ['server/src/seed.ts'], ['server/src/settlement.ts'], ['server/src/test-helpers.ts'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT) + 'ひだまりポイント 会員番号 1024-4420',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      // the emulator (opened when Expo opens the app) and the app's real screens
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#2f6f57', light: true }, nav: { bg: '#f6f4ee' } });
      await Phone.preload(Object.keys(APP.pages));
      // the register and the settlement page in Chrome: the real pages
      Reg = new Snap(WEB, $('#regPage'), { cls: 'mb-sf' });
      Set = new Snap(WEB, $('#setPage'), { cls: 'mb-sf' });
      await Reg.preload(['reg', 'reg-member', 'reg-amount', 'reg-earned']);
      await Set.preload(['settle-bug', 'settle-fixed']);
      Browser.addTab({ id: 'reg', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('reg');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
