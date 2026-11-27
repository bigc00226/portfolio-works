/*
 * sys-rent-settlement — the pieces of this video around the kit:
 *   App    the real app's screens (js/site-snapshot.js, captured from the running Laravel app at each step by
 *          tools/snapshots/sys-rent-settlement/capture.js) in a frame of their own, the page laid out at 1920 px and
 *          scaled like the kit's store frame. A step of a flow shows the page captured at that step (its <body> swapped in).
 *   TT     VS Code's terminals: the shell and `php artisan serve` — the list at the right of the panel
 *   Out    the real output of a command (js/runs.js)
 *   PDFV   Chrome's PDF viewer showing the app's 精算書 (js/pdf-view.js: the capture of the real viewer and where its parts are)
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, R = window.RUNS;
  const { $, esc, wait, clickUi, typeInto, screenRect, KeyStrip, Keycap } = D;
  const { Term } = K;

  /* ------------------------------------------------------------------ the app's screens */
  const FRAMES = { app: 'rsApp' };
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
    async load(page, key) {
      this.fit(page);
      const doc = await window.StoreFrame.load(this.frame(page), key, 'pc');
      this.cur[page] = key;
      return doc;
    },
    swap(page, key) {
      const doc = this.doc(page);
      const m = S.pages[key].pc.match(/<body[^>]*>([\s\S]*)<\/body>/);
      doc.body.innerHTML = m[1];
      this.cur[page] = key;
      return doc;
    },
    async scroll(page, y, ms = 900) {
      const w = this.frame(page).contentWindow;
      const s = w.scrollY;
      await D.tween(ms, (e) => w.scrollTo(0, s + (y - s) * e), D.Ease.inOut);
    },
    title(key) { return S.titles[key]; },
  };
  window.addEventListener('resize', () => Object.keys(FRAMES).forEach((p) => App.fit(p)));

  /** a real <input> of the app: ASCII typed key by key */
  async function inputType(inp, text, o = {}) {
    await clickUi(inp, { kind: 'text', ax: 0.15, after: 60 });
    await D.Ime.setMode(false, true);
    inp.value = '';
    for (const ch of text) { KeyStrip.key(ch); inp.value += ch; await D.kw((1000 / (o.kps || 12)) * (0.55 + Math.random() * 0.9)); }
    KeyStrip.idleHide(600);
  }
  /** Japanese into a real <input> of the app (the composition shown in the box) */
  async function imeType(inp, script, o = {}) {
    await clickUi(inp, { kind: 'text', ax: 0.15, ay: 0.4, after: 60 });
    const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    const t = await typeInto({ render(text, comp) { inp.value = text + strip(comp || ''); }, anchor() { return screenRect(inp); } }, script, { kps: o.kps || 11 });
    inp.value = t;
    return t;
  }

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
    async add(name) {
      await Keycap.show(['Ctrl', 'Shift', '@'], 600);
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

  /* ------------------------------------------------------------------ Chrome's PDF viewer */
  const P = window.PDF_VIEW;
  const PDFV = {
    data: P,
    show() {
      $('#pvImg').src = P.img;
      $('#pvSpots').innerHTML = Object.entries(P.spots).filter(([, v]) => v).map(([k, [x, y, w, h]]) => `<div class="pv-spot${k === 'to' ? ' pv-pii' : ''}" data-spot="${k}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`).join('');
    },
    spot(k) { return $(`#pvSpots [data-spot="${k}"]`); },
  };

  window.Rent = { App, TT, Out, PDFV, inputType, imeType };
})();
