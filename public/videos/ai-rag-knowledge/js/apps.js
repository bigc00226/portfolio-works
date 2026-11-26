/*
 * The screens of this video on top of the shared kit (shared/kit/kit.js):
 *   KD  — the chat page 社内ナレッジ窓口: the project's own public/index.html, app.css and render.js (js/app-src.js,
 *         written by tools/snapshots/ai-rag-knowledge/build-video.js) in a frame. It is fed with what the real page
 *         found for each question (js/runs.js RUNS.demo: the question embedded in Chrome, the top 3 chunks, their
 *         scores); the LLM's answer texts are reconstructed (js/scenario.js).
 *   Net — DevTools › Network (Fetch/XHR) of that page: the rows recorded from the real page (RUNS.net); the rows of
 *         POST /api/answer (status, size, time) are reconstructed, as the answers are. The request body shown is the
 *         one the real page sent (RUNS.payload).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, A = window.APP, R = window.RUNS;
  const { $, esc, tween, Ease } = D;
  K.Browser.FAV.kd = '<img class="br-fav img" src="assets/favicon.svg" alt="">';

  const FRAME_CSS = '.demo-caret{display:inline-block;width:1.5px;height:1.15em;background:#1d2733;margin:0 1px;vertical-align:-0.2em;animation:dcb 1s steps(1) infinite}@keyframes dcb{50%{opacity:0}}' +
    '.demo-ime{text-decoration:underline dotted 2px;text-underline-offset:4px}.demo-ime.conv{text-decoration-style:solid}.demo-ime.conv.active{text-decoration-thickness:3px;background:rgba(0,91,211,.18)}' +
    '#q.is-focus{border-color:#1f5f8a;box-shadow:0 0 0 3px rgba(31,95,138,.15)}.kd-send.is-hover{filter:brightness(1.15)}.kd-src summary.is-hover{background:#eef3f8}';

  /** the page as the dev server sends it: app.css inline, render.js as a classic script (its functions on window.KD).
   *  app.js is not run: the scenario plays what it does (embedding + search recorded from the real page) */
  function pageHtml() {
    const script = `<script>${A.render.replace(/^export /gm, '')}\nwindow.KD = { renderIndexInfo, renderUser, renderThinking, renderAnswer, renderNotFound };<\/script>`;
    return A.html
      .replace(/<link rel="icon"[^>]*>\n?/, () => '')
      .replace('<link rel="stylesheet" href="app.css">', () => `<style>${A.css}</style><style>${FRAME_CSS}</style>`)
      .replace('<script type="module" src="app.js"></script>', () => script);
  }

  const KD = {
    doc: null, api: null, hello: '',
    load() {
      const f = $('#kdFrame');
      return window.Stage.hold(new Promise((resolve) => {
        f.addEventListener('load', () => resolve(f.contentDocument), { once: true });
        f.srcdoc = pageHtml();
      })).then((d) => { this.doc = d; this.api = f.contentWindow.KD; this.hello = d.getElementById('log').innerHTML; return d; });
    },
    el(id) { return this.doc.getElementById(id); },
    q(sel) { return this.doc.querySelector(sel); },
    /** the page right after (re)loading: the side bar from the index (built at `built`), the greeting */
    reset(o = {}) {
      const log = this.el('log');
      log.innerHTML = this.hello;
      log.scrollTop = 0;
      this.el('q').innerHTML = '';
      this.el('q').classList.remove('is-focus');
      this.el('debug').checked = !!o.debug;
      const ix = A.index;
      const chunks = ix.titles.flatMap(([title, n]) => Array.from({ length: n }, () => ({ title })));
      this.api.renderIndexInfo(this.el('docs'), this.el('indexInfo'), { model: ix.model, dims: ix.dims, built: o.built || new Date(), chunks });
    },
    debugOn() { return this.el('debug').checked; },
    user(text) { return this.api.renderUser(this.el('log'), text); },
    thinking() { return this.api.renderThinking(this.el('log')); },
    /** renderAnswer with the recorded search result of run `k` and an answer text */
    answer(el, k, text, o = {}) {
      const run = R.demo[k];
      this.api.renderAnswer(el, { answer: text, sources: run.top, threshold: o.threshold || 0, debug: this.debugOn() ? { query: run.query, top: run.top } : null });
    },
    notFound(el, k) {
      const run = R.demo[k];
      this.api.renderNotFound(el, { best: run.top[0], debug: this.debugOn() ? { query: run.query, top: run.top } : null });
    },
    bots() { return [...this.doc.querySelectorAll('.kd-msg.bot')]; },
    lastBot() { const b = this.bots(); return b[b.length - 1] || null; },
    /** the chat log scrolled (mouse wheel) so that `el` starts `offset` px below its top (or to the end) */
    async scrollTo(el, offset = 16, ms = 900) {
      const log = this.el('log');
      const max = log.scrollHeight - log.clientHeight;
      const to = el ? Math.min(max, Math.max(0, log.scrollTop + el.getBoundingClientRect().top - log.getBoundingClientRect().top - offset)) : max;
      const s = log.scrollTop;
      if (Math.abs(to - s) < 2) return;
      await tween(ms, (e) => { log.scrollTop = s + (to - s) * e; }, Ease.inOut);
    },
  };

  /* ===================================================================== DevTools › Network (Fetch/XHR) */
  const size = (b) => (b < 1000 ? `${b} B` : b < 1e6 ? `${(b / 1000).toFixed(1)} kB` : `${(b / 1e6).toFixed(1)} MB`);
  const time = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`);
  const s = (v) => `<i>"${esc(v)}"</i>`;
  const Net = {
    rows: [], sel: -1, detail: '',
    clear() { this.rows = []; this.sel = -1; this.detail = ''; },
    /** rows: [name, status, type, initiator, bytes, ms]; only fetch / XHR are listed (the filter is on) */
    add(rows) { for (const r of rows) if (r[2] === 'fetch' || r[2] === 'xhr') this.rows.push({ r, fresh: true }); this.render(); this.rows.forEach((x) => { x.fresh = false; }); },
    select(i, detail) { this.sel = i; this.detail = detail || ''; this.render(); },
    rowEl(i) { return document.querySelectorAll('.kd-net tbody tr')[i] || null; },
    render() {
      const body = this.rows.map((x, i) => `<tr class="${i === this.sel ? 'sel' : ''}${x.fresh ? ' new' : ''}">${[x.r[0], x.r[1], x.r[2], x.r[3], size(x.r[4]), time(x.r[5])].map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
      const html = `<div class="kd-net"><div class="kd-net-l">
        <div class="kd-net-f"><span class="box">フィルタ</span><span class="t">すべて</span><span class="t on">Fetch/XHR</span><span class="t">ドキュメント</span><span class="t">CSS</span><span class="t">JS</span><span class="t">フォント</span><span class="t">画像</span><span class="t">メディア</span><span class="t">Wasm</span><span class="t">その他</span></div>
        <div class="kd-net-tb"><table><colgroup><col class="c-name"><col class="c-st"><col class="c-ty"><col class="c-in"><col class="c-sz"><col class="c-tm"></colgroup>
          <thead><tr><th>名前</th><th>ステータス</th><th>タイプ</th><th>開始元</th><th>サイズ</th><th>時間</th></tr></thead><tbody>${body}</tbody></table></div></div>
        ${this.detail ? `<div class="kd-net-d">${this.detail}</div>` : ''}</div>`;
      K.DevTools.panel('network', html);
    },
    /** the request body of POST /api/answer (what the page sends: the question and the top 3 chunks) */
    payload(p) {
      const item = (c, i, open) => open
        ? `  ▼ ${i}: {id: ${s(c.id)}, doc: ${s(c.doc)}, …}\n      <b>id</b>: ${s(c.id)}\n      <b>heading</b>: ${s(c.heading)}\n      <b>text</b>: ${s(c.text.split('\n').slice(1).join(' ').slice(0, 54) + '…')}\n      <b>score</b>: <u>${c.score}</u>`
        : `  ▶ ${i}: {id: ${s(c.id)}, heading: ${s(c.heading)}, …}`;
      return `<div class="tabs"><span>ヘッダー</span><span class="on">ペイロード</span><span>プレビュー</span><span>レスポンス</span><span>開始元</span><span>タイミング</span></div>
        <pre>▼ リクエスト ペイロード\n▼ {question: ${s(p.question.slice(0, 18) + '…')}, passages: [{…}, {…}, {…}]}\n  <b>question</b>: ${s(p.question)}\n▼ <b>passages</b>: [{…}, {…}, {…}]\n${p.passages.map((c, i) => item(c, i, i === 0)).join('\n')}</pre>`;
    },
    /** the response of POST /api/answer (reconstructed: the LLM's answer) */
    preview(answer) {
      return `<div class="tabs"><span>ヘッダー</span><span>ペイロード</span><span class="on">プレビュー</span><span>レスポンス</span><span>開始元</span><span>タイミング</span></div>
        <pre>▼ {answer: ${s(answer.slice(0, 16) + '…')}}\n  <b>answer</b>: ${s(answer.replace(/\n/g, '\\n'))}</pre>`;
    },
  };

  window.KD = KD;
  window.KDNet = Net;
})();
