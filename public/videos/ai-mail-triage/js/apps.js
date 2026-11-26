/*
 * The inbox page of this video (問い合わせ仕分け) on top of the shared kit (shared/kit/kit.js): the project's own
 * public/index.html, app.css and render.js (js/app-src.js, written by tools/snapshots/ai-mail-triage/build-video.js)
 * in a frame, fed with what `npm run triage` really wrote (js/runs.js RUNS.inbox: data/triage.json after the deadline
 * fix and after the full-width fix). The reply drafts (LLM) are reconstructed (js/scenario.js).
 * Blur added in editing: the senders' names and addresses (fictional, but they look personal).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, A = window.APP;
  const { $, tween, Ease } = D;
  K.Browser.FAV.tr = '<img class="br-fav img" src="assets/favicon.svg" alt="">';

  const FRAME_CSS = '.from{filter:blur(5px)}' +
    '.tr-list tbody tr.is-hover td{background:#f7f8ff}.d-draft-h button.is-hover{filter:brightness(1.12)}';

  /** the page as the dev server sends it: app.css inline, render.js as a classic script (its functions on window.TR).
   *  app.js is not run: the scenario plays what it does with the recorded data/triage.json */
  function pageHtml() {
    const script = `<script>${A.render.replace(/^export /gm, '')}\nwindow.TR = { renderSummary, renderNav, renderRows, renderDetail, renderDraft };<\/script>`;
    return A.html
      .replace(/<link rel="icon"[^>]*>\n?/, () => '')
      .replace('<link rel="stylesheet" href="app.css">', () => `<style>${A.css}</style><style>${FRAME_CSS}</style>`)
      .replace('<script type="module" src="app.js"></script>', () => script);
  }
  const RANK = { 高: 0, 中: 1, 低: 2 };

  const TR = {
    doc: null, api: null, empty: '', items: [], filter: 'all', selected: null,
    load() {
      const f = $('#trFrame');
      return window.Stage.hold(new Promise((resolve) => {
        f.addEventListener('load', () => resolve(f.contentDocument), { once: true });
        f.srcdoc = pageHtml();
      })).then((d) => { this.doc = d; this.api = f.contentWindow.TR; this.empty = d.getElementById('detail').innerHTML; return d; });
    },
    el(id) { return this.doc.getElementById(id); },
    q(sel) { return this.doc.querySelector(sel); },
    /** what app.js does on load: the inbox sorted by priority, then the newest first */
    open(items) {
      this.items = items.map((t) => ({ ...t })).sort((a, b) => RANK[a.urgency.level] - RANK[b.urgency.level] || new Date(b.date) - new Date(a.date));
      this.filter = 'all';
      this.selected = null;
      this.el('detail').innerHTML = this.empty;
      this.el('detail').scrollTop = 0;
      this.render();
    },
    render() {
      const f = this.filter;
      const list = this.items.filter((t) => f === 'all' || (f === 'hi' ? t.urgency.level === '高' : t.team === f.slice(5)));
      this.api.renderSummary(this.el('sum'), this.items);
      this.api.renderNav(this.el('nav'), this.items, A.cats, f);
      this.api.renderRows(this.el('rows'), list, A.cats, this.selected);
    },
    item(file) { return this.items.find((t) => t.file === file); },
    row(file) { const t = this.item(file); return t ? this.doc.querySelector(`#rows tr[data-id="${CSS.escape(t.id)}"]`) : null; },
    navLink(key) { return this.doc.querySelector(`#nav a[data-filter="${CSS.escape(key)}"]`); },
    setFilter(key) { this.filter = key; this.render(); },
    /** a click on a row: the row is selected, the detail pane shows the mail */
    select(file) {
      const t = this.item(file);
      this.selected = t.id;
      this.render();
      this.api.renderDetail(this.el('detail'), t, A.cats);
      this.el('detail').scrollTop = 0;
    },
    draft(state) { this.api.renderDraft(this.el('draft'), state); },
    /** the detail pane scrolled (mouse wheel) so that `el` is in view */
    async scrollDetail(el, offset = 20, ms = 800) {
      const box = this.el('detail');
      const max = box.scrollHeight - box.clientHeight;
      const to = Math.min(max, Math.max(0, box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - offset));
      const s = box.scrollTop;
      if (Math.abs(to - s) < 2) return;
      await tween(ms, (e) => { box.scrollTop = s + (to - s) * e; }, Ease.inOut);
    },
  };

  window.TRI = TR;
})();
