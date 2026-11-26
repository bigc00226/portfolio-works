/*
 * Timeline: ヨンダラ — a clinic's queue and call app (self-developed, for clinics; the clinic, patients and visits are
 * fictional). A slice of the work on 2026-11-11: the wait estimate (the average of the last 5 consultations × the people
 * ahead) gave NaN with no history (the start of the afternoon) → the department's standard time → the reception: the app
 * takes a number, the staff console and the waiting-room board (numbers only) → calls, the "3 ahead" push (dry run),
 * 不在 (no answer) went back by the number + 3 instead of behind 3 people of the same department → fixed → the phone lost
 * its connection while it was called and stayed stale after reconnecting → hello + since (the server sends what was
 * missed) → tests, commit.
 * Real: the code (movie-work/app-clinic-queue/yondara), every test run, the server's log, git, the app's screens
 * (react-native-web renders of the real Expo code: js/app-snapshot.js) and the staff console / board (js/web-snapshot.js)
 * — tools/snapshots/app-clinic-queue/capture.mjs. Reconstructed: the Expo CLI / Metro output (its QR is real), the
 * emulator and Android's parts (status bar, airplane mode, the notification's delivery). See docs/videos/app-clinic-queue.md.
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
  const ROOT = 'C:\\dev\\yondara';
  const STAFF_URL = 'http://localhost:3000/staff', BOARD_URL = 'http://localhost:3000/board';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Staff = null, Board = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '履歴がない（午後の診察の始め）ときは診療科の標準時間': [{ r: 'rirekiganai(gogonoshinsatsunohajime)', segs: ['履歴が', 'ない', '（', '午後の', '診察の', '始め', '）'] }, { r: 'tokihashinryoukanohyoujunjikan', segs: ['ときは', '診療科の', '標準', '時間'] }],
    '履歴がない（午後の診察の始めなど）ときは診療科の標準時間': [{ r: 'rirekiganai(gogonoshinsatsunohajimenado)', segs: ['履歴が', 'ない', '（', '午後の', '診察の', '始め', 'など', '）'] }, { r: 'tokihashinryoukanohyoujunjikan', segs: ['ときは', '診療科の', '標準', '時間'] }],
    '同じ診療科で待っている人を順番どおりに（不在の本人は除く）': [{ r: 'onajishinryoukademattteiruhitowojunbandoorini', segs: ['同じ', '診療科で', '待っている', '人を', '順番', 'どおりに'] }, { r: '(fuzainohoninhanozoku)', segs: ['（', '不在の', '本人は', '除く', '）'] }],
    'つながり直したアプリ：受け取っていない変更（': [{ r: 'tsunagarinaoshitaapuri:', segs: ['つながり', '直した', 'アプリ', '：'] }, { r: 'uketottteinaihenkou(', segs: ['受け取っていない', '変更', '（'] }],
    'より後）と、いまの順番を送る': { r: 'yoriato)to,imanojunbanwookuru', segs: ['より', '後', '）', 'と、', 'いまの', '順番を', '送る'] },
    '→': { r: 'migi', segs: ['→'] },
    '直近': { r: 'chokkin', segs: ['直近'] },
    '件の平均': { r: 'kennoheikin', segs: ['件の', '平均'] },
    '×': { r: 'kakeru', segs: ['×'] },
    '前の人数（分・切り上げ）': [{ r: 'maenoninzuu(fun/', segs: ['前の', '人数', '（', '分', '・'] }, { r: 'kiriage)', segs: ['切り上げ', '）'] }],
    '前に誰もいなければ': { r: 'maenidaremoinakereba', segs: ['前に', '誰も', 'いなければ'] },
    '分': { r: 'fun', segs: ['分'] },
    '件を送信': { r: 'kenwosoushin', segs: ['件を', '送信'] },
    'つながったら（つながり直しも）受け取った最後の': [{ r: 'tsunagattara(tsunagarinaoshimo)', segs: ['つながったら', '（', 'つながり', '直しも', '）'] }, { r: 'uketottasaigono', segs: ['受け取った', '最後の'] }],
    'を伝えて、そのあとの変更を受け取る': { r: 'wotsutaete,sonoatonohenkouwouketoru', segs: ['を', '伝えて、', 'そのあとの', '変更を', '受け取る'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'machijikannomeyasu(rirekinasi)/', segs: ['待ち時間の', '目安', '（', '履歴', 'なし', '）', '・'] },
    { r: 'fuzainomodoshiichi/', segs: ['不在の', '戻し', '位置', '・'] }, { r: 'tsunagarinaoshinooitsukiwoshuusei', segs: ['つながり', '直しの', '追いつきを', '修正'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const AVG_BODY = between(A.estBug, '  const recent = history.slice', '  return recent.reduce');
  const EST_FIX = between(A.est, '  // 履歴がない', '  if (recent.length === 0)');
  const ET = A.estTest.replace(/\n$/, '').split('\n\n').map(lines);          // [imports, test1, test2, test3 (no history)]
  const ORDER_FIX = between(A.order, '  // 同じ診療科で待っている人を', '  return next ?');
  const HELLO = between(A.server, '  // つながり直したアプリ', '  });');
  const USEQ = between(A.useQueue, '      // つながったら', '      };');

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
    if (/^\[(server|seed)\]/.test(l)) return e.replace(/^\[(server|seed)\]/, '<span class="tc">[$1]</span>');
    if (/^\[ws\]/.test(l)) return e.replace('[ws]', '<span class="tm">[ws]</span>');
    if (/^\[push\]/.test(l)) return e.replace('[push]', '<span class="ty">[push]</span>');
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
  /** the last terminal row matching re */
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
  const SE = (sel) => () => Staff.el(sel);
  const BE = (sel) => () => Board.el(sel);
  const ptext = (id) => { const e = Phone.doc() && Phone.doc().querySelector(`[data-testid="${id}"]`); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  /** the number the app shows (前の人数 / 目安の分) */
  const num = (id) => (ptext(id).match(/\d+/) || ['–'])[0];
  /** a staff button (a real click on the captured console) → the next capture */
  async function staffAct(id, action, next, o = {}) {
    const b = Staff.el(`tr[data-id="${id}"] button[data-act="${action}"]`);
    if (b) await clickUi(b, { kind: 'arrow', after: 80 });
    if (next) await Staff.show(next);
    await wait(o.after != null ? o.after : 300);
  }
  async function showBoard(key) {
    await Board.show(key);
    const r = Board.el('.room.flash');   // the board's own "called" flash (its CSS) plays again when it comes on screen
    if (r) { r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); }
  }
  async function tabTo(id) { if (Browser.active !== id) await Browser.clickTab(id); }
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx$/.test(path)) $('#vsLang').textContent = 'TypeScript JSX'; return r; };
  async function airplane(on) {
    Phone.airplane(on);
    await Keycap.show([on ? '機内モード ON' : '機内モード OFF'], 600);
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('ヨンダラ：クリニックの順番待ち・呼び出しアプリ（自主開発）。受付のあとは車の中でも待てる');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const pi = Code.findLine(/受付番号だけを出す/);
    if (pi >= 0) { await hover(Code.lineEl(pi), 700, { ax: 0.3 }); Issue.ok(linesRect(pi, pi, 1180), '待合室・アプリは受付番号だけ'); await hold(1800); Issue.hide(); }
    const st = Code.findLine(/不在）→ 待ちに戻して/);
    if (st >= 0) { await hover(Code.lineEl(st), 700, { ax: 0.3 }); Issue.ok(linesRect(st - 1, st, 1180), '不在は同じ診療科の 3人あとへ'); await hold(2000); Issue.hide(); }
    const es = Code.findLine(/直近 5件の診察時間の平均/);
    if (es >= 0) { await hover(Code.lineEl(es), 700, { ax: 0.3 }); Issue.ok(linesRect(es, es + 1, 1180), '目安＝前の人数 × 直近 5件の平均'); await hold(2000); Issue.hide(); }
    const rt = Code.findLine(/つながり直したら/);
    if (rt >= 0) { await hover(Code.lineEl(rt), 700, { ax: 0.3 }); Issue.ok(linesRect(rt - 2, rt, 1180), 'WebSocket・あと 3人で通知・追いつく'); await hold(2000); Issue.hide(); }
    Caption.set('状態の移り方（受付票）はできている。今日は待ち時間の目安から');
    await Code.openFile('packages/queue/src/status.ts', { top: 0 });
    const mv = Code.findLine(/^const MOVES/);
    if (mv >= 0) { await hover(Code.lineEl(mv + 2), 900, { ax: 0.4 }); Issue.ok(linesRect(mv, mv + 6, 1000), '待ち → 呼出 → 診察中 → 会計待ち → 完了'); await hold(2000); Issue.hide(); }
    await Code.openFile('packages/queue/src/line.ts', { top: 0 });
    const lu = Code.findLine(/export function lineUp/);
    if (lu >= 0) { await hover(Code.lineEl(lu + 3), 900, { ax: 0.45 }); Issue.ok(linesRect(lu + 2, lu + 4, 1100), '呼出中と待ちを pos の順に：前の人数と目安'); await hold(2200); Issue.hide(); }
    await Code.openFile(P.est, { top: 0 });
    const v = Code.findLine(/export function avgMinutes/);
    await Code.reveal(v + 4, 600);
    Issue.show(linesRect(v, v + 7, 1000), 'avgMinutes・estimateWait：これから');
    await hold(1500);
    Issue.hide();
    await collapse('docs');
  });

  /* 2 — the wait estimate and its tests: NaN with no history */
  scene('estimate', async () => {
    Caption.step(2);
    skip('15:03');
    Caption.set('目安＝前の人数 × 同じ診療科・時間帯の直近 5件の診察時間の平均（分・切り上げ）');
    const a = Code.findLine(/throw new Error\('TODO: avgMinutes'\)/);
    await Code.selectLines(a, a);
    await Code.type(K.codeScript(AVG_BODY, JA), { kps: 18 });
    const e = Code.findLine(/throw new Error\('TODO: estimateWait'\)/);
    await Code.selectLines(e, e);
    await Code.type(K.codeScript(['  return Math.ceil(ahead * avgMinutes(history, dept));'], JA), { kps: 18 });
    await Code.save();
    check(P.est, A.estBug, 'est-bug');
    skip('15:06');
    Caption.set('単体テスト（node:test）：平均の計算・前に誰もいない・履歴がないとき');
    await Code.newFile(P.estTest);
    await Code.type(K.codeScript([...ET[0], '', ...ET[1], '', ...ET[2]], JA), { kps: 20 });
    skip('15:08');
    Caption.set('履歴がないとき（午後の診察の始め）は、内科で前に 2人なら 8分 × 2 = 16分');
    await Code.type(K.codeScript(['', ...ET[3], ''], JA, { after: ET[2][ET[2].length - 1] }), { kps: 18 });
    await wait(500);
    await Code.save({ noStatus: true });
    check(P.estTest, A.estTest, 'est-test');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 18 });
    Caption.issue('目安が NaN', '履歴がない（午後の始め）と 0 ÷ 0 = NaN。サーバーの目安のテストも同じ原因で失敗');
    await termScroll(/^✖ failing tests:/, 800, 0);
    Issue.show(termRect(/^\s*NaN !== 16/), 'NaN（期待は 16分）');
    await hold(2200);
    Issue.hide();
    await termScroll(/^test at server/, 700, 0);
    Issue.show(termRect(/^\s*\+\s+NaN/, /^\s*-\s+8$/), 'サーバー：目安が NaN');
    await hold(2000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('履歴がないときは診療科の標準時間（内科 8分・小児科 6分）で見積もる');
    await Code.openFile(P.est);
    await typeBelow('  const recent = history.slice', EST_FIX, { kps: 16 });
    await Code.save();
    check(P.est, A.est, 'est-fix');
    await Term.run('npm test', out(O.tests.t2), { gap: 22 });
    Caption.fixed('8件すべて成功：履歴がなくても 内科で前に 2人なら 16分');
    Issue.ok(termRect(/ℹ tests 8/, /ℹ fail 0/), 'tests 8 ・ pass 8 ・ fail 0');
    await hold(1800);
    Issue.hide();
  });

  /* 3 — the server, the staff console, the board, the app: a number */
  scene('reception', async () => {
    Caption.step(3);
    skip('15:14');
    Caption.set('開発用のデータ（架空の患者さん・今日の午後の受付 12件）を入れて、API サーバーを起動');
    await Term.run('npm run seed', out(O.seed[0]), { gap: 40 });
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(300);
    skip('15:16');
    Caption.set('受付・スタッフの画面（名前つき・操作）と、待合室の表示（受付番号だけ）を Chrome で開く');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000/staff', { after: 100 });
    Browser.loading('staff', true);
    await Staff.show('staff-0');
    Browser.nav('staff', { title: WEB.pages['staff-0'].title, url: STAFF_URL, page: 'staff', fav: 'dev' });
    await wait(300);
    Browser.loading('staff', false);
    await hover(SE('section[data-dept="naika"] table'), 1000, { ay: 0.3 });
    await hover(SE('tr[data-id="5"] .st'), 700);
    Issue.ok(R(SE('section[data-dept="naika"] .hist'), 4), '午後の診察時間（直近）→ 平均');
    await hold(1800);
    Issue.hide();
    await Browser.newTab('board');
    await Browser.typeUrl('localhost:3000/board', { after: 100 });
    Browser.loading('board', true);
    await showBoard('board-0');
    Browser.nav('board', { title: WEB.pages['board-0'].title, url: BOARD_URL, page: 'board', fav: 'dev' });
    await wait(300);
    Browser.loading('board', false);
    await TermTabs.out('server', srv('pages'));
    await hover(BE('.line[data-dept="naika"] .nums'), 900);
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
    await Term.out(Expo.openLines({ url: 'exp+yondara://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 110 });
    Win.open('emu');
    Phone.splash({ bg: '#2f6fde', img: 'assets/splash-icon.svg', size: 170 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(800);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1031, ms: 5412, dur: 3000, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('reception');
    Phone.splash(false);
    await TermTabs.out('server', srv('app'));
    skip('15:20');
    Caption.set('診療科ごとのお待ちの人数と目安。内科を選んで受付する');
    await hover(PE('css:[aria-label="内科"]'), 900);
    await tap('受付する', 'ticket-a', { after: 400 });
    await TermTabs.out('server', srv('issue'));
    Caption.fixed(`受付番号 13：前に ${num('ahead')}人・目安 約 ${num('eta')}分（前は 6・8・9・11番）`);
    Issue.ok(R(PE('css:[data-testid="ticket"]'), 4), '受付番号 13');
    await hold(1600);
    Issue.ok(R(PE('css:[data-testid="line"]'), 4), '同じ診療科の順番（番号だけ）');
    await hold(1600);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.ok(termLast(/POST \/api\/tickets 201/), '受付：13番 内科');
    await hold(1800);
    Issue.hide();
    await Win.switchTo('browser');
    await showBoard('board-1');
    Issue.ok(R(BE('.line[data-dept="naika"] .nums'), 6), '待合室の表示にも 13（名前は出さない）');
    await hold(1600);
    Issue.hide();
  });

  /* 4 — calls, the "3 ahead" notification, 不在 → behind 3 people */
  scene('calls', async () => {
    Caption.step(4);
    skip('15:24');
    Caption.set('受付の画面で診察を進める：5番 診察終了 → 6番を呼出');
    await tabTo('staff');
    await Staff.show('staff-1');
    await staffAct(5, 'finish', 'staff-2');
    Issue.ok(R(SE('section[data-dept="naika"] .hist'), 4), '5番の診察時間が加わって平均が変わる');
    await hold(1600);
    Issue.hide();
    await staffAct(6, 'call', 'staff-3');
    await TermTabs.out('server', srv('finish5'));
    await TermTabs.out('server', srv('call6'));
    await tabTo('board');
    await showBoard('board-call6');
    Issue.ok(R(BE('.room[data-room="1"]'), 4), '6番 → 診察室 1');
    await hold(1500);
    Issue.hide();
    await Phone.show('ticket-b', { anim: 'fade' });
    skip('15:25');
    Caption.set('6番が診察室へ → 13番は前に 3人：サーバーが通知（開発中は送らずにログ）');
    await tabTo('staff');
    await staffAct(6, 'start', 'staff-4');
    await TermTabs.out('server', srv('start6'));
    await Phone.show('ticket-c', { anim: 'fade' });
    await Phone.notify({ app: 'ヨンダラ', title: '13番 まもなく順番です', body: (O.server.find((l) => /\[push\]/.test(l.line)) || { line: '' }).line.replace(/^.*— /, ''), icon: 'assets/notify.svg', color: '#2f6fde' });
    Issue.ok(R(PE('css:[data-testid="ahead"]'), 4), `前に ${num('ahead')}人`);
    await hold(2200);
    Phone.hideNotify();
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.ok(termRect(/\[push\]/), '通知（dry-run）');
    await hold(1500);
    Issue.hide();
    // 不在
    skip('15:33');
    Caption.set('6番 診察終了 → 8番を呼出。8番の方がいない → 不在（3人あとへ）');
    await Win.switchTo('browser');
    await staffAct(6, 'finish', null, { after: 120 });
    await staffAct(8, 'call', 'staff-5');
    await TermTabs.out('server', srv('call8'));
    skip('15:35');
    await hover(SE('tr[data-id="8"] .name'), 500);
    await staffAct(8, 'absent', 'staff-absent-bug');
    await TermTabs.out('server', srv('absent-bug'));
    await Phone.show('ticket-d', { anim: 'fade' });
    Caption.issue('不在の戻し位置', '8番が 11番のすぐあと（13番より前）：3人あとのはずが 2人あと');
    Issue.show(R(SE('tr[data-id="8"]'), 2), '9 → 11 → 8 → 13');
    await hold(2400);
    Issue.show(R(PE('css:[data-testid="line"]'), 4), '13番の前に 8番');
    await hold(1800);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.show(termRect(/8番 不在/), '11番のあと');
    await hold(1600);
    Issue.hide();
    Caption.set('原因：受付番号＋3 の位置へ戻していた。番号は内科・小児科の通し番号なので 3人あとにならない');
    await Code.openFile(P.order, { top: 0 });
    const r = Code.findLine(/return t\.pos \+ ABSENT_BACK \+ 0\.5/);
    await Code.reveal(r, 600);
    Issue.show(linesRect(r - 1, r, 1000), '番号 + 3（診療科がまざる）');
    await hold(2200);
    Issue.hide();
    Caption.set('同じ診療科で待っている人を順番に並べて、3人目と 4人目のあいだへ（3人いなければ最後）');
    await Code.selectLines(r - 1, r);
    await Code.type(K.codeScript(ORDER_FIX, JA), { kps: 16 });
    await Code.save();
    check(P.order, A.order, 'order-fix');
    await TermTabs.out('server', srv('fix-order'), { gap: 40 });
    Caption.set('テストも追加：内科と小児科がまざった番号で、3人あと・3人いなければ最後');
    await Code.newFile(P.orderTest);
    await Code.paste(A.orderTest);
    await Code.save({ noStatus: true });
    check(P.orderTest, A.orderTest, 'order-test');
    const ex = Code.findLine(/\[9, 11, 13, 8, 15\]/);
    if (ex >= 0) { await Code.reveal(ex, 400); await hover(Code.lineEl(ex), 700, { ax: 0.6 }); Issue.ok(linesRect(ex - 2, ex, 1150), '8番は 9・11・13番のあと（小児科の 10・12 は数えない）'); await hold(2000); Issue.hide(); }
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3), { gap: 16 });
    Issue.ok(termRect(/ℹ tests 10/, /ℹ fail 0/), '10件成功');
    await hold(1400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // the same action again
    skip('15:41');
    Caption.set('もう一度：8番を呼出 → 不在');
    await Win.switchTo('browser');
    await staffAct(8, 'call', 'staff-6');
    skip('15:42');
    await staffAct(8, 'absent', 'staff-absent-fixed');
    await TermTabs.out('server', srv('absent-fixed'));
    await Phone.show('ticket-e', { anim: 'fade' });
    Caption.fixed(`8番は 9・11・13番のあと（3人あと）。13番は前に ${num('ahead')}人`);
    Issue.ok(R(SE('section[data-dept="naika"] table'), 2), '9 → 11 → 13 → 8');
    await hold(2000);
    Issue.ok(R(PE('css:[data-testid="line"]'), 4), '13番のあとに 8番');
    await hold(1600);
    Issue.hide();
  });

  /* 5 — the phone loses its connection while 13 is called */
  scene('reconnect', async () => {
    Caption.step(5);
    skip('15:43');
    Caption.set('9番を呼出 → 診察開始。13番は前に 1人');
    await staffAct(9, 'call', 'staff-call9', { after: 120 });
    await staffAct(9, 'start', 'staff-start9');
    await TermTabs.out('server', srv('call9'));
    await Phone.show('ticket-f', { anim: 'fade' });
    await hover(PE('css:[data-testid="ahead"]'), 900);
    skip('15:46');
    Caption.set('13番の方は駐車場の車で待つ。電波が切れた想定（エミュレーターの機内モード）');
    await airplane(true);
    await Phone.show('ticket-off');
    await hover(PE(/^オフラインです/), 900);
    skip('15:51');
    Caption.set('そのあいだに診察が進む：9番 終了 → 11番 呼出・診察 → 11番 終了 → 13番を呼出');
    await staffAct(9, 'finish', null, { after: 100 });
    await staffAct(11, 'call', 'staff-call11', { after: 100 });
    await staffAct(11, 'start', 'staff-7');
    skip('15:58');
    await staffAct(11, 'finish', null, { after: 100 });
    await staffAct(13, 'call', 'staff-call13');
    await TermTabs.out('server', srv('while-off'));
    await tabTo('board');
    await showBoard('board-call13');
    await hover(BE('.room[data-room="1"] .no'), 900);
    skip('15:59');
    Caption.set('電波が戻る（車の中）');
    await airplane(false);
    await Phone.show('ticket-stale');
    await TermTabs.out('server', srv('online-bug'));
    await wait(600);
    Caption.issue('つながり直し', '待合室では 13番を呼出中なのに、アプリは「前に 1人」のまま');
    Issue.show(R(BE('.room[data-room="1"]'), 4), '13番 → 診察室 1');
    await hold(1600);
    Issue.show(R(PE('css:[data-testid="ahead"]'), 4), '前に 1人（古いまま）');
    await hold(2200);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.show(termLast(/接続（3）/), 'つながり直しても何も届かない');
    await hold(1800);
    Issue.hide();
    Caption.set('原因：アプリはつながったあと次の変更を待つだけ。そのあいだの変更（13番の呼出）は届かない');
    await collapse('packages');
    await Code.openFile(P.useQueue, { top: 0 });
    const om = Code.findLine(/sock\.onmessage = \(e\) => apply/);
    await Code.reveal(om + 3, 500);
    Issue.show(linesRect(om - 3, om, 1100), 'つながったら、変更を待つだけ');
    await hold(2200);
    Issue.hide();
    Caption.set('つながった（つながり直した）とき、アプリは最後に受け取った seq を送り、サーバーはそのあとの変更を返す');
    await collapse('app');
    await Code.openFile(P.server, { top: 0 });
    await Code.overwrite('dueForNotice, HttpError', [{ direct: 'dueForNotice, eventsSince, HttpError' }], { kps: 16 });
    D.KeyStrip.hideNow();
    await typeBelow('  console.log(`[ws] 接続', HELLO, { kps: 16 });
    await Code.save();
    check(P.server, A.server, 'server-fix');
    await TermTabs.out('server', srv('fix-sync'), { gap: 40 });
    await collapse('server');
    await Code.openFile(P.useQueue, { top: 0 });
    const m = Code.findLine(/sock\.onmessage = \(e\) => apply/);
    await Code.reveal(m + 2, 500);
    await Code.selectLines(m, m);
    await Code.type(K.codeScript(USEQ, JA), { kps: 16 });
    await Code.save();
    check(P.useQueue, A.useQueue, 'usequeue-fix');
    await TermTabs.show('expo');
    await Term.out([Expo.bundledLine({ ms: 61, modules: 1 })]);
    await Keycap.show(['R'], 500);
    await Term.out([`<span class="tdim">›</span> Reloading apps`, Expo.bundledLine({ ms: 588, modules: 1031 })], { gap: 300 });
    skip('16:04');
    await Phone.show('called', { anim: 'fade' });
    await TermTabs.show('server');
    await TermTabs.out('server', srv('reload'));
    Caption.set('開き直すと 13番 呼出中。電波が切れているあいだの変更でも確かめる');
    Issue.ok(R(PE('css:[data-testid="called"]'), -2), '13番 → 診察室 1');
    await hold(1400);
    Issue.ok(termLast(/0件を送信/), 'hello：最後の seq（受け取りもれなし）');
    await hold(1600);
    Issue.hide();
    skip('16:05');
    await Win.switchTo('browser');
    await tabTo('staff');
    await staffAct(13, 'start', 'staff-start13');
    await TermTabs.out('server', srv('start13'));
    await Phone.show('exam', { anim: 'fade' });
    skip('16:06');
    await airplane(true);
    await Phone.show('exam-off');
    skip('16:12');
    await staffAct(13, 'finish', 'staff-finish13');
    await TermTabs.out('server', srv('finish13'));
    skip('16:13');
    await airplane(false);
    await Phone.show('billing', { anim: 'fade' });
    await TermTabs.out('server', srv('online-fixed'));
    Caption.fixed('電波が戻るとすぐに「会計待ち」：そのあいだの変更（診察終了）を受け取った');
    Issue.ok(R(PE('css:[data-testid="notes"]'), 4), 'そのあいだのお知らせ');
    await hold(1800);
    Issue.ok(R(SE('tr[data-id="13"]'), 2), '受付の画面も 13番 会計待ち');
    await hold(1600);
    await Win.switchTo('code');
    Issue.ok(termLast(/1件を送信/), 'since のあとの 1件を送信');
    await hold(1800);
    Issue.hide();
  });

  /* 6 — tests, commit */
  scene('done', async () => {
    Caption.step(6);
    skip('16:14');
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
    Caption.set('ヨンダラ：履歴がなくても目安・不在は 3人あと・電波が戻ったら呼出に追いつく');
    await hover(PE('css:[data-testid="notes"]'), 1400);
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/assets', 'dir', 0], ['app/src', 'dir', 0], ['app/src/screens', 'dir', 0], ['app/src/screens/ReceptionScreen.tsx'], ['app/src/screens/TicketScreen.tsx'],
    ['app/src/api.ts'], ['app/src/patient.ts'], ['app/src/theme.ts'], ['app/src/ui.tsx'], ['app/src/useQueue.ts'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/queue', 'dir', 1], ['packages/queue/src', 'dir', 1], ['packages/queue/src/estimate.ts'], ['packages/queue/src/index.ts'], ['packages/queue/src/line.ts'],
    ['packages/queue/src/order.ts'], ['packages/queue/src/status.test.ts'], ['packages/queue/src/status.ts'], ['packages/queue/package.json'],
    ['server', 'dir', 0], ['server/public', 'dir', 0], ['server/public/board.css'], ['server/public/board.html'], ['server/public/board.js'], ['server/public/common.js'],
    ['server/public/staff.css'], ['server/public/staff.html'], ['server/public/staff.js'],
    ['server/src', 'dir', 0], ['server/src/clinic.test.ts'], ['server/src/clinic.ts'], ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/index.ts'], ['server/src/push.ts'], ['server/src/seed.ts'],
    ['server/.env'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT) + '機内モード ON OFF',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#ffffff', light: false }, nav: { bg: '#f3f6fb', light: false } });
      await Phone.preload(Object.keys(APP.pages));
      // the staff console and the waiting-room board in Chrome: the real pages (patients' names blurred on the console)
      const staffKeys = Object.keys(WEB.pages).filter((k) => k.startsWith('staff')), boardKeys = Object.keys(WEB.pages).filter((k) => k.startsWith('board'));
      Staff = new Snap(WEB, $('#staffPage'), { cls: 'mb-sf', onLoad: (doc) => doc.querySelectorAll('td.name').forEach((e) => e.classList.add('pii')) });
      Board = new Snap(WEB, $('#boardPage'), { cls: 'mb-sf' });
      await Staff.preload(staffKeys);
      await Board.preload(boardKeys);
      Browser.addTab({ id: 'staff', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('staff');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
