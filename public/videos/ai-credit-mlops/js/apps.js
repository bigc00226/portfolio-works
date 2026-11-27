/*
 * ai-credit-mlops — the pieces of this video around the kit (the patterns of ai-usedcar-price and ai-receipt-ocr):
 *   Web    the browser's two tabs on the captured screens (js/app-snapshot.js, shared/wordpress/wp-frame.js):
 *          'ml' = MLflow (localhost:4830, its own favicon), 'api' = the API's dashboard (localhost:4831)
 *   TT     VS Code's terminals (the shell, MLflow's server, the API's server) — the list at the right of the panel
 *   Out    the real output of a command (js/runs.js)
 *   Py     the Python extension's interpreter in the status bar (shown while a .py file is open)
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.WP_SNAPSHOT, R = window.RUNS;
  const { $, esc, wait, clickUi } = D;
  const { Term, Code, Browser } = K;
  const WP = window.WP;

  /* ------------------------------------------------------------------ the browser's tabs */
  if (S.data.favicon) Browser.FAV.mlflow = `<img class="br-fav img" src="${esc(S.data.favicon)}" alt="">`;
  const Web = {
    cur: {},
    /** shows a captured screen in a tab (o.load: ms the tab spins first, as a page load) */
    async show(tab, key, o = {}) {
      if (o.load) { Browser.loading(tab, true); await wait(o.load); }
      this.cur[tab] = key;
      const doc = await WP.show(key);
      Browser.nav(tab, { title: WP.title(key), url: S.data.urls[key], page: 'wp', fav: tab === 'ml' ? 'mlflow' : 'dev' });
      if (o.load) Browser.loading(tab, false);
      await wait(o.after != null ? o.after : 300);
      return doc;
    },
    /** a tab: its screen comes back when the tab is clicked */
    add(tab, o = {}) {
      Browser.addTab({ id: tab, title: '新しいタブ', url: '', page: 'blank', fav: 'blank', onShow: () => { if (Web.cur[tab]) WP.show(Web.cur[tab]); } }, o);
    },
    el(sel) { return WP.el(sel); },
    els(sel) { return WP.els(sel); },
    /** the last element of the screen on show matching `sel` whose text matches `re` */
    text(sel, re) { return WP.els(sel).filter((e) => re.test(e.textContent.replace(/\s+/g, ' ').trim())).pop() || null; },
    scroll(y, ms) { return WP.scroll(y, ms); },
  };

  /* ------------------------------------------------------------------ VS Code's terminals */
  const TT = {
    list: [], cur: null,
    init(name) { this.list = [{ name, lines: Term.lines, input: true }]; this.cur = this.list[0]; this.render(); },
    render() {
      let el = $('#ttList');
      if (!el) { el = document.createElement('div'); el.id = 'ttList'; el.className = 'tt-list'; $('#vsPanel').appendChild(el); }
      el.innerHTML = this.list.map((t) => `<div class="tt-i${t === this.cur ? ' on' : ''}" data-t="${esc(t.name)}"><span class="ci">&#xea85;</span>${esc(t.name)}</div>`).join('');
      $('#vsPanel').classList.toggle('tt-multi', this.list.length > 1);
      const sh = $('#vsPanel .vs-pt-sh');
      if (sh) sh.textContent = this.cur.name;
    },
    get(name) { return this.list.find((t) => t.name === name); },
    show(name) {
      this.cur.lines = Term.lines;
      this.cur = this.get(name);
      Term.lines = this.cur.lines;
      Term.render(this.cur.input ? '<span class="caret"></span>' : null);
      this.render();
    },
    /** 新しいターミナル (Ctrl+Shift+@) */
    async add(name) {
      await D.Keycap.show(['Ctrl', 'Shift', '@'], 600);
      this.cur.lines = Term.lines;
      const t = { name, lines: [], input: true };
      this.list.push(t);
      this.cur = t;
      Term.lines = t.lines;
      Term.render('<span class="caret"></span>');
      this.render();
      await wait(300);
    },
    async pick(name) { await clickUi($(`.tt-i[data-t="${name}"]`), { after: 60 }); this.show(name); await wait(200); },
    serving(on) { this.cur.input = !on; },
    print(name, lines) {
      const t = this.get(name);
      if (t === this.cur) { Term.lines.push(...lines); Term.render(t.input ? '<span class="caret"></span>' : null); } else t.lines.push(...lines);
    },
  };

  /** the real output of a command, as terminal lines (an empty line keeps its height, as in the terminal) */
  const Out = (key) => R[key].html.map((l) => (l === '' ? ' ' : l));
  /** the plain text of a command's output */
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

  /* ------------------------------------------------------------------ the Python interpreter in the status bar */
  const Py = {
    init(label) {
      const lang = $('#vsLang') && $('#vsLang').parentElement;
      if (!lang || $('#vsPy')) return;
      const el = document.createElement('span');
      el.id = 'vsPy';
      el.className = 'vs-py';
      el.textContent = label;
      lang.parentElement.insertBefore(el, lang.nextSibling);
      const show = Code.show.bind(Code);
      Code.show = (path, o) => { show(path, o); el.classList.toggle('show', /\.py$/.test(path)); };
    },
  };

  window.Cm = { Web, TT, Out, plain, Py };
})();
