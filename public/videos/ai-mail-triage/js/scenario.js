/*
 * Timeline: 問い合わせ仕分け — a self-developed triage of the support mails of an EC shop (all mails, senders and orders
 * are fictional; addresses on example domains). Each mail gets a category (multilingual-e5-small embeddings + a softmax
 * regression trained here), a team, a priority from rules (with its reasons), the order numbers and the deadline, and a
 * reply draft by an LLM.
 * A slice of the work: the request, the 7 categories, the labelled data (112 / 54) → the classifier, embeddings, training
 * → the evaluation (confusion matrix, precision / recall; the 3 errors all had a low confidence and would reach the wrong
 * team → a threshold table → below 0.55 a person decides) → extraction and priority rules, tests → triage of the sample
 * inbox (「本日届いた」 taken as a deadline, the birthday deadline missed → only dates followed by まで / 間に合う …)
 * → the reply draft and the inbox page (a full-width order number not found → NFKC).
 * The code is the real project (js/files.js); every terminal output and the inbox data are what it printed / wrote when
 * run (js/runs.js); the page is its own HTML / CSS / render.js (js/app-src.js, js/apps.js). The reply drafts are
 * reconstructed (no API key was used).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, TR = window.TRI;
  const { $, esc, wait, tween, Ease, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const FL = F.files, ST = F.states;
  const hold = (ms) => wait(ms + 1250);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const lines = (text) => text.replace(/\n+$/, '').split('\n');
  const norm = (t) => t.replace(/\n+$/, '');

  /* ------------------------------------------------ Japanese typed through the IME (code comments, strings) */
  const JA = {
    // src/classifier.mjs, scripts/eval.mjs
    '確からしさのしきい値ごと：しきい値未満を「要確認」（人が分類）にしたら、自動で振り分ける件数と誤りは': [{ r: 'tashikarashisanoshikiichigoto:', segs: ['確からしさの', 'しきい値', 'ごと', '：'] }, { r: 'shikiichimimanwo[youkakuninn](hitogabunrui)nishitara,', segs: ['しきい値', '未満を', '「要確認」', '（人が', '分類）', 'にしたら、'] }, { r: 'jidoudefuriwakerukennsuutoayamariha', segs: ['自動で', '振り分ける', '件数と', '誤りは'] }],
    // src/route.mjs
    '担当の振り分け：分類': { r: 'tantounofuriwake:bunrui', segs: ['担当の', '振り分け', '：', '分類'] },
    '→': { r: 'migi', segs: [{ c: ['右', '→', 'みぎ'], p: 1 }] },
    'チーム（': { r: 'chi-mu(', segs: ['チーム', '（'] },
    '）': { r: ')', raw: true },
    '確からしさの低い分類は、人が確認する（評価：': [{ r: 'tashikarashisanohikuibunruiha,', segs: ['確からしさの', '低い', '分類は、'] }, { r: 'hitogakakuninnsuru(hyouka:', segs: ['人が', '確認する', '（評価', '：'] }],
    '未満を「要確認」にすると、自動で振り分けた分の誤りは': [{ r: 'mimanwo[youkakuninn]nisuruto,', segs: ['未満を', '「要確認」', 'にすると、'] }, { r: 'jidoudefuriwaketabunnnoayamariha', segs: ['自動で', '振り分けた', '分の', '誤りは'] }],
    '件）': { r: 'kenn)', segs: ['件', '）'] },
    '要確認': { r: 'youkakuninn', segs: ['要確認'] },
    // src/extract.mjs
    '期限（いつまでに）：本文の最初の日付': { r: 'kigenn(itsumadeni):honbunnnosaishonohiduke', segs: ['期限', '（いつまでに）', '：', '本文の', '最初の', '日付'] },
    '期限（いつまでに）：「まで」「間に合う」「届けて」などが続く日付（注文した日・届いた日は期限にしない）': [{ r: 'kigenn(itsumadeni):', segs: ['期限', '（いつまでに）', '：'] }, { r: '[made][maniau][todokete]nadogatsuduku', segs: ['「まで」', '「間に合う」', '「届けて」', 'などが', '続く'] }, { r: 'hiduke(chuumonnshitahi/todoitahihakigennnishinai)', segs: ['日付', '（注文した', '日', '・', '届いた', '日は', '期限に', 'しない）'] }],
    'まで': { r: 'made', raw: true },
    '間に合': { r: 'mania', segs: ['間に合'] },
    '届けて': { r: 'todokete', segs: ['届けて'] },
    '届く': { r: 'todoku', segs: ['届く'] },
    '必要': { r: 'hitsuyou', segs: ['必要'] },
    '指定': { r: 'shitei', segs: ['指定'] },
    '全角の数字・＃を半角に（文字数は変わらない）': [{ r: 'zenkakunosuuji/#wohankakuni', segs: ['全角の', '数字', '・', '＃を', '半角に'] }, { r: '(mojisuuhakawaranai)', segs: ['（文字数は', '変わらない）'] }],
    '予測：各クラスの確率と、いちばん高いクラス': [{ r: 'yosoku:kakukurasunokakuritsuto,', segs: ['予測', '：', '各クラスの', '確率と、'] }, { r: 'ichibanntakaikurasu', segs: ['いちばん', '高い', 'クラス'] }],
    // src/urgency.mjs
    '二重': { r: 'nijuu', segs: ['二重'] },
    '回': { r: 'kai', segs: [{ c: ['会', '回', '貝'], p: 1 }] },
    '２回': { r: '2kai', segs: [{ c: ['2回', '２回'], p: 1 }] },
    '重複': { r: 'choufuku', segs: ['重複'] },
    '二重請求の可能性': { r: 'nijuuseikyuunokanousei', segs: ['二重', '請求の', '可能性'] },
    '再度': { r: 'saido', segs: ['再度'] },
    '何度も': { r: 'nanndomo', segs: ['何度も'] },
    'まだ返事': { r: 'madahennji', segs: ['まだ', '返事'] },
    '返事がありません': { r: 'hennjigaarimasenn', segs: ['返事が', 'ありません'] },
    '返信がない': { r: 'hennshinnganai', segs: ['返信が', 'ない'] },
    '再度の問い合わせ': { r: 'saidonotoiawase', segs: ['再度の', '問い合わせ'] },
    '至急': { r: 'shikyuu', segs: ['至急'] },
    '大至急': { r: 'daishikyuu', segs: ['大至急'] },
    '急ぎ': { r: 'isogi', segs: ['急ぎ'] },
    '今日中': { r: 'kyoujuu', segs: ['今日中'] },
    '本日中': { r: 'honjitsujuu', segs: ['本日中'] },
    '早急': { r: 'soukyuu', segs: ['早急'] },
    '「至急」などの言葉': { r: '[shikyuu]nadonokotoba', segs: ['「至急」', 'などの', '言葉'] },
    '期限': { r: 'kigenn', segs: ['期限'] },
    '（あと': { r: '(ato', segs: ['（', 'あと'] },
    '日）': { r: 'nichi)', segs: ['日', '）'] },
  };
  const code = (ls, o = {}) => K.codeScript(ls, JA, { unit: '  ', ...o });

  // the LLM's reply drafts (reconstructed — written from the mail and the triage result; no API key was used)
  const DRAFT = {
    '004.eml': 'お問い合わせいただき、ありがとうございます。\nご注文番号 #260377 のマグカップについて、11月17日のお誕生日に間に合うかどうか、ただいま発送の状況を確認しております。\n確認でき次第、あらためてご連絡いたします。ご心配をおかけして申し訳ございません。',
    '005.eml': 'お問い合わせいただき、ありがとうございます。\nご注文番号 #260468 のブランケットについて、お色をグレーからベージュへ変更できるかどうか、発送前かどうかも含めて確認いたします。\n確認でき次第、あらためてご連絡いたします。',
  };

  /* ------------------------------------------------------------- helpers */
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, ms = 800, o = {}) { if (el) await hoverUi(el, { hold: ms, ...o }); else await wait(ms); }
  const linesRect = (a, b, w = 1100) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  function check(path, want, tag) {
    if (norm(Code.text(path)) !== norm(want)) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); }
  }
  async function collapse(path) {
    const n = Code.tree.find((x) => x.path === path);
    if (!n || !n.open) return;
    await clickUi(Code.node(path), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(140);
  }
  /** a folder a command created (cache/, model/): shown in the explorer, closed */
  function addDir(path, before) {
    if (Code.tree.some((n) => n.path === path)) return;
    Code.tree.splice(Code.tree.findIndex((n) => n.path === before), 0, { path, dir: true, open: false });
    Code.renderTree();
  }
  const fmt = (l) => {
    const h = esc(l);
    if (/^✔ /.test(l)) return `<span class="tg">${h}</span>`;
    if (/^ℹ /.test(l)) return `<span class="tc">${h}</span>`;
    return h;
  };
  async function run(cmd, out, o = {}) {
    const body = [];
    out.forEach((l, i) => { const w = o.pace && o.pace(l, i); if (w) body.push(w); body.push(fmt(l)); });
    await Term.run(cmd, body, { kps: 24, gap: o.gap || 80, ...o });
  }
  const embedPace = (l) => (/^モデル /.test(l) ? 1400 : /^ {2}学習用/.test(l) ? 2200 : /^ {2}評価用/.test(l) ? 1100 : 0);
  const trainPace = (l) => (/^ {2}epoch/.test(l) ? 260 : 0);
  const evalPace = (l) => (/^評価用 /.test(l) ? 500 : 0);
  const triagePace = (l) => (/^001\.eml/.test(l) ? 2300 : 0);
  /** the terminal panel opens and takes the focus (the editor's caret goes, as in VS Code) */
  async function termOpen(o = {}) {
    Code.ins = null;
    Code.render();
    Term.render(null); // no prompt while the panel slides open (it comes back with the next command)
    await Code.panel(true, o);
  }
  async function termXL(on) {
    const p = $('#vsPanel');
    if (on) { Code.ins = null; Code.render(); }
    p.classList.toggle('xl', on);
    if (!p.classList.contains('show')) await termOpen();
    await D.realWait(320);
    Term.render('<span class="caret"></span>');
  }
  const termEls = () => [...$('#vsTerm').children];
  async function termLine(re, ms = 700) {
    const el = termEls().filter((e) => re.test(e.textContent)).pop();
    if (!el) return null;
    const box = $('#vsTerm');
    const top = el.offsetTop - box.offsetTop, view = box.clientHeight - 66;
    if (top < box.scrollTop + 8 || top > box.scrollTop + view - 24) {
      const s = box.scrollTop, to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, top - Math.round(view / 3)));
      await tween(ms, (e) => { box.scrollTop = s + (to - s) * e; }, Ease.inOut);
    }
    return el;
  }
  const termRect = (a, b, w = 1100) => () => {
    if (!a) return null;
    const x = screenRect(a), y = screenRect(b || a);
    return { left: x.left - 4, top: x.top - 1, width: w + 8, height: y.bottom - x.top + 2 };
  };
  async function newTerminal() {
    await Keycap.show(['Ctrl', 'Shift', '@'], 650);
    Term.lines = [];
    Term.render('<span class="caret"></span>');
    await wait(300);
  }
  const frameEl = (sel) => () => TR.q(sel);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the categories and teams, the labelled data, a sample mail */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：サポート窓口に届く問い合わせメールを、AI で分類して担当と優先度を付ける');
    await hover(Code.lineEl(2), 1000, { ax: 0.3 });
    await Code.openFile('notes/request.md', { top: 0 });
    const r1 = Code.findLine(/^1\. 分類（7 種）/), r4 = Code.findLine(/^4\. 注文番号と期限/);
    await hover(Code.lineEl(r1), 700, { ax: 0.3 });
    Issue.ok(linesRect(r1, r4, 1150), '分類・担当・優先度（理由つき）・注文番号と期限');
    await hold(2200);
    Issue.hide();
    Caption.set('7 つの分類と、それぞれの担当チーム（config/categories.json）');
    await Code.openFile('config/categories.json', { top: 0 });
    Issue.ok(linesRect(1, 7, 1150), '分類 → 担当チーム');
    await hold(1500);
    Issue.hide();
    Caption.set('学習用 112 件・評価用 54 件：よくある問い合わせの形で作った架空のデータ（正解の分類つき）');
    await Code.openFile('data/train.jsonl', { top: 0 });
    Issue.ok(linesRect(0, 3, 1150), '件名・本文・正解の分類（label）');
    await hold(1900);
    Issue.hide();
    Caption.set('受信箱のサンプル（.eml）：差出人・注文番号はすべて架空（example ドメイン）');
    await Code.openFile('inbox/004.eml', { top: 0 });
    Code.lineCls[0] = 'pii-line';
    Code.render();
    const b0 = Code.findLine(/^11月3日に注文した/);
    await hover(Code.lineEl(b0), 700, { ax: 0.25 });
    Issue.ok(linesRect(b0, b0 + 2, 900), '注文番号・注文した日・間に合わせたい日');
    await hold(1800);
    Issue.hide();
    await collapse('inbox');
    Caption.set('src/eml.mjs（作成済み）：.eml のヘッダー（差出人・件名・日時）と本文を読む');
    await Code.openFile('src/eml.mjs', { top: 0 });
    const pe = Code.findLine(/^export function parseEml/);
    Issue.ok(linesRect(pe, pe + 8, 1100), '折り返したヘッダーをつなぎ、項目ごとに');
    await hold(1700);
    Issue.hide();
  });

  /* 2 — the classifier: embeddings + softmax regression, trained here */
  scene('train', async () => {
    Caption.step(2);
    Caption.set('埋め込み：multilingual-e5-small（日本語対応・384 次元）をブラウザー内で（transformers.js）');
    await Code.openFile('src/embedder.mjs', { top: 0 });
    Issue.ok(linesRect(0, 1, 1100), 'ヘッドレス Chrome の中で計算（ネイティブのランタイムなし）');
    await hold(1600);
    Issue.hide();
    Caption.set('分類器：埋め込みをそろえて（標準化）、多クラスのロジスティック回帰。学習は勾配降下法');
    skip('15:06');
    const C = lines(FL['src/classifier.mjs']);
    const p0 = C.findIndex((l) => l.startsWith('/** 予測：'));
    const p1 = C.findIndex((l, j) => j > p0 && l === '}');
    const i0 = C.findIndex((l) => l.startsWith('    for (let i = 0; i < n; i++) {'));
    const i1 = C.findIndex((l, j) => j > i0 && l === '    }' && C[j - 1].includes('W[k][j] -= lr'));
    await Code.newFile('src/classifier.mjs');
    await Code.paste(C.slice(0, p0).join('\n') + '\n');
    await Code.type(code(C.slice(p0, p1 + 1)), { kps: 26 });
    await Code.paste('\n' + C.slice(p1 + 1, i0).join('\n'));
    Caption.set('学習：全件の予測と正解の差（勾配）を足し合わせて、重みを少しずつ動かす');
    await Code.type(code(C.slice(i0, i1 + 1), { after: C[i0 - 1] }), { kps: 26 });
    await Code.paste('\n' + C.slice(i1 + 1).join('\n'));
    check('src/classifier.mjs', FL['src/classifier.mjs'], 'classifier');
    await Code.save({ status: 'U' });
    const g = Code.findLine(/const g = p\[k\] - \(k === yi\[i\]/);
    Issue.ok(linesRect(g, g + 2, 1100), '勾配：予測の確率 − 正解（1 / 0）');
    await hold(1700);
    const u = Code.findLine(/W\[k\]\[j\] -= lr \* \(gW/);
    Issue.ok(linesRect(u - 1, u, 1100), '重みの更新（L2 正則化つき）');
    await hold(1500);
    Issue.hide();
    skip('15:14');
    Caption.set('学習用・評価用のメールを埋め込み、学習する（300 回）');
    await termOpen();
    await run('npm run embed', R.embed, { pace: embedPace });
    addDir('cache', 'config');
    await run('npm run train', R.train, { pace: trainPace });
    addDir('model', 'node_modules');
    const ep = await termLine(/epoch 300/);
    Issue.ok(termRect(ep, null, 700), '学習用では 100%（実力は別の評価用データで）');
    await hold(1600);
    Issue.hide();
  });

  /* 3 — the evaluation: confusion matrix, precision / recall; the errors have a low confidence → a threshold */
  scene('eval', async () => {
    Caption.step(3);
    Caption.set('評価：学習に使っていない 54 件で、混同行列と分類ごとの適合率・再現率');
    skip('15:22');
    await Code.panel(false);
    await Code.newFile('scripts/eval.mjs');
    await Code.paste(norm(ST.evalV1));
    await Code.save({ status: 'U' });
    const cm = Code.findLine(/const m = confusion\(/);
    await Code.reveal(cm + 4, 500);
    Issue.ok(linesRect(cm, cm + 3, 1150), '混同行列（行＝正解・列＝予測）');
    await hold(1300);
    Issue.hide();
    await termXL(true);
    await run('npm run eval', R.evalV1, { pace: evalPace, gap: 40 });
    const acc = await termLine(/^評価用 54 件/);
    const mEnd = await termLine(/^会員 /);
    Issue.ok(termRect(acc, mEnd, 640), '対角線が正解：54 件中 51 件（94.4%）');
    await hold(2000);
    const rp = await termLine(/^支払い・請求/);
    Issue.ok(termRect(rp, null, 760), '学習用が 5 件だけの「請求」も再現率 1.00');
    await hold(1600);
    const e1 = await termLine(/✗ 「ラッピングはなし/);
    const e3 = await termLine(/✗ 「へこみがあります」/);
    Caption.issue('分類', '間違えた 3 件はどれも確からしさが低い（0.28〜0.52）のに、そのまま別のチームへ届く');
    Issue.show(termRect(e1, e3, 900), 'ラッピングの変更が経理チームへ');
    await hold(2600);
    Issue.hide();
    // the threshold table
    Caption.set('確からしさのしきい値ごとに、自動で振り分ける件数と、その中の誤りを数える');
    await termXL(false);
    await Code.panel(false);
    const E = lines(FL['scripts/eval.mjs']);
    const iC = E.findIndex((l) => l.startsWith('// 確からしさのしきい値ごと'));
    const iF = E.findIndex((l) => l.startsWith('for (const th of'));
    const last = Code.files['scripts/eval.mjs'].lines.length - 1;
    await Code.clickAt(last, Code.files['scripts/eval.mjs'].lines[last].length);
    await Code.type(code(E.slice(iC - 1, iC + 1), { after: E[iC - 2] }), { kps: 28 });
    await Code.paste('\n' + E.slice(iC + 1, iF).join('\n'));
    await Code.type(code(E.slice(iF), { after: E[iF - 1] }), { kps: 30 });
    check('scripts/eval.mjs', FL['scripts/eval.mjs'], 'eval-threshold');
    await Code.save();
    skip('15:34');
    await termXL(true);
    await run('npm run eval', R.evalV2, { pace: evalPace, gap: 35 });
    const r55 = await termLine(/^ {6}0\.55/);
    Caption.set('0.55 未満を「要確認」（人が分類）にすると、自動で振り分ける 49 件の誤りは 0 件');
    Issue.ok(termRect(r55, null, 420), '0.55：自動 49・誤り 0・要確認 5');
    await hold(2400);
    Issue.hide();
    Caption.set('担当の振り分け：確からしさ 0.55 未満は「要確認」、それ以外は分類のチームへ');
    await termXL(false);
    await Code.panel(false);
    await Code.newFile('src/route.mjs');
    await Code.type(code(lines(FL['src/route.mjs'])), { kps: 28 });
    check('src/route.mjs', FL['src/route.mjs'], 'route');
    await Code.save({ status: 'U' });
    Caption.fixed('誤分類しそうなメールは人が確認：自動で振り分ける分の誤りは 0 件（評価用 54 件）');
    const rr = Code.findLine(/if \(c\.prob < MIN_PROB\)/);
    Issue.ok(linesRect(rr, rr, 900), '0.55 未満 → 要確認');
    await hold(2000);
    Issue.hide();
  });

  /* 4 — extraction (order numbers, dates, the deadline) and the priority rules */
  scene('rules', async () => {
    Caption.step(4);
    Caption.set('本文から注文番号（#260412・ご注文番号：260431 など）と日付を取り出す');
    skip('15:46');
    const X = lines(ST.extractV1);
    const iD = X.findIndex((l) => l.startsWith('/** 期限（いつまでに）'));
    await Code.newFile('src/extract.mjs');
    await Code.paste(X.slice(0, iD).join('\n') + '\n');
    await Code.type(code(X.slice(iD)), { kps: 28 });
    check('src/extract.mjs', ST.extractV1, 'extract-v1');
    await Code.save({ status: 'U' });
    const ord = Code.findLine(/^const ORDER =/);
    await Code.reveal(ord, 400);
    Issue.ok(linesRect(ord, ord, 1150), '注文番号の書き方：#260412・注文番号：260431');
    await hold(1500);
    const dl = Code.findLine(/^export function deadline/);
    Issue.ok(linesRect(dl - 1, dl + 2, 900), '期限：本文に出てくる最初の日付');
    await hold(1500);
    Issue.hide();
    Caption.set('優先度のルール：分類ごとの基本＋「至急」・二重請求・期限まで 2 日以内・再度の問い合わせ');
    const U = lines(FL['src/urgency.mjs']);
    const u8 = U.findIndex((l) => l.includes('/至急|'));
    const uR = U.findIndex((l) => l.includes('/再度|'));
    await Code.newFile('src/urgency.mjs');
    await Code.paste(U.slice(0, u8).join('\n'));
    await Code.type(code(U.slice(u8, uR + 1), { after: U[u8 - 1] }), { kps: 26 });
    await Code.paste('\n' + U.slice(uR + 1).join('\n'));
    check('src/urgency.mjs', FL['src/urgency.mjs'], 'urgency');
    await Code.save({ status: 'U' });
    const ud = Code.findLine(/if \(days >= 0 && days <= 2\)/);
    Issue.ok(linesRect(ud, ud, 1150), '期限まで 2 日以内なら高（理由も画面に出す）');
    await hold(1700);
    Issue.hide();
    Caption.set('テスト：注文番号・日付・優先度（期限 2 日以内・二重請求）');
    await Code.newFile('test/extract.test.mjs');
    await Code.paste(norm(ST.testV1));
    await Code.save({ status: 'U' });
    skip('15:58');
    await termOpen();
    await run('npm test', R.testV1);
    const pass = await termLine(/ℹ pass 4/);
    Issue.ok(termRect(pass, null, 400), '4 件とも成功');
    await hold(1300);
    Issue.hide();
  });

  /* 5 — triage of the sample inbox: the deadline taken from the wrong date → only dates followed by a deadline word */
  scene('triage', async () => {
    Caption.step(5);
    Caption.set('受信箱の仕分け：.eml を読み、分類・担当・注文番号・期限・優先度を data/triage.json に');
    skip('16:04');
    await Code.panel(false);
    await Code.newFile('scripts/triage.mjs');
    await Code.paste(norm(FL['scripts/triage.mjs']));
    await Code.save({ status: 'U' });
    const mp = Code.findLine(/^const items = mails\.map/);
    await Code.reveal(mp + 6, 500);
    Issue.ok(linesRect(mp, mp + 6, 1150), '分類 → 期限 → 担当・注文番号・優先度');
    await hold(1600);
    Issue.hide();
    await termOpen({ tall: true });
    await run('npm run triage', R.triageV1, { pace: triagePace, gap: 60 });
    const t3 = await termLine(/^003\.eml/);
    const t4 = await termLine(/^004\.eml/);
    Caption.issue('優先度', '003 は「本日届いた」を期限にして高。004 は誕生日（11/17）でなく注文日（11/3）を期限にして中');
    Issue.show(termRect(t3, t4, 820), '期限の取り違え（本日届いた・11月3日に注文）');
    await hold(3000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('inbox/003.eml', { top: 0 });
    Code.lineCls[0] = 'pii-line';
    Code.render();
    const b3 = Code.findLine(/^本日届いたグラス/);
    await hover(Code.lineEl(b3), 600, { ax: 0.2 });
    Issue.show(linesRect(b3, b3, 900), '「本日届いた」は期限ではない');
    await hold(1800);
    Issue.hide();
    await collapse('inbox');
    // the fix: a deadline is a date followed by まで / 間に合う / 届けて …
    Caption.set('期限は「まで」「間に合う」「届けて」などが続く日付だけ。注文した日・届いた日は期限にしない');
    skip('16:11');
    await Code.panel(false);
    await Code.openFile('src/extract.mjs');
    const X2 = lines(ST.extractV2);
    const j = X2.findIndex((l) => l.startsWith('/** 期限（いつまでに）'));
    const jd = Code.findLine(/^\/\*\* 期限（いつまでに）/);
    await Code.selectLines(jd, jd);
    await Code.type(code(X2.slice(j, j + 2)), { kps: 28 });
    await Code.overwrite('[0] || null', [{ direct: '.find((d) => DUE.test(text.slice(d.index + d.text.length))) || null' }], { kps: 30 });
    check('src/extract.mjs', ST.extractV2, 'extract-v2');
    await Code.save();
    const du = Code.findLine(/^const DUE =/);
    Issue.ok(linesRect(du, du + 3, 1150), '期限の言葉が続く日付だけ');
    await hold(1600);
    Issue.hide();
    Caption.set('テストにも追加：注文した日・届いた日は期限にしない');
    await Code.openFile('test/extract.test.mjs');
    const T2 = lines(ST.testV2), T1 = lines(ST.testV1);
    const lastT = Code.files['test/extract.test.mjs'].lines.length - 1;
    await Code.clickAt(lastT, Code.files['test/extract.test.mjs'].lines[lastT].length);
    await Code.paste('\n' + T2.slice(T1.length).join('\n'));
    check('test/extract.test.mjs', ST.testV2, 'test-v2');
    await Code.save();
    await termOpen({ tall: true });
    await run('npm test', R.testV2);
    await wait(300);
    await run('npm run triage', R.triageV2, { pace: triagePace, gap: 60 });
    const n3 = await termLine(/^003\.eml/);
    const n4 = await termLine(/^004\.eml/);
    Caption.fixed('003 は期限なしで中、004 は期限 11月17日（あと 2 日）で高');
    Issue.ok(termRect(n3, n4, 820), '003 中・004 高（11月17日）');
    await hold(2400);
    Issue.hide();
    const sm = await termLine(/^12 件を仕分け/);
    Issue.ok(termRect(sm, null, 1180), '優先度 高 3・中 4・低 5／要確認 2');
    await hold(1800);
    Issue.hide();
  });

  /* 6 — the reply draft (LLM), the server, the inbox page; a full-width order number → NFKC */
  scene('inbox', async () => {
    Caption.step(6);
    Caption.set('返信の下書き：本文と仕分けの結果から LLM が書く。分からないこと（在庫・発送日）は約束しない');
    skip('16:20');
    await Code.panel(false);
    for (const d of ['config', 'data', 'notes', 'test']) await collapse(d);
    await Code.newFile('src/draft.mjs');
    await Code.paste(norm(FL['src/draft.mjs']));
    await Code.save({ status: 'U' });
    const sy = Code.findLine(/^const SYSTEM = \[/);
    Issue.ok(linesRect(sy + 1, sy + 3, 1150), '分かることだけ・約束しない・宛名と署名は人が');
    await hold(2000);
    const ms = Code.findLine(/messages: \[\{ role: 'user'/);
    await Code.reveal(ms, 500);
    Issue.ok(linesRect(ms - 1, ms, 1150), 'AI に送るのは件名・本文と仕分けの結果だけ');
    await hold(1800);
    Issue.hide();
    Caption.set('開発サーバー：受信箱の画面（public/・作成済み）と /api/inbox・/api/draft');
    await Code.newFile('server.mjs');
    await Code.paste(norm(FL['server.mjs']));
    await Code.save({ status: 'U' });
    skip('16:27');
    await termOpen();
    await run('npm run dev', R.dev, { noPrompt: true });
    await hold(400);
    // the inbox page
    Caption.set('ブラウザーで localhost:5180：優先度の高い順に、分類・担当つきで並ぶ');
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:5180');
    Browser.loading('app', true);
    TR.open(R.inbox.v2);
    Browser.nav('app', { title: '問い合わせ仕分け', url: 'http://localhost:5180/', page: 'app', fav: 'tr' });
    await wait(500);
    Browser.loading('app', false);
    await hover(TR.q('#rows tr td'), 700);
    Issue.ok(() => { const a = TR.row('004.eml'), b = TR.row('002.eml'); return a && b ? { ...screenRect(a), height: screenRect(b).bottom - screenRect(a).top } : null; }, '優先度 高：期限が近い・二重請求・至急');
    await hold(1900);
    const chk = TR.row('012.eml');
    Issue.ok(() => (chk ? chk.querySelector('.team') : null), '要確認：確からしさ 0.55 未満（人が分類）');
    await hold(1700);
    Issue.hide();
    // 004: the deadline, the reasons, the draft
    Caption.set('「誕生日に間に合いますか」：期限 11月17日（あと 2 日）で高。物流チームへ');
    await click(TR.row('004.eml'));
    TR.select('004.eml');
    await wait(400);
    Issue.ok(frameEl('.d-lv'), '理由：期限 11月17日（あと 2 日）');
    await hold(1800);
    Issue.ok(frameEl('.d-cat'), '分類の確からしさ（上位 3 件）');
    await hold(1500);
    Issue.hide();
    await hover(TR.q('.d-body mark.m-due'), 800);
    Caption.set('返信の下書きを作る（注文番号と期限を使う。発送日は約束しない）');
    const btn = TR.el('draftBtn');
    await hover(btn, 400);
    btn.classList.add('is-hover');
    await click(btn);
    btn.classList.remove('is-hover');
    TR.draft({ loading: true });
    await wait(2600);
    TR.draft({ text: DRAFT['004.eml'] });
    await wait(300);
    Issue.ok(frameEl('#draft textarea'), '下書き（送信前に担当者が確認）');
    await hold(2600);
    Issue.hide();
    // the mails a person classifies
    Caption.set('「要確認」：確からしさの低いメールは、人が分類してから担当へ');
    await click(TR.navLink('team:要確認'));
    TR.setFilter('team:要確認');
    await wait(400);
    await click(TR.row('012.eml'));
    TR.select('012.eml');
    await wait(400);
    Issue.ok(frameEl('.d-cat'), '商品 0.48・不具合 0.31：人が判断');
    await hold(2200);
    Issue.hide();
    await click(TR.navLink('all'));
    TR.setFilter('all');
    await wait(300);
    // 006: a double charge
    Caption.set('「同じ注文で２回引き落とされています」：二重請求の可能性で高。経理チームへ');
    await click(TR.row('006.eml'));
    TR.select('006.eml');
    await wait(400);
    Issue.ok(frameEl('.d-lv'), '理由：二重請求の可能性');
    await hold(1900);
    Issue.hide();
    // 005: the full-width order number
    Caption.set('「色の変更をお願いします」を開く');
    await click(TR.row('005.eml'));
    TR.select('005.eml');
    await wait(400);
    Caption.issue('取り出し', '本文に「２６０４６８」（全角の数字）があるのに、注文番号が「なし」');
    Issue.show(frameEl('.d-info'), '注文番号：なし');
    await hold(2000);
    Issue.show(frameEl('.d-body'), '全角の ２６０４６８ に印がない');
    await hold(1800);
    Issue.hide();
    // the fix: NFKC before matching
    Caption.set('取り出す前に NFKC で正規化：全角の数字・＃を半角に（文字数は変わらないので、本文の印もそのまま）');
    skip('16:33');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('src/extract.mjs');
    const X3 = lines(FL['src/extract.mjs']);
    const nf = X3.find((l) => l.includes("normalize('NFKC')"));
    await Code.lineAfter('export function orderNumbers(text) {', code([nf.trim()]), { kps: 28 });
    await Code.overwrite('text.matchAll(ORDER)', [{ direct: 't.matchAll(ORDER)' }], { kps: 26 });
    check('src/extract.mjs', FL['src/extract.mjs'], 'extract-v3');
    await Code.save();
    const T3 = lines(FL['test/extract.test.mjs']), T2b = lines(ST.testV2);
    await Code.openFile('test/extract.test.mjs');
    const lt = Code.files['test/extract.test.mjs'].lines.length - 1;
    await Code.clickAt(lt, Code.files['test/extract.test.mjs'].lines[lt].length);
    await Code.paste('\n' + T3.slice(T2b.length).join('\n'));
    check('test/extract.test.mjs', FL['test/extract.test.mjs'], 'test-v3');
    await Code.save();
    await termOpen({ tall: true });
    await newTerminal();
    await run('npm test', R.testV3);
    await wait(300);
    await run('npm run triage', R.triageV3, { pace: triagePace, gap: 50 });
    const t5 = await termLine(/^005\.eml/);
    Issue.ok(termRect(t5, null, 820), '005：#260468');
    await hold(1300);
    Issue.hide();
    // again
    await Win.switchTo('browser');
    await Browser.reload(async () => { TR.open(R.inbox.v3); await wait(300); }, { key: 'F5' });
    await click(TR.row('005.eml'));
    TR.select('005.eml');
    await wait(400);
    Caption.fixed('注文番号 #260468（本文の全角の数字にも印）');
    Issue.ok(frameEl('.d-info'), '注文番号 #260468');
    await hold(1800);
    Issue.ok(frameEl('.d-body mark.m-order'), '２６０４６８');
    await hold(1400);
    Issue.hide();
    const btn2 = TR.el('draftBtn');
    await click(btn2);
    TR.draft({ loading: true });
    await wait(2400);
    TR.draft({ text: DRAFT['005.eml'] });
    Caption.set('下書きにも注文番号が入る。分類・優先度・担当・期限つきで、受信箱から返信まで');
    Issue.ok(frameEl('#draft textarea'), 'ご注文番号 #260468 の…');
    await hold(2400);
    Issue.hide();
    Caption.set('「優先度：高」で絞り込み：期限が近い・二重請求・至急の 3 件から対応する');
    await click(TR.navLink('hi'));
    TR.setFilter('hi');
    await wait(300);
    Issue.ok(frameEl('.tr-list table'), '優先度 高 の 3 件');
    await hold(1900);
    Issue.hide();
    Caption.allDone();
    Caption.set('問い合わせ仕分け：分類（埋め込み＋分類器）・優先度と理由・担当・注文番号と期限・返信の下書き');
    await hover(TR.navLink('team:要確認'), 900);
    await wait(3400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(DRAFT) + JSON.stringify(R.inbox.v3.map((t) => [t.subject, t.body, t.urgency])) + JSON.stringify(window.APP.cats),
    async prepare() {
      const inbox = Object.keys(FL).filter((p) => p.startsWith('inbox/')).sort();
      const tree = [
        ['config', 'dir', 1], ['config/categories.json'],
        ['data', 'dir', 1], ['data/test.jsonl'], ['data/train.jsonl'],
        ['inbox', 'dir', 0], ...inbox.map((p) => [p]),
        ['node_modules', 'dir', 0],
        ['notes', 'dir', 0], ['notes/request.md'],
        ['public', 'dir', 0], ['public/models', 'dir', 0], ['public/vendor', 'dir', 0], ['public/app.css'], ['public/app.js'], ['public/embed.html'], ['public/embed.js'], ['public/favicon.svg'], ['public/index.html'], ['public/render.js'],
        ['scripts', 'dir', 1], ['scripts/embed-dataset.mjs'], ['scripts/train.mjs'],
        ['src', 'dir', 1], ['src/eml.mjs'], ['src/embedder.mjs'], ['src/features.mjs'], ['src/metrics.mjs'], ['src/static.mjs'], ['src/text.mjs'],
        ['test', 'dir', 1],
        ['.env'], ['.env.example'], ['.gitignore'], ['package-lock.json'], ['package.json'], ['README.md'],
      ];
      // written in the video (the editor starts without them)
      const later = ['src/classifier.mjs', 'src/extract.mjs', 'src/urgency.mjs', 'src/route.mjs', 'src/draft.mjs', 'scripts/eval.mjs', 'scripts/triage.mjs', 'server.mjs', 'test/extract.test.mjs'];
      // never opened in the video (only their names are shown)
      const files = { '.env': '', 'package-lock.json': '', 'public/favicon.svg': '' };
      for (const [p, t] of Object.entries(FL)) if (!later.includes(p)) files[p] = t;
      Code.init(files, tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      await TR.load();
      TR.open(R.inbox.v2);
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
})();
