/*
 * Timeline: the sales reports of a franchise chain (self-developed, fictional data) — the core of it, ~8.5 minutes:
 *   the rules and the tables with row-level security (PostgreSQL = PGlite served as a database server) → the NestJS
 *   GraphQL API (code-first, guards for the roles, who is asking passed to PostgreSQL per transaction) and its e2e test
 *   (mistake 1: every role sees all 12 stores — the app queried as postgres, a superuser, so RLS was skipped; fixed with
 *   an app role) → the 本部's monthly list (mistake 2: 37 SQL statements for one GraphQL query, N+1; fixed with
 *   DataLoader) → the royalty and the monthly close (mistake 3: a closed month's daily report could still be changed;
 *   fixed with a trigger) → through the screens: a daily report, an owner's view, the close, the invoices.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the app (js/site-snapshot.js) — tools/snapshots/sys-franchise-report/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, inputType, imeType } = window.Fc;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const DBS = 'src/db.service.ts', SR = 'src/stores.resolver.ts', MIG1 = 'db/migrations/001_init.sql';
  const URL0 = 'localhost:4750';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'アプリ用のロール：テーブルの所有者でもスーパーユーザーでもない': { r: 'apuriyounoro-ru:te-burunoshoyuushademosu-pa-yu-za-demonai', segs: ['アプリ用の', 'ロール：', 'テーブルの', '所有者でも', 'スーパーユーザーでもない'] },
    '→': { r: 'migi', segs: ['→'] },
    'がかかる': { r: 'gakakaru', segs: ['がかかる'] },
    'テーブルの所有者で動いても': { r: 'te-burunoshoyuushadeugoitemo', segs: ['テーブルの', '所有者で', '動いても'] },
    'をかける': { r: 'wokakeru', segs: ['をかける'] },
    'アプリ用のロール（テーブルの所有者・スーパーユーザーではない）': { r: 'apuriyounoro-ru(te-burunoshoyuusha/su-pa-yu-za-dehanai)', segs: ['アプリ用の', 'ロール', '（テーブルの', '所有者', '・', 'スーパーユーザーではない）'] },
    'と同じ順に並べる（': { r: 'toonajijunninaraberu(', segs: ['と', '同じ', '順に', '並べる', '（'] },
    'は': { r: 'ha', segs: ['は'] },
    'の順の結果を待っている）': { r: 'nojunnokekkawomatteiru)', segs: ['の', '順の', '結果を', '待っている）'] },
    'リクエストごとの': { r: 'rikuesutogotono', segs: ['リクエスト', 'ごとの'] },
    '：同じ種類の読み込みを': { r: ':onajishuruinoyomikomiwo', segs: ['：', '同じ', '種類の', '読み込みを'] },
    '本の': { r: 'honno', segs: ['本の'] },
    'にまとめる（': { r: 'nimatomeru(', segs: ['にまとめる', '（'] },
    'の対策）': { r: 'notaisaku)', segs: ['の', '対策）'] },
    '締めた月の日報は変更できない（アプリからでも': { r: 'shimetatsukinonippouhahenkoudekinai(apurikarademo', segs: ['締めた', '月の', '日報は', '変更できない', '（アプリからでも'] },
    'からでも）': { r: 'karademo)', segs: ['からでも）'] },
    'は締め済みのため、日報を変更できません': { r: 'hashimezuminotame,nippouwohenkoudekimasen', segs: ['は', '締め済みの', 'ため、', '日報を', '変更できません'] },
    'データベースが断った書き込み': { r: 'de-tabe-sugakotowattakakikomi', segs: ['データベースが', '断った', '書き込み'] },
    'のエラー（コードつき）': { r: 'noera-(ko-dotsuki)', segs: ['の', 'エラー', '（コード', 'つき）'] },
  };
  /** what is typed into the app's inputs */
  const IN = {
    note: [{ r: 'shukujitsu(bunkanohi)', segs: ['祝日', '（文化の日）'] }],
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
  /** the terminal lines from the first one matching a to the next one matching b */
  const termRange = (a, b, w = 900) => () => {
    const ls = [...$('#vsTerm').children];
    const i = ls.findIndex((e) => a.test(e.textContent));
    if (i < 0) return null;
    let j = i + 1;
    while (j < ls.length - 1 && !b.test(ls[j].textContent)) j++;
    const r1 = screenRect(ls[i]), r2 = screenRect(ls[j]);
    return { left: r1.left, top: r1.top, width: w, height: r2.bottom - r1.top };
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
  /** the lines from the one containing `from` to the one containing `to` selected, then typed over */
  async function retype(from, to, lines, o = {}) {
    const a = Code.find(from).line;
    const L = Code.files[Code.active].lines;
    let b = a;
    while (b < L.length && !L[b].includes(to)) b++;
    await Code.reveal(a, 500);
    await Code.selectLines(a, b);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** a folder of the explorer closed / opened (click) */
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
  /** a click in the app, then the page as the app drew it after that click */
  async function step(sel, key, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    if (o.ms) await wait(o.ms);
    App.swap('app', key);
    if (o.url) Browser.setUrl('app', o.url);
    await wait(o.after != null ? o.after : 450);
  }
  /** 開発用ユーザー: the user picked in the header's list (its open list is not shown), then 切り替え (the page reloads) */
  async function switchUser(id, key, o = {}) {
    const sel = el('#devUser');
    await clickUi(sel, { kind: 'hand', after: 160 });
    sel.value = id;
    await wait(420);
    await clickUi(el('#devSwitch'), { kind: 'hand', after: 60 });
    await go(key, o.url || URL0 + '/', o);
  }
  /** text typed into the app's input, then the page as captured after typing */
  async function typeApp(sel, script, key, o = {}) {
    const inp = el(sel);
    inp.value = '';
    if (o.ascii) await inputType(inp, o.ascii, { kps: o.kps || 12 });
    else await imeType(inp, script, { kps: o.kps || 12 });
    if (key) { await wait(o.ms != null ? o.ms : 350); App.swap('app', key); }
    await wait(o.after != null ? o.after : 300);
  }
  const devLines = (key) => Out(key).filter((l) => l.trim() !== '');
  /** a dev server's output after a change: the screen cleared first if `nest start --watch` cleared it */
  const devPrint = (key) => { if (R[key].clear) TT.clear('dev'); TT.print('dev', devLines(key)); };
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const sqlOf = (key) => { const m = plain(key).match(/Monthly \(hq\) SQL (\d+) 本/); return m ? m[1] : '?'; };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the tables and the row-level security */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：フランチャイズ本部と加盟店の売上報告（NestJS の GraphQL ＋ PostgreSQL）。データはすべて架空');
    await hoverLine('「からあげ みほん」', { ax: 0.35, hold: 1300 });
    await hoverLine('npm run test:e2e', { ax: 0.35, hold: 1100 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('本部は全店、SV は担当の店、オーナーは自社の店、店長は自店だけ。見える範囲はデータベースの RLS で守る');
    await hoverLine('| 本部 | 全店', { hold: 900 });
    await hoverLine('| オーナー（加盟店） | 自社の店', { hold: 1000 });
    await hoverLine('| 店長 | 自店', { hold: 900 });
    await hoverLine('見える範囲はデータベースの行レベルセキュリティ', { hold: 1200 });
    Caption.set('ロイヤリティは税抜売上 × 4%（最低 80,000 円・開店した月は日割り）。締めた月の日報は変えられない');
    await hoverLine('1. ロイヤリティ', { hold: 1100 });
    await hoverLine('2. 最低額は', { hold: 1100 });
    await hoverLine('3. 締めた月の日報は', { hold: 1000 });
    await hoverLine('4. 請求書は加盟店ごとに', { hold: 1100 });

    await Code.openFile(MIG1, { top: 0 });
    Caption.set('テーブル：加盟店・利用者（4 つの役割）・店舗・日報（店舗 × 営業日）・月次の締め・請求書');
    await hoverLine('CREATE TABLE users', { hold: 900 });
    await hoverLine('CREATE TABLE stores', { hold: 800 });
    await hoverLine('CREATE TABLE daily_reports', { hold: 1000 });
    await hoverLine('CREATE TABLE monthly_closes', { hold: 900 });
    await Code.scrollTo(62, 800);
    Caption.set('誰が問い合わせているか（役割・利用者・加盟店・店舗）は、アプリがトランザクションごとに set_config で渡す');
    await hoverLine('CREATE FUNCTION app_role()', { ax: 0.4, hold: 1200 });
    await hoverLine('CREATE FUNCTION app_id(key text)', { ax: 0.4, hold: 1000 });
    Caption.set('店舗の行レベルセキュリティ：役割ごとに見える行を決めるポリシー');
    const todo = Code.find('-- TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(F.typed.policy), { kps: 32 });
    await Code.save();
    check(MIG1, F.want[MIG1], 'policy');
    Caption.set('加盟店・日報・締めは「見える店舗」の分だけ（サブクエリにも店舗の RLS がかかる）。書けるのは店長の自店だけ');
    await hoverLine('USING (id IN (SELECT franchisee_id FROM stores))', { ax: 0.45, hold: 1100 });
    await hoverLine('USING (store_id IN (SELECT id FROM stores));', { ax: 0.45, hold: 1100 });
    await hoverLine("WITH CHECK (app_role() = 'manager' AND store_id = app_id('store_id'))", { ax: 0.5, hold: 1200 });

    await Code.openFile('db/seed.sql', { top: 0 });
    Caption.set('開発用データ：加盟店 3 社・12 店（架空）。丘の上店は 10/16 開店。日報は 10/1〜11/2 の架空の数字');
    await hoverLine("(1, '株式会社みほんフーズ')", { ax: 0.4, hold: 900 });
    await hoverLine("(5,  'S05', '丘の上店'", { ax: 0.4, hold: 1100 });
    await hoverLine('CROSS JOIN generate_series', { ax: 0.45, hold: 1100 });

    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    await wait(500);
    Caption.set('開発用の PostgreSQL（PGlite を DB サーバーとして起動）。別のターミナルで、テーブルと開発用データ');
    await TT.add('powershell');
    await Term.run('npm run db:reset', Out('dbReset'), { gap: 110 });
    Issue.ok(termRows(/migrated 001_init|seed: 店舗/), 'テーブルと開発用データ');
    await readHold(2200);
    Issue.hide();
  });

  /* 2 — the API, the e2e test of the tenants (mistake 1: RLS skipped) */
  scene('api', async () => {
    Caption.step(2);
    skip('17:05');
    await Code.panel(false);
    await collapse('db');
    await Code.openFile('src/models.ts', { top: 0 });
    Caption.set('GraphQL はコードファースト：TypeScript のクラスとデコレーターからスキーマを作る');
    await hoverLine("@ObjectType({ description: '店舗' })", { ax: 0.4, hold: 1100 });
    await hoverLine("@ObjectType({ description: '店舗の月次", { ax: 0.4, hold: 1100 });
    await Code.openFile('src/auth.ts', { top: 0 });
    Caption.set('ログインは開発用の x-dev-user ヘッダー（本番は SSO）。@Roles の付いた操作は、その役割の人だけ');
    await hoverLine("const login = ctx.req.header('x-dev-user');", { ax: 0.45, hold: 1100 });
    await hoverLine('if (!roles.includes(user.role))', { ax: 0.45, hold: 1200 });

    await Code.openFile(DBS, { top: 0 });
    Caption.set('問い合わせは 1 つずつトランザクションに。最初に「誰が」を set_config で渡す（その中だけ有効）');
    await hoverLine('async tx<T>(ctx: Ctx', { ax: 0.4, hold: 1000 });
    const todo = Code.find('// TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(F.typed.setConfig), { kps: 34 });
    await Code.save();
    check(DBS, F.want[DBS][0], 'setConfig');
    await Code.openFile(SR, { top: 0 });
    Caption.set('店舗の一覧は WHERE を書かない：どの店が見えるかは RLS が決める');
    await hoverLine('return this.db.query<Store>(ctx, `SELECT ${STORE} FROM stores ORDER BY code`);', { ax: 0.5, hold: 1300 });
    await hoverLine('@ResolveField(() => Franchisee)', { ax: 0.4, hold: 900 });

    // the dev server
    skip('17:12');
    await Code.panel(true);
    await TT.add('dev');
    await Term.run('npm run start:dev', [], { noPrompt: true });
    TT.serving(true);
    await wait(900);
    if (R.dev1.clear) TT.clear('dev'); // nest start --watch clears the terminal before it compiles
    await Term.out(Out('dev1'), { gap: 45 });
    Caption.set('NestJS の開発サーバー（4750 番）：/graphql と確認用の画面。スキーマは schema.gql に書き出される');
    Issue.ok(termRows(/Mapped \{\/dev\/clock|successfully started/, 900, 12), '起動');
    await readHold(2300);
    Issue.hide();
    Code.addFile('schema.gql', R.schemaGql);
    await Code.panel(false);
    await Code.openFile('schema.gql', { top: 0 });
    await hoverLine('type StoreMonth {', { ax: 0.35, hold: 1100 });

    await Code.expand('test');
    await Code.openFile('test/tenant.e2e-spec.ts', { top: 0 });
    Caption.set('e2e テスト：役割ごとに見える店舗（Vitest。テスト用の DB はメモリ上の PGlite）');
    await hoverLine("it('オーナーは自社の店だけ", { ax: 0.4, hold: 1000 });
    await hoverLine("it('店長は自店だけ", { ax: 0.4, hold: 800 });
    await hoverLine("it('ほかの店の日報は", { ax: 0.4, hold: 900 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('17:14');
    await Term.run('npm run test:e2e -- tenant', Out('e2eTenant1'), { gap: 30 });
    Issue.show(termRows(/Tests .*failed/, 900, 12), '6 件中 4 件が失敗');
    await wait(1300);
    Issue.hide();
    await termScroll(/tenant\.e2e-spec\.ts \(6 tests/);
    Issue.show(termRows(/× (オーナーは|SV は|店長は|ほかの店の)/, 900, 320), '4 件が失敗');
    await wait(1600);
    Issue.hide();
    await termScroll(/FAIL .*オーナーは自社の店だけ/);
    Caption.issue('テナント分離の失敗', 'オーナー・SV・店長にも全 12 店が見える：RLS のポリシーが効いていない');
    Issue.show(termRange(/FAIL .*オーナーは自社の店だけ/, /^\s*\]\s*$/), 'オーナーに 12 店');
    await wait(2800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Term.run('npm run sql -- "SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"', Out('sqlWho'), { gap: 60 });
    Caption.set('原因：アプリは postgres（スーパーユーザーでテーブルの所有者）で問い合わせていた → RLS はかからない');
    Issue.show(termRows(/postgres/, 900, 8), 'スーパーユーザー');
    await wait(2600);
    Issue.hide();

    // the fix: an app role
    await Code.panel(false);
    await collapse('test');
    await collapse('src');
    await Code.expand('db');
    await Code.newFile('db/migrations/002_app_role.sql');
    Caption.set('アプリ用のロール fc_app（RLS を迂回しない）に必要な権限だけ。所有者で動いても RLS をかける（FORCE）');
    await Code.type(code(F.typed.mig2), { kps: 36 });
    await Code.save({ noStatus: true });
    check('db/migrations/002_app_role.sql', F.want['db/migrations/002_app_role.sql'], 'mig2');
    await collapse('db');
    await Code.expand('src');
    await Code.openFile(DBS);
    Caption.set('トランザクションの中では、アプリ用のロールに切り替える（SET LOCAL ROLE：COMMIT まで）');
    await typeAfter("await client.query('BEGIN');", [F.typed.setRole], { kps: 26 });
    await Code.save();
    check(DBS, F.want[DBS][1], 'setRole');
    await Code.panel(true, { tall: true });
    skip('17:22');
    devPrint('devS1');
    await Term.run('npm run db:migrate', Out('migrate2'), { gap: 90 });
    skip('17:24');
    await again('npm run test:e2e -- tenant', Out('e2eTenant2'), { gap: 30 });
    Caption.fixed('6 件とも合格：オーナーは自社の 5 店、SV は担当の 6 店、店長は自店だけ');
    Issue.ok(termRows(/✓ (本部は|オーナーは|SV は|店長は|ほかの店|月次の締め)/, 900, 30), '6 件とも合格');
    await readHold(2400);
    Issue.hide();
  });

  /* 3 — the 本部's monthly list (mistake 2: N+1), DataLoader */
  scene('nplus1', async () => {
    Caption.step(3);
    skip('17:40');
    await Win.switchTo('browser');
    Caption.set('確認用の画面で、本部（森）の月次一覧：12 店の 10 月の売上とロイヤリティ');
    await Browser.typeUrl(URL0);
    await go('hq1', URL0 + '/', { ms: 900 });
    const dh = devLines('devHq1');
    TT.print('dev', dh);
    await hoverUi(el('tr[data-code="S05"]'), { ax: 0.5, hold: 1200 });
    await hoverUi(el('tr[data-code="S07"]'), { ax: 0.5, hold: 1100 });
    Caption.issue('N+1', `GraphQL 1 回で SQL が ${sqlOf('devHq1')} 本：店ごとに加盟店・SV・月次を 1 本ずつ読んでいる`);
    Issue.show(() => screenRect(el('#devSql')), `SQL ${sqlOf('devHq1')} 本`);
    await wait(2600);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('dev');
    Caption.set('開発サーバーのログにも、1 回の Monthly で SQL の本数');
    Issue.show(termRows(/Monthly \(hq\) SQL/, 900, 10), `SQL ${sqlOf('devHq1')} 本`);
    await wait(2000);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.expand('test');
    await Code.openFile('test/monthly.e2e-spec.ts', { top: 0 });
    Caption.set('e2e テストにも：本部の月次一覧は、店の数によらず SQL 5 本以内');
    await hoverLine("it('SQL は店の数によらず", { ax: 0.4, hold: 1000 });
    await hoverLine('expect(res.body.extensions.sql).toBeLessThanOrEqual(5);', { ax: 0.5, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('17:42');
    await Term.run('npm run test:e2e -- monthly', Out('e2eMonthly1'), { gap: 30 });
    Issue.show(termRange(/FAIL .*SQL は店の数/, /AssertionError/), `SQL ${(plain('e2eMonthly1').match(/expected (\d+) to be less/) || [])[1]} 本`);
    await wait(2400);
    Issue.hide();

    await Code.panel(false);
    await collapse('test');
    await Code.openFile(SR);
    Caption.set('原因：店舗のフィールド（加盟店・SV・月次）が、店ごとに SQL を 1 本ずつ流す（12 店 × 3 本）');
    const f0 = Code.find('async franchisee(').line, f1 = Code.find('return storeMonth(r, month);').line + 1;
    await Code.scrollTo(Math.max(0, f0 - 3), 600);
    Issue.show(linesRect(f0, f1, 980), '店ごとに 3 本', { below: true });
    await wait(2600);
    Issue.hide();

    Caption.set('DataLoader：同じリクエストの中の読み込みを集めて、種類ごとに WHERE id = ANY($1) の 1 本に');
    await Code.newFile('src/loaders.ts');
    await Code.type(code(F.typed.loaders), { kps: 40 });
    await Code.save({ noStatus: true });
    check('src/loaders.ts', F.want['src/loaders.ts'], 'loaders');
    Caption.set('DataLoader はリクエストごとに作る（WeakMap）：キャッシュがほかの利用者（ほかの見える範囲）と混ざらない');
    await hoverLine('private readonly perRequest = new WeakMap', { ax: 0.45, hold: 1500 });
    await hoverLine("'SELECT id, name FROM franchisees WHERE id = ANY($1)'", { ax: 0.55, hold: 1400 });
    await Code.openFile(SR);
    Caption.set('店舗のフィールドは DataLoader から読む（同じ GraphQL の中で 1 本にまとまる）');
    await typeAfter("import { DbService } from './db.service.js';", [F.typed.loadersImport], { kps: 30 });
    await Code.overwrite("import { MONTH_SQL, STORE, type MonthRow } from './queries.js';", "import { STORE } from './queries.js';", { kps: 30 });
    const ri = Code.find("import { storeMonth } from './royalty.js';").line;
    await Code.selectLines(ri, ri + 1);
    await Code.type([{ key: 'Backspace' }], { kps: 10 });
    await retype('  constructor(private readonly db: DbService) {}', '{}', ['  constructor(', '    private readonly db: DbService,', '    private readonly loaders: Loaders,', '  ) {}'], { kps: 30 });
    for (const f of F.typed.fields) await retype(f.bad[0], '  }', f.ok, { kps: 36 });
    await Code.save();
    check(SR, F.want[SR], 'resolver');
    await Code.openFile('src/app.module.ts');
    await typeAfter("import { DevController } from './dev.controller.js';", [F.typed.loadersImport], { kps: 30 });
    await Code.overwrite('SqlCountPlugin, StoresResolver', 'SqlCountPlugin, Loaders, StoresResolver', { kps: 24 });
    await Code.save();
    check('src/app.module.ts', F.want['src/app.module.ts'], 'module');

    await Code.panel(true, { tall: true });
    skip('17:53');
    devPrint('devS2');
    skip('17:54');
    await again('npm run test:e2e -- monthly', Out('e2eMonthly2'), { gap: 30 });
    Caption.fixed('2 件とも合格：最低額（みほん町店）と開店月の日割り（丘の上店）も確認');
    Issue.ok(termRows(/✓ (12 店の|SQL は店の数)/, 900, 20), '合格');
    await readHold(2000);
    Issue.hide();

    skip('17:56');
    await Win.switchTo('browser');
    await Browser.reload(async () => { await App.load('app', 'hq2'); });
    TT.print('dev', devLines('devHq2'));
    Caption.fixed(`同じ画面の SQL は ${sqlOf('devHq1')} 本 → ${sqlOf('devHq2')} 本に（店舗・加盟店・SV・月次を 1 本ずつ）`);
    Issue.ok(() => screenRect(el('#devSql')), `SQL ${sqlOf('devHq2')} 本`);
    await readHold(2400);
    Issue.hide();
  });

  /* 4 — the royalty and the monthly close (mistake 3: a closed month could still change) */
  scene('close', async () => {
    Caption.step(4);
    skip('18:10');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('src/royalty.ts', { top: 0 });
    Caption.set('ロイヤリティ：税抜売上 × 4%（円未満は切り捨て）と、最低額（開店した月は日割り）の大きい方');
    await hoverLine('export const PLAN', { ax: 0.4, hold: 1000 });
    const todo = Code.find('// TODO').line;
    await Code.reveal(todo, 400);
    await Code.selectLines(todo, todo);
    await Code.type(code(F.typed.royalty), { kps: 34 });
    await Code.save();
    check('src/royalty.ts', F.want['src/royalty.ts'], 'royalty');
    Caption.set('請求書の消費税 10% は、明細ごとではなく請求書ごとに 1 回だけ端数を切り捨てる');
    await hoverLine('const tax = Math.floor((subtotal * 10) / 100);', { ax: 0.45, hold: 1300 });
    await Code.openFile('src/royalty.spec.ts', { top: 0 });
    await hoverLine("it('月の途中に開店した店は", { ax: 0.4, hold: 1000 });
    await Code.panel(true, { tall: true });
    skip('18:13');
    await Term.run('npm test', Out('unit1'), { gap: 35 });
    Issue.ok(termRows(/✓ (売上 ×|4% が|ちょうど|月の途中|消費税は)/, 900, 20), '単体テスト 5 件');
    await readHold(2300);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile('src/billing.resolver.ts', { top: 0 });
    Caption.set('月次の締め（本部だけ）：店舗ごとに売上とロイヤリティを確定して、加盟店ごとに請求書を作る');
    await hoverLine("@Roles('hq')", { ax: 0.3, hold: 900 });
    await hoverLine('INSERT INTO monthly_closes', { ax: 0.45, hold: 1000 });
    await hoverLine('const { subtotal, tax, total } = invoiceOf(', { ax: 0.45, hold: 1000 });
    await Code.expand('test');
    await Code.openFile('test/close.e2e-spec.ts', { top: 0 });
    Caption.set('e2e テスト：10 月を締めたあと、店長が 10/31 の日報を書き換えようとする');
    await hoverLine("it('締めた月の日報は", { ax: 0.4, hold: 1100 });
    await Code.panel(true, { tall: true });
    skip('18:15');
    await Term.run('npm run test:e2e -- close', Out('e2eClose1'), { gap: 30 });
    await termScroll(/締めた月の日報は/);
    Caption.issue('締め後の変更', '締めた 10 月の日報を店長が書き換えられた：確定した売上・請求書と合わなくなる');
    Issue.show(termRange(/AssertionError: expected undefined/, /^undefined\s*$/), 'エラーにならない');
    await wait(2600);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    await collapse('test');
    await collapse('src');
    await Code.expand('db');
    await Code.newFile('db/migrations/003_close_guard.sql');
    Caption.set('トリガー：締めた月の日報への書き込みは、データベースが断る（アプリ以外の SQL からでも）');
    await Code.type(code(F.typed.mig3), { kps: 36 });
    await Code.save({ noStatus: true });
    check('db/migrations/003_close_guard.sql', F.want['db/migrations/003_close_guard.sql'], 'mig3');
    await collapse('db');
    await Code.expand('src');
    await Code.openFile(DBS, { top: 0 });
    Caption.set('データベースのエラー（FC001）は、GraphQL のエラーコード MONTH_CLOSED にして返す');
    await typeAfter("import { Injectable, OnModuleDestroy } from '@nestjs/common';", ["import { GraphQLError } from 'graphql';"], { kps: 30 });
    const ty = Code.find('export type Sql = ').line;
    await Code.reveal(ty, 400);
    await Code.newLineAfter(ty);
    await Code.type(code(['', ...F.typed.dbError], { after: Code.files[Code.active].lines[ty] }), { kps: 40 });
    await Code.overwrite('      throw e;', 'dbError(e)', { offset: 12, len: 1, kps: 14 });
    await Code.save();
    check(DBS, F.want[DBS][2], 'dbError');
    await Code.panel(true, { tall: true });
    skip('18:23');
    devPrint('devS3');
    await Term.run('npm run db:migrate', Out('migrate3'), { gap: 90 });
    skip('18:25');
    await again('npm run test:e2e -- close', Out('e2eClose2'), { gap: 30 });
    Caption.fixed('3 件とも合格：締めた月は MONTH_CLOSED、締めていない 11 月は出せる');
    Issue.ok(termRows(/✓ (締めると|締めた月の|締めていない)/, 900, 20), '合格');
    await readHold(2400);
    Issue.hide();
  });

  /* 5 — through the screens: a daily report, an owner, the close and the invoices */
  scene('final', async () => {
    Caption.allDone();
    skip('18:41');
    await Win.switchTo('browser');
    Caption.set('画面で最後まで：北町店の店長（中村）に切り替えて、今日 11/3 の日報');
    await switchUser('nakamura', 'mgr0');
    const dm = devLines('devMgr');
    TT.print('dev', dm.slice(0, 2));
    await typeApp('#date', null, null, { ascii: '2026-11-03', kps: 10 });
    await typeApp('#sales', null, null, { ascii: '128450', kps: 9 });
    await typeApp('#customers', null, null, { ascii: '151', kps: 8 });
    await typeApp('#note', IN.note, 'mgr1', { kps: 12 });
    await step('#submit', 'mgr2', { ms: 400, after: 600 });
    TT.print('dev', dm.slice(2));
    Issue.ok(inApp('.msg, tr[data-date="2026-11-03"]'), '11/3 の日報');
    await readHold(2000);
    Issue.hide();

    skip('18:44');
    await switchUser('aoki', 'own1');
    TT.print('dev', devLines('devOwn'));
    Caption.set('オーナー（青木・みほんフーズ）に切り替えると、自社の 5 店だけ（RLS）');
    Issue.ok(inApp('#main .grid tbody tr'), '自社の 5 店');
    await readHold(2200);
    Issue.hide();
    Caption.set('丘の上店は 10/16 開店：最低額 80,000 円を 31 日のうち 16 日分に日割り');
    await hoverUi(el('tr[data-code="S05"]'), { ax: 0.62, hold: 1800 });
    await step('a[data-view="invoices"]', 'own2', { url: URL0 + '/#invoices' });
    Caption.set('10 月はまだ締めていないので、請求書はまだない');
    await hoverUi(el('.empty'), { ax: 0.3, hold: 1300 });

    skip('18:46');
    await switchUser('mori', 'hq3');
    Caption.set('本部（森）：10 月を締める。締めた後は日報を変えられないことを確かめてから');
    await step('#close', 'hq4', { after: 500 });
    await hoverUi(el('#confirmBox p'), { ax: 0.4, hold: 1500 });
    await step('#doClose', 'hq5', { ms: 600, after: 700 });
    TT.print('dev', devLines('devHq3'));
    Caption.fixed('10 月を締めた：12 店とも締め済み、加盟店 3 社に請求書');
    Issue.ok(inApp('.msg'), '締めた');
    await readHold(2400);
    Issue.hide();
    await step('a[data-view="invoices"]', 'inv1', { url: URL0 + '/#invoices', after: 600 });
    Caption.set('加盟店ごとの請求書：店舗ごとのロイヤリティ（最低額・日割りも）と、請求書ごとの消費税 10%');
    Issue.ok(inApp('section.inv'), '加盟店ごとの請求書');
    await readHold(2400);
    Issue.hide();
    await hoverUi(el('section.inv .tot'), { ax: 0.5, hold: 1400 });
    await hoverUi(el('section.inv:last-child .tot'), { ax: 0.5, hold: 1400 });

    skip('18:50');
    await switchUser('nakamura', 'mgr2');
    Caption.set('店長に戻って、締めた 10 月の 31 日の日報を直そうとすると…');
    await clickUi(el('#rmonth'), { kind: 'hand', after: 120 });
    App.swap('app', 'mgr3');
    await wait(500);
    await step('tr[data-date="2026-10-31"] a.edit', 'mgr4', { after: 500 });
    await typeApp('#sales', null, 'mgr5', { ascii: '139800', kps: 9 });
    await step('#submit', 'mgr6', { ms: 400, after: 600 });
    TT.print('dev', devLines('devMgr2'));
    Caption.fixed('締めた月の日報は変更できない（データベースのトリガー → MONTH_CLOSED）');
    Issue.ok(inApp('.msg.err'), '締め済みの月');
    await readHold(2400);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('18:52');
    await Term.run('npm run test:e2e', Out('e2eAll'), { gap: 25 });
    Caption.set('e2e テスト 11 件すべて合格：見える範囲（RLS）・SQL の本数・月次の締め');
    Issue.ok(termRows(/Test Files|Tests {2}/, 900, 8), '11 件とも合格');
    await readHold(2600);
    Issue.hide();
    Caption.set('本部・SV・オーナー・店長で見える店舗をデータベースで分け、締めた月の数字は変わらない売上報告に');
    await wait(5000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(IN),
    async prepare() {
      Term.keep = 320; // the e2e failures run to ~230 lines; the scenario scrolls back to their first lines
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
