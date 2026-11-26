/*
 * Timeline: 外観検査ステーション — a self-developed visual inspection of aluminium caps on a production line (the factory,
 * the line, the product and every image are fictional: the images are drawn by the project's own script).
 * The cap's top is photographed; a model trained on good parts only flags scratches, chips, missing print and dirt.
 * A slice of the work: the request, the synthetic sample images (good 40 for training, validation and test sets with
 * defects) → patch features with DINOv2-small in the browser (transformers.js) → PatchCore's idea (a memory of the good
 * parts' patches, the distance to the nearest one = the anomaly score) and tests → the evaluation: good parts turned at
 * another angle are flagged (the training photos were all taken in a jig) → align() turns the red mark up → missing print
 * scores like a good part (a blank patch finds a blank patch elsewhere) → compare only with the same position →
 * the station page on the line: the line's light makes good parts NG → evenLight() → the station judges correctly.
 * The code is the real project (js/files.js); every terminal output and every judgement of the station page is what it
 * printed / judged when run (js/runs.js); the page is its own HTML / CSS / render.js (js/app-src.js, js/apps.js).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, ST = window.STA;
  const { $, esc, wait, tween, Ease, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const FL = F.files, SV = F.states;
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const lines = (text) => text.replace(/\n+$/, '').split('\n');
  const norm = (t) => t.replace(/\n+$/, '');

  /* ------------------------------------------------ Japanese typed through the IME (code comments, the commit) */
  const JA = {};
  const code = (ls, o = {}) => K.codeScript(ls, JA, { unit: '  ', ...o });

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
    if (/^✖ /.test(l) || /^ {2}✗ /.test(l)) return `<span class="tr">${h}</span>`;
    if (/^ℹ /.test(l)) return `<span class="tc">${h}</span>`;
    return h;
  };
  async function run(cmd, out, o = {}) {
    const body = [];
    out.forEach((l, i) => { const w = o.pace && o.pace(l, i); if (w) body.push(w); body.push(fmt(l)); });
    await Term.run(cmd, body, { kps: 24, gap: o.gap || 80, ...o });
  }
  const fitPace = (l) => (/^ {2}学習用（良品）/.test(l) ? 1300 : /^良品/.test(l) ? 900 : 0);
  const evalPace = (l) => (/^検証用 \d+ 枚の異常度/.test(l) ? 2300 : /^テスト用 \d+ 枚の異常度/.test(l) ? 1800 : 0);
  /** the terminal panel opens and takes the focus (the editor's caret goes, as in VS Code) */
  async function termOpen(o = {}) {
    Code.ins = null;
    Code.render();
    Term.render(null);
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
  const frameEl = (sel) => () => ST.q(sel);
  /** scroll the station page so that el is near the top (null: back to the top) */
  async function scrollFrame(el, ms = 900) {
    const w = ST.doc.defaultView, from = w.scrollY;
    const to = el ? Math.max(0, from + el.getBoundingClientRect().top - 80) : 0;
    await tween(ms, (e) => w.scrollTo(0, from + (to - from) * e), Ease.inOut);
  }
  /** Ctrl+A in the editor: every line of the file selected (as selectLines leaves it) */
  async function selectAll(path) {
    await Keycap.show(['Ctrl', 'A'], 520);
    Code.ins = null;
    Code.sel = null;
    Code.msel = { a: 0, b: Code.files[path].lines.length - 1 };
    Code.render();
    await wait(300);
  }
  /** Delete over the selected lines */
  async function del() {
    await Keycap.show(['Delete'], 420);
    Code.target().render('', '');
    Code.render();
    await wait(260);
  }
  /** the station page judging the line's frames one by one (what app.js does when the camera sends them) */
  async function lineRun(results, o = {}) {
    for (let i = 0; i < results.length; i++) {
      ST.push(results[i]);
      if (o.on) await o.on(results[i], i);
      await wait(o.every || 900);
    }
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the synthetic sample images, the 学習データ view of the station page */
  scene('request', async () => {
    Caption.step(1);
    Caption.set('自主開発：製造ラインの外観検査を、良品の画像だけで学習する AI で（工場・製品・画像はすべて架空）');
    await hover(Code.lineEl(2), 900, { ax: 0.3 });
    await Code.openFile('notes/request.md', { top: 0 });
    const r1 = Code.findLine(/^1\. カメラの画像から/), r5 = Code.findLine(/^5\. 画像は社外に/);
    await hover(Code.lineEl(r1), 600, { ax: 0.3 });
    Issue.ok(linesRect(r1, r5, 1100), 'NG の判定・良品だけで学習・ヒートマップ・見逃しを防ぐ');
    await hold(2300);
    const rr = Code.findLine(/^ラインではキャップの向き/);
    Issue.ok(linesRect(rr, rr + 1, 1100), 'ラインでは向きがばらばら／学習用は治具で撮影');
    await hold(1900);
    Issue.hide();
    Caption.set('サンプル画像は架空：スクリプトがアルミキャップの上面を canvas で描く（良品・キズ・欠け・印字かすれ・異物）');
    await Code.openFile('scripts/make-images.mjs', { top: 0 });
    Issue.ok(linesRect(2, 5, 1150), '学習用は良品だけ／検証用・テスト用は不良も（向きはばらばら）／ラインのカメラ');
    await hold(2200);
    const dr = Code.findLine(/^function draw\(it, SIZE\)/);
    await Code.reveal(dr + 30, 600);
    const df = Code.findLine(/^ {2}if \(it\.label === 'print'\)/);
    Issue.ok(linesRect(df, df + 1, 900), '不良：印字かすれ・キズ・欠け・異物を描き足す');
    await hold(1700);
    Issue.hide();
    skip('16:04');
    await termOpen();
    await run('npm run images', R.images, { pace: (l) => (/^train /.test(l) ? 2600 : 0) });
    addDir('data', 'node_modules');
    Code.addFile('data/labels.csv', FL['data/labels.csv'], { silent: true });
    Code.renderTree();
    Code.show('data/labels.csv', { top: 0 });
    Caption.set('data/labels.csv：画像ごとの正解（良品／不良の種類）・向き・照明。評価だけに使う');
    Issue.ok(linesRect(0, 4, 700), 'file・label・angle・light');
    await hold(1700);
    Issue.hide();
    const im = await termLine(/^train /), il = await termLine(/^line /);
    Issue.ok(termRect(im, il, 560), '学習用の良品 40（＋ラインのカメラの良品 20）・検証用・テスト用・ライン 18');
    await hold(1500);
    Issue.hide();
    // the images in the station page's 学習データ view (the page exists already; its server serves data/)
    Caption.set('検査ステーションの画面（作成済み）を開発サーバーで開き、「学習データ」で画像を見る');
    await newTerminal();
    await run('npm run dev', R.dev, { noPrompt: true });
    await hold(200);
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:4660/#data');
    Browser.loading('app', true);
    ST.view('data');
    Browser.nav('app', { title: '外観検査ステーション', url: 'http://localhost:4660/#data', page: 'app', fav: 'st' });
    await wait(500);
    Browser.loading('app', false);
    await hover(ST.q('#view-data figure img'), 800);
    Issue.ok(frameEl('#view-data .row'), '良品：試験室で、治具で向きをそろえて撮影');
    await hold(1900);
    const rows = ST.doc.querySelectorAll('#view-data .row');
    await scrollFrame(rows[2].previousElementSibling);
    Issue.ok(() => rows[2] || null, '欠け：縁が欠ける（向きはばらばら）');
    await hold(1700);
    await scrollFrame(rows[3].previousElementSibling);
    Issue.ok(() => rows[3] || null, '印字かすれ：文字の一部が消える');
    await hold(1700);
    await scrollFrame(ST.doc.querySelector('#view-data h2:last-of-type'));
    Issue.ok(() => rows[4] || null, '異物：黒っぽい付着物');
    await hold(1600);
    Issue.hide();
    await scrollFrame(null);
    await Win.switchTo('code');
  });

  /* 2 — patch features with DINOv2-small in the browser (transformers.js) */
  scene('features', async () => {
    Caption.step(2);
    Caption.set('画像の特徴：DINOv2-small（自己教師あり学習の画像モデル）を、ブラウザーの中で動かす（transformers.js）');
    skip('16:09');
    await Code.panel(false);
    await collapse('notes');
    const V = lines(SV.featuresV1);
    const iIn = V.findIndex((l) => l.startsWith('/** モデルの入力'));
    const iPa = V.findIndex((l) => l.startsWith('/** マスごとの特徴'));
    const iEnd = V.findIndex((l, j) => j > iPa && l === '}');
    await Code.newFile('public/features.js');
    await Code.paste(V.slice(0, iIn + 1).join('\n') + '\n');
    const ss = Code.findLine(/^export const SIZE = 224/);
    Issue.ok(linesRect(ss, ss, 900), '224×224 の画像 → 16×16 マス × 384 次元');
    await hold(1500);
    Issue.hide();
    await Code.type(code(V.slice(iIn + 1, iPa - 1)), { kps: 28 });
    await Code.paste('\n\n' + V[iPa]);
    Caption.set('マスごとの特徴：モデルの出力の先頭（画像全体）を除いた 256 マス分を取り出す');
    await Code.type(code(V.slice(iPa + 1, iEnd + 1), { after: V[iPa] }), { kps: 28 });
    await Code.paste('\n' + V.slice(iEnd + 1).join('\n'));
    check('public/features.js', SV.featuresV1, 'features-v1');
    await Code.save({ status: 'U' });
    const sl = Code.findLine(/return last_hidden_state\.data\.slice/);
    await Code.reveal(sl, 500);
    Issue.ok(linesRect(sl - 2, sl, 1100), 'last_hidden_state：1 + 256 行 × 384');
    await hold(2000);
    const pr = Code.findLine(/^export function prepare/);
    Issue.ok(linesRect(pr - 1, pr + 2, 900), 'いまは 224×224 に縮めるだけ');
    await hold(1600);
    Issue.hide();
    Caption.set('src/features.mjs（作成済み）：Node のスクリプトからヘッドレス Chrome で呼び、特徴を cache/ に保存');
    await Code.openFile('src/features.mjs', { top: 0 });
    const ca = Code.findLine(/const c = `cache\/\$\{prep\}/);
    Issue.ok(linesRect(ca, ca, 1100), '前処理の版ごとに cache/ に保存して使い回す');
    await hold(1900);
    Issue.hide();
  });

  /* 3 — PatchCore's idea: the memory of good patches (thinned), the anomaly score, tests, npm run fit */
  scene('memory', async () => {
    Caption.step(3);
    Caption.set('PatchCore の考え方：良品のマスを記憶し、検査するマスごとに「いちばん近い良品のマス」までの距離を異常度に');
    skip('16:21');
    const PC = lines(SV.patchcoreV1);
    const iCo = PC.findIndex((l) => l.startsWith('/** 良品の記憶を間引く'));
    const iSc = PC.findIndex((l) => l.startsWith('/** 1 枚の異常度'));
    const iScEnd = PC.length - 1;
    const iU = PC.findIndex((l) => l.startsWith('/** 特徴を長さ 1 に'));
    await Code.newFile('src/patchcore.mjs');
    await Code.paste(PC.slice(0, iU + 1).join('\n') + '\n');
    await Code.type(code(PC.slice(iU + 1, iCo - 1)), { kps: 26 });
    await Code.paste('\n\n');
    Issue.ok(linesRect(iU, iU, 900), '長さ 1 にそろえる：距離² = 2 − 2 × 内積');
    await hold(1500);
    Issue.hide();
    await Code.paste(PC.slice(iCo, iSc).join('\n') + '\n');
    const co = Code.findLine(/^export function coreset/);
    await Code.reveal(co + 20, 500);
    Issue.ok(linesRect(co - 1, co, 1150), '記憶を間引く：いちばん遠いマスから順に代表を選ぶ（貪欲法）');
    await hold(2000);
    Issue.hide();
    await Code.paste(PC[iSc]);
    Caption.set('異常度：マスごとに記憶の全マスと内積をとり、いちばん近いものまでの距離（長さ 1 なので √(2 − 2 × 内積)）');
    await Code.type(code(PC.slice(iSc + 1, iScEnd + 1), { after: PC[iSc] }), { kps: 30 });
    check('src/patchcore.mjs', SV.patchcoreV1, 'patchcore-v1');
    await Code.save({ status: 'U' });
    const dt = Code.findLine(/dot \+= f\[i \* DIM \+ k\] \* bank\[j \* DIM \+ k\]/);
    Issue.ok(linesRect(dt - 3, dt + 3, 1000), '記憶のどのマスでもよいので、いちばん近いもの');
    await hold(2000);
    Issue.hide();
    Caption.set('単体テスト：記憶と同じなら 0・記憶にないマスがいちばん高い・間引き・しきい値');
    await Code.newFile('test/patchcore.test.mjs');
    await Code.paste(norm(SV.testV1));
    await Code.save({ status: 'U' });
    await termOpen();
    await newTerminal();
    await run('npm test', R.testV1);
    const tp = await termLine(/ℹ pass 4/);
    Issue.ok(termRect(tp, null, 360), '4 件とも成功');
    await hold(1300);
    Issue.hide();
    Caption.set('良品の記憶を作る：学習用の良品 40 枚 × 256 マスの特徴 → 代表 2,560 マスに間引いて model/bank.f32 へ');
    skip('16:38');
    await Code.panel(false);
    await Code.newFile('scripts/fit.mjs');
    await Code.paste(norm(SV.fitV1));
    await Code.save({ status: 'U' });
    const cs = Code.findLine(/^const bank = coreset\(rows, KEEP\)/);
    Issue.ok(linesRect(cs, cs, 700), '10,240 マス → 2,560 マス');
    await hold(1500);
    Issue.hide();
    await termOpen();
    await run('npm run fit', R.fitV1, { pace: fitPace });
    addDir('cache', 'data');
    addDir('model', 'node_modules');
    const fl = await termLine(/^良品のマス/);
    Issue.ok(termRect(fl, null, 820), '良品のマス 10,240 → 代表 2,560 マス');
    await hold(1500);
    Issue.hide();
  });

  /** 見逃し・過検出 of a block (検証用 / テスト用) of an `npm run eval` output */
  function stat(out, name) {
    const i = out.findIndex((l) => l.startsWith(name + ' ') && /判定 NG/.test(l));
    const m = out.slice(i).find((l) => /^適合率/.test(l)).match(/見逃し (\d+)・過検出 (\d+)/);
    return { miss: +m[1], over: +m[2] };
  }
  /** the terminal rows of the 検証用 / テスト用 block: its header … the 適合率 row (and its ✗ rows) */
  async function evalBlock(name) {
    const els = termEls();
    const h = els.filter((e) => e.textContent.startsWith(name + ' ') && /判定 NG/.test(e.textContent)).pop();
    if (!h) return {};
    const k = els.indexOf(h);
    const p = els.slice(k).find((e) => /^適合率/.test(e.textContent));
    const x = els.slice(els.indexOf(p) + 1).filter((e, j, a) => a.slice(0, j + 1).every((y) => /^ {2}(✗|…)/.test(y.textContent)));
    await termLine(new RegExp('^' + name + ' \\d+ 枚 +判定'));
    return { head: h, prec: p, errs: x };
  }

  /* 4 — the evaluation: good parts at another angle are flagged → align() */
  scene('rotation', async () => {
    Caption.step(4);
    Caption.set('評価：しきい値は検証用（val）で決め、テスト用（test）は確かめるだけに使う');
    skip('16:47');
    await Code.panel(false);
    await Code.newFile('scripts/eval.mjs');
    await Code.paste(norm(FL['scripts/eval.mjs']));
    await Code.save({ status: 'U' });
    const pt = Code.findLine(/^const th = pickThreshold\(val\)/);
    await Code.reveal(pt, 500);
    Issue.ok(linesRect(pt, pt + 1, 1000), '検証用の不良をすべて NG にできる、いちばん高いしきい値（見逃しを防ぐ）');
    await hold(2000);
    Issue.hide();
    await termXL(true);
    await run('npm run eval', R.evalV1, { pace: evalPace, gap: 40 });
    const s1 = stat(R.evalV1, 'テスト用');
    const b1 = await evalBlock('テスト用');
    Caption.issue('評価', `テスト用の良品 40 枚中 ${s1.over} 枚を NG に（過検出）。NG にした良品は、どれも向きが 0° から離れたもの`);
    Issue.show(termRect(b1.head, b1.prec, 760), `良品 ${s1.over} 枚が NG`);
    await hold(2400);
    const ov = (b1.errs || []).filter((e) => /過検出/.test(e.textContent));
    if (ov.length) {
      Issue.show(termRect(ov[0], ov[ov.length - 1], 820), '過検出：向き 0° 以外の良品ばかり');
      await hold(2600);
    }
    Issue.hide();
    Caption.set('学習用の良品は、治具で向きをそろえて撮った写真だけ → 回った文字は「記憶にない」マスになる');
    await Win.switchTo('browser');
    const dr = ST.doc.querySelectorAll('#view-data .row');
    await hover(dr[0] && dr[0].querySelector('figure'), 700);
    Issue.ok(() => dr[0] || null, '学習用：赤い印が真上');
    await hold(1500);
    await scrollFrame(dr[2].previousElementSibling);
    Issue.show(() => dr[2] || null, '検証用・テスト用：向きはばらばら');
    await hold(1700);
    Issue.hide();
    await scrollFrame(null);
    await Win.switchTo('code');
    // the fix: turn the red mark up, centre the cap, mask the belt (it would turn too)
    Caption.set('位置合わせ：赤い三角（成形の印）が真上に来るように回し、キャップを真ん中に。外のコンベヤーは塗りつぶす');
    skip('16:58');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('public/features.js');
    const V1 = lines(SV.featuresV1), V2 = lines(FL['public/features.js']);
    const a0 = V2.findIndex((l) => l.startsWith('/** 向きをそろえる'));
    const aR = V2.findIndex((l) => l.includes('if (r > 90 && r > g * 2'));
    const aA = V2.findIndex((l) => l.startsWith('  const angle = Math.atan2'));
    const aE = V2.findIndex((l) => l.startsWith('/** モデルに入れる前の画像')) - 2;
    const tc = V1.findIndex((l) => l.startsWith('/** モデルに入れる前の画像')) - 2;
    await Code.clickAt(tc, V1[tc].length);
    await Code.paste('\n\n' + V2.slice(a0, aR).join('\n'));
    await Code.type(code([V2[aR]], { after: V2[aR - 1] }), { kps: 30 });
    await Code.paste('\n' + V2.slice(aR + 1, aA).join('\n'));
    await Code.type(code([V2[aA]], { after: V2[aA - 1] }), { kps: 30 });
    await Code.paste('\n' + V2.slice(aA + 1, aE + 1).join('\n'));
    const ag = Code.findLine(/^ {2}const angle = Math\.atan2/);
    Issue.ok(linesRect(ag - 4, ag, 1100), '赤い印とキャップの中心から、回っている角度');
    await hold(1900);
    const mk = Code.findLine(/キャップの外（コンベヤー）は塗りつぶす/);
    await Code.reveal(mk + 4, 500);
    Issue.ok(linesRect(mk, mk + 6, 1100), '回すとベルトの筋の向きが変わるので、検査の対象にしない');
    await hold(1900);
    Issue.hide();
    await Code.overwrite('return toCanvas(img);', [{ direct: 'return align(img);' }], { kps: 26 });
    await Code.overwrite("PREP = 'resize'", [{ direct: "PREP = 'align'" }], { kps: 26 });
    check('public/features.js', FL['public/features.js'], 'features-final');
    await Code.save();
    skip('17:04');
    await termXL(true);
    await run('npm run fit', R.fitV2, { pace: fitPace });
    await run('npm run eval', R.evalV2, { pace: evalPace, gap: 40 });
    const s2 = stat(R.evalV2, 'テスト用');
    const b2 = await evalBlock('テスト用');
    // the same good part before / after the alignment (both runs' ✗ rows)
    const row = (out, re) => out.find((l) => re.test(l));
    const sc = (l) => (l ? l.trim().split(/ +/)[4] : '');
    const f0 = (R.evalV1.find((l) => /✗ 過検出 {2}val\//.test(l)) || '').trim().split(/ +/)[2] || 'val/004.png';
    const esc0 = f0.replace(/[.]/g, '[.]');
    const before = sc(row(R.evalV1, new RegExp(esc0))), after = sc(row(R.evalV2, new RegExp(esc0)));
    Caption.fixed(`向きをそろえたら良品の異常度が下がった（${f0}：${before} → ${after || 'OK'}）。過検出はテスト用 ${s1.over} → ${s2.over} 枚`);
    Issue.ok(termRect(b2.head, b2.prec, 760), `過検出 ${s1.over} → ${s2.over}`);
    await hold(2400);
    Issue.hide();
  });

  /* 5 — missing print scores like a good part (a blank patch finds a blank patch elsewhere) → the same position only */
  scene('print', async () => {
    Caption.step(5);
    const low = await termLine(/^ {2}いちばん低い不良/);
    const lowText = low ? low.textContent.trim() : '';
    Caption.issue('評価', '印字かすれ（文字が 1 つ消えた）の異常度が良品と同じくらい → しきい値がそこまで下がり、良品も NG に');
    Issue.show(termRect(low, null, 760), lowText.replace(/^いちばん低い不良：/, 'しきい値を決めた不良：'));
    await hold(2600);
    Issue.hide();
    Caption.set('文字が消えた所は無地のマス → 記憶の「どこか」にある無地のマスとそっくり。でも同じ位置の良品には文字がある');
    await hold(2200);
    // the fix: the images are aligned now → compare each patch only with the good parts' patch at the same position
    Caption.set('位置合わせ済みなので、同じ位置のマスとだけ比べる：記憶は良品 40 枚の 256 マスをそのまま（間引かない）');
    skip('17:16');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('src/patchcore.mjs');
    const P1 = lines(SV.patchcoreV1), P2 = lines(FL['src/patchcore.mjs']);
    const c0 = P1.findIndex((l) => l.startsWith('/** 良品の記憶を間引く'));
    const c1 = P1.findIndex((l) => l.startsWith('/** 1 枚の異常度'));
    await Code.selectLines(c0 - 1, c1 - 1);
    await del();
    const s0 = P2.findIndex((l) => l.startsWith('/** 1 枚の異常度'));
    const sc = Code.findLine(/^\/\*\* 1 枚の異常度/);
    await Code.selectLines(sc, sc);
    await Code.paste(P2.slice(s0, s0 + 2).join('\n'));
    await Code.overwrite('m = bank.length / DIM;', [{ direct: 'm = bank.length / f.length;' }], { kps: 26 });
    await Code.overwrite('bank[j * DIM + k]', [{ direct: 'bank[(j * n + i) * DIM + k]' }], { kps: 26 });
    check('src/patchcore.mjs', FL['src/patchcore.mjs'], 'patchcore-final');
    await Code.save();
    const dt = Code.findLine(/bank\[\(j \* n \+ i\) \* DIM \+ k\]/);
    Issue.ok(linesRect(dt, dt, 1000), '良品 j 枚目の、同じ位置 i のマスと比べる');
    await hold(2000);
    Issue.hide();
    await Code.openFile('scripts/fit.mjs', { top: 0 });
    await Code.scrollX(0, 400);
    await selectAll('scripts/fit.mjs');
    await Code.paste(norm(SV.fitV2));
    check('scripts/fit.mjs', SV.fitV2, 'fit-v2');
    await Code.save();
    const bk = Code.findLine(/^const bank = rows;/);
    Issue.ok(linesRect(bk, bk, 700), '間引かない：位置ごとに 40 枚分');
    await hold(1500);
    Issue.hide();
    Caption.set('テストも合わせる：ほかの位置にある良品のマスと同じでも、同じ位置になければ異常（文字が消えた所）');
    await Code.openFile('test/patchcore.test.mjs', { top: 0 });
    await Code.scrollX(0, 400);
    await selectAll('test/patchcore.test.mjs');
    await Code.paste(norm(FL['test/patchcore.test.mjs']));
    check('test/patchcore.test.mjs', FL['test/patchcore.test.mjs'], 'test-final');
    await Code.save();
    const nt = Code.findLine(/^test\('ほかの位置にある良品のマスと同じでも/);
    Issue.ok(linesRect(nt, nt + 6, 1100), '文字が消えた所のテスト');
    await hold(1600);
    Issue.hide();
    skip('17:27');
    await termXL(true);
    await run('npm test', R.testV2);
    await run('npm run fit', R.fitV3, { pace: fitPace });
    await run('npm run eval', R.evalV3, { pace: evalPace, gap: 40 });
    const s3 = stat(R.evalV3, 'テスト用'), v3 = stat(R.evalV3, '検証用');
    const b3 = await evalBlock('テスト用');
    Caption.fixed(`テスト用 64 枚：見逃し ${s3.miss}・過検出 ${s3.over}（しきい値は検証用で決めたもの。検証用の過検出は ${v3.over} 枚）`);
    Issue.ok(termRect(b3.head, b3.prec, 760), `見逃し ${s3.miss}・過検出 ${s3.over}`);
    await hold(2600);
    const v3b = await evalBlock('検証用');
    if (v3b.errs && v3b.errs.length) {
      Issue.show(termRect(v3b.errs[0], v3b.errs[v3b.errs.length - 1], 760), '検証用の良品 1 枚は NG のまま（過検出は検査員が見直す）');
      await hold(2200);
    }
    Issue.hide();
  });

  /* 6 — the station page on the line: the line camera's light makes good parts NG → its good parts go into the memory */
  const DEFECT = ['line/004', 'line/012'].map((x) => x.split('/')[1]);
  scene('station', async () => {
    Caption.step(6);
    Caption.set('検査ステーション：ラインのカメラ（シミュレーター）から 3 秒ごとに届く画像を、ブラウザーの中で判定する');
    skip('17:42');
    await termXL(false);
    await Code.panel(false);
    for (const d of ['scripts', 'src', 'test']) await collapse(d);
    await Code.openFile('public/app.js', { top: 0 });
    const ins = Code.findLine(/^async function inspect/);
    Issue.ok(linesRect(ins, ins + 4, 1100), '届いた画像 → 位置合わせ → 特徴 → 同じ位置の良品と比べる（スクリプトと同じコード）');
    await hold(2300);
    Issue.hide();
    await Code.openFile('server.mjs', { top: 0 });
    const ln = Code.findLine(/^function line\(req, res\)/);
    Issue.ok(linesRect(ln, ln + 1, 1000), 'ラインのカメラのシミュレーター：data/images/line の 18 枚を 3 秒ごとに送る');
    await hold(2000);
    Issue.hide();
    await Win.switchTo('browser');
    await click(ST.navLink('line'));
    ST.view('line');
    ST.empty();
    Browser.showUrl('http://localhost:4660/#line');
    await wait(700);
    Caption.set('F5 で読み直す：良品の記憶としきい値を読み込み、ラインの画像が届き始める');
    const L1 = R.station.line1;
    await Browser.reload(async () => { ST.start(L1.th); await wait(300); }, { key: 'F5' });
    let shown = false;
    const seenD = new Set();
    await lineRun(L1.items, {
      every: 1600,
      on: async (it) => {
        if (it.ng && DEFECT.includes(it.id) && !seenD.has(it.id)) {
          seenD.add(it.id);
          Issue.ok(frameEl('.shot'), it.id === '004' ? '欠け：本当の不良' : '異物：本当の不良');
          await hold(900);
          Issue.hide();
          return;
        }
        if (shown || !it.ng || DEFECT.includes(it.id)) return;
        shown = true;
        Caption.issue('照明', `ラインのカメラの良品（${it.id}）が NG に：ヒートマップは左側の暗い所`);
        Issue.show(frameEl('.shot'), '良品なのに NG');
        await hold(2400);
        Issue.hide();
      },
    });
    const ng1 = L1.items.filter((x) => x.ng), fp1 = ng1.filter((x) => !DEFECT.includes(x.id));
    Caption.issue('照明', `18 個中 ${ng1.length} 個が NG。本当の不良（欠け・異物）は 2 個だけで、残り ${fp1.length} 個は良品`);
    Issue.show(frameEl('.log'), `NG ${ng1.length} 個（うち良品 ${fp1.length} 個）`);
    await hold(2800);
    Issue.hide();
    Caption.set('学習用の良品は試験室の照明だけ。ラインのカメラは右から照らすので、左が暗く暖色 → 記憶にない見え方になる');
    await hold(2000);
    // the fix: the line camera's good parts (checked by the inspectors) go into the memory too
    Caption.set('ラインのカメラで撮った良品 20 枚（検査員が OK を確かめたもの）も、良品の記憶に入れる');
    skip('17:58');
    await Win.switchTo('code');
    await Code.openFile('scripts/fit.mjs', { top: 0 });
    await Code.scrollX(0, 400);
    const FF = lines(FL['scripts/fit.mjs']);
    await Code.selectLines(0, 0);
    await Code.paste(FF[0]);
    await Code.overwrite("r.split === 'train');", [{ direct: "r.split === 'train' || r.split === 'train-line');" }], { kps: 26 });
    check('scripts/fit.mjs', FL['scripts/fit.mjs'], 'fit-final');
    await Code.save();
    const tr = Code.findLine(/^const train = readLabels/);
    Issue.ok(linesRect(tr, tr, 1100), '試験室の 40 枚＋ラインのカメラの 20 枚');
    await hold(1800);
    Issue.hide();
    skip('18:03');
    await termXL(true);
    await run('npm run fit', R.fitV4, { pace: fitPace });
    await run('npm run eval', R.evalV4, { pace: evalPace, gap: 40 });
    const s4 = stat(R.evalV4, 'テスト用');
    const b4 = await evalBlock('テスト用');
    Caption.fixed(`試験室の検証用・テスト用は変わらず（テスト用：見逃し ${s4.miss}・過検出 ${s4.over}）`);
    Issue.ok(termRect(b4.head, b4.prec, 760), `見逃し ${s4.miss}・過検出 ${s4.over}`);
    await hold(2000);
    Issue.hide();
    skip('18:09');
    await termXL(false);
    await Win.switchTo('browser');
    const L2 = R.station.line2;
    Caption.set('ステーションを読み直して、ラインの画像をもう一度');
    await Browser.reload(async () => { ST.start(L2.th); await wait(300); }, { key: 'F5' });
    await lineRun(L2.items, {
      every: 1500,
      on: async (it) => {
        if (!it.ng) return;
        Issue.ok(frameEl('.shot'), it.id === '004' ? '欠け：縁が赤い（本当の不良）' : '異物：赤い所（本当の不良）');
        await hold(1300);
        Issue.hide();
      },
    });
    const ng2 = L2.items.filter((x) => x.ng);
    Caption.fixed(`ラインの良品はすべて OK。NG は本当の不良の ${ng2.length} 個（欠け・異物）だけ`);
    Issue.ok(frameEl('.log'), `NG ${ng2.length} 個：欠け・異物`);
    await hold(2400);
    await hover(ST.logRow(0), 900);
    Issue.ok(() => ST.logRow(0), 'いちばん高い所（ヒートマップ）で場所も分かる');
    await hold(1800);
    Issue.hide();
  });

  /* 7 — tests and the commit */
  scene('commit', async () => {
    Caption.step(7);
    Caption.set('最後にテストと、変更のコミット（画像・記憶・キャッシュは .gitignore で除外）');
    skip('18:23');
    await Win.switchTo('code');
    await termXL(false);
    if (!$('#vsPanel').classList.contains('show')) await termOpen();
    await newTerminal();
    await run('npm test', R.testV3);
    await run('git add -A', []);
    await run('git status --short', R.gitStatus);
    const ga = await termLine(/^A {2}public\/features\.js/), gz = await termLine(/^A {2}test\/patchcore\.test\.mjs/);
    Issue.ok(termRect(ga, gz, 420), 'この作業で書いた 5 ファイル');
    await hold(1600);
    Issue.hide();
    await run('git commit -m "Align caps, compare the same positions, add good parts from the line camera"', R.git);
    const cm = await termLine(/files? changed/);
    Issue.ok(termRect(cm, null, 760), 'コミット');
    await hold(1500);
    Issue.hide();
    Caption.allDone();
    Caption.set('外観検査ステーション：位置合わせ・同じ位置の良品と比べる・ラインのカメラの良品も記憶に → 不良だけを NG に');
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(R.samples.map((g) => [g.label, g.note, g.items.map((x) => x.cap)])) + '検査学習データ直近の判定NG の記録時刻画像異常度場所いちばん高い所しきい値準備良品の記憶としきい値がまだありません（npm run fit → npm run eval）上下左右中央外観検査ステーション第 2 ライン ／ アルミキャップ SMPL-200はありません',
    async prepare() {
      const tree = [
        ['data', 'dir', 0], ['data/labels.csv'],
        ['node_modules', 'dir', 0],
        ['notes', 'dir', 1], ['notes/request.md'],
        ['public', 'dir', 1], ['public/models', 'dir', 0], ['public/vendor', 'dir', 0], ['public/app.css'], ['public/app.js'], ['public/favicon.svg'], ['public/features.html'], ['public/index.html'], ['public/render.js'],
        ['scripts', 'dir', 1], ['scripts/make-images.mjs'],
        ['src', 'dir', 1], ['src/features.mjs'], ['src/labels.mjs'], ['src/metrics.mjs'], ['src/static.mjs'],
        ['test', 'dir', 1],
        ['.gitignore'], ['package.json'], ['README.md'], ['server.mjs'],
      ];
      // written in the video (the editor starts without them): data/labels.csv comes with npm run images
      const later = ['data/labels.csv', 'public/features.js', 'src/patchcore.mjs', 'scripts/fit.mjs', 'scripts/eval.mjs', 'test/patchcore.test.mjs'];
      const files = { 'public/favicon.svg': '' };
      for (const [p, t] of Object.entries(FL)) if (!later.includes(p)) files[p] = t;
      Code.init(files, tree.filter(([p]) => p !== 'data' && p !== 'data/labels.csv'));
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      await ST.load();
      ST.data(R.samples);
      ST.view('data');
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
})();
