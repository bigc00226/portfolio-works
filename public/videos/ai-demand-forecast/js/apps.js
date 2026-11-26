/*
 * What this video adds on top of the shared kit (shared/kit/kit.js) and the captured dashboard (js/app-snapshot.js,
 * shown by shared/wordpress/wp-frame.js as window.WP):
 *   - the tab icon: the app's own favicon (its index.html, an SVG data URL)
 *   - DF.app(key)     a captured screen of the dashboard (localhost:3310) in the 'app' tab
 *   - DF.el / DF.els / DF.text   elements of the screen on show
 * No shared file is changed.
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit;
  const { wait } = D;
  const { Browser } = K;
  const WP = window.WP;
  const S = window.WP_SNAPSHOT || { pages: {}, data: {} };

  // the app's favicon (public/index.html of prep-forecast: <link rel="icon" href="data:image/svg+xml,…">)
  const APP_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23c2410c'/%3E%3Cpath d='M7 22l6-7 5 4 7-9' fill='none' stroke='%23fff' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";
  Browser.FAV.app = `<img class="br-fav img" src="${APP_ICON}" alt="">`;

  const DF = {
    ORIGIN: 'http://localhost:3310',
    data: S.data || {},
    async app(key, o = {}) {
      const tab = o.tab || 'app';
      if (o.load) { Browser.loading(tab, true); await wait(o.load); }
      await WP.show(key);
      Browser.nav(tab, { title: WP.title(key), url: DF.ORIGIN + '/', page: 'wp', fav: 'app' });
      if (o.load) Browser.loading(tab, false);
      await wait(o.after != null ? o.after : 200);
    },
    el(sel) { return WP.el(sel); },
    els(sel) { return WP.els(sel); },
    text(sel, re) { return WP.els(sel).filter((e) => re.test(e.textContent.replace(/\s+/g, ' ').trim())).pop() || null; },
    day(date) { return WP.el(`.pf-day[data-date="${date}"]`); },
  };

  window.DF = DF;
})();
