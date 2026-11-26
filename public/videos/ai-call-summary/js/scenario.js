/*
 * Timeline: 通話レビュー — a self-developed tool for a call center's quality team: from the call recordings (8 kHz,
 * stereo: operator left / customer right, μ-law) to transcripts, masked personal data, summaries, the customer's
 * sentiment and an escalation flag. All calls are fictional: scripts read by a speech synthesizer (Kokoro-82M) to make
 * test recordings.
 * A slice of the work: the request and the recording format → Whisper in the browser (whole channel: stops at 0:30 →
 * 30 s chunks: times drift, the dialogue's order breaks, a sentence twice) → speech segments (VAD) → the model sizes
 * compared on the test calls (CER) → base → small → the personal-data mask (spoken separators 「の」「、」 escaped it) →
 * sentiment (multilingual classifier), escalation rules, the summary (LLM, masked text only) → the dashboard.
 * The code is the real project (js/files.js); every terminal output is what it printed when run (js/runs.js); the
 * dashboard is its own HTML / CSS / render.js fed with what `npm run analyze` wrote (js/app-src.js, js/apps.js).
 * The LLM's summaries are reconstructed (no API key was used).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS, CR = window.CR;
  const { $, wait, tween, Ease, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const FL = F.files, ST = F.states;
  /** a pause long enough to read a frame / caption */
  const hold = (ms) => wait(ms * 1.25 + 1100);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const lines = (text) => text.replace(/\n+$/, '').split('\n');
  const norm = (t) => t.replace(/\n+$/, '');

  /* ------------------------------------------------ Japanese typed through the IME (code comments, strings) */
  const JA = {
    '声のある区間だけを': { r: 'koenoarukukanndakewo', segs: ['声の', 'ある', '区間', 'だけを'] },
    'つずつ渡す（無音は渡さない・どの区間も': [{ r: 'tsuzutsuwatasu(', segs: ['つずつ', '渡す', '（'] }, { r: 'muonnhawatasanai/donokukannmo', segs: ['無音は', '渡さない', '・', 'どの', '区間も'] }],
    '秒未満）': { r: 'byoumiman)', segs: ['秒', '未満', '）'] },
    '出力の長さは区間の長さまで（数字の読み上げで同じ文字をくり返し続けることがあるため）': [{ r: 'shutsuryokunonagasahakukannnonagasamade(', segs: ['出力の', '長さは', '区間の', '長さまで', '（'] }, { r: 'suujinoyomiagedeonajimojiwo', segs: ['数字の', '読み上げで', '同じ', '文字を'] }, { r: 'kurikaeshitsudukerukotogaarutame)', segs: [{ c: ['繰り返し', 'くり返し'], p: 1 }, '続けることが', 'あるため', '）'] }],
    '［': { r: '[', segs: [{ c: ['「', '［', '【'], p: 1 }] },
    '］': { r: ']', segs: [{ c: ['」', '］', '】'], p: 1 }] },
    '否定的（': { r: 'hiteiteki(', segs: ['否定的', '（'] },
    '以下）な発話が': { r: 'ika)nahatsuwaga', segs: ['以下', '）な', '発話が'] },
    '回以上続いた': { r: 'kaiijoutsuduita', segs: [{ c: ['会', '回', '貝'], p: 1 }, '以上', '続いた'] },
  };
  const code = (ls, o = {}) => K.codeScript(ls, JA, { unit: '  ', ...o });

  /* ------------------------------------------------ what the recorded runs printed (lines to point at, their labels) */
  window.CS = {
    eval: {
      v1Label: 'call-02：tiny 426.6%・base 237.2%・small 224.0%',
      v2Caption: 'くり返しの対策で call-02 も 8.6% に。small は 9.4%（base 18.2%・tiny 40.8%）',
      v2Label: 'small：9.4%（録音 1 分あたり 260.6 秒）',
    },
    final: { good: /今月の請求同じ金額/, caption: 'small：「今月の請求」も正しく。カード番号のくり返しは「4111…」で止まる', label: '「請求」（base では「星球」）' },
    m1: { a: /お客様：はい、090の1234の5678です/, b: /復帳いたします［電話番号］/, caption: '「の」で区切って言った電話番号が伏せられていない（ハイフンの復唱は伏せた）', labelA: 'お客様の電話番号がそのまま', labelB: 'ハイフンの番号は伏せられている' },
    m2: { a: /お客様：はい、［電話番号］です/, b: /お客様：［生年月日］/, caption: 'お客様の電話番号も［電話番号］に。テスト 13 件とも成功', labelA: '［電話番号］', labelB: '生年月日も［生年月日］' },
    an: { caption: 'call-02 は「責任者」と「先月も・何度も」の 2 つの合図で要対応に', label: '要対応（責任者を求める・繰り返しの問い合わせ）' },
    dash: { listLabel: '14:22 の通話：要対応', caption2: '14:22 の通話：二重の引き落とし。責任者を求め、先月も電話している', escLabel: '合図 2 つ：責任者を求める・繰り返しの問い合わせ', chartLabel: '確認のあと -0.31・-0.25・-0.16', addrLabel: '［郵便番号］［住所］：番地まで伏せて保存' },
  };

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
  async function collapse(path) {
    const n = Code.tree.find((x) => x.path === path);
    if (!n || !n.open) return;
    await clickUi(Code.node(path), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(140);
  }
  /** the terminal: a command and what it printed (real lines; `pace` inserts the waits of slow steps) */
  const fmt = (l) => {
    const h = D.esc(l);
    if (/^✔ /.test(l)) return `<span class="tg">${h}</span>`;
    if (/^✖ /.test(l)) return `<span class="tr">${h}</span>`;
    if (/^ℹ /.test(l)) return `<span class="tc">${h}</span>`;
    return h;
  };
  async function run(cmd, out, o = {}) {
    const body = [];
    out.forEach((l, i) => { const w = o.pace && o.pace(l, i); if (w) body.push(w); body.push(o.html ? l : fmt(l)); });
    await Term.run(cmd, body, { kps: 24, gap: o.gap || 80, ...o });
  }
  /** pace of npm run transcribe: Chrome + the model, then each call */
  const trPace = (l) => (/^モデル /.test(l) ? 1500 : /^call-\d+（録音/.test(l) ? 2200 : 0);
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
  async function termLine(re, ms = 700, o = {}) {
    const all = termEls().filter((e) => re.test(e.textContent));
    const el = o.first ? all[0] : all.pop();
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
  /** back to the prompt after scrolling the terminal up */
  const prompt = () => Term.render('<span class="caret"></span>');

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the recording format, the test calls */
  scene('req', async () => {
    Caption.step(1);
    Caption.set('自主開発：通話の録音から、文字起こし・要約・感情・エスカレーションを自動で');
    await Code.openFile('notes/request.md', { top: 0 });
    const r1 = Code.findLine(/^1\. 通話の文字起こし/), r5 = Code.findLine(/^5\. 品質管理/);
    await hover(Code.lineEl(r1), 800, { ax: 0.3 });
    Issue.ok(linesRect(r1, r5, 1000), '文字起こし・個人情報のマスク・要約・感情・画面');
    await hold(2600);
    Issue.hide();
    const p1 = Code.findLine(/^- 録音は録音システム/), p2 = Code.findLine(/^- 録音と文字起こしは社外に出さない/);
    Caption.set('録音は 8 kHz・ステレオ（左 = オペレーター、右 = お客様）。音声は社外に出さない');
    Issue.ok(linesRect(p1, p2, 1150), '8 kHz・ステレオ・μ-law／音声認識は PC の中で');
    await hold(2600);
    Issue.hide();
    Caption.set('テスト用の通話：架空の台本を音声合成で読み上げて作成済み（実際の通話は使わない）');
    await Code.openFile('testdata/calls.json', { top: 0 });
    const t1 = Code.findLine(/"turns": \[/);
    await hover(Code.lineEl(t1 + 1), 700, { ax: 0.35 });
    Issue.ok(linesRect(t1 + 1, t1 + 2, 1150), 'text = 正解の文字起こし（評価に使う）・pron = 読み');
    await hold(2400);
    Issue.hide();
    await Code.openFile('tools/make-calls.mjs', { top: 0 });
    Issue.ok(linesRect(2, 3, 1150), 'Kokoro-82M で読み上げ → 録音システムと同じ形に');
    await hold(2200);
    Issue.hide();
    Caption.set('src/wav.mjs（作成済み）：μ-law を読み、左右のチャンネルに分けて 16 kHz に');
    await Code.openFile('src/wav.mjs', { top: 0 });
    const sp = Code.findLine(/^export function splitForAsr/);
    await Code.reveal(sp + 4, 600);
    Issue.ok(linesRect(sp - 1, sp + 4, 1100), 'オペレーターとお客様を別々に（Whisper の入力は 16 kHz）');
    await hold(2200);
    Issue.hide();
    for (const d of ['calls', 'testdata', 'tools', 'notes']) await collapse(d);
  });

  /* 2 — Whisper in the browser: the whole channel at once → 30 s chunks */
  scene('asr', async () => {
    Caption.step(2);
    Caption.set('文字起こし：Whisper を transformers.js でブラウザーの中（WebAssembly）で動かす');
    skip('19:36');
    const A1 = lines(ST.asrV1);
    const iT = A1.findIndex((l) => l.startsWith('/** 録音（WAV の URL）'));
    await Code.newFile('public/asr.js');
    await Code.paste(A1.slice(0, iT + 1).join('\n'));
    const md = Code.findLine(/^export const MODEL/);
    Issue.ok(linesRect(md, md, 900), 'まずは base（73 MB）');
    await hold(1300);
    Issue.hide();
    Caption.set('チャンネルごとに文字起こしして、区切り（chunks）の時刻の順に並べる');
    await Code.type(code(A1.slice(iT + 1), { after: A1[iT] }), { kps: 28 });
    check('public/asr.js', ST.asrV1, 'asr-v1');
    await Code.save({ status: 'U' });
    const lp = Code.findLine(/const \{ chunks \} = await asr/);
    Issue.ok(linesRect(lp - 1, lp + 1, 1150), '左 = オペレーター・右 = お客様、それぞれ Whisper に');
    await hold(1800);
    Issue.hide();
    Caption.set('Node のスクリプトから、ヘッドレス Chrome でこのページを開いて呼ぶ');
    await Code.newFile('public/asr.html');
    await Code.paste(norm(FL['public/asr.html']));
    await Code.save({ status: 'U' });
    await Code.newFile('scripts/transcribe.mjs');
    await Code.paste(norm(FL['scripts/transcribe.mjs']));
    await Code.save({ status: 'U' });
    const ow = Code.findLine(/const w = await openWorker/);
    Issue.ok(linesRect(ow, ow + 1, 1000), 'モデルも録音も localhost から（社外に送らない）');
    await hold(1800);
    Issue.hide();
    skip('19:44');
    await termXL(true);
    await run('npm run transcribe -- call-02', R.transcribeV1.html, { pace: trPace, html: true });
    const rec = await termLine(/^call-02（録音/);
    const last = await termLine(/最後の発話の終わり/);
    Caption.issue('文字起こし', '録音は 1 分 34 秒あるのに、文字起こしは 0:25 で終わっている');
    Issue.show(termRect(rec), '録音 01:34.7');
    await hold(1500);
    Issue.show(termRect(last), '最後の発話の終わり 00:25.0');
    await hold(2400);
    Issue.hide();
    Caption.set('Whisper が一度に聞けるのは 30 秒まで。長い録音は 30 秒ごとに区切って渡す');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('public/asr.js');
    await Code.overwrite('return_timestamps: true }', [{ direct: 'return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 }' }], { kps: 26 });
    check('public/asr.js', ST.asrV2, 'asr-v2');
    await Code.save();
    const ck = Code.findLine(/chunk_length_s: 30/);
    Issue.ok(linesRect(ck, ck, 1150), '30 秒ごと・前後 5 秒を重ねて');
    await hold(1400);
    Issue.hide();
    skip('19:50');
    await termXL(true);
    Term.lines = [];
    await run('npm run transcribe -- call-02', R.transcribeV2.html, { pace: trPace, html: true });
    await wait(400);
  });

  /* 3 — speech segments (VAD): the right order, no repeated sentence */
  scene('vad', async () => {
    Caption.step(3);
    const ha = await termLine(/そのままの音楽をしています/, 700, { first: true });
    Caption.issue('文字起こし', 'お客様が黙っている間に、言っていない文が出てくる（無音から 4 回）');
    Issue.show(termRect(ha), '無音から出てきた文');
    await hold(2600);
    const mix = await termLine(/何度も同じことを言わせないで/), conf = await termLine(/^ {2}00:35\.8 /);
    Caption.issue('時刻', '0:47 の発言が 0:35 の行に混ざり、会話の順番が入れ替わっている');
    Issue.show(termRect(mix, conf), '「何度も…」は二重の請求を確認したあと（0:47）');
    await hold(2800);
    const loop = await termLine(/4-1-1-1-1/);
    Caption.issue('文字起こし', 'カード番号のところで、同じ文字をくり返し続けている');
    Issue.show(termRect(loop), '「1-1-1-…」のくり返し');
    await hold(2200);
    Issue.hide();
    Caption.set('片方のチャンネルは、相手が話している間ほぼ無音。声のある区間だけを切り出す');
    skip('19:57');
    await termXL(false);
    await Code.panel(false);
    const V = lines(FL['src/vad.mjs']);
    const i0 = V.findIndex((l) => l === '  const segs = [];'), i1 = V.findIndex((l) => l.startsWith('  // 短い切れ目'));
    await Code.newFile('src/vad.mjs');
    await Code.paste(V.slice(0, i0).join('\n'));
    const fl = Code.findLine(/const floor = /);
    Issue.ok(linesRect(fl - 1, fl, 1150), '静かな方から 10% を雑音の大きさに → 12 dB 大きいところが声');
    await hold(1800);
    Issue.hide();
    await Code.type(code(V.slice(i0, i1), { after: V[i0 - 1] }), { kps: 30 });
    await Code.paste('\n' + V.slice(i1).join('\n'));
    check('src/vad.mjs', FL['src/vad.mjs'], 'vad');
    await Code.save({ status: 'U' });
    const mg = Code.findLine(/if \(last && s - last\.end < maxGap/);
    Issue.ok(linesRect(mg - 1, mg + 2, 1150), '息つぎはつなぐ・短い雑音は捨てる・前後に余白');
    await hold(1800);
    Issue.hide();
    Caption.set('テスト：無音の中に音を置いた信号で、区間の位置と、息つぎ・雑音の扱い');
    await Code.newFile('test/vad.test.mjs');
    await Code.paste(norm(FL['test/vad.test.mjs']));
    await Code.save({ status: 'U' });
    skip('20:06');
    await Code.panel(true);
    Term.lines = [];
    await run('npm test', R.testVad);
    const ps = await termLine(/^ℹ pass/);
    Issue.ok(termRect(ps), 'wav・vad のテスト 5 件とも成功');
    await hold(1300);
    Issue.hide();
    // asr.js: one segment at a time
    Caption.set('文字起こしは、発話の区間ごとに 1 つずつ（時刻は区間の位置そのまま）');
    skip('20:10');
    await Code.panel(false);
    await Code.openFile('public/asr.js');
    await Code.lineAfter("import { splitForAsr } from '/src/wav.mjs';", [{ direct: "import { detectSpeech } from '/src/vad.mjs';" }], { kps: 28 });
    const A3 = lines(ST.asrV3);
    const j0 = A3.findIndex((l) => l.startsWith('    // 声のある区間だけ')), j1 = A3.findIndex((l) => l.startsWith('    for (const s of detectSpeech'));
    const s0 = Code.findLine(/const \{ chunks \} = await asr/);
    await Code.selectLines(s0, s0 + 1);
    await Code.type(code(A3.slice(j0, j1 + 4)), { kps: 28 });
    check('public/asr.js', ST.asrV3, 'asr-v3');
    await Code.save();
    const ds = Code.findLine(/for \(const s of detectSpeech/);
    Issue.ok(linesRect(ds - 1, ds + 3, 1150), '無音は渡さない・どの区間も 30 秒未満');
    await hold(1800);
    Issue.hide();
    skip('20:14');
    await termXL(true);
    Term.lines = [];
    await run('npm run transcribe -- call-02', R.transcribeV3.html, { pace: trPace, html: true });
    const q3 = await termLine(/^ {2}00:40\.8 /), a3 = await termLine(/^ {2}00:50\.1 /);
    Caption.fixed('発話ごとに時刻どおり：会話の順番が正しく、無音から出てくる文もない');
    Issue.ok(termRect(q3, a3), '確認 → 二重の請求 → 「何度も…」の順番どおり');
    await hold(2600);
    const st = await termLine(/今月の星球/), cc = await termLine(/4cccc/);
    Caption.issue('認識', 'base では聞き違いが多い（「請求」→「星球」）。カード番号ではくり返しが残る');
    Issue.show(termRect(st), '「請求」→「星球」');
    await hold(2000);
    Issue.show(termRect(cc), '「4cccc…」');
    await hold(2200);
    Issue.hide();
  });

  /* 4 — the model sizes compared on the test calls (CER) → small */
  scene('eval', async () => {
    Caption.step(4);
    Caption.set('評価：テスト用の通話の台本（正解）と比べて、文字誤り率（CER）を出す');
    skip('20:20');
    await termXL(false);
    await Code.panel(false);
    await Code.newFile('scripts/eval-asr.mjs');
    await Code.paste(norm(FL['scripts/eval-asr.mjs']));
    await Code.save({ status: 'U' });
    const ed = Code.findLine(/^function edits\(a, b\)/);
    await Code.reveal(ed - 1, 600);
    Issue.ok(linesRect(ed - 1, ed + 1, 1100), '文字の編集距離 ÷ 正解の文字数 = 文字誤り率');
    await hold(1800);
    const nm = Code.findLine(/^const norm = /);
    await Code.reveal(nm - 1, 500);
    Issue.ok(linesRect(nm - 1, nm, 1150), '句読点・空白は比べない（全角も半角に）');
    await hold(1600);
    Issue.hide();
    skip('20:23');
    await termXL(true);
    Term.lines = [];
    const evalPace = (l) => (/完了$/.test(l) ? 2400 : 0);
    await run('npm run eval:asr', R.evalV1, { pace: evalPace, gap: 60 });
    skip('20:41');
    const hd = await termLine(/^モデル {2,}大きさ/), sm = await termLine(/^whisper-small/);
    Caption.issue('評価', 'call-02 だけ、3 つとも誤り率が 100% 超（くり返しで文字が増え続けるため）');
    Issue.show(termRect(hd, sm), window.CS.eval.v1Label);
    await hold(3000);
    Issue.hide();
    // the guard: the output no longer than the segment, a long repetition cut to 3 and flagged
    Caption.set('対策：出力の長さは区間の長さまで。6 回以上のくり返しは 3 回にして「要確認」');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('public/asr.js');
    const A4 = lines(ST.asrV4);
    const h0 = A4.findIndex((l) => l.startsWith('      // 出力の長さは区間の長さまで')), h1 = A4.findIndex((l) => l.startsWith('      if (t.text) turns.push'));
    const s3 = Code.findLine(/const \{ text \} = await asr\(/);
    await Code.selectLines(s3, s3 + 1);
    await Code.type(code(A4.slice(h0, h1 + 1)), { kps: 30 });
    const cl = A4.findIndex((l) => l.startsWith('/** 6 回以上続くくり返し'));
    const end = Code.files['public/asr.js'].lines.length - 1;
    await Code.clickAt(end, 1);
    await Code.paste('\n\n' + A4.slice(cl).join('\n').replace(/\n+$/, ''));
    check('public/asr.js', ST.asrV4, 'asr-v4');
    await Code.save();
    const mx = Code.findLine(/const max_new_tokens = /);
    Issue.ok(linesRect(mx - 1, mx, 1150), '1 秒あたり 15 トークンまで');
    await hold(1600);
    Issue.hide();
    skip('20:47');
    await termXL(true);
    Term.lines = [];
    await run('npm run eval:asr', R.evalV2, { pace: evalPace, gap: 60 });
    skip('21:05');
    const hd2 = await termLine(/^モデル {2,}大きさ/), sm2 = await termLine(/^whisper-small/);
    Caption.fixed(window.CS.eval.v2Caption);
    Issue.ok(termRect(hd2, sm2), window.CS.eval.v2Label);
    await hold(3200);
    Issue.hide();
    Caption.set('small に切り替える（この PC では録音 1 分に約 4 分。夜間にまとめて処理する）');
    await termXL(false);
    await Code.panel(false);
    await Code.overwrite("whisper-base'", [{ direct: 'small' }], { kps: 20, len: 4, offset: 8 });
    check('public/asr.js', FL['public/asr.js'], 'asr-final');
    await Code.save();
    skip('21:07');
    await termXL(true);
    Term.lines = [];
    await run('npm run transcribe', R.transcribeFinal.html, { pace: trPace, html: true });
    skip('21:16');
    const g = await termLine(window.CS.final.good, 700, { first: true });
    Caption.fixed(window.CS.final.caption);
    Issue.ok(termRect(g), window.CS.final.label);
    await hold(2400);
    Issue.hide();
  });

  /* 5 — the personal-data mask: the spoken separators 「の」「、」 */
  scene('pii', async () => {
    Caption.step(5);
    Caption.set('個人情報のマスク：LLM に送る前・画面に出す前に、番号や住所を［ ］で伏せる');
    skip('21:20');
    await termXL(false);
    await Code.panel(false);
    for (const d of ['public', 'scripts']) await collapse(d);
    const P1 = lines(ST.piiV1);
    const k0 = P1.findIndex((l) => l === '  let t = toHalf(text);'), k1 = P1.findIndex((l) => l === '  for (const name of names) {');
    await Code.newFile('src/pii.mjs');
    await Code.paste(P1.slice(0, k0).join('\n'));
    const ru = Code.findLine(/^const RULES = \[/);
    await Code.reveal(ru + 7, 600);
    Issue.ok(linesRect(ru + 1, ru + 6, 1150), 'メール・カード番号・電話番号・郵便番号・生年月日・住所');
    await hold(2200);
    Issue.hide();
    await Code.type(code(P1.slice(k0, k1), { after: P1[k0 - 1] }), { kps: 28 });
    await Code.paste('\n' + P1.slice(k1).join('\n'));
    check('src/pii.mjs', ST.piiV1, 'pii-v1');
    await Code.save({ status: 'U' });
    Caption.set('お客様の氏名は、顧客情報（CRM）の名前で伏せる（姓だけで呼ばれても）');
    const nl = Code.findLine(/for \(const name of names\)/);
    Issue.ok(linesRect(nl, nl + 5, 1100), '氏名：顧客情報から');
    await hold(1800);
    Issue.hide();
    await Code.newFile('test/pii.test.mjs');
    await Code.paste(norm(ST.piiTestV1));
    await Code.save({ status: 'U' });
    skip('21:27');
    await Code.panel(true);
    Term.lines = [];
    await run('npm test', R.testPiiV1);
    const ps = await termLine(/^ℹ pass/);
    Issue.ok(termRect(ps), 'テスト 12 件とも成功');
    await hold(1200);
    Issue.hide();
    // the real transcripts, masked
    Caption.set('実際の文字起こしで確かめる（伏せた結果を表示する確認用のスクリプト）');
    skip('21:30');
    await Code.panel(false);
    await Code.newFile('scripts/show-masked.mjs');
    await Code.paste(norm(FL['scripts/show-masked.mjs']));
    await Code.save({ status: 'U' });
    await termXL(true);
    Term.lines = [];
    await run('node scripts/show-masked.mjs call-01 call-02', R.maskedV1.html, { html: true, gap: 70 });
    const m1 = await termLine(window.CS.m1.a), m2 = await termLine(window.CS.m1.b);
    Caption.issue('マスク', window.CS.m1.caption);
    Issue.show(termRect(m1), window.CS.m1.labelA);
    await hold(2200);
    Issue.show(termRect(m2), window.CS.m1.labelB);
    await hold(2400);
    Issue.hide();
    Caption.set('話し言葉では「の」「、」で区切って読む。数字の区切りに加える');
    skip('21:34');
    await termXL(false);
    await Code.panel(false);
    await Code.openFile('src/pii.mjs');
    await Code.overwrite('類・空白', [{ r: '/hanashikotobano', segs: ['・', '話し言葉の'] }, { r: '[no][,]', raw: true }], { offset: 4, len: 0, kps: 22 });
    await Code.overwrite("\\\\s]?'", [{ r: ',', raw: true }, { direct: ',' }, { r: 'no', raw: true }], { offset: 3, len: 0, kps: 18 });
    check('src/pii.mjs', FL['src/pii.mjs'], 'pii-v2');
    await Code.save();
    const sl = Code.findLine(/^const SEP/);
    Issue.ok(linesRect(sl - 1, sl, 1000), 'ハイフン・空白・「の」「、」');
    await hold(1400);
    Issue.hide();
    await Code.openFile('test/pii.test.mjs');
    const TT = lines(FL['test/pii.test.mjs']);
    const u0 = TT.findIndex((l) => l.startsWith("test('話し言葉の区切り")), u1 = TT.findIndex((l) => l.startsWith("test('番号ではない数字"));
    const at = Code.findLine(/^test\('番号ではない数字/);
    await Code.clickAt(at, 0);
    await Code.paste(TT.slice(u0, u1).join('\n') + '\n');
    check('test/pii.test.mjs', FL['test/pii.test.mjs'], 'pii-test-v2');
    await Code.save();
    skip('21:38');
    await termXL(true);
    Term.lines = [];
    await run('npm test', R.testPiiV2);
    await wait(300);
    await run('node scripts/show-masked.mjs call-01 call-02', R.maskedV2.html, { html: true, gap: 70 });
    const f1 = await termLine(window.CS.m2.a), f2 = await termLine(window.CS.m2.b);
    Caption.fixed(window.CS.m2.caption);
    Issue.ok(termRect(f1), window.CS.m2.labelA);
    await hold(1800);
    Issue.ok(termRect(f2), window.CS.m2.labelB);
    await hold(2000);
    Issue.hide();
  });

  /* 6 — sentiment, escalation, the summary (LLM), npm run analyze */
  scene('analyze', async () => {
    Caption.step(6);
    Caption.set('感情：発話ごとに多言語の感情分類（ブラウザー内）。positive − negative で −1〜+1');
    skip('21:43');
    await termXL(false);
    await Code.panel(false);
    for (const d of ['test']) await collapse(d);
    await Code.newFile('public/analyze.js');
    await Code.paste(norm(FL['public/analyze.js']));
    await Code.save({ status: 'U' });
    const sc = Code.findLine(/out\.push\(\+\(p\('positive'\)/);
    Issue.ok(linesRect(sc - 2, sc, 1150), '-1（否定的）〜 +1（肯定的）');
    await hold(1800);
    Issue.hide();
    await Code.newFile('public/analyze.html');
    await Code.paste(norm(FL['public/analyze.html']));
    await Code.save({ status: 'U' });
    Caption.set('エスカレーション：言葉の合図（責任者・解約・繰り返し）と、否定的な発話の続き方');
    const E = lines(FL['src/escalation.mjs']);
    const e0 = E.findIndex((l) => l.startsWith('  // 否定的')), e1 = E.findIndex((l) => l.startsWith('  if (maxRun >= 2)'));
    await Code.newFile('src/escalation.mjs');
    await Code.paste(E.slice(0, e0).join('\n'));
    const sg = Code.findLine(/^export const SIGNALS/);
    Issue.ok(linesRect(sg + 1, sg + 4, 1100), '責任者・解約・繰り返し・第三者機関');
    await hold(1800);
    Issue.hide();
    await Code.type(code(E.slice(e0, e1), { after: E[e0 - 1] }), { kps: 28 });
    await Code.paste('\n' + E.slice(e1).join('\n'));
    check('src/escalation.mjs', FL['src/escalation.mjs'], 'escalation');
    await Code.save({ status: 'U' });
    const lv = Code.findLine(/const level = /);
    Issue.ok(linesRect(lv, lv, 1150), '合図 2 つ以上か、平均 -0.5 以下 → 要対応');
    await hold(1800);
    Issue.hide();
    Caption.set('要約（LLM）：送るのは伏せた文字起こしだけ。伏せた情報を復元しないよう指示');
    skip('21:49');
    await Code.newFile('src/llm.mjs');
    await Code.paste(norm(FL['src/llm.mjs']));
    await Code.save({ status: 'U' });
    const sy = Code.findLine(/^const SYSTEM = \[/);
    Issue.ok(linesRect(sy + 1, sy + 3, 1150), '種類・要約・次の対応を JSON で／推測しない');
    await hold(2000);
    const tm = Code.findLine(/const transcript = turns\.map/);
    await Code.reveal(tm + 4, 500);
    Issue.ok(linesRect(tm, tm, 1150), '伏せた文字起こしだけを送る（録音・番号は送らない）');
    await hold(1800);
    Issue.hide();
    Caption.set('まとめて実行：伏せる → 感情 → エスカレーション → 要約 → data/analysis/');
    skip('21:54');
    await Code.newFile('scripts/analyze.mjs');
    await Code.paste(norm(FL['scripts/analyze.mjs']));
    await Code.save({ status: 'U' });
    const mk = Code.findLine(/const masked = joinTurns/);
    Issue.ok(linesRect(mk - 1, mk + 1, 1150), '伏せてから先へ渡す（感情のモデルにも LLM にも）');
    await hold(1800);
    Issue.hide();
    skip('21:57');
    await termXL(true);
    Term.lines = [];
    await run('npm run analyze', R.analyze, { pace: (l) => (/^call-\d+ {2}/.test(l) ? 1500 : /^ {2}要約：/.test(l) ? 1300 : 0), gap: 70 });
    const c2 = await termLine(/^call-02 {2}/), e2 = await termLine(/^ {2}エスカレーション：要対応/);
    Caption.set(window.CS.an.caption);
    Issue.ok(termRect(c2, e2), window.CS.an.label);
    await hold(2800);
    Issue.hide();
  });

  /* 7 — the dashboard */
  scene('dash', async () => {
    Caption.step(7);
    Caption.set('品質管理の画面（作成済み）：本日の通話の一覧と、選んだ通話の詳細');
    skip('22:02');
    await termXL(false);
    Term.lines = [];
    await run('npm run dev', R.dev.slice(0, R.dev.findIndex((l) => /http:\/\/localhost:4650/.test(l)) + 1), { noPrompt: true });
    await hold(400);
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:4650');
    Browser.loading('app', true);
    CR.show('call-02');
    Browser.nav('app', { title: '通話レビュー', url: 'http://localhost:4650/#call-02', page: 'app', fav: 'cr' });
    await wait(500);
    Browser.loading('app', false);
    Issue.ok(CR.item('call-02'), window.CS.dash.listLabel);
    Caption.set(window.CS.dash.caption2);
    await hold(2400);
    Issue.hide();
    const sum = CR.q('.cr-card.sum');
    await hover(sum, 800);
    Issue.ok(sum, '要約（LLM）：伏せた文字起こしから');
    await hold(2600);
    const es = CR.q('.cr-card.esc');
    Issue.ok(es, window.CS.dash.escLabel);
    await hold(2400);
    Issue.hide();
    Caption.set('お客様の感情：二重の請求を確認したあとから下がる（このモデルでは -0.3 前後まで）');
    const ch = CR.q('.cr-chart');
    await CR.scrollTo(ch.closest('.cr-card'), 12, 900);
    await hover(ch, 900, { ax: 0.55 });
    Issue.ok(ch, window.CS.dash.chartLabel);
    await hold(2600);
    Issue.hide();
    Caption.set('文字起こし：個人情報は［ ］で伏せたまま保存・表示（伏せる前の文は残さない）');
    const bd = [...CR.doc.querySelectorAll('.cr-turns li')].find((li) => /［生年月日］/.test(li.textContent));
    await CR.scrollTo(bd, 120, 1000);
    Issue.ok(bd ? bd.querySelector('.cr-pii') : null, '［生年月日］');
    await hold(2200);
    Issue.hide();
    // the other calls
    Caption.set('ほかの通話も確認：住所の変更（16:48）');
    const i3 = CR.item('call-03');
    await click(i3);
    CR.show('call-03');
    await wait(300);
    const addr = [...CR.doc.querySelectorAll('.cr-turns li')].find((li) => /［住所］/.test(li.textContent));
    await CR.scrollTo(addr, 160, 1000);
    Issue.ok(addr, window.CS.dash.addrLabel);
    await hold(2400);
    Issue.hide();
    await CR.scrollTo(CR.q('.cr-dh'), 0, 700);
    Issue.ok(CR.q('.cr-card.esc'), '問題なし（合図なし・感情はおおむね肯定的）');
    await hold(1800);
    Issue.hide();
    const i1 = CR.item('call-01');
    await click(i1);
    CR.show('call-01');
    Caption.allDone();
    Caption.set('録音 → 文字起こし → 伏せる → 感情・エスカレーション・要約 → 品質管理の画面');
    await hold(1200);
    Issue.ok(CR.q('.cr-side'), '本日の通話 3 件：要対応 1');
    await wait(3600);
    Issue.hide();
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(window.APP.summaries) + JSON.stringify(window.APP.calls) + JSON.stringify(R) + FL['notes/request.md'],
    async prepare() {
      const tree = [
        ['calls', 'dir', 1], ['calls/call-01.wav'], ['calls/call-02.wav'], ['calls/call-03.wav'], ['calls/index.json'],
        ['data', 'dir', 0], ['data/customers.json'],
        ['node_modules', 'dir', 0],
        ['notes', 'dir', 1], ['notes/request.md'],
        ['public', 'dir', 0], ['public/models', 'dir', 0], ['public/vendor', 'dir', 0], ['public/app.css'], ['public/app.js'], ['public/favicon.svg'], ['public/index.html'], ['public/render.js'], ['public/tts.html'], ['public/tts.js'],
        ['scripts', 'dir', 1], ['scripts/fetch-assets.mjs'],
        ['src', 'dir', 1], ['src/browser.mjs'], ['src/static.mjs'], ['src/wav.mjs'],
        ['test', 'dir', 1], ['test/wav.test.mjs'],
        ['testdata', 'dir', 1], ['testdata/truth', 'dir', 0], ['testdata/calls.json'],
        ['tools', 'dir', 1], ['tools/g2p-ja.mjs'], ['tools/make-calls.mjs'],
        ['.env'], ['.env.example'], ['.gitignore'], ['package.json'], ['README.md'], ['server.mjs'],
      ];
      // written in the video (the editor starts without them)
      const later = ['public/asr.js', 'public/asr.html', 'scripts/transcribe.mjs', 'src/vad.mjs', 'test/vad.test.mjs', 'scripts/eval-asr.mjs', 'src/pii.mjs', 'test/pii.test.mjs',
        'scripts/show-masked.mjs', 'public/analyze.js', 'public/analyze.html', 'src/escalation.mjs', 'src/llm.mjs', 'scripts/analyze.mjs'];
      // never opened in the video (only their names are shown)
      const files = { '.env': '', 'public/favicon.svg': '', 'calls/call-01.wav': '', 'calls/call-02.wav': '', 'calls/call-03.wav': '' };
      for (const [p, t] of Object.entries(FL)) if (!later.includes(p)) files[p] = t;
      Code.init(files, tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      await CR.load();
      CR.blank();
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
})();
