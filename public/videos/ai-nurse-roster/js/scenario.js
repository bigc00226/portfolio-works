/*
 * Timeline: a ward's monthly roster by mathematical optimisation (self-developed, fictional ward, synthetic data), ~7 min:
 *   the rules and the synthetic data → the CP-SAT model (variables, hard constraints; the per-nurse rules typed) and a
 *   first solve → an independent check (mistake 1: the model started on 12/1 and knew nothing of November — night on
 *   11/30 → 12/1 must be 明け, 6 days in a row across the boundary; fixed by putting the last 5 days of November in the
 *   model as fixed shifts) → fairness in the objective (mistake 2: written as a sum — the total is fixed by the demand,
 *   so it pushed nights onto the new nurses and dropped wishes; fixed with max − min) → the roster page (FastAPI) →
 *   late requests make it infeasible (mistake 3: the page showed nothing; fixed with assumption literals on the named
 *   constraints → the conflicting set) → the ward manager relaxes one request → pytest.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and the
 * page's screens (js/site-snapshot.js) — tools/snapshots/ai-nurse-roster/.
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
  const M = 'roster/model.py', SV = 'roster/solve.py', LATE = 'data/requests_1108.csv';
  const URL0 = 'localhost:4840';
  const UV = 'uvicorn app.main:app --port 4840';
  const PY4 = '    ';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '夜勤の翌日は明け（明けの前日は夜勤）、明けの翌日は休み': { r: 'yakinnoyokujitsuhaake(akenozenjitsuhayakin),akenoyokujitsuhayasumi', segs: ['夜勤の', '翌日は', '明け', '（明けの', '前日は', '夜勤）、', '明けの', '翌日は', '休み'] },
    '日目は前の日がないので明けにはならない': { r: 'nichimehamaenohiganainodeakenihanaranai', segs: ['日目は', '前の日が', 'ないので', '明けには', 'ならない'] },
    '連続勤務は': { r: 'renzokukinmuha', segs: ['連続勤務は'] },
    '日まで：どの': { r: 'nichimade:dono', segs: ['日まで', '：', 'どの'] },
    '日にも休みが': { r: 'nichinimoyasumiga', segs: ['日にも', '休みが'] },
    '日以上': { r: 'nichiijou', segs: ['日以上'] },
    '月の最後の': { r: 'gatsunosaigono', segs: ['月の', '最後の'] },
    '日も含める': { r: 'nichimofukumeru', segs: ['日も', '含める'] },
    '日は、確定した勤務で固定する': { r: 'nichiha,kakuteishitakinmudekoteisuru', segs: ['日は、', '確定した', '勤務で', '固定する'] },
    'リーダー': { r: 'ri-da-', segs: ['リーダー'] },
    '一般': { r: 'ippan', segs: ['一般'] },
    '公平さ：夜勤と土日・年末の勤務': { r: 'kouheisa:yakintodonichi/nenmatsunokinmu', segs: ['公平さ', '：', '夜勤と', '土日', '・', '年末の', '勤務'] },
    '公平さ：いちばん多い人と少ない人の差': { r: 'kouheisa:ichibannooihitotosukunaihitonosa', segs: ['公平さ', '：', 'いちばん', '多い人と', '少ない人の', '差'] },
    '最多と最少の差': { r: 'saitatosaishounosa', segs: ['最多と', '最少の', '差'] },
    '解けない理由を探すとき：仮定（': { r: 'tokenairiyuuwosagasutoki:katei(', segs: ['解けない', '理由を', '探すとき', '：', '仮定', '（'] },
    '）のリテラルが真のときだけ効く制約にする': { r: ')noriterarugashinnotokidakekikuseiyakunisuru', segs: ['）の', 'リテラルが', '真の', 'ときだけ', '効く', '制約にする'] },
    '制約の名前と仮定のリテラル': { r: 'seiyakunonamaetokateinoriteraru', segs: ['制約の', '名前と', '仮定の', 'リテラル'] },
    '希望': { r: 'kibou', segs: ['希望'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: PY4, ...o });

  /* ------------------------------------------------------------- numbers from the real outputs */
  const grab = (key, re, i = 1) => { const m = plain(key).match(re); return m ? m[i] : '?'; };
  const status = (key) => grab(key, /状態 (\w+)（([\d.]+) 秒/) + '（' + grab(key, /状態 \w+（([\d.]+) 秒/) + ' 秒）';
  const wishes = (key) => grab(key, /希望休\s*(\d+ \/ \d+) 件/);
  const nights = (key) => grab(key, /夜勤の回数\s*(\S+) 回/);
  const weekend = (key) => grab(key, /土日・年末\s*(.+?) 日（/);
  const viol = grab('check0', /違反 (\d+) 件/);
  const uv1 = R.uv1.html.map((l) => (l === '' ? ' ' : l)), uv2 = R.uv2.html.map((l) => (l === '' ? ' ' : l));
  const P1 = R.uv1.parts, P2 = R.uv2.parts;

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
  /** lines a..b selected and typed over */
  async function retype(first, lines, o = {}) {
    const a = Code.find(first).line;
    await Code.reveal(a, 400);
    await Code.selectLines(a, a + (o.n || lines.length) - 1);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** Ctrl+Shift+K (VS Code: delete line) on the line containing `needle` */
  async function deleteLine(needle) {
    const p = Code.find(needle);
    await Code.reveal(p.line, 400);
    await Code.clickAt(p.line, 12);
    await Keycap.show(['Ctrl', 'Shift', 'K'], 650);
    const f = Code.files[Code.active];
    f.lines.splice(p.line, 1);
    if (!f.dirty) { f.dirty = true; Code.renderTabs(); }
    Code.setCaret(p.line, 12);
    Code.render();
    await wait(300);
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
    if (!o.serving) Term.render('<span class="caret"></span>');
  }
  /** a command that computes for a while: its output comes in after the time it took (shortened) */
  async function runSlow(cmd, key, o = {}) {
    const lines = Out(key);
    const n = o.first != null ? o.first : 1;
    await Term.run(cmd, [...lines.slice(0, n), o.ms || 1600, ...lines.slice(n)], { gap: o.gap || 70 });
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want.replace(/\n$/, '') && Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text (' + tag + ')'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  async function go(key, o = {}) {
    Browser.nav('app', { url: App.url(key), title: App.title(key), page: 'app', fav: 'dev' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** 条件を選んで「勤務表を作る」（the select's list is not drawn: the choice changes after the click） */
  async function make(key, o = {}) {
    if (o.pick) {
      const s = el('#requests');
      await clickUi(s, { after: 260 });
      s.value = o.pick;
      await wait(500);
    }
    await clickUi(el('#make'), { kind: 'hand', after: 80 });
    await go(key, { ms: o.ms || 1600 });
  }
  /** the data / output files the runs wrote (closed folders in the explorer) */
  function addFolder(dir, nodes, texts = {}, open = false) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => !n.path.includes('/') && (!n.dir || (!n.path.startsWith('.') && n.path.localeCompare(dir, 'en', { sensitivity: 'base' }) > 0)));
    const list = [{ path: dir, dir: true, open }, ...nodes.map((p) => (p.endsWith('/') ? { path: p.slice(0, -1), dir: true, open: false } : { path: p, dir: false }))];
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, ...list);
    for (const n of list) if (!n.dir) { Code.addFile(n.path, texts[n.path] || '', { silent: true }); if (open) Code.status[n.path] = 'U'; }
    Code.renderTree();
    Code.gitBadge();
  }
  /** a file of the project that appears after a cut (new: U) */
  function addLater(p, n) {
    Code.addFile(p, F.at[p][n]);
    Code.mark(p, 'U');
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the plan, the rules and the synthetic data */
  scene('plan', async () => {
    Caption.step(1);
    Caption.set('自主開発：病棟の勤務表を数理最適化で（Python・OR-Tools）。病棟も看護師も架空、データは合成');
    await hoverLine('サンプル総合病院 4 階東病棟', { ax: 0.35, hold: 1500 });
    await hoverLine('python -m roster.solve ', { ax: 0.3, hold: 1000 });
    await Code.openFile('docs/plan.md', { top: 0 });
    Caption.set('看護師 30 人・二交代。勤務は 1 日 1 つ：日勤・夜勤（16 時間）・明け（夜勤の翌日）・休み');
    await hoverLine('勤務は 1 日 1 つ', { hold: 1400 });
    Caption.set('必ず守る：夜勤は毎晩 3 人（リーダー 1 人以上）、夜勤 → 明け → 休み、連続勤務は 5 日まで、公休 11 日');
    await hoverLine('夜勤は毎晩 3 人', { hold: 1100 });
    await hoverLine('夜勤 → 翌日は明け', { hold: 1100 });
    await hoverLine('連続勤務は 5 日まで', { hold: 900 });
    Caption.set('できるだけ：希望休を通す・夜勤と土日の勤務を公平に・新人の夜勤には指導担当（プリセプター）');
    await hoverLine('希望休（できれば休み）を通す', { hold: 1100 });
    await hoverLine('夜勤の回数と土日・年末の勤務を公平に', { hold: 1100 });
    await Code.openFile('pyproject.toml', { top: 0 });
    Caption.set('OR-Tools は 9.9 に固定：9.10 以降はこの PC の古い VC++ ランタイムで solve の途中に落ちた');
    await hoverLine('"ortools==9.9.3963"', { ax: 0.3, hold: 1700 });
    await Code.openFile('roster/rules.py', { top: 0 });
    Caption.set('ルールと重みは 1 か所に。CP-SAT は時間の上限 20 秒・4 スレッド（共有の PC なので控えめに）');
    await hoverLine('DAY_WEEKDAY = 14', { ax: 0.3, hold: 1100 });
    await hoverLine('W_WISH = 10', { ax: 0.3, hold: 1000 });
    await hoverLine('WORKERS = 4', { ax: 0.3, hold: 900 });
    await Code.openFile('roster/data.py', { top: 0 });
    Caption.set('土日と年末（12/29〜31）は休日の体制。日は「12/01（火）」の形で表示し、制約の名前にも使う');
    await hoverLine('def holiday(self, t):', { ax: 0.35, hold: 1400 });
    await hoverLine('def label(self, t):', { ax: 0.35, hold: 1300 });

    await Code.openFile('scripts/make_data.py', { top: 0 });
    Caption.set('合成データ：リーダー 9・一般 15・新人 4（指導担当つき）・日勤のみ 2 の 30 人（ID だけ、乱数の種は固定）');
    await hoverLine('def staff():', { ax: 0.3, hold: 1100 });
    await hoverLine('role, nights, preceptor = "新人"', { ax: 0.45, hold: 1200 });
    Caption.set('11 月の最後の 5 日の勤務（確定済み）と、12 月の希望休・指定休。11/8 に指定休が追加された版も');
    await hoverLine('def last_month(rows, days=5):', { ax: 0.4, hold: 1200 });
    await hoverLine('POPULAR = [24, 25', { ax: 0.4, hold: 1100 });
    await hoverLine('# 年末の指定休（帰省）', { ax: 0.4, hold: 1000 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    skip('07:41');
    await Term.run('python scripts/make_data.py', Out('makeData'), { gap: 70 });
    addFolder('data', ['data/last_month.csv', 'data/requests.csv', 'data/requests_1108.csv', 'data/staff.csv'], R);
    Caption.set(`希望休 ${grab('makeData', /希望休 (\d+) 件/)} 件・指定休 ${grab('makeData', /指定休 (\d+) 件（/)} 件。12/24 は ${grab('makeData', /12\/24（(\d+) 人）/)} 人が希望（平日に休めるのは 30 − 日勤 14 − 夜勤 3 − 明け 3 ＝ 10 人まで）`);
    Issue.ok(termRows(/希望が多い日/, 900, 10), '希望の集中');
    await readHold(4200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('data/last_month.csv', { top: 0 });
    Caption.set('11 月の最後の 5 日：11/30 に夜勤の人は 12/1 が明け、11/29 に夜勤の人は 12/1 が休みになるはず');
    const n30 = Code.findLine(/,夜$/);
    if (n30 >= 0) { await Code.reveal(n30, 400); await hoverUi(Code.lineEl(n30), { ax: 0.3, hold: 1600 }); }
  });

  /* 2 — the CP-SAT model: variables and hard constraints */
  scene('model', async () => {
    Caption.step(2);
    skip('07:47');
    await collapse('data');
    await Code.openFile(M, { top: 0 });
    Caption.set('変数 x[人, 日, 勤務] は 0 か 1：30 人 × 31 日 × 4 種類。1 日に勤務は 1 つ（add_exactly_one）');
    await hoverLine('self.x = {(n.id, t, k)', { ax: 0.45, hold: 1500 });
    await hoverLine('m.add_exactly_one(', { ax: 0.45, hold: 1100 });
    Caption.set('毎日の人数：日勤（平日 14 人以上・土日と年末 7〜9 人）と夜勤 3 人、どちらもリーダー 1 人以上');
    await hoverLine('self.need(f"{day} 日勤 {lo}', { ax: 0.5, hold: 1300 });
    await hoverLine('self.need(f"{day} 夜勤のリーダー"', { ax: 0.5, hold: 1100 });
    Caption.set('制約には名前を付けておく（need）：書き出したモデルやログで、どの決まりか読めるように');
    await hoverLine('def need(self, name, ct):', { ax: 0.35, hold: 1200 });
    Caption.set('人ごとのルール：夜勤の翌日は明け、明けの翌日は休み。連続勤務は 5 日まで（どの 6 日にも休みが 1 日）');
    await fillTodo(F.typed.hard, { kps: 24 });
    await Code.save();
    check(M, F.at[M][0], 'hard');
    Caption.set('夜勤の回数の範囲・公休 11 日・指定休（必ず休み）。目的関数はまず希望休と、新人の夜勤に指導担当');
    await hoverLine('self.need(f"{i} 夜勤は月', { ax: 0.5, hold: 1100 });
    await hoverLine('self.need(f"{i} {p.label(t)} 指定休"', { ax: 0.5, hold: 1000 });
    await hoverLine('m.minimize(', { ax: 0.45, hold: 1300 });
    await Code.openFile(SV, { top: 0 });
    Caption.set('解く：時間の上限と 4 スレッド。OPTIMAL＝最適と証明・FEASIBLE＝時間内でいちばん良い案');
    await hoverLine('solver.parameters.max_time_in_seconds', { ax: 0.4, hold: 1200 });
    await hoverLine('if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('07:58');
    await runSlow('python -m roster.solve', 'solve0', { ms: 2400 });
    addFolder('out', ['out/roster_2026-12.json']);
    Caption.set(`${status('solve0')}・希望休 ${wishes('solve0')} 件。12/24 は希望が多すぎて、全員は休めない`);
    Issue.ok(termRows(/^状態|^希望休/, 900, 10), '解けた');
    await readHold(3000);
    Issue.hide();
    Caption.set(`目的関数 ${grab('solve0', /目的関数 (\d+)/)} ＝ 通らない希望休 ${grab('solve0', /通らなかった (\d+) 件/)} 件 × 重み 10。人数の決まりを守ったまま、通る希望休がいちばん多い案`);
    await readHold(4600);
  });

  /* 3 — an independent check: the month boundary (mistake 1) */
  scene('boundary', async () => {
    Caption.step(3);
    skip('08:00');
    await Code.panel(false);
    await Code.openFile('roster/check.py', { top: 0 });
    Caption.set('できた勤務表は、モデルとは別のコードで 1 日ずつ確かめる。11 月の最後の 5 日から続けて見る');
    await hoverLine('seq = p.last[n.id] + roster[n.id]', { ax: 0.45, hold: 1500 });
    await hoverLine('if prev == "夜" and cur != "明":', { ax: 0.4, hold: 1000 });
    await hoverLine('if run == R.MAX_RUN + 1:', { ax: 0.4, hold: 900 });
    await Code.panel(true, { tall: true });
    skip('08:02');
    await Term.run('python -m roster.check out/roster_2026-12.json', Out('check0'), { gap: 40 });
    Caption.issue('月またぎ', `違反 ${viol} 件、すべて 12/1 の前後：11/30 が夜勤なのに 12/1 が日勤、11/26 から 6 日連続 …`);
    Issue.show(termRows(/✗/, 900, 30), `違反 ${viol} 件`);
    await wait(4000);
    Issue.hide();
    const v1 = plain('check0').split('\n').find((l) => /前日が夜勤なので明けのはず/.test(l)) || '';
    const v2 = plain('check0').split('\n').find((l) => /日連続の勤務/.test(l)) || '';
    const id1 = (v1.match(/N\d\d/) || [''])[0], id2 = (v2.match(/N\d\d/) || [''])[0], from2 = (v2.match(/(\d+\/\d+)（/) || ['', ''])[1];
    Caption.set(`たとえば ${id1}：11/30 が夜勤なのに 12/1 が明けになっていない。${id2} は ${from2} から 6 日続けて勤務`);
    Issue.show(termRows(new RegExp(`${id1} 12/01|${id2} ${from2}`), 900, 30), '12/1');
    await wait(4200);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(M);
    const t0 = Code.find('self.T = range(len(p.days))').line, d0 = Code.find('m.add(x[i, 0, A] == 0)').line;
    await Code.reveal(t0, 400);
    Caption.set('原因：モデルは 12/1 から始まり、11 月を知らない。「1 日目は前の日がない」は思い込み（11/30 は確定済み）');
    Issue.show(linesRect(t0, t0, 560), '12/1 から', { below: true });
    await wait(2200);
    Issue.hide();
    await Code.reveal(d0, 400);
    Issue.show(linesRect(d0, d0, 900), '前の日はある', { below: true });
    await wait(2400);
    Issue.hide();
    Caption.set('11 月の最後の 5 日も、値の決まった変数としてモデルに入れる（日の番号 -5〜-1）');
    await typeAfter('self.m = cp_model.CpModel()', [F.typed.hLine], { kps: 24 });
    await Code.overwrite('range(len(p.days))', 'range(-H, len(p.days))', { kps: 24 });
    await typeAfter('m.add_exactly_one(x[i, t, k] for k in range(4))', F.typed.hist, { kps: 24 });
    Caption.set('「夜勤 → 明け → 休み」と連続勤務の式はそのまま：11 月から続けて効くので、1 日目だけの行は消す');
    await deleteLine('m.add(x[i, 0, A] == 0)');
    await Code.save();
    check(M, F.at[M][1], 'boundary');
    await hoverLine('for t, s in zip(range(self.T.start, 0), p.last[i]):', { ax: 0.5, hold: 1600 });
    await hoverLine('for t in self.T[1:]:', { ax: 0.35, hold: 1400 });
    await Code.panel(true, { tall: true });
    skip('08:12');
    await runSlow('python -m roster.solve', 'solve1', { ms: 2200 });
    skip('08:13');
    await Term.run('python -m roster.check out/roster_2026-12.json', Out('check1'), { gap: 40 });
    Caption.fixed('違反 0 件：11/30 の夜勤 → 12/1 は明け、連続勤務も 11 月から数えて 5 日まで');
    Issue.ok(termRows(/違反 0 件/, 900, 4), '違反 0 件');
    await readHold(2600);
    Issue.hide();
  });

  /* 4 — wishes and fairness (mistake 2: fairness as a sum) */
  scene('fair', async () => {
    Caption.step(4);
    skip('08:16');
    Caption.set(`でも夜勤の回数は ${nights('solve1')} 回、土日・年末の勤務は ${weekend('solve1')} 日：人によって差が大きい`);
    Issue.show(termRows(/^夜勤の回数|^土日・年末/, 900, 12), '不公平');
    await wait(3400);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(M);
    Caption.set('公平さを目的関数に：リーダー・一般の夜勤の回数と、全員の土日・年末の勤務の日数');
    await typeAfter('missed = [x[i, t, O].Not()', F.typed.fairSum, { kps: 24 });
    await Code.overwrite(F.typed.minFrom, F.typed.minTo, { kps: 24 });
    await Code.save();
    check(M, F.at[M][2], 'fairSum');
    await Code.panel(true, { tall: true });
    skip('08:24');
    await runSlow('python -m roster.solve', 'solve2', { ms: 3000 });
    const alone = grab('solve2', /指導担当がいない夜 (\d+) 回/), newN = grab('solve2', /新人の夜勤\s*(\d+) 回/);
    Caption.issue('公平になっていない', `夜勤は ${nights('solve2')} 回のまま。希望休は ${wishes('solve2')} 件に減り、新人の夜勤 ${newN} 回のうち ${alone} 回は指導担当なし`);
    Issue.show(termRows(/^希望休|^夜勤の回数|^土日・年末|^新人の夜勤/, 900, 12), '悪くなった');
    await wait(4200);
    Issue.hide();
    Caption.set('合計は公平さではない：夜勤の合計は毎晩 3 人 × 31 日で決まっていて、減らすには新人に寄せるしかない');
    await readHold(3600);
    Caption.set(`土日の勤務の合計も、休日の日勤を ${grab('solve2', /土日・年末 (\d+)〜/)} 人ぎりぎりに寄せただけ。人による差は縮まらない`);
    Issue.show(termRows(/^日勤の人数/, 900, 12), '休日は下限');
    await wait(3200);
    Issue.hide();

    await Code.panel(false);
    Caption.set('公平さ＝いちばん多い人と少ない人の差。最多・最少の変数を add_max_equality / add_min_equality で作る');
    await retype(F.typed.fairFrom[0].trim(), F.typed.fairTo, { kps: 24 });
    const last = Code.find('m.minimize(').line;
    await typeAt(last, F.typed.spread, { kps: 24 });
    await Code.save();
    check(M, F.at[M][3], 'spread');
    await Code.panel(true, { tall: true });
    skip('08:35');
    await runSlow('python -m roster.solve', 'solve3', { ms: 3000 });
    Caption.fixed(`夜勤 ${nights('solve3')} 回・土日と年末 ${weekend('solve3')} 日・希望休 ${wishes('solve3')} 件・新人の夜勤はすべて指導担当と同じ夜`);
    Issue.ok(termRows(/^希望休|^夜勤の回数|^土日・年末|^新人の夜勤/, 900, 12), '公平');
    await readHold(3400);
    Issue.hide();
    Caption.set(`夜勤の回数：${grab('solve3', /リーダー・一般 24 人：(.+?)）/)}（毎晩 3 人 × 31 日を、新人の分を除いて分ける）`);
    Issue.show(termRows(/^夜勤の回数/, 900, 12), '3 回か 4 回');
    await wait(3400);
    Issue.hide();
    Caption.set(`${status('solve3')}：20 秒で打ち切った案。目的関数 ${grab('solve3', /目的関数 (\d+)/)}・下限 ${grab('solve3', /下限 (\d+)/)}（最適との差は ${grab('solve3', /目的関数 (\d+)/) - grab('solve3', /下限 (\d+)/)} 以内）`);
    await readHold(3200);
  });

  /* 5 — the roster page */
  scene('page', async () => {
    Caption.step(5);
    skip('08:50');
    await Code.panel(false);
    await collapse('roster');
    await collapse('scripts');
    await collapse('docs');
    addFolder('app', ['app/static/', 'app/static/style.css', 'app/templates/', 'app/templates/base.html', 'app/templates/index.html', 'app/__init__.py', 'app/main.py'],
      { 'app/static/style.css': F.at['app/static/style.css'][4], 'app/templates/base.html': F.at['app/templates/base.html'][4], 'app/templates/index.html': F.at['app/templates/index.html'][4], 'app/__init__.py': F.at['app/__init__.py'][4], 'app/main.py': F.at['app/main.py'][4] }, true);
    addLater('tests/conftest.py', 1);
    addLater('tests/test_model.py', 3);
    addLater('tests/test_app.py', 4);
    await Code.openFile('app/main.py', { top: 0 });
    Caption.set('勤務表の画面（FastAPI ＋ Jinja2）：結果をカレンダーの表に。条件のファイルを選んで作り直せる');
    await hoverLine('def index(request: Request):', { ax: 0.4, hold: 1200 });
    await hoverLine('def run(requests: str = Form(...)', { ax: 0.45, hold: 1200 });
    await Code.openFile('app/templates/index.html', { top: 0 });
    Caption.set('表のセルは Jinja2 で：勤務の文字と色・希望休（✓／✕）・指定休（斜線）・マウスを乗せると日付と勤務');
    await hoverLine('<td class="c-{{ cls[c] }}', { ax: 0.35, hold: 1800 });
    await Code.panel(true, { tall: true });
    await TT.add('uvicorn');
    await Term.run(UV, uv1.slice(0, P1.dash1), { noPrompt: true, gap: 90 });
    TT.serving(true);
    await wait(600);

    skip('08:58');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('dash1', { ms: 900 });
    TT.print('uvicorn', uv1.slice(P1.dash1, P1.dash2));
    Caption.set('12 月の勤務表：上に結果の数字、下に 30 人 × 31 日。土日・年末の列は色を変えて');
    Issue.ok(inApp('.kpi'), '結果');
    await readHold(3600);
    Issue.hide();
    Caption.set('勤務は文字と色の両方で：日・夜・明・休。夜 → 明 → 休 が並ぶ');
    await hoverUi(el('tbody tr:nth-child(1) td.c-n'), { ax: 0.5, hold: 1500 });
    const miss = el('td.miss');
    Caption.set('希望休が通った日は ✓、通らなかった日は赤い枠と ✕（12/24 など、休める人数の上限を超えた日）');
    if (miss) await hoverUi(miss, { ax: 0.5, hold: 1800 });
    const wish = el('td.wish');
    if (wish) await hoverUi(wish, { ax: 0.5, hold: 1200 });
    const fixed = el('td.fixed');
    Caption.set('斜線は指定休（必ず休み）。右に人ごとの夜勤・土日の勤務・公休の日数');
    if (fixed) await hoverUi(fixed, { ax: 0.5, hold: 1300 });
    await hoverUi(el('tbody tr:nth-child(3) td.sum'), { ax: 0.5, hold: 1200 });
    const newRow = [...App.doc('app').querySelectorAll('tbody tr')].find((tr) => /新人/.test(tr.querySelector('th').textContent));
    if (newRow) {
      Caption.set('新人の行には指導担当（プリセプター）の ID。新人が夜勤の夜は、指導担当も夜勤');
      await hoverUi(newRow.querySelector('th'), { ax: 0.5, hold: 1500 });
      const nn = newRow.querySelector('td.c-n');
      if (nn) await hoverUi(nn, { ax: 0.5, hold: 1500 });
    }
    Caption.set('上の数字：夜勤の回数の差・土日と年末の勤務の差（公平さ）と、新人の夜勤');
    await hoverUi(el('.kpi:nth-child(2)'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.kpi:nth-child(3)'), { ax: 0.5, hold: 1300 });
    await hoverUi(el('.kpi:nth-child(4)'), { ax: 0.5, hold: 1200 });
    await App.scroll('app', 420, 1000);
    Caption.set('下の行は毎日の人数：日勤（平日 14 人以上・土日と年末 7〜9 人）と夜勤 3 人');
    Issue.ok(inApp('tfoot tr'), '毎日の人数');
    await readHold(2400);
    Issue.hide();
    await App.scroll('app', 0, 700);
  });

  /* 6 — late requests: infeasible (mistake 3: nothing shown) → explained with assumptions → relaxed → pytest */
  scene('infeasible', async () => {
    Caption.step(6);
    skip('09:06');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(LATE, { top: 0 });
    Caption.set('11/8：師長から指定休が 3 件追加（12/31、リーダー 3 人の帰省）。この版で作り直す');
    const late = Code.find('N08,2026-12-31,指定');
    if (late) { await Code.reveal(late.line, 500); await hoverUi(Code.lineEl(late.line), { ax: 0.3, hold: 1500 }); }
    await Win.switchTo('browser');
    skip('09:07');
    await make('dash2', { pick: LATE, ms: 1200 });
    TT.print('uvicorn', uv1.slice(P1.dash2, P1.end));
    Caption.issue('何も出ない', '状態 INFEASIBLE（解なし）だけ：どの条件がぶつかったのか分からず、師長は何を直せばいいか分からない');
    Issue.show(inApp('.run'), 'INFEASIBLE');
    await wait(4200);
    Issue.hide();

    await Win.switchTo('code');
    await Code.openFile(M);
    Caption.set('名前を付けた制約に「仮定（assumption）のリテラル」をつなぐ：解けないとき、矛盾の証明に使った仮定を返せる');
    await typeAfter('ct.with_name(name)', F.typed.need, { kps: 24 });
    await Code.overwrite('p: Problem)', 'p: Problem, explain=False)', { kps: 24 });
    await Code.overwrite('self.p = p', 'self.p, self.explain = p, explain', { kps: 24 });
    await typeAfter('self.m = cp_model.CpModel()', ['        self.lits = {}  # 制約の名前と仮定のリテラル'], { kps: 24 });
    await retype('self.soft()', ['        if explain:', '            self.m.add_assumptions(self.lits.values())', '        else:', '            self.soft()'], { n: 1, kps: 24 });
    await Code.save();
    check(M, F.at[M][5], 'need');
    skip('09:15');
    addLater('roster/explain.py', 5);
    addLater('tests/test_explain.py', 5);
    Code.setText('roster/report.py', F.at['roster/report.py'][5]);
    Code.setText('app/templates/index.html', F.at['app/templates/index.html'][5]);
    await Code.openFile('roster/explain.py', { top: 0 });
    Caption.set('explain.py：目的関数なしで解き、sufficient_assumptions_for_infeasibility() で原因の候補を受け取る');
    await hoverLine('mm = Model(p, explain=True)', { ax: 0.4, hold: 1300 });
    await hoverLine('if solver.solve(mm.m) != cp_model.INFEASIBLE:', { ax: 0.4, hold: 1200 });
    await hoverLine('core = [name[i] for i in solver.sufficient_assumptions_for_infeasibility()]', { ax: 0.5, hold: 1500 });
    Caption.set('1 つずつ外して解き直し、外しても解けないものは除く：本当に必要な条件の組だけが残る');
    await hoverLine('for k in list(core):', { ax: 0.4, hold: 1400 });
    await Code.openFile(SV);
    await Code.overwrite('from . import data, report', 'from . import data, explain, report', { kps: 24 });
    const ret = Code.find('    return res').line;
    await Code.reveal(ret, 400, 12);
    await Code.clickAt(ret, 4);   // before "return": else: / Enter (auto-indent) / Enter / Backspace
    await Code.type([{ direct: F.typed.else[0].trim() }, { key: 'Enter' }, { direct: '    ' + F.typed.else[1].trim() }, { key: 'Enter' }, { key: 'Backspace', n: 4 }], { kps: 24 });
    await Code.save();
    check(SV, F.at[SV][5], 'else');
    Code.ins = null;   // the focus goes to the terminal (no caret left in the editor under the panel)
    Code.render();

    await Code.panel(true, { tall: true });
    await TT.pick('uvicorn');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.print('uvicorn', uv1.slice(P1.end));
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await again(UV, uv2.slice(0, P2.dash3), { gap: 80, serving: true });
    TT.serving(true);
    await wait(500);
    skip('09:22');
    await Win.switchTo('browser');
    await make('dash3', { ms: 2600 });
    TT.print('uvicorn', uv2.slice(P2.dash3, P2.dash4));
    Caption.fixed(`理由が出た：${(el('.why h2') || { textContent: '' }).textContent.replace(/^✕/, '').replace(/^解けません：/, '')}`);
    Issue.ok(inApp('.why'), '解けない理由');
    await readHold(3400);
    Issue.hide();
    Caption.set('リーダーは 9 人で、12/31 は 7 人が指定休。残る 2 人では 12/30 の夜勤（12/31 は明け）・12/31 の日勤と夜勤の 3 つを埋められない');
    Issue.show(inApp('.why li'), 'リーダーが足りない');
    await wait(6200);
    Issue.hide();
    Caption.set('夜勤 → 明け → 休み・連続勤務は、いつも守る決まりとして仮定にしない：理由には、師長がゆるめられる条件だけが出る');
    await hoverUi(el('.why p'), { ax: 0.3, hold: 3200 });

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(LATE);
    Caption.set('師長と相談：N08 の 12/31 は「指定休」から「希望休」（できれば休み）に');
    const n08 = Code.find('N08,2026-12-31,指定').line;
    await Code.overwrite('指定', code(['希望']), { from: n08, kps: 20 });
    await Code.save();
    skip('09:28');
    await Win.switchTo('browser');
    await make('dash4', { ms: 3000 });
    TT.print('uvicorn', uv2.slice(P2.dash4, P2.end));
    const n08cell = [...App.doc('app').querySelectorAll('tbody tr')].find((tr) => /N08/.test(tr.querySelector('th').textContent));
    const c31 = n08cell && n08cell.querySelectorAll('td')[30];
    Caption.fixed(`作れた：N08 の 12/31 は${c31 ? (c31.textContent === '休' ? '休み' : `「${c31.textContent}」（希望休 ✕）`) : ''}。ほかの決まりはすべて守ったまま`);
    if (c31) await hoverUi(c31, { ax: 0.5, hold: 3400 });
    Issue.ok(inApp('.kpi'), '作れた');
    await readHold(2400);
    Issue.hide();

    Caption.allDone();
    skip('09:40');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('pytest', Out('pytestAll'), { gap: 40 });
    Caption.set(`pytest ${grab('pytestAll', /(\d+) passed/)} 件すべて合格：チェック・月またぎ・公平さ・画面・解けない理由`);
    Issue.ok(termRows(/passed/, 900, 6), '合格');
    await readHold(2600);
    Issue.hide();
    Caption.set('勤務表の案を数十秒で。解けないときは理由つきで、師長が直す場所が分かる');
    await wait(9000);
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
