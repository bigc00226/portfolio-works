/*
 * sys-library-reserve — the pieces of this video around the kit:
 *   App    the real app's screens (js/site-snapshot.js, captured from the running Django app at each step by
 *          tools/snapshots/sys-library-reserve/capture.js) in frames of their own — the staff's tab (localhost:4710) and
 *          a patron's tab (127.0.0.1:4710) — each page laid out at 1920 px and scaled like the kit's store frame. A step
 *          of a flow shows the page captured at that step: its <body> is swapped in (the app's styles stay).
 *   TT     VS Code's terminals: the database server, the shell (the venv active), the dev server — the list at the right
 *   Out    the real output of a command (js/runs.js)
 */
(function () {
  'use strict';
  const D = window.Demo, S = window.SITE_SNAPSHOT, R = window.RUNS;
  const { $, esc, wait, clickUi, typeInto, screenRect, KeyStrip, Keycap } = D;
  const { Term } = window.Kit;

  /* ------------------------------------------------------------------ the app's screens */
  const FRAMES = { staff: 'apStaff', patron: 'apPatron' };
  const App = {
    cur: {},
    frame(page) { return $('#' + FRAMES[page]); },
    doc(page) { return this.frame(page).contentDocument; },
    $(page, sel) { return this.doc(page).querySelector(sel); },
    fit(page) {
      const f = this.frame(page);
      if (!f) return;
      const fit = f.parentElement, box = fit.parentElement;
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      const s = W / 1920;
      fit.style.width = '1920px';
      fit.style.height = Math.ceil(H / s) + 'px';
      fit.style.transform = `scale(${s})`;
    },
    /** a captured page in the tab's frame (loaded) */
    async load(page, key) {
      this.fit(page);
      const doc = await window.StoreFrame.load(this.frame(page), key, 'pc');
      this.cur[page] = key;
      return doc;
    },
    /** the next step of the same page: the captured <body> of that step */
    swap(page, key) {
      const doc = this.doc(page);
      const m = S.pages[key].pc.match(/<body([^>]*)>([\s\S]*)<\/body>/);
      const cls = (m[1].match(/\bclass="([^"]*)"/) || [])[1];
      doc.body.className = cls || '';
      doc.body.innerHTML = m[2];
      this.cur[page] = key;
      return doc;
    },
    /** scrolls the page in the tab's frame (the mouse wheel) */
    async scroll(page, y, ms = 900) {
      const w = this.frame(page).contentWindow;
      const s = w.scrollY;
      await D.tween(ms, (e) => w.scrollTo(0, s + (y - s) * e), D.Ease.inOut);
    },
    title(key) { return S.titles[key]; },
    url(key) { return S.urls[key]; },
  };
  window.addEventListener('resize', () => Object.keys(FRAMES).forEach((p) => App.fit(p)));

  /** a real <input> of the app: ASCII typed key by key (a password field shows dots by itself) */
  async function inputType(inp, text, o = {}) {
    await clickUi(inp, { kind: 'text', ax: 0.15, after: 60 });
    await D.Ime.setMode(false, true);
    inp.value = '';
    for (const ch of text) { KeyStrip.key(inp.type === 'password' ? '•' : ch); inp.value += ch; await D.kw((1000 / (o.kps || 12)) * (0.55 + Math.random() * 0.9)); }
    KeyStrip.idleHide(600);
  }

  /* ------------------------------------------------------------------ VS Code's terminals */
  const TT = {
    list: [], cur: null,
    init(name) { this.list = [{ name, lines: Term.lines, input: true, prompt: Term.prompt }]; this.cur = this.list[0]; this.render(); },
    render() {
      let el = $('#ttList');
      if (!el) { el = document.createElement('div'); el.id = 'ttList'; el.className = 'tt-list'; $('#vsPanel').appendChild(el); }
      el.innerHTML = this.list.map((t) => `<div class="tt-i${t === this.cur ? ' on' : ''}" data-t="${esc(t.name)}"><span class="ci">&#xea85;</span>${esc(t.name)}</div>`).join('');
      $('#vsPanel').classList.toggle('tt-multi', this.list.length > 1);
      const sh = $('#vsPanel .vs-pt-sh');
      if (sh) sh.textContent = this.cur.name;
    },
    get(name) { return this.list.find((t) => t.name === name); },
    /** shows a terminal (its lines; the prompt unless a server runs in it) */
    show(name) {
      this.cur.lines = Term.lines;
      this.cur = this.get(name);
      Term.lines = this.cur.lines;
      Term.prompt = this.cur.prompt;
      Term.render(this.cur.input ? '<span class="caret"></span>' : null);
      this.render();
    },
    /** 新しいターミナル (Ctrl+Shift+@): the Python extension activates the venv in it */
    async add(name, prompt) {
      await Keycap.show(['Ctrl', 'Shift', '@'], 600);
      this.cur.lines = Term.lines;
      const t = { name, lines: [], input: true, prompt: prompt || Term.prompt };
      this.list.push(t);
      this.cur = t;
      Term.lines = t.lines;
      Term.prompt = t.prompt;
      Term.render('<span class="caret"></span>');
      this.render();
      await wait(300);
    },
    async pick(name) { await clickUi($(`.tt-i[data-t="${name}"]`), { after: 60 }); this.show(name); await wait(200); },
    /** a server started / stopped in the current terminal */
    serving(on) { this.cur.input = !on; },
    /** lines a server printed (also while its terminal is not the one shown) */
    print(name, lines) {
      const t = this.get(name);
      if (t === this.cur) { Term.lines.push(...lines); Term.render(t.input ? '<span class="caret"></span>' : null); } else t.lines.push(...lines);
    },
  };

  /** the real output of a command, as terminal lines (an empty line keeps its height, as in the terminal) */
  const Out = (key) => R[key].html.map((l) => (l === '' ? ' ' : l));

  window.Lib = { App, TT, Out, inputType };
})();
