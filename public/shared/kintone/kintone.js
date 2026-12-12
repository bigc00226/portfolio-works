/*
 * Shared pieces of the kintone videos (kintone-*), around the kit and shared/data/data.js:
 *   KT.App    the screens of the kintone stand-in (tools/kintone-local — a reconstructed look; js/site-snapshot.js, captured
 *             by tools/snapshots/<id>/capture.js with the video's code running in them) in the browser tab's frame: each
 *             page laid out at 1600 px and scaled to the window. A step of a flow shows the page captured at that step.
 *   KT.go / link / pick / type / ime / inApp   the tab navigated, a link clicked, a <select> picked, text typed into a field
 *   KT.Srv    the stand-in's own lines (js/runs.js srv*) printed into VS Code's second terminal (`npm run kintone`)
 * The tab's icon is kintone's favicon (public/shared/favicons/kintone.ico).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT;
  const { $, wait, clickUi, typeInto, screenRect, KeyStrip } = D;
  const { Browser } = K;
  const WIDTH = 1600;
  const TAB = 'kintone';

  const App = {
    cur: null,
    frame() { return $('#ktApp'); },
    doc() { return this.frame().contentDocument; },
    $(sel) { return this.doc().querySelector(sel); },
    $$(sel) { return [...this.doc().querySelectorAll(sel)]; },
    field(key) { return this.$(`[data-key="${key}"]`); },
    fit() {
      const f = this.frame();
      if (!f) return;
      const fit = f.parentElement, box = fit.parentElement;
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      const s = W / WIDTH;
      fit.style.width = WIDTH + 'px';
      fit.style.height = Math.ceil(H / s) + 'px';
      fit.style.transform = `scale(${s})`;
    },
    async load(key) {
      this.fit();
      const doc = await window.StoreFrame.load(this.frame(), key, 'pc');
      this.cur = key;
      return doc;
    },
    /** the next captured state of the same page (its <body> swapped in) */
    swap(key) {
      const m = S.pages[key].pc.match(/<body[^>]*>([\s\S]*)<\/body>/);
      this.doc().body.innerHTML = m[1].replace(/<script\b[\s\S]*?<\/script>/g, '');
      this.cur = key;
      return this.doc();
    },
    async scroll(y, ms = 900) {
      const w = this.frame().contentWindow;
      const s = w.scrollY;
      await D.tween(ms, (e) => w.scrollTo(0, s + (y - s) * e), D.Ease.inOut);
    },
    /** scrolls so that the element sits at `at` (0..1) of the frame's height */
    async reveal(sel, at = 0.3, ms = 800) {
      const el = typeof sel === 'string' ? this.$(sel) : sel;
      if (!el) return;
      const w = this.frame().contentWindow;
      const y = Math.max(0, el.getBoundingClientRect().top + w.scrollY - w.innerHeight * at);
      await this.scroll(y, ms);
    },
    title(key) { return S.titles[key]; },
    url(key) { return (S.urls[key] || '').replace(/^https?:\/\//, ''); },
  };
  window.addEventListener('resize', () => App.fit());

  /** the tab of the stand-in, mounted once */
  function setup() {
    Browser.FAV.kintone = '<img class="br-fav img" src="../../shared/favicons/kintone.ico" alt="">';
    Browser.addTab({ id: TAB, title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
    Browser.activate(TAB);
    Browser.tab(TAB).onShow = () => App.fit();
  }
  /** the tab navigated to a captured page (the address of the captured page; the tab spins) */
  async function go(key, o = {}) {
    Browser.nav(TAB, { url: o.url || App.url(key), title: App.title(key), page: 'kintone', fav: 'kintone' });
    Browser.loading(TAB, true);
    await wait(o.ms != null ? o.ms : 420);
    await App.load(key);
    Browser.loading(TAB, false);
    await wait(o.after != null ? o.after : 400);
  }
  async function link(sel, key, o = {}) {
    const el = typeof sel === 'string' ? App.$(sel) : sel;
    await clickUi(el, { kind: 'hand', after: 80 });
    await go(key, o);
  }
  /** a field's <select>: clicked, the option picked (its open list is not shown) */
  async function pick(key, value) {
    const s = App.field(key);
    await clickUi(s, { kind: 'hand', after: 160 });
    s.value = value;
    await wait(380);
  }
  /** ASCII typed into a field of the screen, key by key (Tab at the end: the field is left) */
  async function type(key, text, o = {}) {
    const inp = typeof key === 'string' ? App.field(key) : key;
    await clickUi(inp, { kind: 'text', ax: 0.2, after: 60 });
    await D.Ime.setMode(false, true);
    if (o.clear !== false) inp.value = '';
    for (const ch of text) { KeyStrip.key(ch); inp.value += ch; await D.kw((1000 / (o.kps || 12)) * (0.55 + Math.random() * 0.9)); }
    if (o.tab !== false) { KeyStrip.special('Tab'); await wait(160); inp.blur(); }
    KeyStrip.idleHide(600);
  }
  /** Japanese typed into a field through the IME (the composition shown in the box) */
  async function ime(key, script, o = {}) {
    const inp = typeof key === 'string' ? App.field(key) : key;
    await clickUi(inp, { kind: 'text', ax: 0.15, ay: 0.4, after: 60 });
    const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    const t = await typeInto({ render(text, comp) { inp.value = text + strip(comp || ''); }, anchor() { return screenRect(inp); } }, script, { kps: o.kps || 11 });
    inp.value = t;
    if (o.tab !== false) { KeyStrip.special('Tab'); await wait(160); }
    return t;
  }
  /** a rectangle around elements of the screen (from the first match to the last) */
  const inApp = (sel, pad = 4) => () => {
    const els = typeof sel === 'function' ? [].concat(sel()) : App.$$(sel);
    if (!els.length || !els[0]) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };

  /** the stand-in's lines (runs srv*) into its terminal */
  const Srv = {
    name: 'kintone',
    print(key) { window.Data.TT.print(Srv.name, window.Data.Out(key)); },
  };

  window.KT = { App, setup, go, link, pick, type, ime, inApp, Srv, TAB };
})();
