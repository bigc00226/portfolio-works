/*
 * What this video adds on top of the shared kit (shared/kit/kit.js) and the captured review screen (js/app-snapshot.js,
 * shown by shared/wordpress/wp-frame.js as window.WP):
 *   - tab icons: the app's own favicon (its index.html, an SVG data URL) and Chrome's default icon for local files
 *   - RJ.app(key)        a captured screen of the review app (localhost:3300) in the 'app' tab
 *   - RJ.img(tab, …)     an image opened in Chrome (file:///C:/dev/receipt-journal/…): Chrome's image view
 *   - RJ.pick(o)         the Windows 11 "開く" dialog with several files selected (Ctrl+click), for the app's file input
 *   - RJ.termTo(text)    scrolls the terminal so that the row with `text` is at the top (long test output)
 *   - RJ.type(name, …)   types into a captured text box of the screen on show (IME included)
 * No shared file is changed.
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit;
  const { $, wait, clickUi, typeInto, esc } = D;
  const { Browser } = K;
  const WP = window.WP;
  const S = window.WP_SNAPSHOT || { pages: {}, data: {} };

  // the app's favicon (public/index.html of receipt-journal: <link rel="icon" href="data:image/svg+xml,…">)
  const APP_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23127a5c'/%3E%3Cpath d='M10 7h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z' fill='%23fff'/%3E%3Cpath d='M13 12h6M13 15.5h6M13 19h4' stroke='%23127a5c' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E";
  Browser.FAV.app = `<img class="br-fav img" src="${APP_ICON}" alt="">`;
  Browser.FAV.file = Browser.FAV.dev;

  const RJ = {
    ORIGIN: 'http://localhost:3300',
    key: null,
    data: S.data || {},
    /** a captured screen of the review app in the 'app' tab (o.load: ms the tab spins first) */
    async app(key, o = {}) {
      const tab = o.tab || 'app';
      if (o.load) { Browser.loading(tab, true); await wait(o.load); }
      const doc = await WP.show(key);
      Browser.nav(tab, { title: WP.title(key), url: RJ.ORIGIN + '/', page: 'wp', fav: 'app' });
      if (o.load) Browser.loading(tab, false);
      RJ.key = key;
      await wait(o.after != null ? o.after : 200);
      return doc;
    },
    el(sel) { return WP.el(sel); },
    /** the last element of the screen on show matching `sel` whose text matches `re` */
    text(sel, re) { return WP.els(sel).filter((e) => re.test(e.textContent.replace(/\s+/g, ' ').trim())).pop() || null; },
    /** scrolls a box of the screen on show (the form, the OCR text) */
    async scrollBox(sel, top, ms = 600) {
      const box = WP.el(sel);
      if (!box) return;
      const from = box.scrollTop;
      if (!ms || (window.Stage && window.Stage.Clock.ff)) { box.scrollTop = top; return; }
      await D.tween(ms, (k) => { box.scrollTop = from + (top - from) * D.Ease.inOut(k); });
    },
    /** an image opened in Chrome: file:///C:/dev/receipt-journal/<rel> (src: the same file, in the video's assets) */
    img(tab, rel, src, o = {}) {
      const url = 'file:///C:/dev/receipt-journal/' + rel;
      const t = { id: tab, title: o.title || rel.split('/').pop(), url, page: 'img', fav: 'file' };
      const onShow = () => RJ.showImg(tab);
      if (o.add) { Browser.addTab({ ...t, img: src, onShow }, o.anim ? { anim: true } : {}); return; }
      Object.assign(Browser.tab(tab), { img: src, onShow });
      Browser.nav(tab, t);
      RJ.showImg(tab);
    },
    showImg(tab) { const t = Browser.tab(tab); if (t && t.img) $('#ivImg').src = t.img; },
    async tab(id) { await Browser.clickTab(id); },
    /** the "開く" dialog: o = { folder: [...], files: [{ name, date, type, size }], pick: [names in click order] } */
    async pick(o) {
      const el = document.createElement('div');
      el.className = 'fd';
      const nav = [['home', 'ホーム'], ['image', 'ギャラリー'], null, ['folder', 'デスクトップ'], ['download', 'ダウンロード'], ['files', 'ドキュメント'], ['image', 'ピクチャ']];
      el.innerHTML = `<div class="fd-win"><div class="fd-title"><img src="../../shared/icons/chrome.webp" alt="" width="16" height="16">開く<span class="sp"></span><span class="fd-x">${window.Win11.CAP.close}</span></div>
        <div class="fd-bar"><span>${K.ic('arrow-left')}</span><span>${K.ic('arrow-right')}</span><span>${K.ic('chevron-up')}</span><span>${K.ic('reload')}</span>
          <div class="fd-path">${K.ic('folder')}${o.folder.map((x) => `<span>${esc(x)}</span>`).join(K.ic('chevron-right'))}</div><div class="fd-search">${K.ic('search')}${esc(o.folder.slice(-1)[0])}の検索</div></div>
        <div class="fd-body"><nav class="fd-nav">${nav.map((n) => (n ? `<div>${K.ic(n[0])}${n[1]}</div>` : '<div class="sep"></div>')).join('')}</nav>
          <div class="fd-list"><div class="fd-h"><span>名前</span><span>更新日時</span><span>種類</span><span>サイズ</span></div>
          ${o.files.map((f) => `<div class="fd-r" data-f="${esc(f.name)}"><span>${K.fileIcon(f.name)}${esc(f.name)}</span><span>${esc(f.date || '')}</span><span>${esc(f.type || '')}</span><span>${esc(f.size || '')}</span></div>`).join('')}</div></div>
        <div class="fd-foot"><span>ファイル名(N):</span><div class="fd-in" id="fdName"></div><div class="fd-ty">${esc(o.filter || 'カスタム ファイル')}</div><span class="fd-b pri" id="fdOpen">開く(O)</span><span class="fd-b">キャンセル</span></div></div>`;
      $('#desk').appendChild(el);
      await wait(60);
      el.classList.add('show');
      await wait(o.look || 700);
      const picked = [];
      for (let i = 0; i < o.pick.length; i++) {
        const row = el.querySelector(`.fd-r[data-f="${CSS.escape(o.pick[i])}"]`);
        if (i) D.KeyStrip.special('Ctrl');
        await clickUi(row, { after: 100 });
        if (!i) el.querySelectorAll('.fd-r.on').forEach((r) => r.classList.remove('on'));
        row.classList.add('on');
        picked.push(o.pick[i]);
        // Windows lists the files picked with Ctrl: the last one first, then the others
        const shown = picked.length > 1 ? [picked[picked.length - 1], ...picked.slice(0, -1)] : picked;
        el.querySelector('#fdName').textContent = shown.length > 1 ? shown.map((n) => `"${n}"`).join(' ') : shown[0];
        await wait(180);
      }
      await wait(400);
      await clickUi(el.querySelector('#fdOpen'), { after: 80 });
      el.remove();
      D.KeyStrip.idleHide(300);
      await wait(200);
    },
    /** the terminal scrolled so that the (last) row containing `text` is `o.row` rows from the top */
    async termTo(text, o = {}) {
      const box = $('#vsTerm');
      const rows = [...box.children];
      let i = -1;
      rows.forEach((r, k) => { if (r.textContent.includes(text) && (o.first ? i < 0 : true)) i = k; });
      if (i < 0) return;
      const top = Math.max(0, rows[i].offsetTop - box.offsetTop - (o.row || 0) * 20 - 4);
      const from = box.scrollTop;
      if (window.Stage && window.Stage.Clock.ff) { box.scrollTop = top; return; }
      await D.tween(o.ms || 700, (k) => { box.scrollTop = from + (top - from) * D.Ease.inOut(k); });
    },
    /** types into a captured text box of the screen on show (o.end: the caret after the text already there) */
    async type(name, script, o = {}) {
      const box = WP.field(name);
      if (!box) throw new Error('no text box ' + name);
      const base = box.textContent;
      await clickUi(box, { kind: 'text', ax: o.ax != null ? o.ax : 0.5, after: 80 });
      WP.focus(box, true);
      if (o.end) D.KeyStrip.special('End');
      const out = await typeInto(WP.typeInto(name, null, { base }), script, { kps: o.kps || 12, initial: '' });
      box.textContent = base + out;
      WP.blur(name);
      await wait(o.after != null ? o.after : 200);
      return base + out;
    },
  };

  window.RJ = RJ;
})();
