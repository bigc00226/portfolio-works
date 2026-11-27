/*
 * Timeline: counting the parts in a tray with object detection (self-developed, synthetic images) — the core, ~8 min:
 *   the plan and the synthetic trays (drawn by code, the boxes made from where each part was drawn) → the tray's
 *   alignment with OpenCV → YOLO11n trained on the CPU (Ultralytics, AGPL-3.0) → mistake 1: the small M3 washers were
 *   missed at imgsz 320 (480, the tray image's own size) → mistake 2: NMS iou 0.3 merged parts lying on each other (a
 *   test, iou 0.7) → mistake 3: under the light of line 2 the counts broke down (domain randomisation of the light in the
 *   training images) → the inspection station (FastAPI) comparing the counts with the parts set, and pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js), the
 * images (assets/*.webp) and the station (js/site-snapshot.js) — tools/snapshots/ai-parts-counting/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, S = window.SITE_SNAPSHOT;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, Py, Img } = window.Pg;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const ALIGN = 'counter/align.py', INIT = 'counter/__init__.py', COUNT = 'counter/count.py', RENDER = 'scripts/render.py', TC = 'tests/test_count.py';
  const URL0 = 'localhost:4811';
  const PY4 = '    ';
  const NAMES = ['ボルト', 'ナット', 'ワッシャー', 'ばね'];

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '作業台（画像のふち）の明るさ': { r: 'sagyoudai(gazounofuchi)noakarusa', segs: ['作業台', '（', '画像の', 'ふち', '）の', '明るさ'] },
    'それより明るい所がトレイ。すき間は閉じる': { r: 'soreyoriakaruitokorogatorei.sukimahatojiru', segs: ['それより', '明るい', '所が', 'トレイ', '。', 'すき間は', '閉じる'] },
    'トレイの四隅が見つからない（': { r: 'toreinoyosumigamitsukaranai(', segs: ['トレイの', '四隅が', '見つからない', '（'] },
    '点）': { r: 'ten)', segs: ['点）'] },
    'が最小＝左上、': { r: 'gasaishou=hidariue,', segs: ['が', '最小', '＝', '左上、'] },
    'が最小＝右上': { r: 'gasaishou=migiue', segs: ['が', '最小', '＝', '右上'] },
    '半分ほど重なって置かれたワッシャー': { r: 'hanbunhodokasanatteokaretawassha-', segs: ['半分ほど', '重なって', '置かれた', 'ワッシャー'] },
    '個（枠の': { r: 'ko(wakuno', segs: ['個', '（', '枠の'] },
    'ほど）は、': { r: 'hodo)ha,', segs: ['ほど', '）は、'] },
    'で': { r: 'de', segs: ['で'] },
    '個にまとめない': { r: 'konimatomenai', segs: ['個に', 'まとめない'] },
    '−': { r: '-', segs: ['−'] },
    'に入れる大きさ（トレイの画像は': { r: 'niireruookisa(toreinogazouha', segs: ['に', '入れる', '大きさ', '（', 'トレイの', '画像は'] },
    '×360）': { r: '*360)', segs: ['×', '360', '）'] },
    '：同じ種類でこれ以上重なった枠だけ': { r: ':onajishuruidekoreijoukasanattawakudake', segs: ['：', '同じ', '種類で', 'これ以上', '重なった', '枠だけ'] },
    'つに（重なって置かれた部品を': { r: 'tsuni(kasanatteokaretabuhinwo', segs: ['つに', '（', '重なって', '置かれた', '部品を'] },
    '個にしない）': { r: 'konishinai)', segs: ['個に', 'しない', '）'] },
    '検証で選んだ（': { r: 'kenshoudeeranda(', segs: ['検証で', '選んだ', '（'] },
    '）：これより自信の低い枠は数えない': { r: '):koreyorijishinnohikuiwakuhakazoenai', segs: ['）：', 'これより', '自信の', '低い', '枠は', '数えない'] },
    '検証で選んだ：同じ種類でこれ以上重なった枠だけ': { r: 'kenshoudeeranda:onajishuruidekoreijoukasanattawakudake', segs: ['検証で', '選んだ', '：', '同じ', '種類で', 'これ以上', '重なった', '枠だけ'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const lines = (key) => plain(key).split('\n');
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  /** Ultralytics' validation table: the last row of a class (all / bolt / nut / washer / spring) → { P, R, m50, m5095 } */
  const yrow = (key, name) => {
    const l = lines(key).filter((x) => new RegExp('^\\s+' + name + '\\s+\\d+\\s+\\d+\\s').test(x)).pop() || '';
    const n = l.trim().split(/\s+/).slice(1).map(Number);
    return { P: n[2], R: n[3], m50: n[4], m5095: n[5] };
  };
  const p3 = (x) => (x == null || Number.isNaN(x) ? '?' : x.toFixed(3));
  /** counter.evaluate: { ok, n, pct } and per part { want, got, under, over } */
  const ev = (key) => { const m = plain(key).match(/全部合ったトレイ (\d+)\/(\d+)（(\d+)%）/); return m ? { ok: +m[1], n: +m[2], pct: m[3] + '%' } : { ok: 0, n: 0, pct: '?' }; };
  const part = (key, k) => { const l = lines(key).find((x) => new RegExp('^\\s+' + NAMES[k] + '\\s+\\d').test(x)) || ''; const n = (l.match(/\d+/g) || []).map(Number); return { want: n[0], got: n[1], under: n[2], over: n[3] }; };
  const hhmm = (start, sec) => { const [h, m] = start.split(':').map(Number); const t = h * 60 + m + Math.floor(sec / 60); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

  /* ------------------------------------------------------------- helpers */
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[ls.length - 1].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  const imgRect = (x0 = 0, y0 = 0, x1 = 1, y1 = 1) => () => {
    const r = screenRect(Img.el());
    return { left: r.left + r.width * x0, top: r.top + r.height * y0, width: r.width * (x1 - x0), height: r.height * (y1 - y0) };
  };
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
  async function typeAt(line, ls, o = {}) {
    await Code.reveal(line, 500);
    await Code.newLineAfter(line);
    await Code.type(code(ls, { after: Code.files[Code.active].lines[line] }), { kps: o.kps || 30 });
  }
  async function fillTodo(ls, o = {}) {
    const todo = Code.find('# TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(ls), { kps: o.kps || 30 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  function tidyTabs(...keep) {
    for (const t of Code.tabs.slice()) if (!keep.includes(t) && t !== Code.active) Code.closeTab(t);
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
  /** a training run: Ultralytics' lines; at each epoch the clock moves on by the run's real time ÷ epochs */
  async function runTrain(key, start) {
    const out = Out(key);
    const txt = (l) => l.replace(/<[^>]+>/g, '');
    const ep = out.map((l, i) => [l, i]).filter(([l]) => /^\s+\d+\/\d+\s+\S+\s+[\d.]+\s+[\d.]+/.test(txt(l)));
    const per = (R[key].ms / 1000) / Math.max(1, ep.length);
    const seq = [...out.slice(0, ep.length ? ep[0][1] : out.length), 900];
    let last = ep.length ? ep[0][1] : out.length;
    ep.forEach(([, i], k) => {
      const at = hhmm(start, per * (k + 1));
      seq.push(...out.slice(last, i), () => skip(at), 900, out[i]);
      last = i + 1;
    });
    seq.push(...out.slice(last));
    await Term.run('python -m counter.train', seq, { gap: 18 });
  }
  const evalRun = (split, key, o = {}) => Term.run(`python -m counter.evaluate --split ${split}`, [o.ms || 1500, ...Out(key)], { gap: 60 });
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, o = {}) {
    Browser.nav('app', { url: App.url(key), title: App.title(key), page: 'app', fav: 'dev' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  function uvPage(uv, url) {
    const txt = (l) => l.replace(/<[^>]+>/g, '');
    const isPage = (l) => /"GET \/(\?i=\d+|eval) HTTP|\/api\/tray\//.test(txt(l));
    const a = uv.findIndex((l) => txt(l).includes(`"GET ${url} HTTP`));
    if (a < 0) return [];
    let b = a + 1;
    while (b < uv.length && !isPage(uv[b])) b++;
    return uv.slice(a, b);
  }
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) {
      for (const p of nodes) if (!Code.files[p] && !p.endsWith('/')) Code.addFile(p, texts[p] || '');
      return;
    }
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) Code.addFile(n.path, texts[n.path] || '', { silent: true });
    Code.renderTree();
  }
  async function openPicture(path, key, zoom = 2) {
    Img.set(path, R[key].images[path], zoom);
    await Code.openFile(path, { top: 0 });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic trays */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：部品トレイの個数カウント AI（Python・Ultralytics YOLO・OpenCV）。工場・部品・画像はすべて架空・合成');
    await hoverLine('組立ラインに部品を供給するトレイ', { ax: 0.35, hold: 1400 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('部品セット A（架空）：ボルト 6・ナット 6・ワッシャー 12・ばね 3。入れ忘れ・入れすぎを出荷前に見つける');
    await hoverLine('| ワッシャー M3（外径 7 mm） | 12 |', { hold: 1500 });
    await hoverLine('数え間違い（とくに少なく数える）を減らす', { hold: 1400 });
    Caption.set('カメラは斜め上から。OpenCV でトレイを真上から見た 480×360（1 mm = 1.6 px）に直してから数える');
    await hoverLine('OpenCV でトレイの四隅を見つけ', { hold: 1500 });
    Caption.set('学習 160 枚・検証 40 枚は 1 番ライン。テスト A（1 番ライン）とテスト B（2 番ラインの照明）は最後に使う');
    await hoverLine('学習 160 枚・検証 40 枚', { hold: 1600 });
    Caption.set('物体検出は Ultralytics の YOLO11n。コードと学習済みの重みは AGPL-3.0：手元の自主開発として使う');
    await hoverLine('ライセンス：Ultralytics', { hold: 1700 });
    await Code.openFile(RENDER, { top: 0 });
    Caption.set('合成データ：ボルト・ナット・ワッシャー・ばねを 4 倍の大きさで描いて縮める。向きはばらばら');
    await hoverLine('def sprite(cls, rng):', { ax: 0.3, hold: 1000 });
    await hoverLine('if cls == "washer":', { ax: 0.35, hold: 1200 });
    Caption.set('ナットは六角形と穴、ボルトは六角の頭とねじ山、ばねは横から見た巻き線。金属は左上が明るいグラデーション');
    await hoverLine('elif cls == "nut":', { ax: 0.35, hold: 1100 });
    await hoverLine('elif cls == "bolt":', { ax: 0.35, hold: 1100 });
    Caption.set('3 割は前の部品にくっつけて置く（トレイの中で転がって集まる）。4 分の 1 以上隠れる置き方はやめる');
    await hoverLine('if boxes and rng.random() < 0.3:', { ax: 0.45, hold: 1400 });
    await hoverLine('> 0.25 * area:', { ax: 0.5, hold: 1100 });
    Caption.set('正解の枠は、描いた部品の形（不透明な所）から自動で作る。人が枠を引く作業はいらない');
    await hoverLine('boxes.append((CLASSES.index(cls)', { ax: 0.45, hold: 1600 });
    Caption.set('照明：1 番ラインは上からの柔らかい光。テスト B と検品ステーションは 2 番ラインの照明（窓の光と白熱灯）');
    await hoverLine('def light_of(split, rng):', { ax: 0.3, hold: 1200 });
    await hoverLine('if split in ("test_b", "station"):', { ax: 0.4, hold: 1300 });
    Caption.set('カメラの画像：同じトレイを作業台の上で斜め上から撮った形に変形（四隅の位置も記録）');
    await hoverLine('def camera(top, rng):', { ax: 0.3, hold: 1000 });
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('07:05');
    await Term.run('python scripts/render.py', [1200, () => skip(hhmm('07:05', R.render.ms / 1000)), 500, ...Out('render')], { gap: 140 });
    addFolder('data', ['data/camera/', 'data/camera/test_b/', 'data/camera/test_b/test_b_000.jpg', 'data/images/', 'data/images/test_b/', 'data/images/test_b/test_b_000.jpg', 'data/images/train/', 'data/images/train/train_000.jpg', 'data/labels/', 'data/labels/train/', 'data/labels/train/train_000.txt', 'data/tray.yaml'], F.dataFiles);
    for (const d of ['data/camera', 'data/camera/test_b', 'data/images/test_b', 'data/labels']) { const n = Code.tree.find((x) => x.path === d); if (n) n.open = false; }
    Code.renderTree();
    Caption.set(`学習 160 枚・検証 40 枚（1 番ライン）、テスト A・B 40 枚ずつ。描くのに約 ${Math.round(R.render.ms / 60000)} 分`);
    Issue.ok(termRows(/^\s+(train|val|test_a|test_b|station)\s/, 900, 20), '合成画像');
    await readHold(2600);
    Issue.hide();
    await Code.panel(false);
    await openPicture('data/images/train/train_000.jpg', 'render');
    Caption.set('真上から見たトレイ（2 倍で表示）。ワッシャーは外径 11 px ほどと小さい');
    await hoverUi(Img.el(), { ax: 0.45, ay: 0.4, hold: 1800 });
    await Code.openFile('data/labels/train/train_000.txt', { top: 0 });
    Caption.set('YOLO の正解の形式：1 行に 1 個（種類・中心の x・y・幅・高さ、画像に対する割合）');
    await hoverUi(Code.lineEl(0), { ax: 0.2, hold: 1600 });
    await Code.openFile('data/tray.yaml', { top: 0 });
    Caption.set('データセットの設定：学習と検証の画像の場所と、4 種類の部品の名前');
    await hoverUi(Code.lineEl(4), { ax: 0.2, hold: 1500 });
  });

  /* 2 — the tray's alignment */
  scene('align', async () => {
    Caption.step(2);
    skip('07:07');
    tidyTabs();
    await collapse('data');
    await collapse('docs');
    await openPicture('data/camera/test_b/test_b_000.jpg', 'render', 1);
    Caption.set('ステーションのカメラの画像（800×600）：作業台の上のトレイを斜め上から撮る。このままでは部品の大きさがそろわない');
    Issue.show(imgRect(0.14, 0.13, 0.88, 0.9), 'トレイ');
    await wait(2600);
    Issue.hide();
    await Code.openFile(ALIGN, { top: 0 });
    Caption.set('トレイの位置合わせ：トレイの四隅を見つけ、getPerspectiveTransform で真上から見た形に直す');
    await fillTodo(F.typed.align, { kps: 26 });
    await Code.save();
    check(ALIGN, F.want[ALIGN], 'align');
    Caption.set('しきい値は作業台（画像のふち）の明るさ ＋ 20。照明にむらがあっても、トレイの暗い側が切れない');
    await hoverLine('th = cv2.morphologyEx(', { ax: 0.45, hold: 1500 });
    Caption.set('4 点の順番：x＋y が最小＝左上・最大＝右下、y−x が最小＝右上・最大＝左下');
    await hoverLine('s, d = quad.sum(1)', { ax: 0.4, hold: 1500 });
    await Code.openFile('tests/test_align.py', { top: 0 });
    Caption.set('テスト：描いたときに使った四隅と、見つけた四隅の差が 6 px 未満（2 番ラインの照明の画像で）');
    await hoverLine('def test_corners_in_order():', { ax: 0.3, hold: 1300 });
    Caption.set('もう 1 つ：位置合わせした画像が、描いたときの真上の画像とほぼ同じ（ふちを除いた差の平均が 12 未満）');
    await hoverLine('def test_aligned_view_matches_top_view():', { ax: 0.3, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('07:09');
    await Term.run('pytest tests/test_align.py', Out('align'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();
  });

  /* 3 — YOLO on the CPU */
  scene('train', async () => {
    Caption.step(3);
    await Code.panel(false);
    tidyTabs(ALIGN);
    await Code.openFile(INIT, { top: 0 });
    Caption.set('YOLO に入れる大きさは 320（CPU の時間を節約）');
    await hoverLine('IMGSZ = 320', { ax: 0.4, hold: 1400 });
    await Code.openFile('counter/train.py', { top: 0 });
    Caption.set('COCO で学習済みの YOLO11n から転移学習。CPU（3 スレッド）・15 エポック・上下左右の反転');
    await hoverLine('model = YOLO("yolo11n.pt")', { ax: 0.4, hold: 1400 });
    await hoverLine('model.train(data=', { ax: 0.45, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('07:12');
    await runTrain('train1', '07:12');
    await termScroll(/engine.trainer: /);
    Caption.set('Ultralytics の標準の水増し：モザイク・明るさ（hsv_v 0.4）・彩度・左右と上下の反転・拡大縮小。学習は 15 エポック');
    Issue.ok(termRows(/engine.trainer: /, 1400, 200), '学習の設定');
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    const all = yrow('train1', 'all');
    Caption.set('エポックごとに検証の 40 枚で評価：P（適合率）・R（再現率）・mAP50・mAP50-95。最後に best.pt で部品ごとに');
    Issue.ok(termRows(/^\s+(bolt|nut|washer|spring)\s+\d/, 900, 12), '部品ごと');
    await readHold(2800);
    Issue.hide();
    Caption.set(`検証の mAP50 ${p3(all.m50)}・mAP50-95 ${p3(all.m5095)}（Ultralytics の評価）。1 回 ${Math.round(R.train1.ms / 60000)} 分`);
    Issue.ok(termRows(/^\s+all\s+\d/, 900, 12), `mAP50 ${p3(all.m50)}`);
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the small parts (mistake 1) */
  scene('small', async () => {
    Caption.step(4);
    const n1 = yrow('train1', 'nut'), w1 = yrow('train1', 'washer');
    Caption.issue('小さな部品の見逃し', `再現率：ナット ${p3(n1.R)}・ワッシャー ${p3(w1.R)}（ボルト ${p3(yrow('train1', 'bolt').R)}・ばね ${p3(yrow('train1', 'spring').R)}）`);
    Issue.show(termRows(/^\s+(nut|washer)\s+\d/, 900, 12), '小さな部品');
    await wait(3600);
    Issue.hide();
    Caption.set('480×360 のトレイを 320 に縮めていた：ナット（13 px）・ワッシャー（11 px）が 8 px ほどに（YOLO のいちばん細かいマスは 8 px）');
    await readHold(3400);
    await Code.panel(false);
    await Code.openFile(INIT);
    Caption.set('YOLO に入れる大きさを、トレイの画像そのままの 480 に（学習の時間は約 2 倍）');
    await Code.overwrite(F.typed.imgFrom, code([F.typed.imgTo]), { kps: 30 });
    await Code.save();
    check(INIT, F.want[INIT], 'imgsz');
    await Code.panel(true, { tall: true });
    skip(hhmm('07:12', R.train1.ms / 1000 + 120));
    await runTrain('train2', hhmm('07:12', R.train1.ms / 1000 + 120));
    const w2 = yrow('train2', 'washer');
    const n2 = yrow('train2', 'nut');
    Caption.fixed(`再現率：ナット ${p3(n1.R)} → ${p3(n2.R)}・ワッシャー ${p3(w1.R)} → ${p3(w2.R)}、mAP50 ${p3(yrow('train1', 'all').m50)} → ${p3(yrow('train2', 'all').m50)}（1 回 ${Math.round(R.train2.ms / 60000)} 分）`);
    Issue.ok(termRows(/^\s+(all|nut|washer)\s+\d/, 900, 12), '小さな部品');
    await readHold(3400);
    Issue.hide();
    Caption.set(`mAP50-95（枠の位置の正確さも見る）${p3(yrow('train1', 'all').m5095)} → ${p3(yrow('train2', 'all').m5095)}。これより小さくすると、学習の時間は減るが小さな部品を落とす`);
    await readHold(3400);
  });

  /* 5 — NMS merged parts lying on each other (mistake 2) */
  scene('nms', async () => {
    Caption.step(5);
    await Code.panel(false);
    tidyTabs(INIT);
    await Code.openFile(COUNT, { top: 0 });
    Caption.set('数える：自信 0.4 以上の枠を部品ごとに数える。NMS の重なりのしきい値は 0.3（重複を確実に消す）');
    await hoverLine('CONF = 0.4', { ax: 0.35, hold: 1200 });
    await hoverLine('IOU = 0.3', { ax: 0.45, hold: 1500 });
    await Code.openFile('counter/evaluate.py', { top: 0 });
    Caption.set('評価：トレイごとに 4 種類の数が全部合ったか、部品ごとに少なく・多く数えた数');
    await hoverLine('ok = (got == want).all(1)', { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    const t0 = hhmm('07:12', R.train1.ms / 1000 + 120 + R.train2.ms / 1000 + 60);
    skip(t0);
    await evalRun('val', 'val2');
    const v2 = ev('val2'), w = part('val2', 2), n = part('val2', 1);
    Caption.issue('重なった部品が 1 個に', `全部合ったトレイ ${v2.ok}/${v2.n}。ワッシャー ${w.under} 個・ナット ${n.under} 個を少なく数えている`);
    Issue.show(termRows(/少なく|^\s+(ボルト|ナット|ワッシャー|ばね)\s+\d/, 900, 10), '少なく数える');
    await wait(3600);
    Issue.hide();
    Caption.set(`ずれの大きいトレイ：${grab('val2', /ずれの大きいトレイ：([^、]+)/)} など。どれも少なく数えている`);
    Issue.show(termRows(/ずれの大きいトレイ/, 900, 6), '少なく');
    await wait(2800);
    Issue.hide();
    Caption.set('重なって置かれた 2 個の枠は IoU 0.3〜0.5 になる → NMS（0.3）が同じ種類の 1 個として片方を消していた');
    await readHold(3200);
    await Code.panel(false);
    Caption.set('テストを書く：半分ほど重なったワッシャー 2 個（IoU 0.35）を NMS で 1 個にまとめない');
    await Code.newFile(TC);
    await Code.type(code([...F.typed.testCount, '']), { kps: 27 });
    await Code.save();
    check(TC, F.want[TC], 'testCount');
    await Code.panel(true, { tall: true });
    skip(hhmm(t0, 240));
    await Term.run('pytest tests/test_count.py', Out('count2'), { gap: 30 });
    Caption.set('テストが失敗：iou 0.3 では、重なったワッシャーの片方が消える');
    Issue.show(termRows(/assert 1 == 2|== 2$|AssertionError|FAILED/, 900, 40), '1 個に');
    await wait(2600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(COUNT);
    Caption.set('NMS の重なりのしきい値を 0.7 に（同じ部品の二重の枠は、ほぼ同じ位置なので 0.7 でも消える）');
    await Code.overwrite(F.typed.iouFrom, code([F.typed.iouTo]), { kps: 30 });
    await Code.save();
    check(COUNT, F.want[COUNT][0], 'iou');
    await Code.panel(true, { tall: true });
    skip(hhmm(t0, 300));
    await again('pytest tests/test_count.py', Out('count3'), { gap: 30 });
    await evalRun('val', 'val3', { ms: 1200 });
    const v3 = ev('val3');
    const sum = (key, f) => [0, 1, 2, 3].map((k) => part(key, k)[f]).reduce((a, b) => a + b, 0);
    Caption.issue('今度は多く数える', `少なく ${sum('val2', 'under')} → ${sum('val3', 'under')} 個、多く ${sum('val2', 'over')} → ${sum('val3', 'over')} 個。全部合ったトレイは ${v2.ok}/${v2.n} → ${v3.ok}/${v3.n}`);
    Issue.show(termRows(/全部合ったトレイ|^\s+(ボルト|ナット|ワッシャー|ばね)\s+\d/, 900, 8), `${v3.ok}/${v3.n}`);
    await wait(3600);
    Issue.hide();
    Caption.set('0.7 では、同じ部品にずれて重なった 2 つ目の枠が残る。しきい値は勘で決めず、検証の数え方で選ぶ');
    await readHold(3200);
    await Code.panel(false);
    Code.addFile('counter/tune.py', F.later['counter/tune.py']);
    Code.mark('counter/tune.py', 'U');
    await Code.openFile('counter/tune.py', { top: 0 });
    Caption.set('自信（conf）0.3〜0.6 × NMS の重なり（iou）0.4〜0.7 の 16 通りで、検証のトレイを数えて比べる');
    await hoverLine('CONFS = [', { ax: 0.3, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip(hhmm(t0, 420));
    await Term.run('python -m counter.tune', [1600, ...Out('tune')], { gap: 260 });
    Caption.set(`いちばん良い組み合わせ：conf ${grab('tune', /conf ([\d.]+)・iou/)}・iou ${grab('tune', /・iou ([\d.]+)（/)}（全部合ったトレイ ${grab('tune', /全部合ったトレイ (\d+\/\d+)/)}）`);
    Issue.ok(termRows(/いちばん良い組み合わせ|^\s+0\.\d\s/, 900, 10), '検証で選ぶ');
    await readHold(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(COUNT);
    await Code.overwrite(F.typed.confT[0], code([F.typed.confT[1]]), { kps: 30 });
    await Code.overwrite(F.typed.iouT[0], code([F.typed.iouT[1]]), { kps: 30 });
    await Code.save();
    check(COUNT, F.want[COUNT][1], 'tuned');
    await Code.panel(true, { tall: true });
    skip(hhmm(t0, 480));
    await evalRun('val', 'valT', { ms: 1200 });
    const vt = ev('valT');
    Caption.fixed(`全部合ったトレイ ${v2.ok}/${v2.n} → ${vt.ok}/${vt.n}。少なく ${sum('val2', 'under')} → ${sum('valT', 'under')} 個・多く ${sum('val2', 'over')} → ${sum('valT', 'over')} 個`);
    Issue.ok(termRows(/全部合ったトレイ|^\s+(ボルト|ナット|ワッシャー|ばね)\s+\d/, 900, 8), `${vt.ok}/${vt.n}`);
    await readHold(3400);
    Issue.hide();
  });

  /* 6 — the light of line 2 (mistake 3) */
  scene('light', async () => {
    Caption.step(6);
    const t0 = hhmm('07:12', R.train1.ms / 1000 + 120 + R.train2.ms / 1000 + 60 + 600);
    skip(t0);
    await evalRun('test_a', 'testAT', { ms: 1200 });
    await evalRun('test_b', 'testBT', { ms: 1200 });
    const a3 = ev('testAT'), b3 = ev('testBT');
    Caption.issue('別のラインの照明', `テスト A（1 番ライン）は ${a3.ok}/${a3.n}、テスト B（2 番ラインの照明）は ${b3.ok}/${b3.n} トレイしか合わない`);
    Issue.show(termRows(/テスト B|^\s+(ボルト|ナット|ワッシャー|ばね)\s+\d/, 900, 8), `テスト B ${b3.ok}/${b3.n}`);
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await openPicture('data/images/test_b/test_b_000.jpg', 'render');
    Caption.set('2 番ライン：窓の光と白熱灯で、左が明るく右が暗い・色が暖かい・影が濃い・てかりがある');
    await hoverUi(Img.el(), { ax: 0.8, ay: 0.4, hold: 1600 });
    await hoverUi(Img.el(), { ax: 0.45, ay: 0.6, hold: 1500 });
    Issue.show(imgRect(0.68, 0.05, 1, 0.95), '暗い側');
    await wait(2200);
    Issue.hide();
    Caption.set(`テスト B で少なく数えた数：ボルト ${part('testBT', 0).under}・ナット ${part('testBT', 1).under}・ワッシャー ${part('testBT', 2).under}・ばね ${part('testBT', 3).under}（多く数えた数 ${[0, 1, 2, 3].map((k) => part('testBT', k).over).reduce((a, b) => a + b, 0)}）`);
    await readHold(3200);
    Caption.set('学習の画像は 1 番ラインの柔らかい光だけ → 照明をランダムに変えて描く（ドメインランダム化）');
    await Code.openFile(RENDER);
    const l = Code.find('if split in ("test_b", "station"):').line;
    await typeAt(l + 1, F.typed.dr, { kps: 30 });
    Code.setText(RENDER, F.want[RENDER]);
    await Code.save();
    check(RENDER, F.want[RENDER], 'dr');
    Caption.set('色温度・明るさの傾き・影の濃さ・てかり・露出・ノイズを毎回ランダムに。テストの画像は描き直さない');
    await hoverLine('if randomize and split in ("train", "val"):', { ax: 0.4, hold: 1500 });
    await hoverLine('# テストとラインの画像は描き直さない', { ax: 0.35, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip(hhmm(t0, 180));
    await Term.run('python scripts/render.py --randomize', [1200, ...Out('renderDR')], { gap: 120 });
    await Code.panel(false);
    await openPicture('data/images/train/train_000.jpg', 'renderDR');
    Caption.set('照明をランダムにした学習の画像（同じ部品の描き方・枠の作り方）');
    await hoverUi(Img.el(), { ax: 0.5, ay: 0.5, hold: 1800 });
    await Code.panel(true, { tall: true });
    const t1 = hhmm(t0, 180 + R.renderDR.ms / 1000 + 60);
    skip(t1);
    await runTrain('train3', t1);
    Caption.set(`照明をランダムにした検証の mAP50 ${p3(yrow('train3', 'all').m50)}（照明がばらばらなので、1 番ラインだけの検証より難しい）`);
    Issue.ok(termRows(/^\s+(all|bolt|nut|washer|spring)\s+\d/, 900, 12), `mAP50 ${p3(yrow('train3', 'all').m50)}`);
    await readHold(3200);
    Issue.hide();
    const t2 = hhmm(t1, R.train3.ms / 1000 + 60);
    skip(t2);
    await evalRun('test_b', 'testBD', { ms: 1200 });
    await evalRun('test_a', 'testAD', { ms: 1200 });
    const b4 = ev('testBD'), a4 = ev('testAD');
    Caption.fixed(`テスト B（2 番ライン）${b3.ok}/${b3.n} → ${b4.ok}/${b4.n} トレイ・テスト A（1 番ライン）${a3.ok}/${a3.n} → ${a4.ok}/${a4.n}`);
    Issue.ok(termRows(/テスト (A|B)/, 900, 20), `テスト B ${b4.ok}/${b4.n}`);
    await readHold(3600);
    Issue.hide();
    const ou = (key, k) => `${part(key, k).under}／${part(key, k).over}`;
    Caption.set(`テスト B のずれ（少なく／多く）：ナット ${ou('testBT', 1)} → ${ou('testBD', 1)}・ワッシャー ${ou('testBT', 2)} → ${ou('testBD', 2)}`);
    Issue.ok(termRows(/^\s+(ナット|ワッシャー)\s+\d/, 900, 20), 'ずれが小さく');
    await readHold(3600);
    Issue.hide();
    Caption.set('大きな数え違いは消えたが、2 番ラインではナットを少なく数える誤りが残っている');
    await readHold(3000);
  });

  /* 7 — the inspection station and the tests */
  scene('station', async () => {
    Caption.allDone();
    await Code.panel(false);
    tidyTabs(RENDER);
    await collapse('counter');
    await collapse('scripts');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/eval.html', 'app/templates/station.html', 'app/__init__.py', 'app/main.py'], F.later, true);
    Code.addFile('tests/test_app.py', F.later['tests/test_app.py']);
    Code.mark('tests/test_app.py', 'U');
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('検品ステーション（FastAPI）：カメラの画像 → 位置合わせ → YOLO で数える → 部品セット A と比べる');
    await hoverLine('def inspect(i):', { ax: 0.3, hold: 1300 });
    await hoverLine('top, corners = align.align(cam)', { ax: 0.4, hold: 1200 });
    await hoverLine('found, res = count(MODEL, [top])', { ax: 0.4, hold: 1200 });
    Caption.set('画面の画像：カメラの画像に見つけた四隅（緑の線）、真上から見たトレイに数えた枠（部品ごとの色）');
    await hoverLine('def camera_png(i: int):', { ax: 0.3, hold: 1200 });
    await hoverLine('def view_png(i: int):', { ax: 0.3, hold: 1200 });
    Caption.set('セットとの比較は count.compare()：部品ごとの差（数えた − 入り数）と、全部 0 なら OK');
    await hoverLine('**compare(found[0], SET_A)', { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    const uv = Out('uv1');
    const ready = uv.findIndex((l) => /startup complete/.test(l));
    await Term.run('uvicorn app.main:app --port 4811', uv.slice(0, ready + 2), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(500);
    const keys = Object.keys(S.pages).filter((k) => /^tray\d+$/.test(k)).slice(0, 4);
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0 + S.pages[keys[0]].url);
    await go(keys[0], { ms: 900 });
    TT.print('uvicorn', uvPage(uv, S.pages[keys[0]].url));
    Caption.set('カメラ（再現・画像は合成）の画像で見つけたトレイの四隅（緑）と、真上から見た形で数えた枠');
    Issue.ok(inApp('.pane.cam img'), '四隅');
    await readHold(2200);
    Issue.hide();
    await hoverUi(el('.pane.view img'), { ax: 0.5, ay: 0.5, hold: 1600 });
    const say = (k) => {
      const r = R.trays[+keys[k].slice(4)];
      const d = Object.entries(r.diff).filter(([, v]) => v).map(([c, v]) => `${NAMES[['bolt', 'nut', 'washer', 'spring'].indexOf(c)]} ${v > 0 ? '+' : ''}${v}`).join('・');
      const truth = ['bolt', 'nut', 'washer', 'spring'].map((c, i) => r.found[i] - r.truth[c]);
      const right = truth.every((x) => x === 0) ? '数えた数は実際の数と同じ' : `実際の数との差 ${truth.map((x, i) => (x ? `${NAMES[i]} ${x > 0 ? '+' : ''}${x}` : '')).filter(Boolean).join('・')}`;
      Caption.set(`トレイ No.${r.no}：${r.ok ? 'OK' : `NG（${d}）`}。${right}`);
    };
    say(0);
    await hoverUi(el('.judge .big'), { ax: 0.5, hold: 1400 });
    await hoverUi(el('.cnt'), { ax: 0.5, hold: 1600 });
    for (let k = 1; k < keys.length; k++) {
      await clickUi(el('a.next'), { kind: 'hand', after: 80 });
      await go(keys[k], { ms: 500 });
      TT.print('uvicorn', uvPage(uv, S.pages[keys[k]].url));
      say(k);
      await hoverUi(el('.judge .big'), { ax: 0.5, hold: 1500 });
      await hoverUi(el('.cnt'), { ax: 0.5, hold: 1500 });
    }
    const shown = keys.map((k) => R.trays[+k.slice(4)]);
    const realNg = shown.filter((r) => Object.entries(r.truth).some(([c, v]) => v !== { bolt: 6, nut: 6, washer: 12, spring: 3 }[c]));
    Caption.set(`${shown.length} 箱すべて NG。入り数が本当に違うのは ${realNg.map((r) => 'No.' + r.no).join('・')} の ${realNg.length} 箱。ほかは主にナットの数え落とし`);
    Issue.show(inApp('.cnt'), 'ナットを少なく');
    await wait(3600);
    Issue.hide();
    await clickUi(el('.top nav a[href="/eval"]'), { kind: 'hand', after: 80 });
    await go('eval', { ms: 600 });
    TT.print('uvicorn', uvPage(uv, '/eval'));
    Caption.set('評価のページ：検証・テスト A・テスト B で、全部合ったトレイと部品ごとの少なく／多く');
    Issue.ok(inApp('.evt'), '数え方の評価');
    await readHold(2600);
    Issue.hide();
    await hoverUi(el('.evt tr:nth-child(4)'), { ax: 0.3, hold: 1600 });
    await Win.switchTo('code');
    await TT.pick('powershell');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：位置合わせ・NMS の重なり・セットとの比較・画面`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(2400);
    Issue.hide();
    Caption.set('合成画像で作った試作：ナットの数え落としが残る。本物のトレイの写真で学習し直し、確かめてから使う');
    await wait(7000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 200;
      Term.prompt = `(.venv) PS ${K.V.project.path}> `;
      Code.init(F.files, F.tree);
      Object.values(Code.files).forEach((f) => { if (/\.py$/.test(f.path)) f.indent = PY4; });
      const add = Code.addFile.bind(Code);
      Code.addFile = (p, t, o = {}) => add(p, t, /\.py$/.test(p) ? { indent: PY4, ...o } : o);
      Py.init("3.12.16 ('.venv': venv)");
      Img.init();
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
