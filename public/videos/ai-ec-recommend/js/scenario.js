/*
 * Timeline: the recommendations of an EC site (self-developed, fictional shop and data) — the core of it, ~8 minutes:
 *   the requirements and a year of fictional logs → item-to-item collaborative filtering (sessions together) with its
 *   unit tests → the offline evaluation (mistake 1: a random split, too good; a split by date) → the product page's two
 *   rows (mistake 2: the same popular items on every page; cosine similarity) → a product nobody has bought yet: the
 *   product texts embedded by multilingual-e5-small in headless Chrome (transformers.js), a hybrid that fills the rows
 *   → a member's page (mistake 3: a tool already bought and an out-of-stock item shown; a display rule + its test).
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every page of the shop (js/site-snapshot.js) — tools/snapshots/ai-ec-recommend/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out } = window.Shop;
  const hold = (ms) => readHold(Math.round(ms * 1.45));
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '回だけの組み合わせは偶然かもしれない': { r: 'kaidakenokumiawasehaguuzenkamoshirenai', segs: ['回だけの', '組み合わせは', '偶然かも', 'しれない'] },
    '最後の': { r: 'saigono', segs: ['最後の'] },
    '週間を評価用に（それより前のログだけで学習する）': [
      { r: 'shuukanwohyoukayouni', segs: ['週間を', '評価用に'] },
      { r: '(soreyorimaenorogudakedegakushuusuru)', segs: ['（それより', '前の', 'ログだけで', '学習する）'] },
    ],
    '人気の商品ほど割り引く（コサイン類似度）': { r: 'ninkinoshouhinhodowaribiku(kosainnruijido)', segs: ['人気の', '商品ほど', '割り引く', '（コサイン', '類似度）'] },
    'ハイブリッド：協調フィルタリングの結果を先に並べ、足りない枠は商品説明の近い商品（埋め込み）で埋める': [
      { r: 'haiburiddo:kyouchoufirutaringunokekkawosakininarabe,', segs: ['ハイブリッド：', '協調', 'フィルタリングの', '結果を', '先に', '並べ、'] },
      { r: 'tarinaiwakuhashouhinsetsumeinochikaishouhin(umekomi)deumeru', segs: ['足りない', '枠は', '商品説明の', '近い', '商品', '（埋め込み）で', '埋める'] },
    ],
    '履歴の少ない新商品は、説明の近さだけで': { r: 'rirekinosukunaishinshouhinha,setsumeinochikasadakede', segs: ['履歴の', '少ない', '新商品は、', '説明の', '近さだけで'] },
    '履歴の少ない新商品は、商品説明の近さ（埋め込み）で補う': { r: 'rirekinosukunaishinshouhinha,shouhinsetsumeinochikasa(umekomi)deoginau', segs: ['履歴の', '少ない', '新商品は、', '商品説明の', '近さ', '（埋め込み）で', '補う'] },
    'ハイブリッド（＋埋め込み）': { r: 'haiburiddo(+umekomi)', segs: ['ハイブリッド', '（＋埋め込み）'] },
    '在庫切れと、もう買った道具（消耗品はまた買うので残す）は出さない': [
      { r: 'zaikogireto,moukattadougu', segs: ['在庫切れと、', 'もう', '買った', '道具'] },
      { r: '(shoumouhinhamatakaunodenokosu)hadasanai', segs: ['（消耗品は', 'また', '買うので', '残す）は', '出さない'] },
    ],
    '在庫切れと、もう買った道具は出さない（消耗品は出す）': [
      { r: 'zaikogireto,moukattadouguhadasanai', segs: ['在庫切れと、', 'もう', '買った', '道具は', '出さない'] },
      { r: '(shoumouhinhadasu)', segs: ['（消耗品は', '出す）'] },
    ],
  };
  const code = (lines, o) => K.codeScript(lines, JA, o);
  const plain = (key) => R[key].html.map((l) => l.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  const short = (n) => n.replace(/（[^（）]*）$/, '').replace(/^ハンドドリップ用/, '').replace(/（円すい形）/, '');
  const listed = (key, from) => { const L = plain(key); const i = L.findIndex((l) => l.includes(from)); return L.slice(i + 1).filter((l) => /^\s+\d+\./.test(l)).slice(0, 10).map((l) => l.replace(/^\s+\d+\.\s+\S+( 回)?\s+/, '')); };
  const uniq = (xs) => [...new Set(xs)];
  const SIM0 = `ドリッパー（陶器・2〜4杯）と一緒に買われた商品：${uniq(listed('sim0', '一緒に買われた').map(short)).slice(0, 4).join('・')}…`;
  const SIMBLEND = `冬のブレンド：一緒に買われた履歴はないが、説明の近い商品は ${uniq(listed('simBlend', '説明が近い').map(short)).slice(0, 3).join('・')}`;
  const PAN2 = 'フライパンのページも、ふた・ターナーなど調理道具が上に（定番は人気の分だけ割り引かれた）';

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
  /** elements of the shop's page (from the first to the last match) */
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const rs = els.map(screenRect);
    const left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.left + r.width));
    const top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.top + r.height));
    return { left: left - pad, top: top - pad, width: right - left + pad * 2, height: bottom - top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function selectWhole(line) { await Code.dragSelect(line, 0, Code.files[Code.active].lines[line].length); }
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: Math.round((o.hold || 1100) * 1.45) });
  }
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 26 });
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
    Term.render(o.noPrompt ? null : '<span class="caret"></span>');
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** the shop's page in the tab (the captured page loaded) */
  async function go(key, url, o = {}) {
    Browser.nav('app', { url, title: App.title(key), page: 'app', fav: 'dev' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  async function open(url, key, o = {}) {
    await Browser.typeUrl(url);
    await go(key, url, o);
  }
  /** the page scrolled so that the element's top sits `offset` px below the top of the view */
  async function scrollTo(sel, offset = 24, ms = 900) {
    const e = el(sel);
    if (!e) return;
    const w = App.frame('app').contentWindow;
    await App.scroll('app', Math.max(0, e.getBoundingClientRect().top + w.scrollY - offset), ms);
  }
  const devLines = (key) => Out(key).map((l) => l.replace(/^c(?=Restarting)/, '')).filter((l) => l.trim() !== '');
  /** node --watch: the dev server restarted after a save (the terminal is cleared first) */
  function restarted(key) {
    const t = TT.get('dev');
    const lines = devLines(key);
    if (t === TT.cur) { Term.lines.length = 0; TT.print('dev', lines); } else { t.lines.length = 0; t.lines.push(...lines); }
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the requirements and the data */
  scene('data', async () => {
    Caption.step(1);
    Caption.set('自主開発：雑貨の EC サイト（サンプル雑貨店・架空）の商品ページに出す「おすすめ」。データはすべて架空');
    await hoverLine('サンプル雑貨店（架空）', { ax: 0.35, hold: 1300 });
    await hoverLine('- 協調フィルタリング', { ax: 0.4, hold: 1100 });
    await hoverLine('- 埋め込み：', { ax: 0.4, hold: 1300 });
    await Code.openFile('notes/request.md', { top: 0 });
    Caption.set('要件：「この商品を見た人は…」と「あわせて買いたい」の 2 つの枠。新商品にも出したい');
    await hoverLine('「この商品を見た人は', { ax: 0.4, hold: 1100 });
    await hoverLine('「あわせて買いたい」', { ax: 0.4, hold: 1100 });
    await hoverLine('新商品（まだ買われていない）', { ax: 0.4, hold: 1200 });
    Caption.set('在庫切れや、買ったことのある道具は出さない。いつも同じ人気商品ばかりは避ける。過去のログで評価してから入れる');
    await hoverLine('在庫切れの商品は出さない', { ax: 0.4, hold: 1200 });
    await hoverLine('いつも同じ人気商品ばかり', { ax: 0.4, hold: 1100 });
    await hoverLine('評価：過去のログで', { ax: 0.4, hold: 1100 });

    await Code.openFile('scripts/catalog.mjs', { top: 0 });
    Caption.set('開発用の商品（架空）：8 カテゴリ・151 商品。with は一緒に買われやすいシリーズ（ドリッパー → フィルター・豆・ケトル）');
    await hoverLine("{ key: 'dripper', cat: 'coffee'", { ax: 0.55, hold: 1500 });
    await hoverLine("{ key: 'blend', cat: 'coffee'", { ax: 0.45, hold: 1200 });
    await hoverLine("{ key: 'wipes', cat: 'daily'", { ax: 0.45, hold: 1200 });
    await hoverLine('export const SOLD_OUT', { ax: 0.4, hold: 1000 });
    await Code.openFile('scripts/make-data.mjs', { top: 0 });
    Caption.set('会員 2,400 人の 1 年分のセッション：見る → 一緒に買う → ついで買い（レジ横の定番）。新着はよく見られる');
    await hoverLine('const weight = (s, day)', { ax: 0.4, hold: 1200 });
    await hoverLine('for (const w of s.with) {', { ax: 0.35, hold: 1100 });
    await hoverLine('// ついでに買う', { ax: 0.4, hold: 1300 });
    await hoverLine('// 動作確認用の会員（M0042）', { ax: 0.4, hold: 1400 });
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run data', Out('data'), { gap: 220 });
    await Term.run('Get-Content data\\events.jsonl -TotalCount 3', Out('head'), { gap: 200 });
    const at = Code.tree.findIndex((n) => n.path === 'notes');
    Code.tree.splice(at, 0, { path: 'data', dir: true, open: true }, { path: 'data/events.jsonl', dir: false }, { path: 'data/products.json', dir: false });
    Code.files['data/events.jsonl'] = Code.files['data/events.jsonl'] || Code.addFile('data/events.jsonl', '', { silent: true });
    Code.renderTree();
    Caption.set('閲覧 62,418 件・購入 30,499 件（2025/11/10〜2026/11/09）。1 行が 1 つの操作（いつ・誰が・どのセッションで・見た／買った）');
    Issue.ok(termRows(/閲覧 62,418|"type":"buy"/), '開発用のログ');
    await hold(2600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/products.json', { top: 0 });
    Caption.set('商品：ID・カテゴリ・価格・説明・消耗品か・発売日・在庫。説明の文章は、あとで埋め込みにも使う');
    await hoverLine('"description":', { ax: 0.45, hold: 1300 });
    await hoverLine('"consumable":', { ax: 0.4, hold: 900 });
    await hoverLine('"stock":', { ax: 0.4, hold: 1000 });
  });

  /* 2 — item-to-item collaborative filtering */
  scene('cf', async () => {
    Caption.step(2);
    skip('18:44');
    await Code.panel(false);
    await Code.openFile('src/data.mjs', { top: 0 });
    Caption.set('ログはセッション（1 回の訪問）ごとにまとめる');
    await hoverLine('export const itemsOf', { ax: 0.4, hold: 1200 });
    await Code.openFile('src/cf.mjs', { top: 0 });
    Caption.set('協調フィルタリング（商品どうし）：同じセッションで一緒に見られた・買われた回数を数える');
    await hoverLine('const co = new Map();', { ax: 0.4, hold: 1100 });
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.cf), { kps: 18 });
    await Code.save();
    check('src/cf.mjs', F.want['src/cf.mjs'][0], 'cf');
    Caption.set('2 回以上一緒に出た組み合わせを、多い順に 50 件まで。商品ページは近い順に並べる');
    await hoverLine('if (n < 2) continue;', { ax: 0.4, hold: 1200 });
    await hoverLine('sim.set(a, list.sort', { ax: 0.4, hold: 1100 });

    await Code.openFile('test/recommend.test.mjs', { top: 0 });
    Caption.set('単体テスト：指標（Recall@10・NDCG@10）・日付での分け方・一緒に買われた回数の多い商品が近いか');
    await hoverLine("test('Recall@10 と NDCG@10'", { hold: 900 });
    await hoverLine("test('日付で分ける", { hold: 800 });
    await hoverLine("test('協調フィルタリング：", { hold: 900 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('npm test', Out('test1'), { gap: 80 });
    Issue.ok(termRows(/ℹ pass 3|ℹ fail 0/), '3 件とも合格');
    await hold(1800);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile('scripts/similar.mjs', { top: 0 });
    Caption.set('近さを確かめるスクリプト：一緒に買われた回数の多い順に 10 件（埋め込みがあれば、説明の近い順も）');
    await hoverLine("const cf = itemCF(shop.sessions, 'buy').similar(id, 10);", { ax: 0.45, hold: 1400 });
    await Code.panel(true, { tall: true });
    await Term.run('npm run similar -- dripper-2', Out('sim0'), { gap: 150 });
    Caption.set(SIM0);
    Issue.ok(termRows(/^\s+\d+\.\s/, 900, 12), '一緒に買われた回数');
    await hold(3000);
    Issue.hide();
  });

  /* 3 — the offline evaluation (mistake 1: a random split) */
  scene('eval', async () => {
    Caption.step(3);
    skip('18:58');
    await Code.panel(false);
    await Code.openFile('src/metrics.mjs', { top: 0 });
    Caption.set('評価の指標：Recall@10（当てたい商品のうち 10 件に入った割合）・NDCG@10（当たりが上にあるほど高い）');
    await hoverLine('export function recallAt', { ax: 0.4, hold: 1300 });
    await hoverLine('export function ndcgAt', { ax: 0.4, hold: 1300 });
    Caption.set('カバレッジ（全商品のおすすめに出てくる商品の割合）と、人気上位の商品が枠を占める割合も見る');
    await hoverLine('export function coverage', { ax: 0.4, hold: 1200 });
    await hoverLine('export function popularShare', { ax: 0.4, hold: 1200 });
    await Code.openFile('scripts/eval.mjs', { top: 0 });
    Caption.set('評価：評価用のセッションで最初に買った商品からおすすめ 10 件を出し、ほかに買った商品が入るか');
    await hoverLine('const cases = test.map', { ax: 0.5, hold: 1500 });
    await hoverLine('const pop = popular(train);', { ax: 0.4, hold: 1100 });
    Caption.set('比べるのは人気順（ベースライン）。カバレッジと人気上位 20 商品の割合も見る');
    await hoverLine('pct(coverage(lists', { ax: 0.4, hold: 1100 });
    await hoverLine('pct(popularShare(lists, top20))', { ax: 0.4, hold: 1100 });
    await hoverLine('const { train, test } = randomSplit', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    await Term.run('npm run eval', Out('eval0'), { gap: 140 });
    Caption.issue('評価が甘い', 'Recall@10 が 0.646。評価用のセッションが 1 年中から選ばれ、それより後のログでも学習している（未来が混ざる）');
    Issue.show(termRows(/評価に使ったセッション|協調フィルタリング\s+0\.646/), '2025-11-10〜2026-11-09');
    await wait(3200);
    Issue.hide();

    await Code.panel(false);
    Caption.set('本番は「今日までのログで、これから」を当てる → 最後の 2 週間を評価用にして、それより前だけで学習');
    const sl = Code.find('// 評価用に 15%').line;
    await Code.selectLines(sl, sl + 1);
    await Code.type(code(F.typed.split), { kps: 17 });
    await Code.save();
    check('scripts/eval.mjs', F.want['scripts/eval.mjs'][0], 'split');
    await Code.panel(true, { tall: true });
    await again('npm run eval', Out('eval1'), { gap: 140 });
    Caption.fixed('日付で分けると Recall@10 は 0.646 → 0.522、新商品からは 0.188。人気順の 0.314 よりは上');
    Issue.ok(termRows(/評価に使ったセッション|人気順|協調フィルタリング/), '本番に近い評価');
    await hold(2800);
    Issue.hide();
  });

  /* 4 — the product page (mistake 2: the same popular items everywhere) */
  scene('page', async () => {
    Caption.step(4);
    skip('19:14');
    await Code.panel(false);
    await Code.openFile('server.mjs', { top: 0 });
    Caption.set('開発サーバー：起動のときに今日までのログでモデルを作り、商品ページに 2 つの枠を出す');
    await hoverLine('const model = await buildModel(shop);', { ax: 0.4, hold: 1100 });
    await hoverLine('const viewed = recommend(model.viewed', { ax: 0.45, hold: 1000 });
    await hoverLine('const bought = recommend(model.bought', { ax: 0.45, hold: 1000 });
    await Code.openFile('src/recommend.mjs', { top: 0 });
    Caption.set('商品ページのおすすめ：モデルの近い順に、商品の情報を付けて 10 件');
    await hoverLine('return model.similar(id, 40)', { ax: 0.4, hold: 1300 });
    await Code.openFile('src/page.mjs', { top: 0 });
    await hoverLine("${row('この商品を見た人は", { ax: 0.45, hold: 1100 });
    await hoverLine("${row('あわせて買いたい'", { ax: 0.45, hold: 1100 });
    await Code.panel(true);
    await TT.add('dev');
    await Term.run('npm run dev', Out('dev1'), { noPrompt: true, gap: 70 });
    TT.serving(true);
    await wait(400);
    await Win.switchTo('browser');
    Caption.set('商品ページで確認：マグカップ（白）');
    const dp = devLines('devPages1');
    await open('localhost:4642/products/mug-1', 'mug1', { ms: 600 });
    TT.print('dev', dp.slice(0, 2));
    Caption.set('商品の情報（価格・在庫・説明）の下に、おすすめの 2 つの枠');
    await hoverUi(el('.info h1'), { ax: 0.3, hold: 1200 });
    await hoverUi(el('.info .st'), { ax: 0.5, hold: 900 });
    await scrollTo('#viewed', 20);
    Caption.set('「この商品を見た人は…」は一緒に見られた商品：コーヒー豆・ドリッパー・ほかの色のマグカップ');
    Issue.ok(inApp('#viewed .card'), '一緒に見られた');
    await hold(2200);
    Issue.hide();
    Caption.issue('人気商品ばかり', '「あわせて買いたい」の先頭が除菌ウェットシート（マグカップとは関係のない、レジ横の定番）');
    Issue.show(inApp('#bought .card[data-id="wipes-1"]'), '除菌ウェットシート');
    await wait(2800);
    Issue.hide();
    await open('localhost:4642/products/pan-1', 'pan1', { ms: 500 });
    TT.print('dev', dp.slice(2));
    await scrollTo('#viewed', 20);
    Caption.issue('人気商品ばかり', 'フライパンにも除菌ウェットシート・エコバッグ・マスキングテープ。どの商品にも同じ定番が並ぶ');
    Issue.show(inApp('#bought .card[data-id="wipes-1"], #bought .card[data-id^="ecobag-"], #bought .card[data-id^="tape-"]'), '同じ定番');
    await wait(3000);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('src/cf.mjs');
    Caption.set('原因：一緒に出た回数そのままだと、どの商品ともよく一緒に買われる定番が上に来る');
    const cl = Code.find(F.COS_BAD).line;
    Issue.show(linesRect(cl, cl, 520), '回数そのまま', { below: true });
    await wait(2600);
    Issue.hide();
    Caption.set('回数を、それぞれの商品の人気（出てきた回数）で割り引く：コサイン類似度');
    await typeAfter('if (n < 2) continue;', [F.typed.cosComment], { kps: 14 });
    await Code.overwrite(F.COS_BAD, F.COS_OK, { kps: 18 });
    await Code.save();
    check('src/cf.mjs', F.want['src/cf.mjs'][1], 'cos');
    await Code.panel(true, { tall: true });
    restarted('devRestart2');
    await wait(900);
    await TT.pick('powershell');
    await again('npm run eval', Out('eval2'), { gap: 140 });
    Caption.fixed('人気上位20の割合 43.8% → 27.6%、カバレッジ 89.4% → 94.7%。Recall@10 は 0.522 → 0.461 に下がる（定番のついで買いも「当たり」に数えるため）');
    Issue.ok(termRows(/協調フィルタリング/), '定番に頼らない');
    await hold(3200);
    Issue.hide();
    await Win.switchTo('browser');
    const d2 = devLines('devPages2');
    await Browser.reload(async () => { await wait(300); await App.load('app', 'mug2'); });
    Browser.nav('app', { url: 'localhost:4642/products/mug-1', title: App.title('mug2') });
    TT.print('dev', d2.slice(0, 1));
    await scrollTo('#viewed', 20, 700);
    Caption.set('マグカップのページは、ドリッパー・コーヒー豆・サーバーなど、コーヒーまわりの商品に');
    Issue.ok(inApp('#bought .card'), 'あわせて買いたい');
    await hold(2400);
    Issue.hide();
    await open('localhost:4642/products/pan-1', 'pan2', { ms: 500 });
    TT.print('dev', d2.slice(1, 2));
    await scrollTo('#viewed', 20, 700);
    Caption.set(PAN2);
    Issue.ok(inApp('#bought .card'), 'あわせて買いたい');
    await hold(2600);
    Issue.hide();
  });

  /* 5 — a product nobody has bought yet: embeddings and the hybrid */
  scene('embed', async () => {
    Caption.step(5);
    skip('19:31');
    const d2 = devLines('devPages2');
    await open('localhost:4642/products/blend-1', 'blend2', { ms: 500 });
    TT.print('dev', d2.slice(2));
    Caption.set('明日（11/10）発売の新商品「冬のブレンド」：まだ誰も見ても買ってもいないので、どちらの枠も空');
    Issue.show(inApp('#viewed, #bought'), '履歴がない');
    await wait(2800);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('public/embed.js', { top: 0 });
    Caption.set('商品説明を埋め込む：多言語の埋め込みモデル（multilingual-e5-small）を、ブラウザーの中（WebAssembly）で動かす');
    await hoverLine("export const MODEL = 'Xenova/multilingual-e5-small';", { ax: 0.45, hold: 1300 });
    await hoverLine('env.allowRemoteModels = false;', { ax: 0.4, hold: 1100 });
    await Code.openFile('scripts/embed-items.mjs', { top: 0 });
    Caption.set('商品名・カテゴリ・説明の文章を 384 次元のベクトルにして保存（Node からはヘッドレス Chrome で動かす）');
    await hoverLine('const text = (p) =>', { ax: 0.45, hold: 1300 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('npm run embed', Out('embed'), { gap: 900 });
    Issue.ok(termRows(/Xenova|151 \/ 151|384 次元/), '151 商品・384 次元');
    await hold(2000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('src/content.mjs', { top: 0 });
    Caption.set('説明の近さ：長さ 1 にそろえたベクトルの内積（コサイン類似度）。近い順に 50 件まで');
    await hoverLine('const dot = (a, b)', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    await Term.run('npm run similar -- blend-1', Out('simBlend'), { gap: 150 });
    Caption.set(SIMBLEND);
    Issue.ok(termRows(/購入の履歴がありません|^\s+\d+\.\s+0\.\d+/, 900, 14), '説明の近さ');
    await hold(3000);
    Issue.hide();

    await Code.panel(false);
    Caption.set('ハイブリッド：協調フィルタリングを先に並べ、足りない枠と履歴の少ない新商品は、説明の近い商品で埋める');
    await Code.newFile('src/hybrid.mjs');
    await Code.type(code(F.typed.hybrid), { kps: 16 });
    await Code.save({ noStatus: true });
    check('src/hybrid.mjs', F.want['src/hybrid.mjs'], 'hybrid');
    await hoverLine('if ((cf.count.get(id) || 0) < minCount) return near;', { ax: 0.45, hold: 1300 });
    await hoverLine('for (const r of near) if (list.length < k', { ax: 0.45, hold: 1300 });
    await Code.openFile('src/model.mjs');
    await typeAfter("import { itemCF } from './cf.mjs';", F.typed.modelImports, { kps: 24 });
    const rl = Code.find('  return { viewed, bought };').line;
    await selectWhole(rl);
    await Code.type(code(F.typed.modelBody), { kps: 20 });
    await Code.save();
    check('src/model.mjs', F.want['src/model.mjs'], 'model');
    await Code.panel(true, { tall: true });
    restarted('devRestart3');
    await wait(700);
    await Code.panel(false);
    await Code.openFile('scripts/eval.mjs');
    Caption.set('評価にもハイブリッドを足して比べる');
    await typeAfter("import { recallAt, ndcgAt, coverage, popularShare } from '../src/metrics.mjs';", F.typed.evalImports, { kps: 24 });
    await typeAfter("const models = { '人気順（ベースライン）': pop, '協調フィルタリング': cf };", [F.typed.evalModel], { kps: 20 });
    await Code.save();
    check('scripts/eval.mjs', F.want['scripts/eval.mjs'][1], 'eval-hybrid');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await again('npm run eval', Out('eval3'), { gap: 140 });
    Caption.fixed('ハイブリッド：Recall@10 0.461 → 0.497、新商品からは 0.188 → 0.379。カバレッジ 98.0%');
    Issue.ok(termRows(/協調フィルタリング|ハイブリッド/), '新商品にも当たる');
    await hold(2800);
    Issue.hide();

    await Win.switchTo('browser');
    const d3 = devLines('devPages3');
    await Browser.reload(async () => { await wait(300); await App.load('app', 'blend3'); });
    Browser.nav('app', { url: 'localhost:4642/products/blend-1', title: App.title('blend3') });
    TT.print('dev', d3.slice(0, 1));
    await scrollTo('#viewed', 20, 700);
    Caption.set('冬のブレンドにも、説明の近い商品（ほかの豆・キャニスター・サーバー）が出た');
    Issue.ok(inApp('#viewed .card, #bought .card'), '説明の近い商品');
    await hold(2400);
    Issue.hide();
  });

  /* 6 — a member's page (mistake 3: a tool already bought, an out-of-stock item) */
  scene('rules', async () => {
    Caption.allDone();
    skip('19:52');
    const d3 = devLines('devPages3');
    await open('localhost:4642/products/dripper-2', 'drip3', { ms: 500 });
    Caption.set('会員でも確認：デモ会員（M0042）でログインして、ドリッパー（陶器・2〜4杯）');
    await clickUi(el('a.member.login'), { kind: 'hand', after: 80 });
    await go('drip3m', 'localhost:4642/products/dripper-2', { ms: 500 });
    TT.print('dev', d3.slice(1));
    await scrollTo('#viewed', 20, 700);
    Caption.issue('表示のルール', '10/18 に買った細口ケトル（1.0L）と、在庫切れのフィルター（2〜4杯用）が「あわせて買いたい」に出ている');
    Issue.show(inApp('#bought .card[data-id="kettle-2"], #bought .card[data-id="filter-2"]'), '買った道具・在庫切れ');
    await wait(3200);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('src/recommend.mjs');
    Caption.set('近い順に並べたあとで、在庫切れと、会員がもう買った道具を外す（フィルターや豆などの消耗品はまた買うので残す）');
    await typeAfter('.map((r) => ({ ...shop.product(r.id), score: r.score }))', F.typed.filter, { kps: 19 });
    await Code.save();
    check('src/recommend.mjs', F.want['src/recommend.mjs'], 'filter');
    await Code.openFile('test/recommend.test.mjs');
    await typeAfter("import { itemCF } from '../src/cf.mjs';", [F.typed.testImport], { kps: 30 });
    const L = Code.files[Code.active].lines;
    const last = L.lastIndexOf('});');
    await Code.reveal(last, 500);
    await Code.newLineAfter(last);
    await Code.type(code(['', ...F.typed.test], { after: '});' }), { kps: 30 });
    await Code.save();
    check('test/recommend.test.mjs', F.want['test/recommend.test.mjs'], 'test');
    await Code.panel(true, { tall: true });
    restarted('devRestart4');
    await TT.pick('powershell');
    await again('npm test', Out('test4'), { gap: 80 });
    Caption.fixed('表示のルールのテストを足して、4 件とも合格');
    Issue.ok(termRows(/在庫切れと、もう買った道具|ℹ pass 4/), '4 件とも合格');
    await hold(2000);
    Issue.hide();

    await Win.switchTo('browser');
    await Browser.reload(async () => { await wait(300); await App.load('app', 'drip4m'); });
    Browser.nav('app', { url: 'localhost:4642/products/dripper-2', title: App.title('drip4m') });
    TT.print('dev', devLines('devPages4'));
    await scrollTo('#viewed', 20, 700);
    Caption.fixed('買った細口ケトル（1.0L）と在庫切れのフィルター（2〜4杯用）が消えた。消耗品のフィルター（1〜2杯用）は残る');
    Issue.ok(inApp('#bought .card'), 'あわせて買いたい');
    await hold(2600);
    Issue.hide();
    Caption.set('協調フィルタリング・埋め込み・日付で分けた評価・表示のルールで、商品ページの「おすすめ」に');
    await wait(5000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Code.init(F.files, F.tree);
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
