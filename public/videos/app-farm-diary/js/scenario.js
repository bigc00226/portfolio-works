/*
 * Timeline: のらしごと帳 — a farm work diary app (self-developed, for farms; みほん農園, its fields, the pesticides and
 * every number are fictional). A slice of the work on the morning of 2026-11-08: the spray check before saving (uses of
 * the product, the total uses of each active ingredient, the dilution, the days before harvest) → its unit tests found
 * two mistakes (the per-ingredient total counted only the same product; the days before harvest were counted on both
 * ends) → fixed → the widget test of the record form → the app on the phone: a record made at 8 in the morning got the
 * day before (the date was taken from the time in UTC) → test, fix → the spray check in the app, saving with no signal
 * (the app's own SQLite) → the record is still there after reopening → the harvest chart → analyze, tests, commit.
 * Real: the code (movie-work/app-farm-diary/norashigoto), every flutter test / analyze run, git, and the app's screens:
 * screenshots of the same Dart code built for the web (flutter build web), tapped and typed into for real in headless
 * Chrome at the phone's size (js/app-snapshot.js, tools/snapshots/app-farm-diary/capture.mjs → tools/mobile/capture-image.js).
 * Reconstructed: `flutter run` on the emulator and its hot restart, the emulator and Android's parts (status bar,
 * airplane mode, the app's start). See docs/videos/app-farm-diary.md.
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
  const ROOT = 'C:\\dev\\norashigoto';
  const hold = (ms) => wait(ms + 2100);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '本剤の使用回数（この作付けで何回目か）': [{ r: 'honzainoshiyoukaisuu', segs: ['本剤の', '使用', '回数'] }, { r: '(konosakudukedenankaimeka)', segs: ['（', 'この', '作付けで', '何回目か', '）'] }],
    'の使用回数': { r: 'noshiyoukaisuu', segs: ['の', '使用', '回数'] },
    '回目／': { r: 'kaime/', segs: ['回目', '／'] },
    '回以内': { r: 'kaiinai', segs: ['回', '以内'] },
    '有効成分ごとの総使用回数': { r: 'yuukouseibungotonosoushiyoukaisuu', segs: ['有効', '成分', 'ごとの', '総', '使用', '回数'] },
    '有効成分ごとの総使用回数：同じ成分を含むほかの農薬の回数も合わせる': [{ r: 'yuukouseibungotonosoushiyoukaisuu:', segs: ['有効', '成分', 'ごとの', '総', '使用', '回数', '：'] },
      { r: 'onajiseibunwofukumuhokanonouyakunokaisuumoawaseru', segs: ['同じ', '成分を', '含む', 'ほかの', '農薬の', '回数も', '合わせる'] }],
    'を含む農薬の総使用回数': { r: 'wofukumunouyakunosoushiyoukaisuu', segs: ['を', '含む', '農薬の', '総', '使用', '回数'] },
    '希釈倍数（濃すぎても薄すぎてもだめ）': [{ r: 'kishakubaisuu', segs: ['希釈', '倍数'] }, { r: '(kosugitemoususugitemodame)', segs: ['（', '濃すぎても', '薄すぎても', 'だめ', '）'] }],
    '希釈倍数': { r: 'kishakubaisuu', segs: ['希釈', '倍数'] },
    '倍（': { r: 'bai(', segs: ['倍', '（'] },
    '〜': { r: '~', segs: ['〜'] },
    '倍）': { r: 'bai)', segs: ['倍', '）'] },
    '収穫前日数：散布した日と収穫予定日の両方を数える': [{ r: 'shuukakumaenissuu:', segs: ['収穫', '前', '日数', '：'] },
      { r: 'sanpushitahitoshuukakuyoteibinoryouhouwokazoeru', segs: ['散布した', '日と', '収穫', '予定日の', '両方を', '数える'] }],
    '収穫前日数：散布した日から': [{ r: 'shuukakumaenissuu:', segs: ['収穫', '前', '日数', '：'] }, { r: 'sanpushitahikara', segs: ['散布した', '日から'] }],
    '日たてば収穫できる（収穫7日前まで': { r: 'nichitatebashuukakudekiru(shuukaku7nichimaemade', segs: ['日', 'たてば', '収穫', 'できる', '（', '収穫', '7', '日前', 'まで'] },
    '→': { r: 'migi', segs: ['→'] },
    '日に散布して': { r: 'nichinisanpushite', segs: ['日に', '散布して'] },
    '日から）': { r: 'nichikara)', segs: ['日', 'から', '）'] },
    '収穫前日数': { r: 'shuukakumaenissuu', segs: ['収穫', '前', '日数'] },
    '収穫予定': { r: 'shuukakuyotei', segs: ['収穫', '予定'] },
    'まで': { r: 'made', segs: ['まで'] },
    '日（収穫': { r: 'nichi(shuukaku', segs: ['日', '（', '収穫'] },
    '日前まで）': { r: 'nichimaemade)', segs: ['日前', 'まで', '）'] },
    '東の畑': { r: 'higashinohatake', segs: ['東の', '畑'] },
    'のキャベツ：これまでに': { r: 'nokyabetsu:koremadeni', segs: ['の', 'キャベツ', '：', 'これまでに'] },
    'を': { r: 'wo', segs: ['を'] },
    '回・': { r: 'kai/', segs: ['回', '・'] },
    '回（どちらも成分': { r: 'kai(dochiramoseibun', segs: ['回', '（', 'どちらも', '成分'] },
    'を含む）': { r: 'wofukumu)', segs: ['を', '含む', '）'] },
    '朝': { r: 'asa', segs: ['朝'] },
    'の「今日」は': { r: 'no[kyou]ha', segs: ['の', '「', '今日', '」', 'は'] },
    '（日本時間の暦日）': { r: '(nihonjikannorekijitsu)', segs: ['（', '日本', '時間の', '暦日', '）'] },
    '（日）': { r: '(nichi)', segs: ['（', '日', '）'] },
    '今日（端末の時計）：作業日は畑の暦日。': [{ r: 'kyou(tanmatsunotokei):', segs: ['今日', '（', '端末の', '時計', '）', '：'] }, { r: 'sagyoubihahatakenorekijitsu.', segs: ['作業日は', '畑の', '暦日', '。'] }],
    'にすると朝': { r: 'nisurutoasa', segs: ['に', 'すると', '朝'] },
    '時前が前の日になる': { r: 'jimaegamaenohininaru', segs: ['時', '前が', '前の', '日に', 'なる'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'boujonoshiyoukijunchekku(', segs: ['防除の', '使用', '基準', 'チェック', '（'] },
    { r: 'seibungotonosoushiyoukaisuu/', segs: ['成分', 'ごとの', '総', '使用', '回数', '・'] }, { r: 'shuukakumaenissuu)', segs: ['収穫', '前', '日数', '）'] },
    { r: 'tosagyoubinohidukewoshuusei', segs: ['と', '作業日の', '日付を', '修正'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const BODY = between(A.checkBug, '  final items = <CheckItem>[];', '  return items;');
  const ING = between(A.check, '  // 有効成分ごとの総使用回数', '    final total');
  const DAYS = between(A.check, '  // 収穫前日数', '    final days');
  const TEST_AT = A.test.indexOf("  test('本剤");
  const TEST_HEAD = lines(A.test.slice(0, TEST_AT).replace(/\n+$/, ''));
  const TEST_REST = A.test.slice(TEST_AT);
  const TODAY = between(A.day, '  /// 今日', '  static Day today()');
  const DAY_TEST = lines(A.dayTest.replace(/\n$/, ''));

  /* ------------------------------------------------------------------ terminal output (real; a terminal redraws flutter test's progress line in place) */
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
    let e = esc(l);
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
    if (/^\s+(package:|test[\\/]|dart:)/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^No issues found!/.test(l)) return `<span class="tg">${e}</span>`;
    return e;
  };
  const out = (t) => tty(t).map(colour);
  const git = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(esc);

  /* ------------------------------------------------------------------ helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  /** the rect around several elements */
  const RU = (fns, pad = 4) => () => {
    const rs = fns.map((f) => f()).filter(Boolean).map(screenRect);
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
  /** a tap on the phone (a region of the screenshot: its name / label / RegExp) → the next screenshot */
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  /** row n (1–4) of the record form's check card, measured on its screenshot (rows 49 px apart from y = 568) */
  const CARD_ROW = (n) => ({ x: 26, y: 568 + (n - 1) * 49, w: 366, h: 46 });
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  async function airplane(on) {
    Phone.airplane(on);
    await Keycap.show([on ? '機内モード ON' : '機内モード OFF'], 600);
  }
  const RUN = [
    'Launching lib\\main.dart on sdk gphone64 x86 64 in debug mode...',
    `Running Gradle task 'assembleDebug'...                            <span class="tdim">46.8s</span>`,
    '<span class="tg">√</span> Built build\\app\\outputs\\flutter-apk\\app-debug.apk',
    'Installing build\\app\\outputs\\flutter-apk\\app-debug.apk...         <span class="tdim">2,104ms</span>',
    'Syncing files to device sdk gphone64 x86 64...                     <span class="tdim">118ms</span>',
    '',
    'Flutter run key commands.',
    'r Hot reload. 🔥🔥🔥',
    'R Hot restart.',
    'h List all available interactive commands.',
    'd Detach (terminate "flutter run" but leave application running).',
    'c Clear the screen',
    'q Quit (terminate the application on the device).',
    '',
    'A Dart VM Service on sdk gphone64 x86 64 is available at: <span class="mb-url">http://127.0.0.1:52418/Xk3pR8vQw1Y=/</span>',
  ];

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('のらしごと帳：圃場ごとに作業を記録する農作業日誌アプリ（自主開発・Flutter）');
    await hover(Code.lineEl(2), 1100, { ax: 0.35 });
    const ck = Code.findLine(/^## 防除の前のチェック/);
    if (ck >= 0) { await hover(Code.lineEl(ck + 1), 700, { ax: 0.3 }); Issue.ok(linesRect(ck + 1, ck + 4, 1180), '使用回数・成分の総使用回数・希釈倍数・収穫前日数'); await hold(2200); Issue.hide(); }
    const of = Code.findLine(/^## オフライン/);
    if (of >= 0) { await hover(Code.lineEl(of + 1), 700, { ax: 0.3 }); Issue.ok(linesRect(of + 1, of + 2, 1180), '端末の SQLite（Drift）に保存'); await hold(1800); Issue.hide(); }
    Caption.set('データは Drift（SQLite）：圃場・作付け・作業の記録を端末に保存');
    await Code.openFile('lib/data/db.dart', { top: 0 });
    const tw = Code.findLine(/^class WorkRecords/);
    if (tw >= 0) { await Code.reveal(tw + 10, 600); await hover(Code.lineEl(tw + 4), 800, { ax: 0.4 }); Issue.ok(linesRect(tw, tw + 10, 1180), '作業の記録（作業日・農薬・希釈倍数・収穫量）'); await hold(1800); Issue.hide(); }
    const ao = Code.findLine(/^  AppDb\.open\(\)/);
    if (ao >= 0) { await Code.reveal(ao + 6, 600); await hover(Code.lineEl(ao + 3), 800, { ax: 0.5 }); Issue.ok(linesRect(ao - 1, ao + 4, 1180), 'Web 版は sqlite3.wasm（電波がなくても保存）'); await hold(1800); Issue.hide(); }
    Caption.set('農薬のマスター：名前・有効成分・使用基準はすべて架空（動画用のサンプル）');
    await Code.openFile('lib/domain/pesticides.dart', { top: 0 });
    const pa = Code.findLine(/^const pesticides/);
    if (pa >= 0) { await Code.reveal(pa + 6, 500); await hover(Code.lineEl(pa + 1), 900, { ax: 0.45 }); Issue.ok(linesRect(pa + 1, pa + 6, 1180), 'サンプル乳剤A・水和剤B・フロアブルC'); await hold(2000); Issue.hide(); }
    const il = Code.findLine(/^const ingredientLimits/);
    if (il >= 0) { await hover(Code.lineEl(il), 800, { ax: 0.5 }); Issue.ok(linesRect(il - 1, il, 1180), '成分ごとの総使用回数の上限'); await hold(1800); Issue.hide(); }
    Caption.set('画面と Drift のデータベースはできている。今日は保存の前のチェック（checkSpray）の中身から');
    await Code.openFile(P.check, { top: 0 });
    const t = Code.findLine(/UnimplementedError/);
    await Code.reveal(t, 500);
    Issue.show(linesRect(t - 8, t, 1000), 'checkSpray：これから');
    await hold(1500);
    Issue.hide();
  });

  /* 2 — the core: the spray check */
  scene('check', async () => {
    Caption.step(2);
    skip('07:34');
    Caption.set('本剤の使用回数・有効成分の総使用回数・希釈倍数・収穫前日数をひとつずつ確かめる');
    const t = Code.findLine(/UnimplementedError/);
    await Code.selectLines(t, t);
    await Code.type(K.codeScript(BODY, JA), { kps: 19 });
    await Code.save();
    check(P.check, A.checkBug, 'check-body');
  });

  /* 3 — the unit tests: two mistakes */
  scene('tests', async () => {
    Caption.step(3);
    skip('07:41');
    Caption.set('単体テスト：東の畑 1 のキャベツ（A を 2 回・B を 2 回）にもう一度 A をまく');
    await collapse('docs');
    await Code.newFile(P.test);
    await Code.type(K.codeScript([...TEST_HEAD, '', ''], JA), { kps: 17 });
    await Code.paste(TEST_REST);
    await Code.save({ noStatus: true });
    check(P.test, A.test, 'test');
    const ti = Code.findLine(/test\('成分X の総使用回数/);
    if (ti >= 0) { await Code.reveal(ti + 3, 500); Issue.ok(linesRect(ti, ti + 4, 1180), '成分X：A 2 回 + B 2 回 → 5 回目は NG'); await hold(1800); Issue.hide(); }
    const hi = Code.findLine(/test\('収穫前日数/);
    if (hi >= 0) { await Code.reveal(hi + 6, 500); Issue.ok(linesRect(hi, hi + 6, 1180), '収穫3日前まで：1/22 散布 → 1/25 から'); await hold(1800); Issue.hide(); }
    await Code.panel(true, { tall: true });
    await Term.run('flutter test', out(O.tests.t1), { gap: 26 });
    Caption.issue('成分の総使用回数', 'A と B に同じ成分X：合わせて 5 回目なのに「3 回目」で OK になる');
    await termScroll(/成分X の総使用回数.*\[E\]/, 800, 0);
    Issue.show(termRect(/^\s+Expected: '5回目/, /^\s+Actual: '3回目/), '5 回目のはずが 3 回目');
    await hold(2200);
    Issue.hide();
    Caption.issue('収穫前日数', '1/22 にまいて 1/24 に収穫できてしまう（両端を数えて 1 日多い）');
    await termScroll(/収穫前日数.*\[E\]/, 700, 0);
    Issue.show(termRect(/収穫前日数.*\[E\]/, /^\s+Actual: <true>/), '1/24 が OK になる');
    await hold(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('成分ごとの回数は、その成分を含む農薬（B にも成分X）をすべて数える');
    await Code.openFile(P.check);
    const ii = Code.findLine(/\/\/ 有効成分ごとの総使用回数$/);
    await Code.selectLines(ii, ii + 2);
    await Code.type(K.codeScript(ING, JA), { kps: 20 });
    Caption.set('「収穫 n 日前まで」は散布した日から n 日たてば収穫できる：差の日数のまま比べる');
    const di = Code.findLine(/\/\/ 収穫前日数/);
    await Code.selectLines(di, di + 2);
    await Code.type(K.codeScript(DAYS, JA), { kps: 20 });
    await Code.save();
    check(P.check, A.check, 'check-fix');
    skip('07:47');
    await Term.run('flutter test', out(O.tests.t2), { gap: 30 });
    Caption.fixed('4 件すべて成功：成分X は 5 回目で NG、1/24 は NG・1/25 から OK');
    Issue.ok(termRect(/All tests passed!/), 'All tests passed!');
    await hold(1600);
    Issue.hide();
  });

  /* 4 — the record form and its widget test */
  scene('form', async () => {
    Caption.step(4);
    skip('07:52');
    Caption.set('記録の画面（RecordForm）：防除はチェックがすべて OK のときだけ保存できる');
    await Code.openFile('lib/screens/record_screen.dart', { top: 0 });
    const cg = Code.findLine(/List<CheckItem> get checks/);
    if (cg >= 0) { await Code.reveal(cg + 7, 600); await hover(Code.lineEl(cg + 4), 800, { ax: 0.4 }); Issue.ok(linesRect(cg + 1, cg + 5, 1180), '入力のたびに checkSpray'); await hold(1800); Issue.hide(); }
    const cs = Code.findLine(/bool get canSave/);
    if (cs >= 0) { await Code.reveal(cs + 4, 400); Issue.ok(linesRect(cs, cs + 4, 1180), 'ひとつでも NG なら保存できない'); await hold(1800); Issue.hide(); }
    const ch = Code.findLine(/よく使う倍率は手袋のままでも/);
    if (ch >= 0) { await Code.reveal(ch + 6, 400); await hover(Code.lineEl(ch + 3), 700, { ax: 0.5 }); Issue.ok(linesRect(ch, ch + 4, 1180), 'よく使う倍率はタップで入る（1000〜3000 倍）'); await hold(1600); Issue.hide(); }
    Caption.set('ウィジェットのテスト：画面に乳剤A を選んで 1000 倍 → 保存ボタンが押せない');
    await Code.newFile(P.formTest);
    await Code.paste(A.formTest);
    await Code.save({ noStatus: true });
    check(P.formTest, A.formTest, 'form-test');
    const wt = Code.findLine(/testWidgets\('サンプル乳剤A/);
    if (wt >= 0) { await Code.reveal(wt + 7, 400); Issue.ok(linesRect(wt, wt + 7, 1180), 'タップ・入力して画面を確かめる'); await hold(1800); Issue.hide(); }
    skip('07:56');
    await Term.run('flutter test', out(O.tests.t3), { gap: 30 });
    Issue.ok(termRect(/All tests passed!/), '6 件成功');
    await hold(1400);
    Issue.hide();
  });

  /* 5 — the app on the phone: the work date is the day before */
  scene('run', async () => {
    Caption.step(5);
    skip('08:02');
    Caption.set('Android エミュレーターで動かす（flutter run）');
    await TermTabs.add({ id: 'run', name: 'flutter run', cwd: ROOT });
    await Term.run('flutter run -d emulator-5554', RUN.slice(0, 1), { kps: 16, noPrompt: true });
    TermTabs.busy('run', true);
    Win.open('emu');
    Phone.splash({ bg: '#ffffff', img: 'assets/splash.svg', size: 150 });
    await Term.out(RUN.slice(1, 3), { gap: 1400 });
    await Term.out(RUN.slice(3), { gap: 60 });
    await Phone.show('home');
    Phone.splash(false);
    skip('08:04');
    Caption.set('圃場の一覧（今シーズンの作付け）。東の畑 1 のキャベツを開く');
    await hover(PE(/^東の畑 1/), 900);
    await tap(/^東の畑 1/, 'field', { anim: 'push' });
    Issue.ok(RU([PE(/^10\/24（土）/), PE(/^9\/26（土）/)], 4), 'これまでの防除：A 2 回・B 2 回（どちらも成分X）');
    await hold(1800);
    Issue.hide();
    await hover(PE('作業を記録'), 700);
    await tap('作業を記録', 'form-bug', { anim: 'push' });
    Caption.issue('作業日が前の日', 'いまは 11/8（日）の朝 8 時なのに、作業日が 11/7（土）になる');
    Issue.show(R(PE('day'), 6), '11/7（土）？');
    await hold(2600);
    Issue.hide();
    Caption.set('Day.today() は端末の時刻を UTC にしてから日付にしていた：朝 9 時前は UTC ではまだ前の日');
    await Win.switchTo('code');
    await Code.openFile('lib/screens/record_screen.dart', { top: 0 });
    const tdy = Code.findLine(/today: Day\.today\(\),/);
    if (tdy >= 0) { await Code.reveal(tdy + 4, 500); await hover(Code.lineEl(tdy), 700, { ax: 0.4 }); Issue.show(linesRect(tdy, tdy, 1000), '作業日の初期値は Day.today()'); await hold(1400); Issue.hide(); }
    await Code.openFile(P.day, { top: 0 });
    const td = Code.findLine(/static Day today\(\)/);
    await Code.reveal(td + 4, 500);
    Issue.show(linesRect(td - 1, td, 1000), '.toUtc() → 8:04 は 前の日の 23:04');
    await hold(2400);
    Issue.hide();
    skip('08:10');
    Caption.set('先にテスト：朝 7:40 の「今日」は 11/8');
    await TermTabs.show('sh');
    await Code.newFile(P.dayTest);
    await Code.type(K.codeScript([...DAY_TEST, ''], JA), { kps: 17 });
    await Code.save({ noStatus: true });
    check(P.dayTest, A.dayTest, 'day-test');
    await Term.run('flutter test', out(O.tests.t4), { gap: 30 });
    await termScroll(/「今日」.*\[E\]/, 700, 0);
    Issue.show(termRect(/^\s+Expected: Day:/, /^\s+Actual: Day:/), '2026-11-07（前の日）');
    await hold(2000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('作業日は畑の暦日：UTC にせず、端末の日付のまま');
    await Code.openFile(P.day);
    const t2 = Code.findLine(/\/\/\/ 今日/);
    await Code.selectLines(t2, t2 + 1);
    await Code.type(K.codeScript(TODAY, JA), { kps: 20 });
    await Code.save();
    check(P.day, A.day, 'day-fix');
    await Term.run('flutter test', out(O.tests.t5), { gap: 30 });
    Issue.ok(termRect(/All tests passed!/), '7 件成功');
    await hold(1400);
    Issue.hide();
    skip('08:16');
    Caption.set('アプリをホットリスタート（R）');
    await TermTabs.show('run');
    await Keycap.show(['R'], 500);
    await Term.out(['Performing hot restart...', 'Restarted application in <span class="tdim">1,482ms</span>.'], { gap: 500 });
    Win.front('emu');
    await Phone.show('home2', { anim: 'fade' });
    await wait(400);
    await tap(/^東の畑 1/, 'field2', { anim: 'push' });
    await tap('作業を記録', 'form', { anim: 'push' });
    Caption.fixed('作業日は 11/8（日）');
    Issue.ok(R(PE('day'), 6), '11/8（日）');
    await hold(1600);
    Issue.hide();
  });

  /* 6 — the spray check in the app; saving with no signal */
  scene('spray', async () => {
    Caption.step(6);
    skip('08:21');
    Caption.set('防除を記録：サンプル乳剤A を 1000 倍でまきたい');
    await tap(/^サンプル乳剤A/, 'form-a');
    await hover(PE('希釈倍数'), 600);
    await tap('1000倍', 'form-a-n');
    await wait(500);
    Caption.set('チェックの結果：保存できない（理由が 2 つ）');
    // the check card is one semantics node (its whole text): its rows are boxes on the screenshot (CSS px of the screen)
    Issue.show(R(PE(CARD_ROW(2))), '成分X：5 回目（4 回以内）');
    await hold(2200);
    Issue.show(R(PE(CARD_ROW(4))), '収穫予定 11/14 まで 6 日（7 日前まで）');
    await hold(2200);
    Issue.hide();
    skip('08:25');
    Caption.set('成分の違うサンプルフロアブルC（収穫前日まで）に変える');
    await tap(/^サンプルフロアブルC/, 'form-c');
    Issue.show(R(PE(CARD_ROW(3))), '1000 倍は濃すぎる（2000〜4000 倍）');
    await hold(1800);
    Issue.hide();
    Caption.set('ラベルの範囲（2000〜4000 倍）の 2000 倍にする');
    await tap('2000倍', 'form-c-n');
    Caption.fixed('すべて OK：成分Z は 1 回目・2000 倍・収穫予定まで 6 日（前日まで）');
    Issue.ok(R(PE(/^使用基準を満たしています.+/s), 4), '使用基準を満たしています');
    await hold(1800);
    Issue.hide();
    skip('08:28');
    Caption.set('畑では電波が弱い：機内モードのまま保存してみる');
    await airplane(true);
    await tap('保存', 'saved', { anim: 'pop', after: 500 });
    Caption.fixed('電波がなくても保存できた（端末の SQLite：Drift）');
    Issue.ok(R(PE(/^11\/8（日）/), 4), '11/8（日） 防除 サンプルフロアブルC・2000倍');
    await hold(2000);
    Issue.hide();
    await tap(/^戻る/, 'home-offline', { anim: 'pop' });
    Issue.ok(R(PE(/^東の畑 1/), 4), '最後の作業 11/8・防除 5 回（機内モードのまま）');
    await hold(1600);
    Issue.hide();
  });

  /* 7 — reopened: still there; the harvest chart; analyze, tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('08:32');
    Caption.set('電波が戻ってからアプリを開き直す：記録は端末に残っている');
    await airplane(false);
    Phone.splash({ bg: '#ffffff', img: 'assets/splash.svg', size: 150 });
    await wait(900);
    await Phone.show('home-again');
    Phone.splash(false);
    Issue.ok(R(PE(/^東の畑 1/), 4), '最後の作業 11/8・防除 5 回');
    await hold(1800);
    Issue.hide();
    Caption.set('収穫のタブ：圃場ごとの今シーズンの収穫量（fl_chart）');
    await tap('収穫', 'harvest', { anim: 'fade' });
    await hover(PE(/^南の畑/), 900);
    await wait(600);
    Caption.set('グラフは fl_chart の BarChart。収穫の記録を圃場ごとに SQL で合計（Drift の watch で更新）');
    await Win.switchTo('code');
    await Code.openFile('lib/screens/harvest_screen.dart', { top: 0 });
    const bc = Code.findLine(/child: BarChart\(BarChartData\(/);
    if (bc >= 0) { await Code.reveal(bc + 5, 600); await hover(Code.lineEl(bc), 700, { ax: 0.4 }); Issue.ok(linesRect(bc, bc + 3, 1100), 'fl_chart の BarChart'); await hold(1600); Issue.hide(); }
    await Code.openFile('lib/data/db.dart');
    const wh = Code.findLine(/watchHarvest\(\) => customSelect/);
    if (wh >= 0) { await Code.reveal(wh + 6, 600); await hover(Code.lineEl(wh + 1), 700, { ax: 0.5 }); Issue.ok(linesRect(wh, wh + 5, 1180), '収穫の記録を圃場ごとに SUM'); await hold(1600); Issue.hide(); }
    skip('08:40');
    Caption.set('最後に静的解析とテストをもう一度実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('flutter analyze', out(O.analyze), { gap: 40 });
    await Term.run('flutter test', out(O.tests.t6), { gap: 26 });
    await Term.run('git status --short', git(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, git(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1500);
    Issue.hide();
    await Term.run('git log --oneline', git(O.git.log), { kps: 16, gap: 60 });
    await hold(800);
    Caption.allDone();
    Caption.set('のらしごと帳：成分ごとの総使用回数・収穫前日数・朝の作業日・電波がなくても記録');
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['.dart_tool', 'dir', 0], ['.idea', 'dir', 0], ['android', 'dir', 0], ['build', 'dir', 0],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['lib', 'dir', 1], ['lib/data', 'dir', 1], ['lib/data/db.dart'], ['lib/data/db.g.dart'], ['lib/data/seed.dart'],
    ['lib/domain', 'dir', 1], ['lib/domain/day.dart'], ['lib/domain/pesticides.dart'], ['lib/domain/spray_check.dart'],
    ['lib/screens', 'dir', 1], ['lib/screens/field_screen.dart'], ['lib/screens/harvest_screen.dart'], ['lib/screens/home_screen.dart'], ['lib/screens/record_screen.dart'],
    ['lib/main.dart'], ['lib/providers.dart'],
    ['test', 'dir', 1],
    ['web', 'dir', 0], ['web/icons', 'dir', 0], ['web/drift_worker.js'], ['web/favicon.png'], ['web/index.html'], ['web/manifest.json'], ['web/sqlite3.wasm'],
    ['.gitignore'], ['.metadata'], ['analysis_options.yaml'], ['norashigoto.iml'], ['pubspec.lock'], ['pubspec.yaml'], ['README.md'],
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
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, touch: true });
      await Phone.preload(Object.keys(APP.pages));
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
