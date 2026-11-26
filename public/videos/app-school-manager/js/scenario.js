/*
 * Timeline: かよいノート — a parents' app for a swimming school (self-developed, for after-school lesson schools; the school,
 * families and children are fictional). A slice of the work on 2026-11-14: the fee rules (the joining month prorated by
 * days, the sibling discount, tax included) — the month length came from the wrong month (Date months start at 0) → fixed
 * → the app and the school's console → an absence gives a 振替 credit (expiry: the end of the next month) → booking a 振替
 * into a class that was already full (the free-seat formula forgot the 振替 already booked) → fixed, tested, again from
 * fresh data → a credit only offers lessons until its expiry → 連絡帳 with read receipts per guardian → the fee statement
 * in the app and the CSV for the accounting software → tests, commit.
 * Real: the code (movie-work/app-school-manager/kayoi), every test run, the server's log, git, the app's screens
 * (react-native-web renders of the real Expo code: js/app-snapshot.js), the console (js/console-snapshot.js) and the CSV —
 * tools/snapshots/app-school-manager/capture.mjs. Reconstructed: the Expo CLI / Metro output (its QR is real), the
 * emulator and Android's parts. See docs/videos/app-school-manager.md.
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
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT, CON = window.CONSOLE_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\kayoi';
  const CON_URL = 'http://localhost:3000/';
  const hold = (ms) => wait(ms + 2500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Con = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    'の月は': { r: 'notsukiha', segs: ['の', '月は'] },
    'から：': { r: 'kara:', segs: ['から', '：'] },
    'を引いて合わせる': { r: 'wohiiteawaseru', segs: ['を', '引いて', '合わせる'] },
    'から：次の月（': { r: 'kara:tsuginotsuki(', segs: ['から', '：', '次の', '月', '（'] },
    '）の': { r: ')no', segs: ['）', 'の'] },
    '日': { r: 'nichi', segs: ['日'] },
    '＝': { r: 'iko-ru', segs: ['＝'] },
    'この月の最後の日': { r: 'konotsukinosaigonohi', segs: ['この', '月の', '最後の', '日'] },
    'その月の日数': { r: 'sonotsukinonissuu', segs: ['その', '月の', '日数'] },
    '入会月の日割り：': { r: 'nyuukaitsukinohiwari:', segs: ['入会', '月の', '日割り', '：'] },
    '入会は': { r: 'nyuukaiha', segs: ['入会は'] },
    '日分（': { r: 'nichibun(', segs: ['日分', '（'] },
    '〜': { r: '~', segs: ['〜'] },
    '空き': { r: 'aki', segs: ['空き'] },
    '定員': { r: 'teiin', segs: ['定員'] },
    '−': { r: '-', segs: ['−'] },
    '在籍': { r: 'zaiseki', segs: ['在籍'] },
    '＋': { r: '+', segs: ['＋'] },
    '欠席連絡': { r: 'kessekirenraku', segs: ['欠席', '連絡'] },
    '振替の予約': { r: 'furikaenoyoyaku', segs: ['振替の', '予約'] },
    '兄弟姉妹割引は': { r: 'kyoudaishimaiwaribikiha', segs: ['兄弟', '姉妹', '割引は'] },
    '人目から': { r: 'ninmekara', segs: ['人目', 'から'] },
    '引き・内消費税': { r: 'hiki/uchishouhizei', segs: ['引き', '・', '内', '消費税'] },
    '）': { r: ')', segs: ['）'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'tsukinonissuu(nyuukaitsukinohiwari)/', segs: ['月の', '日数', '（', '入会', '月の', '日割り', '）', '・'] },
    { r: 'furikaenoaki(yoyakuzuminofurikae)woshuusei', segs: ['振替の', '空き', '（', '予約済みの', '振替', '）', 'を', '修正'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const DAYS_BUG = between(A.feeBug, '  // Date の月は', '  return new Date');
  const DAYS_FIX = between(A.fee, '  // Date の月は', '  return new Date');
  const PRORATE = between(A.fee, "  const [y, m, d]", '  return Math.floor');
  const FT = A.feeTest.replace(/\n$/, '').split('\n\n').map(lines);          // [imports, days, prorate, siblings]
  const SEATS_TEST = A.makeupTest.slice(A.makeupTest.indexOf("\ntest('空き"));

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    if (/^✔/.test(l)) return `<span class="tg">✔</span>${e.slice(1)}`;
    if (/^✖/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^ℹ/.test(l)) return `<span class="tc">ℹ</span>${e.slice(1)}`;
    if (/^\s+\+ actual - expected/.test(l)) return e.replace('+ actual', '<span class="tg">+ actual</span>').replace('- expected', '<span class="tr">- expected</span>');
    if (/^> /.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^Restarting /.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\[(server|seed)\]/.test(l)) return e.replace(/^\[(server|seed)\]/, '<span class="tc">[$1]</span>');
    if (/^\[api\]/.test(l)) return e.replace(/ (2\d\d) /, ' <span class="tg">$1</span> ').replace(/ (4\d\d) /, ' <span class="ty">$1</span> ');
    return e;
  };
  const out = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const srv = (phase, from = 0, to) => O.server.filter((l) => l.phase === phase).slice(from, to).map((l) => colour(l.line));

  /* ------------------------------------------------------------------ helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left - 4, top: x.top - 2, width: Math.min(x.width, w) + 8, height: y.bottom - x.top + 4 };
  };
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
  const termLast = (re, pad = 3) => () => {
    const rows = [...document.querySelectorAll('#vsTerm > div')];
    let k = rows.length - 1;
    while (k >= 0 && !re.test(rows[k].textContent)) k--;
    if (k < 0) return null;
    const t = $('#vsTerm').getBoundingClientRect(), r = rows[k].getBoundingClientRect();
    if (r.bottom < t.top || r.top > t.bottom) return null;
    const s = document.createRange();
    s.selectNodeContents(rows[k]);
    return { left: r.left - pad, top: r.top - pad, width: Math.min(s.getBoundingClientRect().width, t.width - 30) + pad * 2 + 6, height: r.height + pad * 2 };
  };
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
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  const CE = (sel) => () => Con.el(sel);
  /** a click on the console (the captured page) → the next capture */
  async function conClick(sel, next, o = {}) {
    const b = Con.el(sel);
    if (b) await clickUi(b, { kind: 'arrow', after: 80 });
    if (next) await Con.show(next);
    await wait(o.after != null ? o.after : 300);
  }
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx$/.test(path)) $('#vsLang').textContent = 'TypeScript JSX'; return r; };
  const ptext = (sel) => { const e = Phone.doc() && Phone.doc().querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('かよいノート：習い事スクールの保護者アプリ（自主開発）。欠席・振替・連絡帳・月謝をスマホで');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const ex = Code.findLine(/有効期限は欠席した月の翌月末/);
    if (ex >= 0) { await hover(Code.lineEl(ex), 700, { ax: 0.3 }); Issue.ok(linesRect(ex, ex + 2, 1180), '振替券の期限・同じレベル・空きの式'); await hold(2200); Issue.hide(); }
    const lv = Code.findLine(/同じレベルのクラス/);
    if (lv >= 0) { await hover(Code.lineEl(lv), 700, { ax: 0.3 }); Issue.ok(linesRect(lv, lv, 1180), 'キッズ／ジュニアの中で振替'); await hold(1500); Issue.hide(); }
    const rd = Code.findLine(/保護者（母・父など）ごとに既読/);
    if (rd >= 0) { await hover(Code.lineEl(rd), 700, { ax: 0.3 }); Issue.ok(linesRect(rd, rd, 1180), '既読は保護者ごと'); await hold(1600); Issue.hide(); }
    const fe = Code.findLine(/週 1回 7,700円/);
    if (fe >= 0) { await hover(Code.lineEl(fe + 2), 700, { ax: 0.3 }); Issue.ok(linesRect(fe, fe + 4, 1180), '税込・兄弟姉妹割引・入会月の日割り・CSV'); await hold(2400); Issue.hide(); }
    const cv = Code.findLine(/会計ソフトに取り込む CSV/);
    if (cv >= 0) { await hover(Code.lineEl(cv), 700, { ax: 0.4 }); Issue.ok(linesRect(cv, cv, 1180), '名前の入らない CSV'); await hold(1400); Issue.hide(); }
    Caption.set('振替券の期限と空きの計算はできている。今日は月謝の計算から');
    await Code.openFile(P.makeup, { top: 0 });
    const ex1 = Code.findLine(/export function expiryOf/);
    if (ex1 >= 0) { await hover(Code.lineEl(ex1 + 3), 800, { ax: 0.5 }); Issue.ok(linesRect(ex1 + 2, ex1 + 3, 1100), '翌月の最後の日（翌々月の 0日）'); await hold(1800); Issue.hide(); }
    const cu = Code.findLine(/export function canUse/);
    if (cu >= 0) { await hover(Code.lineEl(cu + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(cu, cu + 1, 1150), '未使用・今日より後・期限まで'); await hold(1800); Issue.hide(); }
    const fs = Code.findLine(/export function freeSeats/);
    if (fs >= 0) { await Code.reveal(fs + 1, 500); await hover(Code.lineEl(fs + 1), 800, { ax: 0.4 }); }
    await Code.openFile(P.fee, { top: 0 });
    const d = Code.findLine(/export function daysInMonth/);
    await Code.reveal(d + 8, 500);
    Issue.show(linesRect(d, d + 9, 1000), 'daysInMonth・prorate：これから');
    await hold(1500);
    Issue.hide();
    await collapse('docs');
  });

  /* 2 — the fee rules and their tests: the wrong month length */
  scene('fee', async () => {
    Caption.step(2);
    skip('17:33');
    Caption.set('その月の日数：Date の月は 0 から数える。入会月の日割り＝入会日から月末までの日数 ÷ その月の日数');
    const a = Code.findLine(/throw new Error\('TODO: daysInMonth'\)/);
    await Code.selectLines(a, a);
    await Code.type(K.codeScript(DAYS_BUG, JA), { kps: 10 });
    const b = Code.findLine(/throw new Error\('TODO: prorate'\)/);
    await Code.selectLines(b, b);
    await Code.type(K.codeScript(PRORATE, JA), { kps: 10 });
    await Code.save();
    check(P.fee, A.feeBug, 'fee-bug');
    skip('17:37');
    Caption.set('単体テスト（node:test）：11月は 30日・11/14 入会は 17日分 → 4,363円');
    await Code.newFile(P.feeTest);
    await Code.type(K.codeScript([...FT[0], '', ...FT[1], '', ...FT[2]], JA), { kps: 12 });
    skip('17:40');
    await Code.type(K.codeScript(['', ...FT[3], ''], JA, { after: FT[2][FT[2].length - 1] }), { kps: 16 });
    await Code.save({ noStatus: true });
    check(P.feeTest, A.feeTest, 'fee-test');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 18 });
    Caption.issue('月の日数', '11月が 31日になった：月を 1 引いたので、前の月（10月）の日数。日割りも 4,470円に');
    await termScroll(/^✖ failing tests:/, 800, 0);
    Issue.show(termRect(/^\s*31 !== 30/), '11月が 31日');
    await hold(2200);
    Issue.hide();
    await termScroll(/^\s*4470 !== 4363/, 600, 3);
    Issue.show(termRect(/^\s*4470 !== 4363/), '日割りが 4,470円');
    await hold(2000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('月（1〜12）をそのまま渡すと次の月。その 0日が「この月の最後の日」');
    await Code.openFile(P.fee);
    const c = Code.findLine(/\/\/ Date の月は 0 から：1 を引いて/);
    await Code.selectLines(c, c + 1);
    await Code.type(K.codeScript(DAYS_FIX, JA), { kps: 10 });
    await Code.save();
    check(P.fee, A.fee, 'fee-fix');
    await Term.run('npm test', out(O.tests.t2), { gap: 22 });
    Caption.fixed('5件すべて成功：11月は 30日、11/14 入会は 17日分の 4,363円');
    Issue.ok(termRect(/ℹ tests 5/, /ℹ fail 0/), 'tests 5 ・ pass 5 ・ fail 0');
    await hold(1800);
    Issue.hide();
    Caption.set('家庭ごとの月謝：月謝の高い順に並べて 2人目から 10% 引き。税込の合計から内消費税（× 10/110）');
    await Code.openFile(P.fee);
    const ff = Code.findLine(/export function familyFees/);
    await Code.reveal(ff + 6, 500);
    await hover(Code.lineEl(ff + 1), 700, { ax: 0.5 });
    Issue.ok(linesRect(ff + 1, ff + 1, 1000), '月謝の高い順');
    await hold(1500);
    Issue.ok(linesRect(ff + 5, ff + 5, 1100), '2人目から 10% 引き（円未満切り捨て）');
    await hold(1700);
    Issue.ok(linesRect(ff + 11, ff + 11, 1100), '内消費税 ＝ 合計 × 10/110');
    await hold(1700);
    Issue.hide();
  });

  /* 3 — the server, the console, the app */
  scene('app', async () => {
    Caption.step(3);
    skip('17:47');
    Caption.set('開発用のデータ（架空の 31家庭・子ども 40人・5クラス）を入れて、API サーバーを起動');
    await Term.run('npm run seed', out(O.seed[0]), { gap: 40 });
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(300);
    skip('17:50');
    Caption.set('スクールの受付の画面：1週間の出欠と空き・連絡帳・今月の月謝（名前はぼかし）');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000', { after: 100 });
    Browser.loading('con', true);
    await Con.show('console-0');
    Browser.nav('con', { title: CON.pages['console-0'].title, url: CON_URL, page: 'console', fav: 'dev' });
    await wait(300);
    Browser.loading('con', false);
    await hover(CE('#week'), 1000, { ay: 0.2 });
    Issue.ok(R(CE('#week tr[data-lesson="J-TUE-2026-11-17"]'), 2), '火曜は在籍 10人（定員 10）・欠席 1・振替 1');
    await hold(2000);
    Issue.hide();
    await hover(CE('#messages'), 800);
    Issue.ok(R(CE('#messages li .reads'), 4), '既読は保護者ごと（母・父）');
    await hold(1500);
    Issue.hide();
    await hover(CE('#fees'), 900, { ay: 0.2 });
    Caption.set('出席予定 ＝ 在籍 − 欠席連絡 ＋ 振替。空きは共有のルール freeSeats（アプリの振替の候補も同じ）');
    await Win.switchTo('code');
    await collapse('packages');
    await Code.openFile('server/src/school.ts', { top: 0 });
    const lc = Code.findLine(/export function lessonCount/);
    await Code.reveal(lc + 6, 500);
    await hover(Code.lineEl(lc + 5), 800, { ax: 0.5 });
    Issue.ok(linesRect(lc + 2, lc + 4, 1150), '在籍・欠席連絡・振替の予約を数える');
    await hold(1800);
    Issue.ok(linesRect(lc + 5, lc + 5, 1100), '空き ＝ freeSeats（共有のルール）');
    await hold(1800);
    Issue.hide();
    await collapse('server');
    Caption.set('アプリは Expo（開発ビルド）。Metro を起動して Android エミュレーターで開く');
    await Win.switchTo('code');
    await TermTabs.add({ id: 'expo', name: 'expo', cwd: ROOT });
    await Term.run('cd app', [], { kps: 12 });
    TermTabs.get('expo').cwd = ROOT + '\\app';
    Term.prompt = `PS ${ROOT}\\app> `;
    await Term.run('npx expo start', Expo.startLines({ cwd: ROOT + '\\app', qr: O.qr, url: O.devUrl, devBuild: true, env: ['.env', 'EXPO_PUBLIC_API_URL'] }), { gap: 24, noPrompt: true });
    TermTabs.busy('expo', true);
    await hold(400);
    await Keycap.show(['A'], 500);
    await Term.out(Expo.openLines({ url: 'exp+kayoi://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 110 });
    Win.open('emu');
    Phone.splash({ bg: '#6c4ef2', img: 'assets/splash-icon.svg', size: 170 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(800);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1046, ms: 5688, dur: 3000, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('home-0');
    Phone.splash(false);
    skip('17:52');
    Caption.set('保護者（見本さん）の予定：子ども 2人の次のレッスン、りくさんの振替券（期限 11/30）');
    await hover(PE('css:[data-testid="lesson-C-0101-2026-11-21"]'), 900);
    await hover(PE('見本 りく'), 800);
    Issue.ok(R(PE('css:[data-testid="credit-1"]'), 4), '10/28 の欠席の振替券（期限 11/30）');
    await hold(1800);
    Issue.hide();
    await hover(PE('css:[aria-label="連絡帳"]'), 600);
    await hover(PE('css:[aria-label="月謝"]'), 600);
    Caption.set('欠席連絡の確認：アプリも共有のルール（expiryOf）で振替券の期限を出す');
    await Win.switchTo('code');
    await collapse('packages');
    await Code.openFile('app/src/screens/HomeScreen.tsx', { top: 0 });
    const ao = Code.findLine(/振替券（1回分・期限/);
    await Code.reveal(ao + 3, 500);
    Issue.ok(linesRect(ao - 1, ao, 1150), 'expiryOf（サーバーと同じ）');
    await hold(1800);
    Issue.hide();
    const im = Code.findLine(/import \{ expiryOf \} from '@kayoi\/rules'/);
    if (im >= 0) { await Code.reveal(im, 400); Issue.ok(linesRect(im, im, 1000), '@kayoi/rules（アプリとサーバーで共有）'); await hold(1500); Issue.hide(); }
    await collapse('app');
  });

  /* 4 — absence → credit → 振替 into a full class → fixed */
  scene('makeup', async () => {
    Caption.step(4);
    skip('17:54');
    Caption.set('そらさんの 11/21（土）を欠席連絡 → 振替券（期限は翌月末の 12/31）');
    await tap('css:[data-testid="lesson-C-0101-2026-11-21"] [role="button"]', 'home-ask', { after: 300 });
    await hover(PE('css:[data-testid="ask"]'), 1200);
    await tap('欠席にする', 'home-absent', { after: 400 });
    await TermTabs.out('server', srv('absence'));
    Issue.ok(R(PE('css:[data-testid="credit-4"]'), 4), '振替券：期限 12/31');
    await hold(1600);
    Issue.hide();
    skip('17:56');
    Caption.set('振替を予約：同じジュニアのほかのクラスで、空きのあるレッスン');
    await tap('css:[data-testid="credit-4"] [role="button"]', 'makeup-0', { after: 300 });
    Issue.ok(R(PE('css:[data-testid="opt-J-TUE-2026-11-17"]'), 3), '11/17（火）空き 1');
    await hold(1500);
    Issue.hide();
    await tap('css:[data-testid="opt-J-TUE-2026-11-17"]', 'makeup-pick', { after: 300 });
    await tap('予約する', 'home-booked', { after: 400 });
    await TermTabs.out('server', srv('makeup'));
    skip('17:58');
    Caption.set('受付の画面を読み直す');
    await Win.switchTo('browser');
    await conClick('#reload', 'console-over');
    await TermTabs.out('server', srv('over'));
    Caption.issue('定員オーバー', '11/17（火）の出席予定が 11人（定員 10）：もう 1人ぶんの振替が予約済みだった');
    Issue.show(R(CE('tr.over'), 2), '出席予定 11 ／ 定員 10');
    await hold(2600);
    Issue.show(R(CE('tr.over td:last-child'), 3), 'まだ空き 1');
    await hold(1600);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.show(termLast(/POST \/api\/makeups 201/), '11/17 の振替が通った（201）');
    await hold(1800);
    Issue.hide();
    Caption.set('予約の前に空きを確かめている（トランザクションの中）。でも空きの数え方が…');
    await collapse('app');
    await collapse('packages');
    await Code.openFile('server/src/school.ts', { top: 0 });
    const bk = Code.findLine(/export function book/);
    await Code.reveal(bk + 8, 500);
    Issue.ok(linesRect(bk + 5, bk + 7, 1150), '空きが 1 未満なら 409 満席');
    await hold(2000);
    Issue.hide();
    await collapse('server');
    await Code.openFile(P.makeup, { top: 0 });
    const f = Code.findLine(/return Math\.max\(0, c\.capacity - c\.enrolled \+ c\.absent\);/);
    await Code.reveal(f, 500);
    Caption.set('原因：空きの計算に「予約済みの振替」を引いていなかった（仕様の式と違う）');
    Issue.show(linesRect(f - 1, f, 1000), '− 振替の予約 がない');
    await hold(2200);
    Issue.hide();
    await Code.overwrite('c.absent);', [{ direct: 'c.absent - c.makeups);' }], { kps: 12 });
    await Code.save();
    check(P.makeup, A.makeup, 'makeup-fix');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-seats'), { gap: 50 });
    Caption.set('テストも追加：欠席 1人の空きに、振替が 1人入っていれば 0');
    await Code.openFile(P.makeupTest, { top: 0 });
    const last = Code.files[P.makeupTest].lines.length - 1;
    await Code.clickAt(last, 0);
    await Code.type(K.codeScript(lines(SEATS_TEST.replace(/\n$/, '')).slice(1).concat(['']), JA, { after: '' }), { kps: 11 });
    await Code.save();
    check(P.makeupTest, A.makeupTest, 'makeup-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3), { gap: 16 });
    Issue.ok(termRect(/ℹ tests 6/, /ℹ fail 0/), '6件成功');
    await hold(1400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // fresh data, the same steps
    skip('18:06');
    Caption.set('開発用のデータを入れ直して（サーバーを止めて seed）、同じ手順でもう一度');
    await TermTabs.show('server');
    await Keycap.show(['Ctrl', 'C'], 600);
    await Term.out(['^C']);
    TermTabs.busy('server', false);
    await Term.run('npm run seed', out(O.seed[1]), { gap: 40 });
    await Term.run('npm run server', srv('server2'), { gap: 50, noPrompt: true });
    TermTabs.busy('server', true);
    await TermTabs.show('expo');
    await Keycap.show(['R'], 500);
    await Term.out([`<span class="tdim">›</span> Reloading apps`, Expo.bundledLine({ ms: 604, modules: 1046 })], { gap: 300 });
    skip('18:08');
    await Phone.show('home-r0', { anim: 'fade' });
    await tap('css:[data-testid="lesson-C-0101-2026-11-21"] [role="button"]', 'home-ask', { after: 200 });
    await tap('欠席にする', 'home-r-absent', { after: 300 });
    skip('18:09');
    await tap('css:[data-testid="credit-4"] [role="button"]', 'makeup-r0', { after: 300 });
    Caption.fixed('11/17（火）は満席：予約済みの振替を引いて空き 0。11/21（土）11:00 に振替');
    Issue.ok(R(PE('css:[data-testid="opt-J-TUE-2026-11-17"]'), 3), '満席');
    await hold(1800);
    Issue.hide();
    await Win.switchTo('code');
    await collapse('packages');
    await Code.openFile('app/src/screens/MakeupScreen.tsx', { top: 0 });
    const dis = Code.findLine(/disabled=\{o\.free < 1\}/);
    await Code.reveal(dis + 4, 500);
    Issue.ok(linesRect(dis, dis, 1150), '満席は選べない（サーバーの空きのとおり）');
    await hold(1800);
    Issue.hide();
    await collapse('app');
    await tap('css:[data-testid="opt-J-SAT11-2026-11-21"]', 'makeup-r-pick', { after: 300 });
    await tap('予約する', 'home-r-booked', { after: 400 });
    await TermTabs.out('server', srv('retry'));
    await Win.switchTo('browser');
    await conClick('#reload', 'console-fixed');
    Issue.ok(R(CE('#week tr[data-lesson="J-TUE-2026-11-17"]'), 2), '火曜は 10人（満席）');
    await hold(1600);
    Issue.ok(R(CE('#week tr[data-lesson="J-SAT11-2026-11-21"]'), 2), '土曜 11:00 に振替 1');
    await hold(1600);
    Issue.hide();
    // りく's credit: until its expiry only
    skip('18:12');
    Caption.set('りくさんの振替券は 11/30 まで：候補は期限までのレッスンだけ（12/4 は出ない）');
    await tap('css:[data-testid="credit-1"] [role="button"]', 'makeup-riku', { after: 400 });
    await hover(PE('レッスンを選ぶ'), 1600);
    await tap('css:[aria-label="戻る"]', 'home-r-booked', { after: 300 });
  });

  /* 5 — 連絡帳: read receipts per guardian */
  scene('notes', async () => {
    Caption.step(5);
    skip('18:18');
    Caption.set('受付から見本さんへ連絡帳：テンプレートを選んで送信');
    await conClick('#template', 'console-template', { after: 500 });
    await conClick('#send button[type="submit"]', 'console-sent');
    await TermTabs.out('server', srv('note', 0, 1));
    Issue.ok(R(CE('#messages li'), 2), '母 未読・父 未読');
    await hold(1800);
    Issue.hide();
    skip('18:20');
    Caption.set('アプリの連絡帳：新しい連絡を開くと既読（保護者ごとにスクールへ）');
    await tap('css:[aria-label="連絡帳"]', 'notes-0', { after: 500 });
    await tap(PE('css:[data-testid^="note-"]')(), 'notes-open', { after: 300 });
    await TermTabs.out('server', srv('note', 1));
    await hover(PE('css:[data-testid="note-body"]'), 1300);
    await Win.switchTo('code');
    await collapse('packages');
    await Code.openFile('app/src/screens/NotesScreen.tsx', { top: 0 });
    const mr = Code.findLine(/if \(!n\.readAt\) \{ await markRead/);
    await Code.reveal(mr + 2, 500);
    Issue.ok(linesRect(mr - 2, mr, 1150), '開いたときに既読（この端末の保護者）');
    await hold(1800);
    Issue.hide();
    await TermTabs.show('server');
    Issue.ok(termLast(/既読 G-001/), '既読：G-001（母）');
    await hold(1600);
    Issue.hide();
    await collapse('app');
    await Win.switchTo('browser');
    skip('18:21');
    await conClick('#reload', 'console-read');
    Caption.fixed('受付の画面：母 既読（18:20）・父 未読 — 保護者ごとに既読がわかる');
    Issue.ok(R(CE('#messages li .reads'), 4), '母 既読・父 未読');
    await hold(2200);
    Issue.hide();
  });

  /* 6 — fees: the statement in the app, the console, the CSV */
  scene('fees', async () => {
    Caption.step(6);
    skip('18:26');
    Caption.set('アプリの月謝：そらさん 7,700円・りくさんは兄弟姉妹割引で 6,930円（税込・内消費税つき）');
    await tap('css:[aria-label="月謝"]', 'fees-0', { after: 500 });
    Issue.ok(R(PE('css:[data-testid="fee-C-0102"]'), 4), '2人目は 10% 引き');
    await hold(1800);
    Issue.ok(R(PE('css:[data-testid="fee-total"]'), 4), '合計 14,630円・うち消費税 1,330円');
    await hold(1800);
    Issue.hide();
    Caption.set('受付の画面の月謝：今日（11/14）入会の家庭（F-031）は 17日分の日割り');
    await hover(CE('#fees'), 600, { ay: 0.3 });
    const row = Con.els('#fees tr[data-family]').filter((r) => /日割り/.test(r.textContent))[0];
    Issue.ok(R(row, 2), '入会月の日割り 4,363円');
    await hold(2000);
    Issue.hide();
    skip('18:28');
    Caption.set('会計ソフトに取り込む CSV を出力（名前は入れず、家庭番号と子ども番号）');
    await conClick('#csv', null, { after: 200 });
    await Browser.download('fees-2026-11.csv', `${(O.csv.length / 1024).toFixed(1)} KB`);
    await wait(900);
    await Win.switchTo('code');
    await collapse('packages');
    await Code.openFile('server/src/school.ts', { top: 0 });
    const fc = Code.findLine(/export function feesCsv/);
    await Code.reveal(fc + 3, 500);
    Issue.ok(linesRect(fc - 1, fc + 1, 1100), '家庭番号・子ども番号（名前は入れない）');
    await hold(1800);
    Issue.hide();
    await collapse('server');
    Code.addFile('fees-2026-11.csv', O.csv.replace(/\r\n/g, '\n').replace(/\n$/, ''), { silent: true });
    Code.show('fees-2026-11.csv', { top: 0 });
    await wait(600);
    const k = Code.findLine(/入会月の日割り/);
    if (k >= 0) { await Code.reveal(k, 500); Issue.ok(linesRect(k, k, 1000), '入会月の日割り 4363'); await hold(1800); }
    const s = Code.findLine(/兄弟姉妹割引/);
    if (s >= 0) { await Code.reveal(s, 400); Issue.ok(linesRect(s - 2, s, 1000), '月謝 2人ぶんと割引 −770'); await hold(1800); }
    Issue.hide();
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('18:33');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t4), { gap: 14 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1500);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(800);
    Caption.allDone();
    Caption.set('かよいノート：欠席連絡と振替（空き・期限）・保護者ごとの既読・月謝の明細と CSV');
    await tap('css:[aria-label="予定"]', 'home-r-booked', { after: 300 });
    await hover(PE('css:[data-testid="credit-1"]'), 1400);
    await wait(7200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/assets', 'dir', 0], ['app/src', 'dir', 0], ['app/src/screens', 'dir', 0], ['app/src/screens/FeesScreen.tsx'], ['app/src/screens/HomeScreen.tsx'],
    ['app/src/screens/MakeupScreen.tsx'], ['app/src/screens/NotesScreen.tsx'], ['app/src/api.ts'], ['app/src/ui.tsx'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/rules', 'dir', 1], ['packages/rules/src', 'dir', 1], ['packages/rules/src/fee.ts'], ['packages/rules/src/index.ts'],
    ['packages/rules/src/makeup.test.ts'], ['packages/rules/src/makeup.ts'], ['packages/rules/package.json'],
    ['server', 'dir', 0], ['server/public', 'dir', 0], ['server/public/console.css'], ['server/public/console.html'], ['server/public/console.js'],
    ['server/src', 'dir', 0], ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/index.ts'], ['server/src/school.ts'], ['server/src/seed.ts'],
    ['server/.env'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT) + '機内モード',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#ffffff', light: false }, nav: { bg: '#ffffff', light: false } });
      await Phone.preload(Object.keys(APP.pages));
      // the school's console in Chrome: the real page (children's and parents' names blurred)
      Con = new Snap(CON, $('#consolePage'), { cls: 'mb-sf', onLoad: (doc) => {
        doc.querySelectorAll('.name, #family').forEach((e) => e.classList.add('pii'));
        doc.querySelectorAll('#messages .meta').forEach((e) => { const t = e.textContent, i = t.indexOf('さん'); if (i > 0) e.innerHTML = '<span class="pii">' + t.slice(0, i) + '</span>' + t.slice(i); });
      } });
      await Con.preload(Object.keys(CON.pages));
      Browser.addTab({ id: 'con', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('con');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
