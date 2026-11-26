/*
 * Timeline: a BtoB payment reconciliation system (self-developed; companies, bank and amounts are fictional) — the core
 * of it, ~8.5 minutes:
 *   the requirements and the tables (PostgreSQL = PGlite served as a database server) → the bank's 振込入金通知 in the
 *   全銀協 fixed-length format (200-byte records, Shift_JIS) read field by field (mistake 1: the fields cut one byte
 *   late) → payer names normalised and matched to customers (mistake 2: the dakuten left as a separate character) →
 *   reconciliation against open invoices: exact, combinations (bounded subset sum), partial / over payments
 *   (mistake 3: a payment with the transfer fee deducted taken for a partial one) → the review page → the journal CSV.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output and the CSV
 * (js/runs.js), every screen of the review page (js/site-snapshot.js) — tools/snapshots/sys-invoice-reconcile/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out } = window.Salon;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const SAMPLE = 'samples/nyukin_20261105.txt';
  const CSV = 'out/journal_20261105.csv';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'バイトの倍数ではありません（': { r: 'baitonobaisuudehaarimasen(', segs: ['バイトの', '倍数では', 'ありません（'] },
    'バイト）': { r: 'baito)', segs: ['バイト）'] },
    'ー': { r: '-', raw: true },
    '・': { r: '/', raw: true },
    '半角カナ': { r: 'hankakukana', segs: ['半角', 'カナ'] },
    '→': { r: 'migi', segs: [{ c: ['右', '→'], p: 1 }] },
    '全角カナ（': { r: 'zenkakukana(', segs: ['全角', 'カナ（'] },
    '：濁点・半濁点も前の文字と合わせて': { r: ':dakuten/handakutenmomaenomojitoawasete', segs: ['：', '濁点・', '半濁点も', '前の', '文字と', '合わせて'] },
    '文字に）': { r: 'mojini)', segs: ['文字に）'] },
    '濁点・半濁点は前の文字と合わせて': { r: 'dakuten/handakutenhamaenomojitoawasete', segs: ['濁点・', '半濁点は', '前の', '文字と', '合わせて'] },
    '文字に': { r: 'mojini', segs: ['文字に'] },
    'デモシヨウカイ': { r: 'demoshiyoukai', segs: ['デモシヨウカイ'] },
    'サンプルコウギヨウ': { r: 'sanpurukougiyou', segs: ['サンプルコウギヨウ'] },
    'よくある振込手数料（先方が差し引いて振り込むことがある額）': [{ r: 'yokuarufurikomitesuuryou(', segs: ['よくある', '振込', '手数料（'] }, { r: 'senpougasashihiitefurikomukotogaarugaku)', segs: ['先方が', '差し引いて', '振り込む', 'ことがある', '額）'] }],
    '先方が振込手数料を差し引いて振り込んだもの': [{ r: 'senpougafurikomitesuuryouwo', segs: ['先方が', '振込', '手数料を'] }, { r: 'sashihiitefurikondamono', segs: ['差し引いて', '振り込んだ', 'もの'] }],
    '振込手数料': { r: 'furikomitesuuryou', segs: ['振込', '手数料'] },
    '円を差し引いて入金': { r: 'enwosashihiitenyuukin', segs: ['円を', '差し引いて', '入金'] },
    '先方が振込手数料を差し引いた入金は、手数料を付けて消込': [{ r: 'senpougafurikomitesuuryouwo', segs: ['先方が', '振込', '手数料を'] }, { r: 'sashihiitanyuukinha,', segs: ['差し引いた', '入金は、'] }, { r: 'tesuuryouwotuketekeshikomi', segs: ['手数料を', '付けて', '消込'] }],
  };
  /**
   * typing script for whole lines (as they should end up): Enter + the editor's auto-indent, then the text — ASCII
   * typed, Japanese through the IME (JA), a bank name in half-width kana pasted (copied from the terminal)
   */
  function code(lines, o = {}) {
    const out = [];
    let prev = o.after != null ? o.after : null;
    for (const line of lines) {
      const ind = line.match(/^ */)[0].length, body = line.slice(ind);
      if (prev != null) {
        out.push({ key: 'Enter' });
        const auto = K.indentAfter(prev, '  ').length;
        if (auto > ind) out.push({ key: 'Backspace', n: auto - ind });
        else if (auto < ind) out.push({ direct: ' '.repeat(ind - auto) });
      } else if (ind) out.push({ direct: ' '.repeat(ind) });
      const re = /([｡-ﾟ][｡-ﾟ()-]*)|([^\x00-\x7f｡-ﾟ]+(?:[0-9]+[^\x00-\x7f｡-ﾟ]+)*)/g;
      let last = 0, m;
      while ((m = re.exec(body))) {
        if (m.index > last) out.push({ direct: body.slice(last, m.index) });
        if (m[1]) out.push({ paste: m[1] });
        else {
          const c = JA[m[2]];
          if (!c) throw new Error('no IME entry for 「' + m[2] + '」');
          [].concat(c).forEach((x) => out.push(x));
        }
        last = re.lastIndex;
      }
      if (last < body.length) out.push({ direct: body.slice(last) });
      prev = line;
    }
    return out;
  }

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 1000, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  async function termScroll(re, ms = 700, above = 44) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[ls.length - 1].offsetTop - box.offsetTop - above);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('rv').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('rv', sel);
  async function selectWhole(line) { await Code.dragSelect(line, 0, Code.files[Code.active].lines[line].length); }
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) return;
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  async function typeAfterLine(line, lines, o = {}) {
    await Code.reveal(line, 500);
    await Code.newLineAfter(line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 20 });
  }
  const lastLine = (re) => { const L = Code.files[Code.active].lines; for (let i = L.length - 1; i >= 0; i--) if (re.test(L[i])) return i; return -1; };
  async function again(cmd, out, o = {}) {
    Term.render(`<span class="tw2">${D.esc(cmd)}</span><span class="caret"></span>`);
    await Keycap.show(['↑'], 500);
    await wait(300);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + `<span class="tw2">${D.esc(cmd)}</span>`);
    Term.render(null);
    await Term.out(out, o);
    Term.render(o.noPrompt ? null : '<span class="caret"></span>');
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** a click in the review page (a form sent), then the page as the app drew it after that */
  async function step(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    Browser.loading('rv', true);
    await wait(o.ms || 350);
    App.swap('rv', key);
    Browser.loading('rv', false);
    await wait(o.after != null ? o.after : 500);
  }
  const reviewLog = (from, to) => Out('review').slice(from, to);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the requirements and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：BtoB の請求・入金消込（Node.js + TypeScript + PostgreSQL）。会社・銀行・金額はすべて架空');
    await hoverLine('BtoB の請求・入金消込', { ax: 0.4, hold: 1700 });
    await hoverLine('npm run import', { ax: 0.35, hold: 1100 });
    await hoverLine('npm run reconcile', { ax: 0.35, hold: 1100 });
    await hoverLine('npm run review', { ax: 0.35, hold: 1000 });
    await hoverLine('全銀協フォーマットに沿って作ったサンプルデータ', { ax: 0.45, hold: 1800 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('経理の要件：銀行の振込入金通知（全銀協フォーマット）を取り込み、振込名義から得意先を特定して、請求と消し込む');
    await hoverLine('固定長 200 バイト', { ax: 0.4, hold: 1700 });
    await hoverLine('振込依頼人名は銀行の表記', { ax: 0.45, hold: 1900 });
    await hoverLine('振込手数料を差し引いた額', { ax: 0.4, hold: 1500 });
    await hoverLine('一部入金・過入金', { ax: 0.4, hold: 1300 });
    await Code.openFile('db/migrations/001_init.sql', { top: 0 });
    Caption.set('テーブル：得意先・過去の振込名義・請求・入金（照会番号で二重取り込みを防ぐ）・消込。金額はすべて円の整数');
    await hoverLine('CREATE TABLE payer_aliases', { hold: 1300 });
    await hoverLine('amount      integer NOT NULL', { ax: 0.4, hold: 1200 });
    await Code.scrollTo(18, 800);
    await hoverLine('UNIQUE (booked_on, ref)', { hold: 1300 });
    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('開発用データ：得意先 6 社（すべて架空）、前回確認した親会社の名義、未消込の請求 12 件');
    await hoverLine("('C002', 'サンプル工業株式会社'", { ax: 0.4, hold: 1300 });
    await hoverLine("('ダミーホールデイングス', 'C005')", { ax: 0.45, hold: 1500 });
    await hoverLine("('INV-2610-006'", { ax: 0.4, hold: 1100 });
    await Code.openFile('src/db.ts', { top: 0 });
    Caption.set('接続：普通の PostgreSQL と同じく pg の接続プール。PGlite は 1 セッションなので接続は 1 本、トランザクションは BEGIN〜COMMIT');
    await hoverLine('export const db = new pg.Pool', { ax: 0.4, hold: 1700 });
    await hoverLine("await c.query('ROLLBACK');", { ax: 0.35, hold: 1300 });
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    Caption.set('開発用の PostgreSQL：PGlite（WebAssembly で動く PostgreSQL）をデータベースサーバーとして起動');
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(600);
    await TT.add('powershell');
    await Term.run('npm run db:reset', Out('dbReset'), { gap: 110 });
    Issue.ok(termRows(/PostgreSQL 19|001_init|seed\.sql/, 1000, 6), 'PostgreSQL 19.0（PGlite）');
    await readHold(2400);
    Issue.hide();
  });

  /* 2 — the bank file (mistake 1: the fields cut one byte late) */
  scene('zengin', async () => {
    Caption.step(2);
    skip('16:44');
    await Code.panel(false);
    await Code.openFile(SAMPLE, { top: 0 });
    Code.lineCls[0] = 'pii-line'; Code.render();
    Caption.set('取り込む振込入金通知（全銀協フォーマットで作ったサンプル・架空のデータ）。UTF-8 として開くと半角カナが文字化け');
    await hoverUi(Code.lineEl(1), { ax: 0.35, hold: 1700 });
    Caption.set('Shift_JIS のファイル：ステータスバーの文字コード →「エンコード付きで再度開く」→ Shift JIS');
    await clickUi('#vsEnc', { after: 80 });
    await Code.quickPick([['エンコード付きで再度開く', ''], ['エンコード付きで保存', '']], 'エンコード付きで再度開く', { placeholder: 'アクションの選択' });
    await Code.quickPick([['UTF-8', 'utf8'], ['Japanese (Shift JIS)', 'shiftjis'], ['Japanese (EUC-JP)', 'eucjp'], ['UTF-16 LE', 'utf16le'], ['Western (Windows 1252)', 'windows1252']], 'Japanese (Shift JIS)', { placeholder: 'ファイルのエンコードの選択', look: 800 });
    Code.files[SAMPLE].enc = 'Shift JIS';
    $('#vsEnc').textContent = 'Shift JIS';
    Code.setText(SAMPLE, F.sample.sjis);
    Code.lineCls[0] = 'pii-line'; Code.render();
    await wait(500);
    Caption.set('1 行 200 バイト：ヘッダー（1・自社の口座はぼかし）→ データ（2）が入金 1 件ずつ → トレーラ（8）件数と合計 → エンド（9）');
    await hoverUi(Code.lineEl(0), { ax: 0.2, hold: 1200 });
    await hoverUi(Code.lineEl(1), { ax: 0.25, hold: 1500 });
    await hoverUi(Code.lineEl(5), { ax: 0.25, hold: 1300 });
    await hoverUi(Code.lineEl(9), { ax: 0.1, hold: 1300 });
    await hoverUi(Code.lineEl(10), { ax: 0.05, hold: 900 });
    await Code.openFile('scripts/make-sample.ts', { top: 0 });
    Code.lineCls[Code.find("'1' + '01' + '0' + DAY").line] = 'pii-line'; // the header record: the (fictional) account number blurred
    Code.render();
    Caption.set('サンプルは公開されている全銀協フォーマットのレコード長・項目順で作ったもの（銀行コード 9999・銀行名も架空）');
    await hoverLine("const DAY = '081105'", { ax: 0.35, hold: 1600 });
    await hoverLine('// ヘッダー：データ区分', { ax: 0.35, hold: 1800 });
    await hoverLine("'2' + ref + DAY + DAY", { ax: 0.4, hold: 1800 });
    await hoverLine("'8' + n(ROWS.length, 6)", { ax: 0.35, hold: 1400 });

    await Code.openFile('src/zengin.ts', { top: 0 });
    Caption.set('データレコードの項目は、仕様書の「位置（1 から数える）」と「バイト数」のまま表に');
    await hoverLine("{ name: 'amount', pos: 20, len: 10 }", { ax: 0.45, hold: 1600 });
    await hoverLine("{ name: 'payer', pos: 50, len: 48 }", { ax: 0.45, hold: 1500 });
    await hoverLine("{ name: 'total', pos: 8, len: 12 }", { ax: 0.45, hold: 1400 });
    Caption.set('200 バイトずつ読み、データ（2）は項目に切り出して、トレーラ（8）は入金額合計を取る');
    const t1 = Code.find('// TODO: 200 バイトずつ').line;
    await selectWhole(t1);
    await Code.type(code(F.typed.parse), { kps: 15 });
    const t2 = Code.find('// TODO').line;
    await selectWhole(t2);
    await Code.type(code(F.typed.fields), { kps: 14 });
    await Code.save();
    check('src/zengin.ts', F.want['src/zengin.ts'][0], 'zengin');
    await Code.openFile('tests/zengin.test.ts', { top: 0 });
    Caption.set('テスト：サンプルの 1 件目は 照会番号 000101・勘定日 2026-11-05（令和 8 年）・330,000 円・ｶ)ﾃﾞﾓｼﾖｳｶｲ');
    await hoverLine("{ ref: '000101', bookedOn: '2026-11-05'", { ax: 0.5, hold: 1800 });
    await Code.panel(true, { tall: true });
    await Term.run('npm test', Out('test0'), { gap: 40 });
    await termScroll(/\+\s+amount: 3300000/, 700, 64);
    Caption.issue('位置ずれ', '金額が 10 倍（3,300,000）、勘定日が 2099-10-50、名義の先頭の「ｶ」が欠けている');
    Issue.show(termRows(/^\s*[+-]\s+(amount|bookedOn|payer|ref):/), '1 バイトずれて切り出している');
    await wait(3000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：仕様書の位置は 1 から、Buffer は 0 から数える → 位置 - 1 から切り出す');
    await Code.openFile('src/zengin.ts');
    const sl = Code.find(F.SLICE_BAD).line;
    await Code.reveal(sl, 500);
    Issue.show(linesRect(sl, sl, 900), 'pos は 1 から数えた位置', { below: true });
    await wait(2200);
    Issue.hide();
    await Code.overwrite(F.SLICE_BAD, F.SLICE_OK, { kps: 11 });
    await Code.save();
    check('src/zengin.ts', F.want['src/zengin.ts'][1], 'zengin-fix');
    Code.lineCls[sl] = 'good'; Code.render();
    await again('npm test', Out('test1'), { gap: 45 });
    Caption.fixed('位置を 1 つ前から切り出すように直して、8 件とも合格（金額・勘定日・名義が仕様どおりに読めた）');
    Issue.ok(termRows(/ℹ pass 8|ℹ fail 0/, 1000, 12), '8 件とも合格');
    await readHold(2200);
    Issue.hide();
    delete Code.lineCls[sl]; Code.render();
  });

  /* 3 — payer names → customers (mistake 2: the dakuten left as a separate character) */
  scene('names', async () => {
    Caption.step(3);
    skip('17:08');
    await Code.panel(false);
    await Code.openFile('src/kana.ts', { top: 0 });
    Caption.set('振込名義は銀行の表記：半角カナ・長音は「-」・小さい文字は大きく・法人格は「ｶ)」「(ｶ」→ 得意先のカナと同じ形にそろえる');
    await hoverLine('const LONG', { ax: 0.4, hold: 1300 });
    await hoverLine('const SMALL:', { ax: 0.4, hold: 1300 });
    await hoverLine("const ENTITY = 'カ|ユ|ド", { ax: 0.4, hold: 1500 });
    const t = Code.find('// TODO').line;
    await selectWhole(t);
    await Code.type(code(F.typed.kana), { kps: 13 });
    await Code.save();
    check('src/kana.ts', F.want['src/kana.ts'][0], 'kana');
    await hoverLine('.replace(SMALL_RE, (c) => SMALL[c])', { ax: 0.4, hold: 1400 });
    await hoverLine(".replace(ENTITY_RE, '')", { ax: 0.4, hold: 1300 });
    await Code.openFile('src/match.ts', { top: 0 });
    Caption.set('得意先の特定：前回確認した名義（親会社など）を先に、なければ得意先のカナと照合');
    await hoverLine('export function findCustomer', { ax: 0.4, hold: 1500 });
    await hoverLine('const alias = dir.aliases.get(payer)', { ax: 0.4, hold: 1200 });
    await Code.openFile('scripts/import.ts', { top: 0 });
    Caption.set('取り込み：明細の合計がトレーラの入金額合計と合うか確かめてから、名義をそろえて得意先を判定し、入金として保存');
    await hoverLine('if (sum !== total) throw new Error', { ax: 0.4, hold: 1800 });
    await hoverLine('const hit = findCustomer(payer, dir);', { ax: 0.4, hold: 1300 });
    await hoverLine('ON CONFLICT (booked_on, ref) DO UPDATE', { ax: 0.4, hold: 1800 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('npm run import -- ' + SAMPLE, Out('import1'), { gap: 90 });
    Caption.issue('照合もれ', '濁点のある名義が「テ゛モシヨウカイ」のように濁点が別の文字のまま → 4 件が得意先と一致しない');
    Issue.show(termRows(/得意先が見つからない/, 1100, 10), 'テ゛ ≠ デ');
    await wait(3000);
    Issue.hide();

    Caption.set('まず、銀行の名義をそのままテストに：ターミナルからコピーして貼り付け');
    await Code.panel(false);
    await Code.openFile('tests/kana.test.ts', { top: 0 });
    const end = lastLine(/^\}\);$/);
    await typeAfterLine(end, F.typed.dakuTest, { kps: 14 });
    await Code.save();
    check('tests/kana.test.ts', F.want['tests/kana.test.ts'], 'kana-test');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', Out('test2'), { gap: 40 });
    Issue.show(termRows(/actual: 'テ゛|expected: 'デ/, 1000, 12), "'テ゛モシヨウカイ'");
    await wait(2400);
    Issue.hide();
    Caption.set('原因：1 文字ずつの変換表だと、半角の濁点「ﾞ」が独立した「゛」になる → NFKC で前の文字と合わせて 1 文字に');
    await Code.openFile('src/kana.ts', { top: 0 });
    const a = Code.find('/** 半角カナ → 全角カナ */').line;
    Issue.show(linesRect(a + 1, a + 3, 1300), '1 文字ずつの置き換え', { below: true });
    await wait(2400);
    Issue.hide();
    await Code.selectLines(a, a + 3);
    await Code.type(code(F.typed.kanaFix), { kps: 14 });
    await Code.save();
    check('src/kana.ts', F.want['src/kana.ts'][1], 'kana-fix');
    await again('npm test', Out('test3'), { gap: 40 });
    Issue.ok(termRows(/ℹ pass 9|ℹ fail 0/, 1000, 12), '9 件とも合格');
    await readHold(1600);
    Issue.hide();
    Caption.set('取り込み直し（同じ明細は勘定日 + 照会番号で上書き：まだ消し込んでいなければ得意先を判定し直す）');
    await Term.run('npm run import -- ' + SAMPLE, Out('import2'), { gap: 90 });
    Caption.fixed('濁点・半濁点のある名義も一致。親会社名義は「過去の名義」から特定、見覚えのない 1 件は確認画面へ');
    Issue.ok(termRows(/→ /, 1100, 9), '7 件の得意先を特定');
    await readHold(2800);
    Issue.hide();
    const rows = [...$('#vsTerm').children].slice(-10);
    const alias = rows.find((e) => /過去の名義/.test(e.textContent));
    if (alias) await hoverUi(alias, { ax: 0.6, hold: 1800 });
    const unknown = rows.find((e) => /得意先が見つからない/.test(e.textContent));
    if (unknown) await hoverUi(unknown, { ax: 0.6, hold: 1600 });
  });

  /* 4 — reconciliation (mistake 3: a fee-deducted payment taken for a partial one) */
  scene('reconcile', async () => {
    Caption.step(4);
    skip('17:31');
    await Code.panel(false);
    await Code.openFile('src/reconcile.ts', { top: 0 });
    Caption.set('消込の案：請求 1 件と一致 → 複数の請求のまとめ払い → それ以外（一部入金・過入金）は確認へ');
    await hoverLine('// 請求 1 件とぴったり', { hold: 1300 });
    await hoverLine('const combos = combinations(open, amount, 4)', { ax: 0.4, hold: 1500 });
    await hoverLine('// 一部入金・過入金', { hold: 1300 });
    Caption.set('まとめ払いの組み合わせ：合計がぴったりになる 2〜4 件を全部探す（請求は多くても 12 件・足して超えたら打ち切り）');
    const t = Code.find('// TODO').line;
    await selectWhole(t);
    await Code.type(code(F.typed.combos), { kps: 13 });
    await Code.save();
    check('src/reconcile.ts', F.want['src/reconcile.ts'][0], 'reconcile');
    await hoverLine('if (picked.length === max || sum >= target) return;', { ax: 0.45, hold: 1600 });
    await hoverLine('walk(0, [], 0);', { ax: 0.3, hold: 1200 });
    await Code.openFile('src/ledger.ts', { top: 0 });
    Caption.set('消込の記録：消込の行・請求の消込額・入金の状態を 1 つのトランザクションで（請求額を超える消込は CHECK 制約で止まる）');
    await hoverLine('await transaction(async (tx) => {', { ax: 0.4, hold: 1500 });
    await hoverLine("UPDATE invoices SET paid = paid + $2", { ax: 0.4, hold: 1500 });
    await hoverLine("else await db.query(`UPDATE deposits SET status = 'review'", { ax: 0.4, hold: 1700 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('npm run reconcile', Out('reconcile1'), { gap: 110 });
    Caption.issue('判定ミス', 'サンプル工業の 219,560 円が「一部入金（残り 440 円）」→ 先方が振込手数料 440 円を差し引いて振り込んだ分');
    Issue.show(termRows(/000102/, 1100, 12), '残り 440 円＝振込手数料');
    await wait(3200);
    Issue.hide();
    Caption.set('よくある振込手数料の額を持たせ、請求額から手数料を引いた入金は「手数料を付けて消込」にする');
    await Code.panel(false);
    await Code.openFile('src/reconcile.ts', { top: 0 });
    await typeAfterLine(Code.find('export type Plan').line, F.typed.fees, { kps: 14 });
    await typeAfterLine(Code.find("note: '請求と一致' };").line, F.typed.feeBlock, { kps: 14 });
    await Code.save();
    check('src/reconcile.ts', F.want['src/reconcile.ts'][1], 'reconcile-fix');
    await Code.openFile('tests/reconcile.test.ts', { top: 0 });
    Caption.set('テストにも、手数料を差し引いた入金のケース（220,000 円の請求に 219,560 円）を足す');
    await hoverLine("test('まとめ払い：", { ax: 0.4, hold: 1400 });
    await hoverLine("test('一部入金・過入金は", { ax: 0.4, hold: 1300 });
    await typeAfterLine(lastLine(/^\}\);$/), F.typed.feeTest, { kps: 14 });
    await Code.save();
    check('tests/reconcile.test.ts', F.want['tests/reconcile.test.ts'], 'reconcile-test');
    await Code.panel(true, { tall: true });
    await Term.run('npm test', Out('test4'), { gap: 40 });
    Issue.ok(termRows(/ℹ pass 10|ℹ fail 0/, 1000, 12), '10 件とも合格');
    await readHold(1600);
    Issue.hide();
    await Term.run('npm run reconcile', Out('reconcile2'), { gap: 110 });
    Caption.fixed('219,560 円は「振込手数料 440 円を差し引いて入金」で消込。残る 4 件（組み合わせ 2 通り・一部入金・過入金・得意先不明）は確認画面へ');
    Issue.ok(termRows(/000102/, 1100, 8), '手数料 440 円');
    await readHold(3000);
    Issue.hide();
    for (const ref of ['000103', '000106', '000107', '000108']) {
      const row = [...$('#vsTerm').children].slice(-8).find((e) => e.textContent.includes(ref));
      if (row) await hoverUi(row, { ax: 0.55, hold: 1500 });
    }
  });

  /* 5 — the review page */
  scene('review', async () => {
    Caption.step(5);
    skip('17:55');
    await Code.panel(false);
    await Code.openFile('src/server.ts', { top: 0 });
    Caption.set('確認画面：要確認の入金ごとに案を並べ、担当者が選んだ案で消込。得意先が不明なら、選んだ得意先で消込をやり直す');
    await hoverLine('async function resolve(', { ax: 0.4, hold: 1500 });
    await hoverLine('INSERT INTO payer_aliases', { ax: 0.45, hold: 1800 });
    await hoverLine("if (option) await apply(id, option", { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    await TT.add('review');
    Caption.set('確認画面（Node.js の http サーバー）を起動');
    await Term.run('npm run review', Out('review').slice(0, 5), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000');
    Browser.nav('rv', { url: 'localhost:3000', title: App.title('rv0'), page: 'rv', fav: 'dev' });
    Browser.tab('rv').onShow = () => App.fit('rv');
    Browser.loading('rv', true);
    await App.load('rv', 'rv0');
    Browser.loading('rv', false);
    TT.print('review', reviewLog(5, 7));
    Caption.set('取り込んだ 8 件のうち 4 件は自動で消込済み。残りは担当者が決める');
    await hoverUi(el('.sum'), { ax: 0.5, hold: 1600 });
    await hoverUi(el('#d3 .dp-h'), { ax: 0.4, hold: 1300 });
    Caption.set('テスト製作所の 165,000 円：合計が一致する組み合わせが 2 通り → 支払通知書では 10 月末期日の 2 件');
    await hoverUi(el('#d3 .opt:nth-of-type(2)'), { ax: 0.3, hold: 1400 });
    await hoverUi(el('#d3 .opt'), { ax: 0.3, hold: 1300 });
    await step('#d3 button', 'rv1');
    TT.print('review', reviewLog(7, 9));
    await hoverUi(el('#d6 .dp-h'), { ax: 0.4, hold: 1300 });
    Caption.set('見本建設の 300,000 円は一部入金：請求の残り 140,000 円は未消込のまま');
    await hoverUi(el('#d6 .opt'), { ax: 0.3, hold: 1400 });
    await step('#d6 button', 'rv2');
    TT.print('review', reviewLog(9, 11));
    Caption.set('見覚えのない名義「ｶ)ﾐﾎﾝｸﾞﾙ-ﾌﾟ」：見本建設の親会社 → 得意先を選び、名義を覚えさせる');
    await hoverUi(el('#d8 .payer'), { ax: 0.5, hold: 1500 });
    await clickUi(el('#d8 select'), { kind: 'arrow', after: 400 });
    App.swap('rv', 'rv3a');
    await wait(600);
    await hoverUi(el('#d8 .chk'), { ax: 0.2, hold: 1200 });
    await step('#d8 button', 'rv3', { after: 700 });
    TT.print('review', reviewLog(11, 13));
    Caption.fixed('見本建設に決めると、残っていた 140,000 円の請求とぴったり → 自動で消込（次回からこの名義も自動で特定）');
    Issue.ok(inApp('.done tbody tr:last-child'), '000108 → INV-2610-014');
    await readHold(2400);
    Issue.hide();
    await hoverUi(el('#d7 .dp-h'), { ax: 0.4, hold: 1300 });
    Caption.set('サンプル工業の 100,000 円は過入金：請求 99,000 円を消し込み、1,000 円は前受金に');
    await hoverUi(el('#d7 .opt'), { ax: 0.3, hold: 1400 });
    await step('#d7 button', 'rv4', { after: 700 });
    TT.print('review', reviewLog(13, 15));
    Caption.fixed('確認が必要な入金は 0 件：8 件すべて消込済み');
    Issue.ok(inApp('.empty'), 'すべて消込済み');
    await readHold(2400);
    Issue.hide();
    Caption.set('消込済みの一覧：どの入金をどの請求に充てたか（手数料の差引・まとめ払い・確認済みの理由も）');
    await hoverUi(el('.done tbody tr:nth-child(2)'), { ax: 0.5, hold: 1500 });
    await hoverUi(el('.done tbody tr:nth-child(4)'), { ax: 0.5, hold: 1400 });
    await hoverUi(el('.done tbody tr:nth-child(7)'), { ax: 0.5, hold: 1400 });
    await hoverUi(el('.sum'), { ax: 0.5, hold: 1500 });
    await Win.switchTo('code');
    Caption.set('確認画面のサーバーのログ：担当者の決定ごとに POST → 303 で一覧に戻る');
    Issue.ok(termRows(/POST \/deposits/, 900, 12), 'POST /deposits/… 303');
    await readHold(2400);
    Issue.hide();
  });

  /* 6 — the journal CSV */
  scene('export', async () => {
    Caption.allDone();
    skip('18:14');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    Caption.set('確認画面を止めて（開発用の DB サーバーは接続 1 本）、消込済みの入金を仕訳の CSV に');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await TT.pick('powershell');
    await Code.openFile('src/journal.ts', { top: 0 });
    await hoverLine('const rows: Row[] = [{ no: s.no, date, dr: [...BANK, s.amount]', { ax: 0.4, hold: 1800 });
    await hoverLine("if (s.fee) rows.push(", { ax: 0.4, hold: 1400 });
    await hoverLine("if (s.excess) rows.push(", { ax: 0.4, hold: 1400 });
    await Term.run('npm run export', Out('export'), { gap: 110 });
    Issue.ok(termRows(/journal_20261105|すべて消込済み/, 1000, 4), '借方・貸方とも 1,475,000 円');
    await readHold(2200);
    Issue.hide();
    const at = Code.tree.findIndex((n) => n.path === 'samples');
    Code.tree.splice(at, 0, { path: 'out', dir: true, open: true });
    Code.addFile(CSV, R.csv.replace(/\r\n/g, '\n'));
    Code.files[CSV].crlf = true;
    Code.mark(CSV, 'U');
    await Code.panel(false);
    await Code.openFile(CSV, { top: 0 });
    Caption.set('会計ソフトに取り込む仕訳：普通預金 / 売掛金。手数料の差引は支払手数料、過入金は前受金（伝票ごとに借方 = 貸方）');
    await hoverUi(Code.lineEl(2), { ax: 0.35, hold: 1600 });
    await hoverUi(Code.lineEl(3), { ax: 0.2, hold: 1500 });
    await hoverUi(Code.lineEl(4), { ax: 0.35, hold: 1300 });
    await hoverUi(Code.lineEl(9), { ax: 0.25, hold: 1500 });
    await hoverUi(Code.lineEl(10), { ax: 0.25, hold: 1500 });
    await hoverUi(Code.lineEl(11), { ax: 0.35, hold: 1300 });
    Caption.set('全銀ファイルの取り込みから、名義の名寄せ・自動消込・確認・仕訳まで：金額はすべて円の整数で、テストは 10 件');
    await wait(6400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Code.init(F.files, F.tree);
      Code.files[SAMPLE].crlf = true;
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'rv', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('rv');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
