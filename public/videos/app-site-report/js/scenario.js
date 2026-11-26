/*
 * Timeline: 現場日報 — a construction site's daily report and photo app (self-developed, for building contractors; the
 * company サンプル建設, the site and the photos are fictional — the photos are drawn). A slice of the work on 2026-11-08:
 * the server's photo pipeline (decode → resize → the 小黒板 composited (resvg, WebAssembly) → encode → EXIF → SHA-256)
 * → the app on the Android emulator (weather, workers, tasks, four photos from the gallery with their 小黒板; out of
 * range: saved on the device, then sent) → the office page: the upright photo shows sideways (the EXIF orientation
 * was ignored) → the tamper check: every photo ✗ (the hash was taken before the EXIF was written) → the GPS stayed in
 * the photos for submission (a test first) → the report PDF → tests, commit.
 * Real: the code (movie-work/app-site-report/genba-nippo), every test run, the server's and reprocess's output (the photos
 * were processed for real), the git commit, the app's screens (react-native-web renders of the real Expo code,
 * js/app-snapshot.js), the office page (js/web-snapshot.js) and the PDF (made by the server, shown in Chrome's viewer)
 * — all from tools/snapshots/app-site-report/capture.mjs. Reconstructed: the Expo CLI / Metro output (its QR code is
 * real, qrcode-terminal), the emulator window and Android's own parts (the photo picker sheet, airplane mode).
 * See docs/videos/app-site-report.md.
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
  const ROOT = 'C:\\dev\\genba-nippo';
  const OFFICE_URL = 'http://localhost:3000/reports/2026-11-08';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Office = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code) */
  const JA = {
    '撮影日時・機種・位置情報は元の写真から引き継ぐ': [{ r: 'satsueinichiji/kishu/ichijouhouha', segs: ['撮影', '日時', '・', '機種', '・', '位置情報は'] }, { r: 'motonoshashinkarahikitsugu', segs: ['元の', '写真から', '引き継ぐ'] }],
    '改ざん検知：写真のハッシュ（': [{ r: 'kaizankenchi:shashinnnohasshu(', segs: ['改ざん', '検知', '：', '写真の', 'ハッシュ', '（'] }],
    '）': { r: ')', segs: ['）'] },
    '縦に撮った写真（向き': [{ r: 'tatenitottashashin(muki', segs: ['縦に', '撮った', '写真', '（', '向き'] }],
    '）は縦向きで保存する': [{ r: ')hatatemukidehozonsuru', segs: ['）', 'は', '縦向きで', '保存する'] }],
    '改ざん検知のハッシュは保存するバイト列のもの': [{ r: 'kaizankenchinohasshuha', segs: ['改ざん', '検知の', 'ハッシュは'] }, { r: 'hozonsurubaitoretsunomono', segs: ['保存する', 'バイト列の', 'もの'] }],
    '提出用の写真に位置情報を残さない': [{ r: 'teishutsuyounoshashinnni', segs: ['提出用の', '写真に'] }, { r: 'ichijouhouwonokosanai', segs: ['位置情報を', '残さない'] }],
  };
  const HASH_FIX = [{ r: 'hozonsurubaitoretsu(', segs: ['保存する', 'バイト列', '（'] }, { direct: 'EXIF ' }, { r: 'wokaitaato)nohasshu', segs: ['を', '書いた', 'あと', '）の', 'ハッシュ'] }];
  const GPS_FIX = [{ r: 'satsueinichiji/kishuhahikitsugu(', segs: ['撮影', '日時', '・', '機種は', '引き継ぐ', '（'] }, { r: 'ichijouhouhateishutsuyounoshashinnninokosanai)', segs: ['位置情報は', '提出用の', '写真に', '残さない', '）'] }];
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'shashinnnokakou:mukinohosei', segs: ['写真の', '加工', '：', '向きの', '補正'] }, { r: '/teishutsuyouhaichijouhounashi', segs: ['・', '提出用は', '位置情報', 'なし'] },
    { r: '/hasshuhahozonsurubaitoretsude', segs: ['・', 'ハッシュは', '保存する', 'バイト列で'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const testOf = (text, re) => { const L = lines(text); const a = L.findIndex((l) => re.test(l)); let b = a; while (L[b] !== '});') b++; return L.slice(a, b + 1); };
  const T_ORIENT = testOf(A.testOrient, /^test\('縦に撮った/);
  const T_HASH = testOf(A.testHash, /^test\('改ざん検知のハッシュ/);
  const T_GPS = testOf(A.test, /^test\('提出用の写真に/);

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
    if (/^\(node:\d+\) ExperimentalWarning/.test(l) || /^\(Use `node --trace-warnings/.test(l)) return `<span class="ty">${e}</span>`;
    if (/^Restarting /.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\[server\]/.test(l)) return e.replace('[server]', '<span class="tc">[server]</span>');
    if (/^\[web\]/.test(l)) return e.replace('[web]', '<span class="tm">[web]</span>');
    if (/^\[photo\]/.test(l)) return e.replace('[photo]', '<span class="tm">[photo]</span>');
    if (/^\[api\]/.test(l)) return e.replace('[api]', '<span class="tc">[api]</span>').replace(/ (2\d\d) /, ' <span class="tg">$1</span> ').replace(/ (5\d\d) /, ' <span class="tr">$1</span> ');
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
  const OE = (sel) => () => Office.el(sel);
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx?$/.test(path)) $('#vsLang').textContent = path.endsWith('x') ? 'TypeScript JSX' : 'TypeScript'; return r; };
  async function appendTest(path, testLines, o = {}) {
    await Code.openFile(path);
    const f = Code.files[path];
    const last = f.lines.length - 1;
    await Code.reveal(last, 600);
    await Code.clickAt(last, 0);
    await Code.type(K.codeScript([...testLines, ''], JA, { after: '' }), { kps: o.kps || 15 });
  }
  const THUMBS = { p1: 'assets/pick/p1-thumb.webp', p2: 'assets/pick/p2-thumb.webp', p3: 'assets/pick/p3-thumb.webp', p4: 'assets/pick/p4-thumb.webp' };
  /** Android's photo picker (system UI, reconstructed): the day's four photos, picked in order */
  async function picker() {
    const sheet = document.createElement('div');
    sheet.className = 'pk-sheet';
    sheet.innerHTML = '<div class="pk-handle"></div><div class="pk-head"><b>写真を選択</b></div><div class="pk-tabs"><span class="on">写真</span><span>アルバム</span></div><div class="pk-day">今日</div>' +
      '<div class="pk-grid">' + ['p3', 'p2', 'p1', 'p4'].map((id) => `<i data-id="${id}" style="background-image:url(${THUMBS[id]})"><b></b></i>`).join('') + '</div><span class="pk-add">追加</span>';
    Phone.el.over.appendChild(sheet);
    await wait(60);
    sheet.classList.add('show');
    await wait(500);
    let n = 0;
    for (const id of ['p4', 'p1', 'p2', 'p3']) {
      const cell = sheet.querySelector(`[data-id="${id}"]`);
      await clickUi(cell, { after: 120 });
      cell.classList.add('on');
      cell.querySelector('b').textContent = String(++n);
      sheet.querySelector('.pk-add').textContent = `追加（${n}）`;
      await wait(260);
    }
    await clickUi(sheet.querySelector('.pk-add'), { after: 150 });
    sheet.classList.remove('show');
    await wait(340);
    sheet.remove();
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('現場日報：建設現場の日報・写真アプリ（自主開発）。今日は写真の加工（サーバー）と、アプリ・事務所の画面');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const a = Code.findLine(/小黒板はサーバーで/);
    if (a >= 0) { await hover(Code.lineEl(a), 800, { ax: 0.3 }); Issue.ok(linesRect(a, a, 1100), '小黒板はサーバーで写真の左下に合成'); await hold(2000); Issue.hide(); }
    const b = Code.findLine(/提出用の写真：長い辺 1600/);
    if (b >= 0) { await hover(Code.lineEl(b), 800, { ax: 0.3 }); Issue.ok(linesRect(b, b + 2, 1150), '向きは EXIF のとおりに・位置情報は残さない・SHA-256 で照合'); await hold(2600); Issue.hide(); }
    const c = Code.findLine(/圏外でも日報は端末に保存/);
    if (c >= 0) await hover(Code.lineEl(c), 900, { ax: 0.3 });
    Caption.set('部品はできている：jpeg-js で読み書き・縮小・合成（image.ts）、小黒板は SVG を resvg（WebAssembly）で');
    await Code.openFile('server/src/photo/image.ts', { top: 0 });
    const rs = Code.findLine(/^export function resize/);
    if (rs >= 0) { await Code.reveal(rs + 6, 600); await hover(Code.lineEl(rs), 900, { ax: 0.4 }); Issue.ok(linesRect(rs - 1, rs, 1000), '長い辺を 1600 px に（面積平均）'); await hold(2600); Issue.hide(); }
    await Code.openFile('server/src/photo/board.ts', { top: 0 });
    const rb = Code.findLine(/^export async function renderBoard/);
    if (rb >= 0) { await Code.reveal(rb + 12, 600); await hover(Code.lineEl(rb), 900, { ax: 0.4 }); Issue.ok(linesRect(rb - 1, rb, 1150), '工事名・工種・部位・状況・撮影日・施工者'); await hold(2600); Issue.hide(); }
    await Code.openFile('server/src/photo/exif.ts', { top: 0 });
    const re = Code.findLine(/^export function readExif/);
    if (re >= 0) { await Code.reveal(re + 18, 600); await hover(Code.lineEl(re), 900, { ax: 0.4 }); Issue.ok(linesRect(re - 1, re, 1000), '向き・撮影日時・機種・位置情報（piexifjs）'); await hold(2600); Issue.hide(); }
    await Code.openFile('packages/shared/src/report.ts', { top: 0 });
    const br = Code.findLine(/^export const boardRows/);
    if (br >= 0) { await Code.reveal(br + 8, 600); await hover(Code.lineEl(br), 900, { ax: 0.4 }); Issue.ok(linesRect(br, br + 7, 900), '小黒板の行（アプリのプレビューとサーバーで共通）'); await hold(2000); Issue.hide(); }
    Caption.set('これらをつなぐ processPhoto（server/src/photo/pipeline.ts）はこれから');
    await Code.openFile(P.pipe, { top: 0 });
    const pp = Code.findLine(/^export async function processPhoto/);
    await Code.reveal(pp + 3, 700);
    Issue.show(linesRect(pp, pp + 2, 1000), 'processPhoto：これから');
    await hold(1500);
    Issue.hide();
  });

  /* 2 — processPhoto */
  scene('pipeline', async () => {
    Caption.step(2);
    skip('18:34');
    Caption.set('processPhoto：読み込み → 縮小 → 小黒板を左下に合成 → JPEG → EXIF → 改ざん検知のハッシュ');
    const pp = Code.findLine(/^export async function processPhoto/);
    await Code.selectLines(pp + 1, pp + 1);
    await Code.type(K.codeScript(A.body, JA), { kps: 15 });
    await Code.save();
    check(P.pipe, A.pipeBug, 'pipeline');
    const pl = Code.findLine(/const plate = await renderBoard/);
    if (pl >= 0) { Issue.ok(linesRect(pl, pl + 1, 1180), '幅の 36% の小黒板を左下に'); await hold(2600); Issue.hide(); }
    await Code.clickAt(pp + 1, 2);
    skip('18:44');
    Caption.set('今あるテスト（server/src/pipeline.test.ts）：縮小・撮影日時・小黒板の位置');
    await Code.openFile(P.test, { top: 0 });
    const t3 = Code.findLine(/小黒板を左下に合成する/);
    if (t3 >= 0) { await Code.reveal(t3 + 8, 600); await hover(Code.lineEl(t3), 900, { ax: 0.4 }); Issue.ok(linesRect(t3, t3 + 7, 1100), '左下は黒板の緑・右上は元の写真'); await hold(2000); Issue.hide(); }
    Caption.set('テストを実行（npm test：node:test）');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', out(O.tests.t1), { gap: 24 });
    Caption.set('3 件とも成功。アプリから実際の写真を送って、事務所の画面で確かめる');
    Issue.ok(termRect(/ℹ tests 3/, /ℹ fail 0/), 'tests 3 ・ pass 3');
    await hold(2600);
    Issue.hide();
  });

  /* 3 — the app: the report, the photos, out of range → saved → sent */
  scene('app', async () => {
    Caption.step(3);
    skip('19:00');
    Caption.set('API サーバーを起動（保存すると自動で再起動：node --watch）、アプリは Expo の開発ビルドで');
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('npm run server', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(400);
    await TermTabs.add({ id: 'expo', name: 'expo', cwd: ROOT });
    await Term.run('cd app', [], { kps: 12 });
    TermTabs.get('expo').cwd = ROOT + '\\app';
    Term.prompt = `PS ${ROOT}\\app> `;
    await Term.run('npx expo start', Expo.startLines({ cwd: ROOT + '\\app', qr: O.qr, url: O.devUrl, devBuild: true, env: ['.env', 'EXPO_PUBLIC_API_URL'] }), { gap: 26, noPrompt: true });
    TermTabs.busy('expo', true);
    await hold(500);
    await Keycap.show(['A'], 500);
    await Term.out(Expo.openLines({ url: 'exp+genba-nippo://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081', device: 'Pixel_8_API_35' }), { gap: 120 });
    Win.open('emu');
    Phone.splash({ bg: '#0f1418', img: 'assets/splash-icon.svg', size: 150 });
    Phone.devbar('Connecting to 10.0.2.2:8081…');
    await wait(900);
    await Expo.bundle({ platform: 'Android', entry: 'index.ts', modules: 1013, ms: 5612, dur: 3000, onProgress: (r) => Phone.devbar(`Bundling <b>${(r * 100).toFixed(1)}%</b>`) });
    Phone.devbar(false);
    await Phone.show('r0');
    Phone.splash(false);
    await wait(600);
    skip('19:06');
    Caption.set('現場で使う画面：大きな文字とボタン・高いコントラスト。作業員の人数は前日の日報から');
    await hover(PE('現場日報'), 800);
    Win.front('code');
    await Code.openFile('app/src/theme.ts', { top: 0 });
    const tp = Code.findLine(/export const TAP/);
    if (tp >= 0) { await hover(Code.lineEl(tp), 900, { ax: 0.4 }); Issue.ok(linesRect(tp, tp, 1000), 'ボタンの高さ 60（手袋でも押せる）'); await hold(2600); Issue.hide(); }
    await tap('晴れ', 'r-weather', { after: 400 });
    await tap('css:[aria-label="型枠工を増やす"]', 'r-workers', { after: 400 });
    Issue.ok(R(PE('型枠工'), 8), '型枠工 3 → 4 名');
    await hold(1200);
    Issue.hide();
    await tap('2F 床スラブ配筋', 'r-task1', { after: 300 });
    await tap('2F 柱型枠建込み', 'r-tasks', { after: 300 });
    await Phone.drag(400, { ms: 900 });
    await Phone.show('r-scrolled');
    // the gallery (system UI): today's four photos
    Caption.set('写真はギャラリーから（今日撮った 4 枚。EXIF：撮影日時・向き・位置情報つき）');
    await Phone.tap('＋ 写真を追加');
    await picker();
    await Phone.show('r-photos');
    await wait(500);
    Issue.ok(R(() => Phone.find('小黒板：未入力', { press: false }), 6), '小黒板：未入力（工種・部位・状況はこれから）');
    await hold(1400);
    Issue.hide();
    Win.front('code');
    await Code.openFile('app/src/photos.ts', { top: 0 });
    const lp = Code.findLine(/launchImageLibraryAsync/);
    if (lp >= 0) { await hover(Code.lineEl(lp), 900, { ax: 0.6 }); Issue.ok(linesRect(lp, lp, 1180), 'exif・base64 つき：原本のまま送る（加工はサーバー）'); await hold(2000); Issue.hide(); }
    // the 小黒板 of each photo
    Caption.set('写真ごとに小黒板の工種・部位・状況を選ぶ（工事名・撮影日・施工者は自動。合成はサーバーで）');
    await tap('小黒板：未入力', 'b1', { after: 500 });
    await tap('搬入', null, { after: 200 });
    await tap('搬入口', null, { after: 200 });
    await tap('施工前', 'b1-set', { after: 500 });
    await hover(PE('工事名'), 900);
    Issue.ok(R(PE('工事名'), 8), 'プレビュー（合成はサーバーで同じ行を描く）');
    await hold(2000);
    Issue.hide();
    await tap('この小黒板で保存', 'r-b1', { after: 400 });
    await tap('小黒板：未入力', 'b2', { after: 300 });
    await tap('鉄筋工', null, { after: 150 });
    await tap('2F 床スラブ', 'b2-set', { after: 400 });
    await tap('この小黒板で保存', 'r-b2', { after: 300 });
    Caption.set('③ は縦に撮った型枠の写真（アプリでは縦のまま表示）');
    await tap('小黒板：未入力', 'b3', { after: 600 });
    await tap('型枠工', null, { after: 150 });
    await tap('2F 柱 C3', 'b3-set', { after: 600 });
    await tap('この小黒板で保存', 'r-b3', { after: 300 });
    Caption.set('④ 足場（北面・施工後）');
    await tap('小黒板：未入力', 'b4', { after: 300 });
    await tap('足場', null, { after: 150 });
    await tap('北面', null, { after: 150 });
    await tap('施工後', 'b4-set', { after: 400 });
    await tap('この小黒板で保存', 'r-b4', { after: 500 });
    // out of range (airplane mode) → saved on the device → back in range → sent
    skip('19:14');
    Caption.set('圏外（機内モードで確認）：送信できないので、日報と写真は端末に保存');
    Phone.airplane(true);
    await Phone.show('r-offline');
    await wait(700);
    await tap('端末に保存', 'r-saved', { after: 500 });
    Issue.ok(R(PE(/^未送信 1 件/), 6), '未送信 1 件');
    await hold(2000);
    Issue.hide();
    Win.front('code');
    await Code.openFile('app/src/drafts.ts', { top: 0 });
    const sd = Code.findLine(/^export async function saveDraft/);
    if (sd >= 0) { await Code.reveal(sd + 5, 600); await hover(Code.lineEl(sd), 900, { ax: 0.4 }); Issue.ok(linesRect(sd - 1, sd + 4, 1100), '写真はアプリのフォルダ・日報は AsyncStorage'); await hold(2600); Issue.hide(); }
    skip('19:17');
    Caption.set('電波が戻ったら送信 → サーバーが 4 枚を加工（向き・縮小・小黒板・EXIF・ハッシュ）');
    Phone.airplane(false);
    await Phone.show('r-online');
    await wait(500);
    await tap('送信', null, { after: 200 });
    Win.front('code');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('online'), { gap: 700 });
    await Phone.show('r-sent');
    await hover(PE(/^送信しました/), 1600, { ax: 0.4 });
    Issue.ok(termRect(/\[photo\]/, /POST \/api\/reports 201/), '1 枚 2 秒ほど：jpeg-js・resvg（WebAssembly）');
    await hold(2800);
    Issue.hide();
    await Code.openFile('server/src/reports.ts', { top: 0 });
    const sr = Code.findLine(/^export async function saveReport/);
    if (sr >= 0) { await Code.reveal(sr + 10, 600); await hover(Code.lineEl(sr + 7), 900, { ax: 0.5 }); Issue.ok(linesRect(sr + 6, sr + 8, 1180), '原本は originals/（社内だけ）・提出用は加工して photos/'); await hold(2800); Issue.hide(); }
  });

  /* 4 — the office page: p2 sideways */
  scene('office', async () => {
    Caption.step(4);
    skip('19:26');
    Caption.set('事務所の画面（Chrome）で今日の日報を確認');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000/reports/2026-11-08', { after: 100 });
    Browser.loading('office', true);
    await Office.show('office-bug');
    Browser.nav('office', { title: WEB.pages['office-bug'].title, url: OFFICE_URL, page: 'office', fav: 'dev' });
    await wait(400);
    Browser.loading('office', false);
    await TermTabs.out('server', srv('office'));
    await hover(OE('.facts'), 900);
    await hover(OE('.grid figure:nth-child(1) img'), 700);
    await hover(OE('.grid figure:nth-child(3) img'), 900);
    Caption.issue('写真の向き', '縦に撮った ③ 型枠（2F 柱 C3）が横倒し（小黒板だけまっすぐ）。アプリでは縦だった');
    Issue.show(R(OE('.grid figure:nth-child(3) .frame'), 4), '③ 1600×1200：横のまま');
    await hold(3800);
    Issue.hide();
    Caption.set('原因：jpeg-js はピクセルを保存された向きのまま返す。縦の写真は横に保存され、EXIF の Orientation 6 で縦に見せている');
    await Win.switchTo('code');
    await TermTabs.show('server');
    Issue.show(termRect(/IMG_20261108_101503\.jpg 向き 6/), '向き 6 → 1600×1200');
    await hold(2600);
    Issue.hide();
    await Code.openFile(P.pipe);
    const d = Code.findLine(/let img = decode\(original\);/);
    await Code.reveal(d + 3, 600);
    Issue.show(linesRect(d, d, 900), 'decode のまま（向きを見ていない）');
    await hold(2600);
    Issue.hide();
    // the test first, then the fix
    Caption.set('テスト：向き 6 の 2000×1500 → 縦の 1200×1600 で保存されるはず');
    await appendTest(P.test, T_ORIENT);
    await Code.save();
    check(P.test, A.testOrient, 'orient-test');
    Caption.set('EXIF の向きのとおりにピクセルを回す rotate は image.ts にある');
    await Code.openFile('server/src/photo/image.ts', { top: 0 });
    const ro = Code.findLine(/^export function rotate/);
    if (ro >= 0) { await Code.reveal(ro + 6, 600); await hover(Code.lineEl(ro), 900, { ax: 0.4 }); Issue.ok(linesRect(ro - 1, ro + 3, 1100), '6：右に 90°（幅と高さが入れ替わる）'); await hold(2600); Issue.hide(); }
    Caption.set('読み込んだらすぐ rotate してから、縮小・合成');
    await Code.openFile(P.pipe);
    await Code.overwrite('decode(original);', [{ direct: 'rotate(decode(original), exif.orientation);' }], { kps: 16 });
    await Code.save();
    check(P.pipe, A.pipeFix1, 'rotate-fix');
    await Code.clickAt(d, 2);
    await TermTabs.out('server', srv('fix-rotate'), { gap: 60 });
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t2), { gap: 22 });
    Caption.fixed('4 件すべて成功：向き 6 の写真は 1200×1600 に');
    Issue.ok(termRect(/縦に撮った写真/), '縦向きで保存');
    await hold(2600);
    Issue.hide();
    // the stored photos: again from the originals
    Caption.set('保存済みの提出用の写真を、原本から作り直す（npm run reprocess）');
    await Code.openFile('server/scripts/reprocess.ts', { top: 0 });
    await hover(Code.lineEl(6), 900, { ax: 0.4 });
    Issue.ok(linesRect(4, 7, 1000), '原本から提出用を作り直す');
    await hold(2600);
    Issue.hide();
    await Term.run('npm run reprocess -- 2026-11-08', out(O.re.r1), { gap: 90 });
    Issue.ok(termRect(/101503\.jpg 向き 6/), '向き 6 → 1200×1600');
    await hold(2600);
    Issue.hide();
    await Win.switchTo('browser');
    await Browser.reload(() => Office.show('office-rotated'));
    await TermTabs.out('server', srv('office2'));
    Caption.fixed('③ も縦に。小黒板は縦の写真でも左下');
    Issue.ok(R(OE('.grid figure:nth-child(3) .frame'), 4), '1200×1600');
    await hold(2600);
    Issue.hide();
  });

  /* 5 — the tamper check */
  scene('verify', async () => {
    Caption.step(5);
    skip('19:45');
    Caption.set('改ざん検知：保存した写真のハッシュを、登録したときのハッシュと照合する');
    await clickUi(Office.el('a.btn[href$="verify=1"]'), { after: 120 });
    Browser.loading('office', true);
    await Office.show('office-verify-bug');
    Browser.setUrl('office', OFFICE_URL + '?verify=1');
    await wait(300);
    Browser.loading('office', false);
    await TermTabs.out('server', srv('verify'));
    Caption.issue('改ざん検知', '4 枚とも ✗ 不一致：だれも写真を変えていないのに、ハッシュが合わない');
    Issue.show(RU(() => [...Office.doc().querySelectorAll('.verify')], 4), '✗ 不一致 ×4');
    await hold(3200);
    Issue.hide();
    await Win.switchTo('code');
    await Code.openFile('server/src/reports.ts', { top: 0 });
    const vf = Code.findLine(/^export const verify/);
    if (vf >= 0) { await Code.reveal(vf, 600); await hover(Code.lineEl(vf), 900, { ax: 0.5 }); Issue.ok(linesRect(vf - 1, vf, 1180), '保存したファイルのハッシュ ＝ 登録したハッシュ？'); await hold(2600); Issue.hide(); }
    await Code.openFile(P.pipe);
    const h = Code.findLine(/update\(encoded\)/);
    await Code.reveal(h + 2, 600);
    Issue.show(linesRect(h - 2, h, 1180), 'EXIF を書く前のバイト列でハッシュ');
    Caption.set('原因：ハッシュは EXIF を書く前の JPEG（encoded）から。保存しているのは EXIF を書いたあと（jpeg）');
    await hold(2800);
    Issue.hide();
    await Code.overwrite('写真のハッシュ（SHA-256）', HASH_FIX, { kps: 16 });
    await Code.overwrite('encoded).digest', [{ direct: 'jpeg' }], { len: 7, kps: 14 });
    await Code.save();
    check(P.pipe, A.pipeFix2, 'hash-fix');
    await Code.clickAt(h, 2);
    // the test for it
    Caption.set('テスト：ハッシュは保存するバイト列（r.jpeg）のものと一致する');
    await Code.openFile(P.test);
    const im = Code.findLine(/^import assert from/);
    await Code.reveal(0, 400);
    await Code.clickAt(im, Code.files[P.test].lines[im].length);
    await Code.type(K.codeScript(["import { createHash } from 'node:crypto';"], JA, { after: Code.files[P.test].lines[im] }), { kps: 18 });
    await appendTest(P.test, T_HASH, { kps: 15 });
    await Code.save();
    check(P.test, A.testHash, 'hash-test');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-hash'), { gap: 60 });
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t3), { gap: 22 });
    Issue.ok(termRect(/ℹ tests 5/, /ℹ fail 0/), '5 件すべて成功');
    await hold(1500);
    Issue.hide();
    await Term.run('npm run reprocess -- 2026-11-08', out(O.re.r2), { gap: 90 });
    await Win.switchTo('browser');
    await Browser.reload(() => Office.show('office-verify-ok'));
    await TermTabs.out('server', srv('verify2'));
    Caption.fixed('4 枚とも ✓ 一致（この会社の簡易な方式：提出用の写真の SHA-256）');
    Issue.ok(RU(() => [...Office.doc().querySelectorAll('.verify')], 4), '✓ 一致 ×4');
    await hold(2800);
    Issue.hide();
  });

  /* 6 — submission: no GPS, the PDF */
  scene('submit', async () => {
    Caption.step(6);
    skip('20:20');
    Caption.set('提出用の写真には位置情報（GPS）を残さない（仕様）→ テストで確かめる');
    await Win.switchTo('code');
    await Code.openFile('docs/spec.md');
    const g = Code.findLine(/位置情報（GPS）を残さない/);
    if (g >= 0) { await hover(Code.lineEl(g), 900, { ax: 0.3 }); Issue.ok(linesRect(g, g, 1100), '原本は社内だけ'); await hold(2000); Issue.hide(); }
    await appendTest(P.test, T_GPS, { kps: 15 });
    await Code.save();
    check(P.test, A.test, 'gps-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t4), { gap: 22 });
    Caption.issue('位置情報', '提出用の写真に GPS が残っていた（元の写真の EXIF をそのまま引き継いでいた）');
    await termScroll(/^\s*\+ actual - expected/, 800, 3);
    Issue.show(termRect(/\+ actual - expected/, /^\s+- null/), 'gps が null ではない');
    await hold(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('引き継ぐのは撮影日時と機種だけに（位置情報は渡さない）');
    await Code.openFile(P.pipe);
    await Code.overwrite('撮影日時・機種・位置情報は元の写真から引き継ぐ', GPS_FIX, { kps: 16 });
    await Code.overwrite(', gps: exif.gps });', [{ direct: ' });' }], { kps: 14 });
    await Code.save();
    check(P.pipe, A.pipe, 'gps-fix');
    const w = Code.findLine(/const jpeg = writeExif/);
    if (w >= 0) await Code.clickAt(w, 2);
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fix-gps'), { gap: 60 });
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t5), { gap: 22 });
    Caption.fixed('6 件すべて成功：提出用の写真に位置情報なし');
    Issue.ok(termRect(/ℹ tests 6/, /ℹ fail 0/), 'tests 6 ・ pass 6');
    await hold(2000);
    Issue.hide();
    await Term.run('npm run reprocess -- 2026-11-08', out(O.re.r3), { gap: 90 });
    // the PDF
    skip('20:31');
    Caption.set('日報の PDF（pdf-lib・日本語は使う文字だけのフォント）：写真は提出用のもの');
    await Win.switchTo('browser');
    await Browser.reload(() => Office.show('office-final'));
    await TermTabs.out('server', srv('final-page'));
    await clickUi(Office.el('a.btn.main'), { after: 120 });
    Browser.loading('office', true);
    await wait(700);
    Browser.nav('office', { title: 'nippo-2026-11-08.pdf', url: OFFICE_URL + '.pdf', page: 'pdf', fav: 'dev' });
    Browser.loading('office', false);
    await TermTabs.out('server', srv('pdf', 0, 1));
    await hover($('#pdfPage img'), 1600, { ax: 0.45, ay: 0.35 });
    Caption.set('写真 4 枚（③ は縦のまま）・小黒板・天候・作業員・作業内容。A4 1 枚');
    await hover($('#pdfPage img'), 2600, { ax: 0.5, ay: 0.7 });
    await Win.switchTo('code');
    await Code.openFile('server/src/pdf.ts', { top: 0 });
    const sf = Code.findLine(/subsetFont\(await readFile/);
    if (sf >= 0) { await Code.reveal(sf + 2, 600); await hover(Code.lineEl(sf), 900, { ax: 0.5 }); Issue.ok(linesRect(sf, sf, 1180), '日本語は使う文字だけのフォント（subset-font・WebAssembly）'); await hold(2600); Issue.hide(); }
    const di = Code.findLine(/page\.drawImage\(img/);
    if (di >= 0) { await Code.reveal(di + 3, 600); await hover(Code.lineEl(di), 900, { ax: 0.5 }); Issue.ok(linesRect(di - 1, di, 1180), '提出用の写真をそのまま（枠に収まる大きさで）'); await hold(2000); Issue.hide(); }
    await Win.switchTo('browser');
    await hover($('#pdfPage img'), 1600, { ax: 0.1, ay: 0.16 });
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('20:50');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t6), { gap: 18 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 60 });
    await hold(700);
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(2000);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(900);
    Caption.allDone();
    Caption.set('現場日報：写真は向きを直して小黒板つき・提出用は位置情報なし・SHA-256 で照合・日報 PDF');
    await Win.switchTo('browser');
    await hover($('#pdfPage img'), 1400, { ax: 0.3, ay: 0.6 });
    await hover(PE('送信'), 1200);
    await wait(7000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/src', 'dir', 0], ['app/src/screens', 'dir', 0], ['app/src/screens/BoardScreen.tsx'], ['app/src/screens/ReportScreen.tsx'],
    ['app/src/api.ts'], ['app/src/drafts.ts'], ['app/src/photos.ts'], ['app/src/state.ts'], ['app/src/theme.ts'], ['app/src/ui.tsx'],
    ['app/.env'], ['app/App.tsx'], ['app/app.json'], ['app/index.ts'], ['app/package.json'], ['app/tsconfig.json'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 0], ['packages/shared', 'dir', 0], ['packages/shared/src', 'dir', 0], ['packages/shared/src/index.ts'], ['packages/shared/src/report.ts'], ['packages/shared/package.json'],
    ['server', 'dir', 1], ['server/public', 'dir', 0], ['server/public/office.css'], ['server/scripts', 'dir', 0], ['server/scripts/reprocess.ts'],
    ['server/src', 'dir', 1], ['server/src/photo', 'dir', 1], ['server/src/photo/board.ts'], ['server/src/photo/exif.ts'], ['server/src/photo/image.ts'], ['server/src/photo/pipeline.ts'],
    ['server/src/clock.ts'], ['server/src/db.ts'], ['server/src/index.ts'], ['server/src/pages.ts'], ['server/src/pdf.ts'], ['server/src/pipeline.test.ts'], ['server/src/reports.ts'], ['server/src/test-helpers.ts'], ['server/package.json'],
    ['.gitignore'], ['package.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(HASH_FIX) + JSON.stringify(GPS_FIX) + JSON.stringify(COMMIT) + '写真を選択 写真 アルバム 今日 追加（4） 現場日報',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#0f1418', light: true }, nav: { bg: '#0b0f12', light: true } });
      await Phone.preload(Object.keys(APP.pages));
      Office = new Snap(WEB, $('#officePage'), { cls: 'mb-sf' });
      await Office.preload(Object.keys(WEB.pages));
      Browser.addTab({ id: 'office', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('office');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
