/*
 * ai-parts-counting — the pieces of this video around the kit (the same pattern as ai-churn-predict):
 *   App    the inspection station (js/site-snapshot.js, captured from the running app by
 *          tools/snapshots/ai-parts-counting/capture.js) in a frame of its own, laid out at 1920 px and scaled like the
 *          kit's store frame
 *   TT     VS Code's terminals (the shell, the line page's server) — the list at the right of the panel
 *   Out    the real output of a command (js/runs.js)
 *   Py     the Python extension's interpreter in the status bar (shown while a .py file is open)
 *   Img    VS Code's image preview: the pictures the project wrote (data/images/*.jpg, shown from assets/*.webp) at their own
 *          size, shrunk to fit; the status bar shows the real size and bytes of the file
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, R = window.RUNS;
  const { $, esc, wait, clickUi } = D;
  const { Term, Code } = K;

  /* ------------------------------------------------------------------ the line page */
  const FRAMES = { app: 'apApp' };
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
    async scroll(page, y, ms = 900) {
      const w = this.frame(page).contentWindow;
      const s = w.scrollY;
      await D.tween(ms, (e) => w.scrollTo(0, s + (y - s) * e), D.Ease.inOut);
    },
    title(key) { return S.titles[key]; },
    url(key) { return 'localhost:4811' + S.pages[key].url.replace(/^\/$/, ''); },
  };
  window.addEventListener('resize', () => Object.keys(FRAMES).forEach((p) => App.fit(p)));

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

  /* ------------------------------------------------------------------ VS Code's image preview */
  const Img = {
    files: {},
    init() {
      const ed = $('#vsEditor');
      const v = document.createElement('div');
      v.id = 'vsImg';
      v.className = 'vs-imgv';
      v.innerHTML = '<img alt="">';
      ed.appendChild(v);
      const info = document.createElement('span');
      info.id = 'vsImgInfo';
      info.className = 'vs-imginfo';
      $('#vsPos').parentElement.insertBefore(info, $('#vsPos'));
      const show = Code.show.bind(Code);
      Code.show = (path, o) => { show(path, o); this.sync(path); };
    },
    /** a picture the project wrote: { src, w, h, bytes } (runs.js) under its path in the project */
    set(path, pic, zoom = 1) {
      this.files[path] = { ...pic, zoom };
      if (!Code.files[path]) Code.addFile(path, '', { silent: true });
      if (Code.active === path) this.sync(path);
    },
    sync(path) {
      const pic = this.files[path];
      $('#vsEditor').classList.toggle('img-on', !!pic);
      $('#vsPos').parentElement.classList.toggle('img-on', !!pic);
      if (!pic) return;
      const img = $('#vsImg img');
      img.width = pic.w * (pic.zoom || 1);  // laid out at its own size (or zoomed in) before the picture has decoded
      img.height = pic.h * (pic.zoom || 1);
      img.src = pic.src;
      if (img.decode && window.Stage && window.Stage.hold) window.Stage.hold(img.decode().catch(() => {}));
      $('#vsImgInfo').textContent = `${pic.w}x${pic.h}  ${(pic.bytes / 1024).toFixed(2)}KB`;
    },
    /** the picture's element (for the pointer and the issue frames) */
    el() { return $('#vsImg img'); },
  };

  window.Pg = { App, TT, Out, plain, Py, Img };
})();
