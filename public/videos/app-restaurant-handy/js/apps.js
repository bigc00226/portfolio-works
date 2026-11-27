/*
 * app-restaurant-handy — the pieces of this video around the kit:
 *   TT     VS Code's terminals: PowerShell and the store server's dotnet run — the list at the right
 *   Out    the real output of a command (js/runs.js)
 *   T2     terminal 2: the same Web app in Chrome at phone size (a second Mobile.Snap of the captured screens,
 *          window.APP_SNAPSHOT — tools/snapshots/app-restaurant-handy/capture.js), next to terminal 1 in the phone frame
 */
(function () {
  'use strict';
  const D = window.Demo, R = window.RUNS;
  const { $, esc, wait, clickUi, Keycap } = D;
  const { Term } = window.Kit;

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
    /** 新しいターミナル (Ctrl+Shift+@) */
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
  };

  /** the real output of a command, as terminal lines (an empty line keeps its height) */
  const Out = (key) => R[key].html.map((l) => (l === '' ? ' ' : l));

  /* ------------------------------------------------------------------ terminal 2 (Chrome at phone size) */
  const T2 = {
    snap: null,
    mount() { this.snap = new window.Mobile.Snap(window.APP_SNAPSHOT, $('#t2Host'), { cls: 'mb-sf t2-sf' }); },
    show(key, o) { return this.snap.show(key, o); },
    el(sel) { return this.snap.el(sel); },
    /** a tap on the element showing `text` (a real click of the captured page), then the screen captured after it */
    async tap(text, next, o = {}) {
      const e = typeof text === 'string' ? this.snap.byText(text) : text;
      if (!e) throw new Error('T2: not found ' + text);
      await clickUi(e, { kind: 'hand', after: 120 });
      await wait(o.ms != null ? o.ms : 450);
      if (next) await this.show(next, { anim: o.anim || 'fade' });
      await wait(o.after != null ? o.after : 300);
    },
  };

  window.Lib = { TT, Out, T2 };
})();
