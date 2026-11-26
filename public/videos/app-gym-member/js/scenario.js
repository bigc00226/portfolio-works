/*
 * Timeline: FIT DEMO — a fitness-gym member app (self-developed, for gyms; the gym, members and records are fictional).
 * A slice of the work on 2026-11-04: the member QR (a signed token that changes every 30 s, made on the phone) and its
 * check at the front desk — the first check let a 5-minute-old QR through (a unit mix-up: 30_000 "ms" compared with
 * 30-second steps) → check-in at the desk, the reused QR refused → crowding: the count never went down (it counted every
 * check-in of the day) → records and the progress graph → offline records: queued on the phone, sent twice when the
 * connection came back (two places start the sync) → an id made on the phone + an idempotent upsert → tests, commit.
 * Real: the code (movie-work/app-gym-member/fitdemo), every test run, the server's log, git, the app's screens
 * (react-native-web renders of the real Expo code: js/app-snapshot.js) and the front-desk page (js/desk-snapshot.js) —
 * tools/snapshots/app-gym-member/capture.mjs. Reconstructed: the Expo CLI / Metro output (its QR is real), the
 * emulator and Android's parts (status bar, airplane mode), the desk camera seeing the phone (the token it reads is the
 * app's real one; the page's camera needs a tablet), the QR countdown between two real renders. See docs/videos/app-gym-member.md.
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
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT, DESK = window.DESK_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\fitdemo';
  const DESK_URL = 'http://localhost:3000/desk';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Desk = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code) */
  const JA = {
    '時計のずれは': { r: 'tokeinozureha', segs: ['時計の', 'ずれは'] },
    '秒まで': { r: 'byoumade', segs: ['秒', 'まで'] },
    '受付（サーバー）：署名と期限を確かめる': [{ r: 'uketsuke(sa-ba-):', segs: ['受付', '（サーバー）', '：'] }, { r: 'shomeitokigenwotashikameru', segs: ['署名と', '期限を', '確かめる'] }],
    '分前の': { r: 'funmaeno', segs: ['分前の'] },
    '（スクリーンショット）は期限切れ': { r: '(sukuri-nshotto)hakigengire', segs: ['（スクリーンショット）は', '期限切れ'] },
    'チェックアウトした人・3時間たった人は数えない': [{ r: 'chekkuautositahito/', segs: ['チェックアウトした', '人', '・'] }, { r: '3jikantattahitohakazoenai', segs: ['3時間', 'たった', '人は', '数えない'] }],
    '同じ': { r: 'onaji', segs: ['同じ'] },
    'がもう一度届いても': { r: 'gamouichidotodoitemo', segs: ['が', 'もう一度', '届いても'] },
    '件のまま（再送・同時送信で二重にしない）': [{ r: 'kennomama(saisou/', segs: ['件の', 'まま', '（', '再送', '・'] }, { r: 'doujisoushindenijuunisinai)', segs: ['同時送信で', '二重に', 'しない', '）'] }],
    '記録の': { r: 'kirokuno', segs: ['記録の'] },
    'がありません': { r: 'gaarimasen', segs: ['が', 'ありません'] },
  };
  const FIX_QR = [{ r: 'tokeinozurehazengo', segs: ['時計の', 'ずれは', '前後'] }, { direct: ' 1' }, { r: 'suteppu(30byou)made', segs: ['ステップ', '（30秒）', 'まで'] }];
  const FIX_SYNC = [{ direct: 'id ' }, { r: 'hatanmatsudekimeru:', segs: ['は', '端末で', '決める', '：'] }, { r: 'okurinaositemo,sa-ba-deonajikirokudatowakaru', segs: ['送り直しても、', 'サーバーで', '同じ', '記録だと', 'わかる'] }];
  const COMMIT = [{ direct: 'git commit -m "QR ' }, { r: 'nokigen/konzatsunokazoekata/', segs: ['の', '期限', '・', '混雑の', '数え方', '・'] }, { r: 'kirokunonijuutourokuwoshuusei(tanmatsude', segs: ['記録の', '二重登録を', '修正', '（', '端末で'] },
    { direct: ' id' }, { r: '/sa-ba-de', segs: ['・', 'サーバーで'] }, { direct: ' upsert' }, { r: ')', segs: ['）'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const QR_BLOCK = between(A.qrBug, '// 時計のずれは', '}');
  const QT = A.qrTest.replace(/\n$/, '').split('\n\n').map(lines);          // [imports, consts, test1, test2 (expired), test3]
  const CROWD_FIX = between(A.crowd, '  const limit', '  return visits');
  const CROWD_TEST = between(A.crowdTest, "test('チェックアウトした人", '});');
  const GYM_FIX = between(A.gym, '      // 同じ id', "      if (!r.id)");
  const GYM_TEST = between(A.gymTest, "test('同じ id の記録を", '});');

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
    if (/^\[sse\]/.test(l)) return e.replace('[sse]', '<span class="tm">[sse]</span>');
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
  const DE = (sel) => () => Desk.el(sel);
  async function desk(key) { await Desk.show(key); }
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx?$/.test(path)) $('#vsLang').textContent = path.endsWith('x') ? 'TypeScript JSX' : 'TypeScript'; return r; };
  /** the QR countdown of the app between two real renders (the app redraws every second) */
  async function countdown(from, to) {
    const d = Phone.doc();
    const n = d && d.querySelector('[data-testid="qr-left"]'), bar = d && d.querySelector('[data-testid="qr-bar"]');
    for (let s = from; s >= to; s--) { if (n) n.textContent = s; if (bar) bar.style.width = (s / 30) * 100 + '%'; await wait(1000); }
  }
  /** RECONSTRUCTED: the desk camera sees the phone — the app's own QR (its render) in the camera view, then the page's answer */
  async function scan(o = {}) {
    const q = Phone.doc().querySelector('[data-testid="member-qr"]');
    const cam = Desk.el('#cam');
    if (!q || !cam) return;
    const box = q.getBoundingClientRect();
    const c = document.createElement('canvas');
    c.width = box.width; c.height = box.height;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#0d1117';
    q.querySelectorAll('div').forEach((e) => { if (e.ownerDocument.defaultView.getComputedStyle(e).backgroundColor === 'rgb(13, 17, 23)') { const r = e.getBoundingClientRect(); g.fillRect(r.left - box.left, r.top - box.top, r.width, r.height); } });
    const doc = cam.ownerDocument;
    const ov = doc.createElement('div');
    ov.style.cssText = 'position:absolute;left:50%;top:50%;width:176px;height:176px;margin:-88px 0 0 -88px;transform:rotate(-4deg) scale(.96);border-radius:14px;overflow:hidden;box-shadow:0 0 0 10px #1c2430,0 18px 40px rgba(0,0,0,.6);opacity:0;transition:opacity .35s, transform .6s;';
    ov.innerHTML = `<img src="${c.toDataURL()}" style="width:100%;height:100%;display:block"><i style="position:absolute;left:0;right:0;height:3px;top:0;background:#2dd4bf;box-shadow:0 0 12px #2dd4bf;animation:scanLine 1s linear infinite"></i>`;
    if (!doc.getElementById('scanCss')) { const st = doc.createElement('style'); st.id = 'scanCss'; st.textContent = '@keyframes scanLine{0%{top:0}100%{top:100%}}'; doc.head.appendChild(st); }
    cam.appendChild(ov);
    await wait(60);
    ov.style.opacity = '1'; ov.style.transform = 'rotate(-2deg) scale(1)';
    await wait(o.ms || 1500);
    ov.remove();
  }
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
    Caption.set('FIT DEMO：フィットネスジムの会員アプリ（自主開発）。今日は会員証 QR の確認・混雑度・オフラインの記録');
    await hover(Code.lineEl(3), 1100, { ax: 0.35 });
    const q = Code.findLine(/30秒ごとに変わる/);
    if (q >= 0) { await hover(Code.lineEl(q), 700, { ax: 0.3 }); Issue.ok(linesRect(q, q + 2, 1180), '署名つき・30秒で変わる・期限 ±30秒・使い回し不可'); await hold(2600); Issue.hide(); }
    const c = Code.findLine(/いま館内にいる人数 = /);
    if (c >= 0) { await hover(Code.lineEl(c), 700, { ax: 0.3 }); Issue.ok(linesRect(c, c, 1180), 'チェックアウト・3時間で館内から外す'); await hold(2000); Issue.hide(); }
    const o = Code.findLine(/電波がないとき/);
    if (o >= 0) { await hover(Code.lineEl(o), 700, { ax: 0.3 }); Issue.ok(linesRect(o, o, 1180), 'オフラインでも記録・二重にしない'); await hold(2000); Issue.hide(); }
    Caption.set('QR はアプリ（端末の中）で作り、受付でサーバーが確かめる。作る側（makeQr）はできている');
    await Code.openFile(P.qr, { top: 0 });
    const mk = Code.findLine(/export function makeQr/);
    if (mk >= 0) { await hover(Code.lineEl(mk), 900, { ax: 0.4 }); Issue.ok(linesRect(mk - 1, mk + 3, 1000), '会員番号.ステップ.署名（HMAC-SHA256）'); await hold(2200); Issue.hide(); }
    const v = Code.findLine(/export function verifyQr/);
    await Code.reveal(v + 1, 600);
    Issue.show(linesRect(v - 1, v + 2, 1100), 'verifyQr：これから');
    await hold(1600);
    Issue.hide();
    await collapse('docs');
  });

  /* 2 — verifyQr and its tests */
  scene('qr', async () => {
    Caption.step(2);
    skip('19:03');
    Caption.set('verifyQr：形式 → 会員の鍵で署名を確かめる → 期限（時計のずれ）');
    const v = Code.findLine(/export function verifyQr/);
    await Code.selectLines(v - 1, v + 2);
    await Code.type(K.codeScript(QR_BLOCK, JA), { kps: 18 });
    await Code.save();
    check(P.qr, A.qrBug, 'qr-bug');
    skip('19:07');
    Caption.set('単体テスト（node:test）：5分前の QR（スクリーンショット）は期限切れになること');
    await Code.newFile(P.qrTest);
    await Code.type(K.codeScript([...QT[0], '', ...QT[1], '', ...QT[3]], JA), { kps: 19 });
    skip('19:10');
    Code.insertLines(QT[0].length + QT[1].length + 2, [...QT[2], '']);
    Code.insertLines(Code.files[P.qrTest].lines.length, ['', ...QT[4], '']);
    await wait(700);
    await Code.save({ noStatus: true });
    check(P.qrTest, A.qrTest, 'qr-test');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 20 });
    Caption.issue('期限切れが通る', '5分前の QR が ok: true になった：30_000（ミリ秒のつもり）を 30秒のステップ数と比べていた');
    await termScroll(/^\s*\+ actual - expected/, 800, 3);
    Issue.show(termRect(/\+ actual - expected/, /reason: 'expired'/), '期限切れのはずが ok: true');
    await hold(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('ステップの数で比べる：前後 1ステップ（30秒）まで');
    await Code.openFile(P.qr);
    await Code.overwrite('時計のずれは 30秒まで', FIX_QR, { kps: 15 });
    await Code.overwrite('30_000', [{ direct: '1' }], { kps: 10 });
    await Code.save();
    check(P.qr, A.qr, 'qr-fix');
    await Term.run('npm test', out(O.tests.t2), { gap: 26 });
    Caption.fixed('8件すべて成功：5分前の QR は expired');
    Issue.ok(termRect(/ℹ tests 8/, /ℹ fail 0/), 'tests 8 ・ pass 8 ・ fail 0');
    await hold(2000);
    Issue.hide();
  });

  /* 3 — the server, the desk, the app on the emulator: check-in, the reused QR */
  scene('checkin', async () => {
    Caption.step(3);
    skip('19:13');
    Caption.set('開発用のデータ（架空の会員 90人・今日の来館 64件）を入れて、API サーバーを起動');
    await Term.run('npm run seed', out(O.seed[0]), { gap: 40 });
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(400);
    Caption.set('受付端末（タブレットの Chrome）：会員証の QR をカメラで読み取り、館内の人数と会員を表示');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000/desk', { after: 100 });
    Browser.loading('desk', true);
    await desk('desk');
    Browser.nav('desk', { title: DESK.pages.desk.title, url: DESK_URL, page: 'desk', fav: 'dev' });
    await wait(400);
    Browser.loading('desk', false);
    await TermTabs.out('server', srv('desk'));
    await hover(DE('#cam'), 900);
    await hover(DE('.inside'), 900, { ay: 0.2 });
    Caption.set('アプリは Expo（開発ビルド）。Metro を起動して Android エミュレーターで開く');
    await Win.switchTo('code');
    await TermTabs.add({ id: 'expo', name: 'expo', cwd: ROOT });
    await Term.run('cd app', [], { kps: 12 });
    TermTabs.get('expo').cwd = ROOT + '\\app';
    Term.prompt = `PS ${ROOT}\\app> `;
    await Term.run('npx expo start', Expo.startLines({ cwd: ROOT + '\\app', qr: O.qr, url: O.devUrl, devBuild: true, env: ['.env', 'EXPO_PUBLIC_API_URL'] }), { gap: 24, noPrompt: true });
    TermTabs.busy('expo', true);
    await hold(500);
    await Keycap.show(['A'], 500);
    await Term.out(Expo.openLines({ url: 'exp+fitdemo-member://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 110 });
    Win.open('emu');
    Phone.splash({ bg: '#0d1117', img: 'assets/splash-icon.webp', size: 170 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(800);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1094, ms: 5871, dur: 3000, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('home-q1');
    Phone.splash(false);
    mark('app');
    Caption.set('会員証：QR は端末の中で作るので電波がなくても出せる。30秒ごとに新しくなる');
    await hover(PE('css:[data-testid="member-qr"]'), 600);
    Issue.ok(R(PE('css:[data-testid="member-qr"]'), 6), '会員番号.ステップ.署名');
    await countdown(22, 19);
    Issue.hide();
    skip('19:18');
    await Phone.show('home-q2');
    await countdown(29, 28);
    const cd = countdown(27, 20);
    await Win.switchTo('code');
    await Code.openFile('app/src/screens/HomeScreen.tsx', { top: 0 });
    const mq = Code.findLine(/const token = makeQr\(/);
    if (mq >= 0) { await Code.reveal(mq, 600); await hover(Code.lineEl(mq), 800, { ax: 0.45 }); Issue.ok(linesRect(mq - 1, mq, 1100), '会員の鍵（SecureStore）で、端末の中で作る'); await hold(1800); Issue.hide(); }
    await cd;
    // the desk reads it (camera: reconstructed — the QR is the app's own)
    Caption.set('受付のカメラにかざす → サーバーが署名・期限・使い回しを確かめてチェックイン');
    await Win.switchTo('browser');
    await scan();
    await desk('desk-ok');
    await TermTabs.out('server', srv('checkin'));
    Issue.ok(R(DE('#result'), 2), 'チェックインしました（19:18）');
    await hold(1800);
    Issue.hide();
    await Phone.show('home-in', { anim: 'fade' });
    await hover(PE(/^チェックイン中/), 1300);
    // the same QR again (a screenshot shared with someone)
    Caption.set('スクリーンショットの使い回しを想定して、同じ QR をもう一度');
    await scan({ ms: 1200 });
    await desk('desk-used');
    await TermTabs.out('server', srv('used'));
    Caption.fixed('使用済みの QR は入れない（受け付けた QR と、それより前の QR は断る）');
    Issue.ok(R(DE('#result'), 2), 'この QR は使用済みです（409）');
    await hold(2200);
    Issue.hide();
    await Win.switchTo('code');
    await collapse('app');
    await Code.openFile(P.gym, { top: 0 });
    const u = Code.findLine(/if \(r\.step <= m\.last_step\)/);
    if (u >= 0) { await Code.reveal(u, 600); await hover(Code.lineEl(u), 800, { ax: 0.4 }); Issue.ok(linesRect(u - 1, u, 1150), '受け付けた QR と、それより前の QR は 409'); await hold(2200); Issue.hide(); }
    await Win.switchTo('browser');
  });

  /* 4 — crowding: the count never goes down */
  scene('crowd', async () => {
    Caption.step(4);
    skip('19:22');
    const present = (Desk.el('#present') || {}).textContent, listed = (Desk.el('#insideN') || {}).textContent;
    Caption.issue('混雑度', `いま館内 ${present}人・混雑？ 館内の会員の一覧は ${listed}しかいない`);
    Issue.show(R(DE('.now'), 4), `${present}人・混雑`);
    await hold(2000);
    Issue.show(R(DE('h3 small'), 6), `一覧は ${listed}`);
    await hold(1600);
    Issue.hide();
    Caption.set('チェックアウトしてみる');
    await hover(DE('.inside li:not(:has([data-id="M0128"])) .name'), 600);
    await clickUi(Desk.el('.inside li:not(:has([data-id="M0128"])) button'), { after: 120 });
    await desk('desk-out-bug');
    await TermTabs.out('server', srv('checkout-bug'));
    Caption.issue('混雑度', 'チェックアウトしても 65人のまま減らない。アプリも 65人・混雑');
    Issue.show(R(DE('.now'), 4), '65人のまま');
    await hold(2000);
    Issue.hide();
    await tap('css:[aria-label="混雑"]', 'crowd-bug', { after: 500 });
    Issue.show(R(PE(/^65/), 6), '65人・時間ごとの棒も増える一方');
    await hold(2000);
    Issue.hide();
    // the cause: presentAt (shared by the server's /api/crowd)
    await Win.switchTo('code');
    await collapse('app');
    await Code.openFile(P.crowd, { top: 0 });
    const r = Code.findLine(/return visits\.filter\(\(v\) => v\.checkinAt <= t\)/);
    await Code.reveal(r, 600);
    Caption.set('原因：presentAt が「今日チェックインした人」を全部数えていた。チェックアウトと 3時間の退館あつかいを入れる');
    Issue.show(linesRect(r - 1, r, 1000), 'チェックインした人を全部数えている');
    await hold(2200);
    Issue.hide();
    await Code.selectLines(r - 1, r);
    await Code.type(K.codeScript(CROWD_FIX, JA), { kps: 19 });
    await Code.save();
    check(P.crowd, A.crowd, 'crowd-fix');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-crowd'), { gap: 60 });
    Issue.ok(termRect(/^Restarting/, /館内 22人/), '保存で再起動（node --watch）：館内 22人（ふつう）');
    await hold(1800);
    Issue.hide();
    Caption.set('テストも追加：チェックアウトした人・3時間たった人は数えない');
    await Code.openFile(P.crowdTest, { top: 0 });
    await typeBelow('});', ['', ...CROWD_TEST]);
    await Code.save();
    check(P.crowdTest, A.crowdTest, 'crowd-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3), { gap: 20 });
    Issue.ok(termRect(/ℹ tests 9/, /ℹ fail 0/), '9件成功');
    await hold(1400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // the desk and the app again
    await Win.switchTo('browser');
    await desk('desk-fixed');
    await tap('css:[aria-label="会員証"]', 'home-fixed', { after: 400 });
    await tap('css:[aria-label="混雑"]', 'crowd-fixed', { after: 500 });
    await hover(DE('.inside li:not(:has([data-id="M0128"])) .name'), 500);
    await clickUi(Desk.el('.inside li:not(:has([data-id="M0128"])) button'), { after: 120 });
    await desk('desk-out-fixed');
    await TermTabs.out('server', srv('checkout-fixed'));
    Caption.fixed('館内 22人（ふつう）→ チェックアウトで 21人。アプリの混雑状況も同じ数え方');
    Issue.ok(R(DE('.now'), 4), '21人・ふつう');
    await hold(2000);
    Issue.ok(R(PE(/^22/), 6), 'アプリ：22人・ふつう（時間ごとの棒）');
    await hold(1800);
    Issue.hide();
  });

  /* 5 — records and the progress graph */
  scene('records', async () => {
    Caption.step(5);
    skip('19:42');
    Caption.set('トレーニング記録：週ごとの推定 1RM（Epley 式）のグラフ。描いているのはアプリ（View で点と線）');
    await tap('css:[aria-label="記録"]', 'train', { after: 600 });
    await hover(PE('推定 1RM（週ごとの最高）'), 900);
    await Win.switchTo('code');
    await Code.openFile('packages/shared/src/records.ts', { top: 0 });
    const e = Code.findLine(/export const est1rm/);
    if (e >= 0) { await hover(Code.lineEl(e), 900, { ax: 0.45 }); Issue.ok(linesRect(e - 1, e, 1100), '推定 1RM ＝ 重さ ×（1 + 回数 / 30）'); await hold(2000); Issue.hide(); }
    await Code.openFile('app/src/components/ProgressChart.tsx', { top: 0 });
    const s = Code.findLine(/segs\.map/);
    if (s >= 0) { await Code.reveal(s + 2, 600); Issue.ok(linesRect(s, s + 3, 1150), '点を結ぶ線：長さと角度で回した View'); await hold(2000); Issue.hide(); }
    Caption.set('60kg × 10回を記録 → サーバーへ（推定 1RM 80kg）');
    await tap('記録する', 'train-1', { after: 400 });
    await TermTabs.out('server', srv('records'));
    Issue.ok(R(PE(/^80/), 6), '推定 1RM 80kg（グラフの最後の点）');
    await hold(2000);
    Issue.hide();
    await hover(PE(/^60kg × 10回/), 1400);
  });

  /* 6 — offline records: queued, sent twice → id on the device + upsert */
  scene('offline', async () => {
    Caption.step(6);
    skip('20:05');
    Caption.set('地下のフリーウェイトエリアは電波が届かない想定：エミュレーターを機内モードにして記録');
    await airplane(true);
    await Phone.show('train-off');
    await hover(PE(/^オフライン：/), 900);
    await tap('css:[aria-label="kgを増やす"]', null, { after: 200 });
    await tap('css:[aria-label="回を減らす"]', null, { after: 200 });
    await tap('css:[aria-label="回を減らす"]', 'train-off-form', { after: 300 });
    for (let i = 1; i <= 3; i++) { if (i > 1) skip(['', '', '20:09', '20:12'][i]); await tap('記録する', `train-off-${i}`, { after: 500 }); }
    Issue.ok(R(PE(/^オフライン：/), 4), '端末に保存（未送信 3件）');
    await hold(1600);
    Issue.hide();
    skip('20:15');
    Caption.set('地上に戻って電波が戻る → ためた記録を送る');
    await airplane(false);
    await TermTabs.out('server', srv('offline'));
    await Phone.show('train-dup');
    Caption.issue('二重登録', '同じ 3セットが 2回送られて 6件に：電波が戻ったとき、アプリ全体と記録の画面の両方が送信した');
    Issue.show(R(() => { const t = Phone.find('今日のセット', { press: false }); return t && t.parentElement; }, 4), '62.5kg × 8回 が 2件ずつ');
    await hold(2600);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.show(termRect(/saved=3\/3/, /saved=3\/3/), '同じ 3件を 2回保存');
    await hold(2200);
    Issue.hide();
    Caption.set('送信のきっかけが 2か所：アプリ全体（電波が戻ったら）と記録の画面（読み直す前に送る）');
    await Code.openFile('app/App.tsx', { top: 0 });
    const nl = Code.findLine(/NetInfo\.addEventListener/);
    if (nl >= 0) { await Code.reveal(nl + 2, 600); Issue.show(linesRect(nl, nl + 2, 1000), 'アプリ全体：つながったら送る'); await hold(1600); Issue.hide(); }
    await Code.openFile('app/src/screens/TrainingScreen.tsx', { top: 0 });
    const fl = Code.findLine(/\(online \? flush\(member\.id\)/);
    if (fl >= 0) { await Code.reveal(fl, 600); Issue.show(linesRect(fl, fl, 1150), '記録の画面：つながったら送る'); await hold(1600); Issue.hide(); }
    // the fix in the app: the id is made when the set is recorded (a retry sends the same id)
    Caption.set('記録ごとの id を端末で決めて送る（送り直しても同じ id）。サーバーは同じ id を 2回保存しない');
    await Code.openFile(P.sync, { top: 0 });
    await typeBelow('import AsyncStorage', ["import * as Crypto from 'expo-crypto';"], { kps: 20 });
    await Code.overwrite('送るまで端末にためておく', FIX_SYNC, { kps: 15 });
    await Code.overwrite('q.push({ ...set,', [{ direct: 'q.push({ id: Crypto.randomUUID(), ...set,' }], { kps: 18 });
    await Code.save();
    check(P.sync, A.sync, 'sync-fix');
    await TermTabs.out('expo', [Expo.bundledLine({ ms: 44, modules: 1 })]);
    // the fix on the server: an idempotent upsert
    await collapse('app');
    await Code.openFile(P.gym, { top: 0 });
    const ins = Code.findLine(/INSERT INTO records/);
    await Code.reveal(ins + 6, 600);
    await Code.overwrite("VALUES (?, ?, ?, ?, ?, ?)')", [{ direct: " ON CONFLICT(id) DO NOTHING')" }], { offset: 25, len: 2, kps: 18 });
    D.KeyStrip.hideNow();
    await wait(300);
    await typeBelow('    for (const r of items) {', GYM_FIX, { kps: 18 });
    await Code.overwrite('crypto.randomUUID()', [{ direct: 'r.id' }], { kps: 12 });
    await Code.save();
    check(P.gym, A.gym, 'gym-fix');
    await TermTabs.out('server', srv('fix-records'), { gap: 50 });
    // the test (the same shape as the others)
    await Code.openFile(P.gymTest, { top: 0 });
    const last = Code.files[P.gymTest].lines.length - 2;
    await Code.clickAt(last, 3);
    await Code.paste('\n\n' + GYM_TEST.join('\n'));
    await Code.save();
    check(P.gymTest, A.gymTest, 'gym-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t4), { gap: 18 });
    Issue.ok(termRect(/ℹ tests 10/, /ℹ fail 0/), '10件成功（同じ id を 2回送っても 1件）');
    await hold(1600);
    Issue.hide();
    // the dev data again, the app reloaded, the same test
    skip('20:27');
    Caption.set('開発用のデータを入れ直して（サーバーを止めて seed）、アプリを再読み込みして同じ手順でもう一度');
    await TermTabs.show('server');
    await Keycap.show(['Ctrl', 'C'], 600);
    await Term.out(['^C']);
    TermTabs.busy('server', false);
    await Term.run('npm run seed', out(O.seed[1]), { gap: 40 });
    await Term.run('npm run server', srv('server2'), { gap: 50, noPrompt: true });
    TermTabs.busy('server', true);
    await TermTabs.show('expo');
    await Keycap.show(['R'], 500);
    await Term.out([`<span class="tdim">›</span> Reloading apps`, Expo.bundledLine({ ms: 612, modules: 1094 })], { gap: 300 });
    await Phone.show('home-r', { anim: 'fade' });
    await wait(700);
    await tap('css:[aria-label="記録"]', 'train-r', { after: 500 });
    await airplane(true);
    await Phone.show('train-r-off');
    await tap('css:[aria-label="kgを増やす"]', null, { after: 200 });
    await tap('css:[aria-label="回を減らす"]', null, { after: 200 });
    await tap('css:[aria-label="回を減らす"]', 'train-r-off-form', { after: 300 });
    for (let i = 1; i <= 3; i++) await tap('記録する', `train-r-off-${i}`, { after: 450 });
    skip('20:42');
    await airplane(false);
    await TermTabs.show('server');
    await TermTabs.out('server', srv('retry'));
    await Phone.show('train-r-synced');
    Caption.fixed('2回送られても 3件のまま：2回目は saved=0/3（同じ id は保存しない）');
    Issue.ok(termRect(/saved=3\/3/, /saved=0\/3/), '1回目 3件・2回目 0件');
    await hold(1800);
    Issue.ok(R(() => { const t = Phone.find('今日のセット', { press: false }); return t && t.parentElement; }, 4), '3セット（二重なし）');
    await hold(2000);
    Issue.hide();
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('20:48');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t5), { gap: 16 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files changed/), 'コミット');
    await hold(1600);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(1000);
    Caption.allDone();
    Caption.set('FIT DEMO：署名つきの会員証 QR・正しい混雑度・電波がなくても二重にならない記録');
    await tap('css:[aria-label="会員証"]', 'home-r', { after: 300 });
    await hover(PE('css:[data-testid="member-qr"]'), 1600);
    await wait(5600);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/src', 'dir', 0], ['app/src/assets', 'dir', 0], ['app/src/components', 'dir', 0], ['app/src/components/HourBars.tsx'], ['app/src/components/ProgressChart.tsx'], ['app/src/components/QrCode.tsx'],
    ['app/src/hooks', 'dir', 0], ['app/src/hooks/useNow.ts'], ['app/src/hooks/useOnline.ts'],
    ['app/src/screens', 'dir', 0], ['app/src/screens/CrowdScreen.tsx'], ['app/src/screens/HomeScreen.tsx'], ['app/src/screens/TrainingScreen.tsx'],
    ['app/src/api.ts'], ['app/src/member.ts'], ['app/src/sync.ts'], ['app/src/theme.ts'], ['app/src/ui.tsx'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/shared', 'dir', 1], ['packages/shared/src', 'dir', 1], ['packages/shared/src/crowd.test.ts'], ['packages/shared/src/crowd.ts'], ['packages/shared/src/index.ts'], ['packages/shared/src/qr.ts'],
    ['packages/shared/src/records.test.ts'], ['packages/shared/src/records.ts'], ['packages/shared/package.json'],
    ['server', 'dir', 0], ['server/public', 'dir', 0], ['server/public/desk.css'], ['server/public/desk.html'], ['server/public/desk.js'],
    ['server/src', 'dir', 0], ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/gym.test.ts'], ['server/src/gym.ts'], ['server/src/index.ts'], ['server/src/seed.ts'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(FIX_QR) + JSON.stringify(FIX_SYNC) + JSON.stringify(COMMIT) + '機内モード ON OFF',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#0d1117', light: true }, nav: { bg: '#161b22', light: true } });
      await Phone.preload(Object.keys(APP.pages));
      // the front desk in Chrome: the real page (member names blurred)
      Desk = new Snap(DESK, $('#deskPage'), { cls: 'mb-sf', onLoad: (doc) => doc.querySelectorAll('.name').forEach((e) => e.classList.add('pii')) });
      await Desk.preload(Object.keys(DESK.pages));
      Browser.addTab({ id: 'desk', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('desk');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
