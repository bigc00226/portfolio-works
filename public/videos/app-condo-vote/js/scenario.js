/*
 * Timeline: くみあいノート — a condominium owners' association app (self-developed, for associations and their management
 * companies; サンプルレジデンスみほん台, its units, owners and every number are fictional). A slice of the work on the
 * morning of 2026-11-15: the tally of the general meeting (attendance and "yes" counted by owners — heads — and by voting
 * rights = floor area; ordinary resolution: each a majority of those present; special resolution: quorum, then each 3/4
 * of those present, under the amended 区分所有法 31 / 39) → its unit tests found two mistakes (a special resolution checked
 * by the voting rights only; the voting rights rounded per unit to 1/10000, so they add up to 9,999 and exactly 3/4 was
 * rejected) → fixed → the server (shelf + SQLite) and two phones: the co-owners of 302 both voted and the tally counted
 * the unit twice (the special resolution turned "passed") → test → one ballot per owner, only the registered voter
 * (区分所有法 40 条) → the second co-owner is refused, the tally is right again → the guest room booked → analyze, commit.
 * Real: the code (movie-work/app-condo-vote/kumiai-note), every dart test / flutter analyze run, the server's log, git, and
 * the app's screens: screenshots of one web build of the Flutter app, tapped for real in phone-sized pages of headless
 * Chrome (and the board's PC page) against the running server (js/app-snapshot.js, tools/snapshots/app-condo-vote/capture.mjs
 * → tools/mobile/capture-image.js). Reconstructed: `flutter run` on the two emulators, the emulators and Android's parts.
 * See docs/videos/app-condo-vote.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0   ?regions=1 (outline the tap regions)
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const { Phone, TermTabs, Snap } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\kumiai-note';
  const hold = (ms) => wait(ms + 2700);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let PhB = null, Board = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '書面・委任状・電子で行使した人も出席に数える（39条2項・3項）': [{ r: 'shomen/ininjou/denshidekoushishitahitomo', segs: ['書面', '・', '委任状', '・', '電子で', '行使した', '人も'] },
      { r: 'shussekinikazoeru(39jou2kou/3kou)', segs: ['出席に', '数える', '（', '39', '条', '2', '項', '・', '3', '項', '）'] }],
    '議決権：専有面積そのもの（割合にして四捨五入すると、足しても100％にならない）': [{ r: 'giketsuken:sennyuumensekisonomono(', segs: ['議決権', '：', '専有', '面積', 'そのもの', '（'] },
      { r: 'wariainishiteshishagonyuusuruto,', segs: ['割合に', 'して', '四捨五入', 'すると', '、'] }, { r: 'tashitemo100%ninaranai)', segs: ['足しても', '100', '％', 'に', 'ならない', '）'] }],
    '共有の住戸は、届け出た議決権行使者の1人だけ（区分所有法40条）': [{ r: 'kyouyuunojuukoha,', segs: ['共有の', '住戸は', '、'] },
      { r: 'todokedetagiketsukenkoushishano1nindake', segs: ['届け出た', '議決権', '行使者の', '1', '人', 'だけ'] }, { r: '(kubunshoyuuhou40jou)', segs: ['（', '区分', '所有法', '40', '条', '）'] }],
    '号室の議決権は、届け出た議決権行使者が行使します（区分所有法40条）': [{ r: 'goushitsunogiketsukenha,', segs: ['号室の', '議決権は', '、'] },
      { r: 'todokedetagiketsukenkoushishagakoushishimasu', segs: ['届け出た', '議決権', '行使者が', '行使', 'します'] }, { r: '(kubunshoyuuhou40jou)', segs: ['（', '区分', '所有法', '40', '条', '）'] }],
    '集計に使う票：区分所有者ごとに、受け付けた最後の1票': [{ r: 'shuukeinitsukauhyou:', segs: ['集計に', '使う', '票', '：'] },
      { r: 'kubunshoyuushagotoni,uketsuketasaigono1pyou', segs: ['区分', '所有者', 'ごとに', '、', '受け付けた', '最後の', '1', '票'] }],
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'soukainoshuukei(', segs: ['総会の', '集計', '（'] }, { r: 'kubunshoyuushatogiketsukennoryouhou/', segs: ['区分', '所有者と', '議決権の', '両方', '・'] },
    { r: 'mensekihasonomama)', segs: ['面積は', 'そのまま', '）'] }, { r: 'tokyouyuunojuukono1pyou', segs: ['と', '共有の', '住戸の', '1', '票'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const BODY = between(A.tally, '  final total = Count(', '  return AgendaResult(');
  const PASSED = between(A.tallyBug, '  bool get passed', '  };');
  const RIGHTS = between(A.building, '  /// 議決権：専有面積そのもの', '  int rightsOf');
  const COOWNER = between(A.ballots, '  // 共有の住戸は', '  }');
  const LATEST = between(A.ballots, '/// 集計に使う票', '/// 集計に使う票');
  const KEY = between(A.ballots, '    final prev = latest', '    if (prev == null');
  const COOWNER_TEST = A.ballotsTest.slice(A.ballotsTest.indexOf("  test('共有の住戸は"), A.ballotsTest.indexOf("  test('同じ区分所有者"));

  /* ------------------------------------------------------------------ terminal output (real; a terminal redraws dart test's progress line in place) */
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
    if (/^\s+(package:|test[\\/]|dart:)/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^No issues found!/.test(l)) return `<span class="tg">${e}</span>`;
    return e;
  };
  const out = (t) => tty(t).map(colour);
  const git = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(esc);
  /** the server's log of one phase of the capture (its own lines only) */
  const srv = (phase) => O.server.filter((l) => l.phase === phase && /^(くみあいノート|サンプル|受け付けた|\[)/.test(l.line)).map((l) => {
    const e = esc(l.line);
    if (/受け付けない/.test(l.line)) return e.replace(/^(\[[\d:]+\])(.*?)( → 受け付けない.*)$/, '<span class="tdim">$1</span>$2<span class="tr">$3</span>');
    return e.replace(/^(\[[\d:]+\])/, '<span class="tdim">$1</span>').replace(/(http:\/\/localhost:\d+)/, '<span class="mb-url">$1</span>');
  });
  /** the clock at least at the time of the server's log line of that phase */
  const atLog = (phase) => { const l = O.server.find((x) => x.phase === phase && /^\[\d\d:\d\d/.test(x.line)); if (l) skip(l.line.slice(1, 6)); };

  /* ------------------------------------------------------------------ helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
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
  /** a tap on a phone (a region of the screenshot: its name / label / RegExp) → the next screenshot */
  async function tapOn(ph, app, what, next, o = {}) {
    await ph.tap(what, o);
    Win.front(app);
    if (next) await ph.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  /** the terminal tab's folder after a `cd` (its prompt) */
  const cd = (id, dir) => { const t = TermTabs.get(id); if (t) t.cwd = dir; if (TermTabs.cur && TermTabs.cur.id === id) Term.prompt = `PS ${dir}> `; };
  const tapA = (what, next, o) => tapOn(Phone, 'emu', what, next, o);
  const tapB = (what, next, o) => tapOn(PhB, 'emu2', what, next, o);
  const PE = (what) => () => Phone.find(what);
  const PB = (what) => () => PhB.find(what);
  const BE = (what, o) => () => Board.find(what, o);
  /** the second row of the board's table (第2号議案), CSS px of its page */
  const ROW2 = { x: 28, y: 342, w: 1004, h: 58 };
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  /** the three 賛成 of the vote screen, one tap each (each state is the app's own render) */
  async function voteYes(tap, prefix) {
    for (const [i, name] of [[1, '賛成'], [2, '賛成#2'], [3, '賛成#3']]) await tap(name, prefix + i, { after: 260 });
  }
  const RUN = (dev, built, ms) => [
    `Launching lib\\main.dart on sdk gphone64 x86 64 in debug mode...`,
    `Running Gradle task 'assembleDebug'...                            <span class="tdim">${built}</span>`,
    '<span class="tg">√</span> Built build\\app\\outputs\\flutter-apk\\app-debug.apk',
    `Installing build\\app\\outputs\\flutter-apk\\app-debug.apk...         <span class="tdim">${ms}</span>`,
    `Syncing files to device sdk gphone64 x86 64...                     <span class="tdim">124ms</span>`,
    '',
    'Flutter run key commands.',
    'r Hot reload. 🔥🔥🔥',
    'R Hot restart.',
    'h List all available interactive commands.',
    '',
    `A Dart VM Service on sdk gphone64 x86 64 is available at: <span class="mb-url">http://127.0.0.1:${dev}/</span>`,
  ];
  const BOARD_URL = 'localhost:8080/?as=board';
  async function boardRefresh(next) {
    await clickUi(Board.find('更新'), { after: 120 });
    await Board.show(next, { anim: 'fade' });
    await wait(300);
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('くみあいノート：マンション管理組合のアプリ（自主開発・Flutter）');
    await hover(Code.lineEl(2), 1000, { ax: 0.35 });
    const s1 = Code.findLine(/^- 101〜103/);
    if (s1 >= 0) { Issue.ok(linesRect(s1, s1 + 1, 1180), '1 人で 3 住戸・2 人の共有'); await hold(1800); Issue.hide(); }
    const d = Code.findLine(/^## 決議/);
    if (d >= 0) {
      Caption.set('決議の要件は 2026 年 4 月施行の改正区分所有法：出席者の多数で決める');
      await hover(Code.lineEl(d + 1), 700, { ax: 0.4 });
      Issue.ok(linesRect(d + 1, d + 1, 1180), '普通決議：出席の各過半数（39 条）');
      await hold(1800);
      Issue.ok(linesRect(d + 2, d + 3, 1180), '特別決議：定足数＋出席の各 3/4（31 条）');
      await hold(2200);
      Issue.ok(linesRect(d + 4, d + 4, 1180), '書面・委任状・電子も出席');
      await hold(1600);
      Issue.hide();
    }
    Caption.set('住戸と区分所有者は CSV（面積は架空）。302 は 2 人の共有');
    await Code.openFile('server/data/units.csv', { top: 0 });
    const u1 = Code.findLine(/^101,/), u2 = Code.findLine(/^302,/);
    if (u1 >= 0) { await hover(Code.lineEl(u1), 600, { ax: 0.2 }); Issue.ok(linesRect(u1, u1 + 2, 600), '101〜103：同じ人（o01）'); await hold(1600); }
    if (u2 >= 0) { Issue.ok(linesRect(u2, u2, 600), '302：o12 と o13 の共有・行使者 o12'); await hold(1800); }
    Issue.hide();
    Caption.set('これまでに受け付けた票：議決権行使書・委任状・電子投票（架空）');
    await Code.openFile('server/data/ballots_received.csv', { top: 0 });
    const pp = Code.findLine(/^o01,paper/), px = Code.findLine(/^o04,proxy/);
    if (pp >= 0) { await hover(Code.lineEl(pp), 600, { ax: 0.3 }); Issue.ok(linesRect(pp, pp, 700), '101〜103 の人：議決権行使書（書面）'); await hold(1500); }
    if (px >= 0) { Issue.ok(linesRect(px, px, 700), '委任状：議長に一任（各議案に賛成）'); await hold(1700); }
    Issue.hide();
    Caption.set('頭数は区分所有者のまとまりで数える：共有者で 1 人、3 住戸でも 1 人');
    await Code.openFile(P.building, { top: 0 });
    const ok = Code.findLine(/String get ownerKey/);
    if (ok >= 0) { await hover(Code.lineEl(ok), 700, { ax: 0.5 }); Issue.ok(linesRect(ok - 1, ok, 1180), 'ownerKey：区分所有者のまとまり'); await hold(1800); Issue.hide(); }
    const to = Code.findLine(/int get totalOwners/);
    if (to >= 0) { await Code.reveal(to + 3, 500); Issue.ok(linesRect(to - 1, to, 1180), '区分所有者の数（頭数）'); await hold(1500); Issue.hide(); }
    Caption.set('今日は総会の集計（tally）の中身から');
    await Code.openFile(P.tally, { top: 0 });
    const t = Code.findLine(/TODO: 議案ごとの集計/);
    await Code.reveal(t, 500);
    Issue.show(linesRect(t - 2, t, 1000), 'tally：これから');
    await hold(1400);
    Issue.hide();
  });

  /* 2 — the core: the tally */
  scene('tally', async () => {
    Caption.step(2);
    skip('11:29');
    Caption.set('議案ごとに、出席と賛成を「区分所有者の数」と「議決権」の 2 つで数える');
    const t = Code.findLine(/TODO: 議案ごとの集計/);
    await Code.selectLines(t, t);
    await Code.type(K.codeScript(BODY, JA), { kps: 18 });
    const pr = Code.findLine(/^ {4}present\.owners \+= 1;/);
    if (pr >= 0) { Issue.ok(linesRect(pr - 3, pr + 1, 1180), '出席：頭数は 1・議決権はその人の住戸の面積の合計'); await hold(1800); Issue.hide(); }
    Caption.set('可決の判定：普通決議は各過半数、特別決議は定足数と 3/4（掛け算で比べる）');
    const p = Code.findLine(/TODO: 可決かどうか/);
    await Code.scrollX(0, 300);
    await Code.reveal(p, 500);
    await Code.selectLines(p, p);
    await Code.type(K.codeScript(PASSED, JA), { kps: 18 });
    await Code.save();
    check(P.tally, A.tallyBug, 'tally');
  });

  /* 3 — the unit tests: two mistakes */
  scene('tests', async () => {
    Caption.step(3);
    skip('11:36');
    Caption.set('単体テスト：101〜103 を持つ人（面積が大きい）と、ちょうど 3/4 の場合');
    await Code.newFile(P.tallyTest);
    await Code.paste(A.tallyTest);
    await Code.save({ noStatus: true });
    check(P.tallyTest, A.tallyTest, 'tally-test');
    const s3 = Code.findLine(/test\('特別決議：議決権が 3\/4 でも/);
    if (s3 >= 0) { await Code.reveal(s3 + 5, 500); Issue.ok(linesRect(s3, s3 + 4, 1180), 'o1 と o2 が賛成：議決権 76.9%・頭数 2/5'); await hold(1800); Issue.hide(); }
    const s4 = Code.findLine(/test\('特別決議：ちょうど 3\/4/);
    if (s4 >= 0) { await Code.reveal(s4 + 5, 500); Issue.ok(linesRect(s4 + 1, s4 + 1, 1180), 'A 75.01・B 75.01・C 74.98・D 75.00㎡'); await hold(1700); Issue.ok(linesRect(s4, s4 + 4, 1180), '225.00㎡ / 300.00㎡ = ちょうど 3/4'); await hold(1800); Issue.hide(); }
    await Code.panel(true, { tall: true });
    await Term.run('cd packages\\condo_core', [], { kps: 16 });
    cd('sh', ROOT + '\\packages\\condo_core');
    await Term.run('dart test', out(O.tests.t1), { gap: 24 });
    Caption.issue('特別決議', '頭数 2/5（40%）なのに可決：議決権しか見ていない');
    await termScroll(/区分所有者が 3\/4 に足りなければ否決 \[E\]/, 800, 0);
    Issue.show(termRect(/区分所有者が 3\/4 に足りなければ否決 \[E\]/, /^\s+Actual: <true>/), '否決のはずが可決');
    await hold(2200);
    Issue.hide();
    Caption.issue('議決権の合計', '面積を 1 万分率で住戸ごとに丸め、合計が 9,999 になる');
    await termScroll(/ちょうど 3\/4 は可決.*\[E\]/, 700, 0);
    Issue.show(termRect(/ちょうど 3\/4 は可決.*\[E\]/, /^\s+Actual: <9999>/), '30000 のはずが 9999');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('特別決議は区分所有者の数も 3/4 以上が要る');
    await Code.openFile(P.tally);
    const q = Code.findLine(/^ {6}quorum && yes\.rights/);
    await Code.reveal(q + 3, 400);
    await Code.clickAt(q, '      quorum && '.length);
    await Code.type([{ direct: 'yes.owners * 4 >= present.owners * 3 && ' }], { kps: 20 });
    await Code.save();
    check(P.tally, A.tally, 'tally-fix');
    Caption.set('議決権は面積をそのまま使う：割合にするのは表示のときだけ');
    await Code.openFile(P.building);
    const r = Code.findLine(/\/\/\/ 議決権：専有面積の割合/);
    await Code.reveal(r + 3, 400);
    Issue.show(linesRect(r, r + 1, 1180), '住戸ごとの四捨五入');
    await hold(1200);
    Issue.hide();
    await Code.selectLines(r, r + 1);
    await Code.type(K.codeScript(RIGHTS, JA), { kps: 20 });
    await Code.save();
    check(P.building, A.building, 'building-fix');
    skip('11:44');
    await Term.run('dart test', out(O.tests.t2), { gap: 26 });
    Caption.fixed('9 件すべて成功：頭数 2/5 は否決、ちょうど 3/4 は可決');
    Issue.ok(termRect(/All tests passed!/), 'All tests passed!');
    await hold(1500);
    Issue.hide();
  });

  /* 4 — the server and the app: 302's representative votes */
  scene('app', async () => {
    Caption.step(4);
    skip('11:52');
    Caption.set('サーバー（shelf）：電子投票は reject で確かめて、SQLite に追記するだけ');
    await Code.openFile('server/lib/api.dart', { top: 0 });
    const v = Code.findLine(/Future<Response> _vote/);
    if (v >= 0) { await Code.reveal(v + 16, 600); await hover(Code.lineEl(v + 8), 700, { ax: 0.4 }); Issue.ok(linesRect(v + 8, v + 13, 1180), '受け付けない理由があれば 403'); await hold(1800); Issue.hide(); }
    const tl = Code.findLine(/Response _tally/);
    if (tl >= 0) { await Code.reveal(tl + 4, 500); Issue.ok(linesRect(tl + 1, tl + 2, 1180), '集計：validBallots → tally'); await hold(1600); Issue.hide(); }
    Caption.set('票は SQLite に追記するだけ：どれを数えるかは validBallots が決める');
    await Code.openFile('server/lib/db.dart', { top: 0 });
    const ct = Code.findLine(/CREATE TABLE IF NOT EXISTS ballots/);
    if (ct >= 0) { await hover(Code.lineEl(ct), 600, { ax: 0.4 }); Issue.ok(linesRect(ct, ct + 7, 1180), '票の受付の記録（あとから確かめられる）'); await hold(1600); Issue.hide(); }
    Caption.set('アプリの投票の画面：議案ごとに賛成・反対・棄権（Riverpod・http）');
    await Code.openFile('app/lib/screens/vote_screen.dart', { top: 0 });
    const sb = Code.findLine(/child: SegmentedButton<Choice>\(/);
    if (sb >= 0) { await Code.reveal(sb + 6, 600); await hover(Code.lineEl(sb), 600, { ax: 0.4 }); Issue.ok(linesRect(sb, sb + 5, 1180), '賛成・反対・棄権'); await hold(1500); Issue.hide(); }
    const ae = Code.findLine(/\} on ApiError catch \(e\) \{/);
    if (ae >= 0) { await Code.reveal(ae + 5, 500); Issue.ok(linesRect(ae, ae + 5, 1180), 'サーバーが断った理由はダイアログで'); await hold(1600); Issue.hide(); }
    skip('11:58');
    await TermTabs.add({ id: 'server', name: 'dart', cwd: ROOT });
    await Term.run('cd server; dart run bin/server.dart', [], { kps: 16, noPrompt: true });
    cd('server', ROOT + '\\server');
    TermTabs.busy('server', true);
    await Term.out(srv('server1'), { gap: 300 });
    Caption.set('アプリを 2 台のエミュレーターで：302 号室の共有者の 2 人（o12 が議決権行使者）');
    await TermTabs.add({ id: 'run', name: 'flutter: o12', cwd: ROOT });
    await Term.run('cd app; flutter run -d emulator-5554', RUN(52418, '47.6s', '2,214ms').slice(0, 1), { kps: 16, noPrompt: true });
    cd('run', ROOT + '\\app');
    TermTabs.busy('run', true);
    Win.open('emu');
    Phone.splash({ bg: '#ffffff', img: 'assets/splash.svg', size: 140 });
    await Term.out(RUN(52418, '47.6s', '2,214ms').slice(1, 3), { gap: 1300 });
    await Term.out(RUN(52418, '47.6s', '2,214ms').slice(3), { gap: 50 });
    await Phone.show('a-home');
    Phone.splash(false);
    skip('12:04');
    Caption.set('ホーム：第12回 通常総会（11/29）の議決権を、事前にアプリで行使する');
    await hover(PE(/^第12回 通常総会/), 900);
    Issue.show(R(PE(/^第12回 通常総会/), 2), '未行使・締切は 11/28（土）17:00');
    await hold(1200);
    Issue.hide();
    await tapA('議決権を行使する', 'a-vote', { anim: 'push' });
    Issue.ok(R(PE(/^302号室・議決権/), 4), '議決権 65.35㎡（全体の 3.8%）');
    await hold(1500);
    Issue.hide();
    await voteYes(tapA, 'a-vote-');
    await hover(PE('この内容で行使する'), 500);
    atLog('a-vote');
    await tapA('この内容で行使する', 'a-done', { anim: 'push' });
    await TermTabs.show('server');
    await Term.out(srv('a-vote'), { gap: 200 });
    Caption.set('受け付けた：サーバーのログにも 302 号室（o12）の 1 票');
    Issue.ok(termRect(/票 302号室（o12）/), '302 号室：賛成・賛成・賛成');
    await hold(1600);
    Issue.hide();
    await tapA('ホームへ', 'a-home2', { anim: 'pop' });
    Caption.set('理事会・管理会社は PC のブラウザーで集計を見る（同じアプリの Web 版）');
    await Win.switchTo('browser');
    await Browser.typeUrl(BOARD_URL, { after: 100 });
    Browser.loading('board', true);
    await Board.show('board-a');
    Browser.nav('board', { title: APP.pages['board-a'].title, url: BOARD_URL, page: 'board', fav: 'app' });
    await wait(300);
    Browser.loading('board', false);
    await hover(BE(/^提出/), 800);
    Issue.ok(R(BE(/^提出/), 2), '19 人（電子 8・書面 6・委任状 5）');
    await hold(1400);
    Issue.ok(R(BE(ROW2), 2), '第2号（特別決議）：頭数 14/19 = 73.7% で否決');
    await hold(2200);
    Issue.hide();
  });

  /* 5 — the co-owned unit counted twice */
  scene('coowner', async () => {
    Caption.step(5);
    Caption.set('302 号室のもう 1 人の共有者（o13）も、自分のスマホから投票してみる');
    await Win.switchTo('code');
    await TermTabs.add({ id: 'run2', name: 'flutter: o13', cwd: ROOT });
    await Term.run('cd app; flutter run -d emulator-5556 --dart-define=AS=o13', RUN(52531, '21.9s', '1,987ms').slice(0, 1), { kps: 18, noPrompt: true });
    cd('run2', ROOT + '\\app');
    TermTabs.busy('run2', true);
    Win.open('emu2');
    PhB.splash({ bg: '#ffffff', img: 'assets/splash.svg', size: 140 });
    await Term.out(RUN(52531, '21.9s', '1,987ms').slice(1), { gap: 160 });
    await PhB.show('b-home');
    PhB.splash(false);
    await tapB('議決権を行使する', 'b-vote', { anim: 'push' });
    Issue.show(R(PB(/^302号室・議決権/), 4), 'o13 の画面にも 302 号室（共有）');
    await hold(1300);
    Issue.hide();
    await voteYes(tapB, 'b-vote-');
    atLog('b-vote');
    await tapB('この内容で行使する', 'b-done', { anim: 'push' });
    await TermTabs.show('server');
    await Term.out(srv('b-vote'), { gap: 200 });
    await hold(400);
    await Win.switchTo('browser');
    await boardRefresh('board-bug');
    Caption.issue('共有の住戸を 2 回', '302 号室を 2 人分に数え、第2号議案が「可決」になった');
    Issue.show(R(BE(ROW2), 2), '頭数 15/20 = 75.0% → 可決？');
    await hold(2400);
    Issue.show(R(BE(/^提出/), 2), '提出 20 人：未提出は 3 住戸なのに');
    await hold(1800);
    Issue.show(RU([BE(/^302号室/), BE(/^302号室/, { nth: 1 })], 4), '302 号室が 2 回');
    await hold(1800);
    Issue.hide();
    Caption.set('票を「1 人 1 票」で選んでいた：共有者の 2 人がそれぞれ 1 票');
    await Win.switchTo('code');
    await Code.openFile(P.ballots, { top: 0 });
    const k = Code.findLine(/latest\[x\.by\]/);
    await hover(Code.lineEl(k), 600, { ax: 0.5 });
    Issue.show(linesRect(k - 5, k + 1, 1180), 'x.by（行使した人）ごと');
    await hold(2000);
    const rj = Code.findLine(/if \(units\.isEmpty\) return/);
    if (rj >= 0) { Issue.show(linesRect(rj, rj + 1, 1180), '共有者の 2 人目も受け付けている'); await hold(1600); }
    Issue.hide();
    skip('12:09');
    Caption.set('先にテスト：共有の 302 は議決権行使者の 1 票だけ（区分所有法 40 条）');
    await Code.openFile(P.ballotsTest, { top: 0 });
    const at = Code.findLine(/test\('同じ区分所有者/);
    await Code.clickAt(at, 0);
    await Code.paste(COOWNER_TEST);
    await Code.save({ noStatus: true });
    check(P.ballotsTest, A.ballotsTest, 'ballots-test');
    await TermTabs.show('sh');
    await Term.run('dart test', out(O.tests.t3), { gap: 24 });
    await termScroll(/共有の住戸は議決権行使者の 1 票だけ.*\[E\]/, 700, 0);
    Issue.show(termRect(/共有の住戸は議決権行使者の 1 票だけ.*\[E\]/, /^\s+Actual: <null>/), 'o13 の票を受け付けてしまう');
    await hold(2000);
    Issue.hide();
    Term.render(null);
    Caption.set('アプリからの票は、共有なら届け出た議決権行使者だけ受け付ける');
    await Code.openFile(P.ballots);
    await typeBelow("  if (units.isEmpty) return '区分所有者が見つかりません';", COOWNER);
    Caption.set('集計に使うのは区分所有者ごとの最後の 1 票');
    const l = Code.findLine(/^\/\/\/ 集計に使う票/);
    await Code.scrollX(0, 300);
    await Code.selectLines(l, l);
    await Code.type(K.codeScript(LATEST, JA), { kps: 20 });
    const k2 = Code.findLine(/final prev = latest\[x\.by\]/);
    await Code.scrollX(0, 300);
    await Code.reveal(k2 + 2, 400);
    await Code.selectLines(k2, k2 + 1);
    await Code.type(K.codeScript(KEY, JA), { kps: 22 });
    await Code.save();
    check(P.ballots, A.ballots, 'ballots-fix');
    skip('12:13');
    await Term.run('dart test', out(O.tests.t4), { gap: 26 });
    Issue.ok(termRect(/All tests passed!/), '10 件成功');
    await hold(1300);
    Issue.hide();
    Caption.set('サーバーを起動し直す（票の記録は SQLite に残ったまま）');
    await TermTabs.show('server');
    await Keycap.show(['Ctrl', 'C'], 500);
    TermTabs.busy('server', false);
    skip('12:15');
    await Term.run('dart run bin/server.dart', [], { kps: 16, noPrompt: true });
    TermTabs.busy('server', true);
    await Term.out(srv('server2'), { gap: 300 });
    Caption.set('o13 がもう一度投票すると……');
    await PhB.show('b2-home', { anim: 'fade' });
    await tapB('議決権を行使する', APP.pages['b2-vote'] ? 'b2-vote' : 'b-vote', { anim: 'push' });
    await voteYes(tapB, 'b2-vote-');
    atLog('b-again');
    await tapB('この内容で行使する', 'b2-reject', { anim: 'fade' });
    await Term.out(srv('b-again'), { gap: 200 });
    Caption.fixed('共有者の 2 人目は受け付けない（区分所有法 40 条）');
    Issue.ok(R(PB(/^行使できませんでした/), 4), '302 号室は届け出た議決権行使者が行使');
    await hold(2000);
    Issue.hide();
    await tapB('OK', 'b2-after');
    await Win.switchTo('browser');
    await boardRefresh('board-fixed');
    Caption.fixed('302 号室は 1 回だけ：提出 19 人・第2号は頭数 73.7% で否決');
    Issue.ok(R(BE(ROW2), 2), '頭数 14/19 = 73.7%（あと 1 人の賛成で 3/4）');
    await hold(2400);
    Issue.hide();
  });

  /* 6 — the guest room; analyze, commit */
  scene('done', async () => {
    Caption.step(6);
    Caption.set('ゲストルームの予約：選べない日はサーバーと同じ checkBooking で決める');
    await Code.openFile('app/lib/screens/guest_room_screen.dart', { top: 0 });
    const cb = Code.findLine(/final ok = checkBooking\(/);
    if (cb >= 0) { await Code.reveal(cb + 8, 600); await hover(Code.lineEl(cb), 600, { ax: 0.5 }); Issue.ok(linesRect(cb, cb, 1180), 'condo_core の checkBooking（サーバーと同じ）'); await hold(1600); Issue.hide(); }
    await tapA(/^ゲストルームの予約/, 'a-room', { anim: 'push' });
    await hover(PE('night-21'), 700);
    Issue.show(R(PE('night-21'), 2), '予約済み');
    await hold(1200);
    Issue.hide();
    await tapA('night-22', 'a-room-22');
    atLog('guest-room');
    await tapA('予約する', 'a-room-done');
    await Win.switchTo('code');
    await Term.out(srv('guest-room'), { gap: 200 });
    Issue.ok(R(PE('night-22'), 2), '11/22（日）予約');
    await hold(1500);
    Issue.hide();
    skip('12:22');
    Caption.set('最後に静的解析をして、コミット');
    await TermTabs.show('sh');
    await Term.run('cd ..\\..\\app; flutter analyze', out(O.analyze), { gap: 40 });
    cd('sh', ROOT + '\\app');
    await Term.run('cd ..; git status --short', git(O.git.status), { kps: 16, gap: 50 });
    cd('sh', ROOT);
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, git(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1500);
    Issue.hide();
    await Term.run('git log --oneline', git(O.git.log), { kps: 16, gap: 60 });
    await hold(600);
    Caption.allDone();
    Caption.set('くみあいノート：頭数と議決権・面積はそのまま・共有の住戸は 1 票');
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 0], ['app/android', 'dir', 0], ['app/lib', 'dir', 1], ['app/lib/board', 'dir', 0], ['app/lib/board/tally_page.dart'],
    ['app/lib/screens', 'dir', 0], ['app/lib/screens/guest_room_screen.dart'], ['app/lib/screens/home_screen.dart'], ['app/lib/screens/vote_screen.dart'],
    ['app/lib/api.dart'], ['app/lib/format.dart'], ['app/lib/main.dart'], ['app/lib/providers.dart'],
    ['app/web', 'dir', 0], ['app/analysis_options.yaml'], ['app/pubspec.yaml'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['packages', 'dir', 1], ['packages/condo_core', 'dir', 1], ['packages/condo_core/lib', 'dir', 1], ['packages/condo_core/lib/src', 'dir', 1],
    ['packages/condo_core/lib/src/ballots.dart'], ['packages/condo_core/lib/src/booking.dart'], ['packages/condo_core/lib/src/building.dart'],
    ['packages/condo_core/lib/src/meeting.dart'], ['packages/condo_core/lib/src/tally.dart'], ['packages/condo_core/lib/condo_core.dart'],
    ['packages/condo_core/test', 'dir', 1], ['packages/condo_core/test/ballots_test.dart'], ['packages/condo_core/test/booking_test.dart'], ['packages/condo_core/pubspec.yaml'],
    ['server', 'dir', 0], ['server/bin', 'dir', 1], ['server/bin/server.dart'], ['server/data', 'dir', 1], ['server/data/ballots_received.csv'], ['server/data/bookings.csv'],
    ['server/data/meeting.json'], ['server/data/units.csv'], ['server/lib', 'dir', 1], ['server/lib/api.dart'], ['server/lib/data.dart'], ['server/lib/db.dart'], ['server/pubspec.yaml'],
    ['.gitignore'], ['README.md'],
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
      // two emulators side by side: 302's registered voter o12 (right), the other co-owner o13 (left); VS Code / Chrome dock left
      document.documentElement.style.setProperty('--mb-w', '840px');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.8, touch: true });
      PhB = Object.create(Phone);
      PhB.mount({ app: 'emu2', skin: 'android', title: 'Android Emulator - Pixel_8_API_35_2:5556', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.8, touch: true });
      Phone.win.style.width = '420px';
      PhB.win.style.width = '420px';
      PhB.win.style.right = '420px';
      await Phone.preload(Object.keys(APP.pages).filter((k) => k.startsWith('a-')));
      await PhB.preload(Object.keys(APP.pages).filter((k) => k.startsWith('b')).filter((k) => !k.startsWith('board')));
      // the board's page (the same app's web build) in Chrome
      Board = new Snap(APP, $('#boardPage'), { cls: 'mb-sf' });
      await Board.preload(Object.keys(APP.pages).filter((k) => k.startsWith('board')));
      Browser.FAV.app = '<img class="br-fav img" src="assets/favicon.webp" alt="">';
      Browser.addTab({ id: 'board', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('board');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
