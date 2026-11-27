/*
 * Shared pieces of the mobile-app videos (React Native / Expo …), on top of the kit (shared/kit/kit.js):
 *
 *   Mobile.Snap     captured screens (DOM + CSS: tools/mobile/capture.js, the same format as the WordPress screens) shown
 *                   in iframes inside any box — the phone's screen, a browser page. The pointer works on the real
 *                   elements; clicks never navigate; the text boxes captured with `inputs` can be typed into.
 *   Mobile.Phone    the Android Emulator window (skin 'android': Pixel frame, the emulator's side toolbar) or an iOS
 *                   Simulator-like frame (skin 'ios'), placed right of VS Code / Chrome. Status bar (clock = the video's
 *                   clock), navigation handle, taps with the pointer, drag scrolling, the dev build's loading bar, the
 *                   splash, Android dialogs (Alert.alert, permission prompts) and heads-up notifications — the OS parts
 *                   are reconstructed; the app's screens are the real react-native-web renders.
 *   Mobile.TermTabs several terminals in VS Code's panel (the list on the right: server / expo / powershell …)
 *   Mobile.Expo     the Expo CLI (Metro) output: `npx expo start` with its QR code, opening on Android, bundling, logs
 *   'dock-left'     Win.state(app, 'dock-left'): VS Code / Chrome fill the screen left of the emulator
 *
 * Markup: nothing in index.html — Mobile.Phone.mount() adds the window (#win-<app>) into #desk. Taskbar pin for it in
 * config.js pins: '… ../mobile/android.svg:emu' (Android's robot head, developer.android.com's favicon).
 * Load after shared/kit/kit.js; CSS: shared/mobile/mobile.css (before shared/win11.css).
 *
 *   const P = Mobile.Phone.mount({ snapshot: window.APP_SNAPSHOT, title: 'Android Emulator - Pixel_8_API_35:5554',
 *                                   screen: { w: 412, h: 859 }, scale: 0.92 });
 *   await P.preload(Object.keys(window.APP_SNAPSHOT.pages));
 *   await P.show('menu');                       P.show('item', { anim: 'push' })   (anims: none fade push pop up)
 *   await P.tap('唐揚げ弁当');                   text on the screen (innermost match → its pressable) or 'css:selector'
 *   await P.drag(420);                          scrolls the screen's scroll box by 420 px with a press-and-drag
 *   await P.dialog({ title, message, buttons: ['OK'] });  await P.tapDialog('OK');   (Android's AlertDialog)
 *   await P.notify({ app: 'もちかえり', title: '…', body: '…', icon: 'img.png', color: '#e8590c' });
 *   P.splash({ bg: '#e8590c', img: '…' }); P.devbar('Bundling 54.0%'); P.devbar(false); P.splash(false);
 *   P.airplane(true);                           the status bar's airplane-mode icon (the app's own offline state is its render)
 *
 * IMAGE SCREENS (canvas-rendered apps: Flutter web, Compose for Web/Wasm, Paparazzi / layoutlib / Compose Desktop
 * renders) — added 2026-11-27, backward-compatible: a page of the snapshot that has `img` is a real screenshot of the
 * running app instead of a DOM capture. tools/mobile/capture-image.js writes them (real taps / typing in headless
 * Chrome, the tap regions from Flutter's semantics tree); any other tool may write the same format:
 *
 *   window.APP_SNAPSHOT = { pages: {
 *     home: { img: 'assets/app/home.png',      the screenshot (any scale: shown at w × ih CSS px; `npm run webp` → .webp)
 *             w: 412, h: 859,                  the app area in CSS px (= the capture's viewport), as for DOM pages
 *             regions: { add: { r: [x, y, w, h], label: '作業を記録' }, … },   tap targets (CSS px of the screenshot)
 *             inputs: { qty: { r: [x, y, w, h], font: '16px Roboto', color: '#1d1b20', bg: '#fff' } },   typed into
 *             ih: 1460, fixed: [120, 80],      optional, a long screenshot: image height; the bands that stay put at
 *                                              the top / bottom (app bar, navigation bar) — the rest scrolls
 *             at: 0,                           optional, the long screenshot's first scroll position
 *             edges: { top: '#f7fbf1', bottom: '#eef2e8' } },   the colours at the screenshot's top / bottom edge:
 *                                              Phone.show() gives the status / navigation bar these (mount({ autoBars: false }): off)
 *     …
 *   } };
 *
 *   P.tap('add')                 a region by its name …            P.tap('作業を記録')   … or by its label (exact text)
 *   P.tap(/^保存/)               a region whose label matches      P.tap({ x: 206, y: 640 })   a point of the screen
 *   P.tap('css:[data-region="add"]')   the hotspot element (each region is an invisible <i class="mbi-r">)
 *   P.find('add')                → that element: for Issue frames (screenRect), hover, clickUi — as with DOM pages
 *   P.drag(400)                  scrolls a long screenshot (the band between `fixed`); Snap.scroll works too, and a
 *                                tap on a region below the fold scrolls it into view first (Demo.reveal)
 *   Demo.typeInto(P.snap.typeInto('qty'), '1000')   draws the typing over the screenshot's empty field (the next
 *                                screenshot then shows what the app really rendered)
 *   Mobile.Phone.mount({ …, touch: true })          every tap shows the touch mark (default: only with { touch: true })
 *   ?regions=1 in the video's URL outlines the regions (to check where they are).
 * DOM pages and image pages can be mixed in one snapshot; show(key, { anim }), preload, splash, dialogs, notify … are
 * the same for both.
 */
