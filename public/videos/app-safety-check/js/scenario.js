/*
 * Timeline: a safety-confirmation app for earthquakes (self-developed, fictional company and people), ~8.2 minutes:
 *   the requirements, the offices by the 気象庁 area codes and the official sample 電文 (震度速報) → the Ktor server
 *   receives the sample and starts a safety check (mistake 1: 震度 compared as strings, "5+" < "5-": the office in
 *   静岡県東部 (震度5強) was missed; fixed with an ordered enum) → the admin page over WebSocket (mistake 2: the upper
 *   departments counted 0: only their own members; fixed by counting the sub-departments) → the employee app
 *   (Compose Multiplatform: answer, then change the answer) and the others' answers (mistake 3: a changed answer counted
 *   twice, 9 of 8; fixed by counting only each person's latest answer) → reminders every 30 minutes → all tests.
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js), the admin page as its WebSocket
 * left it (js/site-snapshot.js) and the app's screens rendered by Compose from the real code (js/app-snapshot.js) —
 * tools/snapshots/app-safety-check/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, APP = window.APP_SNAPSHOT;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, Explorer } = window.Tk;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const SH = 'shared/src/commonMain/kotlin/com/example/anpi/';
  const SHT = 'shared/src/commonTest/kotlin/com/example/anpi/';
  const SV = 'server/src/main/kotlin/com/example/anpi/server/';
  const CA = 'composeApp/src/commonMain/kotlin/com/example/anpi/app/';
  const RULE = SH + 'AlertRule.kt', TALLY = SH + 'Tally.kt', SHINDO = SH + 'Shindo.kt';
  const RULE_TEST = SHT + 'AlertRuleTest.kt', TALLY_TEST = SHT + 'TallyTest.kt';
  const XML = 'samples/jma/32-35_07_02_100915_VXSE51.xml';
  const URL0 = 'localhost:4725';
  const CURL = 'curl.exe -X POST --data-binary "@samples/jma/32-35_07_02_100915_VXSE51.xml" -H "Content-Type: application/xml" http://localhost:4725/api/jma';
  let Phone = null;

  /* ------------------------------------------------ Japanese typed through the IME (comments in the fixes) */
  const JA = {
    '震度の強さで比べる（': { r: 'shindonotsuyosadekuraberu(', segs: ['震度の', '強さで', '比べる', '（'] },
    'の順番）': { r: 'nojunban)', segs: ['の', '順番', '）'] },
    '下の部署の人も含めて': { r: 'shitanobushonohitomofukumete', segs: ['下の', '部署の', '人も', '含めて'] },
    '変更したら、最新の回答だけ': { r: 'henkoushitara,saishinnokaitoudake', segs: ['変更したら', '、', '最新の', '回答だけ'] },
  };
  const ktScript = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 1100, last = 80) => () => {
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
  async function retypeBlock(needle, n, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.scrollTo(Math.max(0, p.line - 3), 500);
    await Code.selectLines(p.line, p.line + n - 1);
    await Code.type(ktScript(lines), { kps: o.kps || 30 });
  }
  async function typeAfterLine(needle, lines, o = {}) {
    const p = Code.find(needle);
    await Code.scrollTo(Math.max(0, p.line - 4), 500);
    await Code.newLineAfter(p.line);
    await Code.type(ktScript(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 42 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  /** a file that changed off screen (after a cut): its new text */
  function replaced(p, text) {
    Code.files[p].lines = text.split('\n');
    Code.mark(p, 'M');
  }
  const check = (p, want, tag) => { if (Code.text(p) !== want) { console.warn('[demo] ' + p + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const slow = (key, ms) => [ms, ...Out(key)];
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const num = (key, re) => (plain(key).match(re) || [])[1] || '?';
  /** the admin page (localhost:4725/admin) as captured at that moment */
  async function admin(key, o = {}) {
    if (o.reload !== false && App.cur.app) await Browser.reload(async () => { await App.load('app', key); });
    else { Browser.nav('app', { url: URL0 + '/admin', title: App.title(key), page: 'app', fav: 'app' }); Browser.loading('app', true); await wait(500); await App.load('app', key); Browser.loading('app', false); }
    await wait(o.after != null ? o.after : 400);
  }
  async function hover(e, ms) { if (e) await hoverUi(e, { hold: ms }); else await wait(ms); }
  /** a tap on the phone (a region of the real screen: label / RegExp), then the next real screen */
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 420);
  }
  /** the server stopped in its terminal (Ctrl+C): while it runs, Windows keeps shared-jvm.jar open and the tests cannot rebuild it */
  async function stopServer() {
    await TT.pick('server');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
  }
  /** the server started again: ↑ Enter (gradlew :server:run) */
  async function startServer(key) {
    await TT.pick('server');
    Term.render('<span class="tw2">.\\gradlew.bat :server:run</span><span class="caret"></span>');
    await Keycap.show(['↑'], 450);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + '<span class="tw2">.\\gradlew.bat :server:run</span>');
    Term.render(null);
    await Term.out([1400, ...Out(key)], { gap: 40 });
    TT.serving(true);
  }
  let phoneOn = false;
  async function toCode() {
    await Win.switchTo('code');
    Win.hide('browser');
    if (phoneOn) Win.front('emu');
  }
  async function jma(key) {
    await TT.pick('powershell');
    await Term.run(CURL, slow(key, 700), { gap: 40 });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the requirements, the offices, the 気象庁 sample */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：地震の安否確認アプリ（Kotlin Multiplatform）。会社「みほん電機」・社員はすべて架空');
    await hoverLine('- `shared`：共通のロジック', { ax: 0.35, hold: 1200 });
    await hoverLine('- `composeApp`：社員のアプリ', { ax: 0.35, hold: 1000 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('気象庁の地震情報で、拠点のある地域が震度 5 弱以上なら、その拠点の社員に安否確認を送る');
    await hoverLine('拠点のある地域（地震情報の細分区域）で **震度 5 弱以上**', { hold: 1300 });
    await hoverLine('| 沼津営業所 | 静岡県東部 | 441 |', { hold: 1000 });
    await hoverLine('**下の部署の人も含めて** 数える', { hold: 1100 });
    Caption.set('回答はあとから何度でも変更できる（集計は最新の回答で）。まだの人には 30 分ごと・3 回まで再通知');
    await hoverLine('- あとから何度でも変更できる（集計は最新の回答で）', { hold: 1600 });
    await hoverLine('- まだ回答していない人に、開始から 30 分ごと・3 回まで', { hold: 1600 });
    await Code.openFile(XML, { top: 0 });
    Caption.set('気象庁「防災情報XMLフォーマット」の公開サンプル電文（震度速報）。出典は気象庁・公共データ利用規約');
    await hoverLine('<Title>震度速報</Title>', { ax: 0.35, hold: 1000 });
    await Code.scrollTo(92, 700);
    Caption.set('地域ごとの最大震度 MaxInt は "6-"・"5+"・"5-" のような文字（6弱・5強・5弱）');
    await hoverLine('<Area><Name>静岡県中部</Name><Code>442</Code><MaxInt>6-</MaxInt></Area>', { ax: 0.5, hold: 1200 });
    await hoverLine('<Area><Name>静岡県東部</Name><Code>441</Code><MaxInt>5+</MaxInt></Area>', { ax: 0.5, hold: 1300 });
    await hoverLine('<Area><Name>長野県南部</Name><Code>422</Code><MaxInt>5-</MaxInt></Area>', { ax: 0.5, hold: 1500 });
    await collapse('samples');
    await collapse('docs');
    await Code.openFile(RULE, { top: 0 });
    Caption.set('共通のロジック（commonMain）：拠点の地域の震度が 5 弱（"5-"）以上なら対象');
    await hoverLine('if (area.maxInt >= threshold)', { ax: 0.45, hold: 1300 });
    await Code.openFile(TALLY, { top: 8 });
    Caption.set('集計：部署の木の順に 1 行ずつ。管理画面には回答のたびに WebSocket で送る');
    await hoverLine('fun of(org: Organization, targets: List<Employee>, answers: List<Answer>)', { ax: 0.4, hold: 1100 });
    await Code.openFile(TALLY_TEST, { top: 8 });
    Caption.set('テスト（commonTest、JVM で実行）：本社 → 営業本部 → 中部営業部 → 静岡支店・浜松営業所の小さな組織で');
    await hoverLine('fun `営業所ごとに回答を数える`()', { ax: 0.4, hold: 1500 });
    await Code.openFile(SH + 'Organization.kt', { top: 0 });
    Caption.set('部署の木：部署の拠点は、自分に無ければ親の部署の拠点。安否確認の対象は、被災した拠点の社員');
    await hoverLine('fun officeOf(departmentId: String): Office? {', { ax: 0.4, hold: 1300 });
    await hoverLine('fun employeesAt(officeIds: Set<String>): List<Employee>', { ax: 0.45, hold: 1200 });
    await Code.openFile(SV + 'SampleOrganization.kt', { top: 8 });
    Caption.set('開発用の組織（架空の「みほん電機」）：6 拠点を地震情報の地域コードで、13 部署・47 人');
    await hoverLine('Office("numazu", "沼津営業所", "441"),', { ax: 0.45, hold: 1400 });
    await hoverLine('Department("shizuoka-d", "静岡支店", parentId = "chubu", officeId = "shizuoka"),', { ax: 0.5, hold: 1400 });
    await hoverLine('Department("seizo1", "製造一課", parentId = "ina-d"),', { ax: 0.45, hold: 1200 });
    await Code.openFile(SV + 'JmaXml.kt', { top: 8 });
    Caption.set('サーバー（JVM）で電文を読む：地域の震度は Body の Intensity の中の Area（Head の Headline の Area には震度が無い）');
    await hoverLine('// 地域の震度は Body の Intensity の中だけ', { ax: 0.45, hold: 1500 });
    await hoverLine('areas += AreaIntensity(code = text(a, "Code"), name = text(a, "Name"), maxInt = text(a, "MaxInt"))', { ax: 0.5, hold: 1300 });
    await collapse('server');
    skip('20:47');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('.\\gradlew.bat :shared:jvmTest :server:test', slow('test0', 2200), { gap: 30 });
    Explorer.addDir('.kotlin');
    Caption.set('テストは JVM で（共通のロジック・気象庁のサンプル電文の読み込み）：合格');
    Issue.ok(termRows(/PASSED|BUILD SUCCESSFUL/, 1100, 20), '合格');
    await readHold(3000);
    Issue.hide();
  });

  /* 2 — the sample 電文 starts a safety check (mistake 1: 震度 compared as strings) */
  scene('trigger', async () => {
    Caption.step(2);
    skip('20:50');
    await TT.add('server');
    await Term.run('.\\gradlew.bat :server:run', slow('srv0', 1800), { noPrompt: true, gap: 40 });
    TT.serving(true);
    Caption.set('Ktor のサーバー（4725 番）：電文の受信・アプリの API・管理画面への WebSocket');
    await wait(1200);
    await Code.panel(false);
    await Code.openFile(SV + 'Application.kt', { top: 36 });
    await hoverLine('post("/api/jma")', { ax: 0.4, hold: 1300 });
    await hoverLine('get("/api/me/{employeeId}")', { ax: 0.35, hold: 900 });
    Caption.set('管理画面には WebSocket：集計が変わるたびに、つないでいる画面へ送る');
    await hoverLine('webSocket("/ws/tally")', { ax: 0.35, hold: 1000 });
    await hoverLine('service.tally.filterNotNull().collect', { ax: 0.45, hold: 1200 });
    await collapse('server');
    skip('20:51');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    Caption.set('開発中は、気象庁のサンプル電文を curl でサーバーに送る（本番は配信を受け取る仕組みから）');
    await Term.run(CURL, slow('jma0', 700), { gap: 40 });
    TT.print('server', Out('log0'));
    await TT.pick('server');
    Caption.issue('拠点が足りない', `始まったのは ${num('jma0', /"targets":(\d+)/)} 人・3 拠点。静岡県東部（震度5強）の沼津営業所が入っていない`);
    Issue.show(termRows(/安否確認 #1 を開始/, 1100, 10), '沼津営業所がない');
    await wait(5600);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(RULE);
    const p = Code.find('if (area.maxInt >= threshold)').line;
    Caption.set('原因：震度を文字のまま比べていた。"5+"（5強）は "5-"（5弱）より小さい（+ は - より前の文字）');
    Issue.show(linesRect(p, p, 1000), '"5+" < "5-"', { below: true });
    await wait(4400);
    Issue.hide();
    await Code.openFile(XML);
    await hoverLine('<Area><Name>静岡県東部</Name><Code>441</Code><MaxInt>5+</MaxInt></Area>', { ax: 0.5, hold: 1800 });

    skip('20:55');
    await Code.panel(true, { tall: true });
    await stopServer();
    Caption.set('サーバーを止めてテストを書く（動かしている間は shared の jar が開いたままで、ビルドし直せない）');
    await wait(2200);
    await Code.panel(false);
    Code.addFile(RULE_TEST, F.later[RULE_TEST], { indent: '    ' });
    Code.mark(RULE_TEST, 'U');
    await Code.openFile(RULE_TEST, { top: 8 });
    Caption.set('テスト：サンプル電文の震度で、震度5弱以上の拠点（沼津・静岡・浜松・伊那）が対象になるか');
    await hoverLine('AreaIntensity("441", "静岡県東部", "5+")', { ax: 0.55, hold: 1200 });
    await hoverLine('assertEquals(listOf("沼津営業所", "静岡支店", "浜松営業所", "伊那工場"), hits)', { ax: 0.5, hold: 1200 });
    skip('20:57');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('.\\gradlew.bat :shared:jvmTest', slow('test1', 2200), { gap: 30 });
    Caption.issue('5強が漏れる', `テストでも失敗：but was:<[${(plain('test1').match(/but was:<\[([^\]]*)\]>/) || [])[1]}]>（沼津営業所が無い）`);
    Issue.show(termRows(/There were failing tests|BUILD FAILED/, 1100, 12), '5強が漏れる');
    await wait(3800);
    Issue.hide();

    // the fix: the enum Shindo (in the order of the 震度階級), compared by its order
    await Code.panel(false);
    replaced(SHINDO, F.later[SHINDO]);
    await Code.openFile(SHINDO, { top: 0 });
    Caption.set('直す：震度を enum に（1・2・3・4・5弱・5強・6弱・6強・7 の順）。強さは enum の順番で比べる');
    await hoverLine('FIVE_LOWER("5-", "震度5弱"), FIVE_UPPER("5+", "震度5強"),', { ax: 0.5, hold: 1500 });
    await hoverLine('fun of(code: String): Shindo', { ax: 0.4, hold: 1000 });
    await Code.openFile(RULE);
    await retypeBlock('class AlertRule(private val threshold: String = "5-") {', 1, F.typed.ruleClass.ok, { kps: 30 });
    await retypeBlock('if (area.maxInt >= threshold)', 1, F.typed.ruleCmp.ok, { kps: 30 });
    await Code.save();
    check(RULE, F.want[RULE], 'rule');
    skip('21:03');
    await Code.panel(true, { tall: true });
    await Term.run('.\\gradlew.bat :shared:jvmTest', slow('test2', 2000), { gap: 30 });
    Caption.fixed('合格：5強も 5弱以上として比べられる（沼津・静岡・浜松・伊那の 4 拠点）');
    Issue.ok(termRows(/PASSED|BUILD SUCCESSFUL/, 1100, 16), '合格');
    await readHold(3000);
    Issue.hide();
    skip('21:05');
    await startServer('srv1');
    skip('21:06');
    await jma('jma1');
    TT.print('server', Out('log1'));
    await TT.pick('server');
    Caption.fixed(`4 拠点・${num('jma1', /"targets":(\d+)/)} 人に安否確認：沼津営業所（静岡県東部 震度5強）も入った`);
    Issue.ok(termRows(/安否確認 #1 を開始|対象 \d+ 人/, 1100, 10), '4 拠点');
    await readHold(4200);
    Issue.hide();
  });

  /* 3 — the admin page (mistake 2: sub-departments), the app, a changed answer (mistake 3) */
  scene('tally', async () => {
    Caption.step(3);
    skip('21:07');
    await Code.panel(false);
    await Code.openFile('server/src/main/resources/admin.html', { top: 60 });
    Caption.set('管理画面（総務部）：WebSocket につないで、届いた集計で表を描き直す');
    await hoverLine('const ws = new WebSocket(', { ax: 0.4, hold: 1500 });
    await hoverLine('ws.onmessage = (e) => render(JSON.parse(e.data));', { ax: 0.4, hold: 1300 });
    await hoverLine('const over = c.answered > c.targets', { ax: 0.45, hold: 1100 });
    await collapse('server');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0 + '/admin');
    await admin('adm1', { reload: false });
    Caption.issue('上の部署が 0', '管理画面：営業所や課には人がいるのに、本社・営業本部などの上の部署が 0 人（全体も 0）');
    Issue.show(inApp('#rows tr.d0, #rows tr.d1'), '上の部署が 0');
    await wait(4200);
    Issue.hide();
    await hoverUi(el('#rows tr[data-dept="shizuoka-d"]'), { ax: 0.3, hold: 1600 });
    await hoverUi(el('#k-targets'), { ax: 0.5, hold: 1400 });
    await toCode();
    await Code.panel(true, { tall: true });
    await stopServer();
    await Code.panel(false);
    await Code.openFile(TALLY);
    Caption.set('原因：部署の人数を、その部署に直接いる人だけで数えていた。下の部署の人も含めて数える');
    await retypeBlock('val members = targets.filter { it.departmentId == d.id }', 1, F.typed.rollup.ok, { kps: 30 });
    await Code.save();
    check(TALLY, F.want[TALLY + '@3'], 'rollup');
    skip('21:14');
    replaced(TALLY_TEST, F.later[TALLY_TEST + '@3']);
    await Code.openFile(TALLY_TEST, { top: 36 });
    Caption.set('テストも追加：上の部署には、下の部署の人も入る');
    await hoverLine('fun `上の部署には下の部署の人も入る`()', { ax: 0.4, hold: 1200 });
    skip('21:15');
    await Code.panel(true, { tall: true });
    await Term.run('.\\gradlew.bat :shared:jvmTest', slow('test3', 1800), { gap: 30 });
    Issue.ok(termRows(/PASSED|BUILD SUCCESSFUL/, 1100, 16), '合格');
    await readHold(2600);
    Issue.hide();
    skip('21:16');
    await startServer('srv2');
    skip('21:17');
    await jma('jma2');
    TT.print('server', Out('log2'));
    await Code.panel(false);
    await Win.switchTo('browser');
    await admin('adm2');
    Caption.fixed('全体 34 人：本社 → 本部 → 部 → 営業所・課の木で、下の部署の人も数える');
    Issue.ok(inApp('#rows tr.d0, .kpis'), '34 人');
    await readHold(3200);
    Issue.hide();
    const cell = (d) => el('#rows tr[data-dept="' + d + '"] td:nth-child(2)').textContent;
    Caption.set('営業本部 ' + cell('eigyo') + ' 人（沼津 ' + cell('numazu-d') + '・静岡 ' + cell('shizuoka-d') + '・浜松 ' + cell('hamamatsu-d') + '）、製造本部 ' + cell('seizo') + ' 人（伊那工場と 2 つの課）');
    Issue.ok(inApp('#rows tr[data-dept="eigyo"], #rows tr[data-dept="hamamatsu-d"]'), '下の部署から');
    await wait(3200);
    Issue.hide();
    Issue.ok(inApp('#rows tr[data-dept="seizo"], #rows tr[data-dept="hinshitsu"]'), '下の部署から');
    await wait(2800);
    Issue.hide();
    await hoverUi(el('#rows tr[data-dept="eigyo"]'), { ax: 0.3, hold: 1600 });
    await hoverUi(el('#remind'), { ax: 0.2, hold: 1600 });

    // the employee app (E1023, 静岡支店): the screens rendered by Compose from the real code
    await toCode();
    await Code.openFile(CA + 'App.kt', { top: 140 });
    Caption.set('社員のアプリ：Compose Multiplatform の共通の UI（無事・軽傷・重傷、出社、コメント）');
    await hoverLine('ConditionOption(Condition.SAFE, "けがはありません"', { ax: 0.45, hold: 1300 });
    await hoverLine('FilterChip(selected = canWork == true', { ax: 0.45, hold: 1000 });
    await Code.openFile(CA + 'AnpiApi.kt', { top: 12 });
    Caption.set('サーバーとは Ktor のクライアントで（同じデータの型を shared から使う）');
    await hoverLine('suspend fun answer(checkId: Int, req: AnswerRequest): CheckView =', { ax: 0.45, hold: 1300 });
    await Code.openFile('composeApp/src/desktopTest/kotlin/com/example/anpi/app/ScreenTour.kt', { top: 40 });
    Caption.set('画面の確認：Compose のテスト実行で本物のコードを描き、タップ・入力しながら 1 枚ずつ PNG に（社員 E1023）');
    await hoverLine('runDesktopComposeUiTest(width = 824, height = 1718) {', { ax: 0.45, hold: 1500 });
    await hoverLine('click("回答する"); shot("form")', { ax: 0.4, hold: 1100 });
    await collapse('composeApp');
    skip('21:19');
    await Win.switchTo('code', { state: 'dock-left' });
    Win.open('emu');
    Win.front('emu');
    phoneOn = true;
    await Phone.show('home');
    Caption.set('社員のアプリ（Compose Multiplatform）：静岡支店の社員 E1023 に「静岡県中部で震度6弱」の安否確認');
    await wait(3400);
    await hover(Phone.find('回答する'), 1200);
    await tap('回答する', 'form', { after: 900 });
    Caption.set('無事・軽傷・重傷、出社できるか、コメント。あとから何度でも変更できる');
    await wait(1800);
    await tap(/^無事/, null);
    await tap('出社できる', null);
    await tap(/コメント/, 'form-filled', { after: 2200 });
    Caption.set('コメント：「自宅も家族も無事です。明日は通常どおり出社します」');
    await wait(1600);
    await tap('送信', 'done', { after: 1400 });
    TT.print('server', Out('log3'));
    Caption.set('回答はサーバーへ（Ktor のクライアント）。管理画面の集計は WebSocket ですぐ変わる');
    await wait(3200);
    await Win.switchTo('browser');
    await admin('adm3');
    Issue.ok(inApp('#rows tr[data-dept="shizuoka-d"]'), '回答 1');
    await wait(1200);
    await readHold(3000);
    Issue.hide();
    skip('21:22');
    TT.print('server', Out('log4'));
    await admin('adm4');
    Caption.set(`ほかの社員の回答（開発用のスクリプトから同じ API へ・架空）：回答 ${el('#k-answered').textContent} 人`);
    await hoverUi(el('#rows tr[data-dept="shizuoka-d"]'), { ax: 0.3, hold: 2000 });
    await hoverUi(el('.kpis'), { ax: 0.3, hold: 2200 });

    // E1023 changes the answer (mistake 3 shows on the admin page)
    skip('21:26');
    Win.front('emu');
    await Phone.show('home-answered');
    Caption.set('E1023 が回答を変更：片付けで手を切ったので「軽傷・出社できない」に');
    await wait(2600);
    await tap('回答を変更する', 'change', { after: 1600 });
    Caption.set('前の回答（無事・出社できる）が入った状態から、変えるところだけ選び直す');
    await wait(2200);
    await tap(/^軽傷/, null);
    await tap('出社できない', null);
    await tap(/コメント/, 'change-filled', { after: 2200 });
    await tap('送信', 'done-changed', { after: 1600 });
    Caption.set('回答しました：軽傷・出社できない（コメントつき）');
    await wait(2400);
    TT.print('server', Out('log5'));
    await Win.switchTo('browser');
    await admin('adm5');
    Caption.issue('二重に数えた', `静岡支店が 回答 ${el('#rows tr[data-dept="shizuoka-d"] td:nth-child(3)').textContent} / 対象 8：変更した人を、前の回答と合わせて 2 回数えていた`);
    Issue.show(inApp('#rows tr[data-dept="shizuoka-d"]'), '9 / 8');
    await wait(4200);
    Issue.hide();

    await toCode();
    await Code.panel(true, { tall: true });
    await stopServer();
    await Code.panel(false);
    skip('21:31');
    replaced(TALLY_TEST, F.later[TALLY_TEST + '@4']);
    await Code.openFile(TALLY_TEST, { top: 44 });
    Caption.set('テスト：回答を変えても、1 人は 1 件（最新の回答）として数える');
    await hoverLine('fun `回答を変えても1人は1件として数える`()', { ax: 0.4, hold: 1200 });
    skip('21:33');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('.\\gradlew.bat :shared:jvmTest', slow('test4', 2000), { gap: 30 });
    Caption.issue('2 件と数えた', `テストも失敗：${(plain('test4').match(/expected:<\d+> but was:<\d+>/) || ['?'])[0]}（1 人の回答を 2 件と数えた）`);
    Issue.show(termRows(/There were failing tests|BUILD FAILED/, 1100, 12), '2 件');
    await wait(3200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(TALLY);
    Caption.set('直す：社員ごとに最新の回答だけを残してから数える');
    await typeAfterLine('fun of(org: Organization, targets: List<Employee>, answers: List<Answer>): List<TallyRow> {', F.typed.latest, { kps: 30 });
    await retypeBlock('val mine = answers.filter { a -> members.any { it.id == a.employeeId } }', 1, F.typed.mine.ok, { kps: 30 });
    await Code.save();
    check(TALLY, F.want[TALLY], 'latest');
    skip('21:38');
    await Code.panel(true, { tall: true });
    await Term.run('.\\gradlew.bat :shared:jvmTest', slow('test5', 1800), { gap: 30 });
    Issue.ok(termRows(/PASSED|BUILD SUCCESSFUL/, 1100, 16), '合格');
    await readHold(2800);
    Issue.hide();
    skip('21:39');
    await startServer('srv3');
    skip('21:40');
    await jma('jma3');
    TT.print('server', [...Out('log6'), ...Out('log7')]);
    Caption.set('最新のコードで、同じ操作（アプリの回答と変更・ほかの社員の回答）をもう一度');
    await wait(1800);
    await Code.panel(false);
    await Win.switchTo('browser');
    skip('21:42');
    await admin('adm6');
    Caption.fixed(`静岡支店は 8 / 8、全体の回答は ${el('#k-answered').textContent} 人：変更した人も 1 件（最新の「軽傷」）`);
    Issue.ok(inApp('#rows tr[data-dept="shizuoka-d"], .kpis'), '1 人 1 件');
    await readHold(3800);
    Issue.hide();
    await hoverUi(el('#k-minor'), { ax: 0.5, hold: 1600 });
    await hoverUi(el('#k-serious'), { ax: 0.5, hold: 1600 });
  });

  /* 4 — reminders to those who have not answered */
  scene('remind', async () => {
    Caption.step(4);
    skip('21:44');
    await toCode();
    await Code.openFile(SH + 'Reminder.kt', { top: 0 });
    Caption.set('再通知：まだ回答していない人に、開始から 30 分ごと・3 回まで（共通のロジック）');
    await hoverLine('fun next(startedAt: Long, sent: Int): Long? =', { ax: 0.4, hold: 1200 });
    await Code.openFile(SV + 'SafetyService.kt', { top: 74 });
    Caption.set('サーバーは 1 秒ごとに再通知の時刻を確かめ、まだ回答していない人だけに送る');
    await wait(1800);
    await hoverLine('fun remindIfDue() {', { ax: 0.35, hold: 1000 });
    await hoverLine('val pending = c.targets.filter { e -> answers.none { it.employeeId == e.id } }', { ax: 0.5, hold: 1200 });
    skip('22:10');
    await Code.panel(true, { tall: true });
    await TT.pick('server');
    TT.print('server', Out('log8'));
    Caption.set(`開始から 30 分（22:10）：未回答の ${num('log8', /未回答の (\d+) 人/)} 人に再通知（送信は開発中はログだけ）`);
    Issue.ok(termRows(/再通知 1 回目/, 1100, 12), '再通知 1 回目');
    await readHold(2600);
    Issue.hide();
    await Code.panel(false);
    await Win.switchTo('browser');
    await admin('adm7');
    Caption.set('管理画面にも再通知の回数と次の時刻（WebSocket で届いた集計から）');
    await hoverUi(el('#remind'), { ax: 0.2, hold: 2600 });
    await hoverUi(el('#k-pending'), { ax: 0.5, hold: 1600 });
    skip('22:14');
    TT.print('server', Out('log9'));
    skip('22:40');
    TT.print('server', Out('log10'));
    if (R.log10.html.length) {
      await toCode();
      await Code.panel(true, { tall: true });
      await TT.pick('server');
      Caption.set('22:40：2 回目の再通知（まだ回答していない人だけに）');
      Issue.ok(termRows(/再通知 2 回目/, 1100, 10), '再通知 2 回目');
      await readHold(3000);
      Issue.hide();
      await Code.panel(false);
      await Win.switchTo('browser');
    }
    await admin('adm8');
    Caption.set(`再通知のあとも回答が届き、22:40 に 2 回目（未回答 ${el('#k-pending').textContent} 人）。3 回目で終わり`);
    Issue.ok(inApp('#remind, .kpis'), '2 回目');
    await readHold(3800);
    Issue.hide();
    await hoverUi(el('#rows tr[data-dept="ina-d"]'), { ax: 0.3, hold: 1800 });
    Caption.set('まだ回答していない人は、部署ごとの回答率でも分かる（総務部が電話で確認する先）');
    await hoverUi(el('#rows tr[data-dept="numazu-d"]'), { ax: 0.3, hold: 2600 });
  });

  /* 5 — all tests, the last tally */
  scene('final', async () => {
    Caption.allDone();
    skip('22:46');
    await toCode();
    await Code.panel(true, { tall: true });
    await stopServer();
    await TT.pick('powershell');
    await Term.run('.\\gradlew.bat :shared:jvmTest :server:test', slow('testAll', 2200), { gap: 30 });
    Caption.set('最後のテスト：共通のロジックは変更なし（UP-TO-DATE：21:38 に 4 件合格のまま）、サーバーのテストも合格');
    Issue.ok(termRows(/jvmTest UP-TO-DATE|PASSED|BUILD SUCCESSFUL/, 1100, 16), '合格');
    await readHold(4400);
    Issue.hide();
    await Win.switchTo('browser');
    Caption.set('最後の集計：34 人中の回答・けがの人・出社できる人が、部署の木（下の部署を含む）で');
    await hoverUi(el('#rows tr.d0'), { ax: 0.3, hold: 2200 });
    await hoverUi(el('#rows tr[data-dept="ina-d"]'), { ax: 0.3, hold: 1800 });
    await toCode();
    await Phone.show('done-changed');
    Caption.set('アプリの最後の画面：E1023 の回答は「軽傷・出社できない」（集計にはこの 1 件だけ）');
    await wait(3600);
    await Code.panel(false);
    await Code.openFile('README.md', { top: 0 });
    Caption.set('地震の情報は気象庁のサンプル電文（出典：気象庁・公共データ利用規約 第1.0版）。会社・社員は架空');
    await hoverLine('のサンプル電文の出典', { ax: 0.4, hold: 2200 });
    Caption.set('地震情報で自動で始め、回答は部署の木で集計し、まだの人には再通知。回答を変えても 1 人 1 件');
    await wait(9000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 200;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (/\.kts?$/.test(p)) Code.files[p].indent = '    ';
      if (Code.files[XML]) Code.files[XML].lang = 'xml';
      Explorer.compact();
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      Phone = window.Mobile.Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, touch: true });
      await Phone.preload(Object.keys(APP.pages));
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
