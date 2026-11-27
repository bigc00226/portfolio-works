/*
 * Timeline: a strawberry grading AI for a packing house (self-developed, synthetic images) — the core of it, ~8.7 min:
 *   the plan and the synthetic images (drawn by code: shape, colour, seeds, bruises, mould, 4 views per fruit) →
 *   transfer learning (torchvision ResNet18 with ImageNet weights, CPU) → mistake 1: the split shuffled images, so the
 *   views of one fruit were in training and validation (validation far above the test day; a test, then a split by
 *   fruit) → mistake 2: a common ColorJitter with hue turned ripe red into orange / purple (a picture of the augmented
 *   images, a test that the red stays red) → mistake 3: few 規格外 found (class weights in the loss) → Grad-CAM, the ONNX
 *   export and ONNX Runtime's speed → the line page (FastAPI + ONNX Runtime, the camera reconstructed) and pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js), the
 * pictures the project wrote (assets/*.webp) and the line page (js/site-snapshot.js) — tools/snapshots/ai-produce-grading/.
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
  const MODEL = 'grading/model.py', SPLIT = 'grading/split.py', DATA = 'grading/data.py', TRAIN = 'grading/train.py', CAM = 'grading/gradcam.py';
  const TS = 'tests/test_split.py', TD = 'tests/test_data.py';
  const URL0 = 'localhost:4810';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '最後の層を': { r: 'saigonosouwo', segs: ['最後の', '層を'] },
    '等級に付け替える': { r: 'toukyuunitsukekaeru', segs: ['等級に', '付け替える'] },
    '前半（線・色・模様）は固定し、後半と最後の層を学習': { r: 'zenhan(sen/iro/moyou)hakoteishi,kouhantosaigonosouwogakushuu', segs: ['前半', '（', '線', '・', '色', '・', '模様', '）は', '固定し、', '後半と', '最後の', '層を', '学習'] },
    '同じ果実の': { r: 'onajikajitsuno', segs: ['同じ', '果実の'] },
    '枚が、学習と検証の両方に入らない': { r: 'maiga,gakushuutokenshounoryouhouniharanai', segs: ['枚が、', '学習と', '検証の', '両方に', '入らない'] },
    '両方に入った果実': { r: 'ryouhounihaittakajitsu', segs: ['両方に', '入った', '果実'] },
    '果': { r: 'ka', segs: ['果'] },
    '果実ごとに分ける（同じ果実の': { r: 'kajitsugotoniwakeru(onajikajitsuno', segs: ['果実', 'ごとに', '分ける', '（', '同じ', '果実の'] },
    '枚は必ず同じ側に）。等級ごとに': { r: 'maihakanarazuonajigawani).toukyuugotoni', segs: ['枚は', '必ず', '同じ', '側に', '）。', '等級', 'ごとに'] },
    '割の果実を検証へ': { r: 'warinokajitsuwokenshouhe', segs: ['割の', '果実を', '検証へ'] },
    '学習の水増しで、熟した赤の色相が変わらない（着色が等級の基準）': { r: 'gakushuunomizumashide,jukushitaakanoshikisougakawaranai(chakushokugatoukyuunokijun)', segs: ['学習の', '水増しで、', '熟した', '赤の', '色相が', '変わらない', '（', '着色が', '等級の', '基準', '）'] },
    '色相': { r: 'shikisou', segs: ['色相'] },
    '度（赤は': { r: 'do(akaha', segs: ['度', '（', '赤は'] },
    '度）': { r: 'do)', segs: ['度）'] },
    '照明の明るさだけ。色相・彩度は変えない（着色が等級の基準）': { r: 'shoumeinoakarusadake.shikisou/saidohakaenai(chakushokugatoukyuunokijun)', segs: ['照明の', '明るさだけ。', '色相', '・', '彩度は', '変えない', '（', '着色が', '等級の', '基準', '）'] },
    '等級ごとの重み：数の少ない等級（規格外）の間違いを重く数える': { r: 'toukyuugotonoomomi:kazunosukunaitoukyuu(kikakugai)nomachigaiwoomokukazoeru', segs: ['等級', 'ごとの', '重み', '：', '数の', '少ない', '等級', '（', '規格外', '）の', '間違いを', '重く', '数える'] },
    '損失の重み': { r: 'sonshitsunoomomi', segs: ['損失の', '重み'] },
    'チャンネルごとの重み＝勾配の平均': { r: 'channerugotonoomomi=koubainoheikin', segs: ['チャンネル', 'ごとの', '重み', '＝', '勾配の', '平均'] },
    '重みつきの和（プラスの所だけ）': { r: 'omomitsukinowa(purasunotokorodake)', segs: ['重みつきの', '和', '（', 'プラスの', '所だけ', '）'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const lines = (key) => plain(key).split('\n');
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const pct = (line, re = /正解率 ([\d.]+%)/) => (String(line).match(re) || [])[1] || '?';
  const summary = (key) => lines(key).find((l) => /^(検証|テスト)/.test(l) && /正解率/.test(l)) || '';
  const row = (key, g) => lines(key).find((l) => new RegExp('^\\s+' + g + '\\s+\\d').test(l)) || '';
  const recall = (key, g) => (row(key, g).match(/([\d.]+%)\s*$/) || [])[1] || '?';
  const cells = (key, g) => (row(key, g).match(/\s(\d+)(?=\s)/g) || []).map(Number);
  const fruitsIn = (key) => { const m = (lines(key).find((l) => /^学習 [\d,]+ 枚/.test(l)) || '').match(/学習 [\d,]+ 枚（(\d+) 果）\s+検証 [\d,]+ 枚（(\d+) 果）/); return m ? [+m[1], +m[2]] : [0, 0]; };
  const hhmm = (start, sec) => { const [h, m] = start.split(':').map(Number); const t = h * 60 + m + Math.floor(sec / 60); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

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
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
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
  /** a training run: the epochs come in with the clock moving on by the seconds each one really took */
  async function runTrain(key, start, o = {}) {
    const out = Out(key);
    const ep = out.map((l, i) => [l, i]).filter(([l]) => /^エポック/.test(l.replace(/<[^>]+>/g, '')));
    const seq = [...out.slice(0, ep[0][1]), 1200];
    let sec = 25;
    for (const [l] of ep) {
      sec += +((l.replace(/<[^>]+>/g, '').match(/（(\d+) 秒）/) || [])[1] || 150);
      const at = hhmm(start, sec);
      seq.push(() => skip(at), o.epochMs || 1100, l);
    }
    seq.push(500, ...out.slice(ep[ep.length - 1][1] + 1));
    await Term.run('python -m grading.train', seq, { gap: 55 });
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
  /** folders and files the runs wrote (closed folders in the explorer) */
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) {
      for (const p of nodes) if (!Code.files[p] && !p.endsWith('/')) { Code.addFile(p, texts[p] || ''); }
      return;
    }
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) Code.addFile(n.path, texts[n.path] || '', { silent: true });
    Code.renderTree();
  }
  /** the server's log for one page load: its GET and what the page then asked for (up to the next page) */
  function uvPage(uv, url) {
    const txt = (l) => l.replace(/<[^>]+>/g, '');
    const isPage = (l) => /"GET \/(\?i=\d+|eval) HTTP|\/api\/fruit\//.test(txt(l));
    const a = uv.findIndex((l) => txt(l).includes(`"GET ${url} HTTP`));
    if (a < 0) return [];
    let b = a + 1;
    while (b < uv.length && !isPage(uv[b])) b++;
    return uv.slice(a, b);
  }
  /** at a cut: the tabs no longer needed are closed (only the listed ones stay) */
  function tidyTabs(...keep) {
    for (const t of Code.tabs.slice()) if (!keep.includes(t) && t !== Code.active) Code.closeTab(t);
  }
  /** a picture the project wrote, in VS Code's image preview */
  async function openPicture(path, key) {
    Img.set(path, R[key].image);
    await Code.openFile(path, { top: 0 });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic images */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：いちごの等級判定 AI（Python・PyTorch）。選果場・果実・画像はすべて架空・合成');
    await hoverLine('選果ラインのカメラの画像から', { ax: 0.35, hold: 1400 });
    await hoverLine('画像はすべて', { ax: 0.35, hold: 1200 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('みほん選果場（架空）の基準：形・着色・傷み・かびで 秀・優・良・規格外 の 4 等級');
    await hoverLine('| 秀 | 形が整い', { hold: 1300 });
    await hoverLine('| 規格外 | かび', { hold: 1300 });
    Caption.set('規格外を秀・優の箱に入れると苦情になる → 規格外の見逃し（再現率）をいちばん重く見る');
    await hoverLine('規格外の見逃し（再現率）', { hold: 1600 });
    Caption.set('カメラは 1 果を 4 回撮る（ローラーで回す）。写真はまだないので、画像はコードで描いた合成画像');
    await hoverLine('ラインのカメラは 1 果を 4 回撮る', { hold: 1300 });
    await hoverLine('11/1〜11/3 の 720 果', { hold: 1300 });
    Caption.set('選果場の PC は GPU なし：CPU で学習し、ONNX Runtime で 1 果（4 枚）を 0.1 秒以内に');
    await hoverLine('GPU なし。ONNX Runtime', { hold: 1300 });

    await Code.openFile('scripts/render.py', { top: 0 });
    Caption.set('合成画像：果実ごとに着色度・形の乱れ・傷み・かびを乱数で決め、基準（架空）で等級を付ける');
    await hoverLine('def grade(f):', { ax: 0.3, hold: 900 });
    await hoverLine('if f["defect"] == "mold" or', { ax: 0.5, hold: 1500 });
    await hoverLine('"color": round(float(1 - 0.65', { ax: 0.45, hold: 1100 });
    Caption.set('描き方：回転体の陰影とつや、先端から赤くなる着色、種のくぼみ、へた、トレイの影、照明のゆらぎ');
    await hoverLine('def profile(t, sh):', { ax: 0.3, hold: 900 });
    await hoverLine('# 色：先端から赤くなる', { ax: 0.4, hold: 1300 });
    await hoverLine('# 種（そう果）', { ax: 0.4, hold: 900 });
    await hoverLine('# 傷み・かび', { ax: 0.4, hold: 1100 });
    Caption.set('傷みは暗い赤紫のくぼみ、かびは灰色の綿毛と茶色の縁。写った所はマスクにも描く（Grad-CAM の確かめに使う）');
    await hoverLine('rgb = rgb * (1 - 0.85 * k[..., None])', { ax: 0.5, hold: 1300 });
    await hoverLine('fuzz = value_noise(', { ax: 0.45, hold: 1100 });
    await hoverLine('dmask = k > 0.5', { ax: 0.4, hold: 1000 });
    Caption.set('4 方向：ローラーで約 17 度ずつ回した向き。傷みが裏側で写らない画像もある');
    await hoverLine('phi = -0.45 + 0.30 * view', { ax: 0.45, hold: 1400 });
    await hoverLine('with Pool(3) as pool:', { ax: 0.4, hold: 900 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('21:06');
    const out = Out('render');
    await Term.run('python scripts/render.py', [1400, () => skip('21:13'), 600, ...out], { gap: 120 });
    addFolder('data', ['data/images/', 'data/masks/', 'data/labels.csv'], { 'data/labels.csv': F.dataFiles['data/labels.csv'] });
    addFolder('reports', ['reports/samples.png']);
    Caption.set(`${grab('render', /合計 ([\d,]+ 果・[\d,]+ 枚)/)}（約 ${Math.round(R.render.ms / 60000)} 分）。規格外は ${grab('render', /規格外\s+\d+ 果\s+([\d.]+%)/)} と少ない`);
    Issue.ok(termRows(/^\s+(秀|優|良|規格外)/, 700, 20), '等級の割合');
    await readHold(2800);
    Issue.hide();
    await Code.panel(false);
    await openPicture('reports/samples.png', 'render');
    Caption.set('等級ごとの見本（1 枚目の向き）：白い肩（着色不足）・形の乱れ・傷み・かび');
    await hoverUi(Img.el(), { ax: 0.5, ay: 0.3, hold: 1500 });
    await hoverUi(Img.el(), { ax: 0.45, ay: 0.55, hold: 1500 });
    Issue.show(imgRect(0, 0.75, 1, 1), '規格外');
    await wait(2200);
    Issue.hide();
    Caption.set('規格外でも 1 枚目では傷みが見えない果実がある → 4 枚の確率の平均で決める');
    await hoverUi(Img.el(), { ax: 0.12, ay: 0.85, hold: 2200 });
    await Code.openFile('data/labels.csv', { top: 0 });
    Caption.set('ラベルの表：画像・果実・向き・日・等級と、描いたときの値（着色度・形の乱れ・傷み）');
    await hoverLine('image,fruit_id,view,day,grade', { ax: 0.3, hold: 1700 });
    if (Code.find(',bruise,')) { Caption.set('同じ果実（fruit_id）の 4 枚に同じ等級。傷みの大きさ（dsize）も記録'); await hoverLine(',bruise,', { ax: 0.45, hold: 1800 }); }
  });

  /* 2 — transfer learning */
  scene('train', async () => {
    Caption.step(2);
    skip('21:15');
    tidyTabs();
    await collapse('data');
    await collapse('docs');
    await collapse('scripts');
    await Code.openFile(DATA, { top: 0 });
    Caption.set('入力は 160×160（カメラは 256）。ImageNet の平均・標準偏差で正規化');
    await hoverLine('IMG = 160', { ax: 0.3, hold: 1100 });
    Caption.set('水増し：切り抜き・反転と、よく使われる ColorJitter（照明の違いに強く）');
    await hoverLine('T.RandomResizedCrop(IMG', { ax: 0.35, hold: 900 });
    await hoverLine('T.ColorJitter(brightness=0.3', { ax: 0.45, hold: 1500 });
    Caption.set('Dataset：ラベルの表の 1 行 → JPEG を読んで前処理、等級の番号と組にして返す');
    await hoverLine('class Fruits(Dataset):', { ax: 0.3, hold: 1300 });
    await Code.openFile(SPLIT, { top: 0 });
    Caption.set('11/1〜11/3 を学習と検証に。11/4 の朝の果実はテスト。検証は画像をシャッフルして 2 割');
    await hoverLine('TEST_DAYS = ["2026-11-04"]', { ax: 0.4, hold: 1200 });
    await hoverLine('random.Random(seed).shuffle(rows)', { ax: 0.4, hold: 1300 });
    await Code.openFile(MODEL, { top: 0 });
    Caption.set('転移学習：torchvision の ResNet18（ImageNet で学習済み）の最後の層を 4 等級に付け替える');
    await fillTodo(F.typed.model, { kps: 24 });
    await Code.save();
    check(MODEL, F.want[MODEL], 'model');
    Caption.set('前半（conv1〜layer2）は固定し、layer3・layer4 と最後の層だけ学習：CPU でも 1 回 15 分ほど');
    await hoverLine('for part in (m.conv1, m.bn1, m.layer1, m.layer2):', { ax: 0.4, hold: 1500 });
    await hoverLine('def freeze_bn(m):', { ax: 0.3, hold: 1100 });
    await Code.openFile(TRAIN, { top: 0 });
    Caption.set('学習：CPU 3 スレッド・AdamW・OneCycle で 5 エポック。毎エポック検証の正解率を出す');
    await hoverLine('torch.set_num_threads(3)', { ax: 0.4, hold: 1100 });
    await hoverLine('OneCycleLR', { ax: 0.5, hold: 900 });
    await hoverLine('r = evaluate.run(net, val)', { ax: 0.4, hold: 900 });
    await Code.openFile('grading/evaluate.py', { top: 0 });
    Caption.set('評価：1 枚ごとの正解率・混同行列・等級ごとの再現率と、果実ごと（4 枚の確率の平均）の正解率');
    await hoverLine('np.add.at(cm, (y, p.argmax(1)), 1)', { ax: 0.4, hold: 1300 });
    await hoverLine('np.add.at(pf, inv, p)', { ax: 0.4, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('21:21');
    await runTrain('train1', '21:21');
    const v = summary('train1');
    Caption.set(`検証の正解率 ${pct(v)}・果実ごと（4 枚の平均）${pct(v, /果実ごと（4 枚の平均）([\d.]+%)/)}。1 エポック ${grab('train1', /（(\d+) 秒）/)} 秒ほど`);
    Issue.ok(termRows(/^(検証|エポック)/, 900, 30), `検証 ${pct(v)}`);
    await readHold(3000);
    Issue.hide();
    Caption.set(`混同行列（行が正解・列が予測）：良の再現率 ${recall('train1', '良')}・規格外 ${recall('train1', '規格外')}。隣の等級との取り違えが多い`);
    Issue.show(termRows(/^\s+(秀|優|良|規格外)\s+\d/, 900, 12), '隣の等級');
    await wait(3200);
    Issue.hide();
  });

  /* 3 — the leak: views of the same fruit in training and validation (mistake 1) */
  scene('leak', async () => {
    Caption.step(3);
    skip('21:36');
    tidyTabs(SPLIT, TRAIN);
    await Term.run('python -m grading.evaluate', [900, ...Out('evalTest1')], { gap: 60 });
    const v = summary('train1'), t = summary('evalTest1');
    Issue.show(termRows(/^テスト/, 900, 12), `テスト ${pct(t)}`);
    await wait(1400);
    Issue.hide();
    Caption.issue('検証とテストの差', `11/4 の果実（テスト）の正解率 ${pct(t)}：検証の ${pct(v)} より低い。検証の分け方を確かめる`);
    await readHold(3000);
    const [nt, nv] = fruitsIn('train1');
    await termScroll(/^学習 [\d,]+ 枚/);
    Caption.issue('検証のリーク', `720 果のはずが、学習 ${nt} 果 ＋ 検証 ${nv} 果：同じ果実の別の向きの画像が両方に入っている`);
    Issue.show(termRows(/^学習 [\d,]+ 枚/, 900, 120), `${nt} ＋ ${nv} 果`);
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    Caption.set('テストを書く：同じ果実の 4 枚が、学習と検証の両方に入らないこと');
    await Code.newFile(TS);
    await Code.type(code([...F.typed.testSplit, '']), { kps: 28 });
    await Code.save();
    check(TS, F.want[TS], 'testSplit');
    await Code.panel(true, { tall: true });
    skip('21:41');
    await Term.run('pytest tests/test_split.py', Out('split1'), { gap: 30 });
    Caption.set(`テストが失敗：${grab('split1', /両方に入った果実 (\d+) 果/)} 果が両方に。見たことのある果実で採点するので、検証の成績が甘くなる`);
    Issue.show(termRows(/両方に入った果実/, 900, 60), '両方に入った果実');
    await wait(3000);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(SPLIT);
    const a = Code.find('def split(rows').line;
    await Code.reveal(a, 400);
    Caption.set('果実ごとに分ける：等級ごとに果実を 2 割ずつ検証へ（少ない規格外も検証に入るように）');
    await Code.selectLines(a, a + F.typed.split.length - 7);
    await Code.type(code(F.typed.split), { kps: 32 });
    await typeAt(Code.find('import random').line, [F.typed.splitImport], { kps: 30 });
    await Code.save();
    check(SPLIT, F.want[SPLIT], 'split');
    Caption.set('果実の番号で分けるので、同じ果実の別の向きの画像はいつも同じ側に入る');
    await hoverLine('val |= set(fids[: round(len(fids) * val_frac)])', { ax: 0.5, hold: 1500 });
    await hoverLine('return [r for r in rows if r["fruit_id"] not in val]', { ax: 0.5, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('21:44');
    await again('pytest tests/test_split.py', Out('split2'), { gap: 40 });
    Caption.fixed('テストが合格：同じ果実の 4 枚は必ず同じ側に');
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();
    skip('21:45');
    await runTrain('train2', '21:45');
    const v2 = summary('train2');
    Caption.set(`果実ごとに分けた検証：正解率 ${pct(summary('train1'))} → ${pct(v2)}（テストは ${pct(t)}）。これを物差しにして直していく`);
    Issue.ok(termRows(/^(検証|学習 [\d,]+ 枚)/, 900, 30), `検証 ${pct(v2)}`);
    await readHold(3000);
    Issue.hide();
  });

  /* 4 — the colour augmentation (mistake 2) */
  scene('colour', async () => {
    Caption.step(4);
    tidyTabs(SPLIT, TRAIN, TS);
    const conf = (g) => cells('train2', g);
    Caption.set(`混同行列：秀と優・優と良の取り違えが多い（秀 → 優 ${conf('秀')[1]} 枚、優 → 秀 ${conf('優')[0]} 枚）`);
    Issue.show(termRows(/^\s+(秀|優|良|規格外)\s+\d/, 900, 12), '色の境目の等級');
    await wait(3200);
    Issue.hide();
    await Code.panel(false);
    skip('22:01');
    await Code.openFile(DATA);
    Caption.set('色の境目の等級を取り違える → 学習のときの色の水増し（ColorJitter）を疑う');
    await hoverLine('T.ColorJitter(brightness=0.3', { ax: 0.55, hold: 1800 });
    Code.addFile('grading/preview.py', F.later['grading/preview.py']);
    Code.mark('grading/preview.py', 'U');
    await Code.openFile('grading/preview.py', { top: 0 });
    Caption.set('水増しした画像を並べて見る：左端が元の画像、右の 7 枚が学習で使う画像');
    await hoverLine('x = data.TRAIN_TF(img) * std + mean', { ax: 0.45, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('22:03');
    await Term.run('python -m grading.preview', Out('preview3'), { gap: 60 });
    await Code.panel(false);
    addFolder('reports', ['reports/aug_preview.png']);
    await openPicture('reports/aug_preview.png', 'preview3');
    Caption.issue('色が変わる水増し', 'hue=0.15 で熟した赤が朱色・赤紫・黄色に：赤くなり方（着色）の基準が消える');
    Issue.show(imgRect(0.13, 0, 1, 1), '色相が回る');
    await wait(3600);
    Issue.hide();
    await hoverUi(Img.el(), { ax: 0.56, ay: 0.18, hold: 1400 });
    await hoverUi(Img.el(), { ax: 0.68, ay: 0.82, hold: 1600 });
    Caption.set('テストを書く：学習の水増しで、熟した赤の色相が変わらないこと');
    await Code.newFile(TD);
    await Code.type(code([...F.typed.testData, '']), { kps: 30 });
    await Code.save();
    check(TD, F.want[TD], 'testData');
    await Code.panel(true, { tall: true });
    skip('22:06');
    await Term.run('pytest tests/test_data.py', Out('data3'), { gap: 30 });
    Caption.set(`テストが失敗：色相 ${grab('data3', /色相 (\d+) 度/)} 度（赤は 357 度）`);
    Issue.show(termRows(/色相 \d+ 度/, 900, 60), '赤ではない');
    await wait(2800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(DATA);
    Caption.set('ColorJitter は明るさとコントラストだけに（選果ラインの照明は一定、色は等級の基準）');
    await Code.overwrite(F.typed.jitterFrom, code([F.typed.jitterTo]), { kps: 32 });
    await Code.save();
    check(DATA, F.want[DATA], 'jitter');
    await Code.panel(true, { tall: true });
    skip('22:08');
    await again('pytest tests/test_data.py', Out('data4'), { gap: 40 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1200);
    Issue.hide();
    await Term.run('python -m grading.preview', Out('preview4'), { gap: 60 });
    await Code.panel(false);
    await openPicture('reports/aug_preview.png', 'preview4');
    Caption.fixed('水増しの後も、赤は赤・白い肩は白のまま（明るさ・切り抜き・反転だけ）');
    Issue.ok(imgRect(0.13, 0, 1, 1), '色はそのまま');
    await readHold(2600);
    Issue.hide();
    await Code.openFile(TRAIN);
    await Code.panel(true, { tall: true });
    skip('22:09');
    await runTrain('train3', '22:09');
    const v2 = summary('train2'), v3 = summary('train3');
    Caption.set(`検証の正解率 ${pct(v2)} → ${pct(v3)}・良の再現率 ${recall('train2', '良')} → ${recall('train3', '良')}。1 回ずつの学習なので、差は小さく誤差の範囲かもしれない`);
    Issue.ok(termRows(/^(検証|\s+(秀|優|良|規格外)\s+\d)/, 900, 12), `検証 ${pct(v3)}`);
    await readHold(3200);
    Issue.hide();
  });

  /* 5 — the rare class (mistake 3) */
  scene('rare', async () => {
    Caption.step(5);
    tidyTabs(DATA, TRAIN, TD);
    const k3 = cells('train3', '規格外');
    Caption.issue('規格外の見逃し', `規格外の再現率 ${recall('train3', '規格外')}：規格外 ${k3.reduce((s, x) => s + x, 0)} 枚のうち ${k3.slice(0, 3).reduce((s, x) => s + x, 0)} 枚を、出荷する等級（秀・優・良）と判定`);
    Issue.show(termRows(/^\s+規格外\s+\d/, 900, 12), `再現率 ${recall('train3', '規格外')}`);
    await wait(3600);
    Issue.hide();
    Caption.set(`学習の規格外は ${grab('train3', /規格外 (\d+)\s*$/m)} 枚だけ：数の多い等級に合わせた方が損失は下がる`);
    Issue.show(termRows(/学習の等級/, 900, 40), '少ない');
    await wait(2600);
    Issue.hide();
    await Code.panel(false);
    Caption.set('損失に等級ごとの重み（数の逆数）：少ない規格外の間違いを重く数える');
    const l = Code.find('loss_fn = nn.CrossEntropyLoss()').line;
    await Code.reveal(l, 400);
    await Code.selectLines(l, l);
    await Code.type(code(F.typed.loss), { kps: 32 });
    await Code.save();
    check(TRAIN, F.want[TRAIN], 'loss');
    await Code.panel(true, { tall: true });
    skip('22:27');
    await runTrain('train4', '22:27');
    const v4 = summary('train4');
    Caption.fixed(`規格外の再現率 ${recall('train3', '規格外')} → ${recall('train4', '規格外')}。検証の正解率は ${pct(summary('train3'))} → ${pct(v4)}`);
    Issue.ok(termRows(/^\s+規格外\s+\d|損失の重み/, 900, 30), `規格外 ${recall('train4', '規格外')}`);
    await readHold(3400);
    Issue.hide();
    Caption.set(`損失の重み：${(lines('train4').find((x) => /損失の重み/.test(x)) || '').replace(/^\s*損失の重み\s*/, '')}（学習の枚数の逆数）`);
    Issue.show(termRows(/損失の重み/, 900, 30), '重み');
    await wait(2600);
    Issue.hide();
    Caption.set(`引き換えに、規格外と判定する数は ${['秀', '優', '良', '規格外'].map((g) => cells('train3', g)[3] || 0).reduce((a, b) => a + b, 0)} → ${['秀', '優', '良', '規格外'].map((g) => cells('train4', g)[3] || 0).reduce((a, b) => a + b, 0)} 枚に増え、優の再現率は ${recall('train3', '優')} → ${recall('train4', '優')} に下がった`);
    Issue.show(termRows(/^\s+優\s+\d/, 900, 12), `優 ${recall('train4', '優')}`);
    await wait(3200);
    Issue.hide();
    Caption.set(`果実ごと（4 枚の平均）の正解率は ${pct(summary('train3'), /果実ごと（4 枚の平均）([\d.]+%)/)} → ${pct(summary('train4'), /果実ごと（4 枚の平均）([\d.]+%)/)}。規格外の見逃しを減らす方を選ぶ`);
    await readHold(3400);
  });

  /* 6 — the test day, Grad-CAM and the ONNX export */
  scene('explain', async () => {
    Caption.step(6);
    skip('22:42');
    tidyTabs(TRAIN);
    await Term.run('python -m grading.evaluate', [900, ...Out('evalTest4')], { gap: 60 });
    const t = summary('evalTest4');
    Caption.set(`テスト（11/4 の朝・${grab('evalTest4', /（(\d+) 果）/)} 果）：正解率 ${pct(t)}・果実ごと ${pct(t, /果実ごと（4 枚の平均）([\d.]+%)/)}・規格外の再現率 ${recall('evalTest4', '規格外')}`);
    Issue.ok(termRows(/^テスト|^\s+規格外\s+\d/, 900, 12), `テスト ${pct(t)}`);
    await readHold(3400);
    Issue.hide();
    await Code.panel(false);
    skip('22:44');
    await collapse('tests');
    Code.addFile(CAM, F.later[CAM]);
    Code.mark(CAM, 'U');
    await Code.openFile(CAM, { top: 0 });
    Caption.set('Grad-CAM：layer4 の特徴（5×5）に、等級のスコアへの勾配の平均で重みを付けて足す');
    await hoverLine('layer.register_forward_hook(self._keep)', { ax: 0.4, hold: 1100 });
    await fillTodo(F.typed.cam, { kps: 26 });
    await Code.save();
    check(CAM, F.want[CAM], 'cam');
    Caption.set('確かめ方：傷み・かびが写った画像で、いちばん強い所が傷み・かびの上か（描いたときのマスク）');
    await hoverLine('MaxFilter(31)', { ax: 0.5, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('22:47');
    await Term.run('python -m grading.gradcam', [1200, ...Out('gradcam')], { gap: 60 });
    Caption.set(`傷み・かびの画像 ${grab('gradcam', /画像 (\d+) 枚/)} 枚のうち ${grab('gradcam', /（±15 px） (\d+ 枚（[\d.]+%）)/)} で、いちばん強い所が傷み・かびの上`);
    Issue.ok(termRows(/いちばん強い所|かび \d+/, 900, 10), 'Grad-CAM');
    await readHold(3000);
    Issue.hide();
    await Code.panel(false);
    addFolder('reports', ['reports/gradcam.png']);
    await openPicture('reports/gradcam.png', 'gradcam');
    Caption.set('上が元の画像、下が Grad-CAM：規格外は傷み・かびに、色の等級は果実の肩や全体に反応');
    Issue.ok(imgRect(0.75, 0.48, 1, 0.94), '規格外');
    await wait(2400);
    Issue.hide();
    await hoverUi(Img.el(), { ax: 0.78, ay: 0.6, hold: 1800 });
    await hoverUi(Img.el(), { ax: 0.4, ay: 0.6, hold: 1600 });
    await hoverUi(Img.el(), { ax: 0.12, ay: 0.6, hold: 1400 });
    await hoverUi(Img.el(), { ax: 0.62, ay: 0.6, hold: 1400 });

    Code.addFile('grading/export.py', F.later['grading/export.py']);
    Code.mark('grading/export.py', 'U');
    await Code.openFile('grading/export.py', { top: 0 });
    Caption.set('ONNX へ：等級の確率と layer4 の特徴を一緒に出す（選果場の PC で Grad-CAM を描くため）');
    await hoverLine('return n.fc(torch.flatten(n.avgpool(f), 1)).softmax(1), f', { ax: 0.45, hold: 1500 });
    await hoverLine('torch.onnx.export(g', { ax: 0.35, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('22:51');
    await Term.run('python -m grading.export', [1500, ...Out('export')], { gap: 80 });
    Caption.set(`ONNX Runtime の答えは PyTorch と同じ（${grab('export', /等級の一致 (\d+\/\d+)/)}）。1 枚 ${grab('export', /PyTorch ([\d.]+ ms)/)} → ${grab('export', /ONNX Runtime ([\d.]+ ms)/)}`);
    Issue.ok(termRows(/同じ答えか|1 枚|1 果/, 900, 10), `1 果 ${grab('export', /4 枚まとめて）\s+ONNX Runtime ([\d.]+ ms)/)}`);
    await readHold(3200);
    Issue.hide();
    addFolder('models', ['models/fc_weight.npy', 'models/grader.onnx', 'models/resnet18.pt']);
    Caption.set('models/ に grader.onnx（選果場の PC へ）と、Grad-CAM 用の最後の層の重み fc_weight.npy');
    await hoverUi(Code.node('models'), { ax: 0.3, hold: 1400 });
  });

  /* 7 — the line page and the tests */
  scene('line', async () => {
    Caption.allDone();
    skip('22:55');
    tidyTabs(CAM, 'grading/export.py');
    await Code.panel(false);
    await collapse('grading');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/eval.html', 'app/templates/line.html', 'app/__init__.py', 'app/main.py'], F.later, true);
    for (const p of ['tests/test_app.py', 'tests/test_gradcam.py']) { Code.addFile(p, F.later[p]); Code.mark(p, 'U'); }
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('選果ラインの画面（FastAPI）：選果場の PC には PyTorch を入れず、Pillow・NumPy・ONNX Runtime だけ');
    await hoverLine('def preprocess(img):', { ax: 0.3, hold: 1300 });
    Caption.set('4 枚をまとめて推論し、確率の平均で等級。0.6 未満は「要確認」で人が見る');
    await hoverLine('mean = prob.mean(0)', { ax: 0.4, hold: 1200 });
    await hoverLine('CHECK = 0.6', { ax: 0.35, hold: 1000 });
    Caption.set('Grad-CAM は特徴 × 最後の層の重み（平均プーリング → 全結合なので、勾配の平均と同じ）。テストで確かめた');
    await hoverLine('c = np.maximum(np.tensordot(FC[', { ax: 0.5, hold: 1800 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    const uv = Out('uv1');
    const ready = uv.findIndex((l) => /startup complete/.test(l));
    await Term.run('uvicorn app.main:app --port 4810', uv.slice(0, ready + 2), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(500);

    skip('22:57');
    const keys = Object.keys(S.pages).filter((k) => /^line\d+$/.test(k));
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0 + (S.pages[keys[0]].url === '/' ? '' : S.pages[keys[0]].url));
    await go(keys[0], { ms: 900 });
    TT.print('uvicorn', uvPage(uv, S.pages[keys[0]].url));
    Caption.set('ラインのカメラの 4 枚（カメラは再現・画像は合成）と Grad-CAM。判定は 4 枚の確率の平均');
    Issue.ok(inApp('.cams .row:first-of-type .cam'), '4 方向');
    await readHold(2600);
    Issue.hide();
    await hoverUi(el('.judge .big'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.bars'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.judge dl'), { ax: 0.4, hold: 1300 });
    for (let k = 1; k < keys.length; k++) {
      const next = el('a.next');
      await clickUi(next, { kind: 'hand', after: 80 });
      await go(keys[k], { ms: 500 });
      TT.print('uvicorn', uvPage(uv, S.pages[keys[k]].url));
      const r = R.line[+keys[k].slice(4)];
      const g = r.check ? `要確認（${Math.round(r.p * 100)}%）` : `${r.grade}（${Math.round(r.p * 100)}%）`;
      Caption.set(`No.${r.no}：${g} → ${r.lane}。${r.views.map((v) => v.grade).join('・')}（4 枚それぞれ）`);
      await hoverUi(el('.judge .big'), { ax: 0.5, hold: 1500 });
      await hoverUi(el('.cams .row:nth-of-type(2) .cam:nth-child(2)'), { ax: 0.5, hold: 1500 });
      if (r.check && r.views.some((v) => v.grade === '規格外')) {
        const bad = r.views.filter((v) => v.grade === '規格外').length;
        Caption.set(`傷みが写った ${bad} 枚は規格外、写っていない ${r.views.length - bad} 枚は秀：平均 ${Math.round(r.p * 100)}% で自信が低い → 要確認で人が見る`);
        Issue.show(inApp('.cams .row:first-of-type .cam'), '向きで写り方が違う');
        await wait(3400);
        Issue.hide();
      }
    }
    await hoverUi(el('.tally'), { ax: 0.5, hold: 1500 });
    await clickUi(el('.top nav a[href="/eval"]'), { kind: 'hand', after: 80 });
    await go('eval', { ms: 600 });
    TT.print('uvicorn', uvPage(uv, '/eval'));
    Caption.set('評価のページ：テスト（11/4 の朝）の混同行列・規格外の再現率・Grad-CAM・1 果の推論時間');
    Issue.ok(inApp('.kpi'), 'テストの結果');
    await readHold(2400);
    Issue.hide();
    await hoverUi(el('.kpi:nth-child(3)'), { ax: 0.5, hold: 1500 });
    await hoverUi(el('.kpi:nth-child(4)'), { ax: 0.5, hold: 1500 });
    await hoverUi(el('.cm'), { ax: 0.5, ay: 0.85, hold: 2000 });

    skip('23:06');
    await Win.switchTo('code');
    await TT.pick('powershell');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：分け方・水増しの色・Grad-CAM と選果場の CAM・前処理が学習と同じ`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(2600);
    Issue.hide();
    Issue.ok(termRows(/^tests\\test_/, 900, 16), 'テスト 4 ファイル');
    await readHold(2200);
    Issue.hide();
    Caption.set('合成画像で作った試作：本物の選果ラインの写真で学習し直し、規格外の見逃しを確かめてから使う');
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 160;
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
