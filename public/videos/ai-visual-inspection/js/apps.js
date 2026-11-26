/*
 * The station page of this video (外観検査ステーション) on top of the shared kit (shared/kit/kit.js): the project's own
 * public/index.html, app.css and render.js (js/app-src.js, written by tools/snapshots/ai-visual-inspection/build-video.js)
 * in a frame, fed with what the real page judged when it ran (js/runs.js RUNS.station: window.RESULTS of the page in
 * headless Chrome — time, image, anomaly score, the 16×16 heat map, OK / NG, the aligned view — before and after the
 * light fix) and with what its /api/samples returned (the 学習データ view).
 * app.js is not run here: the scenario plays what it does (a frame arrives → judged → current / recent / log / stats).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, A = window.APP;
  const { $ } = D;
  K.Browser.FAV.st = '<img class="br-fav img" src="assets/favicon.svg" alt="">';

  const FRAME_CSS = '.st-nav a.is-hover{color:#e6edf3;background:#1c2733}.log tbody tr.is-new td{background:#2a1618}';

  /** the page as the dev server sends it: app.css inline, render.js as a classic script (its functions on window.ST).
   *  app.js is not run: the scenario plays what it does with the recorded results */
  function pageHtml() {
    const script = `<script>${A.render.replace(/^export /gm, '')}\nwindow.ST = { drawHeat, where, renderCurrent, renderRecent, renderLog, renderStat, renderData };<\/script>`;
    return A.html
      .replace(/<link rel="icon"[^>]*>\n?/, () => '')
      .replace('<img src="favicon.svg" alt="">', () => '<img src="assets/favicon.svg" alt="">')
      .replace('<link rel="stylesheet" href="app.css">', () => `<style>${A.css}</style><style>${FRAME_CSS}</style>`)
      .replace('<script type="module" src="app.js"></script>', () => script);
  }

  const ST = {
    doc: null, api: null, th: 0, items: [], waiting: '',
    load() {
      const f = $('#inspFrame');
      return window.Stage.hold(new Promise((resolve) => {
        f.addEventListener('load', () => resolve(f.contentDocument), { once: true });
        f.srcdoc = pageHtml();
      })).then((d) => {
        this.doc = d;
        this.api = f.contentWindow.ST;
        this.waiting = '<span>準備</span><b>良品の記憶としきい値がまだありません（npm run fit → npm run eval）</b>';
        return d;
      });
    },
    el(id) { return this.doc.getElementById(id); },
    q(sel) { return this.doc.querySelector(sel); },
    /** what app.js's show() does: the nav link, the view */
    view(name) {
      this.doc.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.view === name));
      this.el('view-line').hidden = name !== 'line';
      this.el('view-data').hidden = name !== 'data';
    },
    data(groups) { this.api.renderData(this.el('view-data'), groups); },
    /** the page before the first frame: no model yet (start() returns early) */
    empty() {
      this.items = [];
      this.el('curImg').removeAttribute('src');
      this.el('curHeat').getContext('2d').clearRect(0, 0, 448, 448);
      this.el('curBadge').className = 'badge';
      this.el('curBadge').textContent = '';
      this.el('curInfo').innerHTML = this.waiting;
      this.el('recent').innerHTML = '';
      this.el('log').innerHTML = '';
      this.el('stat').innerHTML = '';
    },
    /** what start() does once the model is there: stats and an empty log, then frames arrive */
    start(th) {
      this.empty();
      this.th = th;
      this.el('curInfo').innerHTML = '';
      this.api.renderStat(this.el('stat'), this.items, th);
      this.api.renderLog(this.el('log'), this.items);
    },
    /** what inspect() does with one judged frame */
    push(it) {
      this.items.unshift(it);
      this.api.renderCurrent(this.doc, it, this.th);
      this.api.renderRecent(this.el('recent'), this.items.slice(0, 8));
      this.api.renderLog(this.el('log'), this.items.filter((x) => x.ng));
      this.api.renderStat(this.el('stat'), this.items, this.th);
    },
    navLink(view) { return this.doc.querySelector(`#nav a[data-view="${view}"]`); },
    logRow(i) { return this.doc.querySelectorAll('#log tr')[i] || null; },
    recent(i) { return this.doc.querySelectorAll('#recent li')[i] || null; },
  };

  window.STA = ST;
})();
