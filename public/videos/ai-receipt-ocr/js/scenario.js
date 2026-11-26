/*
 * Timeline: receipt-journal（自主開発）— the plan memo and the fictional samples (a receipt with 10% and 8%, a taxi receipt in
 * the Japanese era, an invoice, a photo taken on a desk) → npm install tesseract.js + the Japanese data → src/ocr.js → the
 * samples read: the photo gives 3 lines (⚠) → src/preprocess.js (paper box, skew by projection profile, Otsu, border
 * shadows) → 11 lines at −3.4° (✓), the preprocessed image, the OCR texts saved as test fixtures → the registration
 * number's check digit → the extractor (v1) and its tests: 4 ✖ from OCR misreads (⚠) → normalize.js + the amount check
 * → 1 ✖: 和暦 (⚠) → 令和 → 7 ✔ → the account suggestion (past entries, keywords) and the journal / CSV → 11 ✔ →
 * the review screen (npm start, localhost:3300): the four images read one by one, checked and confirmed — the photo's
 * 要確認 (内消費税 read as 50 → 150), its preprocessed image, the memo typed, the OCR text → 仕訳帳 → CSV → git.
 * All of it really ran on this PC: the code (js/src.js), the outputs of npm install / the OCR runs / npm test / git
 * (recorded), the review screen (js/app-snapshot.js, the real app). Reconstructed: Windows, VS Code, Chrome around them.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, W11 = window.Win11, RJ = window.RJ, WP = window.WP;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const SRC = window.RJ_SRC;
  const F = SRC.files, OUT = SRC.out;
  const DATA = RJ.data;
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const nl = (s) => String(s || '').replace(/\n$/, '');
  const check = (path, want, tag) => { if (Code.text(path) !== nl(want)) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '文字の行が水平になる角度（度）：黒い画素を各角度で行ごとに数え、行の濃淡がいちばんはっきりする角度': { r: 'mojinogyougasuiheininarukakudo(do):kuroigasowokakukakudodegyougotonikazoe,gyounonoutangaichibanhakkirisurukakudo', segs: ['文字の', '行が', '水平に', 'なる', '角度', '（', '度', '）', '：', '黒い', '画素を', '各角度で', '行ごとに', '数え', '、', '行の', '濃淡が', 'いちばん', 'はっきり', 'する', '角度'] },
    '下の桁から数えて奇数番目は': { r: 'shitanoketakarakazoetekisuubanmeha', segs: ['下の', '桁から', '数えて', '奇数番目は'] },
    '倍、偶数番目は': { r: 'bai,guusuubanmeha', segs: ['倍', '、', '偶数番目は'] },
    '倍して合計し、': { r: 'baishitegoukeishi,', segs: ['倍して', '合計し', '、'] },
    'で割った余りを': { r: 'dewattaamariwo', segs: ['で', '割った', '余りを'] },
    'から引く': { r: 'karahiku', segs: ['から', '引く'] },
    '合': { r: 'gou', segs: ['合'] },
    '令和': { r: 'reiwa', segs: ['令和'] },
    '平成': { r: 'heisei', segs: ['平成'] },
    '元': { r: 'gann', segs: ['元'] },
    '年': { r: 'nenn', segs: ['年'] },
    '月': { r: 'tsuki', segs: ['月'] },
    '和暦：令和8年11月4日・': { r: 'wareki:reiwa8nenn11gatsu4nichi/', segs: ['和暦', '：', '令和', '8年', '11月', '4日', '・'] },
    '過去の仕訳': { r: 'kakonoshiwake', segs: ['過去の', '仕訳'] },
    '件': { r: 'kenn', segs: ['件'] },
    '（': { r: '(', segs: ['（'] },
    '）・写真の前処理・項目の抽出・仕訳': { r: ')/shashinnnomaeshori/koumokunochuushutsu/shiwake', segs: ['）', '・', '写真の', '前処理', '・', '項目の', '抽出', '・', '仕訳'] },
    '・確認画面': { r: '/kakuninngamenn', segs: ['・', '確認画面'] },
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
  const say = (text, ms) => { Caption.set(text); return readHold(ms != null ? ms : Math.min(4200, Math.max(1700, text.length * 55))); };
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
  // the samples as the app received them (assets/app/files/: byte-for-byte the files of samples/, then WebP)
  const SAMPLES = [
    ['s1', 'mart-20261104.png', 720, 1188, 'assets/app/files/mart-20261104.webp'],
    ['s2', 'taxi-20261104.png', 720, 782, 'assets/app/files/taxi-20261104.webp'],
    ['s3', 'invoice-hinata-1031.png', 1588, 2000, 'assets/app/files/invoice-hinata-1031.webp'],
    ['s4', 'cafe-photo-20261102.jpg', 1440, 1760, 'assets/app/files/cafe-photo-20261102.webp'],
  ];
  const SIZE = { 'mart-20261104.png': '91 KB', 'taxi-20261104.png': '52 KB', 'invoice-hinata-1031.png': '98 KB', 'cafe-photo-20261102.jpg': '55 KB' };
  const ivImg = () => $('#ivImg');

  scene('intro', K.introScene);

  /* 1 — the plan memo, the samples (fictional) */
  scene('plan', async () => {
    Caption.step(1);
    await say('自主開発：紙の領収書・請求書を読み取り、会計ソフトに取り込める仕訳を作る（小規模事業者・会計事務所向け、データはすべて架空）');
    await hoverUi(Code.lineEl(3), { ax: 0.3, hold: 300 });
    await frameLines('docs/plan.md', '小規模事業者', '外部のサービスに送らない', '読み取りは PC の中で（画像を外に送らない）', { ms: 2800 });
    await frameLines('docs/plan.md', '## 読み取る項目', '支払方法', '日付（和暦も）・税率ごと・登録番号', { ms: 3000 });
    await frameLines('docs/plan.md', '## 仕訳', '貸方：', '税率ごとに 1 行・勘定科目の候補', { ms: 2800 });
    await frameLines('docs/plan.md', '## 確認画面', 'CSV（UTF-8', '確認してから確定・CSV', { ms: 2400 });
    // the samples, opened in Chrome
    await Win.switchTo('browser');
    await RJ.tab('s1');
    await say('サンプル（架空の店）：スーパーのレシート。10% の文具と、8%（軽減税率 ※）の飲み物・食べ物が混ざる');
    await hold(imgPart(ivImg, 0.04, 0.598, 0.96, 0.758), '10% 対象 ¥928・8% 対象 ¥494', 2800);
    await RJ.tab('s2');
    await say('タクシーの領収書：日付が和暦（令和8年11月4日）');
    await hold(imgPart(ivImg, 0.04, 0.35, 0.96, 0.41), '令和8年11月4日', 2400);
    await RJ.tab('s3');
    await say('請求書（架空の会社）：税抜 18,600 円＋消費税 1,860 円。発行元の登録番号（T + 13 桁）');
    await hold(imgPart(ivImg, 0.6, 0.508, 0.93, 0.558), '消費税（10%）1,860', 2400);
    await RJ.tab('s4');
    await say('机の上でスマホで撮った喫茶店のレシート：傾き・暗め・影・ぼけ');
    await readHold(2400);
  });

  /* 2 — OCR: tesseract.js + the Japanese data, the samples read (the photo: 3 lines) */
  scene('ocr', async () => {
    Caption.step(2);
    W11.skipTo('11:16');
    await Win.switchTo('code');
    await panel(1);
    await say('OCR は tesseract.js（Tesseract の WebAssembly 版）と日本語の学習データ。画像の前処理に jimp');
    await run('npm install tesseract.js @tesseract.js-data/jpn jimp@1', [
      async () => { await Term.spin('', 2600, ' '); Term.lines.pop(); },
      ...plain(OUT.npm),
    ], { kps: 24 });
    Code.files['package.json'].lines = nl(F['package.json']).split('\n');
    addDirs(['node_modules'], false);
    addFiles(['package-lock.json']);
    Code.mark('package.json', 'M');
    await openAt('package.json', { top: 0 });
    await frameLines('package.json', '"dependencies"', '"tesseract.js"', 'tesseract.js 7・日本語データ・jimp 1', { ms: 2200 });
    // src/ocr.js
    addDirs(['src']);
    await panel(0);
    await say('src/ocr.js：日本語（jpn）・LSTM のエンジンで読み、1 行ずつテキストと確信度を返す');
    await newFile('src/ocr.js', F['src/ocr.js'], { type: [["worker = await Tesseract.createWorker('jpn'", '    });']] });
    await frameLines('src/ocr.js', 'export async function recognize', 'return { text', '行ごとのテキストと確信度', { ms: 2400 });
    await newFile('scripts/ocr-samples.mjs', SRC.v1['scripts/ocr-samples.mjs']);
    await panel(3);
    await run('node scripts/ocr-samples.mjs', ocrOut(OUT.ocr1), { kps: 26, gap: 40 });
    mark('ocr1');
    // the photo: only 3 lines
    const c = cmdRow();
    const cafe = rowOf('=== cafe-photo', c);
    await termScroll(cafe, { at: 1 });
    Caption.issue('写真が読めない', 'スマホの写真は 3 行だけ：日付も金額も 1 つも取れない（スキャンした 3 枚はほぼ読めている）');
    Issue.show(rowsRect(cafe, cafe + 6, 900), '写真：3 行だけ（確信度 93% でも中身がない）');
    await readHold(3600);
    Issue.hide();
    const mart = rowOf('=== mart', c);
    await termScroll(mart, { at: 0 });
    await say('スキャンしたレシートは 20 行読めた。ただし ¥ が \\ や Y に、「登録番号 T」の T が「 に読まれている');
    Issue.ok(rowsRect(mart, mart + 5, 900), 'スキャン：ほぼ読める');
    await readHold(2600);
    Issue.hide();
  });

  /* 3 — the photo's preprocessing */
  scene('preprocess', async () => {
    Caption.step(3);
    W11.skipTo('11:34');
    await panel(0);
    await say('写真の前処理：用紙の範囲を切り出す → 傾きを測って補正 → 白黒にする（大津の方法）→ 縁に残った影を消す');
    await newFile('src/preprocess.js', F['src/preprocess.js'], { type: [['/** 文字の行が水平になる角度'], ['let best = 0, bestScore', 'return Math.round(best * 10) / 10;']], kps: 36 });
    await frameLines('src/preprocess.js', 'for (let a = -range', 'if (score > bestScore)', '−8°〜+8° を 0.2° ずつ：文字の行がいちばんくっきり分かれる角度', { ms: 3200 });
    await frameLines('src/preprocess.js', 'export async function preprocess', 'return { buffer', '切り出し → 傾き補正 → 二値化 → 縁の影', { ms: 2800 });
    await openAt('scripts/ocr-samples.mjs', { top: 0 });
    await say('サンプルの読み取りも前処理してから。読み取った文字は test/fixtures/ に保存（項目の抽出のテストに使う）');
    await replaceAll('scripts/ocr-samples.mjs', F['scripts/ocr-samples.mjs']);
    await frameLines('scripts/ocr-samples.mjs', 'const pre = await preprocess', 'fs.writeFileSync(`test/fixtures', '前処理 → OCR → test/fixtures に保存', { ms: 2400 });
    await panel(3);
    await run('node scripts/ocr-samples.mjs', ocrOut(OUT.ocr2), { kps: 26, gap: 40 });
    mark('ocr2');
    const c = cmdRow();
    const cafe = rowOf('=== cafe-photo', c);
    await termScroll(cafe, { at: 1 });
    Caption.fixed('写真も 11 行読めた：傾き −3.4° を補正、確信度 86%（日付・金額・登録番号）');
    Issue.ok(rowsRect(cafe, cafe + 13, 900), '傾き −3.4° → 11 行');
    await readHold(3400);
    Issue.hide();
    addDirs(['out', 'out/pre'], false);
    addDirs(['test', 'test/fixtures']);
    addFiles(['test/fixtures/cafe-photo-20261102.txt', 'test/fixtures/invoice-hinata-1031.txt', 'test/fixtures/mart-20261104.txt', 'test/fixtures/taxi-20261104.txt']);
    // the preprocessed photo
    await Win.switchTo('browser');
    await Browser.newTab('pre');
    await Browser.typeUrl('C:\\dev\\receipt-journal\\out\\pre\\cafe-photo-20261102.png');
    RJ.img('pre', 'out/pre/cafe-photo-20261102.png', 'assets/app/pre/cafe-photo-20261102.jpg.webp', { title: 'cafe-photo-20261102.png (942×1012)' });
    await say('前処理後の写真（OCR に渡す画像）：まっすぐ・白黒・机の影なし');
    await hold(imgPart(ivImg, 0.06, 0.27, 0.94, 0.37), '傾きを補正', 2200);
  });

  /* 4 — the extractor: registration number, v1 → OCR misreads → v2 → 和暦 → v3 */
  scene('extract', async () => {
    Caption.step(4);
    W11.skipTo('11:58');
    await Win.switchTo('code');
    await panel(0);
    await openAt('test/fixtures/mart-20261104.txt', { top: 0 });
    await say('OCR の結果（test/fixtures）：ここから取引先・日付・合計・税率ごとの金額と消費税・登録番号を取り出す');
    await frameLines('test/fixtures/mart-20261104.txt', '(109%対象', '合計', '¥ → \\ y、10% → 109%、1,422 → 1., 422', { ms: 3000 });
    // the registration number's check digit
    await say('登録番号（T + 13 桁）は、先頭の検査用数字で読み違いが分かる（法人番号と同じ計算）');
    await newFile('src/invoice-number.js', F['src/invoice-number.js'], { type: [['/** 下の桁から数えて', 'return 9 - (sum % 9);']] });
    await frameLines('src/invoice-number.js', 'export function validateRegNo', 'return { ok: true', '検査用数字が合わなければ NG', { ms: 2200 });
    await newFile('test/invoice-number.test.js', F['test/invoice-number.test.js'], { after: 200 });
    // v1: the extractor as first written
    await say('項目の抽出（最初の版）：金額・税率・登録番号は normalize.js、取り出し方は extract.js');
    await newFile('src/normalize.js', SRC.v1['src/normalize.js']);
    await frameLines('src/normalize.js', 'export function amountOf', 'return all ?', '金額：行の最後の数字', { ms: 2000 });
    await newFile('src/extract.js', SRC.v1['src/extract.js']);
    await frameLines('src/extract.js', '// 合計（請求書は', 'doc.total = totalLine', '合計・ご請求金額・運賃', { ms: 2000 });
    await frameLines('src/extract.js', '// 税率ごと', 'else doc.rates.push', '税率ごと：内税のレシート・外税の請求書', { ms: 2400 });
    await newFile('test/extract.test.js', F['test/extract.test.js']);
    await frameLines('test/extract.test.js', 'const summary', ".map((v) => v || '－')", '1 行にまとめて比べる', { ms: 2000 });
    await frameLines('test/extract.test.js', "test('レシート", "T2991101068742');", '実際の OCR の結果 → 期待する値', { ms: 2200 });
    await panel(3);
    await npmTest(OUT.t1);
    mark('test1');
    let c = cmdRow();
    await termScroll(c, { at: 0 });
    const x1 = rowOf('✖ レシート', c);
    Caption.issue('OCR の読み違い', '抽出のテストが 4 件とも ✖ — OCR が読み違えた文字をそのまま数字にしている');
    Issue.show(rowsRect(x1, x1 + 3, 900), '4 件とも ✖');
    await readHold(3000);
    Issue.hide();
    const fails = [
      [':12:1', '1., 422 → 422・109%'],
      [':16:1', '3, 280 → 280・「T → ✗・日付 －'],
      [':20:1', '1.860 → 860・「2990… → ✗'],
      [':24:1', '「合」の「計」が抜けて合計 －・10Y対象'],
    ];
    for (const [at, label] of fails) {
      const r = rowOf('test at test\\extract.test.js' + at, c);
      if (r < 0) continue;
      await termScroll(r, { at: 0 });
      Issue.show(rowsRect(r + 5, r + 6, 1100), label);
      await readHold(2300);
      Issue.hide();
    }
    // the fix: normalize.js tolerant of the misreads, and the amounts checked by calculation
    await panel(0);
    await openAt('src/normalize.js', { top: 0 });
    await say('直す：金額・税率・登録番号を、OCR の読み違いに強く（¥ の読み違い・桁区切り・1 → i・T → 「）');
    await replaceAll('src/normalize.js', F['src/normalize.js']);
    await frameLines('src/normalize.js', '¥ は \\', '金額の先頭の 1 は', '読み違いのパターン', { ms: 2800 });
    await frameLines('src/normalize.js', "const s = half(line).replace(", 'const all = [...s.matchAll', '3 桁区切り（. , 「., 」）を数字に', { ms: 2600 });
    await frameLines('src/normalize.js', '/** 登録番号：', 'const m = half(text).match', 'T の位置に「 や 丁が来てもよい', { ms: 2200 });
    await openAt('src/extract.js', { top: 30 });
    const X = 'src/extract.js';
    let t = Code.text(X).split('\n');
    const tl = t.findIndex((l) => l.includes('const totalLine'));
    await Code.clickAt(tl, t[tl].indexOf('|ご請求金額'), {});
    await Code.type([{ direct: '|^' }, JA['合'], { direct: '(?=\\s)' }], { kps: 20 });
    await Code.lineAfter('if (!doc.date) doc.warnings.push', 'checkAmounts(doc);', { kps: 24 });
    t = Code.text(X).split('\n');
    const last = t.length - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, t[last].length, {});
    const V2 = nl(SRC.v2[X]);
    await Code.paste(V2.slice(V2.indexOf('\n\nconst floorTax')), { after: 300 });
    await Code.save();
    check(X, SRC.v2[X], 'extract v2');
    await frameLines(X, 'function checkAmounts', 'doc.total = sum;', '消費税は計算値と、合計は税率ごとの和と比べる（違えば要確認）', { ms: 3000 });
    await panel(3);
    await npmTest(OUT.t2);
    mark('test2');
    c = cmdRow();
    await termScroll(c, { at: 0 });
    const ok3 = rowOf('✔ レシート', c);
    Issue.ok(rowsRect(ok3, ok3 + 3, 900), '3 件は ✔', {});
    await readHold(1800);
    Issue.hide();
    const r2 = rowOf('test at test\\extract.test.js:16:1', c);
    await termScroll(r2, { at: 0 });
    Caption.issue('和暦', '残り 1 件：タクシーの領収書の日付が取れない —「令和8年11月4日」（和暦）に対応していない');
    Issue.show(rowsRect(r2 + 5, r2 + 6, 1100), '日付 － ← 令和8年11月4日');
    await readHold(3200);
    Issue.hide();
    // the fix: 和暦
    await panel(0);
    await openAt(X, { top: 0 });
    t = Code.text(X).split('\n');
    const blank = t.findIndex((l, i) => l === '' && (t[i + 1] || '').startsWith('const pad'));
    await Code.newLineAfter(blank);
    await Code.type(script(['const ERAS = { 令和: 2018, 平成: 1988, R: 2018, H: 1988 };'], ''), { kps: 26 });
    t = Code.text(X).split('\n');
    const west = t.findIndex((l) => l.includes('if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;'));
    await Code.newLineAfter(west);
    const W3 = nl(F[X]).split('\n');
    const w0 = W3.findIndex((l) => l.includes('// 和暦：'));
    await Code.type(script(W3.slice(w0, w0 + 3), t[west]), { kps: 30 });
    await Code.save();
    check(X, F[X], 'extract v3');
    await frameLines(X, '// 和暦：', "(m[2] === '元'", '令和・平成（元年も）→ 西暦', { ms: 2600 });
    await panel(3);
    await npmTest(OUT.t3);
    mark('test3');
    c = cmdRow();
    const p7 = rowOf('ℹ pass 7', c);
    Caption.fixed('7 件とも ✔：OCR の読み違い・和暦・登録番号の検査用数字');
    Issue.ok(rowsRect(rowOf('✔ レシート', c), p7 + 1, 900), 'pass 7・fail 0');
    await readHold(3000);
    Issue.hide();
  });

  /* 5 — account suggestion and the journal */
  scene('journal', async () => {
    Caption.step(5);
    W11.skipTo('12:41');
    await panel(0);
    await openAt('data/history.csv', { top: 0 });
    await say('過去の仕訳（架空）：同じ取引先・同じ税率でいちばん多い勘定科目を候補にする');
    await frameLines('data/history.csv', '2026-09-03,ことりマート,消耗品費', '2026-09-03,ことりマート,会議費', 'ことりマート：10% は消耗品費、8% は会議費', { ms: 2600 });
    await newFile('src/classify.js', F['src/classify.js'], { type: [['const counts = {};', 'if (best) return']], kps: 34 });
    await frameLines('src/classify.js', 'const RULES = [', '];', '初めての取引先は店名・品名のキーワードから', { ms: 2400 });
    await frameLines('src/classify.js', "return { account: '雑費'", null, '決められなければ雑費（要確認）', { ms: 1800 });
    await say('仕訳：税率ごとに 1 行。現金払いは現金、クレジット・請求書払いは未払金。CSV は UTF-8（BOM 付き）');
    await newFile('src/journal.js', F['src/journal.js']);
    await frameLines('src/journal.js', 'const CREDIT', 'const TAX_LABEL', '貸方・税区分（8% は軽減）', { ms: 2400 });
    await newFile('test/journal.test.js', F['test/journal.test.js']);
    await frameLines('test/journal.test.js', "test('10% と 8% が混ざる", ']);', 'レシート 1 枚 → 2 行の仕訳', { ms: 2200 });
    await panel(3);
    await npmTest(OUT.t4);
    mark('test4');
    const c = cmdRow();
    await termScroll(rowOf('✔ レシート', c), { at: 2 });
    Issue.ok(rowsRect(rowOf('✔ 10% と 8%', c), rowOf('ℹ pass 11', c), 900), '11 件 ✔');
    await readHold(2600);
    Issue.hide();
  });

  /* 6 — the review screen: upload, read, check, confirm */
  scene('app', async () => {
    Caption.step(6);
    W11.skipTo('13:05');
    await panel(0);
    addDirs(['public']);
    addFiles(['server.js', 'src/pipeline.js', 'public/index.html', 'public/app.css', 'public/app.js']);
    await openAt('src/pipeline.js', { top: 0 });
    await say('確認画面：アップロードされた画像を 1 枚ずつ「前処理 → OCR → 抽出 → 勘定科目の候補と仕訳」');
    await frameLines('src/pipeline.js', 'export async function readDocument', 'return { pre, ocr', 'pipeline', { ms: 2400 });
    await openAt('server.js', { top: 22 });
    await frameLines('server.js', 'function enqueue', 'console.log(`読み取り', '1 枚ずつ順番に（OCR は CPU を使う）', { ms: 2400 });
    await panel(1);
    const log = DATA.log || [];
    const up = log.findIndex((l) => l.startsWith('確認画面'));
    await run('npm start', [500, ...plain(log.slice(0, up + 1))], { kps: 22, noPrompt: true });   // the server keeps running
    // Chrome: the review screen
    await Win.switchTo('browser');
    await Browser.newTab('app');
    await Browser.typeUrl('localhost:3300');
    await RJ.app('empty', { load: 600 });
    await say('確認画面（開発環境 localhost:3300）：画像を追加すると、順番に読み取る');
    await clickUi(RJ.el('.rj-qh .rj-btn'), { after: 120 });
    await RJ.pick({
      folder: ['PC', 'ローカル ディスク (C:)', 'dev', 'receipt-journal', 'samples'],
      files: Object.keys(SIZE).sort().map((name) => ({ name, date: '2026/11/04 21:12', type: /\.jpg$/.test(name) ? 'JPG ファイル' : 'PNG ファイル', size: SIZE[name] })),
      pick: ['mart-20261104.png', 'taxi-20261104.png', 'invoice-hinata-1031.png', 'cafe-photo-20261102.jpg'],
    });
    await RJ.app('reading-1', { after: 0 });
    mark('reading');
    await say('4 枚を順番に読み取り中（OCR は PC の中・WebAssembly）', 2200);
    await RJ.app('reading-3', { after: 0 });
    await readHold(2000);
    await RJ.app('mart', { after: 300 });
    // the receipt with two rates
    await say('スーパーのレシート：10% と 8%（軽減税率）を分けて、仕訳も 2 行。勘定科目は過去の仕訳から');
    const tbl = () => RJ.el('#form .rj-tbl');
    await hold(SR(tbl, 4), '10% ¥928（消費税 ¥84）・8% ¥494（¥36）', 2600);
    const jt = () => WP.els('#form .rj-tbl')[1];
    await hold(SR(jt, 4), '消耗品費・会議費（過去の仕訳 3 件・2 件）', 2600);
    await clickUi(RJ.el('#confirm'), { after: 100 });
    await RJ.app('mart-done', { after: 200 });
    await hold(SR(() => RJ.el('.rj-done'), 4), '仕訳帳に登録', 1400);
    await clickUi(RJ.el('#next'), { after: 100 });
    await RJ.app('taxi', { after: 200 });
    await say('タクシー：和暦の日付は 2026-11-04 に。初めての取引先なので、キーワード「タクシー」から旅費交通費');
    const dateBox = () => WP.els('#form .rj-f')[1];
    await hold(SR(dateBox, 4), '令和8年11月4日 → 2026-11-04', 2200);
    await hold(SR(() => RJ.el('#form .rj-src'), 4), 'キーワード「タクシー」→ 旅費交通費', 2200);
    await clickUi(RJ.el('#confirm'), { after: 100 });
    await RJ.app('taxi-done', { after: 200 });
    await clickUi(RJ.el('#next'), { after: 100 });
    await RJ.app('invoice', { after: 200 });
    await say('請求書：税抜 18,600 円＋消費税 1,860 円 = 20,460 円。請求書払いなので貸方は未払金');
    await hold(SR(() => WP.els('#form .rj-tbl')[1], 4), '消耗品費 ¥20,460・未払金', 2400);
    await clickUi(RJ.el('#confirm'), { after: 100 });
    await RJ.app('invoice-done', { after: 200 });
    await clickUi(RJ.el('#next'), { after: 100 });
    await RJ.app('cafe', { after: 200 });
    mark('cafe');
    // the photo: 要確認
    await say('写真のレシートは「要確認 1」：内消費税を 50 円と読んだが、対象額 1,650 円からの計算では 150 円');
    await hold(SR(() => RJ.el('.rj-warn'), 4), '読み取り 50 円 → 計算値 150 円', 3000, true);
    await clickUi(RJ.el('[data-img="pre"]'), { after: 100 });
    await RJ.app('cafe-pre', { after: 200 });
    await say('前処理後の画像で確かめる：内消費税は ¥150。計算値が正しい（傾き −3.4° を補正）');
    await hold(imgPart(() => RJ.el('.rj-img img'), 0.08, 0.7, 0.92, 0.75), '（内消費税 ¥150）', 2600);
    await say('会議費は摘要に目的と人数も書いておく');
    await RJ.type('memo', [{ direct: ' ' }, { r: 'uchiawase', segs: ['打ち合わせ'] }, { direct: ' ' }, { r: '2mei', segs: ['2名'] }], { end: true, ax: 0.6, kps: 12 });
    await clickUi(RJ.el('.rj-ocr summary'), { after: 100 });
    await RJ.app('cafe-ocr', { after: 200 });
    const li = () => WP.els('.rj-ocr li');
    await say('OCR のテキスト：確信度の低い行は赤。「yi50」は ¥150 の ¥1 を y・i と読んだもの');
    const liRect = (a, b) => () => { const L = li(); if (L.length <= b) return null; const x = screenRect(L[a]), y = screenRect(L[b]); return { left: x.left - 3, top: x.top - 3, width: x.width + 6, height: y.bottom - x.top + 6 }; };
    await hold(liRect(7, 8), '49（10Y対象）・79（内消費税 yi50）', 2800);
    await clickUi(RJ.el('#confirm'), { after: 100 });
    await RJ.app('cafe-done', { after: 200 });
    await hold(SR(() => RJ.el('.rj-done'), 4), '4 枚とも確定', 1600);
  });

  /* 7 — the journal, the CSV, git */
  scene('csv', async () => {
    Caption.step(7);
    W11.skipTo('13:38');
    await clickUi(RJ.el('.rj-tabs a[data-view="journal"]'), { after: 100 });
    await RJ.app('journal', { after: 200 });
    mark('journal');
    await say('仕訳帳：5 行（レシートは税率ごとに 2 行）。インボイスはすべて「適格」（登録番号の検査用数字が一致）');
    await hold(SR(() => RJ.el('.rj-journal .rj-tbl tbody'), 4), '5 行・合計 ¥26,812', 2800);
    await hold(SR(() => RJ.text('.rj-journal td', /打ち合わせ 2名/), 4), '摘要（打ち合わせ 2名）', 1800);
    await clickUi(RJ.el('.rj-journal .rj-btn'), { after: 100 });
    await Browser.download('journal-import.csv', '1 KB', { hold: 1800 });
    // VS Code: the server's log (printed while Chrome was in front), the CSV, git
    const log = DATA.log || [];
    const up = log.findIndex((l) => l.startsWith('確認画面'));
    Term.lines.push(...plain(log.slice(up + 1).filter((l, i, a) => !(l === '' && i === a.length - 1))));
    Term.render(null);   // the server is still running: no prompt
    await Win.switchTo('code');
    $('#vsPanel').classList.remove('xl');
    if (Code.ins) { Code.ins = null; Code.render(); }
    await Code.panel(true, { tall: true });
    Term.render(null);
    Caption.set('確認画面のサーバーのログ：1 枚ごとの読み取りの秒数・確信度・要確認、確定した仕訳、CSV の書き出し');
    await termScroll(rowOf('読み取り mart'), { at: 1 });
    Issue.ok(rowsRect(rowOf('読み取り mart'), rowOf('CSV を書き出し'), 900), 'サーバーのログ：4 枚の読み取り・確定・CSV', {});
    await readHold(2600);
    Issue.hide();
    Term.clear();   // a new terminal for the commands (the server keeps running in the first one)
    await run('code $HOME\\Downloads\\journal-import.csv', [], { kps: 26 });
    const CSV = 'Downloads/journal-import.csv';
    Code.addFile(CSV, String(DATA.csv || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n$/, ''), { silent: true });
    Code.files[CSV].enc = 'UTF-8 with BOM';
    Code.files[CSV].crlf = true;
    Code.show(CSV, { top: 0 });
    await panel(0);
    await say('会計ソフト取込用の CSV（UTF-8・BOM 付き・CRLF）：伝票日付・借方勘定科目・税区分・インボイス・貸方・登録番号・摘要');
    await hold(linesRect(0, 5, 1500), '5 行の仕訳', 2600);
    await hold(SR(() => document.querySelector('#vsEnc'), 4), 'UTF-8 with BOM', 1600);
    await panel(1);
    const msg = 'git add -A; git commit -m "OCR（tesseract.js）・写真の前処理・項目の抽出・仕訳 CSV・確認画面"';
    await run(cmdScript(msg), plain(OUT.git.slice(0, 7)).concat(['…']), { kps: 28, shown: esc(msg) });
    Code.clearStatus();
    Issue.ok(rowsRect(rowOf('[main'), rowOf('[main') + 1, 900), 'コミット', {});
    await readHold(2000);
    Issue.hide();
    mark('end');
    Caption.allDone();
    Caption.set('receipt-journal：tesseract.js（日本語）で PC の中だけで読み取り、写真の前処理・読み違いに強い抽出・登録番号の検査・税率ごとの仕訳・確認画面・CSV まで（データはすべて架空）');
    await wait(5600);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F).join('') + JSON.stringify(OUT) + JSON.stringify(DATA.log || []) + '打ち合わせ2名',
    async prepare() {
      Term.keep = 400;
      const start = {
        '.gitignore': F['.gitignore'], 'README.md': F['README.md'], 'package.json': SRC.v0['package.json'], 'docs/plan.md': F['docs/plan.md'],
        'data/history.csv': F['data/history.csv'], 'samples/README.md': F['samples/README.md'], 'scripts/make-samples.mjs': F['scripts/make-samples.mjs'],
      };
      const tree = [
        ['data', 'dir', 1], ['data/history.csv'], ['docs', 'dir', 1], ['docs/plan.md'],
        ['samples', 'dir', 1], ['samples/cafe-photo-20261102.jpg'], ['samples/invoice-hinata-1031.png'], ['samples/mart-20261104.png'], ['samples/README.md'], ['samples/taxi-20261104.png'],
        ['scripts', 'dir', 1], ['scripts/make-samples.mjs'], ['.gitignore'], ['package.json'], ['README.md'],
      ];
      Code.init({ ...start }, tree);
      Code.show('docs/plan.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      SAMPLES.forEach(([id, name, w, h, src]) => RJ.img(id, 'samples/' + name, src, { add: true, title: `${name} (${w}×${h})` }));
      Browser.activate('s1');
      await WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
