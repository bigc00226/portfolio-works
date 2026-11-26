/*
 * ai-call-summary: writes the video's data from the REAL project and its recorded runs
 *   node tools/snapshots/ai-call-summary/build-video.js
 *
 * The project (a self-developed call-center tool — 通話レビュー) lives outside this repo:
 *   C:/Users/Administrator/Documents/movie-work/ai-call-summary
 *   (node scripts/fetch-assets.mjs / node tools/make-calls.mjs / npm run transcribe / npm run eval:asr / npm run analyze /
 *    npm test / npm run dev)
 * Its .runs/ folder holds what was recorded while developing it for real (node .runs/record.mjs, .runs/record-dev.mjs):
 *   states/asr.v1.js  asr.v2.js  asr.v3.js       public/asr.js as typed in the video (whole channel → 30 s chunks →
 *                                               speech segments, whisper-base), the final one uses whisper-small
 *   states/pii.v1.mjs  pii.test.v1.mjs           the mask before the spoken separators (「の」「、」) and its tests
 *   transcribe-v1/v2/v3.txt transcribe-final.txt npm run transcribe at each stage
 *   test-vad.txt test-pii-v1.txt test-pii-v2.txt npm test
 *   eval-v1.txt eval-v2.txt                      npm run eval:asr (tiny / base / small on the 3 test calls), before / after the repetition guard
 *   masked-v1.txt masked-v2.txt                  node scripts/show-masked.mjs call-01 call-02
 *   analyze.txt                                  npm run analyze (no API key: the summary lines say so)
 *   dev.txt                                      npm run dev while the dashboard was opened in Chrome
 * Writes public/videos/ai-call-summary/js/{files,runs,app-src}.js and assets/favicon.svg (the app's own icon).
 * Reconstructed (and only these): the LLM's summaries (SUMMARIES below) — in the dashboard and in the lines of
 * `npm run analyze` that print them; no API key was used.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const P = 'C:/Users/Administrator/Documents/movie-work/ai-call-summary';
const OUT = path.join(__dirname, '..', '..', '..', 'public', 'videos', 'ai-call-summary', 'js');
const rd = (p) => fs.readFileSync(path.join(P, p), 'utf8').replace(/\r\n/g, '\n');
const lines = (p) => rd(p).replace(/\n+$/, '').split('\n');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// the LLM's summaries (RECONSTRUCTED — written from the masked transcripts that `npm run analyze` produced)
const SUMMARIES = {
  'call-01': {
    category: '配送の遅れ',
    summary: '先週注文した商品が届かないとの問い合わせ。お届け先の地域で配送が遅れており、明日の午前中に届く予定と案内した。明日も届かない場合は、こちらから電話する約束をした。',
    next: '明日の午後に配送状況を確認し、届いていなければお客様へ電話する',
  },
  'call-02': {
    category: '請求（二重の引き落とし）',
    summary: '11 月分 4,980 円が 2 回引き落とされているとの申し出で、重複を確認した。お客様は先月も同じ件で電話しており、強い不満と解約の意向を示して責任者からの連絡を求めた。電話口でカード番号を読み上げたため、オペレーターが案内した。',
    next: '責任者が本日中に折り返し電話する。重複分の返金手続きと、先月の問い合わせ履歴の確認',
  },
  'call-03': {
    category: '住所・メールアドレスの変更',
    summary: '引っ越しに伴うお届け先住所とメールアドレスの変更の依頼。新しい住所とメールアドレスを登録し、次回のお届けから反映されると案内した。',
    next: '対応済み（追加の対応なし）',
  },
};

(async () => {
  const { maskPii } = await import(pathToFileURL(path.join(P, 'src/pii.mjs')).href);

  // --- the code (final state) and the states the video passes through
  const FILES = {};
  for (const p of [
    'package.json', 'README.md', '.env.example', '.gitignore', 'notes/request.md', 'testdata/calls.json', 'calls/index.json', 'data/customers.json',
    'tools/make-calls.mjs', 'tools/g2p-ja.mjs', 'src/wav.mjs', 'src/static.mjs', 'src/browser.mjs', 'src/vad.mjs', 'src/pii.mjs', 'src/escalation.mjs', 'src/llm.mjs',
    'scripts/transcribe.mjs', 'scripts/eval-asr.mjs', 'scripts/show-masked.mjs', 'scripts/analyze.mjs', 'scripts/fetch-assets.mjs',
    'test/wav.test.mjs', 'test/vad.test.mjs', 'test/pii.test.mjs',
    'public/asr.js', 'public/asr.html', 'public/analyze.js', 'public/analyze.html', 'public/tts.js', 'public/tts.html',
    'public/index.html', 'public/app.css', 'public/app.js', 'public/render.js', 'server.mjs',
  ]) FILES[p] = rd(p);
  const STATES = {
    asrV1: rd('.runs/states/asr.v1.js'), asrV2: rd('.runs/states/asr.v2.js'), asrV3: rd('.runs/states/asr.v3.js'), asrV4: rd('.runs/states/asr.v4.js'),
    piiV1: rd('.runs/states/pii.v1.mjs'), piiTestV1: rd('.runs/states/pii.test.v1.mjs'),
  };

  // --- outputs: real text lines; the transcripts as HTML (speaker colours, personal data blurred)
  const customers = JSON.parse(rd('data/customers.json'));
  const NAMES = customers.map((c) => c.name);
  /** a line of a transcript with what maskPii (final) finds blurred (.pii), the speaker coloured */
  function blurLine(l) {
    const found = [];
    for (const n of NAMES) found.push(...maskPii(l, { names: [n] }).found.map((f) => f.value));
    let h = esc(l);
    for (const v of [...new Set(found)].sort((a, b) => b.length - a.length)) {
      const e = esc(v);
      if (h.includes(e)) h = h.split(e).join(`<span class="pii">${e}</span>`);
      else {
        // maskPii works on the NFKC text: find the original span (full-width digits, …)
        const i = l.normalize('NFKC').indexOf(v);
        if (i >= 0 && l.normalize('NFKC') === l) h = esc(l.slice(0, i)) + `<span class="pii">${esc(l.slice(i, i + v.length))}</span>` + esc(l.slice(i + v.length));
      }
    }
    return h.replace(/(オペレーター：)/, '<span class="cr-op">$1</span>').replace(/(お客様：)/, '<span class="cr-cu">$1</span>');
  }
  const RUNS = {};
  for (const k of ['transcribe-v1', 'transcribe-v2', 'transcribe-v3', 'transcribe-final', 'test-vad', 'eval-v1', 'eval-v2', 'test-pii-v1', 'test-pii-v2', 'masked-v1', 'masked-v2', 'analyze', 'dev']) {
    if (!fs.existsSync(path.join(P, `.runs/${k}.txt`))) { console.warn('missing .runs/' + k + '.txt'); continue; }
    const key = k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
    const ls = lines(`.runs/${k}.txt`);
    RUNS[key] = /^transcribe|^masked/.test(k) ? { html: ls.map(blurLine) } : ls;
  }
  // npm run analyze printed 「要約：できませんでした（ANTHROPIC_API_KEY がありません）」(no key) — the video shows the summary
  // the LLM would have returned instead (reconstructed, SUMMARIES)
  if (RUNS.analyze) {
    let cur = null;
    RUNS.analyze = RUNS.analyze.map((l) => {
      const m = l.match(/^(call-\d+) /);
      if (m) cur = m[1];
      if (/^ {2}要約：できませんでした/.test(l)) return `  要約：［${SUMMARIES[cur].category}］${SUMMARIES[cur].summary}`;
      return l;
    });
  }

  // --- the dashboard: its real HTML / CSS / render.js, fed with what npm run analyze wrote (data/analysis/*.json)
  const calls = {};
  for (const f of fs.readdirSync(path.join(P, 'data/analysis')).filter((x) => x.endsWith('.json')).sort()) {
    const a = JSON.parse(rd(`data/analysis/${f}`));
    delete a.summary;   // { error: 'ANTHROPIC_API_KEY がありません' } in the real run → APP.summaries
    calls[a.id] = a;
  }
  const APP = { html: FILES['public/index.html'], css: FILES['public/app.css'], render: FILES['public/render.js'], calls, summaries: SUMMARIES };
  fs.mkdirSync(path.join(OUT, '..', 'assets'), { recursive: true });
  fs.copyFileSync(path.join(P, 'public/favicon.svg'), path.join(OUT, '..', 'assets', 'favicon.svg'));

  const banner = (what) => `/* ${what} — generated by tools/snapshots/ai-call-summary/build-video.js from the real project (do not edit) */\n`;
  fs.writeFileSync(path.join(OUT, 'files.js'), banner("the project's files") + `window.FILES = ${JSON.stringify({ files: FILES, states: STATES })};\n`);
  fs.writeFileSync(path.join(OUT, 'runs.js'), banner('what the commands printed') + `window.RUNS = ${JSON.stringify(RUNS)};\n`);
  fs.writeFileSync(path.join(OUT, 'app-src.js'), banner('the dashboard (public/index.html, app.css, render.js) and data/analysis') + `window.APP = ${JSON.stringify(APP)};\n`);
  console.log('files', Object.keys(FILES).length, '| runs', Object.keys(RUNS).join(' '), '| calls', Object.keys(calls).join(' '));
})();
