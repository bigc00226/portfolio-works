/*
 * Timeline: a BtoB order-data import batch (self-developed, fictional data) — the core of it, ~7.8 minutes:
 *   the requirements and the tables → the Spring Batch job (receive → check each line and register, 100 lines per
 *   commit → acknowledgement file and error report), JUnit 6 + spring-batch-test, the first import (CSV, UTF-8) and the
 *   admin screens → the fixed-length file in Shift_JIS (mistake 1: FixedLengthTokenizer counts characters, the
 *   partner's layout counts bytes → every line too short; fixed with a tokenizer that cuts bytes; mistake 2: read as
 *   Shift_JIS, ① became "?" and shifted the quantity 12 → 120, ～ became U+301C; fixed with MS932) → a run that stops
 *   (December's business calendar not registered yet) and is run again (mistake 3: the time in the job parameters made
 *   every run a new job instance → the run started again from line 1 and registered 198 lines twice; fixed by
 *   identifying the job by the file's SHA-256, a unique key and duplicate rows as error rows) → a new database and
 *   the three files again: the restart goes on from line 201, the same file again is refused, the admin screens, the
 *   acknowledgement file, all tests.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the admin app (js/site-snapshot.js) — tools/snapshots/sys-edi-batch/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out, Explorer } = window.Tk;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const J = 'src/main/java/com/example/edi/';
  const T = 'src/test/java/com/example/edi/';
  const READERS = J + 'batch/PartnerReaders.java', COMMAND = J + 'ImportCommand.java', CONFIG = J + 'batch/ImportJobConfig.java';
  const LISTENER = J + 'batch/ErrorRowListener.java', TOKENIZER = J + 'batch/ByteFixedLengthTokenizer.java';
  const LAYOUT_TEST = T + 'batch/T0027LayoutTest.java', RESTART_TEST = T + 'RestartTest.java';
  const V3 = 'src/main/resources/db/migration/V3__order_line_unique.sql';
  const URL0 = 'localhost:4720';
  const JAR = 'java -jar target\\edi-batch.jar ';

  /* ------------------------------------------------ Japanese typed through the IME (comments in the fixes) */
  const JA = {
    'ただし相手の': { r: 'tadashiaiteno', segs: ['ただし', '相手の'] },
    'のシステムが書くのは': { r: 'noshisutemugakakunoha', segs: ['の', 'システムが', '書くのは'] },
    '（': { r: '(', segs: ['（'] },
    '）。丸数字や': { r: ').marusuujiya', segs: ['）', '。', '丸数字や'] },
    '～': { r: '~', segs: ['～'] },
    'の読み方が': { r: 'noyomikataga', segs: ['の', '読み方が'] },
    'と違う': { r: 'tochigau', segs: ['と', '違う'] },
    '同じ内容のファイル＝同じジョブ（失敗していたら、その続きから）': { r: 'onajinaiyounofairu=onajijobu(shippaishiteitara,sonotsuzukikara)', segs: ['同じ', '内容の', 'ファイル', '＝', '同じ', 'ジョブ', '（', '失敗して', 'いたら', '、', 'その', '続きから', '）'] },
    'ファイル名は見分けるのに使わない': { r: 'fairumeihamiwakerunonitsukawanai', segs: ['ファイル名は', '見分けるのに', '使わない'] },
    '取込済みのファイルです（重複）：': { r: 'torikomizuminofairudesu(chouhuku):', segs: ['取込済みの', 'ファイルです', '（', '重複', '）', '：'] },
    '何もしない': { r: 'nanimoshinai', segs: ['何もしない'] },
    '同じ取引先の同じ発注番号・行番号は': { r: 'onajitorihikisakinoonajihacchuubangou/gyoubangouha', segs: ['同じ', '取引先の', '同じ', '発注番号', '・', '行番号は'] },
    '行だけ（再実行や、同じ発注の送り直しで二重に登録しない）': { r: 'gyoudake(saijikkouya,onajihacchuunookurinaoshidenijuunitourokushinai)', segs: ['行だけ', '（', '再実行や', '、', '同じ', '発注の', '送り直しで', '二重に', '登録しない', '）'] },
  };
  const javaScript = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  /** the terminal lines whose text matches re (from the first to the last of the last `last` lines) */
  const termRows = (re, w = 1100, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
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
  /** the block of n lines from the one containing `needle`, selected, then typed over (the fix) */
  async function retypeBlock(needle, n, lines, o = {}) {
    const p = Code.find(needle);
    if (!p) throw new Error('not found: ' + needle);
    await Code.scrollTo(Math.max(0, p.line - 3), 500); // room below for the new lines
    await Code.selectLines(p.line, p.line + n - 1);
    await Code.type(javaScript(lines), { kps: o.kps || 42 });
  }
  /** a line deleted (Ctrl+Shift+K, VS Code's "delete line") */
  async function deleteLine(needle) {
    const p = Code.find(needle);
    await Code.reveal(p.line, 400);
    await Code.clickAt(p.line, 8);
    await Keycap.show(['Ctrl', 'Shift', 'K'], 600);
    Code.files[Code.active].lines.splice(p.line, 1);
    Code.files[Code.active].dirty = true;
    Code.setCaret(p.line, 0);
    Code.renderTabs();
    await wait(300);
  }
  /** import lines added by the Java extension when a class name is completed (they appear at once) */
  function autoImport(lines) {
    const f = Code.files[Code.active];
    for (const l of lines) {
      if (f.lines.includes(l)) continue;
      const pkgOf = (s) => s.replace(/^import (static )?/, '');
      const imports = f.lines.map((x, i) => [x, i]).filter(([x]) => /^import /.test(x));
      // in the group of the same top package, in order (as "Organize Imports" keeps them)
      const top = pkgOf(l).split('.')[0];
      const group = imports.filter(([x]) => pkgOf(x).split('.')[0] === top);
      const after = group.filter(([x]) => pkgOf(x).localeCompare(pkgOf(l)) < 0).pop();
      const at = after ? after[1] + 1 : group.length ? group[0][1] : imports[imports.length - 1][1] + 1;
      f.lines.splice(at, 0, l);
    }
    f.dirty = true;
    Code.renderTabs();
    Code.render();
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
  const check = (p, want, tag) => { if (Code.text(p) !== want) { console.warn('[demo] ' + p + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  /** a command that runs for a while: typed, a pause (the real run took that long), then its real output */
  const slow = (key, ms) => [ms, ...Out(key)];
  /** the app's page in the tab: navigated to (the captured page loaded) */
  async function go(key, url, o = {}) {
    Browser.nav('app', { url, title: App.title(key), page: 'app', fav: 'app' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** a link of the page clicked, then the page it opens */
  async function follow(sel, key, url, o = {}) {
    await clickUi(el(sel), { kind: 'hand', after: 80 });
    await go(key, url, o);
  }
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const num = (key, re) => (plain(key).match(re) || [])[1] || '?';
  /** a java command of the batch (typed), its real output after the time the run took */
  const batch = (args, key, ms = 1800) => Term.run(JAR + args, slow(key, ms), { gap: 45 });

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the requirements and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：取引先からの発注データの取込バッチ（Spring Boot ＋ Spring Batch）。会社・取引先・商品はすべて架空');
    await hoverLine('Spring Boot 4.2 / Spring Batch 6.1', { ax: 0.35, hold: 1300 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('取引先ごとに形式が違う：みほんマートは CSV（UTF-8）、サンプルホームセンターは固定長 128 バイト（Shift_JIS）');
    await hoverLine('| T0012 みほんマート', { hold: 1100 });
    await hoverLine('| T0027 サンプルホームセンター', { hold: 1300 });
    await hoverLine('| 品名 | 73 | 30 |', { hold: 900 });
    Caption.set('1 行ずつ確かめる：JAN のチェックデジット・取引先品番 → 自社品番・納品日に間に合うか（営業日で数える）');
    await hoverLine('1. JAN コードのチェックデジット', { hold: 1000 });
    await hoverLine('3. 納品日に間に合うこと', { hold: 1100 });
    Caption.set('エラーの行は記録して、ほかは取り込む。同じファイルは二重に取り込まない。止まったら続きから');
    await hoverLine('- **同じファイルを二重に取り込まない**', { hold: 1200 });
    await hoverLine('- ジョブが途中で止まったら', { hold: 1300 });

    await Code.openFile('src/main/resources/db/migration/V1__init.sql', { top: 0 });
    Caption.set('テーブル：取引先・商品・品番の変換表・営業日カレンダー、受信したファイル（SHA-256）・受注明細・エラー行');
    await hoverLine('CREATE TABLE item_map (', { hold: 900 });
    await hoverLine('CREATE TABLE business_calendar (', { hold: 900 });
    await Code.scrollTo(30, 700);
    await hoverLine('sha256        char(64)    NOT NULL UNIQUE', { ax: 0.45, hold: 1100 });
    await hoverLine('CREATE TABLE order_lines (', { hold: 900 });
    await Code.openFile('src/main/resources/db/migration/V2__master.sql', { top: 0 });
    Caption.set('開発用のマスタ（架空）：JAN は GS1 が例示用に取っている 952 から。営業日カレンダーは 11 月分だけ');
    await hoverLine("('K-1001', '9520010100114'", { ax: 0.45, hold: 1100 });
    await Code.scrollTo(30, 700);
    await hoverLine('-- 営業日カレンダー：2026 年 11 月', { ax: 0.45, hold: 1500 });

    skip('07:04');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { noPrompt: true, gap: 80 });
    TT.serving(true);
    Explorer.addDir('data');
    Caption.set('開発用の PostgreSQL は PGlite（WebAssembly）を pglite-server で起動。Java からは JDBC で接続');
    await readHold(2200);
  });

  /* 2 — the Spring Batch job, the tests, the first import (CSV), the admin screens */
  scene('csv', async () => {
    Caption.step(2);
    skip('07:06');
    await Code.panel(false);
    await collapse('docs');
    await Code.openFile(CONFIG, { top: 30 });
    Caption.set('ジョブ：受信の記録 → 1 行ずつ確かめて登録（100 行ごとにコミット）→ 受注確認とエラー行のレポート');
    await hoverLine('.start(receiveStep).on("DUPLICATE")', { ax: 0.4, hold: 1300 });
    await hoverLine('.next(outputStep)', { ax: 0.3, hold: 900 });
    await hoverLine('.<RawOrderLine, OrderLine>chunk(100)', { ax: 0.4, hold: 1200 });
    Caption.set('エラーの行は飛ばしてエラー行に記録し、ほかは取り込む。20 行を超えたらファイルがおかしいとみなして止める');
    await hoverLine('.skip(FlatFileParseException.class', { ax: 0.45, hold: 1300 });
    await hoverLine('.skipLimit(20)', { ax: 0.3, hold: 1000 });
    await Code.openFile(J + 'batch/OrderLineProcessor.java', { top: 32 });
    Caption.set('1 行ずつの確認：JAN のチェックデジット → 取引先品番を自社品番に → 納品日に間に合うか（営業日）');
    await hoverLine('if (!JanCode.isValid(r.jan())) {', { ax: 0.4, hold: 1000 });
    await hoverLine('String itemCode = itemMap.get(r.partnerItemCode());', { ax: 0.45, hold: 900 });
    await hoverLine('LocalDate shipDate = calendar.minus(r.deliveryDate(), partner.transitDays());', { ax: 0.5, hold: 1300 });
    await hoverLine('if (shipDate.isBefore(earliest)) {', { ax: 0.4, hold: 900 });
    await Code.openFile(READERS, { top: 22 });
    Caption.set('読み方は取引先ごと：みほんマートは CSV（UTF-8・1 行目は見出し・日付は yyyy/MM/dd）');
    await hoverLine('public static FlatFileItemReader<RawOrderLine> t0012(Resource file) {', { ax: 0.45, hold: 1100 });
    await hoverLine('.linesToSkip(1)', { ax: 0.35, hold: 900 });
    await Code.openFile('inbox/T0012/ORD20261105-0640.csv', { top: 0 });
    await hoverLine('MM2611050001,2,', { ax: 0.5, hold: 1300 });
    await collapse('inbox');

    skip('07:12');
    await Code.panel(true, { tall: true });
    await TT.add('powershell');
    await Term.run('.\\mvnw.cmd test', slow('test0', 2400), { gap: 22 });
    Explorer.addDir('target');
    Caption.set(`JUnit 6 と spring-batch-test：テスト用の PGlite をメモリ上に起動し、本物の SQL で確かめる（${num('test0', /Tests run: (\d+), Failures: 0, Errors: 0, Skipped: 0\s*$/m)} 件合格）`);
    Issue.ok(termRows(/Tests run: \d+, Failures|BUILD SUCCESS/, 1100, 12), '合格');
    await readHold(2600);
    Issue.hide();

    skip('07:15');
    await Term.run('.\\mvnw.cmd -q package -DskipTests', slow('pkg0', 1600), { gap: 40 });
    skip('07:16');
    await batch('import inbox\\T0012\\ORD20261105-0640.csv', 'imp1', 1600);
    Explorer.addDir('outbox');
    Explorer.addDir('report');
    Caption.set('みほんマートの 6:40 便：120 行を読んで 116 行を登録、エラー行 4 行（JAN・品番・納品日 ×2）');
    Issue.show(termRows(/エラー行 \d+行目/, 1100, 30), 'エラー行');
    await wait(2600);
    Issue.hide();
    Issue.ok(termRows(/取込完了/, 1100, 30), '取込完了');
    await readHold(2200);
    Issue.hide();
    await Code.panel(false);
    Explorer.addFile('outbox/T0012/ACK_ORD20261105-0640.csv', R.files['outbox/T0012/ACK_ORD20261105-0640.csv'].replace(/\r\n/g, '\n').replace(/\n$/, ''), { crlf: true });
    await Code.openFile('outbox/T0012/ACK_ORD20261105-0640.csv', { top: 10 });
    Caption.set('取引先に返す受注確認（CSV）：明細ごとに 受付 00 と出荷予定日、エラーの行はコードと理由');
    await hoverLine(',E01,', { ax: 0.4, hold: 1500 });
    await collapse('outbox');
    await Code.panel(true, { tall: true });

    skip('07:18');
    await TT.add('admin');
    await Term.run('.\\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=admin"', slow('adm0', 2200), { noPrompt: true, gap: 30 });
    TT.serving(true);
    Caption.set('管理画面（Spring MVC ＋ Thymeleaf）も同じアプリ。ジョブの実行記録（Spring Batch のテーブル）を表示する');
    await wait(1400);
    await Code.panel(false);
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('exec1', URL0 + '/', { ms: 700 });
    await hoverUi(el('table.runs tbody tr'), { ax: 0.4, hold: 1400 });
    await follow('table.runs tbody tr a', 'file1', URL0 + '/files/1');
    Caption.set('ファイルごとのエラー行：取引先への受注確認にも、受付（00）かエラーのコードを返す');
    Issue.show(inApp('table.errors tbody tr'), 'エラー行 4 行');
    await wait(3200);
    Issue.hide();
  });

  /* 3 — the fixed-length file (mistake 1: characters vs bytes; mistake 2: Shift_JIS vs MS932) */
  scene('fixed', async () => {
    Caption.step(3);
    skip('07:31');
    await Win.switchTo('code');
    await Code.openFile('docs/requirements.md', { top: 12 });
    Caption.set('サンプルホームセンターは固定長 128 バイト。仕様書の桁位置は「バイト」で、全角は 2 バイト');
    await hoverLine('| 納品先名 | 32 | 20 | 全角（右は空白）', { hold: 1300 });
    await hoverLine('| 数量 | 103 | 5 | 前ゼロ |', { hold: 1000 });
    await collapse('docs');
    await Code.openFile('inbox/T0027/JUC1105A.DAT', { top: 0 });
    await hoverLine('ステンレス保存容器 角型①', { ax: 0.55, hold: 1300 });
    await collapse('inbox');
    await Code.openFile(READERS, { top: 40 });
    Caption.set('最初の版：Spring Batch の FixedLengthTokenizer に、仕様書の桁位置をそのまま設定');
    await hoverLine('FixedLengthTokenizer tokenizer = new FixedLengthTokenizer();', { ax: 0.45, hold: 1100 });
    await hoverLine('tokenizer.setColumns(T0027_RANGES); // 仕様書の桁位置', { ax: 0.45, hold: 1100 });

    skip('07:34');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await batch('import inbox\\T0027\\JUC1105A.DAT', 'imp2', 1700);
    Caption.issue('全部の行が形式エラー', 'Line is shorter than max range 128：全角のある行は 128 文字より短い（文字数で数えていた）');
    Issue.show(termRows(/IncorrectLineLengthException|Skip limit/, 1100, 60), '文字数で数えていた');
    await wait(4200);
    Issue.hide();

    // the fix: a tokenizer that cuts bytes
    skip('07:40');
    await Code.panel(false);
    Code.addFile(TOKENIZER, F.added[TOKENIZER], { indent: '    ' });
    Code.mark(TOKENIZER, 'U');
    await Code.openFile(TOKENIZER, { top: 0 });
    Caption.set('直す：バイトで切り分ける LineTokenizer。行をその文字コードでバイトにして、仕様書の位置で切る');
    await hoverLine('byte[] bytes = line.getBytes(charset); // 全角は 2 バイト', { ax: 0.45, hold: 1400 });
    await hoverLine('values[i] = from < to ? new String(bytes, from, to - from, charset) : "";', { ax: 0.5, hold: 1200 });
    await Code.openFile(READERS);
    await retypeBlock('FixedLengthTokenizer tokenizer = new FixedLengthTokenizer();', F.typed.t0027.bad.length, F.typed.t0027.ok, { kps: 44 });
    await deleteLine('import org.springframework.batch.infrastructure.item.file.transform.FixedLengthTokenizer;');
    await Code.save();
    check(READERS, F.want[READERS + '@1'], 'bytes');

    skip('07:50');
    await collapse(J + 'batch');
    Code.addFile(LAYOUT_TEST, F.added[LAYOUT_TEST], { indent: '    ' });
    Code.mark(LAYOUT_TEST, 'U');
    await Code.openFile(LAYOUT_TEST, { top: 16 });
    Caption.set('テスト：仕様書に付いてきたサンプル 3 行（全角の納品先・品名に ①・品名に ～）を読む');
    await hoverLine('void 全角の項目があっても桁がずれない()', { ax: 0.35, hold: 900 });
    await hoverLine('void 丸数字の品名()', { ax: 0.35, hold: 900 });
    await hoverLine('void 品名の波ダッシュ()', { ax: 0.35, hold: 900 });
    await collapse(T + 'batch');
    skip('07:52');
    await Code.panel(true, { tall: true });
    await Term.run('.\\mvnw.cmd test "-Dtest=T0027LayoutTest"', slow('test1', 2200), { gap: 22 });
    Caption.issue('文字化け', '桁は合ったが、品名の ① が「?@」に化けた：Java の Shift_JIS は ① を知らない（Windows の拡張文字）');
    Issue.show(termRows(/角型①> but was: <.*角型\?@>/, 1100, 50), '① → ?@');
    await wait(4200);
    Issue.hide();
    Caption.set('「～」も別の文字に：Shift_JIS の表では U+301C（波ダッシュ）、Windows で打つ「～」は U+FF5E');
    Issue.show(termRows(/300～500ml> but was: <.*300〜500ml>/, 1100, 50), '～ が 〜 に');
    await wait(3800);
    Issue.hide();

    await Code.panel(false);
    await Code.openFile(READERS);
    Caption.set('直す：相手の Windows のシステムが書くのは MS932（Windows-31J）。その表で読む');
    await retypeBlock('static final Charset T0027_CHARSET = Charset.forName("Shift_JIS");', 1, F.typed.charset.ok, { kps: 40 });
    await Code.save();
    check(READERS, F.want[READERS], 'charset');
    skip('07:58');
    await Code.panel(true, { tall: true });
    await Term.run('.\\mvnw.cmd test "-Dtest=T0027LayoutTest"', slow('test2', 2000), { gap: 22 });
    Caption.fixed('3 件とも合格：全角・丸数字・～ のある行も、仕様書どおりの桁と文字で読める');
    Issue.ok(termRows(/Tests run: 3, Failures: 0|BUILD SUCCESS/, 1100, 14), '合格');
    await readHold(2400);
    Issue.hide();
    await collapse('src/test');
    skip('08:00');
    await Term.run('.\\mvnw.cmd -q package -DskipTests', slow('pkg2', 1400), { gap: 40 });
    skip('08:01');
    await batch('import inbox\\T0027\\JUC1105A.DAT', 'imp3', 1500);
    Caption.fixed('固定長も取り込めた：60 行を読んで 58 行を登録、エラー行 2 行（品番・納品日）');
    Issue.ok(termRows(/取込完了|エラー行 \d+行目/, 1100, 24), '取込完了');
    await readHold(2800);
    Issue.hide();
  });

  /* 4 — the run that stops, and the run again (mistake 3: the second run registers the lines twice) */
  scene('restart', async () => {
    Caption.step(4);
    skip('08:20');
    await Code.panel(false);
    await Code.openFile('inbox/T0012/ORD20261105-0800.csv', { top: 222 });
    Caption.set('みほんマートの 8:00 便は 260 行。年末の先行発注で、229 行目からは 12 月の納品日');
    await hoverLine('2026/12/04', { ax: 0.6, hold: 1300 });
    await collapse('inbox');
    skip('08:21');
    await Code.panel(true, { tall: true });
    await batch('import inbox\\T0012\\ORD20261105-0800.csv', 'imp4', 1700);
    Caption.set('12 月の営業日カレンダーがまだ未登録なので、設計どおり止まる（200 行目まではコミット済み）');
    Issue.show(termRows(/NotRegisteredException|取込失敗/, 1100, 50), '12 月が未登録');
    await wait(3600);
    Issue.hide();
    skip('08:23');
    await batch('calendar 2026-12', 'cal1', 1300);
    Caption.set('12 月のカレンダーを登録（土日と年末の休業日は休み）して、同じファイルをもう一度');
    await wait(1600);
    skip('08:24');
    await batch('import inbox\\T0012\\ORD20261105-0800.csv', 'imp5', 1600);
    Caption.set(`完了……ただし ${num('imp5', /読込 (\d+) 行/)} 行を読んでいる：止まったところからではなく、1 行目から読み直した`);
    Issue.show(termRows(/取込完了/, 1100, 20), `読込 ${num('imp5', /読込 (\d+) 行/)} 行`);
    await wait(3000);
    Issue.hide();

    await Code.panel(false);
    await Win.switchTo('browser');
    await follow('.top nav a', 'exec2', URL0 + '/');
    Caption.set('実行履歴：8:00 便は 1 回目が失敗（12 月のカレンダーが未登録）、2 回目は完了');
    await hoverUi(el('table.runs tbody tr:nth-child(2) .why'), { ax: 0.3, hold: 1800 });
    await hoverUi(el('table.runs tbody tr'), { ax: 0.4, hold: 1000 });
    await follow('table.runs tbody tr a', 'file2', URL0 + '/files/3');
    const lines = el('.facts .big b').textContent;
    Caption.issue('二重の登録', `受注明細が ${lines} 行（258 行のはず）：1 回目にコミット済みだった 198 行をもう一度登録した`);
    Issue.show(inApp('.facts div:nth-child(4)'), '重複');
    await wait(3600);
    Issue.hide();
    Caption.set('2 回目の実行は、1 回目とは別のジョブ（JobInstance）として、最初から取り込んでいた');
    Issue.show(inApp('table.runs.small tbody tr'), '別のジョブとして最初から');
    await wait(3000);
    Issue.hide();
    await follow('.facts .big a', 'orders2', URL0 + '/files/3/orders');
    Issue.show(inApp('table.orders tbody tr:nth-child(-n+6)', 2), '重複 ×2');
    await wait(2600);
    Issue.hide();

    await Win.switchTo('code');
    await Code.openFile(COMMAND, { top: 50 });
    const a = Code.find('JobParameters params = new JobParametersBuilder()').line;
    Caption.set('原因：ジョブのパラメーターに実行時刻を入れていた → 毎回別のジョブ（JobInstance）になり、再開にならない');
    Issue.show(linesRect(a, a + 4, 1000), '毎回別のジョブ', { below: true });
    await wait(4200);
    Issue.hide();

    skip('08:35');
    await collapse(J + 'batch');
    Code.addFile(RESTART_TEST, F.added[RESTART_TEST], { indent: '    ' });
    Code.mark(RESTART_TEST, 'U');
    await Code.openFile(RESTART_TEST, { top: 40 });
    Caption.set('テスト：12 月の行で止まる → カレンダーを登録 → 同じファイルをもう一度 → 150 行ちょうどのはず');
    await hoverLine('void 失敗した取込をもう一度実行しても二重に登録しない()', { ax: 0.4, hold: 1300 });
    await hoverLine('assertEquals(150,', { ax: 0.4, hold: 1000 });
    skip('08:36');
    await Code.panel(true, { tall: true });
    await Term.run('.\\mvnw.cmd test "-Dtest=RestartTest"', slow('test3', 2300), { gap: 22 });
    Caption.issue('二重の登録', `テストでも ${num('test3', /but was: <(\d+)>/)} 行（150 行のはず）：コミット済みの 100 行をもう一度登録`);
    Issue.show(termRows(/expected: <150> but was/, 1100, 40), `${num('test3', /but was: <(\d+)>/)} 行`);
    await wait(3600);
    Issue.hide();

    // the fix: the file's SHA-256 identifies the job; a unique key; duplicate rows as error rows
    await Code.panel(false);
    await collapse('src/test');
    await Code.openFile(COMMAND);
    Caption.set('直す：ファイルの SHA-256 でジョブを見分ける。失敗したジョブは続きから、完了したファイルは取込済み');
    await retypeBlock('JobParameters params = new JobParametersBuilder()', F.typed.params.bad.length, F.typed.params.ok, { kps: 44 });
    autoImport([F.typed.imports.complete, F.typed.imports.sha]);
    await Code.save();
    check(COMMAND, F.want[COMMAND], 'params');
    await hoverLine('.addString("sha256", sha256)', { ax: 0.5, hold: 1300 });
    await hoverLine('} catch (JobInstanceAlreadyCompleteException e) {', { ax: 0.4, hold: 1000 });

    skip('08:44');
    await Code.expand('src/main/resources/db/migration');
    await Code.newFile(V3);
    await Code.type(K.codeScript(F.added[V3].split('\n'), JA), { kps: 40 });
    await Code.save();
    check(V3, F.added[V3], 'v3');
    Caption.set('念のため DB にも一意キー：同じ取引先の同じ発注番号・行番号は 1 行だけ（重複した行はエラー行 E06 に）');
    await wait(1800);
    skip('08:48');
    Code.files[CONFIG].lines = F.want[CONFIG].split('\n');
    Code.files[LISTENER].lines = F.want[LISTENER].split('\n');
    Code.mark(CONFIG, 'M');
    Code.mark(LISTENER, 'M');
    await Code.openFile(CONFIG, { top: 44 });
    await hoverLine('DuplicateKeyException.class)', { ax: 0.4, hold: 1300 });
    skip('08:51');
    await Code.panel(true, { tall: true });
    await Term.run('.\\mvnw.cmd test "-Dtest=RestartTest"', slow('test4', 2300), { gap: 22 });
    Caption.fixed('合格：もう一度実行すると、止まったところから続きを取り込む（150 行ちょうど）');
    Issue.ok(termRows(/Tests run: 1, Failures: 0|BUILD SUCCESS/, 1100, 14), '合格');
    await readHold(2600);
    Issue.hide();
  });

  /* 5 — a new development database, the three files again, the admin screens, the acknowledgement file, all tests */
  scene('final', async () => {
    Caption.allDone();
    skip('09:04');
    await TT.pick('admin');
    await Keycap.show(['Ctrl', 'C'], 500);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await TT.pick('db');
    await Keycap.show(['Ctrl', 'C'], 500);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await Term.run('Remove-Item -Recurse -Force data, outbox, report', [], { gap: 40 });
    skip('09:05');
    await Term.run('npm run db', slow('db2', 900), { noPrompt: true, gap: 60 });
    TT.serving(true);
    Caption.set('開発用の DB を作り直して、今朝の 3 ファイルを順に取り込み直す（新しいコードで）');
    await TT.pick('powershell');
    skip('09:07');
    await Term.run('.\\mvnw.cmd -q package -DskipTests', slow('pkg4', 1200), { gap: 40 });
    skip('09:08');
    await batch('import inbox\\T0012\\ORD20261105-0640.csv inbox\\T0027\\JUC1105A.DAT inbox\\T0012\\ORD20261105-0800.csv', 'imp6', 2600);
    Caption.set('6:40 便と固定長は完了。8:00 便は 12 月のカレンダーが未登録で止まる（ここまでは同じ）');
    Issue.show(termRows(/取込完了|取込失敗/, 1100, 60), '2 件完了・1 件失敗');
    await wait(3200);
    Issue.hide();
    skip('09:10');
    await batch('calendar 2026-12', 'cal2', 1200);
    Caption.set('12 月のカレンダーを登録して、同じファイルをもう一度（今度は同じジョブの続きになるはず）');
    await wait(1400);
    await batch('import inbox\\T0012\\ORD20261105-0800.csv', 'imp7', 1500);
    Caption.fixed(`続きから再開：受信の記録は済んでいるので飛ばし、201 行目から ${num('imp7', /読込 (\d+) 行/)} 行だけ読んで登録`);
    Issue.ok(termRows(/Step already complete|取込完了/, 1100, 24), '201 行目から');
    await readHold(3400);
    Issue.hide();
    skip('09:11');
    await batch('import inbox\\T0012\\ORD20261105-0800.csv', 'imp8', 1200);
    Caption.fixed('同じファイルをもう一度 → 取込済み（重複）として何もしない');
    Issue.ok(termRows(/取込済みのファイルです/, 1100, 12), '重複');
    await readHold(2600);
    Issue.hide();

    skip('09:12');
    await TT.pick('admin');
    Term.render('<span class="tw2">.\\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=admin"</span><span class="caret"></span>');
    await Keycap.show(['↑'], 450);
    KeyStrip.special('Enter');
    KeyStrip.idleHide(700);
    Term.lines.push(D.esc(Term.prompt) + '<span class="tw2">.\\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=admin"</span>');
    Term.render(null);
    await Term.out([1400, ...Out('adm1')], { gap: 30 });
    TT.serving(true);
    await Code.panel(false);
    await Win.switchTo('browser');
    await follow('.top nav a', 'exec3', URL0 + '/');
    Caption.set('実行履歴：8:00 便は 1 回目が失敗、2 回目は同じジョブの「再開」。読込 60 行・登録 60 行');
    Issue.ok(inApp('table.runs tbody tr:nth-child(-n+2)'), '再開');
    await readHold(3400);
    Issue.hide();
    await follow('table.runs tbody tr:first-child a', 'file3', URL0 + '/files/3');
    Caption.fixed(`受注明細は ${el('.facts .big b').textContent} 行ちょうど（重複なし）・エラー行 2 行`);
    Issue.ok(inApp('.facts'), '重複なし');
    await readHold(3000);
    Issue.hide();
    Issue.ok(inApp('table.runs.small tbody tr'), '同じジョブの 2 回目');
    await readHold(2600);
    Issue.hide();

    skip('09:15');
    await Win.switchTo('code');
    await collapse('src');
    Explorer.addFile('outbox/T0027/ACK_JUC1105A.DAT', R.files['outbox/T0027/ACK_JUC1105A.DAT'].replace(/\r\n/g, '\n').replace(/\n$/, ''), { enc: 'Shift JIS', crlf: true });
    Explorer.addFile('outbox/T0012/ACK_ORD20261105-0800.csv', R.files['outbox/T0012/ACK_ORD20261105-0800.csv'].replace(/\r\n/g, '\n').replace(/\n$/, ''), { crlf: true });
    Explorer.addFile('report/T0027/ERR_JUC1105A.csv', R.files['report/T0027/ERR_JUC1105A.csv'].replace(/\r\n/g, '\n').replace(/\n$/, ''), { crlf: true });
    await Code.openFile('outbox/T0027/ACK_JUC1105A.DAT', { top: 0 });
    Caption.set('取引先に返す受注確認（固定長）：明細ごとに 受付 00 か エラーのコードと、出荷予定日');
    await hoverLine('E02', { ax: 0.3, hold: 1300 });
    await Code.openFile('report/T0027/ERR_JUC1105A.csv', { top: 0 });
    Caption.set('社内向けのエラー行のレポート（Excel で開ける CSV）：行・発注番号・コード・内容');
    await wait(2600);

    skip('09:18');
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await Term.run('.\\mvnw.cmd test', slow('testAll', 2400), { gap: 20 });
    Caption.set(`テストすべて合格（${num('testAll', /Tests run: (\d+), Failures: 0, Errors: 0, Skipped: 0\s*$/m)} 件）：CSV の取込・固定長のレイアウト・再実行・JAN・リードタイム`);
    Issue.ok(termRows(/Tests run: \d+, Failures|BUILD SUCCESS/, 1100, 16), '合格');
    await readHold(3000);
    Issue.hide();
    Caption.set('形式の違うファイルも仕様書どおりに読み、止まっても続きから。同じファイル・同じ発注は二重に登録しない');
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
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) {
        const f = Code.files[p];
        if (p.endsWith('.java')) f.indent = '    ';
        if (F.crlf.includes(p)) f.crlf = true;
      }
      if (Code.files['pom.xml']) Code.files['pom.xml'].lang = 'xml';
      for (const p of ['inbox/T0027/JUC1105A.DAT', 'src/test/resources/samples/T0027-sample.dat']) if (Code.files[p]) Code.files[p].enc = 'Shift JIS';
      Explorer.compact();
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
