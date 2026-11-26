/*
 * The screen of this video on top of the shared kit (shared/kit/kit.js):
 *   CR — the dashboard 通話レビュー: the project's own public/index.html, app.css and render.js (js/app-src.js, written
 *        by tools/snapshots/ai-call-summary/build-video.js) in a frame, fed with what `npm run analyze` really wrote
 *        (data/analysis/*.json: the masked transcripts, the sentiment of each turn, the escalation). The summaries (LLM)
 *        are reconstructed (APP.summaries — no API key was used).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, A = window.APP;
  const { $, tween, Ease } = D;
  K.Browser.FAV.cr = '<img class="br-fav img" src="assets/favicon.svg" alt="">';

  const FRAME_CSS = '.cr-item.is-hover{border-color:#b9c4cf}';

  /** the page as the dev server sends it: app.css inline, render.js as a classic script (its functions on window.CR).
   *  app.js is not run: the scenario does what it does (the list from /api/calls, a click opens /api/calls/:id) */
  function pageHtml() {
    const script = `<script>${A.render.replace(/^export /gm, '')}\nwindow.CR = { renderStats, renderList, renderDetail };<\/script>`;
    return A.html
      .replace(/<link rel="icon"[^>]*>\n?/, () => '')
      .replace('<link rel="stylesheet" href="app.css">', () => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap"><style>${A.css}</style><style>${FRAME_CSS}</style>`)
      .replace('<script type="module" src="app.js"></script>', () => script);
  }

  /** a call as GET /api/calls/:id returns it, with the (reconstructed) summary of the LLM */
  const callOf = (id) => ({ ...A.calls[id], summary: A.summaries[id] });
  /** the list as GET /api/calls returns it (server.mjs list()) */
  const listOf = () => Object.keys(A.calls).sort().map((id) => {
    const a = callOf(id);
    return { id, at: a.at, operator: a.operator, seconds: a.seconds, escalation: a.escalation, category: a.summary.category, spark: a.turns.filter((t) => t.who === 'cu').map((t) => t.score) };
  });

  const CR = {
    doc: null, api: null,
    load() {
      const f = $('#crFrame');
      return window.Stage.hold(new Promise((resolve) => {
        f.addEventListener('load', () => resolve(f.contentDocument), { once: true });
        f.srcdoc = pageHtml();
      })).then((d) => { this.doc = d; this.api = f.contentWindow.CR; return d; });
    },
    el(id) { return this.doc.getElementById(id); },
    q(sel) { return this.doc.querySelector(sel); },
    /** the page before it loaded its data */
    blank() {
      this.el('day').textContent = '';
      this.el('stats').innerHTML = '';
      this.el('list').innerHTML = '';
      this.el('detail').innerHTML = '';
    },
    /** what app.js shows: the date, the counts, the list with call `id` open */
    show(id) {
      const calls = listOf();
      this.el('day').textContent = calls[0].at.slice(0, 10).replace(/-/g, '/');
      this.api.renderStats(this.el('stats'), calls);
      this.api.renderList(this.el('list'), calls, id);
      if (id) this.api.renderDetail(this.el('detail'), callOf(id));
      this.el('detail').scrollTop = 0;
    },
    item(id) { return this.q(`.cr-item[data-id="${id}"]`); },
    /** the detail pane scrolled (mouse wheel) so that `el` starts `offset` px below its top */
    async scrollTo(el, offset = 12, ms = 900) {
      const box = this.el('detail');
      const max = box.scrollHeight - box.clientHeight;
      const to = el ? Math.min(max, Math.max(0, box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - offset)) : max;
      const s = box.scrollTop;
      if (Math.abs(to - s) < 2) return;
      await tween(ms, (e) => { box.scrollTop = s + (to - s) * e; }, Ease.inOut);
    },
  };

  window.CR = CR;
})();
