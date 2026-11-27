/*
 * Timeline: みほんタクシー — a taxi dispatch app (self-developed, for a local taxi company; みほん交通, the town, the
 * cars, the passengers and the fare table are fictional). A slice of the work on the evening of 2026-11-11: the fare
 * with the night surcharge (22:00–5:00) judged by the pickup time only → its tests failed for a ride across 22:00 and
 * one across 5:00 → per section of the drive; the dispatcher (the nearest free car first, one at a time, 15 s, then the
 * next): an expired acceptance arriving with the next car's acceptance made both "assigned" → only the car it is offered
 * to, decided before the await; the driver app's 15-second countdown kept running after its BLoC was closed → close()
 * cancels it; then both phones: the passenger calls, 2号車 (simulated) does not answer, 3号車 (the driver app) accepts,
 * picks up, and the ride runs across 22:00 → the fare counts only the part after 22:00 at the night rate → commit.
 * Real: the code (movie-work/app-taxi-dispatch/mihon-taxi), every dart test / flutter test run, the server's log, git, and
 * both apps' screens: screenshots of one web build of the Flutter project (lib/main_web.dart picks the app), tapped for
 * real in two phone-sized pages of headless Chrome against the running server (js/app-snapshot.js,
 * tools/snapshots/app-taxi-dispatch/capture.mjs → tools/mobile/capture-image.js). The cars and their movement are the
 * server's simulator (its clock set to the evening and fast-forwarded during the drives).
 * Reconstructed: `flutter run` on the two emulators, the emulators and Android's parts. See docs/videos/app-taxi-dispatch.md.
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
  const ROOT = 'C:\\dev\\mihon-taxi';
  const hold = (ms) => wait(ms + 2700);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Drv = null;   // the second emulator (the driver app), a Mobile.Phone of its own

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '走行の記録から運賃：乗った時刻が深夜なら': [{ r: 'soukounokirokukaraunchin:', segs: ['走行の', '記録から', '運賃', '：'] }, { r: 'nottajikokugashinyanara', segs: ['乗った', '時刻が', '深夜', 'なら'] }],
    '割増し': { r: 'warimashi', segs: ['割増し'] },
    '走行の記録から運賃：深夜割増は、': [{ r: 'soukounokirokukaraunchin:', segs: ['走行の', '記録から', '運賃', '：'] }, { r: 'shinyawarimashiha,', segs: ['深夜', '割増は', '、'] }],
    '〜': { r: '~', segs: ['〜'] },
    'に走った区間だけ': { r: 'nihashittakukandake', segs: ['に', '走った', '区間', 'だけ'] },
    'ドライバーの「受ける」：いまオファーしている車だけ。確定してから記録する': [{ r: 'doraiba-no[ukeru]:', segs: ['ドライバーの', '「', '受ける', '」', '：'] },
      { r: 'imaofa-shiteirukurumadake.', segs: ['いま', 'オファーしている', '車', 'だけ', '。'] }, { r: 'kakuteishitekarakirokusuru', segs: ['確定', 'してから', '記録する'] }],
    '号車の承諾は無効（': { r: 'goushanoshoudakuhamukou(', segs: ['号車の', '承諾は', '無効', '（'] },
    '号車で確定済み': { r: 'goushadekakuteizumi', segs: ['号車で', '確定', '済み'] },
    'オファー期限切れ': { r: 'ofa-kigengire', segs: ['オファー', '期限切れ'] },
    '）': { r: ')', segs: ['）'] },
    '号車で確定': { r: 'goushadekakutei', segs: ['号車で', '確定'] },
    '期限切れの承諾と次の車の承諾が同時に届いても、確定は': [{ r: 'kigengirenoshoudakutotsuginokurumanoshoudakugadoujinitodoitemo,', segs: ['期限切れの', '承諾と', '次の', '車の', '承諾が', '同時に', '届いても', '、'] },
      { r: 'kakuteiha', segs: ['確定は'] }],
    '台だけ': { r: 'daidake', segs: ['台', 'だけ'] },
    '号車は応答なし': { r: 'goushahaoutounashi', segs: ['号車は', '応答', 'なし'] },
    '→': { r: 'migi', segs: ['→'] },
    '号車へ': { r: 'goushahe', segs: ['号車へ'] },
    'オファーの途中で画面を閉じたら、カウントダウンも止まる': [{ r: 'ofa-notochuudegamenwotojitara,', segs: ['オファーの', '途中で', '画面を', '閉じたら', '、'] }, { r: 'kauntodaunmotomaru', segs: ['カウントダウンも', '止まる'] }],
    'から': { r: 'kara', segs: ['から'] },
    '分ごとに': { r: 'fungotoni', segs: ['分', 'ごとに'] },
    'ずつ走った記録': { r: 'zutsuhashittakiroku', segs: ['ずつ', '走った', '記録'] },
    '画面を閉じたら（ログアウト・アプリの終了）カウントダウンも止める': [{ r: 'gamenwotojitara(roguauto/apurinoshuuryou)', segs: ['画面を', '閉じたら', '（', 'ログアウト', '・', 'アプリの', '終了', '）'] },
      { r: 'kauntodaunmotomeru', segs: ['カウントダウンも', '止める'] }],
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'unchinnoshinyawarimashiwokukangotoni/', segs: ['運賃の', '深夜', '割増を', '区間', 'ごとに', '・'] },
    { r: 'shoudakunokakuteiwo', segs: ['承諾の', '確定を'] }, { direct: ' 1 ' }, { r: 'daidakeni/', segs: ['台', 'だけに', '・'] },
    { r: 'ofa-notaima-wotomeru', segs: ['オファーの', 'タイマーを', '止める'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const FARE_BUG = between(A.fareBug, '/// 走行の記録から運賃', '}');
  const FARE_FIX = between(A.fare, '/// 走行の記録から運賃', '}');
  const ACCEPT_FIX = between(A.disp, '  /// ドライバーの「受ける」', '  }');
  const CLOSE_FIX = ['', ...between(A.offer, '  /// 画面を閉じたら', '  }')];
  const RACE = A.dispTest.slice(A.dispTest.indexOf("\n  test('期限切れの承諾と"), A.dispTest.lastIndexOf('  });') + 5);
  const CLOSE_TEST = A.offerTest.slice(A.offerTest.indexOf("\n  testWidgets('オファーの途中で"), A.offerTest.lastIndexOf('  });') + 5);
  const FARE_HEAD = lines(A.fareTest.slice(0, A.fareTest.indexOf('void main() {') + 'void main() {'.length));
  const FARE_REST = A.fareTest.slice(A.fareTest.indexOf("  test('初乗り"));

  /* ------------------------------------------------------------------ terminal output (real; a terminal redraws the test runner's progress line in place) */
  const tty = (t) => {
    const out = [];
    let pend = null;
    for (const l of t.replace(/\r/g, '').split('\n')) {
      if (/^\d\d:\d\d \+\d+/.test(l)) { pend = l; continue; }
      if (pend) { out.push(pend); pend = null; }
      out.push(l);
    }
    if (pend) out.push(pend);
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return out;
  };
  const colour = (l) => {
    const e = esc(l);
    const pm = e.match(/^(\d\d:\d\d) (\+\d+)( -\d+)?( ~\d+)?: (.*)$/);
    if (pm) {
      let rest = pm[5];
      if (/All tests passed!/.test(rest)) rest = `<span class="tg">${rest}</span>`;
      else if (/Some tests failed\./.test(rest)) rest = `<span class="tr">${rest}</span>`;
      rest = rest.replace(/ \[E\]$/, ' <span class="tr">[E]</span>');
      return `<span class="tdim">${pm[1]}</span> <span class="tg">${pm[2]}</span>${pm[3] ? `<span class="tr">${pm[3]}</span>` : ''}${pm[4] || ''}: ${rest}`;
    }
    if (/^\s+Expected:/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s+Actual:/.test(l)) return `<span class="tr">${e}</span>`;
    if (/Timer is still pending/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s+(package:|test[\\/]|dart:)/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^\[server\]/.test(l)) return e.replace('[server]', '<span class="tc">[server]</span>');
    if (/^\[ws\]/.test(l)) return e.replace('[ws]', '<span class="tm">[ws]</span>');
    if (/^\[dispatch\]/.test(l)) return e.replace('[dispatch]', '<span class="ty">[dispatch]</span>');
    if (/^\[ride\]/.test(l)) return e.replace('[ride]', '<span class="tg">[ride]</span>');
    return e;
  };
  const out = (t) => tty(t).map(colour);
  const srv = (phase) => O.server.filter((l) => l.phase === phase).map((l) => colour(l.line));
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
  /** a tap on one of the phones (a region of its screenshot) → its next screenshot */
  async function tapOn(ph, app, what, next, o = {}) {
    await ph.tap(what, o);
    Win.front(app);
    if (next) await ph.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PP = (what) => () => Phone.find(what);
  const DD = (what) => () => Drv.find(what);
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  /** caret at the end of the last line that is exactly `  });`, then Ctrl+V of text */
  async function pasteAfterLast(text) {
    const f = Code.files[Code.active];
    let i = f.lines.length - 1;
    while (i >= 0 && f.lines[i] !== '  });') i--;
    await Code.reveal(i, 400);
    await Code.clickAt(i, f.lines[i].length);
    await Code.paste('\n' + text);
  }
  async function typeAfterLast(text, kps = 18) {
    const f = Code.files[Code.active];
    let i = f.lines.length - 1;
    while (i >= 0 && f.lines[i] !== '  });') i--;
    await Code.reveal(i, 400);
    await Code.clickAt(i, f.lines[i].length);
    await Code.type(K.codeScript(lines(text), JA, { after: f.lines[i] }), { kps });
  }
  /** a file of the project opened at a line, the lines a..b framed */
  async function look(path, re, a, b, label, o = {}) {
    await Code.openFile(path, { top: 0 });
    const i = Code.findLine(re);
    if (i < 0) return;
    await Code.reveal(i + (o.reveal != null ? o.reveal : Math.max(a, b) + 2), 500);
    await hover(Code.lineEl(i + (o.hover || 0)), 700, { ax: 0.45 });
    Issue.ok(linesRect(i + a, i + b, 1180), label);
    await hold(o.hold || 1800);
    Issue.hide();
  }
  async function cd(dir, cwd) {
    await Term.run('cd ' + dir, [], { kps: 14 });
    TermTabs.get('sh').cwd = cwd;
    Term.prompt = `PS ${cwd}> `;
  }
  const RUN = (entry, device, gradle) => [
    `Launching ${entry} on sdk gphone64 x86 64 in debug mode...`,
    `Running Gradle task 'assembleDebug'...                            <span class="tdim">${gradle}</span>`,
    '<span class="tg">√</span> Built build\\app\\outputs\\flutter-apk\\app-debug.apk',
    `Installing build\\app\\outputs\\flutter-apk\\app-debug.apk...         <span class="tdim">${device === 'emulator-5556' ? '2,318ms' : '1,964ms'}</span>`,
    'Syncing files to device sdk gphone64 x86 64...                     <span class="tdim">124ms</span>',
    'Flutter run key commands.',
    'r Hot reload. 🔥🔥🔥',
    'R Hot restart.',
    'h List all available interactive commands.',
    'q Quit (terminate the application on the device).',
  ];

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('みほんタクシー：乗客アプリとドライバーアプリ、配車サーバー（自主開発・Flutter と Dart）');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const dp = Code.findLine(/^## 配車/);
    if (dp >= 0) { await hover(Code.lineEl(dp + 2), 700, { ax: 0.3 }); Issue.ok(linesRect(dp + 1, dp + 3, 1180), '近い空車から 1 台ずつ・15 秒で次へ・確定は 1 台'); await hold(2200); Issue.hide(); }
    const fr = Code.findLine(/^## 運賃/);
    if (fr >= 0) { await hover(Code.lineEl(fr + 2), 700, { ax: 0.3 }); Issue.ok(linesRect(fr + 1, fr + 2, 1180), '深夜割増：22:00〜5:00 に走った距離だけ'); await hold(2200); Issue.hide(); }
    Caption.set('町は架空の「みほん町」（碁盤の目・1 区画 250 m）。車の位置と動きはサーバーのシミュレーター');
    await Code.openFile('packages/taxi_core/lib/src/town.dart', { top: 0 });
    const pl = Code.findLine(/^const places/);
    if (pl >= 0) { await Code.reveal(pl + 6, 500); await hover(Code.lineEl(pl + 1), 800, { ax: 0.4 }); Issue.ok(linesRect(pl, pl + 6, 1100), '乗る場所・行き先（架空）'); await hold(1800); Issue.hide(); }
    await Code.openFile('server/bin/server.dart', { top: 0 });
    const cs = Code.findLine(/final cars = \[/);
    if (cs >= 0) { await Code.reveal(cs + 4, 500); await hover(Code.lineEl(cs), 800, { ax: 0.5 }); Issue.ok(linesRect(cs - 1, cs, 1180), '1・2・4号車はシミュレーター、3号車はアプリ'); await hold(2000); Issue.hide(); }
    Caption.set('今日は運賃（深夜割増）・配車の確定・ドライバーアプリのオファーを仕上げる');
    await Code.openFile(P.fare, { top: 0 });
    const t = Code.findLine(/UnimplementedError/);
    await Code.reveal(t + 2, 500);
    Issue.show(linesRect(t - 2, t + 1, 1000), 'fareOf：これから');
    await hold(1400);
    Issue.hide();
  });

  /* 2 — the fare: the night surcharge */
  scene('fare', async () => {
    Caption.step(2);
    skip('21:13');
    Caption.set('運賃：走行の記録（時刻と距離）から。深夜は 2 割増し');
    const t = Code.findLine(/^\/\/\/ 走行の記録から運賃/);
    await Code.selectLines(t, t + 3);
    await Code.type(K.codeScript(FARE_BUG, JA), { kps: 16 });
    await Code.save();
    check(P.fare, A.fareBug, 'fare-bug');
    skip('21:16');
    Caption.set('テスト：初乗り・加算・深夜、22:00 をまたぐ乗車と朝 5 時をまたぐ乗車');
    await collapse('docs');
    await Code.newFile(P.fareTest);
    await Code.type(K.codeScript([...FARE_HEAD, ''], JA), { kps: 18 });
    await Code.paste(FARE_REST);
    await Code.save({ noStatus: true });
    check(P.fareTest, A.fareTest, 'fare-test');
    const tx = Code.findLine(/test\('22:00 をまたぐ/);
    if (tx >= 0) { await Code.reveal(tx + 4, 400); Issue.ok(linesRect(tx, tx + 4, 1180), '21:52 から 12 分：深夜は後半の 2,000 m だけ'); await hold(1800); Issue.hide(); }
    await Code.panel(true, { tall: true });
    await cd('packages\\taxi_core', ROOT + '\\packages\\taxi_core');
    await Term.run('dart test', out(O.tests.t1), { gap: 26 });
    Caption.issue('深夜割増', '乗った時刻だけで判定：22:00 をまたいでも割増なし、朝 5 時をまたぐと全部が割増');
    await termScroll(/22:00 をまたぐ.*\[E\]/, 800, 0);
    Issue.show(termRect(/22:00 をまたぐ.*\[E\]/, /^\s+Actual: <0>/), '深夜の距離が 0 m');
    await hold(2200);
    Issue.show(termRect(/朝 5 時.*\[E\]/, /^\s+Actual: <4000>/), '5:00 以降も深夜');
    await hold(2000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('区間ごとに：その区間を走り始めた時刻が深夜なら、その距離を 2 割増しで数える');
    await Code.openFile(P.fare);
    const b = Code.findLine(/^\/\/\/ 走行の記録から運賃/);
    await Code.selectLines(b, b + 5);
    await Code.type(K.codeScript(FARE_FIX, JA), { kps: 17 });
    await Code.save();
    check(P.fare, A.fare, 'fare-fix');
    skip('21:22');
    await Term.run('dart test', out(O.tests.t2), { gap: 30 });
    Caption.fixed('5 件成功：22:00 をまたぐ乗車は 2,700 円（後半 2,000 m だけ 2 割増し）');
    Issue.ok(termRect(/All tests passed!/), 'All tests passed!');
    await hold(1500);
    Issue.hide();
    Caption.set('乗る前の目安は、いまの時刻のまま走ったとして計算（乗客アプリに表示）');
    await look(P.fare, /^int estimateYen/, -1, 0, '目安：いまの時刻で深夜かどうか');
  });

  /* 3 — the dispatcher: the nearest car first; two acceptances at once */
  scene('dispatch', async () => {
    Caption.step(3);
    skip('21:25');
    Caption.set('配車：乗る場所までの道のりが短い空車から、1 台ずつオファー');
    await Code.openFile(P.disp, { top: 0 });
    const cd2 = Code.findLine(/List<Car> candidates/);
    if (cd2 >= 0) { await Code.reveal(cd2 + 3, 500); await hover(Code.lineEl(cd2 + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(cd2 - 1, cd2 + 1, 1180), '空車・まだ聞いていない車・近い順'); await hold(1800); Issue.hide(); }
    const tm = Code.findLine(/r\.timer = Timer\(timeout/);
    if (tm >= 0) { await Code.reveal(tm + 5, 500); await hover(Code.lineEl(tm + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(tm, tm + 4, 1180), '15 秒応答がなければ次の車へ'); await hold(1800); Issue.hide(); }
    Caption.set('サーバー：承諾が通ったら乗客に「向かっています」、シミュレーターの車が迎えに行く');
    await look('server/bin/server.dart', /case 'accept':/, 6, 10, '確定 → 乗客へ通知 → 迎車', { reveal: 11 });
    Caption.set('車の動きはシミュレーター：1 区画（250 m）を 30 秒。乗車中は時刻と距離を記録');
    await look('server/lib/sim.dart', /static const perCell/, 0, 0, '時速 30 km');
    await look('server/lib/sim.dart', /if \(j\.riding\) j\.track\.add/, -4, 0, '走行の記録 → fareOf で運賃');
    Caption.set('テストを追加：期限切れの 2号車の承諾と、次の 3号車の承諾が同時に届く');
    await Code.openFile(P.dispTest, { top: 0 });
    await typeAfterLast(RACE, 17);
    await Code.save();
    check(P.dispTest, A.dispTest, 'disp-test');
    await cd('..\\..\\server', ROOT + '\\server');
    await Term.run('dart test', out(O.tests.t3), { gap: 26 });
    Caption.issue('同時の承諾', '2 台とも「確定」：期限切れの車も受け付け、保存（await）のあいだに 2 件目も通る');
    await termScroll(/期限切れの承諾と.*\[E\]/, 800, 0);
    Issue.show(termRect(/^\s+Expected: \[false, true\]/, /^\s+Actual: \[true, true\]/), '2 台とも true');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('いまオファーしている車だけ・状態を先に「確定」にしてから保存する（await の前に）');
    await Code.openFile(P.disp);
    const a = Code.findLine(/\/\/\/ ドライバーの「受ける」/);
    let e = a;
    while (Code.files[P.disp].lines[e] !== '  }') e++;
    await Code.reveal(e, 500);
    Issue.show(linesRect(a + 3, a + 5, 1000), 'チェックと確定のあいだに await');
    await hold(1800);
    Issue.hide();
    await Code.selectLines(a, e);
    await Code.type(K.codeScript(ACCEPT_FIX, JA), { kps: 17 });
    await Code.save();
    check(P.disp, A.disp, 'disp-fix');
    skip('21:34');
    await Term.run('dart test', out(O.tests.t4), { gap: 30 });
    Caption.fixed('確定は 3号車だけ（2号車は「オファー期限切れ」で無効）');
    Issue.ok(termRect(/All tests passed!/), 'All tests passed!');
    await hold(1500);
    Issue.hide();
  });

  /* 4 — the driver app: the countdown after close() */
  scene('offer', async () => {
    Caption.step(4);
    skip('21:37');
    Caption.set('ドライバーアプリ：オファーの 15 秒のカウントダウン（BLoC のタイマー）');
    await collapse('packages');
    await collapse('server');
    await Code.openFile(P.offer, { top: 0 });
    const tp = Code.findLine(/Timer\.periodic/);
    if (tp >= 0) { await Code.reveal(tp + 6, 500); await hover(Code.lineEl(tp), 800, { ax: 0.5 }); Issue.ok(linesRect(tp - 2, tp, 1180), '1 秒ごとに OfferTicked'); await hold(1800); Issue.hide(); }
    Caption.set('サーバーからの offer をオファーの BLoC へ（OfferReceived）');
    await look('app/lib/driver/driver_app.dart', /case 'offer':/, 0, 1, 'offer → OfferReceived');
    Caption.set('オファーの画面：残り秒数のリングと「見送る」「受ける」');
    await look('app/lib/driver/driver_app.dart', /class OfferPanel extends/, 0, 0, 'OfferPanel', { reveal: 3, hold: 1200 });
    await look('app/lib/driver/driver_app.dart', /CircularProgressIndicator\(value: st\.left/, -2, 1, '15 → 0 のリング');
    Caption.set('ウィジェットのテストを追加：オファーの途中で画面を閉じる（ログアウト・終了）');
    await Code.openFile(P.offerTest, { top: 0 });
    await typeAfterLast(CLOSE_TEST, 17);
    await Code.save();
    check(P.offerTest, A.offerTest, 'offer-test');
    await cd('..\\app', ROOT + '\\app');
    await Term.run('flutter test', out(O.tests.t5), { gap: 22 });
    Caption.issue('タイマーが残る', 'BLoC を閉じたあともカウントダウンのタイマーが動いている');
    await termScroll(/^Pending timers:/, 800, 0);
    Issue.show(termRect(/^Pending timers:/, /new OfferBloc/), '1 秒ごとのタイマー（OfferBloc が作ったもの）');
    await hold(2200);
    await termScroll(/EXCEPTION CAUGHT BY FLUTTER TEST/, 700, 0);
    Issue.show(termRect(/Timer is still pending/), 'A Timer is still pending');
    await hold(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('close() でタイマーを止める');
    await Code.openFile(P.offer);
    await typeBelow('  Timer? _timer;', CLOSE_FIX, { kps: 18 });
    await Code.save();
    check(P.offer, A.offer, 'offer-fix');
    skip('21:42');
    await Term.run('flutter test', out(O.tests.t6), { gap: 26 });
    Caption.fixed('2 件成功：画面を閉じるとカウントダウンも止まる');
    Issue.ok(termRect(/All tests passed!/), 'All tests passed!');
    await hold(1500);
    Issue.hide();
  });

  /* 5 — both phones: the request, 2号車 does not answer, 3号車 accepts */
  scene('phones', async () => {
    Caption.step(5);
    skip('21:47');
    Caption.set('地図は架空の町を CustomPaint で描く（地図タイルは使わない）');
    await look('app/lib/common/town_map.dart', /canvas\.drawLine\(at\(x, 0\)/, -2, 1, '碁盤の目の道路と大通り', { reveal: 3 });
    Caption.set('アプリとサーバーは WebSocket（乗客は who=passenger、ドライバーは who=car3）');
    await look('app/lib/common/link.dart', /Link\(String server, String who\)/, 0, 0, 'ws://…/ws?who=…');
    await look('app/lib/passenger/passenger_cubit.dart', /void request\(\) \{/, 0, 3, '呼ぶ → 配車中');
    await look('app/lib/passenger/passenger_app.dart', /estimateYen\(meters, now\)/, 0, 1, '目安の運賃');
    await collapse('app/lib/passenger');
    Caption.set('配車サーバーを起動（車 4 台はシミュレーター）');
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT + '\\server' });
    await Term.run('dart run bin/server.dart', srv('server'), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await hold(200);
    Caption.set('ドライバーアプリ（3号車）と乗客アプリを、2 台のエミュレーターで');
    await TermTabs.add({ id: 'driver', name: 'driver', cwd: ROOT + '\\app' });
    await Term.run('flutter run -t lib\\main_driver.dart -d emulator-5556 --dart-define=CAR=3', RUN('lib\\main_driver.dart', 'emulator-5556', '48.6s').slice(0, 1), { kps: 22, noPrompt: true });
    TermTabs.busy('driver', true);
    Win.open('emu2');
    Drv.splash({ bg: '#263238', img: 'assets/splash-driver.svg', size: 140 });
    await Term.out(RUN('lib\\main_driver.dart', 'emulator-5556', '48.6s').slice(1, 3), { gap: 1200 });
    await Term.out(RUN('lib\\main_driver.dart', 'emulator-5556', '48.6s').slice(3), { gap: 50 });
    await Drv.show('d-idle');
    Drv.splash(false);
    Issue.ok(R(DD(/^空車/), 4), '3号車：空車で待機');
    await hold(1200);
    Issue.hide();
    await TermTabs.add({ id: 'passenger', name: 'passenger', cwd: ROOT + '\\app' });
    await Term.run('flutter run -d emulator-5554', RUN('lib\\main.dart', 'emulator-5554', '5.9s').slice(0, 1), { kps: 22, noPrompt: true });
    TermTabs.busy('passenger', true);
    Win.open('emu');
    Phone.splash({ bg: '#1b5e9e', img: 'assets/splash-passenger.svg', size: 140 });
    await Term.out(RUN('lib\\main.dart', 'emulator-5554', '5.9s').slice(1), { gap: 120 });
    await Phone.show('p-home');
    Phone.splash(false);
    await hover(PP('みほん駅'), 700);
    await TermTabs.show('server');
    await TermTabs.out('server', [...srv('driver-open'), ...srv('passenger-open')]);
    skip('21:50');
    Caption.set('乗客：みほん駅 → ひがし団地。道のりと運賃の目安');
    await tapOn(Phone, 'emu', 'みほん駅', 'p-from');
    await tapOn(Phone, 'emu', 'ひがし団地#2', 'p-est');
    Issue.ok(R(PP(/^道のり/), 4), '目安（いまの時刻のまま走ったとして）');
    await hold(1800);
    Issue.hide();
    Caption.set('タクシーを呼ぶ → いちばん近い 2号車（500 m）にオファー');
    await tapOn(Phone, 'emu', 'タクシーを呼ぶ', 'p-search1', { anim: 'fade' });
    // (the capture logged the timeout in the same phase as the request: those lines come when the 15 s are over)
    const REQ = srv('request'), cut = REQ.findIndex((l) => /応答なし/.test(l));
    await TermTabs.out('server', cut < 0 ? REQ : REQ.slice(0, cut));
    Issue.ok(termRect(/2号車にオファー/), '2号車（500 m）');
    await hold(1600);
    Issue.hide();
    Issue.ok(R(PP(/^近い車から/), 4), '1台目に問い合わせ中');
    await hold(1400);
    Issue.hide();
    Caption.set('2号車は応答なし（シミュレーターの車・休憩中）→ 15 秒で次に近い 3号車へ');
    await wait(1800);
    await TermTabs.out('server', [...(cut < 0 ? [] : REQ.slice(cut)), ...srv('offer')]);
    await Drv.show('d-offer-a', { anim: 'up' });
    await Phone.show('p-search2');
    Issue.ok(termRect(/応答なし/, /3号車にオファー/), '15 秒 → 3号車（1,000 m）');
    await hold(1600);
    Issue.ok(R(DD(/^配車のお願い/), 4), 'ドライバーアプリ：15 秒のカウントダウン');
    await hold(1200);
    Issue.hide();
    await Drv.show('d-offer-b');
    await hover(DD('受ける'), 600);
    await tapOn(Drv, 'emu2', '受ける', 'd-pickup', { anim: 'fade' });
    await Phone.show('p-assigned', { anim: 'fade' });
    await TermTabs.out('server', srv('accept'));
    Caption.fixed('3号車で確定：乗客アプリに「3号車が向かっています」');
    Issue.ok(R(PP(/号車が向かっています/), 4), 'あと約 2 分');
    await hold(1800);
    Issue.hide();
  });

  /* 6 — the ride across 22:00 and its fare */
  scene('ride', async () => {
    Caption.step(6);
    skip('21:52');
    await TermTabs.out('server', srv('to-pickup'));
    await Drv.show('d-at-pickup', { anim: 'fade' });
    await Phone.show('p-car-arrived', { anim: 'fade' });
    Caption.set('3号車がみほん駅に到着。ドライバーが「お客様が乗車」');
    await hover(DD('お客様が乗車'), 600);
    await tapOn(Drv, 'emu2', 'お客様が乗車', 'd-riding', { anim: 'fade' });
    await Phone.show('p-riding', { anim: 'fade' });
    await TermTabs.out('server', srv('board'));
    Caption.set('乗車中（シミュレーターの車が 1 区画 30 秒で走る。動画では早送り）');
    await hover(PP(/^乗車中/), 1200);
    await wait(1400);
    skip('22:02');
    await TermTabs.out('server', srv('arrive'));
    await Drv.show('d-arrived', { anim: 'fade' });
    await Phone.show('p-arrived', { anim: 'fade' });
    Caption.fixed('22:00 をまたいだ乗車：深夜に走った区間だけ 2 割増しの運賃');
    Issue.ok(R(PP(/に到着しました/), 4), '目安の 2,000 円 → 22:00 以降の分だけ割増');
    await hold(2200);
    Issue.ok(termRect(/到着 \d+ m/), 'サーバー：深夜の距離と運賃');
    await hold(2000);
    Issue.ok(R(DD(/に到着/), 4), 'ドライバーアプリにも同じ運賃');
    await hold(1600);
    Issue.hide();
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('22:06');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await cd('..\\server', ROOT + '\\server');
    await Term.run('dart test', out(O.tests.t7), { gap: 26 });
    await Term.run('git status --short', git(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, git(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1500);
    Issue.hide();
    await Term.run('git log --oneline', git(O.git.log), { kps: 16, gap: 60 });
    await hold(800);
    Caption.allDone();
    Caption.set('みほんタクシー：近い車から 1 台ずつ・確定は 1 台だけ・22:00 をまたぐ深夜割増');
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 1], ['app/lib', 'dir', 1], ['app/lib/common', 'dir', 0], ['app/lib/common/link.dart'], ['app/lib/common/town_map.dart'],
    ['app/lib/driver', 'dir', 1], ['app/lib/driver/driver_app.dart'], ['app/lib/driver/offer_bloc.dart'],
    ['app/lib/passenger', 'dir', 0], ['app/lib/passenger/passenger_app.dart'], ['app/lib/passenger/passenger_cubit.dart'],
    ['app/lib/main.dart'], ['app/lib/main_driver.dart'], ['app/lib/main_web.dart'],
    ['app/test', 'dir', 1], ['app/test/offer_test.dart'], ['app/pubspec.yaml'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/taxi_core', 'dir', 1], ['packages/taxi_core/lib', 'dir', 1], ['packages/taxi_core/lib/src', 'dir', 1],
    ['packages/taxi_core/lib/src/fare.dart'], ['packages/taxi_core/lib/src/town.dart'], ['packages/taxi_core/lib/taxi_core.dart'],
    ['packages/taxi_core/test', 'dir', 1], ['packages/taxi_core/pubspec.yaml'],
    ['server', 'dir', 1], ['server/bin', 'dir', 1], ['server/bin/server.dart'], ['server/lib', 'dir', 1], ['server/lib/dispatcher.dart'], ['server/lib/sim.dart'], ['server/lib/store.dart'],
    ['server/test', 'dir', 1], ['server/test/dispatcher_test.dart'], ['server/pubspec.yaml'],
    ['.gitignore'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT),
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      // two emulators side by side: the driver app (left), the passenger app (right); VS Code docks left of both
      document.documentElement.style.setProperty('--mb-w', '840px');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.8, touch: true });
      Drv = Object.create(Phone);
      Drv.mount({ app: 'emu2', skin: 'android', title: 'Android Emulator - Pixel_8_API_35_2:5556', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.8, touch: true });
      Phone.win.style.width = '420px';
      Drv.win.style.width = '420px';
      Drv.win.style.right = '420px';
      await Phone.preload(Object.keys(APP.pages).filter((k) => k.startsWith('p-')));
      await Drv.preload(Object.keys(APP.pages).filter((k) => k.startsWith('d-')));
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
