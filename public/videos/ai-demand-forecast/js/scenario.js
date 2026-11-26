/*
 * Timeline: prep-forecast（自主開発）— the plan memo and the fictional data (POS daily item counts of a fictional diner,
 * weather, events) → calendar / data / the baseline (same weekday, 2–5 weeks back) / MAPE / the rolling-origin backtest
 * → MAPE is NaN on every item (closed days: 0 ÷ 0) (⚠) → WAPE, closed days not predicted → baseline 21.4% (✓)
 * → features + ridge regression → the model 15.3% → a test for leakage fails: the same-weekday lags [0, 7, 14, 21] and
 * the 4-week mean include the target day (⚠) → only data 14+ days old → 16.8% (✓, the real score) → the worst days are
 * holidays (⚠) → @holiday-jp/holiday_jp, holidays like Sundays → 15.3% (✓) → prep quantities (safety margin from the
 * backtest) and orders → the 14-day forecast → the dashboard (npm start, localhost:3310): 11/14, 11/15 (rain, market),
 * 11/23 (勤労感謝の日), safety 90% → git.
 * All of it really ran on this PC: the code (js/src.js), the outputs of every stage (recorded), the dashboard
 * (js/app-snapshot.js, the real app). Reconstructed: Windows, VS Code, Chrome around them. Shop and data are fictional.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, W11 = window.Win11, DF = window.DF, WP = window.WP;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const SRC = window.DF_SRC;
  const F = SRC.files, OUT = SRC.out, V1 = SRC.v1, V2 = SRC.v2;
  const DATA = DF.data;
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const nl = (s) => String(s || '').replace(/\n$/, '');
  const check = (path, want, tag) => { if (Code.text(path) !== nl(want)) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '。休みの日は予測しない': { r: '.yasuminohihayosokushinai', segs: ['。', '休みの', '日は', '予測', 'しない'] },
    '週間先まで予測するので、数量は': { r: 'shuukannsakimadeyosokusurunode,suuryouha', segs: ['週間', '先まで', '予測', 'するので', '、', '数量は'] },
    'の': { r: 'no', segs: ['の'] },
    '日前までのデータだけを使う': { r: 'nichimaemadenode-tadakewotsukau', segs: ['日前まで', 'の', 'データ', 'だけを', '使う'] },
    'λ': { r: 'ramuda', segs: ['λ'] },
    'β': { r: 'be-ta', segs: ['β'] },
    '祝日': { r: 'shukujitsu', segs: ['祝日'] },
    '祝日の前日': { r: 'shukujitsunozennjitsu', segs: ['祝日の', '前日'] },
    '祝日は日曜と同じに扱い、祝日と祝日の前日も特徴量に': { r: 'shukujitsuhanichiyoutoonajiniatsukai,shukujitsutoshukujitsunozennjitsumotokuchouryouni', segs: ['祝日は', '日曜と', '同じに', '扱い', '、', '祝日と', '祝日の', '前日も', '特徴量に'] },
    '需要予測（リッジ回帰・祝日・バックテスト）と仕込み量のダッシュボード': { r: 'juyouyosoku(rijjikaiki/shukujitsu/bakkutesuto)toshikomiryounodasshubo-do', segs: ['需要予測', '（', 'リッジ回帰', '・', '祝日', '・', 'バックテスト', '）', 'と', '仕込み量の', 'ダッシュボード'] },
  };
  const script = (lines, after) => K.codeScript(lines, JA, { unit: '  ', after });

  /* ------------------------------------------------ the editor */
  const sortKey = (p, dir) => p.split('/').map((s, i, a) => ((i < a.length - 1 || dir) ? '0' : '1') + s.toLowerCase()).join('/');
  function addDirs(dirs, open = true) {
    for (const d of dirs) if (!Code.tree.some((n) => n.path === d)) Code.tree.push({ path: d, dir: true, open });
    Code.tree.sort((a, b) => sortKey(a.path, a.dir).localeCompare(sortKey(b.path, b.dir)));
    Code.renderTree();
  }
  /** files written by a command (not typed): in the explorer, untracked */
  function addFiles(paths, status = 'U') {
    for (const p of paths) { if (!Code.files[p]) Code.addFile(p, F[p] || ''); if (status) Code.status[p] = status; }
    Code.tree.sort((a, b) => sortKey(a.path, a.dir).localeCompare(sortKey(b.path, b.dir)));
    Code.renderTree();
    Code.gitBadge();
  }
  const fold = (paths) => { Code.tree.forEach((n) => { if (n.dir && paths.includes(n.path)) n.open = false; }); Code.renderTree(); };
  const openAt = async (path, o) => { if (Code.files[path]) Code.files[path].lastLeft = 0; await Code.openFile(path, o); };
  /**
   * a new file: explorer → name → its text, pasted; o.type: [[from, to], …] markers of line ranges typed instead
   * (from: a line containing it, to: the first line from there containing it — both typed)
   */
  async function newFile(path, text, o = {}) {
    await Code.newFile(path);
    const A = nl(text).split('\n');
    const ranges = (o.type || []).map(([a, b]) => { const i = A.findIndex((l) => l.includes(a)); const j = b ? A.findIndex((l, k) => k >= i && l.includes(b)) : i; return [i, j]; });
    let at = 0;
    for (const [i, j] of ranges) {
      if (i < 0 || j < 0) throw new Error('newFile ' + path + ': typed range not found');
      if (i > at) await Code.paste((at ? '\n' : '') + A.slice(at, i).join('\n'), { after: 200 });
      await Code.type(script(A.slice(i, j + 1), i ? A[i - 1] : null), { kps: o.kps || 32 });
      at = j + 1;
    }
    if (at < A.length) await Code.paste((at ? '\n' : '') + A.slice(at).join('\n'), { flash: !at, after: o.after != null ? o.after : 260 });
    await Code.save({ status: 'U' });
    check(path, text, path);
    return path;
  }
  /** the whole file replaced (Ctrl+A, Ctrl+V) */
  async function replaceAll(path, text) {
    const n = Code.files[path].lines.length;
    await Code.reveal(0, 300);
    await Keycap.show(['Ctrl', 'A'], 500);
    Code.msel = { a: 0, b: n - 1 };
    Code.ins = null;
    Code.render();
    await wait(350);
    await Code.paste(nl(text), { after: 300 });
    Code.setCaret(0, 0);
    await Code.reveal(0, 400);
    await Code.save();
    check(path, text, path + ' (replaced)');
  }

  /* ------------------------------------------------ frames */
  const SR = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); if (!r.width) return null; return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const linesRect = (a, b, w = 1150) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** part of an image (fractions of its box) */
  const imgPart = (el, x0, y0, x1, y1) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left + r.width * x0, top: r.top + r.height * y0, width: r.width * (x1 - x0), height: r.height * (y1 - y0) }; };
  const say = (text, ms) => { Caption.set(text); return readHold(ms != null ? ms : Math.min(5400, Math.max(1900, text.length * 64))); };
  const hold = async (rect, label, ms = 2600, issue = false) => { if (issue) Issue.show(rect, label); else Issue.ok(rect, label); await readHold(ms); Issue.hide(); };
  /** frames lines `a`…`b` (texts in them) of a file in the editor */
  async function frameLines(path, a, b, label, o = {}) {
    const t = Code.text(path);
    const i = lineOf(t, a, o.from || 0);
    const j = b ? lineOf(t, b, i) : i;
    if (i < 0 || j < 0) { console.warn('[demo] frameLines: not found', a, b); return; }
    await Code.reveal(Math.round((i + j) / 2), 500);
    const rc = linesRect(i, j, o.w || 1150);
    if (o.issue) Issue.show(rc, label); else Issue.ok(rc, label);
    await readHold(o.ms || 2600);
    if (!o.keep) Issue.hide();
  }

  /* ------------------------------------------------ the terminal */
  const rows = () => [...document.querySelectorAll('#vsTerm > div')];
  /** index of the first row containing `text` from row `from` (or the last one: o.last) */
  const rowOf = (text, from = 0, last = false) => { const rs = rows(); let k = -1; rs.forEach((r, i) => { if (i >= from && r.textContent.includes(text) && (last || k < 0)) k = i; }); return k; };
  /** the row where the last command was typed */
  const cmdRow = () => { const rs = rows(); for (let i = rs.length - 1; i >= 0; i--) if (rs[i].textContent.startsWith(Term.prompt.trim()) && rs[i].textContent.trim().length > Term.prompt.trim().length) return i; return 0; };
  const rowsRect = (a, b, w = 1400) => () => { const rs = rows(); if (a < 0 || !rs[a]) return null; const x = screenRect(rs[a]), y = screenRect(rs[Math.min(b, rs.length - 1)]); return { left: x.left, top: x.top, width: Math.min(w, x.width), height: y.bottom - x.top }; };
  /** scrolls the terminal so that row `i` is `o.at` rows from the top */
  async function termScroll(i, o = {}) {
    const box = $('#vsTerm');
    const rs = rows();
    if (!rs[i]) return;
    box.querySelectorAll('.caret').forEach((c) => c.remove());   // scrolled up: the prompt (at the bottom) is out of view
    const top = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, rs[i].offsetTop - rs[0].offsetTop - (o.at || 0) * 20));
    const from = box.scrollTop;
    if (window.Stage && window.Stage.Clock.ff) { box.scrollTop = top; return; }
    await D.tween(o.ms || 650, (k) => { box.scrollTop = from + (top - from) * D.Ease.inOut(k); });
  }
  async function panel(size) {   // 0 hidden · 1 normal · 2 tall · 3 extra tall (long output)
    $('#vsPanel').classList.toggle('xl', size === 3);
    if (!size) { await Code.panel(false); return; }
    if (Code.ins) { Code.ins = null; Code.render(); }   // the terminal takes the focus: no caret in the editor
    await Code.panel(true, size >= 2 ? { tall: true } : {});
    Term.render('<span class="caret"></span>');
  }
  const run = (cmd, out, o = {}) => Term.run(cmd, out, { kps: 26, ...o });
  /** a command line typed with its Japanese through the IME (shown as typed) */
  const cmdScript = (cmd) => K.codeScript([cmd], JA, {});
  const plain = (arr) => arr.map((l) => esc(l) || ' ');
  /** the OCR script's output, paced like the real run (each image takes its time before its block) */
  function ocrOut(arr) {
    const out = [900];
    arr.forEach((l, i) => {
      const next = arr[i + 1] || '';
      if (l === '' && next.startsWith('=== ')) { const s = Number((next.match(/\((\d+\.\d)s\)/) || [])[1] || 1); out.push(Math.min(1500, Math.round(s * 380))); }
      out.push(esc(l) || ' ');
    });
    return out;
  }
  /** node --test (spec reporter): the colours it uses in a terminal */
  const toneTest = (l) => {
    const e = esc(l);
    if (/^✔/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^✖/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^ℹ/.test(l)) return `<span class="tc">${e}</span>`;
    if (/^ {2}\+ '/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^ {2}- '/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^ {6}at /.test(l)) return `<span class="tdim">${e}</span>`;
    return e || ' ';
  };
  const testOut = (arr) => [450, ...arr.map(toneTest)];
  const npmTest = (arr) => run('npm test', testOut(arr), { kps: 18, gap: 12 });

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  const at = (path, needle, from = 0) => lineOf(Code.text(path), needle, from);
  /** whole lines a…b of the open file replaced by `text` (selected with Shift+click, then pasted) */
  async function replaceLines(path, a, b, text) {
    await Code.selectLines(a, b);
    await Code.paste(text, { after: 300 });
  }
  const testRows = (c, text) => rowOf(text, c);

  scene('intro', K.introScene);

  /* 1 — the plan, the data (fictional) */
  scene('plan', async () => {
    Caption.step(1);
    await say('自主開発：POS の日報から 2 週間先の食数を予測して、仕込み量と発注の目安を出す（店とデータは架空）');
    await hoverUi(Code.lineEl(3), { ax: 0.3, hold: 300 });
    await frameLines('docs/plan.md', '個人経営の飲食店向け', '経験と勘の仕込みを', '仕込み量を数字で', { ms: 2800 });
    await frameLines('docs/plan.md', '## 対象（架空の店）', '- データ：', '架空の洋食店・5 品目・定休日は水曜', { ms: 3000 });
    await frameLines('docs/plan.md', '## 予測', '- 休みの日は予測しない', '2 週間先まで・使えるのは 14 日前まで・ベースラインと比べる', { ms: 3200 });
    await frameLines('docs/plan.md', '## 仕込み・発注', '- ダッシュボードで', '仕込み ＝ 予測 ×（1 ＋ 安全分）→ 食材 → 発注', { ms: 3000 });
    await openAt('data/README.md', { top: 0 });
    await say('データはすべて架空（動画用に作ったもの）：POS の日報・天気・商店街のイベント・レシピ・在庫');
    await frameLines('data/README.md', '- pos-daily.csv', '- stock.csv', '5 つの CSV', { ms: 2600 });
    await openAt('data/pos-daily.csv', { top: 0 });
    await say('POS の日報（架空）：品目ごとの数量。休みの日（水曜など）は行がない');
    await frameLines('data/pos-daily.csv', '日付,曜日,品目,数量', '2024-11-15,金,ハンバーグ定食', '2024-11-14（木）から 2 年分', { ms: 3000 });
    await openAt('data/weather.csv', { top: Math.max(0, at('data/weather.csv', '2026-11-13') - 6) });
    await frameLines('data/weather.csv', '2026-11-13', '2026-11-26', '天気（架空）：11/13 からは予報', { ms: 2800 });
    await openAt('data/events.csv', { top: Math.max(0, at('data/events.csv', '2026-11-15') - 8) });
    await frameLines('data/events.csv', '2026-11-15,駅前マルシェ', null, '商店街のイベント（架空）', { ms: 2400 });
  });

  /* 2 — the baseline and the metric: MAPE breaks on closed days → WAPE */
  scene('baseline', async () => {
    Caption.step(2);
    W11.skipTo('16:12');
    addDirs(['src', 'scripts']);
    await say('まず比べる相手：ベースライン（同じ曜日の 4 回分の平均）と、ずらしながら過去で試すバックテスト');
    await newFile('src/calendar.js', V1['src/calendar.js'], { after: 200 });
    await frameLines('src/calendar.js', 'export function isClosed', '}', '定休日・年末年始・夏季休業', { ms: 1800 });
    await newFile('src/data.js', F['src/data.js'], { after: 200 });
    await frameLines('src/data.js', 'const qty = Object.fromEntries', 'for (const r of pos)', '日報にない日（休み）は 0', { ms: 2600 });
    await newFile('src/baseline.js', F['src/baseline.js'], { type: [['export function sameWeekday', 'return v.length']], kps: 22 });
    await frameLines('src/baseline.js', 'export function sameWeekday', 'return v.length', 'ベースライン：2〜5 週前の同じ曜日の平均', { ms: 2600 });
    await newFile('src/metrics.js', V1['src/metrics.js'], { after: 200 });
    await frameLines('src/metrics.js', 'export function mape', '}', '誤差：まずは MAPE（誤差 ÷ 実績 の平均）', { ms: 2200 });
    await newFile('src/backtest.js', V1['src/backtest.js'], { after: 200 });
    await frameLines('src/backtest.js', 'for (let f = folds', 'out[it].push', '14 日ごとに区切って 13 回（直近 26 週）', { ms: 2000 });
    await newFile('scripts/backtest.mjs', V1['scripts/backtest.mjs'], { after: 200 });
    await panel(2);
    await run('node scripts/backtest.mjs', plain(OUT['b1-1']), { gap: 30 });
    mark('nan');
    const c = cmdRow();
    Caption.issue('MAPE が NaN', '全品目が NaN%：休みの日は実績 0 — 「誤差 ÷ 実績」が 0 ÷ 0 や ∞ になる');
    Issue.show(rowsRect(rowOf('ハンバーグ定食', c), rowOf('日替わりランチ', c), 700), 'NaN%');
    await readHold(3800);
    Issue.hide();
    // the fix: WAPE, and closed days are not predicted
    await panel(0);
    await openAt('src/metrics.js', { top: 0 });
    await frameLines('src/metrics.js', 'Math.abs(a - pred[i]) / a', null, '実績 a が 0 の日に 0 で割る', { ms: 2800, issue: true });
    await say('直す：WAPE（誤差の合計 ÷ 実績の合計）にして、休みの日はそもそも予測しない');
    await replaceAll('src/metrics.js', F['src/metrics.js']);
    await frameLines('src/metrics.js', 'export function wape', '}', 'WAPE：誤差の合計 ÷ 実績の合計（0 の日があっても計算できる）', { ms: 2600 });
    await openAt('src/backtest.js', { top: 0 });
    const X = 'src/backtest.js';
    let t = Code.text(X).split('\n');
    await Code.clickAt(1, t[1].length, {});
    await Code.type([JA['。休みの日は予測しない']], { kps: 14 });
    await Code.lineAfter('休みの日は予測しない', "import { isClosed } from './calendar.js';", { kps: 30 });
    await Code.lineAfter('for (let i = origin;', 'if (isClosed(ctx.days[i])) continue;', { kps: 30 });
    await Code.save();
    check(X, V2[X], 'backtest v2');
    await frameLines(X, 'if (isClosed(ctx.days[i])) continue;', null, '休みの日は予測しない（休みは分かっている）', { ms: 2200 });
    await openAt('scripts/backtest.mjs', { top: 0 });
    await replaceAll('scripts/backtest.mjs', V2['scripts/backtest.mjs']);
    await panel(2);
    await run('node scripts/backtest.mjs', plain(OUT['b2-1']), { gap: 60 });
    const c2 = cmdRow();
    Caption.fixed('ベースライン（同じ曜日の平均）は WAPE 21.4%。休みの日は予測しない（営業日 152 日）');
    Issue.ok(rowsRect(rowOf('ハンバーグ定食', c2), rowOf('日替わりランチ', c2), 900), 'WAPE と MAPE（営業日だけ）');
    await readHold(2600);
    Issue.ok(rowsRect(rowOf('全体', c2), rowOf('全体', c2), 700), 'ベースライン 21.4%');
    await readHold(2800);
    Issue.hide();
  });

  /* 3 — features and the model; the leak */
  scene('model', async () => {
    Caption.step(3);
    W11.skipTo('16:40');
    await panel(0);
    await say('特徴量：曜日・天気（雨・気温）・イベント・給料日と、過去の数量（同じ曜日・直近 4 週）');
    await newFile('src/features.js', V1['src/features.js'], { type: [['const same = [0, 7, 14, 21]', 'Math.log1p(meanOpen(series, ctx.days, i - 27, i))']], kps: 22 });
    await frameLines('src/features.js', 'export const NAMES', null, '特徴量 13 個', { ms: 2200, w: 1400 });
    await frameLines('src/features.js', 'Math.log1p(same.reduce', 'i - 27, i))', '同じ曜日（直近 4 週）・直近 4 週の平均', { ms: 2400 });
    await say('モデル：品目ごとのリッジ回帰（JavaScript で自前、正規方程式を解く）。数量は log(1 + x) で学習');
    await newFile('src/model.js', F['src/model.js'], { type: [['const t = y.map', 'Z.forEach((z, k)']], kps: 24 });
    await frameLines('src/model.js', 'function solve(A, b)', 'return M.map', '連立一次方程式（ガウスの消去法）', { ms: 2200 });
    await frameLines('src/model.js', 'export const predict', null, '予測は log から元に戻す', { ms: 1800, w: 1400 });
    await openAt('src/backtest.js', { top: 0 });
    await replaceAll('src/backtest.js', F['src/backtest.js']);
    await frameLines('src/backtest.js', 'const train = [];', 'model: predict(m', '区切りの前のデータだけで学習 → 14 日分を予測', { ms: 2400 });
    await openAt('scripts/backtest.mjs', { top: 0 });
    await replaceAll('scripts/backtest.mjs', F['scripts/backtest.mjs']);
    await panel(2);
    await run('node scripts/backtest.mjs', plain(OUT['b3-1']), { gap: 60 });
    let c = cmdRow();
    await say('モデル 15.3%・ベースライン 21.4%。— 予測する時点で使えないデータを使っていないか、テストで確かめる');
    Issue.ok(rowsRect(rowOf('ハンバーグ定食', c), rowOf('全体', c), 760), 'どの品目もベースラインより小さい');
    await readHold(3000);
    Issue.hide();
    await panel(0);
    addDirs(['test']);
    await newFile('test/metrics.test.js', F['test/metrics.test.js'], { after: 200 });
    await newFile('test/features.test.js', V1['test/features.test.js'], { after: 200 });
    await frameLines('test/features.test.js', "test('予測する日の 13 日前から後", 'assert.deepEqual', '13 日前から後の数量を +100 しても特徴量は同じはず', { ms: 2400 });
    await panel(3);
    await npmTest(OUT['b3-2']);
    mark('leak');
    c = cmdRow();
    const r = rowOf('test at test\\features.test.js', c);
    await termScroll(r, { at: 0 });
    Caption.issue('リーク', '特徴量が予測する日の数量を使っている：同じ曜日の [0, 7, 14, 21] は当日を含み、直近 4 週の平均も当日まで');
    Issue.show(rowsRect(rowOf('+   4.36', r), rowOf('-   3.60', r), 900), '最後の 2 つ（過去の数量）が変わる');
    await readHold(4200);
    Issue.hide();
    // the fix: only data 14+ days old
    await panel(0);
    const X = 'src/features.js';
    await openAt(X, { top: 0 });
    await frameLines(X, 'const same = [0, 7, 14, 21]', null, '0 日前（当日）と 7 日前も入っている', { ms: 2800, issue: true });
    await frameLines(X, 'i - 27, i))', null, '直近 4 週の平均も当日まで', { ms: 2400, issue: true });
    await say('直す：数量は 14 日前より前だけ（同じ曜日は 2〜5 週前、水準は 2 週前までの 4 週）');
    const a = at(X, 'const same = [0, 7, 14, 21]'), b = at(X, 'Math.log1p(meanOpen(series, ctx.days, i - 27, i))');
    const W2 = nl(V2[X]).split('\n');
    const a2 = W2.findIndex((l) => l.startsWith('  return [')), b2 = W2.findIndex((l) => l.includes('i - 41, i - 14'));
    await Code.reveal(b, 400);
    await replaceLines(X, a, b, W2.slice(a2, b2 + 1).join('\n'));
    const n = at(X, 'export const NAMES');
    await replaceLines(X, n, n, W2[W2.findIndex((l) => l.startsWith('export const NAMES'))]);
    await Code.lineAfter("import { dow, isClosed } from './calendar.js';", "import { sameWeekday } from './baseline.js';", { kps: 30 });
    await Code.lineAfter('// 特徴量（i 日目）', script(['// 2 週間先まで予測するので、数量は i の 14 日前までのデータだけを使う'], null), { kps: 22 });
    await Code.save();
    check(X, V2[X], 'features v2');
    await frameLines(X, '// 2 週間先まで予測するので', null, '使えるのは 14 日前まで', { ms: 2000 });
    await frameLines(X, 'Math.log1p(sameWeekday', 'i - 41, i - 14', '同じ曜日は 2〜5 週前、水準は 2 週前までの 4 週', { ms: 2600 });
    await panel(3);
    await npmTest(OUT['b4-1']);
    await run('node scripts/backtest.mjs', plain(OUT['b4-2']), { gap: 60 });
    c = cmdRow();
    Caption.fixed('リークを直してテストは ✔。バックテストは 15.3% → 16.8%（使えないデータで実際より良く見えていた）');
    Issue.ok(rowsRect(rowOf('ハンバーグ定食', c), rowOf('日替わりランチ', c), 760), '品目ごとにも少し悪化');
    await readHold(2600);
    Issue.ok(rowsRect(rowOf('全体', c), rowOf('全体', c), 700), 'モデル 16.8%（本当の実力）');
    await readHold(3200);
    Issue.hide();
  });

  /* 4 — the worst days are holidays → @holiday-jp/holiday_jp */
  scene('holiday', async () => {
    Caption.step(4);
    W11.skipTo('17:28');
    await run('node scripts/backtest.mjs --worst', plain(OUT['b4-3']), { gap: 30 });
    mark('worst');
    let c = cmdRow();
    const w = rowOf('モデルの誤差が大きい日', c);
    await termScroll(w, { at: 0 });
    Caption.issue('祝日', '誤差の大きい日に 7/20（海の日）・9/22（国民の休日）・9/21（敬老の日）— 祝日を特徴量に入れていない');
    Issue.show(rowsRect(w + 1, w + 8, 900), '月・火なのに日曜並みに売れた日');
    await readHold(3600);
    for (const [d, label] of [['2026-07-20', '7/20（月）海の日'], ['2026-09-22', '9/22（火）国民の休日'], ['2026-09-21', '9/21（月）敬老の日']]) {
      const k = rowOf(d, w);
      if (k >= 0) { Issue.show(rowsRect(k, k, 900), label); await readHold(2000); }
    }
    Issue.hide();
    await say('祝日は自分で書かずに @holiday-jp/holiday_jp（振替休日・国民の休日も入っている）');
    await panel(2);
    await run('npm install @holiday-jp/holiday_jp', [async () => { await Term.spin('', 1600, ' '); Term.lines.pop(); }, ...plain(OUT['npm-install'])], { kps: 26 });
    Code.files['package.json'].lines = nl(F['package.json']).split('\n');
    addDirs(['node_modules'], false);
    addFiles(['package-lock.json']);
    Code.mark('package.json', 'M');
    Issue.ok(rowsRect(rowOf('added 1 package'), rowOf('found 0 vulnerabilities'), 700), '依存は 1 つ（データだけのパッケージ）');
    await readHold(2200);
    Issue.hide();
    await panel(0);
    const C = 'src/calendar.js';
    await openAt(C, { top: 0 });
    await Code.lineAfter('// 日付と営業日', "import holiday_jp from '@holiday-jp/holiday_jp';", { kps: 30 });
    const t = Code.text(C).split('\n');
    await Code.reveal(t.length - 1, 400);
    await Code.clickAt(t.length - 1, t[t.length - 1].length, {});
    const FC = nl(F[C]);
    await Code.paste(FC.slice(FC.indexOf('\n\n/** 祝日')), { after: 300 });
    await Code.save();
    check(C, F[C], 'calendar holidays');
    await frameLines(C, '/** 祝日', 'export const holidayName', '祝日（振替休日・国民の休日も）', { ms: 2400 });
    // features: holidays like Sundays, + 祝日・祝日の前日
    const X = 'src/features.js';
    await openAt(X, { top: 0 });
    await say('特徴量：祝日は日曜と同じ扱いに。さらに「祝日」「祝日の前日」も入れる');
    let li = at(X, "import { dow, isClosed } from './calendar.js';");
    await Code.clickAt(li, Code.text(X).split('\n')[li].indexOf(' } from'), {});
    await Code.type(', isHoliday, addDays', { kps: 24 });
    li = at(X, 'export const NAMES');
    await Code.clickAt(li, Code.text(X).split('\n')[li].indexOf("'雨'"), {});
    await Code.type([{ direct: "'" }, JA['祝日'], { direct: "', '" }, JA['祝日の前日'], { direct: "', " }], { kps: 22 });
    await Code.lineAfter('export function featuresFor', script(['// 祝日は日曜と同じに扱い、祝日と祝日の前日も特徴量に'], null), { kps: 22 });
    await Code.overwrite('w = dow(d), wx', 'hol = isHoliday(d), w = hol ? 0 : dow(d), wx', { from: at(X, 'export function featuresFor'), kps: 26 });
    await Code.lineAfter('w === 1, w === 2', 'hol, isHoliday(addDays(d, 1)) && !hol && w >= 1 && w <= 5,', { kps: 30 });
    await Code.save();
    check(X, F[X], 'features final');
    await frameLines(X, '// 祝日は日曜と同じに扱い', 'const d = ctx.days[i], hol', '祝日は日曜と同じ扱い', { ms: 2400 });
    await frameLines(X, 'hol, isHoliday(addDays(d, 1))', null, '祝日・祝日の前日', { ms: 2000 });
    await openAt('test/features.test.js', { top: 0 });
    await replaceAll('test/features.test.js', F['test/features.test.js']);
    await frameLines('test/features.test.js', "test('祝日：", "x[NAMES.indexOf('祝日')]", '文化の日・勤労感謝の日・国民の休日', { ms: 2200 });
    await panel(3);
    await npmTest(OUT['b5-1']);
    await run('node scripts/backtest.mjs --worst', plain(OUT['b5-2']), { gap: 30 });
    c = cmdRow();
    await termScroll(c, { at: 0 });
    Caption.fixed('祝日を入れて 16.8% → 15.3%（ベースライン 21.4%）。誤差の大きい日から祝日が消えた');
    Issue.ok(rowsRect(rowOf('ハンバーグ定食', c), rowOf('日替わりランチ', c), 760), '日替わりランチ 18.3% → 14.6%');
    await readHold(2400);
    Issue.ok(rowsRect(rowOf('全体', c), rowOf('全体', c), 700), 'モデル 15.3%');
    await readHold(2400);
    Issue.ok(rowsRect(rowOf('モデルの誤差が大きい日', c) + 1, rowOf('モデルの誤差が大きい日', c) + 8, 900), '祝日なし');
    await readHold(2200);
    Issue.hide();
  });

  /* 5 — prep quantities and orders; the 14-day forecast */
  scene('prep', async () => {
    Caption.step(5);
    W11.skipTo('18:15');
    await panel(0);
    await openAt('data/recipes.csv', { top: 0 });
    await say('仕込み量：予測 ×（1 ＋ 安全分）。食材はレシピから、発注は在庫と発注単位から');
    await frameLines('data/recipes.csv', 'ハンバーグ定食,合いびき肉', 'ハンバーグ定食,米', 'レシピ（1 食あたり）', { ms: 2200 });
    await openAt('data/stock.csv', { top: 0 });
    await frameLines('data/stock.csv', '合いびき肉,2400', 'カレーソース,4500', 'いまの在庫と発注単位（仕込み品は 1 回に作る量）', { ms: 2600 });
    await newFile('src/prep.js', F['src/prep.js'], { type: [['export function margin', '}'], ['export const orderQty']], kps: 24 });
    await say('80% 分位：過去 26 週で「実績 ÷ 予測」が小さい順に並べた 80% の位置。5 日に 4 日は足りる上乗せ');
    await frameLines('src/prep.js', 'export function needs', '}', '食数 × レシピ → 食材', { ms: 2000 });
    await frameLines('src/prep.js', '/** 安全分', 'return Math.max(0, a[', '安全分：バックテストの「実績 ÷ 予測」の 80% 分位', { ms: 2600 });
    await newFile('test/prep.test.js', F['test/prep.test.js'], { after: 200 });
    await newFile('src/forecast.js', F['src/forecast.js'], { after: 200 });
    await frameLines('src/forecast.js', 'for (let i = 42; i < n; i++)', 'out[k].items[it]', '最新のデータまでで学習 → 2 週間分（天気は予報）', { ms: 2400 });
    await newFile('scripts/forecast.mjs', F['scripts/forecast.mjs'], { after: 200 });
    await panel(3);
    await npmTest(OUT['b6-1']);
    let c = cmdRow();
    Issue.ok(rowsRect(rowOf('ℹ tests 7', c), rowOf('ℹ fail 0', c), 600), '7 件 ✔');
    await readHold(1400);
    Issue.hide();
    await run('node scripts/forecast.mjs', plain(OUT['b6-3']), { gap: 40 });
    mark('forecast');
    c = cmdRow();
    await say('2 週間先までの予測：雨とマルシェの 11/15（日）、勤労感謝の日の 11/23（月）は日替わりランチが少ない');
    Issue.ok(rowsRect(rowOf('11-14（土）', c), rowOf('11-14（土）', c), 1300), '土曜：154 食');
    await readHold(1800);
    Issue.ok(rowsRect(rowOf('11-15（日）', c), rowOf('11-15（日）', c), 1300), '雨・駅前マルシェ');
    await readHold(2200);
    Issue.ok(rowsRect(rowOf('11-18（水）', c), rowOf('11-18（水）', c), 1300), '定休日は予測しない');
    await readHold(1800);
    Issue.ok(rowsRect(rowOf('11-21（土）', c), rowOf('11-21（土）', c), 1300), '雨の土曜は少なめ');
    await readHold(2000);
    Issue.ok(rowsRect(rowOf('11-23（月）', c), rowOf('11-23（月）', c), 1300), '勤労感謝の日：日曜並み');
    await readHold(3400);
    Issue.hide();
  });

  /* 6 — the dashboard */
  scene('dashboard', async () => {
    Caption.step(6);
    W11.skipTo('19:02');
    await panel(0);
    addDirs(['public']);
    addFiles(['server.js', 'public/index.html', 'public/app.css', 'public/app.js']);
    await openAt('server.js', { top: Math.max(0, at('server.js', 'function plan(q)') - 4) });
    await say('ダッシュボード：起動時に学習とバックテスト。日ごとの仕込み・食材の必要量・発注の目安を API で');
    await frameLines('server.js', 'function plan(q)', 'x.orders = Object.fromEntries', '安全分 → 仕込み → 食材 → 発注', { ms: 2400 });
    await panel(1);
    const log = DATA.log || [];
    const up = log.findIndex((l) => l.startsWith('ダッシュボード'));
    await run('npm start', [600, ...plain(log.slice(0, up + 1))], { kps: 22, noPrompt: true });
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3310');
    await DF.app('d13', { load: 900 });
    mark('dashboard');
    await say('2 週間分の食数（仕込み・安全分込み）と、来客の推移（実績と予測・80% の範囲）');
    await hold(SR(() => DF.el('#days'), 2), '2 週間の食数（休みの日・祝日・雨・イベント）', 2600);
    await hold(SR(() => DF.el('.pf-chart'), 2), 'グラフはアプリが SVG で描く', 3200);
    await hold(SR(() => DF.el('#chart path[fill="#fed7aa"]'), 3), '80% の範囲（バックテストの誤差から）', 2600);
    await hold(SR(() => DF.el('#model'), 2), 'バックテストの精度：モデル／ベースライン', 2600);
    await clickUi(DF.day('2026-11-14'), { after: 100 });
    await DF.app('d14', { after: 200 });
    await say('11/14（土）：品目ごとの予測と仕込み。安全分は品目ごとに +17〜28%');
    await hold(SR(() => DF.el('#menu .pf-tbl'), 3), '仕込み 189 食', 2400);
    await hold(SR(() => DF.text('#menu tr', /^ハンバーグ定食/), 3), '予測 49.1 → 安全分 +17% → 58 食', 2400);
    await hold(SR(() => DF.els('#menu .pf-tbl')[1], 3), '食材の必要量（仕込み × レシピ）', 2200);
    await hold(SR(() => DF.el('#stock .pf-tbl'), 3), '発注の目安（2 日分 − 在庫）', 2400);
    await hold(SR(() => DF.text('#stock tr', /^合いびき肉/), 3), '合いびき肉：1 kg 単位に切り上げ', 2000);
    await clickUi(DF.day('2026-11-15'), { after: 100 });
    await DF.app('d15', { after: 200 });
    await say('11/15（日）：雨（18.7mm）で減り、駅前マルシェで増える');
    await hold(SR(() => DF.el('#menu h2'), 3), '駅前マルシェ・雨', 2200);
    await hold(SR(() => DF.el('#menu tfoot'), 3), '合計 157 食', 1800);
    await clickUi(DF.day('2026-11-21'), { after: 100 });
    await DF.app('d21', { after: 200 });
    await say('11/21（土）：雨（11mm）の予報。土曜でも少なめ（135 食）');
    await hold(SR(() => DF.el('#menu .pf-tbl'), 3), '雨の土曜', 2400);
    await clickUi(DF.day('2026-11-23'), { after: 100 });
    await DF.app('d23', { after: 200 });
    await say('11/23（月・勤労感謝の日）：日曜並みに売れる品目と、平日向けの日替わりランチは少なめ');
    await hold(SR(() => DF.el('#menu h2'), 3), '勤労感謝の日', 1800);
    await hold(SR(() => DF.text('#menu tr', /^日替わりランチ/), 3), '日替わり 16 食', 2200);
    await hold(SR(() => DF.text('#chart text', /勤労感謝の日/), 4), 'グラフにも祝日', 2000);
    await clickUi(DF.el('#q'), { after: 120 });
    await DF.app('d23-q90', { after: 200 });
    await say('安全分を 90% に：10 日に 9 日は足りる量。そのぶん仕込みが増える');
    await hold(SR(() => DF.el('#menu .pf-tbl'), 3), '安全分 90%', 2600);
    await hold(SR(() => DF.el('#menu tfoot'), 3), '合計が増える', 2200);
    await hold(SR(() => DF.el('#stock .pf-tbl'), 3), '発注も増える', 2400);
    await hold(SR(() => DF.el('#menu .pf-note'), 3), '安全分はバックテストの誤差から', 2200);
  });

  /* 7 — wrap up: git, the limits */
  scene('wrap', async () => {
    Caption.step(7);
    W11.skipTo('20:31');
    await Win.switchTo('code');
    await panel(0);
    await say('モデルの説明と限界を docs/model.md に（精度はバックテストの値、限界は正直に）');
    await newFile('docs/model.md', F['docs/model.md'], { after: 200 });
    await frameLines('docs/model.md', '## モデル', '- 2 週間先まで予測するので', 'リッジ回帰・特徴量・14 日前まで', { ms: 2800 });
    await frameLines('docs/model.md', '| 品目 |', '| 全体 |', 'WAPE：21.4% → 15.3%', { ms: 2800 });
    await frameLines('docs/model.md', '## 限界', '- 安全分は', 'データは架空・予報の外れ・新メニュー・直近 2 週間', { ms: 4200 });
    Term.clear();   // a new terminal (the dashboard keeps running in the first one)
    await panel(1);
    const msg = 'git add -A; git commit -m "需要予測（リッジ回帰・祝日・バックテスト）と仕込み量のダッシュボード"';
    await run(cmdScript(msg), plain(OUT.git.slice(0, 6)).concat(['…']), { kps: 30, shown: esc(msg) });
    Code.clearStatus();
    Issue.ok(rowsRect(rowOf('[main'), rowOf('[main') + 1, 900), 'コミット', {});
    await readHold(1800);
    Issue.hide();
    mark('end');
    Caption.allDone();
    Caption.set('prep-forecast：バックテストで WAPE 15.3%（ベースライン 21.4%）。天気予報の外れ・新メニュー・急な団体客は読めないので、仕込みは安全分つきの目安（店とデータは架空）');
    await wait(11000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F).filter((t) => t.length < 40000).join('') + JSON.stringify(OUT) + JSON.stringify(DATA.log || []),
    async prepare() {
      Term.keep = 400;
      const start = {
        '.gitignore': F['.gitignore'], 'README.md': F['README.md'], 'package.json': SRC.v0['package.json'], 'docs/plan.md': F['docs/plan.md'],
        'data/README.md': F['data/README.md'], 'data/pos-daily.csv': F['data/pos-daily.csv'], 'data/weather.csv': F['data/weather.csv'],
        'data/events.csv': F['data/events.csv'], 'data/recipes.csv': F['data/recipes.csv'], 'data/stock.csv': F['data/stock.csv'],
      };
      const tree = [
        ['data', 'dir', 1], ['data/events.csv'], ['data/pos-daily.csv'], ['data/README.md'], ['data/recipes.csv'], ['data/stock.csv'], ['data/weather.csv'],
        ['docs', 'dir', 1], ['docs/plan.md'], ['.gitignore'], ['package.json'], ['README.md'],
      ];
      Code.init({ ...start }, tree);
      Code.show('docs/plan.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      await WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
