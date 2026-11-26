/*
 * Timeline: a 稟議・承認ワークフロー (self-developed, fictional data) — the core of it, ~7.5 minutes:
 *   the rules and the tables (PostgreSQL = PGlite served as a database server) → the route built from the request
 *   (amount, kind, applicant, absence) with its unit test (mistake 1: 100 万円「以上」written as `>`) → the request and
 *   approval API and screens (a step ends → the next step, or 決裁) → the 課長's own request (mistake 2: the route
 *   preview makes him his own approver) → the 部長 and his deputy approving at the same moment (mistake 3: a step
 *   skipped, 決裁 without 経理; fixed with a version column checked in the transaction, 409) → the deputy and 経理
 *   approving through the screens, 決裁, the audit log.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-approval-workflow/. The machine's network
 * address in `next dev`'s output is blurred.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, inputType, imeType } = window.Ringi;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const ACT = 'app/api/requests/[id]/act/route.ts';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '所属課の課長': { r: 'shozokukanokachou', segs: ['所属課の', '課長'] },
    '課長': { r: 'kachou', segs: ['課長'] },
    '部長': { r: 'buchou', segs: ['部長'] },
    '経理': { r: 'keiri', segs: ['経理'] },
    '取締役': { r: 'torishimariyaku', segs: ['取締役'] },
    '佐藤': { r: 'satou', segs: ['佐藤'] },
    '万円以上・契約は部長': { r: 'mannenijou/keiyakuhabuchou', segs: ['万円以上', '・', '契約は', '部長'] },
    '物品購入・契約は経理。契約は法務との合議（全員の承認）': [
      { r: 'buppinkounyuu/keiyakuhakeiri.', segs: ['物品購入', '・', '契約は', '経理。'] },
      { r: 'keiyakuhahoumutonogougi(zenninnnoshounin)', segs: ['契約は', '法務との', '合議', '（全員の', '承認）'] },
    ],
    '合議（経理・法務）': { r: 'gougi(keiri/houmu)', segs: ['合議', '（経理', '・', '法務）'] },
    '万円以上は取締役': { r: 'mannenijouhatorishimariyaku', segs: ['万円以上は', '取締役'] },
    '段が終わるか：差し戻し・却下と「誰か一人」の段はすぐ、合議は全員がそろったとき': [
      { r: 'dangaowaruka:sashimodoshi/kyakkato', segs: ['段が', '終わるか：', '差し戻し', '・', '却下と'] },
      { r: '[darekahitori]nodanhasugu,', segs: ['「誰か', '一人」の', '段は', 'すぐ、'] },
      { r: 'gougihazenningasorottatoki', segs: ['合議は', '全員が', 'そろったとき'] },
    ],
    '承認は次の段へ（最後の段が終われば決裁）、差し戻し・却下はそこで止まる': [
      { r: 'shouninhatsuginodanhe(saigonodangaowarebakessai),', segs: ['承認は', '次の', '段へ', '（最後の', '段が', '終われば', '決裁）、'] },
      { r: 'sashimodoshi/kyakkahasokodetomaru', segs: ['差し戻し', '・', '却下は', 'そこで', '止まる'] },
    ],
    '自分の申請は自分で承認しない': { r: 'jibunnnoshinseihajibundeshouninshinai', segs: ['自分の', '申請は', '自分で', '承認しない'] },
    '・課長自身の申請': { r: '/kachoujishinnnoshinsei', segs: ['・', '課長', '自身の', '申請'] },
    '課長自身の申請は、自分では承認せず部長へ': { r: 'kachoujishinnnoshinseiha,jibundehashouninsezubuchouhe', segs: ['課長', '自身の', '申請は、', '自分では', '承認せず', '部長へ'] },
    '申請の版：処理のたびに増やし、読んだときと違えば処理しない（楽観的ロック）': [
      { r: 'shinseinohan:shorinotabinifuyashi,', segs: ['申請の', '版：', '処理の', 'たびに', '増やし、'] },
      { r: 'yondatokitochigaebashorishinai(rakkantekirokku)', segs: ['読んだ', 'ときと', '違えば', '処理しない', '（楽観的', 'ロック）'] },
    ],
    '読んだ後にほかの人が先に処理していたら、何もしないで': { r: 'yondaatonihokanohitogasakinishorishiteitara,nanimoshinaide', segs: ['読んだ', '後に', 'ほかの', '人が', '先に', '処理していたら、', '何もしないで'] },
    '（楽観的ロック）': { r: '(rakkantekirokku)', segs: ['（楽観的', 'ロック）'] },
    'ほかの承認者が先に処理しました。画面を更新してください': { r: 'hokanoshouninshagasakinishorishimashita.gamenwokoushinshitekudasai', segs: ['ほかの', '承認者が', '先に', '処理しました。', '画面を', '更新して', 'ください'] },
  };
  /** what is typed into the app's inputs */
  const IN = {
    title1: [{ r: 'tenjikaiyoudisupureiisshiki', segs: ['展示会用', 'ディスプレイ', '一式'] }],
    reason1: [
      { direct: '11/20' }, { r: '~', segs: ['〜'] }, { direct: '22 ' },
      { r: 'nosangyoutennnojishabu-sudetsukau', segs: ['の', '産業展の', '自社', 'ブースで', '使う'] },
      { direct: ' 65 ' }, { r: 'katadisupurei', segs: ['型', 'ディスプレイ'] }, { direct: ' 2 ' },
      { r: 'daitosutando.', segs: ['台と', 'スタンド。'] },
      { r: 'tenjikainoatohahonshanokaigishitsudetsukau.', segs: ['展示会の', 'あとは', '本社の', '会議室で', '使う。'] },
    ],
    commentY: [{ r: 'tenjikainojunbi,ryoukaidesu.', segs: ['展示会の', '準備、', '了解です。'] }],
    title2: [{ r: 'oosakashucchou(tenjikainouchiawase)', segs: ['大阪', '出張', '（展示会の', '打ち合わせ）'] }],
    reason2: [
      { r: 'sangyoutennnokaijou(oosaka)denouchiawase.', segs: ['産業展の', '会場', '（大阪）', 'での', '打ち合わせ。'] },
      { r: 'shinkansento', segs: ['新幹線と'] }, { direct: ' 1 ' }, { r: 'haku.', segs: ['泊。'] },
    ],
    commentK: [{ r: 'satoubuchounoshucchouchuunotame,dairideshouninshimasu.', segs: ['佐藤', '部長の', '出張中の', 'ため、', '代理で', '承認します。'] }],
    commentS: [{ r: 'yosannnohanninaidesu.', segs: ['予算の', '範囲内です。'] }],
  };
  const code = (lines, o) => K.codeScript(lines, JA, o);

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** the terminal lines whose text matches re (from the first to the last) */
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  /** the terminal scrolled up (mouse wheel) so that the first line matching re sits near its top */
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  /** elements of the app's page (from the first to the last match) */
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function selectWhole(line) { await Code.dragSelect(line, 0, Code.files[Code.active].lines[line].length); }
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  /** new lines typed after the line containing `needle` (indentation like the editor) */
  async function typeAfter(needle, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.reveal(p.line, 500);
    await Code.newLineAfter(p.line);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
  }
  /** a folder of the explorer closed (click) */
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
    Term.render(o.noPrompt ? null : '<span class="caret"></span>');
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** the app's page in the tab: navigated to (the captured page loaded) */
  async function go(key, url, o = {}) {
    Browser.nav('app', { url, title: App.title(key), page: 'app', fav: 'app' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** a click in the app that leads to another page */
  async function link(sel, key, url, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    await go(key, url, o);
  }
  /** a click in the app, then the page as the app drew it after that click */
  async function step(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    if (o.ms) await wait(o.ms);
    App.swap('app', key);
    await wait(o.after != null ? o.after : 450);
  }
  /** 開発用ユーザー: the user picked in the header's list (its open list is not shown), then 切り替え */
  async function switchUser(id, key, url, o = {}) {
    const sel = el('#devUser');
    await clickUi(sel, { kind: 'hand', after: 160 });
    sel.value = id;
    await wait(420);
    await clickUi(el('.hd-dev button'), { kind: 'hand', after: 60 });
    await go(key, url, o);
  }
  /** text typed into the app's input / textarea, then the page as captured after typing */
  async function typeApp(sel, script, key, o = {}) {
    const inp = el(sel);
    inp.value = '';
    if (o.ascii) await inputType(inp, o.ascii, { kps: o.kps || 12 });
    else await imeType(inp, script, { kps: o.kps || 12 });
    if (key) { await wait(o.ms != null ? o.ms : 350); App.swap('app', key); }
    await wait(o.after != null ? o.after : 300);
  }
  const devLines = (key, from = 0, to) => Out(key).slice(from, to).filter((l) => l.trim() !== '');
  const devFind = (key, re) => devLines(key).filter((l) => re.test(l.replace(/<[^>]+>/g, '')));
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const race = (() => {
    const t = plain('race1');
    const m = t.match(/200（承認できた）: (\d+) 件/), n = t.match(/409（先に処理済み）: (\d+) 件/);
    const skipped = (t.match(/決裁済み・部長の段の承認 2 件/g) || []).length;
    return { ok: m ? m[1] : '?', conflict: n ? n[1] : '?', skipped };
  })();

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：社内の稟議（物品購入・契約・出張）を回す承認ワークフロー（Next.js + PostgreSQL）。データはすべて架空');
    await hoverLine('稟議・承認ワークフロー', { ax: 0.35, hold: 1200 });
    await hoverLine('npm run db ', { ax: 0.35, hold: 1100 });
    await hoverLine('開発用ユーザー', { ax: 0.4, hold: 1300 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('稟議規程：課長 → 100 万円以上・契約は部長 → 経理（契約は法務との合議）→ 300 万円以上は取締役');
    await hoverLine('1. 申請者の所属課の課長', { hold: 1100 });
    await hoverLine('2. 100 万円以上', { hold: 1300 });
    await hoverLine('3. 物品購入・契約は経理', { hold: 1300 });
    await hoverLine('4. 300 万円以上', { hold: 1100 });
    Caption.set('自分の申請は自分で承認しない。不在の日は代理も承認できる。同時に処理しても段は 1 つだけ進む');
    await hoverLine('5. 自分の申請は', { hold: 1300 });
    await hoverLine('6. 承認者が不在', { hold: 1400 });
    await hoverLine('同じ段を 2 人が同時に', { hold: 1300 });

    await Code.openFile('db/migrations/001_init.sql', { top: 0 });
    Caption.set('テーブル：組織（部・課・社員・不在と代理）、申請、承認ルート（段と承認者）、承認・差し戻しの操作');
    await hoverLine('CREATE TABLE users', { hold: 1000 });
    await hoverLine('CREATE TABLE absences', { hold: 1100 });
    await Code.scrollTo(26, 800);
    await hoverLine('CREATE TABLE requests', { hold: 1000 });
    await hoverLine('current_step integer', { hold: 1200 });
    await hoverLine('CREATE TABLE route_steps', { hold: 1000 });
    await hoverLine("kind       text NOT NULL CHECK (kind IN ('one', 'all'))", { ax: 0.45, hold: 1300 });
    Caption.set('監査ログは追記だけ（誰が・いつ・何を）。メール・Teams の通知は、開発環境では送らずに記録する');
    await Code.scrollTo(58, 800);
    await hoverLine('-- 監査ログ', { hold: 1300 });
    await hoverLine('-- 通知', { hold: 1300 });

    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('開発用データ：サンプル精工（架空）の社員 7 人。佐藤部長は 11/9〜11/13 出張で、その間は加藤次長が代理');
    await hoverLine("('yamada', '山田', '課長'", { ax: 0.4, hold: 1000 });
    await hoverLine("('sato', '佐藤', '部長'", { ax: 0.4, hold: 1100 });
    await hoverLine("('sato', '2026-11-09'", { ax: 0.4, hold: 1500 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(600);
    Caption.set('開発用の PostgreSQL（PGlite を DB サーバーとして起動）。別のターミナルで、テーブルと開発用データ');
    await TT.add('powershell');
    await Term.run('npm run db:reset', Out('dbReset'), { gap: 110 });
    TT.print('db', devLines('dbLog1'));
    Issue.ok(termRows(/PostgreSQL \d|001_init|seed\.sql/), 'テーブルと開発用データ');
    await readHold(2400);
    Issue.hide();
  });

  /* 2 — the route (mistake 1: 100 万円「以上」written as >) */
  scene('route', async () => {
    Caption.step(2);
    skip('16:14');
    await Code.panel(false);
    await Code.openFile('lib/org.ts', { top: 0 });
    Caption.set('組織から、所属課の課長・部長・経理などの担当者と、その日に不在の人の代理を引く（lib/org.ts）');
    await hoverLine('chiefOf: (me: User)', { ax: 0.4, hold: 1100 });
    await hoverLine('headOf: (me: User)', { ax: 0.4, hold: 900 });
    await hoverLine('deputyOf: (u: User, date: string)', { ax: 0.4, hold: 1100 });

    await Code.openFile('lib/route.ts', { top: 0 });
    Caption.set('承認ルート：申請の種類・金額・申請者・日付から、段の並びを組み立てる（段ごとに承認者）');
    await hoverLine("export type Step = { no: number;", { ax: 0.5, hold: 1200 });
    await hoverLine('export const MANAGER_LIMIT', { ax: 0.4, hold: 1100 });
    await hoverLine('const one = (label: string, u: User)', { ax: 0.4, hold: 1300 });
    Caption.set('1 人の段は「本人か代理のどちらか」、合議は「全員」。規程の順に段を積む');
    const todo = Code.find('// TODO').line;
    await selectWhole(todo);
    await Code.type(code(F.typed.route), { kps: 30 });
    await Code.save();
    check('lib/route.ts', F.want['lib/route.ts'][0], 'route');
    await hoverLine("kind: 'all'", { ax: 0.55, hold: 1000 });

    await Code.openFile('tests/route.test.ts', { top: 0 });
    Caption.set('単体テスト：規程の例 5 つ（50 万円・ちょうど 100 万円・契約・300 万円以上・部長の出張中）');
    await hoverLine("test('50 万円の物品購入", { hold: 800 });
    await hoverLine("test('ちょうど 100 万円", { hold: 1000 });
    await hoverLine("test('契約：部長と", { hold: 800 });
    await hoverLine("test('300 万円以上", { hold: 800 });
    await hoverLine("test('部長の出張中", { hold: 1100 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await Term.run('npm test', Out('test1'), { gap: 40 });
    Caption.issue('テスト失敗', 'ちょうど 100 万円の申請に部長の段がない（規程は「100 万円以上」）');
    Issue.show(termRows(/actual: \[|expected: \[/, 900, 30), '部長が入らない');
    await wait(2800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('lib/route.ts');
    Caption.set('原因：「以上」を > で書いていた（100 万円ちょうどは入らない）→ >= に');
    const ll = Code.find(F.LIMIT_BAD).line;
    Issue.show(linesRect(ll, ll, 700), '100 万円ちょうどが漏れる', { below: true });
    await wait(2600);
    Issue.hide();
    await Code.overwrite('input.amount > MANAGER_LIMIT', 'input.amount >= MANAGER_LIMIT', { kps: 14 });
    await Code.save();
    check('lib/route.ts', F.want['lib/route.ts'][1], 'route-fix');
    Code.lineCls[ll] = 'good'; Code.render();
    await Code.panel(true, { tall: true });
    await again('npm test', Out('test2'), { gap: 40 });
    Caption.fixed('境目の「以上」を >= に直して、5 件とも合格');
    Issue.ok(termRows(/ℹ pass 5|ℹ fail 0/), '5 件とも合格');
    await readHold(2200);
    Issue.hide();
    delete Code.lineCls[ll]; Code.render();
  });

  /* 3 — the request and approval API, through the screens */
  scene('request', async () => {
    Caption.step(3);
    skip('16:33');
    await Code.panel(false);
    await Code.openFile('lib/requests.ts', { top: 0 });
    Caption.set('申請の登録：承認ルートを組み立て、申請・段・承認者・監査ログ・通知を 1 つのトランザクションで');
    await hoverLine('export async function createRequest', { ax: 0.4, hold: 1000 });
    await hoverLine("await audit(tx, id, applicant.id, 'submit'", { ax: 0.4, hold: 900 });
    await collapse('docs');
    await collapse('db');
    await collapse('tests');
    await collapse('lib');
    await Code.openFile(ACT, { top: 0 });
    Caption.set('承認・差し戻し・却下の API：いまの段の承認者か、もう処理していないかを確かめてから');
    await hoverLine('const me = step.approvers.find', { ax: 0.4, hold: 1000 });
    await hoverLine("if (step.actions.some((a) => a.user_id === user.id))", { ax: 0.4, hold: 900 });
    Caption.set('段が終わったら申請を進める：UPDATE の中で current_step を +1、最後の段なら決裁');
    const t2 = Code.find('// TODO').line;
    await selectWhole(t2);
    await Code.type(code(F.typed.act), { kps: 42 });
    await Code.save();
    check(ACT, F.want[ACT][0], 'act');
    await hoverLine('SET current_step = current_step + CASE', { ax: 0.45, hold: 1200 });
    await hoverLine("WHEN current_step >= step_count THEN 'approved'", { ax: 0.45, hold: 1200 });

    // the dev server and the app
    await Code.panel(true);
    await TT.add('dev');
    await Term.run('npm run dev', Out('dev1'), { noPrompt: true, gap: 70 });
    TT.serving(true);
    await wait(500);
    skip('16:40');
    await Win.switchTo('browser');
    Caption.set('画面で確認：右上の「開発用ユーザー」でログインする社員を切り替える（本番は社内の SSO）');
    await Browser.typeUrl('localhost:4640/inbox');
    await go('home0', 'localhost:4640/inbox', { ms: 900 });
    const dn = devLines('devNew');
    const upto = (re) => dn.findIndex((l) => re.test(l.replace(/<[^>]+>/g, '')));
    const iNew = upto(/Compiling \/requests\/new|GET \/requests\/new/), iPrev = upto(/route-preview/), iPost = upto(/\[notify\]|POST \/api\/requests /);
    TT.print('dev', dn.slice(0, 2));
    await switchUser('nakamura', 'inboxN', 'localhost:4640/inbox');
    TT.print('dev', dn.slice(2, iNew));
    Caption.set('中村さん（営業部 第一営業課）が、展示会用のディスプレイを申請');
    await link('.hd-nav a[href="/requests/new"]', 'new0', 'localhost:4640/requests/new');
    TT.print('dev', dn.slice(iNew, iPrev));
    await hoverUi(el('.nf-route'), { ax: 0.4, ay: 0.3, hold: 900 });
    await typeApp('#title', IN.title1, null);
    await typeApp('#amount', null, 'new1', { ascii: '1000000', kps: 9, ms: 600 });
    TT.print('dev', dn.slice(iPrev, iPost));
    Caption.set('入力に合わせて承認ルートが出る：100 万円なので部長が入り、佐藤部長は出張中で加藤次長が代理');
    Issue.ok(inApp('.nf-route .rt li[data-step]'), '課長 → 部長（代理あり）→ 経理');
    await readHold(2800);
    Issue.hide();
    await typeApp('#reason', IN.reason1, 'new2', { kps: 14 });
    await link('#submit', 'req1N', 'localhost:4640/requests/1', { ms: 700 });
    TT.print('dev', dn.slice(iPost));
    Caption.set('申請 R-2026-0001：いまは課長の段（承認待ち）。課長の山田さんに承認依頼の通知');
    Issue.ok(inApp('.rt li[data-step="1"]'), '課長の段');
    await readHold(2200);
    Issue.hide();

    // the 課長 approves
    skip('16:45');
    await switchUser('yamada', 'req1Y', 'localhost:4640/requests/1');
    const dy = devLines('devApproveY');
    TT.print('dev', dy.slice(0, 2));
    Caption.set('山田課長に切り替えると、承認・差し戻し・却下のボタンが出る');
    await hoverUi(el('.act-box'), { ax: 0.4, ay: 0.3, hold: 1000 });
    await typeApp('#comment', IN.commentY, 'req1Y1', { kps: 13 });
    await step('#approve', 'req1Y2', { ms: 500, after: 600 });
    TT.print('dev', dy.slice(2));
    Caption.set('承認すると部長の段へ。履歴（監査ログ）に、誰がいつ何をしたかが残る');
    Issue.ok(inApp('.rt li[data-step="2"]'), '部長の段へ');
    await readHold(1800);
    Issue.hide();
    await hoverUi(el('.hist li:last-child'), { ax: 0.3, hold: 1000 });
    await Win.switchTo('code');
    Caption.set('開発サーバーのログ：通知（メール・Teams）は送らずに記録だけ。部長と代理に承認依頼');
    Issue.ok(termRows(/\[notify\] 承認依頼 R-2026-0001 → 佐藤/, 900, 12), '承認依頼の通知');
    await readHold(2400);
    Issue.hide();
  });

  /* 4 — the 課長's own request (mistake 2: his own approver) */
  scene('self', async () => {
    Caption.step(4);
    skip('16:55');
    await Win.switchTo('browser');
    Caption.set('今度は山田課長が自分の出張を申請してみる');
    await link('.hd-nav a[href="/requests/new"]', 'newY0', 'localhost:4640/requests/new');
    await clickUi(el('.nf-cat[data-cat="travel"]'), { kind: 'hand', after: 80 });
    await wait(300);
    App.swap('app', 'newY1');
    el('#title').value = '';
    el('#amount').value = '';
    el('.nf-amount em').textContent = '';
    await wait(500);
    await typeApp('#title', IN.title2, null);
    await typeApp('#amount', null, 'newY1', { ascii: '86400', kps: 9, ms: 300 });
    const dy = devLines('devNewY1');
    TT.print('dev', dy);
    Caption.issue('自己承認', '承認ルートが「課長：山田（あなた）」だけ：自分の出張を自分で決裁できてしまう');
    Issue.show(inApp('.nf-route .rt li[data-step]'), '承認者が自分');
    await hoverUi(el('.nf-route .who.me'), { ax: 0.4, hold: 1500 });
    await wait(1500);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('app');
    await Code.openFile('lib/route.ts');
    Caption.set('原因：申請者の課長の段を、申請者が課長でもそのまま積んでいた');
    const l1 = Code.find("one('課長', org.chiefOf(me));").line;
    Issue.show(linesRect(l1, l1, 520), '申請者本人かを見ていない', { below: true });
    await wait(2400);
    Issue.hide();
    Caption.set('申請者が課長なら課長の段を積まず、部長の段へ（自分の申請は自分で承認しない）');
    const self = F.want['lib/route.ts'][2].split('\n');
    const a = self.findIndex((l) => l.includes('const chief = org.chiefOf(me);'));
    await selectWhole(l1);
    await Code.type(code(self.slice(a, a + 2)), { kps: 22 });
    const c2 = Code.find('// 2. 100 万円以上・契約');
    await Code.clickAt(c2.line, c2.col + '// 2. 100 万円以上・契約'.length);
    await Code.type(code(['・課長自身の申請']), { kps: 12 });
    const c3 = Code.find("input.category === 'contract')");
    await Code.clickAt(c3.line, c3.col + "input.category === 'contract'".length);
    await Code.type(' || chief.id === me.id', { kps: 16 });
    await Code.save();
    check('lib/route.ts', F.want['lib/route.ts'][2], 'route-self');

    await Code.openFile('tests/route.test.ts');
    Caption.set('テストにも追加：課長自身の出張は、部長（佐藤）だけのルート');
    const last = Code.files[Code.active].lines.lastIndexOf('});');
    await Code.reveal(last, 500);
    await Code.newLineAfter(last);
    await Code.type(code(['', ...F.typed.selfTest], { after: '});' }), { kps: 24 });
    await Code.save();
    check('tests/route.test.ts', F.want['tests/route.test.ts'], 'test-self');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await again('npm test', Out('test3'), { gap: 40 });
    Caption.fixed('6 件とも合格（自分の申請は部長へ）');
    Issue.ok(termRows(/課長自身の申請|ℹ pass 6/), '6 件とも合格');
    await readHold(2000);
    Issue.hide();

    skip('17:02');
    await Win.switchTo('browser');
    Caption.set('画面で、種類を選び直して承認ルートを出し直す');
    const d2 = devLines('devNewY2');
    await clickUi(el('.nf-cat[data-cat="purchase"]'), { kind: 'hand', after: 80 });
    el('.nf-cat[data-cat="travel"]').classList.remove('on');
    el('.nf-cat[data-cat="purchase"]').classList.add('on');
    await wait(500);
    await step('.nf-cat[data-cat="travel"]', 'newY2', { ms: 400, after: 500 });
    TT.print('dev', d2.slice(0, 2));
    Caption.fixed('課長自身の出張は「部長：佐藤（出張中のため代理：加藤）」に');
    Issue.ok(inApp('.nf-route .rt li[data-step]'), '部長の段（代理あり）');
    await readHold(2400);
    Issue.hide();
    await typeApp('#reason', IN.reason2, null, { kps: 14 });
    await link('#submit', 'req2Y', 'localhost:4640/requests/2', { ms: 700 });
    TT.print('dev', d2.slice(2));
    Caption.set('R-2026-0002：部長の段から（佐藤部長と、代理の加藤次長に承認依頼）');
    await hoverUi(el('.rt li[data-step="1"]'), { ax: 0.3, hold: 1300 });
  });

  /* 5 — the 部長 and the deputy approve at the same moment (mistake 3: a step skipped) */
  scene('race', async () => {
    Caption.step(5);
    skip('17:08');
    await Win.switchTo('code');
    await Code.panel(false);
    await collapse('app');
    await Code.openFile('tests/approve-race.test.ts', { top: 0 });
    Caption.set('同時承認のテスト：120 万円の申請 5 件を部長の段まで進め、本人（佐藤）と代理（加藤）が同時に承認');
    await hoverLine("post(`/api/requests/${id}/act`, 'sato'", { ax: 0.45, hold: 1200 });
    await hoverLine("post(`/api/requests/${id}/act`, 'kato'", { ax: 0.45, hold: 1200 });
    await hoverLine('assert.equal(skipped.length, 0', { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('npm run test:race', Out('race1'), { gap: 45 });
    TT.print('dev', devLines('devRace1'));
    Issue.show(termRows(/経理の段を飛ばした申請/, 900, 40), `${race.skipped} 件で段が飛んだ`);
    await wait(1500);
    Issue.hide();
    await termScroll(/200（承認できた）/);
    Caption.issue('段の飛び越し', `本人と代理の両方が 200：部長の段で 2 回進み、${race.skipped} 件が経理を飛ばして決裁済みに`);
    Issue.show(termRows(/200（承認できた）|409（先に処理済み）|R-2026-\d+: /, 900, 60), '経理を飛ばして決裁');
    await wait(2800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await TT.pick('dev');
    Caption.set('開発サーバーのログでも、経理の承認なしで「決裁」の通知が申請者に出ている');
    Issue.show(termRows(/\[notify\] 決裁/, 900, 26), '決裁（経理なし）');
    await wait(2600);
    Issue.hide();
    await TT.pick('powershell');

    await Code.panel(false);
    await collapse('lib');
    await collapse('tests');
    await Code.openFile(ACT);
    Caption.set('原因：読んだ時点では 2 人とも「部長の段・未処理」→ 2 人とも段を終わらせ、+1 が 2 回');
    const fl = Code.find('const done = action').line;
    await Code.reveal(fl, 500);
    Issue.show(linesRect(fl - 2, fl + 1, 880), '2 人とも「段が終わる」と判断', { below: true });
    await wait(2800);
    Issue.hide();

    Caption.set('楽観的ロック：申請に版（version）を持たせ、読んだときの版のときだけ処理する');
    await collapse('app');
    await Code.expand('db');
    await Code.newFile('db/migrations/002_request_version.sql');
    await Code.type(code(F.typed.mig), { kps: 22 });
    await Code.save({ noStatus: true });
    check('db/migrations/002_request_version.sql', F.want['db/migrations/002_request_version.sql'], 'migration');
    await Code.openFile('lib/requests.ts');
    await typeAfter('  step_count: number;', [F.typed.version], { kps: 16 });
    await Code.save();
    check('lib/requests.ts', F.want['lib/requests.ts'], 'version');
    await collapse('lib');
    await collapse('db');
    await Code.openFile(ACT);
    Caption.set('トランザクションの最初で版を進める：0 行なら、ほかの人が先に処理した → 何もしないで 409');
    await typeAfter('const next = await transaction(async (tx) => {', F.typed.lock, { kps: 24 });
    const endTx = Code.find('    return rows[0];').line + 1;
    await Code.reveal(endTx, 400);
    await Code.newLineAfter(endTx);
    await Code.type(code([F.typed.conflict], { after: '  });' }), { kps: 26 });
    await Code.save();
    check(ACT, F.want[ACT][1], 'act-lock');
    await hoverLine('WHERE id = $1 AND version = $2', { ax: 0.55, hold: 1200 });

    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('npm run db:migrate', Out('migrate'), { gap: 110 });
    TT.print('db', devLines('dbLog2'));
    await Term.run('npm run test:race', Out('race2'), { gap: 45 });
    TT.print('dev', devLines('devRace2'));
    await termScroll(/200（承認できた）/);
    Caption.fixed('もう一度：本人か代理の 1 人だけが 200、もう 1 人は 409。5 件とも経理の段で止まっている');
    Issue.ok(termRows(/200（承認できた）|409（先に処理済み）|R-2026-\d+: /, 900, 60), '段は 1 つだけ進む');
    await readHold(2800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await TT.pick('dev');
    Caption.set('開発サーバーのログ：同時の承認は 200 と 409 が 1 回ずつ。経理を飛ばした「決裁」の通知はもう出ない');
    Issue.ok(termRows(/\/act 409/, 900, 26), '200 と 409');
    await readHold(2400);
    Issue.hide();
  });

  /* 6 — through the screens: the deputy, 経理, 決裁 */
  scene('final', async () => {
    Caption.allDone();
    skip('17:25');
    await Win.switchTo('browser');
    const dk = devLines('devKato');
    Caption.set('画面で最後まで：加藤次長（佐藤部長の代理）に切り替えると、承認待ちに 2 件');
    await link('.hd-nav a[href="/inbox"]', 'inboxY', 'localhost:4640/inbox', { after: 300 });
    await switchUser('kato', 'inboxK', 'localhost:4640/inbox');
    TT.print('dev', dk.slice(0, 3));
    Issue.ok(inApp('.list.todo tbody tr'), '部長（佐藤 の代理）');
    await readHold(2200);
    Issue.hide();
    await link('tr[data-id="1"] a.ttl', 'req1K', 'localhost:4640/requests/1');
    TT.print('dev', dk.slice(3, 4));
    Caption.set('部長の段は、佐藤部長と加藤次長（代理）のどちらかが承認すればよい');
    await hoverUi(el('.rt li[data-step="2"]'), { ax: 0.3, hold: 1500 });
    await typeApp('#comment', IN.commentK, 'req1K1', { kps: 14 });
    await step('#approve', 'req1K2', { ms: 500, after: 600 });
    TT.print('dev', dk.slice(4));
    Caption.set('代理で承認して経理の段へ。履歴にも「佐藤 の代理」と残る');
    Issue.ok(inApp('.hist li:last-child'), '代理の承認');
    await readHold(2200);
    Issue.hide();

    skip('17:31');
    const ds = devLines('devSuzuki');
    await switchUser('suzuki', 'req1S', 'localhost:4640/requests/1');
    TT.print('dev', ds.slice(0, 2));
    Caption.set('経理の鈴木さんに切り替えて、内容と金額を確かめて承認');
    await typeApp('#comment', IN.commentS, 'req1S1', { kps: 13 });
    await step('#approve', 'req1S2', { ms: 500, after: 700 });
    TT.print('dev', ds.slice(2));
    Caption.set('最後の段が終わって決裁済み。課長 → 部長（代理）→ 経理の順に、誰がいつ承認したかが残った');
    Issue.ok(inApp('.rt li'), '決裁済み');
    await readHold(2600);
    Issue.hide();
    await hoverUi(el('.hist'), { ax: 0.4, ay: 0.6, hold: 1400 });
    await Win.switchTo('code');
    Caption.set('開発サーバーのログ：申請者の中村さんに「決裁」の通知');
    Issue.ok(termRows(/\[notify\] 決裁/, 900, 10), '決裁の通知');
    await readHold(2000);
    Issue.hide();
    await Win.switchTo('browser');
    Caption.set('規程どおりの承認ルート・代理・監査ログ。本人と代理が同時に承認しても、段が飛ばない稟議ワークフローに');
    await wait(5000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(IN),
    async prepare() {
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
