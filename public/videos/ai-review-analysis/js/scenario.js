/*
 * Timeline: aspect-based analysis of product reviews (self-developed; the EC shop, products and reviews are fictional,
 * the reviews written by hand) — the core of it, ~8.4 min:
 *   the plan and the data (6 aspects × positive / negative, multi-label) → the keyword baseline (mistake 1: negation
 *   ignored — 「べたつかない」 counted as a complaint; found by a test, fixed with a negation rule) → fine-tuning the
 *   Japanese BERT on the CPU (mistake 2: the export has the same review on 本品 and 詰め替え, so a row split put copies
 *   in train and test; found by a test, fixed with one row per normalized text) → long reviews (mistake 3: max_length
 *   64 cut the end of 14% of the reviews; found by the misses and the recall by length; fixed with 128) → the negation
 *   checklist for the model, the dashboard (aspects per product, the reviews, a new review) and pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js; the
 * fine-tuning really ran on the CPU) and the dashboard's pages (js/site-snapshot.js) — tools/snapshots/ai-review-analysis/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi, typeInto, frameTextTarget } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, Py } = window.Cp;
  /* the clock: planned times; after a fine-tuning the rest moves later by what the real run took beyond the plan */
  let shift = 0;
  const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const skipAbs = (m) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(fmt(m)); };
  const skip = (hhmm) => skipAbs(toMin(hhmm) + shift);
  const BL = 'absa/baseline.py', TR = 'absa/train.py', TB = 'tests/test_baseline.py', DA = 'absa/data.py', MO = 'absa/model.py', TS = 'tests/test_split.py';
  const URL0 = 'localhost:4820';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '個のシグモイドの交差エントロピー': { r: 'konoshigumoidonokousaentoropi-', segs: ['個の', 'シグモイドの', '交差', 'エントロピー'] },
    'べたつかないのが良い。': { r: 'betatsukanainogayoi.', segs: ['べたつかないのが', '良い', '。'] },
    '使用感': { r: 'shiyoukan', segs: ['使用感'] },
    'しみませんでした。': { r: 'shimimasendeshita.', segs: ['しみませんでした', '。'] },
    '刺激': { r: 'shigeki', segs: ['刺激'] },
    '。、': { r: '.,', segs: ['。、'] },
    'ない': { r: 'nai', segs: ['ない'] },
    'なく': { r: 'naku', segs: ['なく'] },
    'ず': { r: 'zu', segs: ['ず'] },
    'ません': { r: 'masen', segs: ['ません'] },
    'なかっ': { r: 'nakaltu', segs: ['なかっ'] },
    '評価の言葉のすぐ後ろが否定（〜ない・〜なかった・〜ず・〜ません）か': {
      r: 'hyoukanokotobanosuguushirogahitei(~nai/~nakatta/~zu/~masen)ka',
      segs: ['評価の', '言葉の', 'すぐ', '後ろが', '否定', '（〜ない・〜なかった・〜ず・〜ません）か'],
    },
    '分割：同じレビュー（全角・半角や空白だけが違うものも）が、学習・検証・テストの': {
      r: 'bunkatsu:onajirebyu-(zenkaku/hankakuyakuuhakudakegachigaumonomo)ga,gakushuu/kenshou/tesutono',
      segs: ['分割', '：', '同じ', 'レビュー', '（全角・半角や', '空白だけが', '違うものも）が、', '学習・検証・', 'テストの'],
    },
    'つ以上に入らない': { r: 'tsuijounihairanai', segs: ['つ以上に', '入らない'] },
    '学習': { r: 'gakushuu', segs: ['学習'] },
    '検証': { r: 'kenshou', segs: ['検証'] },
    'テスト': { r: 'tesuto', segs: ['テスト'] },
    '件のレビューが': { r: 'kennorebyu-ga', segs: ['件の', 'レビューが'] },
    'つ以上に入っている：': { r: 'tsuijounihaitteiru:', segs: ['つ以上に', '入っている', '：'] },
    '全角・半角と空白の違いをなくす（同じレビューかどうかを見分けるため）': {
      r: 'zenkaku/hankakutokuuhakunochigaiwonakusu(onajirebyu-kadoukawomiwakerutame)',
      segs: ['全角・半角と', '空白の', '違いを', 'なくす', '（同じ', 'レビューか', 'どうかを', '見分けるため）'],
    },
    '同じ文のレビューは': { r: 'onajibunnorebyu-ha', segs: ['同じ', '文の', 'レビューは'] },
    '件にまとめてから分ける（本品と詰め替えに同じ文が投稿されていることがある）': {
      r: 'kennimatometekarawakeru(honpintotsumekaenionajibungatoukousareteirukotogaaru)',
      segs: ['件に', 'まとめてから', '分ける', '（本品と', '詰め替えに', '同じ', '文が', '投稿されている', 'ことがある）'],
    },
    'いちばん長いレビューも入る': { r: 'ichibannagairebyu-mohairu', segs: ['いちばん', '長い', 'レビューも', '入る'] },
  };
  const NEW_REVIEW = [
    { r: 'kaorihasukidakedo,', segs: ['香りは', '好きだけど', '、'] },
    { r: 'ponpugasugutsumattedetekonai.', segs: ['ポンプが', 'すぐ', '詰まって', '出てこない', '。'] },
    { r: 'hadahashittorishimasu.', segs: ['肌は', 'しっとりします', '。'] },
  ];
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const baseF1 = (key, a) => grab(key, new RegExp('^\\s+' + a + '\\s+F1 ([\\d.]+)', 'm'));
  const evalRow = (key, a) => { const m = plain(key).match(new RegExp('^\\s+' + a + '\\s+([\\d.]+)\\s+([\\d.]+)\\s+(\\d+)', 'm')); return m ? { kw: m[1], bert: m[2], n: m[3] } : { kw: '?', bert: '?', n: '?' }; };
  const lenRecall = (key, which) => grab(key, new RegExp(which + '\\s+\\d+ 件\\s+再現率 ([\\d.]+)'));
  const lastValid = (key) => { const m = [...plain(key).matchAll(/検証の F1 ([\d.]+)/g)]; return m.length ? m[m.length - 1][1] : '?'; };
  const trainTime = (key) => grab(key, /（学習 (\d+ 分 \d+ 秒)）/);

  /* ------------------------------------------------------------- helpers */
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
  async function termScroll(re, ms = 700, last = 60) {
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
  /** new lines typed after line `line` (Python: 4 spaces) */
  async function typeAt(line, lines, o = {}) {
    await Code.reveal(line, 500);
    await Code.newLineAfter(line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 30 });
  }
  const typeAfter = (needle, lines, o) => typeAt(Code.find(needle).line, lines, o);
  /** the TODO line selected and typed over */
  async function fillTodo(lines, o = {}) {
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  /** ↑ in the terminal: an earlier command again */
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
  /** a command that computes for a while: its output comes in after the time it took (shortened) */
  async function runSlow(cmd, key, o = {}) {
    const lines = Out(key);
    const n = o.first != null ? o.first : 0;
    await Term.run(cmd, [...lines.slice(0, n), o.ms || 1600, ...(o.at ? [() => skip(o.at)] : []), ...lines.slice(n)], { gap: o.gap || 70 });
  }
  /** the fine-tuning: the first line at once, then each epoch's line after a cut — the clock jumps by the epoch's real
   *  seconds (printed in its line); the steps after it move later by what the run took beyond the plan (start → next) */
  async function runTrain(key, start, next) {
    const lines = Out(key);
    const ep = lines.map((l, i) => (/^エポック \d/.test(strip(l)) ? i : -1)).filter((i) => i >= 0);
    const a = toMin(start) + shift;
    skipAbs(a);
    const seq = [...lines.slice(0, ep[0])];
    let sec = 0;
    ep.forEach((i) => {
      sec += +((strip(lines[i]).match(/(\d+) 秒\s*$/) || [0, 150])[1]);
      const m = a + Math.round(sec / 60);
      seq.push(1500, () => skipAbs(m), lines[i]);
    });
    seq.push(900, ...lines.slice(ep[ep.length - 1] + 1));
    await Term.run('python -m absa.train', seq, { gap: 60 });
    shift = Math.max(shift, a + Math.ceil(sec / 60) + 1 - toMin(next));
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
  /** the data / model / report files that the runs wrote (closed folders in the explorer) */
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) { Code.addFile(n.path, texts[n.path] || '', { silent: true }); if (open) Code.status[n.path] = 'U'; }
    Code.renderTree();
    Code.gitBadge();
  }
  /** the first review of the export that was posted twice (same text after NFKC, another variant) */
  function copyPair() {
    const L = Code.files['data/reviews.csv'].lines;
    const seen = {};
    for (let i = 1; i < L.length; i++) {
      const m = L[i].match(/^(R\d+),(\w+),\d,[^,]+,(.*),([^,]*)$/);
      if (!m) continue;
      const t = m[3].replace(/^"|"$/g, '').normalize('NFKC').replace(/\s+/g, '');
      if (seen[t] && seen[t].p !== m[2]) return { a: seen[t].i, b: i, pa: seen[t].p, pb: m[2] };
      if (!seen[t]) seen[t] = { i, p: m[2] };
    }
    return null;
  }
  const PRODUCT = (id) => { const l = Code.files['data/products.csv'].lines.find((x) => x.startsWith(id + ',')); return l ? l.split(',').slice(2, 4).join(' ') : id; };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the data */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：商品レビューの観点別分析（Python・Hugging Face Transformers）。EC・商品・レビューはすべて架空');
    await hoverLine('化粧品・日用品の EC', { ax: 0.35, hold: 1500 });
    await hoverLine('tohoku-nlp/bert-base-japanese-v3', { ax: 0.35, hold: 1500 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('Python 3.12（uv の仮想環境）：PyTorch は CPU 版、Transformers、日本語の単語分割に fugashi と unidic-lite');
    await hoverLine('"torch==2.6.0"', { ax: 0.3, hold: 1500 });
    await hoverLine('"fugashi>=1.5"', { ax: 0.3, hold: 1300 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('観点は 6 つ（保湿・香り・刺激・使用感・価格・容器）× 肯定／否定。1 件に複数つく（マルチラベル）');
    await hoverLine('| 保湿 |', { hold: 1400 });
    await hoverLine('| 刺激 |', { hold: 1300 });
    await hoverLine('| 容器 |', { hold: 1100 });
    Caption.set('注意：「べたつかない」は使用感の肯定、「刺激はなかった」は刺激の肯定。否定の言い方で向きが変わる');
    await hoverLine('**否定の言い方に注意**', { hold: 2200 });
    Caption.set('学習 70%・検証 15%・テスト 15%。しきい値は検証で選び、テストは最後に見るだけ');
    await hoverLine('学習 70%', { hold: 1600 });

    await Code.openFile('data/reviews.csv', { top: 0 });
    Caption.set('レビューの書き出し（架空の EC「みほんコスメ」）：自分で書いた架空の文に、観点のラベルを手でつけたもの');
    await hoverLine('review_id,product_id', { ax: 0.3, hold: 1700 });
    const pair = copyPair();
    if (pair) {
      await Code.reveal(pair.a, 400);
      await hoverUi(Code.lineEl(pair.a), { ax: 0.4, hold: 1200 });
      Caption.set(`同じ文が ${PRODUCT(pair.pa)} と ${PRODUCT(pair.pb)} にもある（同じ人が両方のページに投稿）`);
      await Code.reveal(pair.b, 400);
      await hoverUi(Code.lineEl(pair.b), { ax: 0.4, hold: 1900 });
    }
    await Code.openFile('absa/labels.py', { top: 0 });
    Caption.set('ラベルは 12 個（観点 × 肯定・否定）。どちらも 0 なら、その観点には触れていない');
    await hoverLine('LABELS = [a + s', { ax: 0.35, hold: 1500 });
    await Code.openFile('data/products.csv', { top: 0 });
    Caption.set('商品は 12 種類（架空）。本品・詰め替え・お試し・3 本セットは別の商品番号（A1・A2 …）');
    await hoverLine('product_id,family,name', { ax: 0.3, hold: 1500 });
    await hoverLine('A2,A,', { ax: 0.3, hold: 1700 });
    await hoverLine('H2,H,', { ax: 0.3, hold: 1300 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('18:37');
    await runSlow('python -m absa.data', 'data0', { first: 0, ms: 2000, at: '18:38' });
    Caption.set(`${grab('data0', /レビュー ([\d,]+) 件/)} 件・観点のラベルは肯定が多め。容器だけは否定が多い（漏れる・ポンプが壊れる …）`);
    Issue.ok(termRows(/肯定\s+\d+\s+否定/, 760, 20), 'ラベルの数');
    await readHold(4000);
    Issue.hide();
    Caption.set(`トークン数の中央値 ${grab('data0', /中央値 (\d+)/)}・64 以下が ${grab('data0', /64 以下 (\d+%)/)}。CPU で学習するので max_length は 64 にした`);
    Issue.ok(termRows(/トークン数/, 760, 6), `64 以下 ${grab('data0', /64 以下 (\d+%)/)}`);
    await readHold(3400);
    Issue.hide();
  });

  /* 2 — the keyword baseline (mistake 1: negation) */
  scene('baseline', async () => {
    Caption.step(2);
    skip('18:40');
    await Code.panel(false);
    await Code.openFile(BL, { top: 0 });
    Caption.set('比べる相手：キーワードのベースライン。観点の言葉と、評価の言葉（肯定・否定）の辞書');
    await hoverLine('WORDS = {', { ax: 0.3, hold: 1300 });
    await hoverLine('POS = [', { ax: 0.3, hold: 1100 });
    await hoverLine('NEG = [', { ax: 0.3, hold: 1100 });
    Caption.set('文を「けど・ですが・ただ」でも区切り、節ごとに評価の言葉を数えて向きを決める');
    await hoverLine('CLAUSE = re.compile', { ax: 0.4, hold: 1500 });
    await fillTodo(F.typed.predict, { kps: 24 });
    await Code.save();
    check(BL, F.want[BL][0], 'predict');
    await Code.panel(true, { tall: true });
    skip('18:44');
    await Term.run('python -m absa.baseline', Out('base0'), { gap: 60 });
    Caption.issue('使用感と刺激が低い', `使用感の F1 ${baseF1('base0', '使用感')}・刺激 ${baseF1('base0', '刺激')}：「べたつかない」「しみない」を否定と数えている？`);
    Issue.show(termRows(/^\s+(刺激|使用感)\s+F1/, 900, 10), '否定の言い方？');
    await wait(3600);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(TB, { top: 0 });
    Caption.set('テストを書く：「しみませんでした」は刺激の肯定、「べたつかないのが良い」は使用感の肯定');
    const last = Code.files[TB].lines.length - 2;
    await typeAt(last, ['', '', ...F.typed.negTest], { kps: 20 });
    await Code.save();
    check(TB, F.want[TB], 'negTest');
    await Code.panel(true, { tall: true });
    skip('18:47');
    await Term.run('pytest tests/test_baseline.py', Out('baseTest0'), { gap: 30 });
    await termScroll(/AssertionError|assert /);
    Caption.set('失敗：「しみませんでした」が刺激の否定に。「しみ」を数えて、後ろの「ません」を見ていない');
    Issue.show(termRows(/assert |AssertionError|使用感/, 900, 60), '否定の見落とし');
    await wait(3200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(BL);
    Caption.set('評価の言葉のすぐ後ろが「ない・なかった・ず・ません」なら、向きを逆にする');
    await typeAfter('CLAUSE = re.compile', F.typed.notBlock, { kps: 21 });
    await Code.overwrite(F.typed.polFrom, code([F.typed.polTo]), { kps: 24 });
    await Code.save();
    check(BL, F.want[BL][1], 'negation');
    await Code.panel(true, { tall: true });
    skip('18:50');
    await again('pytest tests/test_baseline.py', Out('baseTest1'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1400);
    Issue.hide();
    skip('18:51');
    await Term.run('python -m absa.baseline', Out('base1'), { gap: 60 });
    Caption.fixed(`ベースラインの F1 ${baseF1('base0', '全体')} → ${baseF1('base1', '全体')}（使用感 ${baseF1('base1', '使用感')}・刺激 ${baseF1('base1', '刺激')}）。これが BERT の比べる相手`);
    Issue.ok(termRows(/^\s+全体\s+F1/, 900, 4), `F1 ${baseF1('base1', '全体')}`);
    await readHold(3800);
    Issue.hide();
  });

  /* 3 — fine-tuning BERT, and the split (mistake 2) */
  scene('bert', async () => {
    Caption.step(3);
    skip('18:53');
    await Code.panel(false);
    await Code.openFile(MO, { top: 0 });
    Caption.set('日本語 BERT（東北大学 bert-base-japanese-v3・Apache-2.0）に、ラベル 12 個を出す層をつける');
    await hoverLine('BASE = "tohoku-nlp/bert-base-japanese-v3"', { ax: 0.35, hold: 1500 });
    await hoverLine('problem_type="multi_label_classification"', { ax: 0.45, hold: 1500 });
    Caption.set('CPU の 3 コアだけで学習（ほかの作業と分け合う）。max_length は 64');
    await hoverLine('torch.set_num_threads(3)', { ax: 0.35, hold: 1200 });
    await hoverLine('MAX_LEN = 64', { ax: 0.3, hold: 1100 });
    await Code.openFile(TR, { top: 0 });
    Caption.set('3 エポック・バッチ 4。BERT 本体の学習率は 5e-5、新しい分類の層だけ大きめの 1e-3');
    await hoverLine('EPOCHS, BATCH, LR, LR_HEAD', { ax: 0.35, hold: 1500 });
    await hoverLine('"lr": LR_HEAD}', { ax: 0.5, hold: 1100 });
    Caption.set('ラベルありの例は少ない（1 件に 1〜2 個）：見逃しの損失を 3 倍にして、ラベルを出すことを覚えさせる');
    await hoverLine('POS_WEIGHT = 3.0', { ax: 0.35, hold: 1600 });
    Caption.set('長さの近いレビューを同じバッチに（詰め物のトークンが減って、CPU でも速い）');
    await hoverLine('rows = sorted(rows, key=lambda r: len(r.text))', { ax: 0.4, hold: 1300 });
    Caption.set('学習のループ：バッチごとに loss（12 個のシグモイドの交差エントロピー）→ 逆伝播 → 更新');
    await fillTodo(F.typed.loop, { kps: 22 });
    await Code.save();
    check(TR, F.want[TR], 'loop');
    await Code.panel(true, { tall: true });
    Caption.set('学習を開始。CPU なので 1 エポックに数分かかる。待ち時間はカット');
    await runTrain('train1', '18:58', '19:08');
    addFolder('models', ['models/bert-aspects/']);
    Caption.set(`検証の F1 ${lastValid('train1')}（しきい値 0.5）。学習は ${trainTime('train1')}`);
    await readHold(1800);
    await Code.openFile('absa/metrics.py', { top: 0 });
    Caption.set('評価：観点ごとの F1。肯定・否定をまとめて数え、向きの取り違えは誤検出 1 ＋ 見逃し 1');
    await hoverLine('def counts(gold, pred, labels=LABELS):', { ax: 0.35, hold: 1800 });
    await hoverLine('tp, fp, fn = tp + len(g & p)', { ax: 0.45, hold: 1600 });
    Caption.set('しきい値（確率いくつからラベルにするか）は、検証のデータで F1 がいちばん高いものを選ぶ');
    await hoverLine('def tune(gold, probs):', { ax: 0.35, hold: 1800 });
    await Code.openFile('absa/evaluate.py', { top: 0 });
    Caption.set('テストは最後に 1 回：検証で選んだしきい値で、BERT とキーワードを同じテストで比べる');
    await hoverLine('th = metrics.tune(', { ax: 0.45, hold: 1800 });
    await hoverLine('base = metrics.report(gold, [baseline.predict', { ax: 0.45, hold: 1500 });
    skip('19:08');
    await runSlow('python -m absa.evaluate', 'eval1', { first: 0, ms: 2200, at: '19:09' });
    const e1 = evalRow('eval1', '全体');
    Caption.set(`テストの F1：BERT ${e1.bert}・キーワード ${e1.kw}。しきい値は検証で選んだ ${grab('eval1', /しきい値 ([\d.]+)/)}`);
    Issue.show(termRows(/^\s+全体\s/, 900, 12), `BERT ${e1.bert}`);
    await readHold(3600);
    Issue.hide();
    Caption.set('ただ、書き出しには同じ文のレビューがあった。学習とテストの両方に入っていないか、テストで確かめる');
    await readHold(2400);

    await Code.panel(false);
    await collapse('data');
    await collapse('docs');
    Code.addFile(TS, '');
    Code.mark(TS, 'U');
    await Code.openFile(TS, { top: 0 });
    await Code.selectLines(0, 0);
    await Code.type(code(F.typed.splitTest), { kps: 27 });
    await Code.save();
    check(TS, F.want[TS], 'splitTest');
    await Code.panel(true, { tall: true });
    skip('19:12');
    await Term.run('pytest tests/test_split.py', Out('split2'), { gap: 28 });
    await termScroll(/AssertionError|件のレビューが/);
    const nboth = grab('split2', /(\d+) 件のレビューが 2 つ以上に入っている/);
    Caption.issue('重複のリーク', `${nboth} 件のレビューが学習とテスト（または検証）の両方に入っていた：行をそのままシャッフルしていた`);
    Issue.show(termRows(/件のレビューが/, 900, 60), `${nboth} 件が両方に`);
    await wait(3800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(DA, { top: 0 });
    Caption.set('分ける前に、全角・半角と空白をそろえた文（NFKC）で 1 件にまとめる');
    await typeAfter('import statistics', [F.typed.importNorm], { kps: 30 });
    await typeAt(Code.find('def split(reviews').line - 3, ['', '', ...F.typed.norm], { kps: 22 });
    const sp = Code.find('def split(reviews').line;
    await Code.reveal(sp, 400);
    await Code.selectLines(sp + 1, sp + F.typed.splitBad.length);
    await Code.type(code(F.typed.splitOk), { kps: 24 });
    await Code.save();
    check(DA, F.want[DA], 'split');
    await Code.panel(true, { tall: true });
    skip('19:15');
    await again('pytest tests/test_split.py', Out('split3'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1300);
    Issue.hide();
    Caption.set(`同じ文をまとめると 447 件 → ${grab('train3', /^(学習 \d+ 件・検証 \d+ 件)/m)}・テスト ${grab('eval3', /^テスト (\d+) 件/m)} 件。どの文も片側だけに入る`);
    await readHold(3200);
    Caption.set('分け直して、もう一度学習する');
    await runTrain('train3', '19:16', '19:26');
    skip('19:26');
    await runSlow('python -m absa.evaluate --errors', 'eval3', { first: 0, ms: 2200, at: '19:27' });
    await termScroll(/^テスト \d+ 件/);
    const e3 = evalRow('eval3', '全体');
    Caption.fixed(`重複のないテストで F1 ${e1.bert} → ${e3.bert}（キーワード ${e3.kw}${+e3.bert < +e3.kw ? ' より下' : ''}）。前は覚えた文を当てたぶん高かった`);
    Issue.ok(termRows(/^\s+全体\s/, 900, 60), `F1 ${e3.bert}`);
    await readHold(4200);
    Issue.hide();
  });

  /* 4 — long reviews (mistake 3: max_length 64) */
  scene('long', async () => {
    Caption.step(4);
    await termScroll(/^見逃し/);
    Caption.set('見逃したラベル（正解にあるのに出なかったもの）を、長いレビューから順に。末尾は文の最後の部分');
    Issue.show(termRows(/^\s+R\d{4}\s+\d+ トークン/, 1000, 60), '後ろの方の観点');
    await readHold(4200);
    Issue.hide();
    Caption.issue('後ろが切れている', `長いレビューの見逃しは、最後に書かれた価格・容器（64 トークンより後ろ）。65 以上の再現率 ${lenRecall('eval3', '65 トークン以上')}`);
    Issue.show(termRows(/トークン(以下|以上)\s+\d+ 件/, 900, 10), `65 以上 ${lenRecall('eval3', '65 トークン以上')}`);
    await wait(4000);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(MO);
    const ml = Code.find('MAX_LEN = 64').line;
    await Code.reveal(ml, 300);
    Caption.set(`max_length 64 で、${100 - parseInt(grab('data0', /64 以下 (\d+)%/), 10)}% のレビューの後ろが切れていた（ラベルの根拠が消えたまま学習していた）`);
    Issue.show(linesRect(ml, ml, 760), '64 で切っていた', { below: true });
    await wait(3400);
    Issue.hide();
    await Code.overwrite('64 ', '128', { kps: 14 });
    await Code.overwrite('85% のレビューが入る', code(['いちばん長いレビューも入る']), { kps: 24 });
    await Code.save();
    check(MO, F.want[MO], 'maxlen');
    Caption.set('いちばん長いレビュー（111 トークン）も入る 128 に。長さの近いものをまとめているので、学習の時間はほぼ同じ');
    await Code.panel(true, { tall: true });
    await runTrain('train4', '19:33', '19:43');
    skip('19:43');
    await runSlow('python -m absa.evaluate --errors', 'eval4', { first: 0, ms: 2200, at: '19:44' });
    await termScroll(/^長さ別の再現率/, 700, 30);
    Caption.fixed(`65 トークン以上の再現率 ${lenRecall('eval3', '65 トークン以上')} → ${lenRecall('eval4', '65 トークン以上')}`);
    Issue.ok(termRows(/トークン(以下|以上)\s+\d+ 件/, 900, 10), '後ろまで読む');
    await readHold(2600);
    Issue.hide();
    await termScroll(/^テスト \d+ 件/, 700, 30);
    const e4 = evalRow('eval4', '全体');
    Caption.set(`テストの F1 ${evalRow('eval3', '全体').bert} → ${e4.bert}（キーワード ${e4.kw}）。観点ごとの差も見る`);
    Issue.ok(termRows(/^\s+(保湿|香り|刺激|使用感|価格|容器|全体)\s+[\d.]+\s+[\d.]+/, 900, 60), `F1 ${e4.bert}`);
    await readHold(3600);
    Issue.hide();
    const gain = ['保湿', '香り', '刺激', '使用感', '価格', '容器'].map((a) => ({ a, b: +evalRow('eval3', a).bert, c: +evalRow('eval4', a).bert })).sort((x, y) => (y.c - y.b) - (x.c - x.b));
    Caption.set(`伸びたのは ${gain.slice(0, 2).map((x) => `${x.a} ${x.b.toFixed(3)} → ${x.c.toFixed(3)}`).join('・')}：レビューの最後に書かれやすい観点`);
    Issue.ok(termRows(new RegExp('^\\s+(' + gain.slice(0, 2).map((x) => x.a).join('|') + ')\\s+[\\d.]+\\s+[\\d.]+'), 900, 60), '後ろまで読めた');
    await readHold(4200);
    Issue.hide();
  });

  /* 5 — the negation checklist for the model, the dashboard, pytest */
  scene('dashboard', async () => {
    Caption.allDone();
    skip('19:46');
    await Code.panel(false);
    await collapse('absa');
    Code.addFile('absa/checklist.py', F.later['absa/checklist.py']);
    Code.mark('absa/checklist.py', 'U');
    await Code.openFile('absa/checklist.py', { top: 0 });
    Caption.set('モデルにも否定の言い方のチェック：対になる短い文（べたつく ⇔ べたつかない …）で向きが入れ替わるか');
    await hoverLine('PAIRS = [', { ax: 0.3, hold: 1300 });
    await hoverLine('("顔につけるとしみる。"', { ax: 0.4, hold: 1500 });
    await hoverLine('("保湿力は良くない。"', { ax: 0.4, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('19:50');
    await runSlow('python -m absa.checklist', 'check5', { first: 0, ms: 1800, gap: 40 });
    const ok = +grab('check5', /16 文中 (\d+) 文が正しい向き/);
    const miss = plain('check5').split('\n').filter((l) => /^\s+✗/.test(l));
    const none = miss.filter((l) => /予測 なし$/.test(l)).length;
    if (miss.length) {
      const both = miss.filter((l) => /予測 .*(\S+)\+ \1-/.test(l)).length;
      Caption.set(`16 文中 ${ok} 文が正しい向き。外れの ${miss.length} 文：肯定と否定を両方出す ${both}・何も出さない ${none}・向きが逆 ${miss.length - both - none}`);
      Issue.show(termRows(/^\s+✗/, 1000, 30), `${miss.length} 文は外れ`);
      await readHold(1400);
    } else {
      Caption.set('16 文すべて正しい向き：否定の言い方を、レビューの文脈から学んでいる');
      Issue.ok(termRows(/^\s+✓/, 1000, 30), '16 文');
    }
    await readHold(3600);
    Issue.hide();

    skip('19:53');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/_bars.html', 'app/templates/analyze.html', 'app/templates/base.html',
      'app/templates/index.html', 'app/templates/product.html', 'app/main.py'], F.later, true);
    Code.addFile('absa/predict.py', F.later['absa/predict.py']);
    Code.mark('absa/predict.py', 'U');
    Code.addFile('tests/test_app.py', F.later['tests/test_app.py']);
    Code.mark('tests/test_app.py', 'U');
    await Code.panel(false);
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('ダッシュボード（FastAPI ＋ Jinja2）：全レビューにつけたラベルを、商品ごと・観点ごとに数える');
    await hoverLine('REVIEWS = list(', { ax: 0.45, hold: 1600 });
    await hoverLine('def summary(rows):', { ax: 0.35, hold: 1200 });
    await hoverLine('def analyze(request: Request', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    await Code.openFile('absa/predict.py', { top: 0 });
    Caption.set('全レビューにラベル：学習したモデルと、検証で選んだしきい値（reports/eval.json）を使う');
    await hoverLine('class Analyzer:', { ax: 0.3, hold: 1500 });
    await hoverLine('self.th = json.loads(', { ax: 0.45, hold: 1500 });
    await runSlow('python -m absa.predict', 'predict5', { first: 0, ms: 1600, at: '19:55' });
    await TT.add('uvicorn');
    const uv = Out('uv'), P = R.uv.parts;
    await Term.run('uvicorn app.main:app --port 4820', uv.slice(0, P.dash), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(500);

    skip('19:56');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('dash', { ms: 900 });
    TT.print('uvicorn', uv.slice(P.dash, P.worst));
    Caption.set('商品ごと × 観点：左の赤が否定、右の青が肯定の件数（同じ文の投稿は 1 件に）');
    Issue.ok(inApp('.grid'), '商品 × 観点');
    await readHold(3600);
    Issue.hide();
    await hoverUi(el('.grid tbody tr:nth-child(7) td:nth-child(8) .db'), { ax: 0.5, hold: 1700 });
    await hoverUi(el('.grid tbody tr:nth-child(9) td:nth-child(5) .db'), { ax: 0.5, hold: 1500 });
    const cell = (r, c) => { const t = (el(`.grid tbody tr:nth-child(${r}) td:nth-child(${c}) .db`) || { title: '' }).title.match(/肯定 (\d+) 件・否定 (\d+) 件/) || [0, 0, 0]; return { p: +t[1], n: +t[2], name: (el(`.grid tbody tr:nth-child(${r}) td:nth-child(1) a`) || { textContent: '' }).textContent }; };
    const d4 = cell(4, 7), a1 = cell(1, 3);
    Caption.set(`${d4.name}は価格の否定 ${d4.n} 件（肯定 ${d4.p}）、${a1.name}は保湿の肯定 ${a1.p} 件（否定 ${a1.n}）`);
    await hoverUi(el('.grid tbody tr:nth-child(4) td:nth-child(7) .db'), { ax: 0.5, hold: 2200 });
    await hoverUi(el('.grid tbody tr:nth-child(1) td:nth-child(3) .db'), { ax: 0.5, hold: 2200 });
    await App.scroll('app', 420, 900);
    Caption.set('否定の多い観点の上位。いちばん上をクリック');
    Issue.ok(inApp('.worst'), '否定の多い観点');
    await readHold(2000);
    Issue.hide();
    await clickUi(el('.worst li:first-child a'), { kind: 'hand', after: 80 });
    await go('worst', { ms: 700 });
    TT.print('uvicorn', uv.slice(P.worst, P.product));
    const wa = decodeURIComponent((R.uv && App.url('worst').match(/aspect=([^&]+)/) || [])[1] || '');
    Caption.set(`${(el('.crumb') || { textContent: '' }).textContent.split('›').pop().trim()}の${wa}：モデルが否定としたレビュー（チップはモデルがつけたラベル）`);
    Issue.ok(inApp('.reviews li:nth-child(-n+3)'), `${wa}の否定`);
    await readHold(3000);
    Issue.hide();
    await hoverUi(el('.reviews li:nth-child(1) .chips'), { ax: 0.2, hold: 1400 });
    await hoverUi(el('.reviews li:nth-child(2) .chips'), { ax: 0.2, hold: 1300 });
    await App.scroll('app', 380, 900);
    await hoverUi(el('.reviews li:nth-child(5) p'), { ax: 0.3, hold: 1800 });
    await hoverUi(el('.reviews li:nth-child(6) .chips'), { ax: 0.2, hold: 1400 });
    await clickUi(el('.clear'), { kind: 'hand', after: 80 });
    await go('product', { ms: 600 });
    TT.print('uvicorn', uv.slice(P.product, P.form));
    const rows = [...App.doc('app').querySelectorAll('.aspects .row')].map((r) => { const m = (r.querySelector('.db') || { title: '' }).title.match(/肯定 (\d+) 件・否定 (\d+) 件/) || [0, 0, 0]; return { a: r.querySelector('.name').textContent, p: +m[1], n: +m[2] }; });
    const topP = rows.slice().sort((x, y) => y.p - x.p)[0] || { a: '' }, topN = rows.slice().sort((x, y) => y.n - x.n)[0] || { a: '' };
    Caption.set(topP.a === topN.a ? `この商品の観点：${topP.a}は肯定 ${topP.p} 件・否定 ${topP.n} 件と意見が分かれる` : `この商品の観点：肯定がいちばん多いのは${topP.a}、否定がいちばん多いのは${topN.a}`);
    Issue.ok(inApp('.aspects'), '観点ごと');
    await readHold(2600);
    Issue.hide();
    await hoverUi(el('.aspects .row:nth-child(4)'), { ax: 0.4, hold: 1800 });
    await hoverUi(el('.aspects .row:nth-child(1)'), { ax: 0.4, hold: 1600 });

    await clickUi(el('nav a[href="/analyze"]'), { kind: 'hand', after: 80 });
    await go('form', { ms: 600 });
    TT.print('uvicorn', uv.slice(P.form, P.analyze));
    Caption.set('新しいレビューを入れてみる：1 文に 3 つの観点');
    const doc = App.doc('app');
    const st = doc.createElement('style');
    st.textContent = '.demo-caret{display:inline-block;width:1.5px;height:1.15em;background:#191919;margin:0 1px;vertical-align:-0.2em}' +
      '.demo-ime{text-decoration:underline dotted 2px;text-underline-offset:4px}.demo-ime.conv{text-decoration-style:solid}.demo-ime.conv.active{text-decoration-thickness:3px;background:rgba(37,125,224,.18)}' +
      '.ta{flex:1;min-height:110px;padding:10px 12px;border:1px solid #257de0;box-shadow:0 0 0 3px rgba(37,125,224,.15);border-radius:8px;background:#fff;white-space:pre-wrap}';
    doc.head.appendChild(st);
    const ta = el('#text');
    await clickUi(ta, { kind: 'text', after: 80 });
    const box = doc.createElement('div');
    box.className = 'ta';
    ta.replaceWith(box);
    const typed = await typeInto(frameTextTarget(box), NEW_REVIEW, { kps: 12 });
    if (typed !== R.newReview) { console.warn('[demo] review typed differs: ' + typed); window.__typeDiff = (window.__typeDiff || []).concat('review'); }
    await clickUi(el('#go'), { kind: 'hand', after: 80 });
    await go('analyze', { ms: 900 });
    TT.print('uvicorn', uv.slice(P.analyze, P.end));
    const found = [...App.doc('app').querySelectorAll('.chips.big .chip')].map((c) => c.textContent).join('・');
    const pr = [...App.doc('app').querySelectorAll('.prob')].map((x) => { const v = (x.querySelector('.val') || { textContent: '0 / 0' }).textContent.split('/').map(Number); return { a: x.querySelector('.name').textContent, n: v[0], p: v[1] }; });
    const near = pr.filter((x) => Math.max(x.p, x.n) >= 0.3 && Math.max(x.p, x.n) < R.eval.threshold).map((x) => `${x.a} ${Math.max(x.p, x.n).toFixed(2)}`);
    const cont = pr.find((x) => x.a === '容器') || { n: 0 };
    Caption.set(`結果：${found || '観点なし'}${near.length ? `。${near.join('・')} はしきい値 ${R.eval.threshold} の下` : ''}${cont.n < R.eval.threshold ? `。ポンプの不満（容器の否定 ${cont.n.toFixed(2)}）は見逃した` : ''}`);
    Issue.ok(inApp('.probs'), found);
    await readHold(5000);
    Issue.hide();
    await hoverUi(el('.prob:nth-child(6)'), { ax: 0.4, hold: 1600 });
    await hoverUi(el('.prob:nth-child(2)'), { ax: 0.6, hold: 1400 });

    skip('20:12');
    await Win.switchTo('code');
    await TT.add('powershell 2');
    await runSlow('pytest', 'pytestAll', { first: 0, ms: 1600, gap: 35 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件合格：ラベル・評価の数え方・ベースラインの否定・分割の重複・画面`);
    Issue.ok(termRows(/passed|failed/, 900, 6), 'pytest');
    await readHold(4400);
    Issue.hide();
    const fin = evalRow('eval4', '全体');
    const ASP = ['保湿', '香り', '刺激', '使用感', '価格', '容器'].map((a) => ({ a, ...evalRow('eval4', a) }));
    const up = ASP.filter((x) => +x.bert > +x.kw).map((x) => x.a).join('・'), down = ASP.filter((x) => +x.bert < +x.kw).map((x) => x.a).join('・');
    Caption.set(`全体の F1 は BERT ${fin.bert}・キーワード ${fin.kw}。${up} は BERT、${down} はキーワードが上`);
    await wait(7000);
    Caption.set('次は苦手な観点と否定の言い方のレビューを増やして学び直す（テストは 67 件と小さい）');
    await wait(9000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(NEW_REVIEW),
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
