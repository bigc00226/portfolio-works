/*
 * Timeline: churn prediction for a subscription service (self-developed, synthetic data) — the core of it, ~8.5 min:
 *   the plan and the synthetic data → the features (one row per member and month start, only data from before it) and
 *   the time split → the logistic baseline (mistake 1: "accuracy 95%" while finding few churners; fixed with PR-AUC and
 *   the recall in the top 10%) → gradient boosting with a new feature, cancel-page visits (mistake 2: a leak — the
 *   window had no upper bound, so the cancellation itself was counted; found by SHAP and a test) → the expected value
 *   of an offer (mistake 3: class_weight="balanced" inflated the probabilities, so far too many members were targeted;
 *   fixed with isotonic calibration on the validation months) → the dashboard (SHAP reasons per member) and pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and the
 * dashboard's pages (js/site-snapshot.js) — tools/snapshots/ai-churn-predict/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, plain, inputType, Py } = window.Cp;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const FEAT = 'churn/features.py', TGT = 'churn/targeting.py', EV = 'churn/evaluate.py', TF = 'tests/test_features.py', TR = 'churn/train.py';
  const URL0 = 'localhost:4800';
  const PY4 = '    ';
  const LAB = { is_annual: '年額プランかどうか', minutes_4w: '直近 4 週の視聴', cancel_visits_30d: '解約ページの閲覧', tenure_m: '継続月数', annual_renewal_30d: '年額の更新', trend_4w: '視聴の増減', sessions_4w: '視聴回数', payfail_open: '支払いの失敗（未解決）', weeks_since_last: '最後の視聴から' };

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '視聴：直近': { r: 'shichou:chokkin', segs: ['視聴', '：', '直近'] },
    '週と、その前の': { r: 'shuuto,sonomaeno', segs: ['週と', '、', 'その前の'] },
    '週（どちらも': { r: 'shuu(dochiramo', segs: ['週', '（', 'どちらも'] },
    'の前に終わった週）': { r: 'nomaeniowattashuu)', segs: ['の', '前に', '終わった', '週', '）'] },
    'より小さいと減っている': { r: 'yorichiisaitohetteiru', segs: ['より', '小さいと', '減っている'] },
    '評価：解約は全体の': { r: 'hyouka:kaiyakuhazentaino', segs: ['評価', '：', '解約は', '全体の'] },
    'ほど。正解率ではなく、確率の高い順に並べたとき上位に解約者をどれだけ集められるかで見る': {
      r: 'hodo.seikairitsudehanaku,kakuritsunotakaijunninarabetatokijouinikaiyakushawodoredakeatsumerarerukademiru',
      segs: ['ほど。', '正解率ではなく、', '確率の', '高い順に', '並べたとき', '上位に', '解約者を', 'どれだけ', '集められるかで', '見る'],
    },
    '確率の高い順に上位': { r: 'kakuritsunotakaijunnijoui', segs: ['確率の', '高い順に', '上位'] },
    '（施策を出せる人数）に入った解約者の割合': { r: '(shisakuwodaseruninzuu)nihaittakaiyakushanowariai', segs: ['（', '施策を', '出せる', '人数', '）に', '入った', '解約者の', '割合'] },
    '適合率': { r: 'tekigouritsu', segs: ['適合率'] },
    '再現率曲線の下の面積（ランダムなら解約率と同じ）': { r: 'saigenritsukyokusennoshitanomenseki(randamunarakaiyakuritsutoonaji)', segs: ['再現率', '曲線の', '下の', '面積', '（ランダムなら', '解約率と', '同じ）'] },
    '人（解約': { r: 'nin(kaiyaku', segs: ['人', '（', '解約'] },
    '人・': { r: 'nin/', segs: ['人', '・'] },
    '）': { r: ')', segs: ['）'] },
    '上位': { r: 'joui', segs: ['上位'] },
    'の再現率': { r: 'nosaigenritsu', segs: ['の', '再現率'] },
    '解約ページの閲覧': { r: 'kaiyakupe-jinoetsuran', segs: ['解約', 'ページの', '閲覧'] },
    'より後の出来事を消しても特徴量は変わらない（未来の情報が入っていない）': {
      r: 'yoriatonodekigotowokeshitemotokuchouryouhakawaranai(mirainojouhougahaitteinai)',
      segs: ['より', '後の', '出来事を', '消しても', '特徴量は', '変わらない', '（未来の', '情報が', '入っていない）'],
    },
    '期待損失': { r: 'kitaisonshitsu', segs: ['期待損失'] },
    '施策の期待値': { r: 'shisakunokitaichi', segs: ['施策の', '期待値'] },
    '確率の校正：学習に使っていない後の期間（検証）で、予測した確率を実際の解約率に合わせる': {
      r: 'kakuritsunokousei:gakushuunitsukatteinaiatonokikan(kenshou)de,yosokushitakakuritsuwojissainokaiyakuritsuniawaseru',
      segs: ['確率の', '校正', '：', '学習に', '使っていない', '後の', '期間', '（検証）で、', '予測した', '確率を', '実際の', '解約率に', '合わせる'],
    },
    '予測の解約数': { r: 'yosokunokaiyakusuu', segs: ['予測の', '解約数'] },
    '人（実際': { r: 'nin(jissai', segs: ['人', '（実際'] },
    '人）': { r: 'nin)', segs: ['人）'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const testLine = (key) => plain(key).split('\n').find((l) => /^テスト\s+[\d,]+ 人（/.test(l)) || '';
  const validLine = (key) => plain(key).split('\n').find((l) => /^検証/.test(l)) || '';
  const prauc = (line) => (line.match(/PR-AUC ([\d.]+)/) || [])[1] || '?';
  const top10 = (line) => (line.match(/上位 10% の再現率 ([\d.]+%)/) || [])[1] || '?';
  const conf = (() => { const l = plain('lr0').split('\n').find((x) => /^テスト/.test(x)) || ''; const m = l.match(/\[\[(\d+), (\d+)\], \[(\d+), (\d+)\]\]/); return m ? m.slice(1).map(Number) : [0, 0, 0, 0]; })();
  const acc = grab('lr0', /テスト\s+[\d,]+ 人\s+正解率 ([\d.]+%)/);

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
  /** ↑ in the terminal: the last command again */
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
    const n = o.first != null ? o.first : 4;
    await Term.run(cmd, [...lines.slice(0, n), o.ms || 1600, ...lines.slice(n)], { gap: o.gap || 70 });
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
  const addOutputs = (dir, names) => addFolder(dir, names.map((x) => dir + '/' + x));

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan and the synthetic data */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：サブスクの解約予測（Python・scikit-learn）。サービスも会員もデータもすべて架空・合成');
    await hoverLine('架空の動画学習サービス', { ax: 0.35, hold: 1400 });
    await hoverLine('python -m churn.train --model hgb', { ax: 0.35, hold: 1000 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('Python 3.12（uv の仮想環境 .venv）：pandas・scikit-learn・SHAP・FastAPI。テストは pytest');
    await hoverLine('"scikit-learn>=1.9"', { ax: 0.3, hold: 1300 });
    await hoverLine('"shap>=0.54"', { ax: 0.3, hold: 900 });
    await hoverLine('[tool.pytest.ini_options]', { ax: 0.3, hold: 900 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('月初に「30 日以内に解約しそうで、引き止める価値がある会員」を選ぶ。連絡できるのは会員の 1 割ほど');
    await hoverLine('毎月 1 日に', { hold: 1300 });
    await hoverLine('連絡できるのは会員の 1 割ほど', { hold: 1100 });
    Caption.set('1 行＝月初に契約中の会員 1 人。ラベルは 30 日以内に解約したか。特徴量はその日より前のデータだけ');
    await hoverLine('1 行 = 月初', { hold: 1200 });
    await hoverLine('特徴量はスナップショットより前', { hold: 1100 });
    Caption.set('時系列で分ける：学習 → 検証（モデル選び・確率の校正）→ テスト（最後に 1 回だけ）。ランダムには分けない');
    await hoverLine('学習 2025-04〜2026-06', { hold: 1400 });
    await hoverLine('ランダムに分けない', { hold: 1300 });
    Caption.set('対象は「期待損失（解約確率 × LTV）× 引き止め率 − 費用」が大きい人から。引き止め率は仮定（A/B テストで測る）');
    await hoverLine('施策の期待値 = ', { hold: 1300 });
    await hoverLine('引き止め率 30% は仮定', { hold: 1100 });

    await Code.openFile('scripts/make_data.py', { top: 0 });
    Caption.set('合成データ：会員ごとの見えない「熱量」が週ごとに揺れ、冷め、ときどき急に下がる → 視聴が減り解約しやすく');
    await hoverLine('ときどき急に下がる', { ax: 0.4, hold: 1300 });
    await hoverLine('mu = M.e0[a] - 0.5', { ax: 0.4, hold: 1100 });
    await hoverLine('shock = rng.random(len(a)) < 0.008', { ax: 0.4, hold: 900 });
    Caption.set('新しい会員は 1 月・4 月に多く、入会キャンペーン中は 1.7 倍。キャンペーンの会員は最初の 3 か月が半額');
    await hoverLine('# 新しい会員（1 月・4 月は多め', { ax: 0.4, hold: 1300 });
    await hoverLine('fee[M.campaign[pay] & (k < 3)] *= 0.5', { ax: 0.45, hold: 1100 });
    Caption.set('解約の理由：熱量・視聴の減少・再生の不具合・キャンペーン（3 か月半額）の終了・値上げ・広告から入会 …');
    await hoverLine('-3.55 - 0.85 * e4', { ax: 0.5, hold: 1500 });
    Caption.set('解約する人の 92% は、手続きの直前に解約ページを開く（解約の「結果」として起きること）');
    await hoverLine('if rng.random() < 0.92:', { ax: 0.45, hold: 1400 });
    Caption.set('カードの支払いの失敗：3 日後・7 日後に再試行、それでも払えなければ 14 日後に強制解約');
    await hoverLine('lost = fail & ~ok1 & ~ok2', { ax: 0.45, hold: 1300 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('07:41');
    await runSlow('python scripts/make_data.py', 'makeData', { first: 0, ms: 2200, gap: 60 });
    addFolder('data', ['members.csv', 'payments.csv', 'support_tickets.csv', 'usage_weekly.csv', 'web_events.csv'].map((x) => 'data/' + x), { 'data/members.csv': R.membersCsv });
    const rates = [...plain('makeData').matchAll(/人\s+([\d.]+)%\s+\(([\d.]+)%\)/g)].map((m) => [+m[1], +m[2]]);
    const lo = Math.min(...rates.map((r) => r[0])), hi = Math.max(...rates.map((r) => r[0]));
    const ilo = Math.min(...rates.map((r) => r[1])), ihi = Math.max(...rates.map((r) => r[1]));
    Caption.set(`会員 ${grab('makeData', /会員 ([\d,]+) 人/)} 人・CSV 5 つ。月初の会員の ${lo}〜${hi}% が 30 日以内に解約（うち支払い失敗の強制解約 ${ilo}〜${ihi}%）`);
    Issue.ok(termRows(/^\s+20\d\d-\d\d\s/, 760, 30), '月ごとの解約率');
    await readHold(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/members.csv', { top: 0 });
    Caption.set('会員の表：入会日・プラン・入会の経路・キャンペーン・解約日と解約の種類（自分で解約／支払いの失敗）');
    await hoverLine('member_id,signup_date', { ax: 0.3, hold: 1300 });
    const vol = Code.find('voluntary');
    if (vol) { await Code.reveal(vol.line, 500); await hoverUi(Code.lineEl(vol.line), { ax: 0.35, hold: 1500 }); }
  });

  /* 2 — the features and the time split */
  scene('features', async () => {
    Caption.step(2);
    skip('07:52');
    await collapse('data');
    await Code.openFile(FEAT, { top: 0 });
    Caption.set('特徴量：月初（スナップショット）ごとに、その日に契約中の会員 1 人 1 行');
    await hoverLine('FEATURES = [', { ax: 0.3, hold: 1100 });
    await hoverLine('m = m[(m.signup_date < s)', { ax: 0.45, hold: 1100 });
    Caption.set('プラン・入会の経路・継続月数、キャンペーン中（3 か月半額）と、その終わりが近いか');
    await hoverLine('f["annual_renewal_30d"]', { ax: 0.45, hold: 1100 });
    await hoverLine('promo = m.campaign.eq(1)', { ax: 0.4, hold: 1100 });
    await hoverLine('def window(df, s, days', { ax: 0.35, hold: 900 });
    Caption.set('期間の切り出しは window()：s の前の n 日間だけ（s の当日から後は入れない）');
    await hoverLine('return df[(df[col] >= s - days * DAY) & (df[col] < s)]', { ax: 0.5, hold: 1500 });
    Caption.set('視聴の量と増減：直近 4 週の分数・回数・見た週、前の 8 週と比べた増減、最後に見てからの週数');
    await fillTodo(F.typed.usage, { kps: 22 });
    await Code.save();
    check(FEAT, F.want[FEAT][0], 'usage');
    Caption.set('増減は（直近 4 週 ＋ 30）÷（前の 8 週の 4 週あたり ＋ 30）：1 より小さいと減っている（30 分は少ない人のぶれよけ）');
    await hoverLine('f["trend_4w"]', { ax: 0.5, hold: 2200 });
    await hoverLine('f["weeks_since_last"]', { ax: 0.45, hold: 1200 });
    Caption.set('支払い：直近の支払いが失敗のままなら「未解決」（このまま払えないと強制解約になる）');
    await hoverLine('f["payfail_open"]', { ax: 0.45, hold: 1300 });
    Caption.set('ラベル：s から 30 日以内に解約したか');
    await hoverLine('f["churn"] = (m.cancel_date.ge(s)', { ax: 0.45, hold: 1200 });
    await Code.openFile('churn/split.py', { top: 0 });
    Caption.set('時系列の分割：学習 15 か月 → 検証 7・8 月 → テスト 9・10 月（10/31 までに結果が出ている最後の月）');
    await hoverLine('TRAIN = pd.date_range', { ax: 0.4, hold: 1100 });
    await hoverLine('VALID = pd.date_range', { ax: 0.4, hold: 900 });
    await hoverLine('TEST = pd.date_range', { ax: 0.4, hold: 1100 });
    await Code.openFile(TF, { top: 0 });
    Caption.set('特徴量のテスト：契約中の会員だけが行になる・ラベルは 30 日以内の解約（3 人だけの小さなデータで）');
    await hoverLine('def test_only_members_under_contract', { ax: 0.4, hold: 1100 });
    await hoverLine('def test_label_is_churn_within_30_days', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('08:12');
    await Term.run('pytest tests/test_features.py', Out('feat0'), { gap: 45 });
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1600);
    Issue.hide();
  });

  /* 3 — the logistic baseline and the metrics (mistake 1: accuracy) */
  scene('baseline', async () => {
    Caption.step(3);
    skip('08:18');
    await Code.openFile('churn/models.py', { top: 0 });
    Caption.set('ベースライン：標準化 ＋ ロジスティック回帰。本命の勾配ブースティングと同じ物差しで比べる');
    await hoverLine('make_pipeline(StandardScaler(), LogisticRegression', { ax: 0.45, hold: 1300 });
    await Code.openFile(EV, { top: 0 });
    Caption.set('評価はまず、正解率と混同行列（確率 0.5 以上を「解約」とする）');
    await hoverLine('pred = (p >= 0.5)', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('08:23');
    await runSlow('python -m churn.train --model logreg', 'lr0', { ms: 1800 });
    const [tn, fp, fn, tp] = conf;
    Issue.show(termRows(/^テスト/, 900, 6), `正解率 ${acc}`);
    await wait(1800);
    Issue.hide();
    Caption.issue('正解率の落とし穴', `正解率 ${acc}。でも解約した ${fn + tp} 人のうち見つけたのは ${tp} 人：全員「解約しない」でも ${((tn + fp) / (tn + fp + fn + tp) * 100).toFixed(1)}%`);
    Issue.show(termRows(/^テスト/, 900, 6), `解約 ${fn + tp} 人 → 見つけた ${tp} 人`);
    await wait(3800);
    Issue.hide();

    await Code.panel(false);
    Caption.set('確率 0.5 を超える人はほとんどいない：解約率 5% のデータで、しきい値 0.5 の正解率は役に立たない');
    await hoverLine('pred = (p >= 0.5)', { ax: 0.4, hold: 2200 });
    Caption.set('解約は 5% ほど：確率の高い順に並べ、上位 10%（連絡できる人数）に解約者をどれだけ集めたかで見る');
    const L = Code.files[EV].lines;
    await Code.selectLines(0, L.length - 2);
    await Code.type(code(F.typed.evaluate), { kps: 27 });
    await Code.save();
    check(EV, F.want[EV], 'evaluate');
    Caption.set('PR-AUC（適合率と再現率の曲線の下の面積）は、ランダムなら解約率と同じ値になる');
    await hoverLine('"pr_auc": average_precision_score', { ax: 0.45, hold: 1300 });
    Code.addFile('tests/test_evaluate.py', F.later['tests/test_evaluate.py']);
    Code.mark('tests/test_evaluate.py', 'U');
    await Code.openFile('tests/test_evaluate.py', { top: 0 });
    Caption.set('テストも追加：10 人のうち確率の上位 2 人に解約者 1 人 → 上位 20% の再現率は 1/3');
    await hoverLine('assert recall_at_top(y, p, 0.2) == 1 / 3', { ax: 0.45, hold: 1500 });
    await Code.panel(true, { tall: true });
    skip('08:30');
    await Term.run('pytest tests/test_evaluate.py', Out('evalTest'), { gap: 45 });
    await wait(900);
    skip('08:31');
    await runSlow('python -m churn.train --model logreg', 'lr1', { ms: 1600 });
    const t1 = testLine('lr1');
    Caption.fixed(`テストの PR-AUC ${prauc(t1)}（ランダムなら 0.044）・上位 10% に解約者の ${top10(t1)}`);
    Issue.ok(termRows(/^(検証|テスト)/, 900, 6), `PR-AUC ${prauc(t1)}`);
    await readHold(3400);
    Issue.hide();
  });

  /* 4 — gradient boosting, a new feature and the leak (mistake 2) */
  scene('boost', async () => {
    Caption.step(4);
    skip('08:38');
    await Code.panel(false);
    await Code.openFile('churn/models.py');
    Caption.set('本命：HistGradientBoosting。解約が少ないので class_weight="balanced"（解約の行の重みを大きく）');
    await hoverLine('class_weight="balanced"', { ax: 0.5, hold: 1500 });
    await Code.openFile('churn/explain.py', { top: 0 });
    Caption.set('SHAP（TreeExplainer）：会員ごとに、各特徴量が予測（log-odds）をどれだけ押し上げ・押し下げたか');
    await hoverLine('return shap.TreeExplainer(tree_of(model))(X).values', { ax: 0.45, hold: 1300 });
    Caption.set('学習のたびに、テストの 2,000 人で「平均の大きさ」の上位を出して、効いている特徴量を確かめる');
    await hoverLine('def global_importance(model, X, n=2000):', { ax: 0.4, hold: 1300 });
    await Code.openFile(FEAT);
    Caption.set('特徴量を追加：解約ページの閲覧（直近 30 日）。web_events から数える');
    await typeAfter('"payfail_open",', [F.typed.cancelList], { kps: 26 });
    await typeAfter('f["payfail_open"]', ['', ...F.typed.cancel], { kps: 24 });
    await Code.save();
    check(FEAT, F.want[FEAT][1], 'cancel');
    await Code.panel(true, { tall: true });
    skip('08:41');
    await runSlow('python -m churn.train --model hgb', 'hgb2', { ms: 2600 });
    const t2 = testLine('hgb2'), v2 = validLine('hgb2');
    Issue.show(termRows(/^(検証|テスト)/, 900, 16), `PR-AUC ${prauc(t2)}`);
    await wait(1600);
    Issue.hide();
    Caption.issue('リーク？', `テストの PR-AUC ${prauc(t2)}：ベースラインの 3 倍、検証（${prauc(v2)}）よりずっと上。SHAP の 2 位は追加した解約ページの閲覧`);
    Issue.show(termRows(/cancel_visits_30d/, 900, 10), 'SHAP の 2 位');
    await wait(3800);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(TF, { top: 0 });
    Caption.set('テストを書く：s より後の出来事を消しても、特徴量が変わらないこと（未来の情報が入っていない）');
    await typeAfter('assert f.churn.to_dict()', ['', '', ...F.typed.leakTest], { kps: 24 });
    await Code.save();
    check(TF, F.want[TF], 'leakTest');
    await Code.panel(true, { tall: true });
    skip('08:50');
    await Term.run('pytest tests/test_features.py', Out('leak1'), { gap: 28 });
    await termScroll(/column name="cancel_visits_30d"/);
    Caption.set('テストが失敗：s より後の出来事を消すと、cancel_visits_30d が 2 → 1 に変わる（未来の閲覧を数えていた）');
    Issue.show(termRows(/cancel_visits_30d|\[left\]|\[right\]/, 900, 80), '未来の閲覧が入る');
    await wait(3400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(FEAT);
    const bad = Code.find(F.typed.fixFrom).line;
    await Code.reveal(bad, 400);
    Caption.set('原因：解約ページの閲覧だけ window() を使わず、30 日前から後をすべて数えていた（s より後＝解約の手続き）');
    Issue.show(linesRect(bad, bad, 700), '上限がない', { below: true });
    await wait(2400);
    Issue.hide();
    await Code.overwrite(F.typed.fixFrom, F.typed.fixTo, { kps: 24 });
    await Code.save();
    check(FEAT, F.want[FEAT][2], 'fix');
    await Code.panel(true, { tall: true });
    skip('08:53');
    await again('pytest tests/test_features.py', Out('leak2'), { gap: 40 });
    Caption.fixed('3 件とも合格：特徴量はスナップショットより前のデータだけ');
    Issue.ok(termRows(/passed/, 900, 4), '合格');
    await readHold(1800);
    Issue.hide();
    skip('08:55');
    await runSlow('python -m churn.train --model hgb', 'hgb4', { ms: 2600 });
    const t4 = testLine('hgb4'), v4 = validLine('hgb4');
    Caption.set(`リークのない実力：検証 ${prauc(v4)}・テスト ${prauc(t4)}。テストだけ良かったのは、最後の月ほど「この先の閲覧」が解約の手続きだったから`);
    Issue.ok(termRows(/^(検証|テスト)/, 900, 16), `PR-AUC ${prauc(t4)}`);
    await readHold(2400);
    Issue.hide();
    Caption.set('SHAP：解約ページの閲覧は 3 位に下がった（解約の前に一度見る人もいるので、s より前の閲覧には意味がある）');
    Issue.ok(termRows(/^\s+(is_annual|minutes_4w|cancel_visits_30d|tenure_m|annual_renewal_30d|trend_4w)\s/, 900, 10), 'SHAP の上位');
    await readHold(2800);
    Issue.hide();
    skip('08:58');
    await runSlow('python -m churn.train --model logreg', 'lr4', { ms: 1400 });
    const t4l = testLine('lr4'), v4l = validLine('lr4');
    Caption.set(`同じ特徴量のロジスティック回帰：検証 ${prauc(v4l)}・テスト ${prauc(t4l)}。勾配ブースティングとの差はほぼない`);
    Issue.show(termRows(/^(検証|テスト)/, 900, 6), 'ほぼ同じ');
    await readHold(2600);
    Issue.hide();
    Caption.set(`モデルは検証の期間で選ぶ（テストは最後に見るだけ）→ HGB。どちらも上位 10% で解約者の約 ${top10(t4).replace(/\.\d%$/, '%')}`);
    await readHold(3800);
  });

  /* 5 — the expected value of an offer, and calibration (mistake 3) */
  scene('target', async () => {
    Caption.step(5);
    skip('09:05');
    await Code.panel(false);
    await collapse('tests');
    await Code.openFile(TGT, { top: 0 });
    Caption.set('引き止め率 30% は仮定、費用は 1 人 500 円。LTV は月額 × 粗利率 × 平均の残り月数（プランごと）');
    await hoverLine('SAVE_RATE = 0.30', { ax: 0.35, hold: 1300 });
    await hoverLine('def ltv(plan, months):', { ax: 0.35, hold: 900 });
    Caption.set('期待損失＝解約確率 × LTV。施策の期待値＝期待損失 × 引き止め率 − 費用。プラスの人を大きい順に');
    await fillTodo(F.typed.value, { kps: 22 });
    await Code.save();
    check(TGT, F.want[TGT], 'value');
    await Code.openFile('churn/target.py', { top: 0 });
    Caption.set('11/1 の時点で契約中の会員の確率と、会員ごとの理由（SHAP で解約の方向に効いた上位 3 つ）');
    await hoverLine('snap = features.snapshot(d, split.SCORE)', { ax: 0.45, hold: 1100 });
    await hoverLine('sv = explain.values(b["model"], X)', { ax: 0.45, hold: 1300 });
    await hoverLine('snap["reasons"] = ', { ax: 0.45, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('09:10');
    await runSlow('python -m churn.target', 'target4', { first: 0, ms: 2200 });
    const pred4 = grab('target4', /予測の解約数（確率の合計）([\d,]+) 人/), cnt4 = grab('target4', /対象 ([\d,]+) 人（(\d+%)）/), pct4 = grab('target4', /対象 [\d,]+ 人（(\d+%)）/);
    Caption.issue('確率が確率になっていない', `予測の解約数 ${pred4} 人：実際は月 200 人ほど。対象 ${cnt4} 人（${pct4}）と期待値が膨らんでいる`);
    Issue.show(termRows(/予測の解約数|参考：|対象 /, 900, 12), `${pred4} 人？`);
    await wait(3200);
    Issue.hide();
    Caption.set('上位は年額の更新月で視聴 0 分の人など：順位はもっともらしいが、確率 90% 台が並ぶ');
    Issue.show(termRows(/^\s+M\d{5}/, 900, 8), '確率が高すぎる');
    await wait(3000);
    Issue.hide();
    Caption.set('class_weight="balanced" は解約の重みを約 20 倍にする → 順位はよいが、確率は実際より大きく出る');
    await wait(2800);

    await Code.panel(false);
    await Code.openFile(TR, { top: 0 });
    Caption.set('確率の校正：学習に使っていない検証の期間で、予測した確率を実際の解約率に合わせる（isotonic）');
    await typeAfter('import joblib', F.typed.imports, { kps: 30 });
    await typeAfter('# モデルはこちらで選ぶ', F.typed.calib, { kps: 24 });
    const imp = Code.find('imp = explain.global_importance').line;
    await typeAt(imp - 1, F.typed.check, { kps: 26 });
    await Code.save();
    check(TR, F.want[TR], 'calib');
    await Code.openFile('churn/explain.py');
    Caption.set('SHAP は校正の中の木のモデルで計算する：isotonic は確率の順を変えないので、理由はそのまま使える');
    await hoverLine('def tree_of(model):', { ax: 0.4, hold: 1300 });
    await hoverLine('return model.calibrated_classifiers_[0].estimator.estimator', { ax: 0.5, hold: 1200 });
    await Code.panel(true, { tall: true });
    skip('09:21');
    await runSlow('python -m churn.train --model hgb', 'hgb5', { ms: 2400 });
    const t5 = testLine('hgb5'), t4 = testLine('hgb4');
    Caption.fixed(`校正の後：予測の解約数 ${grab('hgb5', /予測の解約数 ([\d,]+) 人/)} 人（実際 ${grab('hgb5', /（実際 ([\d,]+) 人）/)} 人）。確率として使える`);
    Issue.ok(termRows(/予測の解約数/, 900, 16), '確率が実際に近い');
    await readHold(2400);
    Issue.hide();
    Caption.set(`順位の指標：PR-AUC ${prauc(t4)} → ${prauc(t5)}（isotonic は確率を階段状にするので同点が増える）、上位 10% は ${top10(t4)} → ${top10(t5)}`);
    await readHold(3600);
    skip('09:23');
    await runSlow('python -m churn.target', 'target5', { first: 0, ms: 2000 });
    Caption.fixed(`対象 ${grab('target5', /対象 ([\d,]+) 人/)} 人（${grab('target5', /対象 [\d,]+ 人（(\d+%)）/)}）・期待値の合計 ${grab('target5', /期待値の合計 ([+\-\d,]+ 円)/)}。理由は SHAP の上位 3 つ`);
    Issue.ok(termRows(/対象 |^\s+M\d{5}/, 900, 12), '施策の対象');
    await readHold(2800);
    Issue.hide();
    Caption.set('対象の理由（SHAP の上位 3 つ）：解約ページを見た・年額の更新が近い・視聴 0 分・支払いの失敗が未解決 …');
    Issue.ok(termRows(/^\s+M\d{5}/, 900, 8), '理由つき');
    await readHold(3000);
    Issue.hide();
  });

  /* 6 — the dashboard and the tests */
  scene('dashboard', async () => {
    Caption.allDone();
    skip('09:31');
    await Code.panel(false);
    await collapse('churn');
    await collapse('scripts');
    await collapse('docs');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/index.html', 'app/templates/member.html', 'app/__init__.py', 'app/charts.py', 'app/main.py'], F.later, true);
    Code.addFile('tests/test_app.py', F.later['tests/test_app.py']);
    Code.mark('tests/test_app.py', 'U');
    addOutputs('models', ['hgb.joblib', 'logreg.joblib']);
    addOutputs('reports', ['eval_hgb.json', 'eval_logreg.json', 'scored_2026-11-01.csv']);
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('ダッシュボード（FastAPI ＋ Jinja2）：評価・確率の校正・SHAP・施策の対象を 1 画面に');
    await hoverLine('def index(request: Request, cost: int', { ax: 0.45, hold: 1300 });
    await hoverLine('t = targeting.choose(scored', { ax: 0.45, hold: 1100 });
    await Code.openFile('app/charts.py', { top: 0 });
    Caption.set('グラフはサーバーで SVG に：累積ゲイン・確率の校正（10 等分）・SHAP の棒（色は青＝系列 1、オレンジ＝系列 2）');
    await hoverLine('def gains(y, p, points=40):', { ax: 0.4, hold: 1100 });
    await hoverLine('def calibration(y, p, bins=10):', { ax: 0.4, hold: 1100 });
    await hoverLine('def contributions(items, labels, width=760):', { ax: 0.4, hold: 1000 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    const uv = Out('uv1');
    const ready = uv.findIndex((l) => /startup complete/.test(l));
    await Term.run('uvicorn app.main:app --port 4800', uv.slice(0, ready + 2), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(600);

    skip('09:34');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('dash1', { ms: 900 });
    TT.print('uvicorn', uv.slice(ready + 2, ready + 5));
    Caption.set(`テスト（9・10 月）の PR-AUC ${el('.kpi b') ? el('.kpi b').textContent : ''}・上位 10% の再現率、校正後の予測の解約数と実際`);
    Issue.ok(inApp('.kpi'), '評価');
    await readHold(2400);
    Issue.hide();
    await hoverUi(el('.kpi:nth-child(1)'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.kpi:nth-child(3)'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.kpi:nth-child(5)'), { ax: 0.5, hold: 1300 });
    Caption.set('累積ゲイン：確率の高い順に連絡したとき、何割の解約者に届くか（2 つのモデルはほぼ重なる）');
    await hoverUi(el('.charts .card:nth-child(1) svg'), { ax: 0.3, ay: 0.4, hold: 2200 });
    Caption.set('確率の校正：校正の前（オレンジ）は実際の何倍にも出ていた。校正の後（青）は対角線の近く');
    await hoverUi(el('.charts .card:nth-child(2) svg'), { ax: 0.5, ay: 0.5, hold: 3400 });
    Caption.set(`解約の要因（SHAP の平均の大きさ）：${R['eval_hgb.json'].shap.slice(0, 4).map(([f]) => LAB[f] || f).join('・')} …`);
    await hoverUi(el('.charts .card:nth-child(3) svg'), { ax: 0.4, ay: 0.3, hold: 2200 });

    await App.scroll('app', 340, 1000);
    Caption.set('11/1 の施策の対象：期待値の大きい順。理由は会員ごとの SHAP の上位 3 つ');
    Issue.ok(inApp('.grid tbody tr:nth-child(-n+5)'), '施策の対象');
    await readHold(2600);
    Issue.hide();
    await hoverUi(el('.grid tbody tr:nth-child(1) .why'), { ax: 0.3, hold: 1500 });
    await hoverUi(el('.grid tbody tr:nth-child(3) .why'), { ax: 0.3, hold: 1300 });
    await hoverUi(el('.grid tbody tr:nth-child(4) .why'), { ax: 0.3, hold: 1300 });
    await clickUi(el('.grid tbody tr:nth-child(1) a'), { kind: 'hand', after: 80 });
    await go('member1', { ms: 600 });
    TT.print('uvicorn', uv.slice(ready + 5, ready + 6));
    Caption.set(`${R.member}：赤は解約の方向、青は継続の方向。木のモデルの log-odds への寄与`);
    Issue.ok(inApp('.member svg'), 'SHAP');
    await readHold(3600);
    Issue.hide();
    Caption.set('この会員：解約確率・LTV・施策の期待値。連絡するときは理由（年額の更新・視聴 0 分 …）に合わせた案内に');
    await hoverUi(el('.facts div:nth-child(1)'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.facts div:nth-child(3)'), { ax: 0.5, hold: 1500 });
    await clickUi(el('.back a'), { kind: 'hand', after: 80 });
    await go('dash1', { ms: 500 });
    TT.print('uvicorn', uv.slice(ready + 6, ready + 7));
    await App.scroll('app', 340, 800);
    Caption.set('費用を 1 人 1,000 円にすると、期待値がプラスの人だけに絞られる');
    await inputType(el('#cost'), '1000', { kps: 8 });
    await clickUi(el('#apply'), { kind: 'hand', after: 80 });
    await go('dash2', { ms: 600 });
    TT.print('uvicorn', uv.slice(ready + 7));
    await App.scroll('app', 340, 600);
    Issue.ok(inApp('.sum'), `${(el('.sum b') || { textContent: '' }).textContent}`);
    await readHold(2600);
    Issue.hide();
    Caption.set('費用が上がると、期待値の小さい人（LTV の小さいベーシックの人など）から外れていく');
    await hoverUi(el('.grid tbody tr:nth-child(2)'), { ax: 0.5, hold: 1800 });
    await hoverUi(el('.grid tbody tr:nth-child(6)'), { ax: 0.5, hold: 1600 });

    skip('09:50');
    await Win.switchTo('code');
    await TT.pick('powershell');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：特徴量（リーク）・評価の指標・施策の期待値・ダッシュボード`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(2400);
    Issue.hide();
    Issue.ok(termRows(/^tests\\test_/, 900, 16), 'テスト 4 ファイル');
    await readHold(2400);
    Issue.hide();
    Caption.set('解約しそうな会員を、期待値の大きい順に理由つきで。引き止め率は A/B テストで確かめてから広げる');
    await wait(6500);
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
