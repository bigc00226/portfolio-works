/*
 * Timeline: a contract-check aid (self-developed; the contracts and parties are fictional, written by hand; not legal
 * advice) — the core of it, ~7.4 min:
 *   the plan and the data (4 contracts, annotations) → splitting into 第◯条 / 項 / 号 (mistake 1: kanji article numbers
 *   converted one character at a time, 第十二条 → 102; found by the split's own check and a test) → masking with
 *   GiNZA's named entities plus rules (mistake 2: amounts in kanji, 金壱百万円 → 金壱［金額］; found by the evaluation)
 *   → dependency rules for the clauses to read (mistake 3: 「自動的に更新されないものとする」「再委託しないものとする」
 *   flagged; the parse shows ない under the verb → negated()) → the HTML report and pytest.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js) and the report as Chrome shows it
 * (js/site-snapshot.js) — tools/snapshots/ai-contract-check/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, Py } = window.Cp;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const SP = 'contract/split.py', MK = 'contract/mask.py', CK = 'contract/checks.py';
  const REPORT = 'C:/dev/contract-check/reports/system_hoshu.html';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const one = (k, r) => ({ r, segs: [k] });
  const JA = {
    '算用数字（全角も）と漢数字（十二・二十一・百': { r: 'sanyousuuji(zenkakumo)tokansuuji(juuni/nijuuichi/hyaku', segs: ['算用数字', '（全角も）と', '漢数字', '（十二・', '二十一・', '百'] },
    '…）を数に': { r: '...)wokazuni', segs: ['…）を', '数に'] },
    '〇': one('〇', 'zero'), '一': one('一', 'ichi'), '二': one('二', 'ni'), '三': one('三', 'san'), '四': one('四', 'yon'),
    '五': one('五', 'go'), '六': one('六', 'roku'), '七': one('七', 'nana'), '八': one('八', 'hachi'), '九': one('九', 'kyuu'),
    '十': one('十', 'juu'), '百': one('百', 'hyaku'), '千': one('千', 'sen'),
    '金額': one('金額', 'kingaku'), '金': one('金', 'kin'), '円': one('円', 'en'),
    '〇一二三四五六七八九十百千万億壱弐参拾萬': { r: 'zeroichininisanyongorokunanahachikyuujuuhyakusenmanokuichininisanjuuman', segs: ['〇一二三四五六七八九十', '百千万億', '壱弐参拾萬'] },
    '述語が打ち消されているか：〜ない・〜ず（述語にかかる助動詞）と': { r: 'jutsugogauchikesareteiruka:~nai/~zu(jutsugonikakarujodoushi)to', segs: ['述語が', '打ち消されているか', '：', '〜ない・', '〜ず', '（述語に', 'かかる', '助動詞）と'] },
    '〜てはならない。〜なければならない（義務）は打ち消しではない': { r: '~tehanaranai.~nakerebanaranai(gimu)hauchikeshidehanai', segs: ['〜てはならない。', '〜なければならない', '（義務）は', '打ち消しではない'] },
    'ない': one('ない', 'nai'), 'ず': one('ず', 'zu'), 'ぬ': one('ぬ', 'nu'), 'なる': one('なる', 'naru'), 'て': one('て', 'te'),
  };
  const PARSE = { r: 'honkeiyakuha,kikanmanryouwomottesyuuryoushi,jidoutekinikoushinsarenaimonotosuru.', segs: ['本契約は、', '期間満了を', 'もって', '終了し、', '自動的に', '更新されない', 'ものとする。'] };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const row = (key, label) => { const m = plain(key).match(new RegExp('^\\s+' + label + '\\s+(\\d+)\\s+([\\d.]+|-)\\s+([\\d.]+|-)', 'm')); return m ? { n: m[1], p: m[2], r: m[3] } : { n: '?', p: '?', r: '?' }; };
  const piiRow = (key, kind) => { const m = plain(key).match(new RegExp('^\\s+' + kind + '\\s+(\\d+)\\s+([\\d.]+)', 'm')); return m ? { n: m[1], r: m[2] } : { n: '?', r: '?' }; };

  /* ------------------------------------------------------------- helpers (as ai-review-analysis) */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  async function termScroll(re, ms = 700, last = 40) {
    const box = $('#vsTerm');
    const ls = [...box.children].slice(-last).filter((e) => re.test(e.textContent));   // the latest output only
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  async function typeAt(line, lines, o = {}) {
    await Code.reveal(line, 500);
    await Code.newLineAfter(line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 30 });
  }
  const typeAfter = (needle, lines, o) => typeAt(Code.find(needle).line, lines, o);
  async function fillTodo(lines, o = {}) {
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** lines a..b selected and typed over */
  async function replaceLines(first, n, lines, o = {}) {
    const a = Code.find(first).line;
    await Code.reveal(a, 400);
    await Code.selectLines(a, a + n - 1);
    await Code.type(code(lines), { kps: o.kps || 28 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  async function again(cmd, out, o = {}) {
    Term.render(`<span class="tw2">${D.esc(cmd)}</span><span class="caret"></span>`);
    await Keycap.show(['↑'], 500);
    await wait(300);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + `<span class="tw2">${D.esc(cmd)}</span>`);
    Term.render(null);
    await Term.out(out, o);
    Term.render('<span class="caret"></span>');
  }
  async function runSlow(cmd, key, o = {}) {
    const lines = Out(key);
    await Term.run(cmd, [o.ms || 1400, ...lines], { gap: o.gap || 70 });
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, o = {}) {
    Browser.nav('app', { url: App.url(key), title: App.title(key), page: 'app', fav: 'dev' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) { Code.addFile(n.path, texts[n.path] || '', { silent: true }); if (open) Code.status[n.path] = 'U'; }
    Code.renderTree();
    Code.gitBadge();
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the data */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：契約書チェック支援（Python・GiNZA）。契約書・会社・人はすべて架空。法的な助言ではありません');
    await hoverLine('**法的な助言ではありません。**', { ax: 0.35, hold: 3400 });
    Caption.set('条・項・号に分ける → 個人情報を隠す → 係り受けのルールで「確かめる条項」に目印 → 注釈で評価');
    await hoverLine('- **条項の分割**', { ax: 0.3, hold: 1300 });
    await hoverLine('- **個人情報のマスキング**', { ax: 0.3, hold: 1300 });
    await hoverLine('- **注意する条項**', { ax: 0.3, hold: 1500 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('目印は 5 種類。有利・不利や有効かどうかは判断しない（人が読んで確かめる条項を示すだけ）');
    await hoverLine('| 損害賠償の上限なし |', { hold: 1500 });
    await hoverLine('| 自動更新 |', { hold: 1700 });
    await hoverLine('| 承諾なしの再委託 |', { hold: 1700 });
    Caption.set('「自動的に更新されないものとする」「再委託しないものとする」のような否定には目印をつけない');
    await readHold(2400);
    await Code.openFile('data/contracts/web_seisaku.txt', { top: 0 });
    Caption.set('架空の契約書 4 通（業務委託 3・秘密保持 1）。自分で書いたもの。会社名・住所・電話・口座も架空');
    await hoverLine('第2条（委託料）', { ax: 0.3, hold: 1200 });
    await hoverLine('金壱百万円', { ax: 0.4, hold: 1500 });
    Caption.set('最後に署名：住所・会社名・代表者の名前・電話番号。社外に見せるときは隠したい部分');
    await hoverLine('東京都サンプル区', { ax: 0.4, hold: 1600 });
    await hoverLine('代表取締役　山田太郎', { ax: 0.4, hold: 1400 });
    await hoverLine('電話 03-1234-5678', { ax: 0.4, hold: 1200 });
    await Code.openFile('data/contracts/himitsu_hoji.txt', { top: 0 });
    Caption.set('秘密保持契約書は条の番号が漢数字（第一条〜第十二条）。システム保守の契約書は全角数字');
    await hoverLine('第一条（秘密情報）', { ax: 0.3, hold: 1400 });
    await hoverLine('第十二条（協議）', { ax: 0.3, hold: 1700 });
    await Code.openFile('data/gold.json', { top: 0 });
    Caption.set('注釈：目印をつけるべき項（「条-項」）と、隠すべき個人情報を手でつけたもの。これで適合率と再現率を測る');
    await hoverLine('"flags": {"6-2"', { ax: 0.4, hold: 1700 });
    await hoverLine('["山田太郎", "人名"]', { ax: 0.45, hold: 1500 });
  });

  /* 2 — the clauses (mistake 1: kanji article numbers) */
  scene('split', async () => {
    Caption.step(2);
    skip('07:08');
    await collapse('data');
    await collapse('docs');
    await Code.openFile(SP, { top: 0 });
    Caption.set('分割：「第1条」「第１条」「第十二条」→ 項「2 」「２　」→ 号「（1）」「一　」。署名の日付から後は条ではない');
    await hoverLine('ARTICLE = re.compile', { ax: 0.4, hold: 1500 });
    await hoverLine('ITEM = re.compile', { ax: 0.4, hold: 1300 });
    await hoverLine('NUMS = {', { ax: 0.4, hold: 1300 });
    Caption.set('分けたあとで、条の番号が 1 から順に並んでいるかも確かめる（gaps）');
    await hoverLine('def gaps(arts):', { ax: 0.35, hold: 1700 });
    Caption.set('行ごとに、条の見出し・項の番号・号の番号を見分けて、木の形にする');
    await fillTodo(F.typed.split, { kps: 24 });
    await Code.save();
    check(SP, F.want[SP][0], 'split');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('07:12');
    await Term.run('python -m contract.split', Out('split0'), { gap: 80 });
    Caption.issue('番号が飛んでいる', `秘密保持契約書（漢数字）で「${grab('split0', /(第10条 → 第101条)/)}」。第十一条を 101 と読んでいる`);
    Issue.show(termRows(/第1条〜第102条|条の番号が飛んでいる/, 900, 10), '第十一条 → 101？');
    await wait(4400);
    Issue.hide();
    await Code.openFile('tests/test_split.py', { top: 0 });
    Caption.set('テスト：漢数字の「十二」は 12、「二十一」は 21。秘密保持契約書の条は 1〜12');
    await hoverLine('def test_kanji_numbers', { ax: 0.35, hold: 1600 });
    skip('07:13');
    await Term.run('pytest tests/test_split.py', Out('splitTest0'), { gap: 30 });
    await termScroll(/assert \[/);
    Caption.set('失敗：十二 → 102、二十一 → 2101。漢数字を一字ずつ数字に置き換えて、つなげていた');
    Issue.show(termRows(/assert \[1, 12/, 900, 30), '十二 → 102');
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(SP);
    Caption.set('十・百・千は「位」：前の数字（なければ 1）に掛けて足す。二十一 = 2 × 10 ＋ 1');
    await replaceLines('NUMS = {', 1, F.typed.numsOk, { kps: 20 });
    await replaceLines('def to_int(s):', F.typed.toIntBad.length, F.typed.toIntOk, { kps: 21 });
    await Code.save();
    check(SP, F.want[SP][1], 'toInt');
    await Code.panel(true, { tall: true });
    skip('07:16');
    await again('pytest tests/test_split.py', Out('splitTest1'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1400);
    Issue.hide();
    skip('07:17');
    await Term.run('python -m contract.split', Out('split1'), { gap: 80 });
    Caption.fixed('4 通とも、条の番号は 1 から順に（秘密保持契約書は 12 条・13 項）');
    Issue.ok(termRows(/条\s+\d+ 項/, 900, 8), '番号どおり');
    await readHold(4000);
    Issue.hide();
  });

  /* 3 — masking (mistake 2: amounts in kanji) */
  scene('mask', async () => {
    Caption.step(3);
    skip('07:20');
    await Code.panel(false);
    await Code.openFile(MK, { top: 0 });
    Caption.set('マスキング：GiNZA（spaCy の日本語モデル ja_ginza）の固有表現から、人名・組織・日付・金額');
    await hoverLine('ENTS = {', { ax: 0.35, hold: 1700 });
    Caption.set('固有表現だけでは取りこぼす電話番号・住所・口座番号と、架空の会社名は、正規表現のルールで');
    await hoverLine('("電話", re.compile', { ax: 0.4, hold: 1300 });
    await hoverLine('("住所", re.compile', { ax: 0.4, hold: 1300 });
    await hoverLine('("口座", re.compile', { ax: 0.4, hold: 1200 });
    Caption.set('架空の会社名は、固有表現では一部しか取れないことがある（「見本［組織］」）→ 株式会社・銀行などの語でも探す');
    await hoverLine('("組織", re.compile', { ax: 0.4, hold: 2600 });
    Caption.set('両方の範囲を集め、重なる範囲はつなげる（種類はルールのほうを使う）');
    await fillTodo(F.typed.find, { kps: 24 });
    await Code.save();
    check(MK, F.want[MK][0], 'find');
    await Code.openFile('contract/evaluate.py', { top: 0 });
    Caption.set('評価：注釈の個人情報が全部隠れたか（再現率）と、隠した範囲のうち注釈にあるものの割合（適合率）');
    await hoverLine('def eval_pii():', { ax: 0.35, hold: 1700 });
    await Code.panel(true, { tall: true });
    skip('07:27');
    await runSlow('python -m contract.evaluate --pii', 'pii1', { ms: 1800, gap: 60 });
    const m1 = piiRow('pii1', '金額');
    Caption.issue('金額が隠れていない', `金額の再現率 ${m1.r}：「金壱百万円」が「金壱［金額］」に。大字（壱・参拾）は固有表現にならない`);
    Issue.show(termRows(/^\s+金額\s|→/, 900, 20), `金額 ${m1.r}`);
    await wait(4800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(MK);
    Caption.set('ルールを追加：「金」＋ 漢数字・大字（壱・弐・参・拾・萬）＋「円」');
    await typeAfter('("口座", re.compile', F.typed.amount, { kps: 18 });
    await Code.save();
    check(MK, F.want[MK][1], 'amount');
    await Code.panel(true, { tall: true });
    skip('07:31');
    await again('python -m contract.evaluate --pii', Out('pii2'), { gap: 60 });
    Caption.fixed(`金額の再現率 ${piiRow('pii2', '金額').r}・全体 ${piiRow('pii2', '全体').r}。隠した範囲の適合率 ${grab('pii2', /適合率 ([\d.]+)/)}（少し隠しすぎ）`);
    Issue.ok(termRows(/^\s+(人名|組織|住所|電話|口座|金額|日付|全体)\s/, 900, 12), '全部隠れた');
    await readHold(4400);
    Issue.hide();
    skip('07:32');
    await Term.run('python -m contract.mask data/contracts/web_seisaku.txt', Out('maskShow2'), { gap: 25 });
    await termScroll(/^第2条（委託料）/, 700, 60);
    Caption.set('隠した契約書：委託料は［金額］、期限は［日付］、口座は［組織］の支店と［口座］に');
    Issue.ok(termRows(/［金額］|［口座］|［日付］までに/, 1000, 60), '［種類］に置き換え');
    await readHold(3400);
    Issue.hide();
    await termScroll(/^甲　/, 700, 60);
    Caption.set('署名の部分も：［住所］［組織］［人名］［電話］。甲・乙と条文の中身は残るので、相談に使える');
    Issue.ok(termRows(/^(甲|乙)　|^\s+(［組織］|電話)/, 1000, 60), '署名');
    await readHold(3400);
    Issue.hide();
  });

  /* 4 — the clauses to read: dependency rules (mistake 3: negation) */
  scene('checks', async () => {
    Caption.step(4);
    skip('07:34');
    await Code.panel(false);
    await collapse('tests');
    await Code.openFile(CK, { top: 0 });
    Caption.set('目印のルールは係り受けで：述語（動詞）・その主語・かかっている語を見る');
    await hoverLine('def preds(doc, words):', { ax: 0.35, hold: 1600 });
    Caption.set('「再委託」は 再（複合語）＋ 委託 に分かれるので、述語に係る複合語もつなげて見る');
    await hoverLine('pre = "".join(c.text for c in t.children', { ax: 0.45, hold: 1800 });
    Caption.set('一方的な解除：主語が「甲」だけ（「甲又は乙」でない）で、「いつでも」「催告を要せず」');
    await hoverLine('def unilateral(doc):', { ax: 0.35, hold: 1500 });
    await hoverLine('if any(not {"甲", "乙"} <= subject(t)', { ax: 0.5, hold: 1600 });
    Caption.set('自動更新：述語「更新」「延長」に、自動・同一・同様。再委託：述語「再委託」で、承諾の言葉がない');
    await hoverLine('if preds(doc, {"更新", "延長"})', { ax: 0.5, hold: 1700 });
    await hoverLine('if preds(doc, {"再委託"})', { ax: 0.5, hold: 1500 });
    await Code.openFile('contract/evaluate.py');
    Caption.set('評価：注釈の 4 通をすべての項ごとに。目印の種類ごとに、誤検出と見逃しを数えて一覧にする');
    await hoverLine('def eval_checks():', { ax: 0.35, hold: 1700 });
    await hoverLine('for c in got - gold:', { ax: 0.4, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('07:42');
    await runSlow('python -m contract.evaluate', 'chk2', { ms: 1800, gap: 60 });
    const a2 = row('chk2', '自動更新'), s2 = row('chk2', '承諾なしの再委託');
    Caption.issue('否定を見落とし', `自動更新の適合率 ${a2.p}・再委託 ${s2.p}：「更新されないものとする」「再委託しないものとする」に目印`);
    Issue.show(termRows(/誤検出/, 1000, 12), '否定なのに目印');
    await wait(5000);
    Issue.hide();
    skip('07:45');
    await Term.run([{ direct: 'python -m contract.parse "' }, PARSE, { direct: '"' }], Out('parse2'), { gap: 45 });
    Caption.set('GiNZA の係り受け：「ない」は助動詞（aux）として、述語の「更新」にかかっている');
    Issue.show(termRows(/^\s+\d+\s+(更新|ない)\s/, 900, 24), '更新 ← ない');
    await wait(4800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(CK);
    Caption.set('negated()：述語にかかる「ない・ず」と「〜てはならない」。「〜なければならない」は義務なので否定にしない');
    await typeAt(Code.find('"jurisdiction": "専属的合意管轄",').line + 1, ['', '', ...F.typed.neg], { kps: 20 });
    Caption.set('秘密保持契約書の「賠償しなければならない」は義務：否定と数えると、上限なしの目印が消えてしまう');
    await hoverLine('"なる" not in fixed', { ax: 0.5, hold: 2600 });
    Caption.set('4 つのルールで、打ち消されている述語は数えない');
    for (const [a, b] of [['if preds(doc, {', 'if any(not negated(t) for t in preds(doc, {'], ['}) and not lemmas & {', '})) and not lemmas & {'],
      ['if any(not {', 'if any(not negated(t) and not {'], ['if preds(doc, {', 'if any(not negated(t) for t in preds(doc, {'], ['}) and lemmas & {', '})) and lemmas & {'],
      ['if preds(doc, {', 'if any(not negated(t) for t in preds(doc, {'], ['}) and "', '})) and "']]) {
      await Code.overwrite(a, b, { kps: 20 });
    }
    await Code.save();
    check(CK, F.want[CK], 'negated');
    await Code.panel(true, { tall: true });
    skip('07:51');
    await again('python -m contract.evaluate', Out('chk3'), { gap: 60 });
    Caption.fixed(`5 種類とも適合率・再現率 ${row('chk3', '全体').p}（注釈の 4 通・${grab('chk3', /項 (\d+)/)} 項・目印 ${row('chk3', '全体').n}）。サンプルは小さい`);
    Issue.ok(termRows(/^\s+(損害賠償の上限なし|一方的な解除|自動更新|承諾なしの再委託|専属的合意管轄|全体)\s/, 900, 12), '誤検出なし');
    await readHold(3400);
    Issue.hide();
    Caption.set('ルールは書いた人の言い回しに合わせたもの：注釈の 4 通では全部合っても、知らない書き方には弱い');
    await readHold(3600);
  });

  /* 5 — the HTML report and the tests */
  scene('report', async () => {
    Caption.allDone();
    skip('08:00');
    await Code.panel(false);
    await collapse('contract');
    for (const p of ['contract/report.py', 'tests/test_mask.py', 'tests/test_checks.py', 'tests/test_report.py']) { Code.addFile(p, F.later[p]); Code.mark(p, 'U'); }
    await Code.openFile('contract/report.py', { top: 0 });
    Caption.set('HTML のレポート：隠した条文と目印。最初に「法的な助言ではありません」と必ず出す');
    await hoverLine('NOTE = "', { ax: 0.4, hold: 2000 });
    await hoverLine('def build(path):', { ax: 0.35, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('08:04');
    await Term.run('python -m contract.report data/contracts/system_hoshu.txt', Out('report4'), { gap: 60 });
    addFolder('reports', ['reports/system_hoshu.html']);
    await wait(600);

    await Win.switchTo('browser');
    await Browser.typeUrl(REPORT);
    await go('report', { ms: 700 });
    Caption.set('システム保守の契約書：目印 4 件。個人情報と金額は［種類］に置き換え');
    Issue.ok(inApp('.note, .sum'), '確認の補助');
    await readHold(4000);
    Issue.hide();
    await hoverUi(el('.note'), { ax: 0.4, hold: 1800 });
    await hoverUi(el('.sum div:nth-child(4)'), { ax: 0.5, hold: 1300 });
    await App.scroll('app', 260, 900);
    Caption.set('第２条：委託料（金参拾万円）と口座の番号は隠れている');
    Issue.ok(inApp('.art:nth-of-type(2) .pii'), '［金額］［口座］');
    await readHold(3400);
    Issue.hide();
    Caption.set('第３条 承諾なしの再委託・第４条 損害賠償の上限なし：赤い線の項から読む');
    Issue.show(inApp('.p.flag'), '目印');
    await readHold(3800);
    Issue.hide();
    await App.scroll('app', 620, 1000);
    Caption.set('第５条 自動更新（自動的に延長）・第６条 一方的な解除（甲は、いつでも）。第７条は専属でないので目印なし');
    await hoverUi(el('.art:nth-of-type(5) .p.flag'), { ax: 0.4, hold: 1800 });
    await hoverUi(el('.art:nth-of-type(6) .p.flag'), { ax: 0.4, hold: 1800 });
    await hoverUi(el('.art:nth-of-type(7) .p'), { ax: 0.4, hold: 1600 });
    Caption.set('目印は「読むべき場所」：条件が妥当かは、契約の事情を知る人と、必要なら専門家が判断する');
    await App.scroll('app', 0, 900);
    await hoverUi(el('.note'), { ax: 0.5, hold: 2600 });

    skip('08:10');
    await Win.switchTo('code');
    await runSlow('pytest', 'pytestAll', { ms: 1400, gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件合格：漢数字の条番号・金額と電話のマスク・否定と義務・レポート`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(3400);
    Issue.hide();
    Caption.set('人が読むべき条項に目印をつけ、個人情報を隠して共有できる形に。判断は人が行う（法的な助言ではない）');
    await wait(12000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(PARSE),
    async prepare() {
      Term.keep = 160;
      Term.prompt = `(.venv) PS ${K.V.project.path}> `;
      Code.init(F.files, F.tree);
      Object.values(Code.files).forEach((f) => { if (/\.py$/.test(f.path)) f.indent = PY4; });
      const add = Code.addFile.bind(Code);
      Code.addFile = (p, t, o = {}) => add(p, t, /\.py$/.test(p) ? { indent: PY4, ...o } : o);
      Py.init("3.12.16 ('.venv': venv)");
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
