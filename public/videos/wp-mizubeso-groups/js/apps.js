/*
 * The parts of this video on top of the shared kit (shared/kit/kit.js) and the real WordPress screens
 * (shared/wordpress/wp-frame.js, js/wp-snapshot.js):
 *   - the tab icons: wp-admin → WordPress' own icon; the site's pages → the favicon the live site declares
 *   - the site's address blurred (the user's request): `{{…}}` in the address bar (MZ.url), the e-mail address with the
 *     domain in the live pages' footer (StoreFrame state "blurAddr", applied to every page of the site)
 */
(function () {
  'use strict';
  const K = window.Kit, D = window.Demo;
  const { esc } = D;
  const S = window.SITE_SNAPSHOT;
  const HOST = 'mizube.so';

  K.Browser.FAV.wp = '<img class="br-fav img" src="../../shared/favicons/wordpress.png" alt="">';
  const fav = S && (S.favicon || (S.pages && S.pages.home && S.pages.home.favicon));
  K.Browser.FAV.store = `<img class="br-fav img" src="${esc(fav || '')}" alt="">`;

  /** an address of the site with its domain blurred (Browser.showUrl blurs what is between {{ }}) */
  const url = (u) => String(u || '').replace(/(^|\/\/|@)(www\.)?mizube\.so/g, (m, a, w) => `${a}{{${w || ''}${HOST}}}`);

  window.StoreFrame.STATES.blurAddr = {
    on(doc) {
      if (!doc.getElementById('mz-pii')) {
        const st = doc.createElement('style');
        st.id = 'mz-pii';
        st.textContent = '.pii { filter: blur(5px); }';
        (doc.head || doc.documentElement).appendChild(st);
      }
      const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const hits = [];
      while (walk.nextNode()) if (walk.currentNode.nodeValue.includes(HOST)) hits.push(walk.currentNode);
      for (const t of hits) {
        if (t.parentElement && t.parentElement.classList.contains('pii')) continue;
        const span = doc.createElement('span');
        span.className = 'pii';
        t.parentNode.replaceChild(span, t);
        span.appendChild(t);
      }
    },
    off() {},
  };

  /*
   * The representative's phone: the LINE talk with 水辺荘's official account (RECONSTRUCTED: the LINE app cannot be
   * captured; no logo). The messages are the ones the plugin really sent in the capture (WP_SNAPSHOT.data.line —
   * the bodies of its Messaging API requests); the address in them blurred.
   */
  const Line = {
    show(texts, time) {
      let el = document.getElementById('mzLine');
      if (!el) {
        el = document.createElement('div');
        el.id = 'mzLine';
        el.style.cssText = 'position:absolute;right:70px;top:96px;z-index:40;width:360px;height:700px;border-radius:44px;background:#111;padding:12px;box-shadow:0 30px 70px rgba(0,0,0,.45);transition:transform .45s ease,opacity .45s ease;transform:translateY(40px);opacity:0';
        (document.getElementById('win-browser') || document.body).appendChild(el);
      }
      const bubbles = texts.map((t) => `<div style="display:flex;gap:8px;margin:0 0 14px"><div style="flex:none;width:34px;height:34px;border-radius:50%;background:#1f6fa8;color:#fff;font:700 12px/34px sans-serif;text-align:center">水辺</div><div><div style="font-size:11px;color:#555;margin:0 0 3px">水辺荘</div><div style="max-width:230px;padding:9px 12px;border-radius:16px;background:#fff;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-all">${esc(t).replace(/https?:\/\/mizube\.so\S*/g, (u) => `<span class="pii">${u}</span>`)}</div><div style="font-size:10px;color:#666;margin-top:3px">${esc(time || '')}</div></div></div>`).join('');
      el.innerHTML = `<div style="height:100%;border-radius:34px;overflow:hidden;background:#8cabd8;display:flex;flex-direction:column;font-family:'Hiragino Sans','Yu Gothic UI',Meiryo,sans-serif">
        <div style="flex:none;height:30px"></div>
        <div style="flex:none;display:flex;align-items:center;gap:10px;padding:8px 16px;background:#fff;font-weight:700;font-size:15px">‹<span>水辺荘</span><span style="margin-left:auto;font-size:11px;font-weight:400;color:#06c755">公式アカウント</span></div>
        <div style="flex:1;padding:16px 14px;overflow:hidden">${bubbles}</div>
        <div style="flex:none;height:54px;background:#fff;border-top:1px solid #ddd"></div></div>`;
      void el.offsetWidth;   // the start state applied, so the slide-in runs (no rAF: a seek must not show it later)
      el.style.transform = 'none';
      el.style.opacity = '1';
      return el;
    },
    hide() { const el = document.getElementById('mzLine'); if (el) el.remove(); },
  };

  // the intro card's address line: the domain blurred (shared/kit/dom.js prints the text as is)
  const iu = document.querySelector('.intro-url');
  if (iu) iu.innerHTML = esc(iu.textContent).replace(/\{\{(.*?)\}\}/g, '<span class="pii">$1</span>');

  window.MZ = { url, HOST, Line };
})();
