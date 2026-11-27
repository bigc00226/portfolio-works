/*
 * Timeline: スコア帳 — a baseball scorebook app (self-developed, for youth and amateur teams; the teams and players are
 * fictional: uniform numbers and surnames only). A slice of the work on 2026-11-14: the runners (a walk moves only forced
 * runners) → batting stats: 打数 counted a sacrifice fly (3 tests fail) → fixed → pitching: 投球回 "2.1" + "1.2" summed as
 * decimals (3.3 instead of 4) → counted in outs → the app (the Capacitor / React web build at the Pixel 8's size and
 * density): a game entered play by play → the batter who reached on an error got an RBI → fixed (Vite's hot update
 * replays the saved inputs) → the game comes back from IndexedDB after a reload, pitching stats, the CSV → tests, commit.
 * Real: the code (movie-work/app-baseball-score/scorebook), every test run, Vite's output, git, the exported CSV, the
 * app's screens (DOM + CSS of the running web build: js/app-snapshot.js) — tools/snapshots/app-baseball-score/capture.mjs.
 * Reconstructed: the emulator frame and Android's parts (Capacitor's native shells were not built). See
 * docs/videos/app-baseball-score.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term } = K;
  const { Phone, TermTabs } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\scorebook';
  const hold = (ms) => wait(ms + 2200);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '押し出される走者だけ進む': { r: 'oshidasarerusoushadakesusumu', segs: ['押し出される', '走者', 'だけ', '進む'] },
    '出塁率の分母は': { r: 'shutsuruiritsunobunboha', segs: ['出塁率の', '分母は'] },
    '打数': { r: 'dasuu', segs: ['打数'] },
    '＋': { r: '+', segs: ['＋'] },
    '四球': { r: 'shikyuu', segs: ['四球'] },
    '死球': { r: 'shikyuu', segs: ['死球'] },
    '犠飛（犠打は入れない）': { r: 'gihi(gidahairenai)', segs: ['犠飛', '（', '犠打は', '入れない', '）'] },
    '＝': { r: '=', segs: ['＝'] },
    '打席': { r: 'daseki', segs: ['打席'] },
    '−': { r: '-', segs: ['−'] },
    '犠打': { r: 'gida', segs: ['犠打'] },
    '犠飛': { r: 'gihi', segs: ['犠飛'] },
    '犠飛は打数に入れない': { r: 'gihihadasuniirenai', segs: ['犠飛は', '打数に', '入れない'] },
    '投球回': { r: 'toukyuukai', segs: ['投球回'] },
    'アウト': { r: 'auto', segs: ['アウト'] },
    '÷': { r: 'waru', segs: ['÷'] },
    'なので、×': { r: 'nanode,kakeru', segs: ['なので、', '×'] },
    'をまとめて計算する': { r: 'womatometekeisansuru', segs: ['を', 'まとめて', '計算する'] },
    '四球：満塁なら押し出しで': { r: 'shikyuu:manruinaraoshidashide', segs: ['四球', '：', '満塁なら', '押し出しで'] },
    '点': { r: 'ten', segs: ['点'] },
    '回': { r: 'kai', segs: ['回'] },
    '回（アウト': { r: 'kai(auto', segs: ['回', '（', 'アウト'] },
    '）': { r: ')', segs: ['）'] },
    '投球回の書き方が違います：': { r: 'toukyuukainokakikatagachigaimasu:', segs: ['投球回の', '書き方が', '違います', '：'] },
    '失策で入った得点には打点をつけない': { r: 'shissakudehaittatokutennihadatenwotsukenai', segs: ['失策で', '入った', '得点には', '打点を', 'つけない'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'gihiwodasuukaranozoku/', segs: ['犠飛を', '打数から', '除く', '・'] },
    { r: 'toukyuukaiwo', segs: ['投球回を'] }, { direct: ' 1/3 ' }, { r: 'kaidekazoeru/', segs: ['回で', '数える', '・'] },
    { r: 'shissakunotokutennidatenwotsukenai', segs: ['失策の', '得点に', '打点を', 'つけない'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const specParts = (text, from, last) => {
    const L = lines(text);
    const i = L.findIndex((l) => l.startsWith(from));
    let j = i;
    while (!L[j].startsWith(last)) j++;
    return { head: L.slice(0, i).join('\n') + '\n', typed: L.slice(i, j + 1), rest: '\n' + L.slice(j + 1).join('\n') };
  };
  const BB_BODY = between(A.bases, '      // 押し出される走者だけ進む', '      break;');
  const RATES_BODY = between(A.batting, '  const avg = l.h / l.ab;', '  return { avg, obp');
  const AB_FIX = between(A.batting, '  // 打数 ＝ 打席', '  const ab = pa');
  const PT_BUG = between(A.pitchingBug, '  const ip = lines.reduce', '  return { outs: Math.round');
  const PT_FIX = between(A.pitching, '  const outs = lines.reduce', '  return { outs, h');
  const OUTS_OF = A.pitching.slice(A.pitching.indexOf('/** 投球回の書き方'), A.pitching.indexOf('/** アウトの数 → '));
  const RBI_FIX = between(A.bases, '  // 失策で入った得点には', '  const rbi = result');
  const E_TEST = between(A.basesTest, "  it('失策で入った得点", '  });');
  const BAT_SPEC = specParts(A.battingTest, "  it('犠飛は打数に入れない'", '  });');
  const BB_SPEC = specParts(A.basesTestNoE, "  it('四球：満塁なら押し出しで 1 点'", '  });');
  const PIT_SPEC = specParts(A.pitchingTest, "  it('2.1 回 ＋ 1.2 回 ＝ 4 回", '  });');
  const OUTS_HEAD = OUTS_OF.slice(0, OUTS_OF.indexOf('\n  const m = ') + 1);
  const OUTS_BODY = OUTS_OF.slice(OUTS_HEAD.length).replace(/\n+$/, '').split('\n').concat(['', '']);

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    const tail = (s) => s.replace(/ (\d+ms)$/, ' <span class="tdim">$1</span>');
    if (/^\s*✓ /.test(l)) return tail(e.replace('✓', '<span class="tg">✓</span>'));
    if (/^\s*× /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*→ /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*FAIL /.test(l)) return e.replace('FAIL', '<span class="tr">FAIL</span>');
    if (/^AssertionError/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^(- Expected|Expected:)|^- \d/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^(\+ Received|Received:)|^\+ \d/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s+❯ /.test(l)) return `<span class="tc">${e}</span>`;
    if (/^\s+\|\s+\^/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^⎯/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*(Test Files|Tests)\s/.test(l)) return e.replace(/(\d+ failed)/, '<span class="tr">$1</span>').replace(/(\d+ passed)/, '<span class="tg">$1</span>');
    if (/^ RUN /.test(l)) return e.replace('RUN', '<span class="tc">RUN</span>').replace(/(C:\/\S+)$/, '<span class="tdim">$1</span>');
    if (/^> /.test(l)) return `<span class="tdim">${e}</span>`;
    if (/VITE v/.test(l)) return e.replace(/(VITE v[\d.]+)/, '<span class="tg"><b>$1</b></span>').replace(/(ready in .*)$/, '<span class="tdim">$1</span>');
    if (/➜/.test(l)) return e.replace(/(http:\/\/\S+)/, '<span class="tc">$1</span>').replace('➜', '<span class="tg">➜</span>');
    if (/\[vite\]/.test(l)) return e.replace(/^(\S+ \S+)/, '<span class="tdim">$1</span>').replace('[vite]', '<span class="tc">[vite]</span>').replace('hmr update', '<span class="tg">hmr update</span>');
    return e;
  };
  const out = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const dev = (phase) => O.dev.filter((l) => l.phase === phase).map((l) => colour(l.line));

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
    await wait(o.after != null ? o.after : 420);
  }
  const PE = (what) => () => Phone.find(what);
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 16 });
  }
  async function typeOver(re, newLines, n = 0, o = {}) {
    const i = Code.findLine(re);
    await Code.reveal(i + n, 500);
    await Code.selectLines(i, i + n);
    await Code.type(K.codeScript(newLines, JA), { kps: o.kps || 13 });
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.tsx$/.test(path)) $('#vsLang').textContent = 'TypeScript JSX'; return r; };
  /** a row of the stats table on the phone (by uniform number) */
  const row = (no) => PE(`css:tr[data-no="${no}"]`);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('スコア帳：ベンチのスマホで打席の結果を入れると、走者・得点・打点と成績が自動で出る（自主開発）');
    await hover(Code.lineEl(2), 1000, { ax: 0.35 });
    const rn = Code.findLine(/^- 四球・死球：押し出される/);
    if (rn >= 0) { await hover(Code.lineEl(rn), 700, { ax: 0.3 }); Issue.ok(linesRect(rn - 1, rn + 3, 1180), '走者の進み方（標準）'); await hold(1800); Issue.hide(); }
    const ab = Code.findLine(/^- 打数 ＝/);
    if (ab >= 0) { await hover(Code.lineEl(ab), 700, { ax: 0.3 }); Issue.ok(linesRect(ab, ab + 2, 1180), '打数に犠打・犠飛は入れない／出塁率は犠飛を入れる'); await hold(2000); Issue.hide(); }
    const rbi = Code.findLine(/失策で入った得点には打点をつけない/);
    if (rbi >= 0) { await hover(Code.lineEl(rbi), 700, { ax: 0.4 }); Issue.ok(linesRect(rbi, rbi, 1180), '打点：失策の得点にはつけない'); await hold(1700); Issue.hide(); }
    const ip = Code.findLine(/「4\.2」は 4 回 2\/3/);
    if (ip >= 0) { await hover(Code.lineEl(ip), 700, { ax: 0.4 }); Issue.ok(linesRect(ip, ip + 1, 1180), '投球回 4.2 ＝ 4 回 2/3'); await hold(1800); Issue.hide(); }
    Caption.set('画面と IndexedDB の保存はできている。今日は走者・成績の計算から');
    await collapse('docs');
    await Code.openFile(P.bases, { top: 0 });
    const sw = Code.findLine(/switch \(result\)/);
    if (sw >= 0) { await hover(Code.lineEl(sw + 6), 900, { ax: 0.4 }); Issue.ok(linesRect(sw + 1, sw + 12, 1000), '本塁打・三塁打・二塁打…はできている'); await hold(1500); Issue.hide(); }
  });

  /* 2 — the runners: a walk moves only forced runners */
  scene('runners', async () => {
    Caption.step(2);
    skip('18:48');
    Caption.set('四球・死球：押し出される走者だけ進む（一塁が空いていれば二塁走者はそのまま）');
    await typeOver(/TODO: 四死球/, BB_BODY, 0, { kps: 13 });
    await Code.save();
    check(P.bases, A.basesBug, 'bases-bb');
    skip('18:52');
    Caption.set('テスト（Vitest）：単打で三塁走者が生還・満塁の押し出し・二塁走者だけの四球・犠飛・3 アウト目');
    await Code.newFile(P.basesTest);
    await Code.paste(BB_SPEC.head);
    await Code.type(K.codeScript(BB_SPEC.typed, JA), { kps: 14 });
    await Code.paste(BB_SPEC.rest, { flash: false });
    await Code.save({ noStatus: true });
    check(P.basesTest, A.basesTestNoE, 'bases-test');
    const w = Code.findLine(/四球：二塁走者だけなら進まない/);
    if (w >= 0) { await Code.reveal(w + 4, 400); await hover(Code.lineEl(w + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(w - 5, w + 3, 1100), '押し出し・押し出されない四球'); await hold(1600); Issue.hide(); }
    await Code.panel(true, { tall: true });
    skip('18:55');
    await Term.run('npm test', out(O.tests.t1), { gap: 22 });
    Caption.fixed('5 件成功：走者の進み方は仕様どおり');
    Issue.ok(termRect(/^\s*Tests\s+5 passed/), 'Tests 5 passed');
    await hold(1300);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 3 — batting: 打数 counted a sacrifice fly */
  scene('batting', async () => {
    Caption.step(3);
    skip('18:58');
    Caption.set('打撃成績：打数・安打・塁打・四死球・犠打飛・打点（昨日書いた battingLine）から率を出す');
    await Code.openFile(P.batting, { top: 0 });
    const bl = Code.findLine(/export function battingLine/);
    if (bl >= 0) { await hover(Code.lineEl(bl + 8), 900, { ax: 0.4 }); Issue.ok(linesRect(bl + 3, bl + 14, 1000), '打席の結果から数える（昨日）'); await hold(1500); Issue.hide(); }
    Caption.set('打率 ＝ 安打 ÷ 打数、出塁率 ＝（安打＋四死球）÷（打数＋四死球＋犠飛）、長打率、OPS');
    await typeOver(/TODO: rates/, RATES_BODY);
    await Code.save();
    check(P.batting, A.battingBug, 'rates');
    skip('19:02');
    Caption.set('テスト：上野（#8）は 単打・三振・犠飛・二塁打 → 4 打席 3 打数 2 安打');
    await Code.newFile(P.battingTest);
    await Code.paste(BAT_SPEC.head);
    await Code.type(K.codeScript(BAT_SPEC.typed, JA), { kps: 14 });
    await Code.paste(BAT_SPEC.rest, { flash: false });
    await Code.save({ noStatus: true });
    check(P.battingTest, A.battingTest, 'batting-test');
    const ob = Code.findLine(/出塁率の分母には犠飛を入れる/);
    if (ob >= 0) { await Code.reveal(ob + 4, 400); await hover(Code.lineEl(ob + 2), 800, { ax: 0.5 }); Issue.ok(linesRect(ob, ob + 3, 1100), '出塁率 (2 ＋ 0 ＋ 0) ÷ (3 ＋ 0 ＋ 0 ＋ 1) ＝ .500'); await hold(1600); Issue.hide(); }
    skip('19:05');
    await Term.run('npm test', out(O.tests.t2), { gap: 14 });
    Caption.issue('犠飛が打数に', '上野の打数が 4（3 のはず）。出塁率 .400・長打率 .750 もずれる');
    await termScroll(/^ × .*犠飛は打数に入れない/, 800, 1);
    Issue.show(termRect(/^ × .*犠飛は打数に入れない/, /^\s+→ expected '\.750'/), '3 件失敗：打数 4・出塁率 .400・長打率 .750');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：昨日の打数の式に犠飛がない。犠飛を打数に入れたうえ、出塁率の分母でも数えていた');
    await Code.openFile(P.batting);
    const ab = Code.findLine(/^\s+const ab = pa - bb - hbp - sh;/);
    await Code.reveal(ab - 3, 400);
    await Code.reveal(ab + 2, 300);
    Issue.show(linesRect(ab - 1, ab, 1000), '打席 − 四球 − 死球 − 犠打（犠飛がない）');
    await hold(1900);
    Issue.hide();
    await typeOver(/\/\/ 打数 ＝ 打席/, AB_FIX, 1);
    await Code.save();
    check(P.batting, A.batting, 'ab-fix');
    skip('19:08');
    await Term.run('npm test', out(O.tests.t3), { gap: 14 });
    Caption.fixed('9 件成功：上野は 3 打数 2 安打（.667）・出塁率 .500・OPS 1.500');
    Issue.ok(termRect(/^\s*Tests\s+9 passed/), 'Tests 9 passed');
    await hold(1500);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 4 — pitching: "2.1" is 2⅓ */
  scene('pitching', async () => {
    Caption.step(4);
    skip('19:12');
    Caption.set('投手成績：紙のスコアブックの投球回（4.2 ＝ 4 回 2/3）から通算の防御率・WHIP');
    await Code.openFile(P.pitching, { top: 0 });
    await typeOver(/TODO: pitchingTotal/, PT_BUG);
    await Code.save();
    check(P.pitching, A.pitchingBug, 'pitching-bug');
    skip('19:17');
    Caption.set('テスト：田村 2.1 回 ＋ 1.2 回 ＝ 4 回（アウト 12）→ 防御率 2.25・WHIP 1.75');
    await Code.newFile(P.pitchingTest);
    await Code.paste(PIT_SPEC.head);
    await Code.type(K.codeScript(PIT_SPEC.typed, JA), { kps: 14 });
    await Code.paste(PIT_SPEC.rest, { flash: false });
    await Code.save({ noStatus: true });
    check(P.pitchingTest, A.pitchingTest, 'pitching-test');
    const sum = Code.findLine(/2\.1 回 ＋ 1\.2 回 ＝ 4 回/);
    if (sum >= 0) { await hover(Code.lineEl(sum + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(sum - 2, sum + 3, 1100), "line('2.1') ＋ line('1.2')"); await hold(1500); Issue.hide(); }
    skip('19:19');
    await Term.run('npm test', out(O.tests.t4), { gap: 12 });
    Caption.issue('投球回の計算', '2.1 ＋ 1.2 を小数で足して 3.3 回に。防御率 2.73・WHIP 2.12 になった');
    await termScroll(/^ × .*2\.1 回 ＋ 1\.2 回/, 800, 0);
    Issue.show(termRect(/^ × .*2\.1 回 ＋ 1\.2 回/, /^\s+→ expected '2\.12'/), 'アウト 10・防御率 2.73・WHIP 2.12');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('「2.1」の .1 は 1/3 回。投球回はアウトの数（整数）にしてから足す');
    await Code.openFile(P.pitching);
    const pf = Code.findLine(/parseFloat\(l\.ip\)/);
    Issue.show(linesRect(pf, pf, 1000), 'parseFloat("2.1") ＝ 2.1（2 回 1/3 ではない）');
    await hold(1800);
    Issue.hide();
    const imp = Code.findLine(/^import type \{ PitchingLine \}/);
    await Code.clickAt(imp + 2, 0);
    await Code.paste(OUTS_HEAD);
    await Code.type(K.codeScript(OUTS_BODY, JA), { kps: 15 });
    const oo = Code.findLine(/export function outsOf/);
    await hover(Code.lineEl(oo + 1), 800, { ax: 0.45 });
    Issue.ok(linesRect(oo - 1, oo + 4, 1100), 'outsOf("4.2") ＝ 4 × 3 ＋ 2 ＝ 14 アウト');
    await hold(1600);
    Issue.hide();
    Caption.set('通算はアウトの数で足し、防御率 ＝ 自責点 × 9 × 3 ÷ アウト、WHIP ＝（与四球＋被安打）× 3 ÷ アウト');
    await typeOver(/const ip = lines\.reduce/, PT_FIX, PT_BUG.length - 1);
    await Code.save();
    check(P.pitching, A.pitching, 'pitching-fix');
    skip('19:24');
    await Term.run('npm test', out(O.tests.t5), { gap: 10 });
    Caption.fixed('13 件成功：2.1 回 ＋ 1.2 回 ＝ 4 回、防御率 2.25・WHIP 1.75');
    Issue.ok(termRect(/^\s*Tests\s+13 passed/), 'Tests 13 passed');
    await hold(1500);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 5 — the app: a game entered play by play */
  scene('app', async () => {
    Caption.step(5);
    skip('19:26');
    Caption.set('画面：保存するのは打席の入力だけ。走者・得点・打点は replay で毎回計算し直す');
    await collapse('src/core');
    await Code.openFile('src/App.tsx', { top: 0 });
    const le = Code.findLine(/loadGame\(\)\.then/);
    if (le >= 0) { await hover(Code.lineEl(le), 800, { ax: 0.4 }); Issue.ok(linesRect(le - 2, le + 2, 1000), '端末（IndexedDB）の入力から再開'); await hold(1500); Issue.hide(); }
    const rp = Code.findLine(/replay\(game\.lineup, game\.inputs\)/);
    if (rp >= 0) { await hover(Code.lineEl(rp), 800, { ax: 0.5 }); Issue.ok(linesRect(rp - 1, rp, 1100), 'replay(打順, 入力) → 走者・得点・打点'); await hold(1700); Issue.hide(); }
    skip('19:28');
    Caption.set('アプリを起動（Vite）。画面は Web ビルド（Capacitor のプラグインは Web の実装）をスマホの大きさで');
    await TermTabs.add({ id: 'dev', name: 'vite', cwd: ROOT });
    await Term.run('npm run dev', dev('dev'), { gap: 80, noPrompt: true });
    TermTabs.busy('dev', true);
    Issue.ok(termLast(/Local:/), 'http://localhost:4792/');
    await hold(800);
    Issue.hide();
    Win.open('emu');
    await Phone.show('g0', { anim: 'fade' });
    skip('19:31');
    Caption.set('先週の練習試合（紙のスコアブック）を入力：1 回は 青木 単打・石田 犠打・上野 三塁打…');
    await hover(PE('css:.batter'), 900);
    await tap('単打', 'g1');
    await tap('犠打', 'g2');
    Issue.ok(R(PE('css:.diamond'), 2), '犠打：一塁走者（#6）が二塁へ');
    await hold(900);
    Issue.hide();
    await tap('三塁打', 'g3');
    Issue.ok(R(PE('css:.log li'), 2), '#6 生還（上野 打点 1）');
    await hold(1100);
    Issue.hide();
    await tap('犠飛', 'g4');
    Issue.ok(R(PE('css:.log li'), 2), '犠飛：#8 生還（大野 打点 1）');
    await hold(1100);
    Issue.hide();
    await tap('三振', 'g5', { after: 600 });
    Caption.set('3 アウトで 2 回へ（1 回は 2 点）。2 回：木村 二塁打・小松 ゴロ・坂本 犠打で三塁へ');
    Issue.ok(R(PE('css:.board'), 2), '1 回 2 点');
    await hold(1000);
    Issue.hide();
    skip('19:36');
    await tap('二塁打', 'g6');
    await tap('ゴロ', 'g7');
    await tap('犠打', 'g8');
    Issue.ok(R(PE('css:.diamond'), 2), '2 アウト・三塁に #9');
    await hold(1000);
    Issue.hide();
    Caption.set('田村の打球を遊撃手が失策、三塁走者（#9）が生還。続いて 青木 四球・石田 フライで 3 アウト');
    await tap('失策', 'g9', { after: 700 });
    await hover(PE('css:.log li'), 1200);
    await tap('四球', 'g10');
    await tap('フライ', 'g11', { after: 600 });
    await hover(PE('css:.board'), 900);
  });

  /* 6 — the RBI on an error */
  scene('error', async () => {
    Caption.step(6);
    skip('19:40');
    Caption.set('打撃成績を確かめる');
    await tap('打撃成績', 'stats-bug', { anim: 'fade' });
    await hover(row(1), 900);
    Caption.issue('失策の打点', '失策で入った点に打点がついている（田村 打点 1）');
    Issue.show(R(row(1), 2), '#1 田村 打点 1（0 のはず）');
    await hold(2300);
    Issue.hide();
    Caption.set('原因：生還した人数をそのまま打点にしていた。失策で入った得点は打点にならない');
    await Win.switchTo('code');
    await Code.openFile(P.bases, { top: 0 });
    const r = Code.findLine(/const rbi = scored\.length;/);
    await Code.reveal(r, 500);
    Issue.show(linesRect(r, r, 1000), 'rbi ＝ 生還した人数（失策でも）');
    await hold(1800);
    Issue.hide();
    await typeOver(/const rbi = scored\.length;/, RBI_FIX);
    await Code.save();
    check(P.bases, A.bases, 'rbi-fix');
    skip('19:44');
    await TermTabs.out('dev', dev('fix-rbi'), { gap: 60 });
    Issue.ok(termLast(/hmr update/), 'ホットアップデート');
    await hold(900);
    Issue.hide();
    await Phone.show('stats-fixed', { anim: 'fade' });
    Win.front('emu');
    Caption.fixed('保存した入力から計算し直すので、記録はそのままで田村の打点は 0 に');
    Issue.ok(R(row(1), 2), '#1 田村 打点 0');
    await hold(1800);
    Issue.ok(R(row(8), 2), '#8 上野 三塁打で打点 1');
    await hold(1300);
    Issue.hide();
    Caption.set('テストにも追加：失策で三塁走者が生還 → 得点 1・打点 0');
    await Code.openFile(P.basesTest);
    const blank = Code.findLine(/^\}\);/) - 1;
    await Code.reveal(blank, 400);
    await Code.clickAt(blank, 0);
    await Code.type(K.codeScript(E_TEST, JA, { after: '' }), { kps: 16 });
    await Code.save();
    check(P.basesTest, A.basesTest, 'e-test');
    await TermTabs.show('sh');
    skip('19:45');
    await Term.run('npm test', out(O.tests.t6), { gap: 8 });
    Issue.ok(termRect(/^\s*Tests\s+14 passed/), 'Tests 14 passed');
    await hold(1200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 7 — saved on the device; pitching; the CSV */
  scene('saved', async () => {
    Caption.step(7);
    skip('19:47');
    Caption.set('アプリを開き直す：入力は端末の IndexedDB にあり、3 回・上野の打席から続けられる');
    await Phone.show('restored', { anim: 'fade' });
    Win.front('emu');
    Issue.ok(R(PE('css:.batter'), 3), '3 番 #8 上野（きょう：三塁打）');
    await hold(1500);
    Issue.ok(R(PE('css:.board'), 2), '1 回 2 点・2 回 1 点');
    await hold(1000);
    Issue.hide();
    Caption.set('保存：試合ごとに入力の配列を IndexedDB（idb）へ。電波のないグラウンドでも使える');
    await Win.switchTo('code');
    await Code.openFile('src/data/db.ts', { top: 0 });
    const sg = Code.findLine(/export async function saveGame/);
    if (sg >= 0) { await Code.reveal(sg + 2, 400); await hover(Code.lineEl(sg + 1), 800, { ax: 0.4 }); Issue.ok(linesRect(sg, sg + 2, 1000), "put('games', 試合)"); await hold(1400); Issue.hide(); }
    Caption.set('投手成績：投球回は 1/3 回の単位で足す（田村 4.2 ＋ 2.1 ＋ 5 ＝ 12 回）');
    await tap('投手成績', 'pitching', { anim: 'fade' });
    Issue.ok(R(PE('css:section[data-no="1"] .nums'), 3), '防御率 3.00・WHIP 1.50');
    await hold(1600);
    Issue.ok(R(PE('css:section[data-no="10"] header'), 3), '中川 7 2/3 回');
    await hold(1300);
    Issue.hide();
    skip('19:49');
    Caption.set('成績を CSV で共有：端末に保存して共有シート（Web ではダウンロード）');
    await tap('打撃成績', 'stats', { anim: 'fade' });
    await tap('成績を CSV で共有', 'stats-shared', { after: 500 });
    Issue.ok(R(PE('css:[data-testid="share-note"]'), 3), 'boxscore-2026-11-14.csv');
    await hold(1300);
    Issue.hide();
    await Win.switchTo('code');
    await Code.openFile('src/data/share.ts', { top: 0 });
    const nf = Code.findLine(/Capacitor\.isNativePlatform\(\)/);
    if (nf >= 0) { await Code.reveal(nf - 3, 400); await Code.reveal(nf + 5, 300); await hover(Code.lineEl(nf), 800, { ax: 0.4 }); Issue.ok(linesRect(nf - 1, nf + 3, 1100), 'Filesystem に保存 → 端末は Share、Web はダウンロード'); await hold(1800); Issue.hide(); }
    await Term.run('Get-Content ..\\boxscore-2026-11-14.csv', out(O.csv), { kps: 16, gap: 40 });
    Issue.ok(termRect(/^1,6,青木/, /^9,1,田村/), '打順・背番号・打数・打率・出塁率・長打率・OPS');
    await hold(1600);
    Issue.hide();
  });

  /* 8 — tests, commit */
  scene('done', async () => {
    Caption.step(8);
    skip('19:52');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Term.run('npm test', out(O.tests.t7), { gap: 8 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1300);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(600);
    Caption.allDone();
    Caption.set('スコア帳：犠飛は打数に入れない・投球回は 1/3 回・失策の得点に打点はつけない');
    await hover(PE('css:[data-testid="share-note"]'), 1400);
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['public', 'dir', 0],
    ['src', 'dir', 1], ['src/core', 'dir', 1], ['src/core/bases.ts'], ['src/core/batting.ts'], ['src/core/game.ts'], ['src/core/pitching.ts'], ['src/core/types.ts'],
    ['src/data', 'dir', 0], ['src/data/db.ts'], ['src/data/seed.ts'], ['src/data/share.ts'],
    ['src/screens', 'dir', 0], ['src/screens/GameScreen.tsx'], ['src/screens/PitchingScreen.tsx'], ['src/screens/StatsScreen.tsx'],
    ['src/App.tsx'], ['src/index.css'], ['src/main.tsx'],
    ['.gitignore'], ['capacitor.config.ts'], ['index.html'], ['package.json'], ['tsconfig.json'], ['vite.config.ts'],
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
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#1d6b45', light: true }, nav: { bg: '#ffffff', light: false } });
      await Phone.preload(Object.keys(APP.pages));
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