(function () {
  'use strict';
  const D = window.Demo;
  const { $, $$, esc, wait, screenRect, clickUi, Cursor, Clock, tween, Ease } = D;
  const hold = (p) => (window.Stage ? window.Stage.hold(p) : p);

  /* ================================================================ Win: 'dock-left' (beside the emulator) */
  const state0 = D.Win.state.bind(D.Win);
  D.Win.state = function (app, s) { this.el(app).classList.remove('dock-left'); return state0(app, s); };

  /* ================================================================ Snap: captured screens in iframes */
  const baseHref = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  function parseBlocks(css) {
    const out = [];
    let i = 0;
    while (i < css.length) {
      const open = css.indexOf('{', i);
      if (open < 0) break;
      const sel = css.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
      const body = css.slice(open + 1, j - 1);
      if (/^@(media|supports|layer|container)/.test(sel)) out.push({ sel, children: parseBlocks(body) });
      else out.push({ sel, body });
      i = j;
    }
    return out;
  }
  const DEMO_CSS = `
    *, *::before, *::after { cursor: none !important; }
    html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; } * { scrollbar-width: none; }
    .demo-caret { display: inline-block; width: 1.5px; height: 1.15em; background: currentColor; margin: 0 0 0 1px; vertical-align: -0.2em; animation: demoBlink 1s steps(1) infinite; }
    @keyframes demoBlink { 50% { opacity: 0; } }
    .demo-ime { text-decoration-line: underline; text-decoration-style: dotted; text-decoration-thickness: 1.5px; text-underline-offset: .2em; text-decoration-skip-ink: none; }
    .demo-ime.conv { text-decoration-style: solid; }
    .demo-ime.conv.active { text-decoration-thickness: 3px; background: rgba(56,88,233,.2); }
    [data-demo-input]:empty::before { content: attr(data-demo-placeholder); color: #8c8f94; }
    .pii { filter: blur(5px); } .pii-strong { filter: blur(7px); }
  `;
  const RUNTIME = function () {
    window.__demoHover = (el, on) => {
      document.querySelectorAll('.demo-hover').forEach((n) => n.classList.remove('demo-hover'));
      if (on) for (let n = el; n && n.nodeType === 1; n = n.parentElement) n.classList.add('demo-hover');
    };
    document.addEventListener('click', (ev) => ev.preventDefault(), true);
    document.addEventListener('submit', (ev) => ev.preventDefault(), true);
  };
  /* image screens (see the header): the screenshot, the invisible tap regions, the text boxes the video types into */
  const IMG_CSS = `
    html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: transparent; }
    .mbi { position: relative; overflow: hidden; }
    .mbi-pane { position: absolute; left: 0; right: 0; overflow: hidden; }
    .mbi-scroll { overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    .mbi-inner { position: relative; overflow: hidden; }
    .mbi img { display: block; position: absolute; left: 0; max-width: none; user-select: none; -webkit-user-drag: none; }
    .mbi-r { position: absolute; display: block; }
    .mbi-in { position: absolute; display: flex; align-items: center; box-sizing: border-box; white-space: pre; overflow: hidden; }
    .mbi-in:empty { background: transparent !important; }
    .mbi-debug .mbi-r { outline: 2px solid rgba(255, 0, 64, .75); background: rgba(255, 0, 64, .12); }
  `;
  const px = (n) => `${Math.round(n * 100) / 100}px`;
  function buildImage(page) {
    const w = page.w, h = page.h, ih = Math.max(page.ih || h, h);
    const [T, B] = ih > h ? (page.fixed || [0, 0]) : [0, 0];
    const src = esc(page.img);
    // the panes: [top band, body (scrolls when the screenshot is longer than the screen), bottom band]
    const panes = ih > h
      ? [{ cls: 'mbi-pane', style: `top:0;height:${px(T)}`, y0: 0, y1: T, off: 0 },
        { cls: 'mbi-pane mbi-scroll', style: `top:${px(T)};bottom:${px(B)}`, y0: T, y1: ih - B, off: T, inner: ih - T - B },
        { cls: 'mbi-pane', style: `bottom:0;height:${px(B)}`, y0: ih - B, y1: ih, off: ih - B }].filter((p) => p.y1 > p.y0)
      : [{ cls: 'mbi-pane', style: 'top:0;bottom:0', y0: 0, y1: h, off: 0 }];
    const paneOf = (y, hh) => panes.find((p) => y + hh / 2 >= p.y0 && y + hh / 2 < p.y1) || panes[panes.length - 1];
    const items = panes.map(() => []);
    for (const [name, rg] of Object.entries(page.regions || {})) {
      const [x, y, rw, rh] = rg.r || rg;
      const i = panes.indexOf(paneOf(y, rh));
      items[i].push(`<i class="mbi-r" data-region="${esc(name)}" data-label="${esc(rg.label || '')}" style="left:${px(x)};top:${px(y - panes[i].off)};width:${px(rw)};height:${px(rh)}"></i>`);
    }
    for (const [name, f] of Object.entries(page.inputs || {})) {
      const [x, y, fw, fh] = f.r;
      const i = panes.indexOf(paneOf(y, fh));
      const st = `left:${px(x)};top:${px(y - panes[i].off)};width:${px(fw)};height:${px(fh)};font:${f.font || '16px Roboto, "Noto Sans JP", sans-serif'};color:${f.color || '#1d1b20'};background:${f.bg || 'transparent'};padding:0 ${px((f.pad || [0, 0])[1] || 0)} 0 ${px((f.pad || [0, 0])[0] || 0)};${f.align ? `justify-content:${f.align};` : ''}${f.style || ''}`;
      items[i].push(`<div class="mbi-in" data-demo-input="${esc(name)}" style="${st}"></div>`);
    }
    const body = panes.map((p, i) => {
      const img = `<img src="${src}" alt="" style="top:${px(-p.off)};width:${px(w)};height:${px(ih)}">`;
      const at = p.inner && page.at ? ` data-demo-scroll="0,${page.at}"` : '';
      return p.inner
        ? `<div class="${p.cls}" style="${p.style}"${at}><div class="mbi-inner" style="height:${px(p.inner)}">${img}${items[i].join('')}</div></div>`
        : `<div class="${p.cls}" style="${p.style}">${img}${items[i].join('')}</div>`;
    }).join('');
    const dbg = /[?&]regions=1\b/.test(location.search) ? ' mbi-debug' : '';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(page.title || '')}</title><base href="${baseHref()}">` +
      `<style id="demo-mb">${DEMO_CSS}${IMG_CSS}</style></head><body><div class="mbi${dbg}" style="width:${px(w)};height:${px(h)}">${body}</div>` +
      `<script>(${RUNTIME.toString()})();<\/script></body></html>`;
  }
  async function settle(doc) {
    try { await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 6000))]); } catch (e) { /* no fonts API */ }
    const imgs = [...doc.images].filter((i) => !i.complete);
    await Promise.race([Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))), new Promise((r) => setTimeout(r, 6000))]);
  }

  class Snap {
    /** snapshot: { pages, css } (window.APP_SNAPSHOT …); host: the element the iframes go into; o.cls: their class */
    constructor(snapshot, host, o = {}) {
      this.S = snapshot || { pages: {}, css: {} };
      this.host = host;
      this.o = o;
      this.frames = {};
      this.key = '';
      this.states = {};
      this.data = this.S.data || {};
    }
    has(key) { return !!this.S.pages[key]; }
    page(key) { return this.S.pages[key == null ? this.key : key]; }
    /** the snapshot's :hover / :focus rules, re-targeted at .demo-hover / .demo-focus (the pointer is not a real mouse) */
    stateRules(k) {
      if (this.states[k] != null) return this.states[k];
      const walk = (blocks) => blocks.map((b) => {
        if (b.children) { const inner = walk(b.children); return inner ? `${b.sel}{${inner}}` : ''; }
        if (b.sel.startsWith('@') || !/:(hover|focus)/.test(b.sel)) return '';
        return `${b.sel.replace(/:hover/g, '.demo-hover').replace(/:focus-visible/g, '.demo-focus').replace(/:focus-within/g, '.demo-focus-within').replace(/:focus\b/g, '.demo-focus')}{${b.body}}`;
      }).join('');
      try { this.states[k] = walk(parseBlocks((this.S.css[k] || '').replace(/\/\*[\s\S]*?\*\//g, ''))); } catch (e) { this.states[k] = ''; }
      return this.states[k];
    }
    build(page) {
      if (page.img) return buildImage(page);
      const keys = [];
      let html = page.html.replace(/<link data-demo-css="([0-9a-f]+)"( media="[^"]*")?( data-demo-disabled="")?>/g, (m, k, media, dis) => {
        if (dis) return '';
        keys.push(k);
        return `<style data-css="${k}"${media || ''}>${(this.S.css[k] || '').replace(/<\/style/gi, '<\\/style')}</style>`;
      });
      html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${baseHref()}">`);
      html = html.replace(/<\/head>/i, `<style id="demo-mb">${DEMO_CSS}${keys.map((k) => this.stateRules(k)).join('')}${this.o.css || ''}</style></head>`);
      html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `<script>(${RUNTIME.toString()})();<\/script></body>`);
      return html;
    }
    /** the captured scroll positions — once the frame is laid out (a hidden browser page has no layout yet) */
    restore(iframe, page) {
      const doc = iframe.contentDocument;
      if (!doc || !page || iframe._demoRestored || !iframe.getClientRects().length) return;
      if (page.scroll && (page.scroll[0] || page.scroll[1])) doc.defaultView.scrollTo(page.scroll[0], page.scroll[1]);
      doc.querySelectorAll('[data-demo-scroll]').forEach((e) => { const [x, y] = e.dataset.demoScroll.split(',').map(Number); e.scrollLeft = x; e.scrollTop = y; });
      iframe._demoRestored = true;
    }
    load(iframe, page) {
      return new Promise((resolve) => {
        iframe.addEventListener('load', async function onLoad() {
          iframe.removeEventListener('load', onLoad);
          await settle(iframe.contentDocument);
          resolve(iframe.contentDocument);
        });
        iframe.srcdoc = this.build(page);
      });
    }
    preload(keys) {
      return hold(Promise.all(keys.filter((k) => !this.frames[k]).map((k) => {
        const p = this.S.pages[k];
        if (!p) throw new Error('Snap: no captured screen "' + k + '"');
        const f = document.createElement('iframe');
        f.className = this.o.cls || 'mb-sf';
        f.dataset.snap = k;
        f.title = p.title || k;
        if (this.o.size !== false) { f.style.width = p.w + 'px'; f.style.height = p.h + 'px'; }
        this.host.appendChild(f);
        this.frames[k] = f;
        return this.load(f, p).then((d) => { this.restore(f, p); if (this.o.onLoad) this.o.onLoad(d, k); return d; });
      })));
    }
    /** shows a captured screen (o.anim: none | fade | push | pop | up) → its document */
    async show(key, o = {}) {
      if (!this.frames[key]) await this.preload([key]);
      const f = this.frames[key], prev = this.frames[this.key];
      const anims = ['mb-in-push', 'mb-in-pop', 'mb-in-fade', 'mb-in-up'];
      f.classList.remove(...anims);
      if (o.anim && o.anim !== 'none' && !Clock.ff) { void f.offsetWidth; f.classList.add('mb-in-' + o.anim); }
      f.classList.add('on');
      if (prev && prev !== f) prev.classList.remove('on', ...anims);
      this.key = key;
      this.restore(f, this.S.pages[key]);
      if (o.anim && o.anim !== 'none' && !Clock.ff) await wait(o.ms || 300);
      return f.contentDocument;
    }
    doc(key) { const f = this.frames[key == null ? this.key : key]; return f && f.contentDocument; }
    el(sel, key) { const d = this.doc(key); return d ? d.querySelector(sel) : null; }
    els(sel, key) { const d = this.doc(key); return d ? [...d.querySelectorAll(sel)] : []; }
    /** the element showing exactly `text` (innermost; visible) — o.press: its pressable ([tabindex], role=button …) */
    byText(text, o = {}) {
      const d = this.doc(o.key);
      if (!d) return null;
      const re = text instanceof RegExp ? text : null;
      const match = (e) => { const t = e.textContent.trim(); return re ? re.test(t) : t === text; };
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.ownerDocument.defaultView.getComputedStyle(e).visibility !== 'hidden'; };
      const all = [...d.querySelectorAll(o.sel || 'body *')].filter((e) => match(e) && vis(e));
      const own = all.filter((e) => ![...e.children].some((c) => match(c)));
      const hit = own[o.nth || 0] || null;
      if (!hit || o.press === false) return hit;
      return hit.closest('[tabindex], [role="button"], button, a, label, input') || hit;
    }
    /** a target: 'css:selector' | text | RegExp | element — on an image screen: a region's name or label | RegExp | { x, y } */
    find(what, o = {}) {
      if (what && what.nodeType) return what;
      if (typeof what === 'string' && what.startsWith('css:')) return this.el(what.slice(4), o.key);
      const p = this.page(o.key);
      if (p && p.img) return what && typeof what === 'object' && !(what instanceof RegExp) ? this.point(what, o.key) : this.region(what, o);
      return this.byText(what, o);
    }
    /** image screens: the hotspot of a region (by name, else by label: exact text or RegExp; o.nth) */
    region(what, o = {}) {
      const d = this.doc(o.key);
      if (!d) return null;
      const all = [...d.querySelectorAll('.mbi-r[data-region]')];
      if (typeof what === 'string') { const n = all.find((e) => e.dataset.region === what); if (n) return n; }
      const hits = all.filter((e) => (what instanceof RegExp ? what.test(e.dataset.label) : e.dataset.label === what));
      return hits[o.nth || 0] || null;
    }
    /** image screens: the region names → { label, r } of a screen */
    regions(key) {
      const p = this.page(key);
      return p && p.regions ? Object.fromEntries(Object.entries(p.regions).map(([k, v]) => [k, { label: v.label || '', r: v.r || v }])) : {};
    }
    /** image screens: a hotspot at a point / box of the visible screen ({ x, y } its centre, or { x, y, w, h } a box) */
    point(pt, key) {
      const d = this.doc(key);
      if (!d) return null;
      const w = pt.w || 28, h = pt.h || 28;
      const x = pt.w ? pt.x : pt.x - w / 2, y = pt.h ? pt.y : pt.y - h / 2;
      const root = d.querySelector('.mbi') || d.body;
      let e = root.querySelector(`.mbi-r[data-point="${x},${y},${w},${h}"]`);
      if (!e) {
        e = d.createElement('i');
        e.className = 'mbi-r';
        e.dataset.point = `${x},${y},${w},${h}`;
        e.style.cssText = `left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)};z-index:5`;
        root.appendChild(e);
      }
      return e;
    }
    focus(el, on) {
      if (!el.dataset.demoBlur) el.dataset.demoBlur = el.getAttribute('style') || '';
      el.setAttribute('style', on ? `${el.dataset.demoBlur};${el.dataset.demoFocus || ''}` : el.dataset.demoBlur);
      el.classList.toggle('demo-focus', !!on);
    }
    field(name, key) { return this.el(`[data-demo-input="${name}"]`, key); }
    /** a target for Demo.typeInto(): types into the captured box `name` (o.base: text already in it) */
    typeInto(name, o = {}) {
      const box = this.field(name);
      if (!box) throw new Error('Snap: no text box "' + name + '"');
      const t = D.frameTextTarget(box, o);
      return { ...t, render(text, comp) { t.render(text, comp); box.scrollLeft = box.scrollWidth; } };
    }
    blur(name) { const box = this.field(name); if (!box) return; const c = box.querySelector('.demo-caret'); if (c) c.remove(); this.focus(box, false); }
    /** the box that scrolls on the screen on show (the biggest scrollable one), or the page */
    scroller(key) {
      const d = this.doc(key);
      if (!d) return null;
      const w = d.defaultView;
      let best = null, most = 0;
      d.querySelectorAll('body *').forEach((e) => {
        const extra = e.scrollHeight - e.clientHeight;
        if (extra > most && e.clientHeight > 80 && /(auto|scroll)/.test(w.getComputedStyle(e).overflowY)) { best = e; most = extra; }
      });
      return best || d.scrollingElement;
    }
    async scroll(y, ms = 600, box) {
      const b = box || this.scroller();
      if (!b) return;
      const from = b.scrollTop, to = typeof y === 'number' ? y : y.getBoundingClientRect().top - b.getBoundingClientRect().top + from - 80;
      if (!ms || Clock.ff) { b.scrollTop = to; return; }
      await tween(ms, (k) => { b.scrollTop = from + (to - from) * k; }, Ease.inOut);
    }
  }

  /* ================================================================ Phone: the emulator window */
  const SVG = (d, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true"><path d="${d}"/></svg>`;
  const TOOL = {   // Material icons (Apache-2.0) as the emulator's toolbar draws them
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    min: 'M6 19h12v2H6z',
    power: 'M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z',
    volUp: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
    volDown: 'M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z',
    rotL: 'M7.11 8.53L5.7 7.11C4.8 8.27 4.24 9.61 4.07 11h2.02c.14-.87.49-1.72 1.02-2.47zM6.09 13H4.07c.17 1.39.72 2.73 1.62 3.89l1.41-1.42c-.52-.75-.87-1.59-1.01-2.47zm1.01 5.32c1.16.9 2.51 1.44 3.9 1.61V17.9c-.87-.15-1.71-.49-2.46-1.03L7.1 18.32zM13 4.07V1L8.45 5.55 13 10V6.09c2.84.48 5 2.94 5 5.91s-2.16 5.43-5 5.91v2.02c3.95-.49 7-3.85 7-7.93s-3.05-7.44-7-7.93z',
    rotR: 'M15.55 5.55L11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42l1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z',
    camera: 'M12 15.2A3.2 3.2 0 1 0 12 8.8a3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    zoom: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2z',
    back: 'M17.5 4.5v15L6.5 12z',
    home: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 14a6 6 0 1 1 0-12 6 6 0 0 1 0 12z',
    overview: 'M5 5h14v14H5V5zm2 2v10h10V7H7z',
    more: 'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  };
  const STATUS_ICONS = {
    android: '<span class="mb-net"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 21.5 23.6 7.4C23.1 7 18.6 3.3 12 3.3S.9 7 .4 7.4z"/></svg>' +
      '<svg width="15" height="15" viewBox="0 0 24 24"><path d="M2 22h20V2z"/></svg></span>' +
      '<span class="mb-air"><svg width="17" height="17" viewBox="0 0 24 24"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg></span>' +
      '<svg width="9" height="16" viewBox="0 0 9 16"><rect x="2.5" y="0" width="4" height="2" rx=".6"/><rect x="0" y="1.6" width="9" height="14.4" rx="2"/></svg>',
    ios: '<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
      '<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.6c2.3 0 4.4.9 6 2.4l1.3-1.4A10.6 10.6 0 0 0 8 .6 10.6 10.6 0 0 0 .7 3.6L2 5a8.6 8.6 0 0 1 6-2.4zm0 3.8c1.3 0 2.5.5 3.4 1.3l1.3-1.4A6.8 6.8 0 0 0 8 4.4a6.8 6.8 0 0 0-4.7 1.9l1.3 1.4C5.5 6.9 6.7 6.4 8 6.4zM8 12l2.4-2.6a3.4 3.4 0 0 0-4.8 0z"/></svg>' +
      '<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.2"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" opacity=".4"/></svg>',
  };
  const pad = (n) => String(n).padStart(2, '0');

  const Phone = {
    o: null, win: null, snap: null, el: {},
    /**
     * adds the emulator window into #desk.
     *   app       data-app / #win-<app> (default 'emu');  skin: 'android' | 'ios';  title: the window title
     *   snapshot  the captured screens (window.APP_SNAPSHOT);  screen: { w, h } the app area in CSS px
     *   status    { h, light, bg } status bar (Android 32 px / iOS 54 px);  nav: { h, light, bg } (24 / 34)
     *   scale     the device on screen (0.92 → a 412-wide screen is 379 px);  width: the window width (--mb-w)
     *   touch     true: every tap() shows the touch mark (else only tap(…, { touch: true }))
     */
    mount(o = {}) {
      const skin = o.skin || 'android';
      const app = o.app || 'emu';
      const st = { h: skin === 'ios' ? 54 : 32, bg: '#fff', light: false, ...(o.status || {}) };
      const nv = { h: skin === 'ios' ? 34 : 24, bg: '#fff', light: false, ...(o.nav || {}) };
      const scr = { w: 412, h: 859, ...(o.screen || {}) };
      const scale = o.scale || 0.92;
      this.o = { ...o, skin, app, st, nv, scr, scale };
      if (o.width) document.documentElement.style.setProperty('--mb-w', o.width + 'px');
      const tools = ['close', 'min', '|', 'power', 'volUp', 'volDown', 'rotL', 'rotR', 'camera', 'zoom', '|', 'back', 'home', 'overview', '|', 'more']
        .map((t) => (t === '|' ? '<hr>' : `<span data-tool="${t}">${SVG(TOOL[t])}</span>`)).join('');
      const fullH = st.h + scr.h + nv.h;
      const html = `
        <section class="win mb-emu hidden" id="win-${app}" data-app="${app}" data-skin="${skin}" title="${esc(o.title || '')}">
          <div class="mb-wtitle">${esc(o.title || '')}</div>
          <div class="mb-dev" style="transform: scale(${scale})">
            <div class="mb-bezel">
              <div class="mb-screen" style="width:${scr.w}px;height:${fullH}px">
                <div class="mb-status" style="height:${st.h}px;background:${st.bg}"><span class="mb-time">0:00</span><span class="mb-nicons"></span><span class="mb-sp"></span>${STATUS_ICONS[skin] || STATUS_ICONS.android}</div>
                <div class="mb-app" style="top:${st.h}px;height:${scr.h}px"></div>
                <div class="mb-nav" style="height:${nv.h}px;background:${nv.bg}"><i></i></div>
                <div class="mb-over" style="top:0">
                  <div class="mb-splash"><img alt=""></div>
                  <div class="mb-devbar" style="top:${st.h}px"></div>
                  <div class="mb-scrim"></div>
                  <div class="mb-dialog"></div>
                  <div class="mb-heads"></div>
                </div>
              </div>
              <i class="mb-cam"></i>
            </div>
          </div>
          <nav class="mb-tools">${tools}</nav>
        </section>`;
      $('#desk').insertAdjacentHTML('beforeend', html);
      const win = $('#win-' + app);
      this.win = win;
      const q = (s) => $(s, win);
      this.el = { status: q('.mb-status'), time: q('.mb-time'), nicons: q('.mb-nicons'), app: q('.mb-app'), nav: q('.mb-nav'), over: q('.mb-over'), splash: q('.mb-splash'), devbar: q('.mb-devbar'), scrim: q('.mb-scrim'), dialog: q('.mb-dialog'), heads: q('.mb-heads'), screen: q('.mb-screen'), dev: q('.mb-dev') };
      this.el.status.classList.toggle('light', !!st.light);
      this.el.nav.classList.toggle('light', !!nv.light);
      // the toolbar sits right of the device
      const devW = (scr.w + 20) * scale;
      q('.mb-tools').style.left = (12 + devW + 10) + 'px';
      this.snap = new Snap(o.snapshot, this.el.app, { cls: 'mb-sf', size: false, css: o.css });
      // the status bar clock follows the video's clock
      const tick = () => { const n = window.Win11 && window.Win11.now ? window.Win11.now() : new Date(); this.el.time.textContent = `${n.getHours()}:${pad(n.getMinutes())}`; };
      tick();
      const hook = () => { if (window.Stage) window.Stage.frameFns.add(tick); else requestAnimationFrame(hook); };
      hook();
      return this;
    },
    preload(keys) { return this.snap.preload(keys); },
    async show(key, o = {}) {
      // image screens: the status / navigation bar take the app's own colours at the screenshot's edges (edges: { top, bottom })
      const p = this.snap.page(key);
      if (p && p.img && p.edges && this.o.autoBars !== false) this.bars({ status: p.edges.top, nav: p.edges.bottom });
      const d = await this.snap.show(key, o);
      if (o.after) await wait(o.after);
      return d;
    },
    get key() { return this.snap.key; },
    doc(key) { return this.snap.doc(key); },
    find(what, o) { return this.snap.find(what, o); },
    /** the status bar / navigation bar colours (the app's own colours above / below its screen) */
    bars(o = {}) {
      if (o.status) { this.el.status.style.background = o.status; }
      if (o.nav) { this.el.nav.style.background = o.nav; }
      if (o.light != null) { this.el.status.classList.toggle('light', o.light); this.el.nav.classList.toggle('light', o.light); }
    },
    /** airplane mode (Android skin): the airplane in the status bar instead of Wi-Fi / mobile data */
    airplane(on) { this.el.status.classList.toggle('mb-airplane', !!on); },
    /** a small icon next to the clock (a notification that came in) */
    statusIcon(src) { this.el.nicons.innerHTML = src ? `<img src="${esc(src)}" alt="">` : ''; },
    /** the pointer taps an element of the screen (text / 'css:…' / element) */
    async tap(what, o = {}) {
      const el = this.find(what, o);
      if (!el) { console.warn('[demo] click target missing', what); await wait(300); return null; }
      await clickUi(el, { kind: 'arrow', ...o, after: 0 });
      if (o.touch != null ? o.touch : this.o.touch) this.ripple();
      await wait(o.after != null ? o.after : 160);
      return el;
    },
    async hover(what, holdMs = 700, o = {}) {
      const el = this.find(what, o);
      if (!el) { await wait(holdMs); return null; }
      await D.hoverUi(el, { hold: holdMs, ...o });
      return el;
    },
    /** a touch mark where the pointer is (as with "show taps") */
    ripple() {
      if (Clock.ff) return;
      const r = this.el.screen.getBoundingClientRect(), s = this.o.scale;
      const m = document.createElement('i');
      m.className = 'mb-tap';
      m.style.left = (Cursor.x - r.left) / s + 'px';
      m.style.top = (Cursor.y - r.top) / s + 'px';
      this.el.over.appendChild(m);
      setTimeout(() => m.remove(), 600);
    },
    /** press, drag up by dy (screen px of the app) and let go: the screen's scroll box follows the pointer */
    async drag(dy, o = {}) {
      const box = o.box || this.snap.scroller();
      if (!box) return;
      const r = screenRect(this.el.app), s = this.o.scale;
      const x = r.left + r.width * (o.ax != null ? o.ax : 0.6), y0 = r.top + r.height * (o.ay != null ? o.ay : (dy > 0 ? 0.72 : 0.3));
      Cursor.kind('arrow');
      await Cursor.moveTo(x, y0);
      Cursor.press();
      const from = box.scrollTop, max = box.scrollHeight - box.clientHeight;
      const to = Math.max(0, Math.min(max, from + dy));
      const ms = o.ms || 700;
      await Cursor.moveTo(x, y0 - (to - from) * s, { ms, easing: Ease.inOut, bend: 0, onMove: (px, py) => { box.scrollTop = from + (y0 - py) / s; } });
      box.scrollTop = to;
      Cursor.release();
      await wait(o.after != null ? o.after : 200);
    },
    /** the app's own splash (o.bg, o.img) or false */
    splash(o) {
      const s = this.el.splash;
      if (!o) { s.classList.remove('show'); return; }
      s.style.background = o.bg || '#fff';
      $('img', s).src = o.img || '';
      $('img', s).style.width = $('img', s).style.height = (o.size || 160) + 'px';
      s.classList.add('show');
    },
    /** the dev build's loading bar at the top ('Bundling 54.0%' …) or false */
    devbar(text) {
      const b = this.el.devbar;
      if (text === false || text == null) { b.classList.remove('show'); return; }
      b.innerHTML = text;
      b.classList.add('show');
    },
    /** Android's dialog (Alert.alert / a permission prompt): { title, message, buttons: ['OK'] | ['許可', '許可しない'], icon, center, stack } */
    async dialog(o = {}) {
      const d = this.el.dialog;
      d.className = 'mb-dialog' + (o.center ? ' center' : '');
      d.innerHTML = (o.icon ? `<span class="mb-dic">${o.icon}</span>` : '') + (o.title ? `<h4>${esc(o.title)}</h4>` : '') + (o.message ? `<p>${esc(o.message)}</p>` : '') +
        `<div class="mb-dbtns${o.stack ? ' stack' : ''}">${(o.buttons || ['OK']).map((b) => `<span class="mb-db">${esc(b)}</span>`).join('')}</div>`;
      if (o.accent) d.style.setProperty('--mb-accent', o.accent);
      this.el.over.style.pointerEvents = 'auto';
      this.el.scrim.classList.add('show');
      void d.offsetWidth;
      d.classList.add('show');
      await wait(o.after != null ? o.after : 260);
      return d;
    },
    dialogButton(label) { return [...$$('.mb-db', this.el.dialog)].find((b) => b.textContent === label) || null; },
    async tapDialog(label, o = {}) {
      const b = this.dialogButton(label);
      if (b) await clickUi(b, { kind: 'arrow', ...o, after: 0 });
      await wait(120);
      this.closeDialog();
      await wait(o.after != null ? o.after : 220);
    },
    closeDialog() { this.el.dialog.classList.remove('show'); this.el.scrim.classList.remove('show'); this.el.over.style.pointerEvents = 'none'; },
    /** a heads-up notification from the top: { app, title, body, icon (white glyph), color, when } */
    async notify(o = {}) {
      const h = this.el.heads;
      h.innerHTML = `<span class="mb-hic" style="background:${esc(o.color || '#5f6368')}">${o.icon ? `<img src="${esc(o.icon)}" alt="">` : ''}</span>` +
        `<div><div class="mb-happ">${esc(o.app || '')} • ${esc(o.when || '今')}</div><b>${esc(o.title || '')}</b>${o.body ? `<p>${esc(o.body)}</p>` : ''}</div>`;
      h.style.top = (this.o.st.h + 8) + 'px';
      void h.offsetWidth;
      h.classList.add('show');
      if (o.icon) this.statusIcon(o.icon);
      await wait(o.after != null ? o.after : 450);
      return h;
    },
    hideNotify() { this.el.heads.classList.remove('show'); },
    /** the screen's scroll box (for Snap.scroll / drag) */
    scroller() { return this.snap.scroller(); },
  };

  /* ================================================================ TermTabs: several terminals in VS Code's panel */
  const CI = { terminal: '&#xea85;', server: '&#xeb44;', node: '&#xea85;' };
  const TermTabs = {
    list: [], cur: null, box: null,
    /** items: [{ id, name, cwd }] — the first one is the terminal on show */
    init(items) {
      const T = window.Kit.Term;
      this.list = items.map((t) => ({ busy: false, lines: [], ...t }));
      this.cur = this.list[0];
      T.prompt = `PS ${this.cur.cwd}> `;
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'mb-tlist';
        $('#vsPanel').appendChild(this.box);
      }
      this.render();
    },
    get(id) { return this.list.find((t) => t.id === id); },
    render() {
      $('#vsPanel').classList.toggle('mb-multi', this.list.length > 1);
      this.box.innerHTML = this.list.map((t) => `<div data-term="${esc(t.id)}" class="${t === this.cur ? 'on' : ''}"><span class="ci">${CI[t.icon] || CI.terminal}</span>${esc(t.name)}${t.note ? `<small>${esc(t.note)}</small>` : ''}</div>`).join('');
      const pt = $('.vs-pt-sh');
      if (pt) pt.textContent = this.cur.name;
    },
    /** keeps the terminal on show's buffer, puts `t`'s in Term */
    swap(t) {
      const T = window.Kit.Term;
      this.cur.lines = T.lines;
      this.cur = t;
      T.lines = t.lines;
      T.prompt = `PS ${t.cwd}> `;
      this.render();
      T.render(t.busy ? null : '<span class="caret"></span>');
    },
    /** VS Code's "+" (new terminal) → it is on show */
    async add(item, o = {}) {
      if (o.click !== false) await clickUi($('.vs-pt-r .ci'), { kind: 'arrow', after: 60 });
      const t = { busy: false, lines: [], ...item };
      this.list.push(t);
      this.swap(t);
      await wait(o.after != null ? o.after : 200);
      return t;
    },
    /** clicks a terminal in the list → on show */
    async show(id, o = {}) {
      const t = this.get(id);
      if (!t || t === this.cur) return;
      const row = $(`.mb-tlist [data-term="${CSS.escape(id)}"]`);
      if (row && o.click !== false) await clickUi(row, { kind: 'arrow', after: 40 });
      this.swap(t);
      await wait(o.after != null ? o.after : 150);
    },
    busy(id, on) { const t = this.get(id); if (t) t.busy = on; if (t === this.cur) window.Kit.Term.render(on ? null : '<span class="caret"></span>'); },
    /** output of a terminal (a running server …): on show it prints now; behind, it waits in its buffer */
    async out(id, lines, o = {}) {
      const t = this.get(id);
      if (!t) return;
      if (t === this.cur) { await window.Kit.Term.out(lines, o); window.Kit.Term.render(t.busy ? null : '<span class="caret"></span>'); return; }
      for (const l of lines) if (typeof l === 'string') t.lines.push(l);
    },
  };

  /* ================================================================ Expo: the Expo CLI (Metro) output */
  const Expo = {
    /** `npx expo start` → its lines (o.qr: qrcode-terminal's text, o.url: the dev URL, o.devBuild, o.env: ['.env', 'EXPO_PUBLIC_…']) */
    startLines(o = {}) {
      const k = (key) => `<span class="mb-key">${key}</span>`;
      const env = o.env || [];
      return [
        ...(env.length ? [`<span class="tdim">env: load ${esc(env[0])}</span>`, `<span class="tdim">env: export ${esc(env.slice(1).join(' '))}</span>`] : []),
        `Starting project at ${esc(o.cwd || '')}`,
        'Starting Metro Bundler',
        `<span class="mb-qr">${esc(String(o.qr || '').replace(/\n+$/, ''))}</span>`,
        `<span class="tdim">›</span> Metro waiting on <span class="mb-url">${esc(o.url || '')}</span>`,
        `<span class="tdim">›</span> Scan the QR code above to open the project in a ${o.devBuild ? 'development build' : 'Expo Go'}. <span class="tdim">Learn more: https://expo.fyi/start</span>`,
        '',
        ...(o.devBuild ? [`<span class="tdim">›</span> Using ${k('development build')}`, `<span class="tdim">›</span> Press ${k('s')} <span class="tdim">│</span> switch to Expo Go`, ''] : []),
        `<span class="tdim">›</span> Press ${k('a')} <span class="tdim">│</span> open Android`,
        `<span class="tdim">›</span> Press ${k('w')} <span class="tdim">│</span> open web`,
        '',
        `<span class="tdim">›</span> Press ${k('j')} <span class="tdim">│</span> open debugger`,
        `<span class="tdim">›</span> Press ${k('r')} <span class="tdim">│</span> reload app`,
        `<span class="tdim">›</span> Press ${k('m')} <span class="tdim">│</span> toggle menu`,
        `<span class="tdim">›</span> shift+m <span class="tdim">│</span> more tools`,
        `<span class="tdim">›</span> Press ${k('o')} <span class="tdim">│</span> open project code in your editor`,
        '',
        `<span class="tdim">›</span> Press ${k('?')} <span class="tdim">│</span> show all commands`,
        '',
        'Logs for your project will appear below. <span class="tdim">Press Ctrl+C to exit.</span>',
      ];
    },
    /** pressing `a`: opening the app on the emulator */
    openLines(o = {}) {
      return [`<span class="tdim">›</span> Opening on Android...`, `<span class="tdim">›</span> Opening <span class="mb-url">${esc(o.url || '')}</span> on ${esc(o.device || 'Pixel_8_API_35')}`, `<span class="tdim">›</span> Press ${'<span class="mb-key">?</span>'} <span class="tdim">│</span> show all commands`];
    },
    /** the bundling progress bar in the terminal on show (o.platform, o.entry, o.modules, o.ms: what it says at the end; o.dur: how long it runs) */
    async bundle(o = {}) {
      const T = window.Kit.Term;
      const p = o.platform || 'Android', entry = o.entry || 'index.ts', total = o.modules || 1000;
      const W = 16;
      const line = (ratio) => {
        const n = Math.floor(ratio * W);
        return `<b>${p}</b> <span class="tdim">./</span><b>${esc(entry)}</b> <span class="tg">${'▓'.repeat(n)}</span><span class="tdim">${'░'.repeat(W - n)}</span> <b>${(ratio * 100).toFixed(1).padStart(5)}%</b> <span class="tdim">(${String(Math.round(ratio * total)).padStart(String(total).length)}/${total})</span>`;
      };
      T.lines.push(line(0));
      const i = T.lines.length - 1;
      const steps = Math.max(4, Math.round((o.dur || 2600) / 160));
      for (let s = 1; s <= steps; s++) {
        const r = Math.min(1, (s / steps) ** 0.8);
        T.lines[i] = line(r);
        T.render(null);
        if (o.onProgress) o.onProgress(r);
        await wait((o.dur || 2600) / steps);
      }
      T.lines[i] = Expo.bundledLine(o);
      T.render(null);
    },
    bundledLine(o = {}) { return `<span class="tg">${o.platform || 'Android'} Bundled</span> <span class="tdim">${o.ms || 1000}ms</span> <span class="tdim">${esc(o.entry || 'index.ts')} (${o.modules || 1} module${(o.modules || 1) === 1 ? '' : 's'})</span>`; },
    log(text, kind = 'LOG') { return `<span class="mb-tag">${kind}</span><span class="mb-log">${esc(text)}</span>`; },
  };

  window.Mobile = { Snap, Phone, TermTabs, Expo };
})();
