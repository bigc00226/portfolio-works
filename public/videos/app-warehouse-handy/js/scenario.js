/*
 * Timeline: HANDY DEMO — a handheld-terminal app for a logistics warehouse (self-developed, for warehouses and 3PLs;
 * サンプル物流 みほん倉庫, サンプル商事, the products and every GTIN are fictional: GTINs in the in-store range 20…).
 * A slice of the work on the evening of 2026-11-10: the GS1 parser (the scanner's string → AIs: (01) GTIN-14, (10) lot,
 * (17) expiry, (30) quantity) → its unit tests found two mistakes (a variable-length lot read up to 20 characters and
 * swallowed the FNC1 and the next AIs; an expiry with DD=00 crashed instead of meaning the end of the month) → fixed →
 * the receiving check, the Room store and a location move, the picking route in an S shape → scanning a piece's JAN
 * on the picking screen said "check digit wrong" for a correct JAN (the weights applied from the left: right only for
 * GTIN-14) → test → fixed → the screen again → commit.
 * Real: the code (movie-work/app-warehouse-handy/handy-demo), every ./gradlew run (JUnit, Paparazzi), git, and the app's
 * screens: Jetpack Compose rendered by Paparazzi (layoutlib on the JVM) per state, with the tap regions from the layout
 * (js/app-snapshot.js, tools/snapshots/app-warehouse-handy/capture.mjs). Reconstructed: the emulator's frame and
 * Android's parts, the taps between the rendered states, the scanner's trigger. See docs/videos/app-warehouse-handy.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0   ?regions=1 (outline the tap regions)
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term } = K;
  const { Phone, TermTabs } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\handy-demo';
  const hold = (ms) => wait(ms + 2700);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '知らない': { r: 'shiranai', segs: ['知らない'] },
    'です（': { r: 'desu(', segs: ['です', '（'] },
    '）': { r: ')', segs: ['）'] },
    'が途中で切れています': { r: 'gatochuudekireteimasu', segs: ['が', '途中で', '切れて', 'います'] },
    'が長すぎます': { r: 'ganagasugimasu', segs: ['が', '長すぎます'] },
    '長さの決まっていない': { r: 'nagasanokimatteinai', segs: ['長さの', '決まって', 'いない'] },
    'は': { r: 'ha', segs: ['は'] },
    '（': { r: '(', segs: ['（'] },
    '）か最後まで': { r: ')kasaigomade', segs: ['）', 'か', '最後', 'まで'] },
    'ロット': { r: 'rotto', segs: ['ロット'] },
    '（予定': { r: '(yotei', segs: ['（', '予定'] },
    '期限': { r: 'kigen', segs: ['期限'] },
    '以降）': { r: 'ikou)', segs: ['以降', '）'] },
    '個多い': { r: 'koooi', segs: ['個', '多い'] },
    'あと': { r: 'ato', segs: ['あと'] },
    '個': { r: 'ko', segs: ['個'] },
    '数量を入れてください': { r: 'suuryouwoiretekudasai', segs: ['数量を', '入れて', 'ください'] },
    '移動元と移動先が同じです': { r: 'idoumototoidousakigaonajidesu', segs: ['移動元と', '移動先が', '同じです'] },
    'にロット': { r: 'nirotto', segs: ['に', 'ロット'] },
    'が': { r: 'ga', segs: ['が'] },
    '個しかありません': { r: 'koshikaarimasen', segs: ['個', 'しか', 'ありません'] },
  };
  const COMMIT = [{ direct: 'git commit -m "GS1' }, { r: ':', segs: ['：'] }, { direct: 'FNC1 ' }, { r: 'dekugiru/', segs: ['で', '区切る', '・'] },
    { r: 'kigenno', segs: ['期限の'] }, { direct: ' DD=00 ' }, { r: 'hagetsumatsu/', segs: ['は', '月末', '・'] }, { direct: 'JAN ' },
    { r: 'nochekkudejitto', segs: ['の', 'チェック', 'デジット'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const BODY = between(A.gs1Typed, '        val out = linkedMapOf', '        return out');
  const block = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (L[j] !== to) j++; return L.slice(i, j + 1); };
  const END = block(A.gs1, '            val end = if (ai.fixed != null) {', '            }');
  const INSPECT = between(A.receiving, '    val unplanned = ', '    return ReceivingResult(lines, unplanned)');
  const MOVE = between(A.stock, '    require(qty > 0)', '    } + if (dst == null)');
  const DATE = between(A.gs1, '        val month = YearMonth.of', '        return if (dd == 0)');
  const JAN_TEST = '\n' + A.gs1Test.slice(A.gs1Test.indexOf('\n    @Test\n    fun `バラの JAN'), A.gs1Test.lastIndexOf('}')).replace(/\n$/, '');

  /* ------------------------------------------------------------------ terminal output (real Gradle output) */
  const gradleOut = (t) => {
    const L = t.replace(/\r/g, '').replace(/\u001d/g, '␝').split('\n');   // the FNC1 (GS, 0x1D) shown as ␝
    while (L.length && !L[L.length - 1].trim()) L.pop();
    return L.map((l) => {
      const e = esc(l);
      if (/^> Task /.test(l)) return `<span class="tdim">${e}</span>`;
      if (/ FAILED$/.test(l) || /^BUILD FAILED/.test(l)) return `<span class="tr">${e}</span>`;
      if (/ PASSED$/.test(l) || /^BUILD SUCCESSFUL/.test(l)) return e.replace(/(PASSED|BUILD SUCCESSFUL)/, '<span class="tg">$1</span>');
      if (/^\s+(org\.junit|java\.|kotlin\.|dev\.example)/.test(l)) return `<span class="tr">${e}</span>`;
      if (/^w: /.test(l)) return `<span class="ty">${e}</span>`;
      return e;
    });
  };
  const git = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(esc);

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
    let i = -1;
    for (let k = rows.length - 1; k >= 0; k--) if (a.test(rows[k].textContent)) { i = k; break; }
    let j = -1;
    for (let k = rows.length - 1; k >= Math.max(0, i); k--) if (b.test(rows[k].textContent)) { j = k; break; }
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
  /** a tap on the phone (a region of the rendered screen) → the next rendered state (the taps between renders are reconstructed) */
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  /** the scanner's trigger (the app's scan button; the hardware scanner is reconstructed) → the state after that label */
  async function scan(next, label) {
    if (label) await Keycap.show([label], 500);
    await tap('scan', next, { anim: 'fade', after: 300 });
  }
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  const cd = (id, dir) => { const t = TermTabs.get(id); if (t) t.cwd = dir; if (TermTabs.cur && TermTabs.cur.id === id) Term.prompt = `PS ${dir}> `; };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('HANDY DEMO：物流倉庫のハンディ端末アプリ（自主開発・Kotlin）');
    await hover(Code.lineEl(2), 1000, { ax: 0.35 });
    const g = Code.findLine(/^## バーコード/);
    if (g >= 0) {
      Issue.ok(linesRect(g + 1, g + 2, 1180), 'GS1-128 のケースのラベル（]C1）');
      await hold(1600);
      Issue.ok(linesRect(g + 3, g + 4, 1180), '可変長の AI のあとは FNC1（GS）');
      await hold(1800);
      Issue.ok(linesRect(g + 5, g + 6, 1180), 'DD=00 は月末・チェックデジットの重み');
      await hold(1800);
      Issue.hide();
    }
    Caption.set('商品と GTIN は架空（社内用の範囲：先頭 20）。入荷予定は 3 行');
    await Code.openFile(P.gs1.replace('Gs1.kt', 'Samples.kt'), { top: 0 });
    const pl = Code.findLine(/val plan = listOf/);
    if (pl >= 0) { await Code.reveal(pl + 5, 500); await hover(Code.lineEl(pl + 1), 700, { ax: 0.5 }); Issue.ok(linesRect(pl + 1, pl + 3, 1180), 'GTIN-14・ロット・数量・受け入れる期限'); await hold(1800); Issue.hide(); }
    const cl = Code.findLine(/fun caseLabel/);
    if (cl >= 0) { await Code.reveal(cl + 3, 400); Issue.ok(linesRect(cl - 1, cl, 1180), '(01)(10) GS (17)(30) の並び'); await hold(1800); Issue.hide(); }
    const rc = Code.findLine(/val received = listOf/);
    if (rc >= 0) { await Code.reveal(rc + 8, 500); Issue.ok(linesRect(rc + 1, rc + 7, 1180), '入荷したケース 7 箱（柔軟剤はロット違い）'); await hold(1800); Issue.hide(); }
    Caption.set('AI の表はできている。今日はスキャンした文字列を AI ごとに分ける elements() から');
    await Code.openFile(P.gs1, { top: 0 });
    const ai = Code.findLine(/^private val AIS = listOf/);
    if (ai >= 0) { await hover(Code.lineEl(ai + 3), 700, { ax: 0.4 }); Issue.ok(linesRect(ai + 1, ai + 7, 1180), '長さが決まっている AI と、FNC1 まで（最大の長さ）の AI'); await hold(1800); Issue.hide(); }
    const t = Code.findLine(/TODO\("AI ごとに分ける"\)/);
    await Code.reveal(t + 3, 500);
    Issue.show(linesRect(t - 1, t, 1000), 'elements：これから');
    await hold(1300);
    Issue.hide();
  });

  /* 2 — the core: AIs from the scanned string */
  scene('parse', async () => {
    Caption.step(2);
    skip('17:44');
    Caption.set('AI を先頭から読んで、長さの決まっているものはその長さ、可変長は最大の長さまで');
    const t = Code.findLine(/TODO\("AI ごとに分ける"\)/);
    await Code.selectLines(t, t);
    await Code.type(K.codeScript(BODY, JA), { kps: 16 });
    await Code.save();
    check(P.gs1, A.gs1Typed, 'gs1-typed');
    const e = Code.findLine(/val end = if \(ai\.fixed != null\) i \+ ai\.fixed else/);
    if (e >= 0) { Issue.ok(linesRect(e, e, 1180), '可変長（ロット・数量）は最大 20・8 文字まで'); await hold(1600); Issue.hide(); }
  });

  /* 3 — the unit tests: two mistakes */
  scene('tests', async () => {
    Caption.step(3);
    skip('17:55');
    Caption.set('単体テスト：ケースのラベル・FNC1・期限の DD=00・世紀・チェックデジット');
    await Code.openFile(P.gs1Test, { top: 0 });
    const s1 = Code.findLine(/fun `GS1-128 のケースのラベル/);
    if (s1 >= 0) { await Code.reveal(s1 + 7, 500); Issue.ok(linesRect(s1, s1 + 6, 1180), 'ロット LT2611A のあとに GS、期限・数量'); await hold(1800); Issue.hide(); }
    const s2 = Code.findLine(/fun `期限の DD=00 は月末/);
    if (s2 >= 0) { await Code.reveal(s2 + 4, 500); Issue.ok(linesRect(s2, s2 + 3, 1180), '270200 → 2027/2/28、280200 → 2028/2/29'); await hold(1800); Issue.hide(); }
    await Code.panel(true, { tall: true });
    await Term.run('./gradlew :core:test --tests "*Gs1Test"', gradleOut(O.tests.t1), { gap: 22 });
    Caption.issue('ロットが次の AI まで', 'FNC1（GS）を見ずに 20 文字読み、期限と数量を飲み込んだ');
    await termScroll(/GS1-128 のケースのラベル.* FAILED/, 800, 0);
    Issue.show(termRect(/GS1-128 のケースのラベル.* FAILED/, /ComparisonFailure|AssertionError/), 'ロットに GS と 17…30… が入る');
    await hold(2200);
    Issue.hide();
    Caption.issue('期限の DD=00', '2027/2/0 という日付を作ろうとして例外（月末にならない）');
    await termScroll(/期限の DD=00 は月末.* FAILED/, 700, 0);
    Issue.show(termRect(/期限の DD=00 は月末.* FAILED/, /DateTimeException/), 'DateTimeException');
    await hold(2200);
    Issue.hide();
    Term.render(null);
    Caption.set('可変長の AI は FNC1（GS）か最後まで');
    await Code.openFile(P.gs1);
    const e = Code.findLine(/val end = if \(ai\.fixed != null\) i \+ ai\.fixed else/);
    await Code.scrollX(0, 300);
    await Code.reveal(e + 4, 400);
    await Code.selectLines(e, e);
    await Code.type(K.codeScript(END, JA), { kps: 20 });
    Caption.set('DD=00 はその月の末日（YearMonth.atEndOfMonth）');
    const d = Code.findLine(/return LocalDate\.of\(century \+ yy, mm, dd\)/);
    await Code.scrollX(0, 300);
    await Code.reveal(d + 3, 400);
    await Code.selectLines(d, d);
    await Code.type(K.codeScript(DATE, JA), { kps: 20 });
    await Code.save();
    check(P.gs1, A.gs1Fixed2, 'gs1-fix');
    skip('18:06');
    await Term.run('./gradlew :core:test --tests "*Gs1Test"', gradleOut(O.tests.t2), { gap: 22 });
    Caption.fixed('すべて成功：ロット LT2611A・期限 2027/11/30・数量 12、2/28 と 2/29');
    Issue.ok(termRect(/BUILD SUCCESSFUL/), 'BUILD SUCCESSFUL');
    await hold(1500);
    Issue.hide();
  });

  /* 4 — the receiving check */
  scene('inspect', async () => {
    Caption.step(4);
    skip('18:10');
    Caption.set('入荷検品：予定の行ごとに、スキャンしたケースを突き合わせる');
    await Code.openFile(P.receiving, { top: 0 });
    const st = Code.findLine(/^enum class LineStatus/);
    if (st >= 0) { await hover(Code.lineEl(st), 600, { ax: 0.5 }); Issue.ok(linesRect(st, st, 1180), '待ち・途中・完了・過剰・ロット違い・期限が短い'); await hold(1600); Issue.hide(); }
    const td = Code.findLine(/TODO\("予定と突き合わせる"\)/);
    await Code.reveal(td + 3, 500);
    Caption.set('ロット違い・期限が短いケースは数に入れず、要確認として残す');
    await Code.selectLines(td, td);
    await Code.type(K.codeScript(INSPECT, JA), { kps: 15 });
    await Code.save();
    check(P.receiving, A.receiving, 'receiving');
    Caption.set('テスト：予定どおり・ロット違い・不足、多すぎ・期限が短い・予定にない GTIN');
    await Code.openFile('core/src/test/kotlin/dev/example/handy/core/ReceivingTest.kt', { top: 0 });
    const t2 = Code.findLine(/fun `入荷検品：多すぎ/);
    if (t2 >= 0) { await Code.reveal(t2 + 8, 500); Issue.ok(linesRect(t2 + 1, t2 + 3, 1180), '13 ケース目・期限 2027/1/31・予定にない GTIN'); await hold(1800); Issue.hide(); }
    await Term.run('./gradlew :core:test --tests "*ReceivingTest"', gradleOut(O.tests.tr), { gap: 22 });
    Issue.ok(termRect(/BUILD SUCCESSFUL/), 'BUILD SUCCESSFUL');
    await hold(1000);
    Issue.hide();
  });

  /* 5 — Room and the location move */
  scene('stock', async () => {
    Caption.step(5);
    skip('18:20');
    Caption.set('端末の保存は Room：スキャンした記録は電波がなくても残して、あとで送る');
    await Code.openFile('app/src/main/java/dev/example/handy/data/HandyDb.kt', { top: 0 });
    const se = Code.findLine(/^data class ScanEntity/);
    if (se >= 0) { await hover(Code.lineEl(se), 600, { ax: 0.4 }); Issue.ok(linesRect(se - 1, se + 10, 1180), 'sent：送ったかどうか'); await hold(1600); Issue.hide(); }
    const mv = Code.findLine(/open suspend fun move\(/);
    if (mv >= 0) { await Code.reveal(mv + 6, 500); Issue.ok(linesRect(mv - 2, mv + 5, 1180), 'core の move で確かめて、1 つのトランザクションで'); await hold(1800); Issue.hide(); }
    Caption.set('スキャナーはキーボードとして文字を送り、最後に Enter（FNC1 は GS）');
    await Code.openFile('app/src/main/java/dev/example/handy/MainActivity.kt', { top: 0 });
    const ke = Code.findLine(/onKeyEvent \{ e ->/);
    if (ke >= 0) { await Code.reveal(ke + 6, 500); await hover(Code.lineEl(ke + 2), 700, { ax: 0.5 }); Issue.ok(linesRect(ke, ke + 3, 1180), 'Enter まで貯めて onScan → Gs1.parse'); await hold(1800); Issue.hide(); }
    const as = Code.findLine(/dao\.addScan\(/);
    if (as >= 0) { await Code.reveal(as + 3, 400); Issue.ok(linesRect(as, as, 1180), 'スキャンのたびに Room へ（送るのはあとで）'); await hold(1700); Issue.hide(); }
    Caption.set('ロケーション移動の中身：移動元に足りなければ動かさない');
    await Code.openFile(P.stock, { top: 0 });
    const tm = Code.findLine(/TODO\("在庫を動かす"\)/);
    await Code.selectLines(tm, tm);
    await Code.type(K.codeScript(MOVE, JA), { kps: 15 });
    await Code.save();
    check(P.stock, A.stock, 'stock');
    skip('18:27');
    await Term.run('./gradlew :core:test', gradleOut(O.tests.tw), { gap: 18 });
    Issue.ok(termRect(/BUILD SUCCESSFUL/), 'core のテストがすべて成功');
    await hold(1200);
    Issue.hide();
  });

  /* 6 — the screens, rendered by Paparazzi */
  scene('receiving', async () => {
    Caption.step(6);
    skip('18:30');
    Caption.set('入荷検品の画面（Compose）：予定の行ごとに数量・ロット違い・期限');
    await Code.openFile('app/src/main/java/dev/example/handy/ui/ReceivingScreen.kt', { top: 0 });
    const lc = Code.findLine(/val \(text, color\) = when \(r\.status\)/);
    if (lc >= 0) { await Code.reveal(lc + 8, 500); await hover(Code.lineEl(lc + 1), 600, { ax: 0.5 }); Issue.ok(linesRect(lc, lc + 7, 1180), '完了・不足・ロット違い・過剰・期限が短い'); await hold(1600); Issue.hide(); }
    Caption.set('画面は Paparazzi で描く：layoutlib で、エミュレーターなしに Compose を描画');
    await Code.openFile('app/src/test/java/dev/example/handy/ScreensTest.kt', { top: 0 });
    const rv = Code.findLine(/fun receiving\(\)/);
    if (rv >= 0) { await Code.reveal(rv + 4, 500); Issue.ok(linesRect(rv - 1, rv + 2, 1180), 'スキャンした 0・1・4・5・7 ケースの状態'); await hold(1600); Issue.hide(); }
    const sh = Code.findLine(/private fun shot\(/);
    if (sh >= 0) { await Code.reveal(sh + 8, 400); Issue.ok(linesRect(sh, sh + 4, 1180), '描いた画面とタップ領域（部品の位置）'); await hold(1600); Issue.hide(); }
    skip('18:33');
    await Term.run('./gradlew :app:recordPaparazziDebug', gradleOut(O.paparazzi.run1), { gap: 14 });
    Issue.ok(termRect(/BUILD SUCCESSFUL/), '12 画面を描いた');
    await hold(1200);
    Issue.hide();
    skip('18:36');
    Caption.set('描いた画面を順に：メニュー → 入荷検品（画面の間のタップとスキャナーは再現）');
    Win.open('emu');
    Phone.splash({ bg: '#ffffff', img: 'assets/splash.svg', size: 140 });
    await wait(900);
    await Phone.show('home');
    Phone.splash(false);
    Issue.ok(R(PE('receiving'), 3), '手袋のままでも押せる大きいボタン');
    await hold(1200);
    Issue.hide();
    await hover(PE('receiving'), 800);
    await tap('receiving', 'receiving-0', { anim: 'push' });
    Issue.ok(R(PE('line1'), 4), '予定：GTIN・ロット・48 個');
    await hold(1300);
    Issue.hide();
    Caption.set('サンプル商事の入荷予定（ASN-1110-01）：ケースのラベルをスキャン');
    await scan('receiving-1', 'SCAN');
    Issue.ok(R(PE('line1'), 4), 'デモ洗剤：12 / 48 個（不足）');
    await hold(1500);
    Issue.ok(R(PE({ x: 12, y: 104, w: 369, h: 94 })), '読んだ AI：(01)(10)(17)(30)');
    await hold(1500);
    Issue.hide();
    await scan('receiving-4', 'SCAN ×3');
    Caption.fixed('洗剤は 4 ケースで 48 / 48 個：完了');
    await hold(900);
    await scan('receiving-5', 'SCAN');
    Caption.set('柔軟剤のケース：ロット LT2609C は予定（LT2610C）と違うので数に入れない');
    Issue.show(R(PE('line2'), 4), 'ロット違い');
    await hold(2000);
    Issue.hide();
    await scan('receiving-7', 'SCAN ×2');
    Issue.ok(R(PE('line3'), 4), '紙コップ：24 / 36 個（あと 12 個）');
    await hold(1700);
    Issue.hide();
    Caption.set('ロケーション移動：R-01-01 の洗剤 12 個を A-02-15 へ');
    await tap('back', 'home', { anim: 'pop' });
    await tap('move', 'move', { anim: 'push' });
    await hover(PE('move'), 700);
    await tap('move', 'move-done', { anim: 'fade' });
    Caption.fixed('移動元 36 個・移動先にロット LT2611A が 12 個（足りなければ動かさない）');
    await hold(1600);
  });

  /* 7 — picking: the S-shaped route; the JAN check digit */
  scene('picking', async () => {
    Caption.step(7);
    skip('18:45');
    Caption.set('ピッキング：ピックのある通路を手前から順に、奥へ・手前へと交互（S 字）');
    await Win.switchTo('code');
    await collapse('app');
    await Code.openFile(P.gs1.replace('Gs1.kt', 'Picking.kt'), { top: 0 });
    const ss = Code.findLine(/^fun sShape/);
    if (ss >= 0) { await Code.reveal(ss + 6, 500); await hover(Code.lineEl(ss + 2), 600, { ax: 0.5 }); Issue.ok(linesRect(ss, ss + 3, 1180), '通路ごとに棚の順・逆順を交互に'); await hold(1800); Issue.hide(); }
    await tap('back', 'home', { anim: 'pop' });
    await tap('picking', 'picking-0', { anim: 'push' });
    Issue.ok(R(PE('map'), 2), '通路 2 → 3 → 5 の S 字');
    await hold(1600);
    const m = APP.pages['picking-0'].regions.map.r;
    Issue.ok(R(PE({ x: m[0], y: m[1] + m[3] + 4, w: m[2], h: 26 })), '一覧の順より 73 m 短い');
    await hold(1600);
    Issue.hide();
    Caption.set('棚 A-02-03 でゴミ袋の JAN をスキャン');
    await scan('picking-1', 'SCAN');
    Caption.set('次の棚 A-02-15：洗剤の JAN（2012345000018）をスキャンすると……');
    await scan('picking-2-bug', 'SCAN');
    Caption.issue('JAN のチェックデジット', '正しい JAN が「チェックデジットが違います」');
    Issue.show(R(PE('current'), 2), 'A-02-15 のまま進めない');
    await hold(2400);
    Issue.hide();
    skip('18:52');
    Caption.set('重みを左から掛けていた：GTIN-14（データ 13 桁）だけ右からと同じになる');
    await Code.openFile(P.gs1);
    const cd2 = Code.findLine(/val sum = data\.mapIndexed/);
    await Code.reveal(cd2 + 3, 500);
    Issue.show(linesRect(cd2 - 3, cd2, 1180), '右端のデータの桁から 3・1・3…のはず');
    await hold(2200);
    Issue.hide();
    Caption.set('先にテスト：バラの JAN（13 桁）も');
    await Code.openFile(P.gs1Test);
    const last = Code.files[Code.active].lines.length - 1;
    const end = Code.findLine(/^}$/);
    await Code.clickAt(end - 1, Code.files[Code.active].lines[end - 1].length);
    await Code.paste(JAN_TEST);
    await Code.save({ noStatus: true });
    check(P.gs1Test, A.gs1Test, 'gs1-test');
    void last;
    await Term.run('./gradlew :core:test', gradleOut(O.tests.t3), { gap: 22 });
    await termScroll(/バラの JAN.* FAILED/, 700, 0);
    Issue.show(termRect(/バラの JAN.* FAILED/, /AssertionError|at Gs1Test/), '2012345000025 が false');
    await hold(2000);
    Issue.hide();
    Term.render(null);
    Caption.set('データの桁を逆順にしてから 3・1・3…');
    await Code.openFile(P.gs1);
    const c3 = Code.findLine(/val sum = data\.mapIndexed/);
    await Code.scrollX(0, 300);
    await Code.clickAt(c3, '        val sum = data'.length);
    await Code.type([{ direct: '.reversed()' }], { kps: 16 });
    await Code.save();
    check(P.gs1, A.gs1, 'gs1-cd');
    skip('18:58');
    await Term.run('./gradlew :core:test', gradleOut(O.tests.t4), { gap: 22 });
    Issue.ok(termRect(/BUILD SUCCESSFUL/), 'BUILD SUCCESSFUL');
    await hold(1200);
    Issue.hide();
    Caption.set('画面をもう一度描く');
    await Term.run('./gradlew :app:recordPaparazziDebug', gradleOut(O.paparazzi.run2), { gap: 12 });
    Win.front('emu');
    await Phone.show('picking-2', { anim: 'fade' });
    Caption.fixed('洗剤の JAN が通り、次の棚 A-03-18 へ');
    Issue.ok(R(PE('current'), 2), '3 / 6 棚：A-03-18');
    await hold(2000);
    Issue.hide();
  });

  /* 8 — commit */
  scene('done', async () => {
    Caption.step(8);
    skip('19:01');
    Caption.set('コミット');
    await Win.switchTo('code');
    await Term.run('git status --short', git(O.git.status), { kps: 16, gap: 40 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, git(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1500);
    Issue.hide();
    await Term.run('git log --oneline', git(O.git.log), { kps: 16, gap: 60 });
    await hold(600);
    Caption.allDone();
    Caption.set('HANDY DEMO：FNC1・DD=00 は月末・JAN のチェックデジット・S 字の順路');
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  /** the explorer: every folder level (folders first, as VS Code sorts), the open ones in OPEN */
  const H = 'app/src/main/java/dev/example/handy/', C = 'core/src/main/kotlin/dev/example/handy/core/', CT = 'core/src/test/kotlin/dev/example/handy/core/';
  const OPEN = new Set(['core', 'core/src', 'core/src/main', 'core/src/main/kotlin', 'core/src/main/kotlin/dev', 'core/src/main/kotlin/dev/example', 'core/src/main/kotlin/dev/example/handy',
    'core/src/main/kotlin/dev/example/handy/core', 'core/src/test', 'core/src/test/kotlin', 'core/src/test/kotlin/dev', 'core/src/test/kotlin/dev/example', 'core/src/test/kotlin/dev/example/handy',
    'core/src/test/kotlin/dev/example/handy/core', 'docs', 'app/src', 'app/src/main', 'app/src/main/java', 'app/src/main/java/dev', 'app/src/main/java/dev/example', 'app/src/main/java/dev/example/handy',
    'app/src/main/java/dev/example/handy/data']);
  const LIST = ['.gradle/', 'app/build/', H + 'data/HandyDb.kt', H + 'ui/Common.kt', H + 'ui/HomeScreen.kt', H + 'ui/PickingScreen.kt', H + 'ui/ReceivingScreen.kt', H + 'ui/Theme.kt',
    H + 'MainActivity.kt', 'app/src/main/AndroidManifest.xml', 'app/src/test/java/dev/example/handy/ScreensTest.kt', 'app/build.gradle.kts',
    'core/build/', C + 'Gs1.kt', C + 'Picking.kt', C + 'Receiving.kt', C + 'Samples.kt', C + 'Stock.kt', CT + 'Gs1Test.kt', CT + 'ReceivingTest.kt', CT + 'WarehouseTest.kt',
    'core/build.gradle.kts', 'docs/spec.md', 'gradle/', '.gitignore', 'build.gradle.kts', 'gradle.properties', 'gradlew', 'gradlew.bat', 'settings.gradle.kts'];
  const TREE = [];
  {
    const seen = new Set();
    const dir = (d) => { if (!seen.has(d)) { seen.add(d); TREE.push([d, 'dir', OPEN.has(d) ? 1 : 0]); } };
    for (const p of LIST) {
      const parts = p.replace(/\/$/, '').split('/');
      for (let i = 1; i < parts.length; i++) dir(parts.slice(0, i).join('/'));
      if (p.endsWith('/')) dir(p.slice(0, -1)); else TREE.push([p]);
    }
  }
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT) + 'SCAN ×3 ×2',
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_5_API_37:5554', snapshot: APP, screen: { w: 393, h: APP.pages.home.h }, scale: 0.92, touch: true });
      await Phone.preload(Object.keys(APP.pages));
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
