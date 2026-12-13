/*
 * Shared pieces of the data-platform videos (data-*), around the kit:
 *   TT     VS Code's terminals (the list at the right of the panel)
 *   Out    the real output of a command (js/runs.js)
 *   S      the scenario's helpers: hoverLine, typeAfter, retype, hole, termRows, termRange, termScroll, again, check …
 *   Con    the Google Cloud console in the browser window (shared/gcp/gcp.js): open, go
 * Each video's scenario: const { TT, Out, S, Con } = window.Data; S.init({ JA, prompt }).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, R = window.RUNS;
  const { $, esc, wait, clickUi, hoverUi, screenRect, Keycap, Caption, Issue } = D;
  const { Term, Code, Browser } = K;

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
    show(name) {
      this.cur.lines = Term.lines;
      this.cur = this.get(name);
      Term.lines = this.cur.lines;
      Term.prompt = this.cur.prompt;
      Term.render(this.cur.input ? '<span class="caret"></span>' : null);
      this.render();
    },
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
    serving(on) { this.cur.input = !on; },
    print(name, lines) {
      const t = this.get(name);
      if (t === this.cur) { Term.lines.push(...lines); Term.render(t.input ? '<span class="caret"></span>' : null); } else t.lines.push(...lines);
    },
  };

  /** VS Code's terminal (xterm.js) puts every character in a cell: a wide one (CJK, full-width) takes exactly 2, a half-width
   *  kana 1 — so a table with Japanese in it lines up. The page's fonts do not, so those characters get a box of 2ch / 1ch. */
  const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
  const cells = (html) => html.replace(/(^|>)([^<]+)/g, (m, a, text) => a + text.replace(/[^\x00-\x7f]/g, (ch) => (WIDE.test(ch) ? `<span class="cw2">${ch}</span>` : /[\uff61-\uff9f]/.test(ch) ? `<span class="cw1">${ch}</span>` : ch)));
  /** the real output of a command, as terminal lines (an empty line keeps its height) */
  const Out = (key) => {
    if (!R[key]) throw new Error('no run: ' + key);
    return R[key].html.map((l) => (l === '' ? ' ' : cells(l)));
  };
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

  /* ------------------------------------------------------------------ the scenario's helpers */
  let JA = {}, UNIT = '    ';
  const S = {
    init(o) { JA = o.JA || {}; UNIT = o.unit || '  '; },
    skip(hhmm) { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); },
    /** the typing script of whole lines; the indent unit is the active file's (Python 4, SQL / YAML / JS 2) */
    code(lines, o = {}) { const f = Code.files[Code.active]; return K.codeScript(lines, JA, { unit: (f && f.indent) || UNIT, ...o }); },
    plain,
    /** a rectangle over lines a..b of the editor */
    linesRect(a, b, w = 1000) {
      return () => {
        const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
        if (!r1 || !r2) return null;
        const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
        return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
      };
    },
    /** lines of the editor from the one containing `a` to the one containing `b` */
    codeRect(a, b, w = 1000) {
      return () => {
        const p = Code.find(a);
        if (!p) return null;
        let j = p.line;
        if (b) { const q = Code.find(b, p.line); if (q) j = q.line; }
        return S.linesRect(p.line, j, w)();
      };
    },
    /** the last terminal lines matching re */
    termRows(re, w = 900, last = 80) {
      return () => {
        const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
        if (!ls.length) return null;
        const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
        return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
      };
    },
    termRange(a, b, w = 900) {
      return () => {
        const ls = [...$('#vsTerm').children];
        let i = -1;
        for (let k = ls.length - 1; k >= 0; k--) if (a.test(ls[k].textContent)) { i = k; break; }
        if (i < 0) return null;
        let j = i;
        while (j < ls.length - 1 && !b.test(ls[j].textContent)) j++;
        const r1 = screenRect(ls[i]), r2 = screenRect(ls[j]);
        return { left: r1.left, top: r1.top, width: w, height: r2.bottom - r1.top };
      };
    },
    async termScroll(re, ms = 700) {
      const box = $('#vsTerm');
      const ls = [...box.children].filter((e) => re.test(e.textContent));
      if (!ls.length) return;
      await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 150 });
      const from = box.scrollTop, to = Math.max(0, ls[ls.length - 1].offsetTop - box.offsetTop - 30);
      await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
    },
    async hoverLine(needle, o = {}) {
      const p = Code.find(needle);
      if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
      await Code.reveal(p.line, 500);
      await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: (o.hold || 1300) + 760 });
    },
    /** types lines after the line containing `needle` */
    async typeAfter(needle, lines, o = {}) {
      const p = Code.find(needle);
      if (!p) throw new Error('not found: ' + needle);
      await Code.reveal(p.line, 500);
      await Code.newLineAfter(p.line);
      await Code.type(S.code(lines, { after: Code.files[Code.active].lines[p.line] }), { kps: o.kps || 22 });
    },
    /** replaces the lines from the one containing `from` to the one containing `to` */
    async retype(from, to, lines, o = {}) {
      const a = Code.find(from).line;
      const L = Code.files[Code.active].lines;
      let b = a;
      while (b < L.length && !(o.exact ? L[b] === to : L[b].includes(to))) b++; // o.exact: the end line is exactly `to` (a `});` at column 0)
      await Code.reveal(a, 500);
      await Code.selectLines(a, b);
      await Code.type(S.code(lines), { kps: o.kps || 26 });
    },
    /** types over the TODO line */
    async hole(lines, o = {}) {
      const todo = Code.find(o.marker || 'TODO').line;
      await Code.reveal(todo, 400);
      await Code.selectLines(todo, todo);
      await Code.type(S.code(lines), { kps: o.kps || 22 });
      if (o.save !== false) await Code.save();
    },
    async collapse(dir) {
      const n = Code.tree.find((x) => x.path === dir);
      if (!n || !n.open) return;
      await clickUi(Code.node(dir), { after: 40 });
      n.open = false;
      Code.renderTree();
      await wait(160);
    },
    /** ↑ Enter: the last command again */
    async again(cmd, out, o = {}) {
      Term.render('<span class="tw2">' + esc(cmd) + '</span><span class="caret"></span>');
      await Keycap.show(['↑'], 500);
      await wait(300);
      D.KeyStrip.special('Enter');
      D.KeyStrip.idleHide(700);
      Term.lines.push(esc(Term.prompt) + '<span class="tw2">' + esc(cmd) + '</span>');
      Term.render(null);
      await Term.out(out, o);
      Term.render(o.noPrompt ? null : '<span class="caret"></span>');
    },
    /** the typed text matches the real file (warned in the console otherwise; checked by the tests of the video) */
    check(path, want, tag) {
      if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); }
    },
    async cmd(cmd, key, o = {}) { await Term.run(cmd, Out(key), { gap: o.gap != null ? o.gap : 60, ...o }); },
  };

  /* ------------------------------------------------------------------ the Google Cloud console in the browser */
  const Con = {
    TAB: 'gcp',
    /** the console's tab (Chrome): mounted once */
    setup(o = {}) {
      Browser.addTab({ id: Con.TAB, title: o.title || '新しいタブ', url: o.url || '', page: o.page || 'blank', fav: o.fav || 'blank' });
      Browser.activate(Con.TAB);
      window.GCP.mount('#gcRoot', { project: o.project || 'mihon-dwh-dev', user: o.user || 'D' });
    },
    nav(title, url) { Browser.nav(Con.TAB, { title, url, page: 'gcp', fav: 'gcloud' }); },
    /** a page change in the console (the tab spins) */
    async go(title, url, render, o = {}) {
      Browser.nav(Con.TAB, { title, url, page: 'gcp', fav: 'gcloud' });
      Browser.loading(Con.TAB, true);
      await wait(o.ms != null ? o.ms : 500);
      render();
      Browser.loading(Con.TAB, false);
      await wait(o.after != null ? o.after : 400);
    },
    el(sel) { return window.GCP.$(sel); },
    async click(sel, o = {}) { const e = typeof sel === 'string' ? Con.el(sel) : sel; await clickUi(e, { kind: o.kind || 'hand', after: o.after != null ? o.after : 80, ...o }); },
    async hover(sel, o = {}) { const e = typeof sel === 'string' ? Con.el(sel) : sel; await hoverUi(e, { hold: o.hold || 900, ...o }); },
    rect(sel, pad = 4) {
      return () => {
        const els = typeof sel === 'function' ? [].concat(sel()) : window.GCP.$$(sel);
        if (!els.length || !els[0]) return null;
        const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
        const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
        return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
      };
    },
  };

  window.Data = { TT, Out, S, Con, plain, cells };
})();
