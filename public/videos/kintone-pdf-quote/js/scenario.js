/*
 * Timeline: a quote PDF from kintone records (self-developed, fictional data) — ~7 minutes: the design (the
 * anken-customize project of the kintone-customize video: a 「見積書を作る」 button that makes the PDF in the browser with
 * pdf-lib, the Japanese font embedded with only the characters used, uploads it and attaches it) → the first PDF
 * (mistake 1: Chrome shows it with most characters missing — @pdf-lib/fontkit's subset writes the short loca format and
 * glyphs of odd length shift the rest; the tests only checked the pages; a test that reads every glyph, the long format)
 * → the quote made before (mistake 2: a FILE field is replaced as a whole and a record's fileKey is for downloads only:
 * download and upload again) → the 32-line quote (mistake 3: the table runs off the page, no totals; pages).
 * Real: every file VS Code shows (js/files.js), every command's output (js/runs.js), every kintone screen
 * (js/site-snapshot.js: the stand-in tools/kintone-local — a reconstructed look — with this code running in it) and the
 * PDF tab (Chrome's own PDF viewer showing the PDF the code made: assets/pdf/*.webp).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, META = window.RUNS.meta;
  const { wait, Caption, Issue, Keycap, Win } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S } = window.Data;
  const { App, go, link, inApp, Srv } = window.KT;
  const PDF = 'src/pdf.ts', TESTS = 'tests/pdf.test.ts', FILES = 'src/files.ts', DESKTOP = 'src/desktop.ts', FONT = 'src/font.ts';
  const PS = 'PS C:\\dev\\anken-customize> ';
  const PDFS = META.pdf;

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    'に埋め込んだフォント（使った文字だけのサブセット）のグリフを全部読んで、読めなかった数': { r: 'niumekondafonto(tsukattamojidakenosabusetto)nogurifuwozenbuyonde,yomenakattakazu', segs: ['に', '埋め込んだ', 'フォント', '（使った', '文字だけの', 'サブセット）', 'の', 'グリフを', '全部', '読んで、', '読めなかった', '数'] },
    '埋め込んだフォントの文字が全部読める': { r: 'umekondafontonomojigazenbuyomeru', segs: ['埋め込んだ', 'フォントの', '文字が', '全部', '読める'] },
    'のサブセットは、グリフのデータを詰めて並べ、': { r: 'nosabusettoha,gurifunode-tawotsumetenarabe,', segs: ['の', 'サブセットは、', 'グリフの', 'データを', '詰めて', '並べ、'] },
    '未満なら': { r: 'mimannara', segs: ['未満なら'] },
    '（グリフの位置）を短い形式（位置': { r: '(gurifunoichi)womijikaikeishiki(ichi', segs: ['（グリフの', '位置）を', '短い', '形式', '（位置'] },
    '÷': { r: 'waru', segs: ['÷'] },
    '）': { r: ')', segs: ['）'] },
    'で書く。長さが奇数のグリフがあると、そのあとのグリフの位置がずれて文字が消える': { r: 'dekaku.nagasagakisuunogurifugaaruto,sonoatonogurifunoichigazuretemojigakieru', segs: ['で', '書く。', '長さが', '奇数の', 'グリフが', 'あると、', 'その', 'あとの', 'グリフの', '位置が', 'ずれて', '文字が', '消える'] },
    '→': { r: 'migi', segs: ['→'] },
    'いつも長い形式（位置そのまま）で書かせる': { r: 'itsumonagaikeishiki(ichisonomama)dekakaseru', segs: ['いつも', '長い', '形式', '（位置', 'そのまま）', 'で', '書かせる'] },
    '決まっていれば、': { r: 'kimatteireba,', segs: ['決まっていれば、'] },
    'は形式を選び直さない': { r: 'hakeishikiwoerabinaosanai', segs: ['は', '形式を', '選び直さない'] },
    '添付済みのファイルを残す：レコードの取得で得たファイルキーはダウンロードにしか使えないので、ダウンロードして': { r: 'tenpuzuminofairuwonokosu:re-ko-donoshutokudeetafairuki-hadaunro-donishikatsukaenainode,daunro-doshite', segs: ['添付済みの', 'ファイルを', '残す：', 'レコードの', '取得で', '得た', 'ファイルキーは', 'ダウンロードに', 'しか', '使えないので、', 'ダウンロードして'] },
    'アップロードし直す（同じ名前のファイル＝同じ日に作り直した見積書は、新しいほうだけにする）': { r: 'appuro-doshinaosu(onajinamaenofairu=onajihinitsukurinaoshitamitsumorishoha,atarashiihoudakenisuru)', segs: ['アップロードし直す', '（同じ', '名前の', 'ファイル', '＝', '同じ日に', '作り直した', '見積書は、', '新しい', 'ほうだけに', 'する）'] },
    'をダウンロードできませんでした（': { r: 'wodaunro-dodekimasendeshita(', segs: ['を', 'ダウンロード', 'できませんでした', '（'] },
    '見積書': { r: 'mitsumorisho', segs: ['見積書'] },
    'ページに入る明細の行数（表の見出しの': { r: 'pe-jinihairumeisainogyousuu(hyounomidashino', segs: ['ページに', '入る', '明細の', '行数', '（表の', '見出しの'] },
    '行を除く）と、合計の欄の高さ（行数）': { r: 'gyouwonozoku)to,goukeinorannotakasa(gyousuu)', segs: ['行を', '除く）', 'と、', '合計の', '欄の', '高さ', '（行数）'] },
    'ページ番号の上': { r: 'pe-jibangounoue', segs: ['ページ', '番号の', '上'] },
    '明細をページに分ける（': { r: 'meisaiwope-jiniwakeru(', segs: ['明細を', 'ページに', '分ける', '（'] },
    'の並び）。合計の欄が入らなければ、合計だけ次のページへ': { r: 'nonarabi).goukeinorangahairanakereba,goukeidaketsuginope-jihe', segs: ['の', '並び）。', '合計の', '欄が', '入らなければ、', '合計だけ', '次の', 'ページへ'] },
    '明細': { r: 'meisai', segs: ['明細'] },
    '合計': { r: 'goukei', segs: ['合計'] },
    '明細が': { r: 'meisaiga', segs: ['明細が'] },
    '行：': { r: 'gyou:', segs: ['行：'] },
    'ページに分けて、合計の欄は最後のページ': { r: 'pe-jiniwakete,goukeinorannhasaigonope-ji', segs: ['ページに', '分けて、', '合計の', '欄は', '最後の', 'ページ'] },
    '表は入るが、合計の欄が入らない': { r: 'hyouhahairuga,goukeinorangahairanai', segs: ['表は', '入るが、', '合計の', '欄が', '入らない'] },
    '品目': { r: 'hinmoku', segs: ['品目'] },
  };
  S.init({ JA, unit: '  ' });
  const { skip, hoverLine, retype, termRows, termScroll, check } = S;
  const caret = () => Term.render('<span class="caret"></span>');
  /** the terminal panel up (tall); the code scrolls first so that the caret stays above it */
  async function panelUp() {
    const p = document.querySelector('#vsPanel');
    const ln = Code.ins ? Code.ins.line : -1;
    if (!p.classList.contains('show') && ln >= 0) {
      const rows = Code.rows() - Math.ceil(360 / 21);
      if (ln > Code.top + rows - 3) await Code.scrollTo(Math.max(0, ln - rows + 5), 500);
    }
    await Code.panel(true, { tall: true });
  }
  /** types lines below the first line from `needle` on that is exactly `end` (e.g. the `});` closing a test) */
  async function typeBelow(needle, end, lines, o = {}) {
    const L = Code.files[Code.active].lines;
    let b = Code.find(needle).line;
    while (b < L.length && L[b] !== end) b++;
    await Code.reveal(b, 500);
    await Code.newLineAfter(b);
    await Code.type(S.code(lines, { after: L[b] }), { kps: o.kps || 30 });
  }
  /** types lines into the empty line `up` lines above the line containing `needle` (the blank line before a block) */
  async function typeAbove(needle, lines, o = {}) {
    const b = Code.find(needle).line - (o.up || 1);
    await Code.reveal(b, 500);
    await Code.newLineAfter(b);
    await Code.type(S.code(lines, { after: Code.files[Code.active].lines[b] }), { kps: o.kps || 30 });
  }
  /** VS Code ⇄ Chrome (the taskbar) */
  const toBrowser = () => Win.switchTo('browser');
  const toCode = () => Win.switchTo('code');

  /* ------------------------------------------------ the PDF tab (Chrome's PDF viewer: its captured image) */
  const img = () => document.querySelector('#pdfImg');
  function showPdf(src) { img().src = src; }
  /** a rectangle of the viewer (px of the 1600-wide capture) on screen */
  const inPdf = (x, y, w, h) => () => {
    const r = D.screenRect(img()), k = r.width / 1600;
    return { left: r.left + x * k, top: r.top + y * k, width: w * k, height: h * k };
  };
  /** a point of the viewer for the pointer: a 1×1 element over it */
  function spot(x, y) {
    let s = document.querySelector('#pdfSpot');
    if (!s) { s = document.createElement('div'); s.id = 'pdfSpot'; s.style.cssText = 'position:absolute;width:2px;height:2px'; document.querySelector('#pdfPage').appendChild(s); }
    const k = img().offsetWidth / 1600;
    s.style.left = x * k + 'px';
    s.style.top = y * k + 'px';
    return s;
  }
  /** 「見積書を作る」：the button greys while the PDF is made, then the new tab opens with the PDF */
  async function makeQuote(key) {
    const b = App.$('.quote-pdf');
    await D.clickUi(b, { kind: 'hand', after: 100 });
    b.disabled = true;
    await wait(700);
    const p = PDFS[key];
    showPdf(p.img);
    Browser.addTab({ id: 'pdf', title: p.title, url: p.url, page: 'pdf', fav: 'dev' }, { anim: true });
    Browser.loading('pdf', true);
    await wait(500);
    Browser.loading('pdf', false);
    await wait(500);
  }
  /** the PDF tab closed (its ×): back to the record, which the code reloaded (`after`: its screen) */
  async function closePdf(after) {
    const el = Browser.tabEl('pdf');
    await D.clickUi(el.querySelector('.x'), { kind: 'arrow', after: 80 });
    el.remove();
    Browser.tabs = Browser.tabs.filter((t) => t.id !== 'pdf');
    Browser.activate(window.KT.TAB);
    await go(after, { ms: 300, after: 300 });
  }
  const files = () => inApp('.kl-field[data-code="見積書"]');
  /** the caption over the page's title while the bottom of a whole page is the point (css/video.css) */
  const capTop = (on) => document.body.classList.toggle('cap-top', on);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the design */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：案件管理アプリのカスタマイズ（前回の続き）に「見積書を作る」ボタンを足す');
    await hoverLine('- 案件のレコードの「見積書を作る」ボタンで', { ax: 0.4, hold: 1800 });
    Caption.set('PDF はブラウザーで作る（pdf-lib）。金額はレコードの値、税率ごとの内訳は画面と同じ calc.ts');
    await hoverLine('- PDF はブラウザーで作る（pdf-lib）', { ax: 0.4, hold: 1700 });
    Caption.set('PDF の標準フォントは日本語を持たない。Noto Sans JP を、使った文字だけ埋め込む');
    await hoverLine('- 日本語のフォントは Noto Sans JP', { ax: 0.4, hold: 1700 });
    Caption.set('お客様に出した見積書は消さない（作り直した日の版も残す）');
    await hoverLine('- **前に作った見積書', { ax: 0.4, hold: 1500 });
    await Code.openFile(PDF, { top: 0 });
    Caption.set('src/pdf.ts：A4 の見積書。宛名・見積金額・明細の表・小計と税率ごとの消費税・合計');
    await hoverLine("d.text('御 見 積 書'", { ax: 0.4, hold: 1500 });
    await hoverLine('const font = await pdf.embedFont(fontBytes, { subset: true });', { ax: 0.5, hold: 1700 });
    await Code.openFile(FONT, { top: 0 });
    Caption.set('フォント（5.7 MB）は jsDelivr から版を決めて読み、SRI のハッシュで中身を確かめる');
    await hoverLine("const FONT_URL = 'https://cdn.jsdelivr.net/npm/", { ax: 0.4, hold: 1500 });
    await hoverLine('font ??= fetch(FONT_URL, { integrity: FONT_SRI })', { ax: 0.5, hold: 1500 });
    await Code.openFile(DESKTOP, { top: 0 });
    Caption.set('ボタン：押したらすぐタブを開き（ポップアップよけ）、PDF を作ってアップロードし、見積書に入れる');
    await hoverLine("const tab = window.open('', '_blank');", { ax: 0.5, hold: 1700 });
    await hoverLine('const fileKey = await upload(name, pdf);', { ax: 0.5, hold: 1300 });
    await hoverLine('record: { 見積書: { value: [{ fileKey }] } },', { ax: 0.5, hold: 1300 });
    await Code.openFile(FILES, { top: 0 });
    Caption.set('kintone.api はファイルを送れない：fetch で送る（CSRF トークンと X-Requested-With をつける）');
    await hoverLine("form.append('__REQUEST_TOKEN__', kintone.getRequestToken());", { ax: 0.5, hold: 1700 });
    await Keycap.show(['Ctrl', '@'], 600);
    await panelUp();
    TT.init('powershell');
    skip('08:32');
    Caption.set('開発用のデータ：前に作った見積書がついた案件（13・14）と、明細 32 行の案件（16）を足した');
    await S.cmd('npm run seed', 'seed', { gap: 40 });
    await readHold(900);
    skip('08:33');
    await TT.add(Srv.name, PS);
    await Term.run('npm run kintone', Out('srv0'), { noPrompt: true, gap: 40 });
    TT.serving(true);
    await readHold(900);
    await TT.pick('powershell');
    skip('08:34');
    caret();
    Caption.set('テスト：PDF が 1 ページで、題が見積番号、大きさは 100 KB 未満（フォントは使った文字だけ）');
    await S.cmd('npm test', 't0', { gap: 30 });
    Issue.ok(termRows(/Tests\s+7 passed/, 700, 12), '合格');
    await readHold(1400);
    Issue.hide();
    skip('08:35');
    caret();
    Caption.set('ビルドして、cli-kintone でアプリに適用（JavaScript と CSS）');
    await S.cmd('npm run deploy', 'deploy0', { gap: 40 });
    Srv.print('srv1');
    await readHold(1000);
  });

  /* 2 — the first PDF (mistake 1: characters missing) */
  scene('font', async () => {
    Caption.step(2);
    skip('08:36');
    await toBrowser();
    await Browser.typeUrl(App.url('list1'));
    await go('list1');
    Caption.set('経理の見本と同じ見積（ANKEN-15：10% と 8% が混ざる）を開く');
    await link('tr[data-id="15"] .kl-cell-detail a', 'show15a');
    await D.hoverUi(App.$('.quote-pdf'), { hold: 900 });
    Caption.set('「見積書を作る」：新しいタブに PDF');
    await makeQuote('pdf15a');
    Caption.issue('文字', '御見積書の「御・見・書」、宛名、金額の数字…ほとんどの文字が消えている');
    Issue.show(inPdf(600, 110, 700, 270), '文字が消える');
    await wait(3800);
    Issue.hide();
    Caption.issue('文字', '残った字もある（積・株式・中・2・4）。テストは通っていた（ページ数と題しか見ていない）');
    await D.hoverUi(spot(966, 146), { hold: 2600 });
    await closePdf('show15b');
    Srv.print('srv2');
    await toCode();
    await Code.openFile(TESTS, { top: 0 });
    Caption.set('テストを足す：PDF に埋め込んだフォントを取り出して、グリフ（字の形）を全部読めるか');
    await retype("import { PDFDocument } from 'pdf-lib';", "import { PDFDocument } from 'pdf-lib';", F.typed.tImport, { kps: 30 });
    await typeBelow("test('見積書の PDF：1 ページ、題は見積番号'", '});', F.typed.glyphs, { kps: 34 });
    await Code.save();
    check(TESTS, F.want[TESTS][0], 'glyphs');
    await panelUp();
    skip('08:41');
    caret();
    await S.cmd('npm test', 't1', { gap: 30 });
    await termScroll(/AssertionError/);
    Caption.issue('文字', 'グリフが 63 個読めない：フォントのサブセット（使った文字だけ）が壊れている');
    Issue.show(termRows(/AssertionError/, 900, 40), '63 ≠ 0');
    await wait(3800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(PDF);
    Caption.issue('文字', 'fontkit：64 KB 未満のサブセットは loca（グリフの位置）を短い形式（位置 ÷ 2）で書く');
    await hoverLine('pdf.registerFontkit(fontkit);', { ax: 0.5, hold: 2600 });
    Caption.set('長さが奇数のグリフ（Noto Sans JP にある）のあとは位置がずれる → いつも長い形式で書かせる');
    await typeAbove('/** 見積書の PDF。日本語のフォント（TrueType）', F.typed.loca, { kps: 34 });
    await retype('  pdf.registerFontkit(fontkit);', '  pdf.registerFontkit(fontkit);', F.typed.reg, { kps: 26 });
    await Code.save();
    check(PDF, F.want[PDF][0], 'loca');
    await panelUp();
    skip('08:44');
    caret();
    await S.cmd('npm test', 't2', { gap: 30 });
    Caption.fixed('8 件とも合格：埋め込んだフォントのグリフが全部読める');
    Issue.ok(termRows(/Tests\s+8 passed/, 700, 12), '合格');
    await readHold(1600);
    Issue.hide();
    skip('08:45');
    caret();
    Caption.set('ビルドして適用し、同じ案件（ANKEN-15）でもう一度「見積書を作る」');
    await S.cmd('npm run deploy', 'deploy1', { gap: 40 });
    Srv.print('srv3');
    await readHold(700);
    skip('08:46');
    await toBrowser();
    await Keycap.show(['F5'], 500);
    await go('show15c', { url: App.url('show15c') });
    await makeQuote('pdf15b');
    Caption.fixed('全部の文字が出た。8% の行に ※、税率ごとの消費税 10,346 円・730 円、合計 123,670 円');
    Issue.ok(inPdf(600, 110, 700, 520), '見積書');
    await readHold(3200);
    Issue.hide();
    await closePdf('show15d');
    Srv.print('srv4');
  });

  /* 3 — the quote made before (mistake 2: the FILE field replaced as a whole) */
  scene('files', async () => {
    Caption.step(3);
    skip('08:48');
    await link('.kl-crumb a', 'list2');
    await link('tr[data-id="14"] .kl-cell-detail a', 'show14a');
    await App.reveal('.kl-field[data-code="見積書"]', 0.55);
    Caption.set('前に作った見積書（10/30・Excel から作った版）がついている案件 ANKEN-14');
    Issue.ok(files(), '10/30 の見積書');
    await readHold(2000);
    Issue.hide();
    await App.scroll(0, 500);
    await makeQuote('pdf14');
    await readHold(1400);
    await closePdf('show14b');
    await App.reveal('.kl-field[data-code="見積書"]', 0.55);
    Caption.issue('添付', '10/30 の見積書が消えた。添付ファイルのフィールドは、値の配列で丸ごと置き換わる');
    Issue.show(files(), '今日の版だけ');
    await wait(3600);
    Issue.hide();
    await toCode();
    await panelUp();
    await TT.pick(Srv.name);
    Srv.print('srv5');
    Caption.issue('添付', 'cybozu.dev：レコードの取得で得たファイルキーはダウンロード用。そのまま更新には使えない');
    Issue.show(termRows(/PUT\s+\/k\/v1\/record\.json/, 900, 4), '新しいファイルだけ');
    await wait(3400);
    Issue.hide();
    await TT.pick('powershell');
    await Code.panel(false);
    await Code.openFile(FILES);
    Caption.set('残すファイルはダウンロードして、アップロードし直す（同じ日に作り直した見積書だけは入れ替える）');
    await typeBelow('export async function upload(', '}', F.typed.keep, { kps: 34 });
    await Code.save();
    check(FILES, F.want[FILES][0], 'keep');
    await Code.openFile(DESKTOP);
    await retype("import { upload } from './files';", "import { upload } from './files';", F.typed.dImport, { kps: 26 });
    await retype('      record: { 見積書: { value: [{ fileKey }] } },', '      record: { 見積書: { value: [{ fileKey }] } },', F.typed.put, { kps: 30 });
    await Code.save();
    check(DESKTOP, F.want[DESKTOP][0], 'put');
    await panelUp();
    skip('08:54');
    caret();
    Caption.set('ビルドして適用');
    await S.cmd('npm run deploy', 'deploy2', { gap: 40 });
    Srv.print('srv6');
    await readHold(700);
    skip('08:55');
    await toBrowser();
    await link('.kl-crumb a', 'list3');
    await link('tr[data-id="13"] .kl-cell-detail a', 'show13a');
    Caption.set('10/28 の見積書がついた ANKEN-13 で確かめる');
    await makeQuote('pdf13');
    await readHold(1200);
    await closePdf('show13b');
    await App.reveal('.kl-field[data-code="見積書"]', 0.55);
    Caption.fixed('10/28 の見積書が残り、今日の見積書が増えた');
    Issue.ok(files(), '2 つとも');
    await readHold(2400);
    Issue.hide();
    await toCode();
    await panelUp();
    await TT.pick(Srv.name);
    Srv.print('srv7');
    Caption.set('ログ：10/28 の見積書をダウンロード（GET）→ アップロード（POST）、今日の分も POST、更新（PUT）');
    Issue.ok(termRows(/GET\s+\/k\/v1\/file\.json/, 900, 4), 'ダウンロード → アップロード');
    await readHold(2600);
    Issue.hide();
    await TT.pick('powershell');
  });

  /* 4 — the 32-line quote (mistake 3: one page) */
  scene('pages', async () => {
    Caption.step(4);
    skip('08:58');
    await Code.panel(false);
    await toBrowser();
    await link('.kl-crumb a', 'list4');
    await link('tr[data-id="16"] .kl-cell-detail a', 'show16a');
    Caption.set('本社移転のオフィス家具一式（ANKEN-16）：見積明細が 32 行');
    await App.reveal('.kl-subtable', 0.1, 900);
    await App.scroll(1250, 1600);
    await readHold(900);
    await App.scroll(0, 700);
    await makeQuote('pdf16a');
    capTop(true);
    Caption.set('ページ全体を見る（ビューアーの「ページに合わせる」）');
    await D.clickUi(spot(808, 28), { kind: 'arrow', after: 200 });
    showPdf(PDFS.pdf16a.fit);
    await wait(700);
    Caption.issue('改ページ', '表がページの下にはみ出し、31 行目から先と小計・消費税・合計がない（1 / 1 ページ）');
    Issue.show(inPdf(724, 698, 452, 88), '30 行目で切れる');
    await wait(4200);
    Issue.hide();
    capTop(false);
    await closePdf('show16b');
    Srv.print('srv8');
    await toCode();
    await Code.openFile(PDF);
    Caption.set('明細をページに分ける：1 ページ目は 26 行、次からは 37 行。合計の欄が入らなければ次のページへ');
    await typeAbove(' * @pdf-lib/fontkit 1.1.1 のサブセットは', F.typed.paginate, { kps: 36, up: 2 });
    Caption.set('ページごとに表の見出しをくり返し、合計の欄は最後のページ、下にページ番号');
    await retype('  const d = drawer(pdf.addPage(A4), font);', '  footer(d, y, q, t);', F.typed.loop, { kps: 34 });
    await Code.save();
    check(PDF, F.want[PDF][1], 'pages');
    await Code.openFile(TESTS);
    Caption.set('テスト：32 行は 26 行 + 6 行の 2 ページ。表は入るが合計の欄が入らない 24 行は、合計だけ 2 ページ目');
    await retype("import { buildQuotePdf, type Quote, type QuoteLine } from '../src/pdf';", "import { buildQuotePdf, type Quote", F.typed.tPg, { kps: 30 });
    await typeBelow("test('埋め込んだフォントの文字が全部読める'", '});', F.typed.pagesTest, { kps: 36 });
    await Code.save();
    check(TESTS, F.want[TESTS][1], 'pagesTest');
    await panelUp();
    skip('09:05');
    caret();
    await S.cmd('npm test', 't4', { gap: 30 });
    Caption.fixed('9 件とも合格');
    Issue.ok(termRows(/Tests\s+9 passed/, 700, 12), '合格');
    await readHold(1400);
    Issue.hide();
    skip('09:06');
    caret();
    Caption.set('ビルドして適用し、ANKEN-16 の見積書を作り直す');
    await S.cmd('npm run deploy', 'deploy3', { gap: 40 });
    Srv.print('srv9');
    await readHold(600);
    skip('09:07');
    await toBrowser();
    await Keycap.show(['F5'], 500);
    await go('show16c', { url: App.url('show16c') });
    await makeQuote('pdf16b');
    capTop(true);
    Caption.set('ページ全体を見る');
    await D.clickUi(spot(808, 28), { kind: 'arrow', after: 200 });
    showPdf(PDFS.pdf16b.fit);
    await wait(600);
    Caption.fixed('2 ページになった：1 ページ目は 26 行目まで、下に「1 / 2」');
    Issue.ok(inPdf(724, 270, 452, 500), '26 行目まで・1 / 2');
    await readHold(2400);
    Issue.hide();
    capTop(false);
    await D.clickUi(spot(150, 357), { kind: 'arrow', after: 200 });
    showPdf(PDFS.pdf16b.fit2);
    await wait(600);
    Caption.fixed('2 ページ目：表の見出しをくり返して 27〜32 行目、小計・消費税・合計');
    Issue.ok(inPdf(724, 92, 452, 182), '27〜32 行目・合計');
    await readHold(3000);
    Issue.hide();
    await closePdf('show16d');
    await App.reveal('.kl-field[data-code="見積書"]', 0.55, 1200);
    Caption.fixed('見積書は 1 つ：同じ日に作り直した見積書は、新しいほうに入れ替わる');
    Issue.ok(files(), '今日の版');
    await readHold(2400);
    Issue.hide();
    await toCode();
    await panelUp();
    await TT.pick(Srv.name);
    Srv.print('srv10');
    Caption.set('フォントのサブセットは読めるかをテストし、添付ファイルは残す分も送り直し、明細はページに分ける');
    await wait(4600);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + Object.values(F.files).join(''),
    async prepare() {
      Term.keep = 400;
      Term.prompt = PS;
      Code.init(F.files, F.tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      window.KT.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
