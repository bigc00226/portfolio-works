/*
 * Timeline: 社内ナレッジ窓口 — a self-developed RAG chat that answers employees' questions from the company's rules
 * (就業規則・経費精算規程・IT 利用ガイド; the documents are fictional, made for this demo).
 * A slice of the work: the request, the documents and the 31 evaluation questions → the chunker (first: fixed 200
 * characters) → embeddings in the browser (multilingual-e5-small, transformers.js / WebAssembly) and vector search →
 * the evaluation (a sentence and a table cut in two → chunks per article with the heading path) → 「残業」 is
 * 「時間外労働」 in the rules (a glossary that expands the question) → the answer by the LLM from the 3 excerpts only →
 * the chat page (a question the rules do not cover got unrelated "sources" and an AI call → a similarity threshold).
 * The code is the real project (js/files.js); every terminal output, search result and score is what it printed / found
 * when run (js/runs.js); the chat page is its own HTML / CSS / render.js (js/app-src.js, js/apps.js). The LLM's answer
 * texts and the /api/answer rows of DevTools are reconstructed (no API key was used).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, KD = window.KD, Net = window.KDNet;
  const { $, esc, wait, tween, Ease, Caption, Issue, Keycap, Win, screenRect, typeInto, frameTextTarget, clickUi, hoverUi } = D;
  const { Code, Term, Browser, DevTools } = K;
  const FL = F.files, ST = F.states;
  /** a pause long enough to read a frame / caption */
  const hold = (ms) => wait(ms + 900);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const lines = (text) => text.replace(/\n+$/, '').split('\n');
  const norm = (t) => t.replace(/\n+$/, '');
  let builtAt = null;   // when the index the chat page uses was built (npm run index, scene 4)

  /* ------------------------------------------------ Japanese typed through the IME (code comments, strings) */
  const KITEI1 = { c: ['規定での', '規程での'], p: 1 };   // the first time: the IME offers 規定 first
  const JA = {
    '文書をチャンク（検索の単位）に分ける': [{ r: 'bunshowochanku(', segs: ['文書を', 'チャンク', '（'] }, { r: 'kensakunotanni)niwakeru', segs: ['検索の', '単位', '）に', '分ける'] }],
    '最初の実装：決まった文字数で区切り、前後を少し重ねる': [{ r: 'saishonojissou:', segs: ['最初の', '実装', '：'] }, { r: 'kimattamojisuudekugiri,', segs: ['決まった', '文字数で', '区切り、'] }, { r: 'zengowosukoshikasaneru', segs: ['前後を', '少し', '重ねる'] }],
    '一定の文字数で区切る。': { r: 'itteinomojisuudekugiru.', segs: ['一定の', '文字数で', '区切る。'] },
    'には、そのチャンクにかかっているセクションを入れる（評価用）': [{ r: 'niha,sonochankunikakatteiru', segs: ['には、', 'その', 'チャンクに', 'かかっている'] }, { r: 'sekushonnwoireru(hyoukayou)', segs: ['セクションを', '入れる', '（評価用）'] }],
    'ベクトル検索（ブラウザーと': { r: 'bekutorukensaku(burauza-to', segs: ['ベクトル', '検索', '（', 'ブラウザーと'] },
    'の両方で使う：': { r: 'noryouhoudetsukau:', segs: ['の', '両方で', '使う', '：'] },
    'の': { r: 'no', raw: true },
    'は使わない）': { r: 'hatsukawanai)', segs: ['は', '使わない', '）'] },
    '埋め込みは正規化済み（長さ': { r: 'umekomihaseikikazumi(nagasa', segs: ['埋め込みは', '正規化', '済み', '（長さ'] },
    '）なので、内積がそのままコサイン類似度になる': [{ r: ')nanode,naisekigasonomama', segs: ['）なので、', '内積が', 'そのまま'] }, { r: 'kosainnruijidoninaru', segs: ['コサイン', '類似度に', 'なる'] }],
    '質問のベクトルに近いチャンクを上位': [{ r: 'shitsumonnnobekutoruni', segs: ['質問の', 'ベクトルに'] }, { r: 'chikaichankuwojoui', segs: ['近い', 'チャンクを', '上位'] }],
    '件': { r: 'kenn', segs: [{ c: ['県', '件', '剣'], p: 1 }] },
    '見出し（条・項目）ごとに分け、先頭に見出しのパスを付ける。表と文は途中で切らない': [{ r: 'midashi(jou/koumoku)gotoni', segs: ['見出し', '（条', '・', '項目）', 'ごとに'] }, { r: 'wake,sentounimidashinopasuwo', segs: ['分け、', '先頭に', '見出しの', 'パスを'] }, { r: 'tsukeru.hyoutobunnhatochuudekiranai', segs: ['付ける。', '表と', '文は', '途中で', '切らない'] }],
    'セクションごとのチャンク。長いセクションはブロックの区切りで分け、どれにも見出しのパスを付ける': [{ r: 'sekushonngotonochanku.', segs: ['セクション', 'ごとの', 'チャンク。'] }, { r: 'nagaisekushonnhaburokkuno', segs: ['長い', 'セクションは', 'ブロックの'] }, { r: 'kugiridewake,dorenimo', segs: ['区切りで', '分け、', 'どれにも'] }, { r: 'midashinopasuwotsukeru', segs: ['見出しの', 'パスを', '付ける'] }],
    '社内用語の辞書：ふだんの言い方': [{ r: 'shanaiyougonojisho:', segs: ['社内', '用語の', '辞書', '：'] }, { r: 'fudannnoiikata', segs: [{ c: ['普段の', 'ふだんの'], p: 1 }, '言い方'] }],
    '→': { r: 'migi', segs: [{ c: ['右', '→', 'みぎ'], p: 1 }] },
    '規程での言い方': { r: 'kiteidenoiikata', segs: [KITEI1, '言い方'] },
    '質問を埋め込む前に、規程での言い方を書き足す（ブラウザーと': [{ r: 'shitsumonnwoumekomumaeni,', segs: ['質問を', '埋め込む', '前に、'] }, { r: 'kiteidenoiikatawokakitasu(burauza-to', segs: ['規程での', '言い方を', '書き足す', '（', 'ブラウザーと'] }],
    'の両方で使う）': { r: 'noryouhoudetsukau)', segs: ['の', '両方で', '使う', '）'] },
    '残業': { r: 'zangyou', segs: ['残業'] },
    '時間外労働': { r: 'jikangairoudou', segs: ['時間外', '労働'] },
    '有休': { r: 'yuukyuu', segs: [{ c: ['有給', '有休'], p: 1 }] },
    '年次有給休暇': { r: 'nennjiyuukyuukyuuka', segs: ['年次', '有給', '休暇'] },
    '在宅勤務': { r: 'zaitakukinmu', segs: ['在宅', '勤務'] },
    'リモートワーク': { r: 'rimo-towa-ku', segs: ['リモートワーク'] },
    'テレワーク': { r: 'terewa-ku', segs: ['テレワーク'] },
    'ボーナス': { r: 'bo-nasu', segs: ['ボーナス'] },
    '賞与': { r: 'shouyo', segs: ['賞与'] },
    '給料': { r: 'kyuuryou', segs: ['給料'] },
    '賃金': { r: 'chinginn', segs: ['賃金'] },
    'マイカー': { r: 'maika-', segs: ['マイカー'] },
    '自家用車': { r: 'jikayousha', segs: ['自家用車'] },
    'ホテル代': { r: 'hoterudai', segs: ['ホテル代'] },
    '宿泊費': { r: 'shukuhakuhi', segs: ['宿泊費'] },
    '（': { r: '(', raw: true },
    '・': { r: '/', raw: true },
    '）': { r: ')', raw: true },
    'あなたは社内の問い合わせ窓口です。社員の質問に、渡された社内規程の抜粋だけを根拠に、日本語で簡潔に答えます。': [{ r: 'anatahashanainotoiawasemadoguchidesu.', segs: ['あなたは', '社内の', '問い合わせ', '窓口です。'] }, { r: 'shainnnoshitsumonnni,', segs: ['社員の', '質問に、'] }, { r: 'watasaretashanaikiteino', segs: ['渡された', '社内', '規程の'] }, { r: 'bassuidakewokonkyoni,', segs: ['抜粋', 'だけを', '根拠に、'] }, { r: 'nihongodekanketsunikotaemasu.', segs: ['日本語で', '簡潔に', '答えます。'] }],
    '抜粋に書かれていないことは推測せず「規程に記載がありません」と答え、担当部署への問い合わせを案内します。': [{ r: 'bassuinikakareteinaikotoha', segs: ['抜粋に', '書かれていない', 'ことは'] }, { r: 'suisokusezu[kiteinikisaigaarimasenn]to', segs: ['推測せず', '「規程に', '記載が', 'ありません」と'] }, { r: 'kotae,tantoubushohenotoiawasewo', segs: ['答え、', '担当部署への', '問い合わせを'] }, { r: 'annnaishimasu.', segs: ['案内します。'] }],
    '答えの根拠にした抜粋の番号を、文末に': [{ r: 'kotaenokonkyonishita', segs: ['答えの', '根拠にした'] }, { r: 'bassuinobangouwo,bunmatsuni', segs: ['抜粋の', '番号を、', '文末に'] }],
    'のように付けます。': { r: 'noyounitsukemasu.', segs: ['のように', '付けます。'] },
    'これより低い類似度しかなければ「見つからない」と答える': [{ r: 'koreyorihikuiruijidoshika', segs: ['これより', '低い', '類似度', 'しか'] }, { r: 'nakereba[mitsukaranai]tokotaeru', segs: ['なければ', '「見つからない」と', '答える'] }],
    '（評価：規程にある質問の': { r: '(hyouka:kiteiniarushitsumonnno', segs: ['（評価', '：', '規程に', 'ある', '質問の'] },
    '位は': { r: 'iha', segs: [{ c: ['胃は', '位は', 'いは'], p: 1 }] },
    '以上、規程にない質問の多くは': { r: 'ijou,kiteininaishitsumonnnoookuha', segs: ['以上、', '規程に', 'ない', '質問の', '多くは'] },
    '未満）': { r: 'miman)', segs: ['未満', '）'] },
  };
  const code = (ls, o = {}) => K.codeScript(ls, JA, { unit: '  ', ...o });

  /* ------------------------------------------------ the questions asked in the chat (IME) and the answers */
  const QS = {
    d1: [{ r: 'nyuusha1nenhandesu.', segs: ['入社', '1年半です。'] }, { r: 'yuukyuukyuukahanannnichi', segs: ['有給休暇は', '何日'] }, { r: 'moraemasuka?', segs: ['もらえますか？'] }, { r: 'hannnichidemotoremasuka?', segs: ['半日でも', '取れますか？'] }],
    d4: [{ r: 'shainnshokudounokyouno', segs: ['社員食堂の', '今日の'] }, { r: 'menyu-ha?', segs: ['メニューは？'] }],
    d3: [{ r: 'zangyouhatsukininannjikann', segs: ['残業は', '月に', '何時間'] }, { r: 'madedesuka?', segs: ['までですか？'] }],
  };
  // the LLM's answers (reconstructed — written from the excerpts the search returned; no API key was used)
  const ANS = {
    d1: '入社から 1 年 6 か月の時点で、年次有給休暇は 11 日付与されます [1]。\n1 日単位のほか、半日単位（午前・午後）でも取得できます。時間単位での取得は 1 年に 5 日分までです [1]。\n申請は、取得する日の 3 営業日前までに勤怠システムで行ってください [1]。',
    d4: '社員食堂のメニューについては、規程に記載がありません。担当部署にお問い合わせください。',
    d3: '時間外労働（残業）の上限は、1 か月 45 時間・1 年 360 時間です [1]。\n行うときは、事前に上長へ申請して承認を得てください [1]。',
  };
  const ANS_MS = { d1: 2910, d4: 1860, d3: 2370 };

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
  async function selectAll() {
    await Keycap.show(['Ctrl', 'A'], 550);
    Code.ins = null;
    Code.msel = { a: 0, b: Code.files[Code.active].lines.length - 1 };
    Code.render();
    await wait(250);
  }
  async function collapse(path) {
    const n = Code.tree.find((x) => x.path === path);
    if (!n || !n.open) return;
    await clickUi(Code.node(path), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(140);
  }
  /** the terminal: a command and what it printed (real lines, escaped; `pace` inserts the waits of slow steps) */
  const fmt = (l) => {
    const h = esc(l);
    if (/^✔ /.test(l)) return `<span class="tg">${h}</span>`;
    if (/^ℹ /.test(l)) return `<span class="tc">${h}</span>`;
    return h;
  };
  async function run(cmd, out, o = {}) {
    const body = [];
    out.forEach((l, i) => { const w = o.pace && o.pace(l, i); if (w) body.push(w); body.push(fmt(l)); });
    await Term.run(cmd, body, { kps: 24, gap: o.gap || 80, ...o });
  }
  /** pace of npm run index: the model starts in headless Chrome, then the batches of 8 */
  const indexPace = (l) => (/^モデル /.test(l) ? 900 : /^ {2}埋め込み 8 /.test(l) ? 1500 : /^ {2}埋め込み/.test(l) ? 520 : /^data\/index\.json/.test(l) ? 400 : 0);
  /** pace of npm run eval: Chrome + the model + 31 questions embedded, then the results */
  const evalPace = (l, i) => (i === 4 ? 2600 : 0);
  /** the terminal grows (the panel dragged up) for the long outputs; the editor's caret goes (the terminal has focus) */
  async function termXL(on) {
    const p = $('#vsPanel');
    if (on) { Code.ins = null; Code.render(); }
    p.classList.toggle('xl', on);
    if (!p.classList.contains('show')) await Code.panel(true);
    await D.realWait(320);
    Term.render('<span class="caret"></span>');
  }
  const termEls = () => [...$('#vsTerm').children];
  /** the last terminal line that matches, scrolled into view */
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
  const termRect = (a, b) => () => {
    if (!a) return null;
    const x = screenRect(a), y = screenRect(b || a);
    return { left: x.left - 4, top: x.top - 1, width: Math.min(1100, Math.max(x.width, y.width)) + 8, height: y.bottom - x.top + 2 };
  };
  async function newTerminal() {
    await Keycap.show(['Ctrl', 'Shift', '@'], 650);
    Term.lines = [];
    Term.render('<span class="caret"></span>');
    await wait(300);
  }
  function addDataFolder() {
    if (Code.tree.some((n) => n.path === 'data')) return;
    Code.tree.splice(Code.tree.findIndex((n) => n.path === 'docs'), 0, { path: 'data', dir: true, open: false });
    Code.mark('data/index.json', 'U');
  }

  /* -------------------------------------------------- the chat page */
  const line1 = (text, re) => text.split('\n').findIndex((l) => re.test(l)) + 1;   // 1-based line of the current app.js
  const appText = () => Code.files['public/app.js'] ? Code.text('public/app.js') : FL['public/app.js'];
  /** DevTools rows of a recorded phase, with app.js's line numbers / size as the file is at that point */
  function netRows(phase) {
    const t = appText();
    const extra = new TextEncoder().encode(FL['public/app.js']).length - new TextEncoder().encode(t).length;
    return R.net[phase].map((r) => {
      const x = r.slice();
      if (x[0] === 'app.js') x[4] -= extra;
      if (x[3] === 'app.js:12') x[3] = 'app.js:' + line1(t, /fetch\('\/data\/index\.json'\)/);
      return x;
    });
  }
  const answerRow = (k) => ['answer', 200, 'fetch', 'app.js:' + line1(appText(), /fetch\('\/api\/answer'/), new TextEncoder().encode(JSON.stringify({ answer: ANS[k] })).length + 158, ANS_MS[k]];
  const qEl = () => KD.el('q');
  /** a question typed into the chat box and sent: the page's own bubbles, the recorded search, the (reconstructed) answer */
  async function ask(k, o = {}) {
    const q = qEl();
    await click(q, { kind: 'text' });
    q.classList.add('is-focus');
    const text = await typeInto(frameTextTarget(q), QS[k], { kps: o.kps || 12 });
    if (text !== R.demo[k].q) { console.warn('[demo] question typed differs: ' + text); window.__typeDiff = (window.__typeDiff || []).concat('q-' + k); }
    const send = KD.q('.kd-send');
    await click(send);
    q.innerHTML = '';
    q.classList.remove('is-focus');
    KD.user(text);
    const el = KD.thinking();
    await KD.scrollTo(null, 0, 500);
    if (o.load) {
      // the first question: the tokenizer and the model come from localhost (recorded), then the WebAssembly runtime
      for (const r of netRows('q1').filter((x) => x[0] !== 'answer')) { Net.add([r]); await wait(r[4] > 1e8 ? 1300 : r[4] > 1e7 ? 450 : 160); }
    }
    if (o.rows) Net.add(o.rows);
    if (o.notFound) { await wait(o.think || 800); KD.notFound(el, k); }
    else {
      await wait(o.think || 900);
      Net.add([answerRow(k)]);
      await wait(Math.max(400, ANS_MS[k] - 1300));
      KD.answer(el, k, ANS[k], { threshold: o.threshold });
    }
    await wait(250);
    return el;
  }
  const bubbleRect = (el, sel) => () => { const e = sel ? el.querySelector(sel) : el; return e ? screenRect(e) : null; };

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the documents, the evaluation questions */
  scene('req', async () => {
    Caption.step(1);
    Caption.set('自主開発：社内の問い合わせに、規程の該当箇所を根拠にして答えるチャット');
    await hover(Code.lineEl(2), 1200, { ax: 0.3 });
    await Code.openFile('notes/request.md', { top: 0 });
    const r1 = Code.findLine(/^1\. 社員がふだんの言葉/), r4 = Code.findLine(/^4\. 文書の検索は社内で完結/);
    await hover(Code.lineEl(r1), 800, { ax: 0.3 });
    Issue.ok(linesRect(r1, r4, 1000), '要件：ふだんの言葉で・根拠を表示・規程にないことは答えない');
    await hold(2800);
    Issue.hide();
    Caption.set('資料：規程 3 文書（Markdown・章と条の見出し）。デモ用に作成した架空の規程');
    await Code.openFile('docs/shugyo-kisoku.md', { top: 0 });
    Issue.ok(linesRect(2, 2, 900), '架空の規程（実在の企業のものではない）');
    await hold(1500);
    Issue.hide();
    const a20 = Code.findLine(/^### 第20条/);
    await Code.reveal(a20 + 10, 800);
    await hover(Code.lineEl(a20 + 6), 700, { ax: 0.25 });
    Issue.ok(linesRect(a20, a20 + 13, 1000), '第20条：表（勤続年数 → 付与日数）と箇条書き');
    await hold(2000);
    Issue.hide();
    Caption.set('評価用の質問 31 問：ふだんの言い方の質問と、根拠になる規程の文言（evidence）');
    await Code.openFile('eval/questions.json', { top: 0 });
    await hover(Code.lineEl(1), 700, { ax: 0.3 });
    Issue.ok(linesRect(1, 4, 1050), '質問（q）と根拠の文言（evidence）');
    await hold(2200);
    Issue.hide();
    Caption.set('src/docs.mjs（作成済み）：Markdown を見出し（## / ###）ごとのセクションに');
    await Code.openFile('src/docs.mjs', { top: 0 });
    const ps = Code.findLine(/^export function parseSections/);
    await Code.reveal(ps, 600);
    Issue.ok(linesRect(ps - 4, ps, 1100), 'セクション：章 > 条 のパスと本文');
    await hold(1900);
    Issue.hide();
  });

  /* 2 — the chunker: first, fixed-size chunks */
  scene('chunk', async () => {
    Caption.step(2);
    Caption.set('チャンク（検索の単位）に分ける。最初は 200 文字ごとに、前後を 40 文字重ねて');
    skip('15:06');
    await Code.newFile('src/chunk.mjs');
    await Code.type(code(lines(ST.chunkV1)), { kps: 28 });
    check('src/chunk.mjs', ST.chunkV1, 'chunk-v1');
    await Code.save({ status: 'U' });
    const f = Code.findLine(/for \(let start = 0/);
    Issue.ok(linesRect(f, f + 3, 1150), '200 文字ずつ・40 文字重ねる（かかっているセクションも記録）');
    await hold(2000);
    Issue.hide();
    Caption.set('テスト（node:test）：文字数で区切る・前後が重なる・セクションの記録');
    await Code.newFile('test/chunk.test.mjs');
    await Code.paste(norm(ST.testV1));
    await Code.save({ status: 'U' });
    await wait(300);
    skip('15:11');
    await Code.panel(true);
    await run('npm test', R.testV1);
    const pass = await termLine(/ℹ pass 2/);
    Issue.ok(termRect(pass), '2 件とも成功');
    await hold(1300);
    Issue.hide();
  });

  /* 3 — embeddings in the browser, vector search, the index */
  scene('embed', async () => {
    Caption.step(3);
    Caption.set('埋め込み：multilingual-e5-small（384 次元）をブラウザー内で（transformers.js）');
    skip('15:14');
    await Code.panel(false);
    await Code.openFile('public/embed.js', { top: 0 });
    const ar = Code.findLine(/allowRemoteModels = false/);
    await hover(Code.lineEl(ar), 700, { ax: 0.3 });
    Issue.ok(linesRect(ar - 1, ar + 2, 900), 'モデルはプロジェクト内。文書も質問も社外に送らない');
    await hold(2200);
    Issue.hide();
    const em = Code.findLine(/export async function embed/);
    Issue.ok(linesRect(em - 1, em + 3, 1150), '「query: 」「passage: 」を付けて埋め込み、長さ 1 に正規化');
    await hold(2000);
    Issue.hide();
    Caption.set('Node のスクリプトからは、ヘッドレス Chrome で同じ embed.js を動かす');
    await Code.openFile('src/embedder.mjs', { top: 0 });
    Issue.ok(linesRect(0, 1, 1100), 'ネイティブのランタイムなし・画面と同じモデルと計算');
    await hold(1800);
    Issue.hide();
    Caption.set('検索：正規化したベクトルの内積（= コサイン類似度）が大きい順に上位 k 件');
    await Code.newFile('src/search.mjs');
    await Code.type(code(lines(FL['src/search.mjs'])), { kps: 28 });
    check('src/search.mjs', FL['src/search.mjs'], 'search');
    await Code.save({ status: 'U' });
    const sr = Code.findLine(/\.map\(\(\{ vec, \.\.\.c \}\)/);
    Issue.ok(linesRect(sr - 1, sr + 2, 1100), '全チャンクと比べて類似度の高い順に');
    await hold(1600);
    Issue.hide();
    Caption.set('索引づくり（作成済み）：文書 → チャンク → 8 件ずつ埋め込み → data/index.json');
    await Code.openFile('scripts/build-index.mjs', { top: 0 });
    const lp = Code.findLine(/^for \(let i = 0; i < chunks\.length; i \+= B\)/);
    await hover(Code.lineEl(lp + 2), 900, { ax: 0.35 });
    skip('15:22');
    await Code.panel(true);
    await run('npm run index', R.indexV1, { pace: indexPace });
    addDataFolder();
    const n = await termLine(/^文書 3 件/);
    Issue.ok(termRect(n), '36 チャンク（384 次元）');
    await hold(1500);
    Issue.hide();
  });

  /* 4 — the evaluation: a sentence / table cut in two → chunks per article */
  scene('eval', async () => {
    Caption.step(4);
    Caption.set('評価：質問 31 問で、根拠の文言が上位 3 件のチャンクに入るか');
    skip('15:28');
    await Code.panel(false);
    const E = lines(ST.evalV1);
    const iFor = E.findIndex((l) => l.startsWith('for (const [i, x] of qs.entries())'));
    await Code.newFile('scripts/eval.mjs');
    await Code.paste(E.slice(0, iFor + 1).join('\n'));
    Caption.set('根拠の順位から、上位 3 件に入った数（Hit@3）と順位の逆数の平均（MRR）');
    await Code.type(code(E.slice(iFor + 1, iFor + 4), { after: E[iFor] }), { kps: 26 });
    await Code.paste('\n' + E.slice(iFor + 4).join('\n'));
    check('scripts/eval.mjs', ST.evalV1, 'eval-v1');
    await Code.save({ status: 'U' });
    const rk = Code.findLine(/const rank = top\.findIndex/);
    Issue.ok(linesRect(rk, rk + 1, 1150), '根拠の順位（1〜3、なければ 0）');
    await hold(1600);
    Issue.hide();
    skip('15:31');
    await termXL(true);
    await run('npm run eval', R.evalV1, { pace: evalPace, gap: 40 });
    const sum = await termLine(/^根拠が上位 3 件に入った/);
    Caption.issue('評価', '31 問中 2 問は根拠が上位 3 件にない。2〜3 位も多い（MRR 0.785）');
    Issue.show(termRect(sum), '29 / 31（94%）・MRR 0.785');
    await hold(2000);
    const book = await termLine(/✗ -  仕事で使う本を/);
    Issue.show(termRect(book), '「年間 50,000 円まで」が見つからない');
    await hold(2000);
    Issue.hide();
    // what is in the chunks around 第12条
    Caption.set('どう切れているかを見る：チャンクの中身を表示する開発用のスクリプト');
    await termXL(false);
    await Code.panel(false);
    await Code.newFile('scripts/show-chunk.mjs');
    await Code.paste(norm(FL['scripts/show-chunk.mjs']));
    await Code.save({ status: 'U' });
    await Code.panel(true);
    await run('node scripts/show-chunk.mjs keihi-seisan-9 keihi-seisan-10', R.showV1);
    const cut = await termLine(/年間 50,000 ▏$/);
    const rest = await termLine(/^必要な書籍の購入や/);
    Caption.issue('チャンク', '200 文字で切ったため「年間 50,000｜円まで」が割れ、後ろには見出しもない');
    Issue.show(termRect(cut, rest), '文の途中で切れる・見出しがない');
    await hold(2800);
    Issue.hide();
    // the fix: chunks per heading, with the heading path, never cutting a table or a sentence
    Caption.set('見出し（条）ごとに分け、先頭に「文書 > 章 > 条」。表と文は途中で切らない');
    skip('15:38');
    await Code.panel(false);
    await Code.openFile('src/chunk.mjs');
    const V2 = lines(FL['src/chunk.mjs']);
    await Code.selectLines(1, 1);
    await Code.type(code([V2[1]]), { kps: 26 });
    const v1End = Code.files['src/chunk.mjs'].lines.length - 1;
    await Code.selectLines(3, v1End);
    await Code.paste(V2.slice(3, 15).join('\n') + '\n');
    await Code.type(code(V2.slice(15)), { kps: 30 });
    check('src/chunk.mjs', FL['src/chunk.mjs'], 'chunk-v2');
    await Code.save();
    const tb = Code.findLine(/表は 1 つのまとまり/);
    Issue.ok(linesRect(tb, tb, 1150), '表の行は 1 つのブロック（切らない）');
    await hold(1500);
    const hd = Code.findLine(/const head = \[doc\.title/);
    Issue.ok(linesRect(hd, hd, 1000), '見出しのパス（文書 > 章 > 条）');
    await hold(1500);
    Issue.hide();
    Caption.set('テストも書き直す：見出しのパス・表を切らない・分けても見出しが付く');
    await Code.openFile('test/chunk.test.mjs');
    await selectAll();
    await Code.paste(norm(FL['test/chunk.test.mjs']));
    await Code.save();
    await wait(300);
    skip('15:52');
    await termXL(true);
    await run('npm test', R.testV2);
    await wait(400);
    await run('npm run index', R.indexV2, { pace: indexPace });
    builtAt = window.Win11.now();
    await wait(300);
    await run('npm run eval', R.evalV2, { pace: evalPace, gap: 40 });
    const sum2 = await termLine(/^根拠が上位 3 件に入った/);
    Caption.fixed('上位 3 件：29 → 30 / 31。MRR 0.785 → 0.968（ほぼすべて 1 位に）');
    Issue.ok(termRect(sum2), '30 / 31（97%）・MRR 0.968');
    await hold(2400);
    Issue.hide();
  });

  /* 5 — 「残業」 vs 「時間外労働」: a glossary that expands the question */
  scene('terms', async () => {
    Caption.step(5);
    const ot = await termLine(/✗ -  残業は月に何時間/);
    Caption.issue('評価', '「残業は月に何時間まで？」だけ根拠が見つからない（1 位は休職の条）');
    Issue.show(termRect(ot), '残業：見つからない');
    await hold(2000);
    Issue.hide();
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('docs/shugyo-kisoku.md');
    const a13 = Code.findLine(/^### 第13条/);
    await Code.reveal(a13 + 2, 700);
    Caption.set('規程には「残業」という言葉がない。書いてあるのは「時間外労働」');
    Issue.show(linesRect(a13, a13 + 2, 900), '規程の言い方は「時間外労働」');
    await hold(2200);
    Issue.hide();
    Caption.set('社内用語の辞書：質問を埋め込む前に、規程での言い方を書き足す');
    skip('16:01');
    const SY = lines(FL['src/synonyms.mjs']);
    const iB = SY.findIndex((l) => /^ {2}テレワーク:/.test(l)), iE = SY.findIndex((l) => l === '};');
    await Code.newFile('src/synonyms.mjs');
    await Code.type(code(SY.slice(0, iB)), { kps: 28 });
    // the rest of the list: from the notes of frequent questions to 総務
    await Code.paste('\n' + SY.slice(iB, iE + 1).join('\n'));
    await Code.type(code(SY.slice(iE + 1), { after: SY[iE] }), { kps: 28 });
    check('src/synonyms.mjs', FL['src/synonyms.mjs'], 'synonyms');
    await Code.save({ status: 'U' });
    const ex = Code.findLine(/return add\.length \?/);
    Issue.ok(linesRect(ex, ex, 1000), '「残業は…？（時間外労働）」として埋め込む');
    await hold(1900);
    Issue.hide();
    Caption.set('評価のスクリプトでも、質問を辞書で書き足してから埋め込む');
    await Code.openFile('scripts/eval.mjs');
    await Code.lineAfter("import { openEmbedder } from '../src/embedder.mjs';", "import { expandQuery } from '../src/synonyms.mjs';", { kps: 28 });
    await Code.overwrite('x.q)', [{ direct: 'expandQuery(x.q))' }], { kps: 24 });
    check('scripts/eval.mjs', FL['scripts/eval.mjs'], 'eval-v3');
    await Code.save();
    skip('16:08');
    await termXL(true);
    await run('npm run eval', R.evalV3, { pace: evalPace, gap: 40 });
    const sum3 = await termLine(/^根拠が上位 3 件に入った/);
    Caption.fixed('31 / 31・MRR 0.984：「残業」に「時間外労働」を足して第13条が 1 位に');
    Issue.ok(termRect(sum3), '31 / 31・MRR 0.984');
    await hold(1700);
    const ot2 = await termLine(/✓ 1  残業は月に何時間/);
    Issue.ok(termRect(ot2), '残業 → 第13条（shugyo-kisoku-7）');
    await hold(1900);
    Issue.hide();
  });

  /* 6 — the answer: the LLM gets the question and the 3 excerpts only; the server; the page's script */
  scene('answer', async () => {
    Caption.step(6);
    Caption.set('回答の生成：検索で見つかった上位 3 件の抜粋だけを LLM に渡して答えさせる');
    skip('16:15');
    await termXL(false);
    await Code.panel(false);
    for (const d of ['docs', 'eval', 'notes', 'test']) await collapse(d);
    const LL = lines(FL['src/llm.mjs']);
    const iSys = LL.findIndex((l) => l.startsWith('const SYSTEM = ['));
    const iEnd = LL.findIndex((l) => l.startsWith('].join('));
    await Code.newFile('src/llm.mjs');
    await Code.paste(LL.slice(0, iSys).join('\n'));
    Caption.set('AI への指示：抜粋だけを根拠に、推測しない、根拠の番号 [1] を付ける');
    await Code.type(code(LL.slice(iSys, iEnd + 1), { after: LL[iSys - 1] }), { kps: 28 });
    await Code.paste('\n' + LL.slice(iEnd + 1).join('\n'));
    check('src/llm.mjs', FL['src/llm.mjs'], 'llm');
    await Code.save({ status: 'U' });
    Issue.ok(linesRect(iSys + 1, iSys + 3, 1150), '抜粋だけを根拠に・推測しない・根拠の番号');
    await hold(1900);
    const um = Code.findLine(/messages: \[\{ role: 'user'/);
    await Code.reveal(um, 500);
    Issue.ok(linesRect(um, um, 1150), 'AI に送るのは質問と抜粋だけ（文書の全文は送らない）');
    await hold(2000);
    Issue.hide();
    Caption.set('開発サーバー：画面（public/）と POST /api/answer。API キーは .env に');
    await Code.newFile('server.mjs');
    await Code.paste(norm(FL['server.mjs']));
    await Code.save({ status: 'U' });
    const rt = Code.findLine(/req\.url === '\/api\/answer'/);
    Issue.ok(linesRect(rt, rt + 6, 1100), '質問（500 文字まで）と抜粋 3 件 → answer()');
    await hold(1800);
    Issue.hide();
    Caption.set('画面の処理：質問 → 用語の書き足し → 埋め込みと検索（ブラウザー内）→ /api/answer');
    await Code.newFile('public/app.js');
    await Code.paste(norm(ST.appV1));
    await Code.save({ status: 'U' });
    const fa = Code.findLine(/^async function ask\(q\)/);
    await Code.reveal(fa + 6, 500);
    Issue.ok(linesRect(fa, fa + 10, 1150), '検索はブラウザーの中。サーバーには質問と上位 3 件だけ');
    await hold(2200);
    Issue.hide();
    skip('16:28');
    await Code.panel(true);
    await run('npm run dev', R.dev, { noPrompt: true });
    await hold(500);
  });

  /* 7 — the chat page: answers with their sources; a question the rules do not cover → a threshold */
  scene('chat', async () => {
    Caption.step(7);
    Caption.set('ブラウザーで localhost:5173。開発中なので DevTools（ネットワーク）も開いておく');
    await Win.switchTo('browser');
    Net.clear();
    Net.render();
    await Keycap.show(['F12'], 600);
    await DevTools.open(true);
    await Browser.typeUrl('localhost:5173');
    Browser.loading('app', true);
    KD.reset({ built: builtAt });
    Browser.nav('app', { title: '社内ナレッジ窓口', url: 'http://localhost:5173/', page: 'app', fav: 'kd' });
    Net.add(netRows('load'));
    await wait(500);
    Browser.loading('app', false);
    await hover(KD.el('docs'), 800);
    Issue.ok(KD.q('.kd-side'), '資料 3 件・索引 41 チャンク（384 次元）');
    await hold(1700);
    Issue.hide();
    Caption.set('開発用の「検索結果を表示」をオン：見つかったチャンクと類似度も出す');
    const dbg = KD.el('debug');
    await click(dbg, { kind: 'arrow' });
    dbg.checked = true;
    await wait(300);
    // 1st question: the model is loaded on first use
    Caption.set('質問してみる（最初の 1 回は、モデル 118 MB を localhost から読み込む）');
    let el = await ask('d1', { load: true, think: 700 });
    const model = () => Net.rowEl(Net.rows.findIndex((x) => x.r[0] === 'model_quantized.onnx'));
    Caption.set('回答：第20条の表から「11 日」、半日単位も。文末の [1] が根拠の番号');
    Issue.ok(bubbleRect(el, '.kd-ans'), '根拠にもとづく回答');
    await hold(2200);
    Issue.hide();
    await KD.scrollTo(el.querySelector('.kd-src'), 10, 800);
    const sm = el.querySelector('.kd-src summary');
    await hover(sm, 700);
    sm.classList.add('is-hover');
    Issue.ok(sm, '根拠：就業規則 > 第3章 休暇 > 第20条（類似度 0.901）');
    await hold(1900);
    sm.classList.remove('is-hover');
    Issue.hide();
    await KD.scrollTo(el.querySelector('.kd-dbg'), 60, 800);
    Issue.ok(el.querySelector('.kd-dbg'), '検索の上位 3 件（第20条・第21条・第23条）');
    await hold(1600);
    Issue.ok(model, 'モデル 118 MB は localhost から（外部に送らない）');
    await hold(1400);
    Issue.hide();
    // what the page sent to the server
    const ai = Net.rows.findIndex((x) => x.r[0] === 'answer');
    await click(Net.rowEl(ai), { kind: 'arrow' });
    Net.select(ai, Net.payload(R.payload));
    Caption.set('サーバー（→ LLM）に送っているのは、質問と上位 3 件の抜粋だけ');
    Issue.ok(() => { const p = $('.kd-net-d pre'); return p ? screenRect(p) : null; }, 'question と passages（3 件）');
    await hold(2400);
    Issue.hide();
    Net.select(-1, '');
    // a question the rules do not cover
    Caption.set('規程にない質問も試す');
    el = await ask('d4', { think: 700 });
    await KD.scrollTo(el, 10, 800);
    Caption.issue('根拠', '規程にない質問に、関係のない規程が「根拠」として並び、AI も呼んでいる');
    Issue.show(bubbleRect(el, '.kd-src'), '関係のない「根拠」（服務規律・Wi-Fi・リモートワーク）');
    await hold(2600);
    Issue.show(() => Net.rowEl(Net.rows.length - 1), 'AI を呼んでいる（/api/answer）');
    await hold(1600);
    Issue.hide();
    await KD.scrollTo(el.querySelector('.kd-dbg'), 60, 700);
    Caption.set('1 位でも類似度 0.807。規程にある 31 問は、1 位が 0.832 以上だった');
    Issue.show(el.querySelector('.kd-dbg'), '1 位でも 0.807');
    await hold(2000);
    Issue.hide();
    // the scores of questions the rules do not cover
    Caption.set('規程にない質問をまとめて検索してみる（ターミナルをもう 1 つ開く）');
    await Win.switchTo('code');
    await newTerminal();
    await Code.newFile('scripts/ask.mjs');
    await Code.paste(norm(FL['scripts/ask.mjs']));
    await Code.save({ status: 'U' });
    await run([{ direct: 'node scripts/ask.mjs ' }, { paste: R.askQs.map((x) => `"${x}"`).join(' ') }], R.ask, { gap: 60 });
    await termXL(true);
    const qa = await termLine(/^社員食堂の今日のメニューは？/);
    const qb = termEls().pop();
    Caption.set('規程にない 6 問の 1 位は 0.774〜0.844。多くは 0.82 未満');
    Issue.ok(termRect(qa, qb && qb.previousElementSibling), '1 位：0.811・0.811・0.844・0.774・0.842・0.806');
    await hold(2600);
    Issue.hide();
    // the threshold in app.js
    skip('16:41');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('public/app.js');
    Caption.set('0.82 未満は「見つからない」と答えて AI を呼ばない（超えた分は AI への指示で）');
    const imp = "import { renderIndexInfo, renderUser, renderThinking, renderAnswer } from './render.js';";
    await Code.overwrite('renderAnswer }', [{ direct: 'renderAnswer, renderNotFound }' }], { kps: 24 });
    const AF = lines(FL['public/app.js']);
    const t0 = AF.findIndex((l) => l.startsWith('// これより低い類似度'));
    await Code.lineAfter(imp.replace('renderAnswer }', 'renderAnswer, renderNotFound }'), code(AF.slice(t0, t0 + 3), { after: '' }), { kps: 28 });
    const ifl = AF.find((l) => /if \(top\[0\]\.score < THRESHOLD\)/.test(l));
    await Code.lineAfter("const debug = $('debug').checked", [{ direct: ifl.trim() }], { kps: 28 });
    await Code.overwrite('sources: top, debug', [{ direct: 'threshold: THRESHOLD, debug' }], { kps: 26, offset: 14 });
    check('public/app.js', FL['public/app.js'], 'app-threshold');
    await Code.save();
    const th = Code.findLine(/^const THRESHOLD/);
    Issue.ok(linesRect(th - 2, th, 1150), '0.82 未満は「見つからない」（AI を呼ばない）');
    await hold(1900);
    Issue.hide();
    // again
    await Win.switchTo('browser');
    await Browser.reload(async () => { KD.reset({ built: builtAt, debug: true }); Net.clear(); Net.add(netRows('reload')); await wait(300); }, { key: 'F5' });
    Caption.set('再読み込みして、同じ質問をもう一度');
    el = await ask('d4', { notFound: true, think: 900, rows: netRows('q4') });
    Caption.fixed('「見つかりませんでした」と担当部署を案内。AI は呼ばない（answer なし）');
    Issue.ok(bubbleRect(el, '.kd-none'), '見つからない → 担当部署の内線を案内');
    await hold(2400);
    Issue.hide();
    // the glossary in the chat: 残業
    Caption.set('「残業」でも聞いてみる');
    el = await ask('d3', { think: 800, threshold: 0.82 });
    await KD.scrollTo(el, 10, 700);
    Caption.set('「（時間外労働）」を書き足して検索 → 第13条（0.877）：月 45 時間・年 360 時間');
    Issue.ok(bubbleRect(el, '.kd-ans'), '時間外労働の上限（第13条）');
    await hold(2200);
    await KD.scrollTo(el.querySelector('.kd-dbg'), 60, 700);
    Issue.ok(bubbleRect(el, '.kd-dbg .q'), 'query：残業は…？（時間外労働）');
    await hold(1900);
    Issue.hide();
    Caption.allDone();
    Caption.set('規程の該当箇所（文書 > 章 > 条）を根拠に答え、規程にないことは担当部署へ');
    await KD.scrollTo(el.querySelector('.kd-src'), 10, 900);
    await wait(3800);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(ANS) + JSON.stringify(R.demo) + R.askQs.join('') + FL['notes/request.md'],
    async prepare() {
      const tree = [
        ['docs', 'dir', 1], ['docs/it-guide.md'], ['docs/keihi-seisan.md'], ['docs/shugyo-kisoku.md'],
        ['eval', 'dir', 0], ['eval/questions.json'],
        ['node_modules', 'dir', 0],
        ['notes', 'dir', 0], ['notes/request.md'],
        ['public', 'dir', 0], ['public/models', 'dir', 0], ['public/vendor', 'dir', 0], ['public/app.css'], ['public/embed.html'], ['public/embed.js'], ['public/favicon.svg'], ['public/index.html'], ['public/render.js'],
        ['scripts', 'dir', 1], ['scripts/build-index.mjs'], ['scripts/fetch-assets.mjs'],
        ['src', 'dir', 1], ['src/docs.mjs'], ['src/embedder.mjs'], ['src/static.mjs'],
        ['test', 'dir', 1],
        ['.env'], ['.env.example'], ['.gitignore'], ['package-lock.json'], ['package.json'], ['README.md'],
      ];
      // written in the video (the editor starts without them)
      const later = ['src/chunk.mjs', 'src/search.mjs', 'src/synonyms.mjs', 'src/llm.mjs', 'scripts/eval.mjs', 'scripts/ask.mjs', 'scripts/show-chunk.mjs', 'test/chunk.test.mjs', 'public/app.js', 'server.mjs'];
      // never opened in the video (only their names are shown)
      const files = { '.env': '', 'package-lock.json': '', 'public/favicon.svg': '' };
      for (const [p, t] of Object.entries(FL)) if (!later.includes(p)) files[p] = t;
      Code.init(files, tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      await KD.load();
      KD.reset({ built: new Date(2026, 10, 3, 15, 0) });
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
})();
