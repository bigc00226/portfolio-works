/*
 * The Google Cloud console in a Kit.Browser tab — a reconstruction (the console needs a login; the videos use public sources
 * only). Real: the Google Cloud mark (shared/favicons/gcloud.ico) and wordmark (shared/logos/gcloud.svg). The numbers a
 * video shows in it (rows, partitions, bytes, results, executions) come from that video's real local runs (js/runs.js).
 *
 *   GCP.mount('#gcRoot', { project: 'mihon-dwh-dev', user: 'D' })
 *   GCP.bq.open({ tree })                    BigQuery Studio: rail · explorer · workspace
 *   GCP.bq.tab(id, { title, kind })          a workspace tab (query / table)
 *   GCP.bq.query(id, { sql, valid, result }) the query editor, the validator line, the results
 *   GCP.bq.result(id, r)                     { error } | { cols, rows, num: [i…] } (+ job: {...}, tab: '結果' | 'ジョブ情報')
 *   GCP.bq.table(id, t)                      a table's page: { name, kind, schema, details, storage, partition, preview, tab }
 *   GCP.page({ product, nav, title, back, tabs, body })   any other product's page (Cloud Run, Scheduler, IAM …)
 *   GCP.$(sel)                               an element of the console (for the pointer)
 */
(function () {
  'use strict';
  const D = window.Demo;
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const P = {
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    help: 'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z',
    bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    term: 'M20 4H4c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.89-2-2-2zm0 14H4V8h16v10zm-2-1h-6v-2h6v2zM7.5 17l-1.41-1.41L8.67 13l-2.59-2.59L7.5 9l4 4-4 4z',
    drop: 'M7 10l5 5 5-5z',
    right: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    down: 'M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z',
    play: 'M8 5v14l11-7z',
    ok: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
    err: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    save: 'M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z',
    share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
    clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
    dl: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
    star: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
    refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    spark: 'M12 2c.5 4.8 2.7 7.5 10 10-7.3 2.5-9.5 5.2-10 10-.5-4.8-2.7-7.5-10-10 7.3-2.5 9.5-5.2 10-10z',
    proj: 'M17 16l-4-4V8.82C14.16 8.4 15 7.3 15 6c0-1.66-1.34-3-3-3S9 4.34 9 6c0 1.3.84 2.4 2 2.82V12l-4 4H3v5h5v-3.05l4-4.2 4 4.2V21h5v-5h-4z',
    edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    del: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    explore: 'M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z',
    job: 'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
    sync: 'M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
    key: 'M12.65 10A5.99 5.99 0 0 0 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6a5.99 5.99 0 0 0 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z',
    person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
    bucket: 'M20 6H4l2 14h12l2-14zM12 4c-3 0-6.5.6-8 2h16c-1.5-1.4-5-2-8-2z',
    list: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    tag: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
  };
  const svg = (k, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}><path d="${P[k]}"/></svg>`;
  // BigQuery explorer glyphs (dataset / table / view / project), drawn after the console's
  const G = {
    dataset: '<svg viewBox="0 0 24 24"><path fill="#1a73e8" d="M4 5h16v3H4zm0 5.5h16v3H4zM4 16h16v3H4z"/></svg>',
    table: '<svg viewBox="0 0 24 24"><path fill="#1a73e8" d="M3 4h18v16H3V4zm2 4v3h5V8H5zm7 0v3h7V8h-7zm-7 5v5h5v-5H5zm7 0v5h7v-5h-7z"/></svg>',
    view: '<svg viewBox="0 0 24 24"><path fill="#1a73e8" d="M12 5C6.5 5 2.7 9.1 1.5 12c1.2 2.9 5 7 10.5 7s9.3-4.1 10.5-7C21.3 9.1 17.5 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    project: '<svg viewBox="0 0 24 24"><path fill="#5f6368" d="M17 16l-4-4V8.82C14.16 8.4 15 7.3 15 6c0-1.66-1.34-3-3-3S9 4.34 9 6c0 1.3.84 2.4 2 2.82V12l-4 4H3v5h5v-3.05l4-4.2 4 4.2V21h5v-5h-4z"/></svg>',
    query: '<svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>',
    bq: '<svg viewBox="0 0 24 24"><path fill="#4386fa" d="M6.73 20.5 1.5 12 6.73 3.5h10.54L22.5 12l-5.23 8.5z"/><circle cx="11.3" cy="11.3" r="4" fill="none" stroke="#fff" stroke-width="1.8"/><path d="m14.2 14.2 3 3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  };
  const FAV = '<img class="br-fav img" src="../../shared/favicons/gcloud.ico" alt="">';
  if (window.Kit && window.Kit.Browser) window.Kit.Browser.FAV.gcloud = FAV;

  /* -------------------------------------------------------------- SQL colours of the console's editor */
  const KW = new Set(('SELECT FROM WHERE AND OR NOT AS JOIN LEFT RIGHT INNER FULL OUTER CROSS ON USING GROUP BY ORDER HAVING LIMIT OFFSET WITH UNION ALL DISTINCT ' +
    'CREATE OR REPLACE TABLE VIEW SCHEMA IF EXISTS PARTITION CLUSTER OPTIONS INSERT INTO VALUES UPDATE SET DELETE MERGE MATCHED THEN WHEN ELSE END CASE ' +
    'IS NULL TRUE FALSE IN BETWEEN LIKE INTERVAL DAY MONTH YEAR HOUR DESC ASC OVER QUALIFY ROWS DECLARE BEGIN DATE TIMESTAMP DATETIME STRING INT64 NUMERIC BOOL FLOAT64 STRUCT ARRAY').split(' '));
  function sqlHtml(line) {
    let out = '', i = 0;
    const re = /(--.*$)|('(?:[^'\\]|\\.)*'?)|(`[^`]*`?)|(@\w+)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z_0-9]*)|(\s+)|(.)/g;
    let m;
    while ((m = re.exec(line))) {
      const [t, c, s, b, p, n, w] = m;
      if (c) out += `<span class="c">${esc(t)}</span>`;
      else if (s) out += `<span class="s">${esc(t)}</span>`;
      else if (b) out += esc(t);
      else if (p) out += `<span class="p">${esc(t)}</span>`;
      else if (n) out += `<span class="n">${esc(t)}</span>`;
      else if (w) {
        const up = w.toUpperCase();
        if (KW.has(up)) out += `<span class="k">${esc(t)}</span>`;
        else if (line[re.lastIndex] === '(') out += `<span class="f">${esc(t)}</span>`;
        else out += esc(t);
      } else out += esc(t);
      i = re.lastIndex;
    }
    return out;
  }

  /* -------------------------------------------------------------- the shell */
  let root = null;
  const $ = (sel) => (root ? root.querySelector(sel) : null);
  const $$ = (sel) => (root ? [...root.querySelectorAll(sel)] : []);
  const GCP = { root: () => root, $, $$, svg, G, esc, sqlHtml, FAV };
  GCP.mount = function (target, o = {}) {
    root = typeof target === 'string' ? document.querySelector(target) : target;
    GCP.o = { project: 'mihon-dwh-dev', user: 'D', ...o };
    root.innerHTML = `
      <div class="gc-top">
        <span class="gc-ib">${svg('menu')}</span>
        <span class="gc-logo"><img class="mk" src="../../shared/favicons/gcloud.ico" alt=""><img class="wm" src="../../shared/logos/gcloud.svg" alt="Google Cloud"></span>
        <span class="gc-proj" id="gcProj">${svg('proj')}<span>${esc(GCP.o.project)}</span>${svg('drop')}</span>
        <span class="gc-search">${svg('search')}<span>検索（/）でリソース、ドキュメント、プロダクトなどを検索</span></span>
        <span class="gc-right"><span class="gc-ib" title="Gemini">${svg('spark')}</span><span class="gc-ib">${svg('term')}</span><span class="gc-ib">${svg('bell')}</span><span class="gc-ib">${svg('help')}</span><span class="gc-ib">${svg('more')}</span><span class="gc-av">${esc(GCP.o.user)}</span></span>
      </div>
      <div class="gc-body" id="gcBody"></div>`;
    return root;
  };

  /* ============================================================== BigQuery Studio */
  const BQ = { tabs: [], active: null, data: {} };
  GCP.bq = BQ;
  const RAIL = [['explore', 'スタジオ'], ['search', '検索'], ['job', 'ジョブ'], ['sync', 'データ転送'], ['clock', 'スケジュール'], ['gear', '管理']];
  BQ.open = function (o = {}) {
    $('#gcBody').innerHTML = `
      <div class="gc-bq">
        <div class="rail">${RAIL.map(([k, l], i) => `<div class="ri${i === 0 ? ' on' : ''}"><i>${svg(k)}</i><span>${l}</span></div>`).join('')}</div>
        <div class="exp">
          <div class="eh">エクスプローラ<span class="gc-btn" id="gcAdd">${svg('add')}追加</span></div>
          <div class="es">${svg('search')}BigQuery リソースを検索</div>
          <div class="tree" id="gcTree"></div>
        </div>
        <div class="ws"><div class="qtabs" id="gcTabs"></div><div class="pane" id="gcPane"></div></div>
      </div>`;
    BQ.tabs = []; BQ.active = null;
    if (o.tree) BQ.tree(o.tree);
    BQ.welcome();
  };
  /** nodes: [{ id, kind: project|dataset|table|view, name, depth, open, on }] */
  BQ.tree = function (nodes) {
    BQ.nodes = nodes;
    $('#gcTree').innerHTML = nodes.map((n) => {
      const kids = n.kind === 'project' || n.kind === 'dataset';
      return `<div class="tn${n.on ? ' on' : ''}" data-id="${esc(n.id)}" style="padding-left:${8 + n.depth * 20}px"><span class="tw">${kids ? svg(n.open ? 'down' : 'right') : ''}</span><span class="ti">${G[n.kind] || ''}</span><span class="nm">${esc(n.name)}</span>${n.kind === 'project' ? `<span class="star">${svg('star')}</span>` : ''}<span class="more">${svg('more')}</span></div>`;
    }).join('');
  };
  BQ.node = (id) => $(`.tn[data-id="${CSS.escape(id)}"]`);
  BQ.select = function (id) { $$('.tn').forEach((e) => e.classList.toggle('on', e.dataset.id === id)); };
  BQ.welcome = function () {
    $('#gcTabs').innerHTML = `<span class="qtab on">${svg('explore')}<span>ようこそ</span></span>`;
    $('#gcPane').innerHTML = `<div class="gc-content"><div class="gc-h2">BigQuery Studio へようこそ</div><p style="color:#444746;max-width:720px">エクスプローラでテーブルを選ぶか、新しいクエリを作成します。</p><div style="display:flex;gap:8px;margin-top:16px"><span class="gc-btn pri" id="gcNewQuery">${svg('add')}SQL クエリ</span></div></div>`;
  };
  function renderTabs() {
    $('#gcTabs').innerHTML = BQ.tabs.map((t) => `<span class="qtab${t.id === BQ.active ? ' on' : ''}" data-tab="${esc(t.id)}">${t.kind === 'query' ? G.query : G[t.kind] || G.table}<span>${esc(t.title)}</span><span class="x">${svg('close')}</span></span>`).join('');
  }
  BQ.tab = function (id, o = {}) {
    let t = BQ.tabs.find((x) => x.id === id);
    if (!t) { t = { id, title: o.title || id, kind: o.kind || 'query' }; BQ.tabs.push(t); }
    if (o.title) t.title = o.title;
    BQ.active = id;
    renderTabs();
    return t;
  };
  BQ.tabEl = (id) => $(`.qtab[data-tab="${CSS.escape(id)}"]`);

  /* ---- the query editor */
  BQ.query = function (id, o = {}) {
    const t = BQ.tab(id, { title: o.title, kind: 'query' });
    t.sql = o.sql || '';
    $('#gcPane').innerHTML = `
      <div class="qbar"><span class="gc-btn run" id="gcRun">${svg('play')}実行</span><span class="gc-btn">${svg('save')}保存${svg('drop')}</span><span class="gc-btn">${svg('dl')}ダウンロード</span><span class="gc-btn">${svg('share')}共有${svg('drop')}</span><span class="gc-btn">${svg('clock')}スケジュール</span><span class="sep"></span><span class="gc-btn">その他${svg('drop')}</span></div>
      <div class="ed${o.tall ? ' tall' : ''}" id="gcEd"><div class="ln" id="gcLn"></div><div class="src" id="gcSrc"></div><div class="val" id="gcVal" style="display:none"></div></div>
      <div class="res" id="gcRes"><div class="rh">クエリ結果</div><div class="rt"><span class="on">結果</span></div><div class="rb"><div class="empty">クエリを実行すると、ここに結果が表示されます。</div></div></div>`;
    BQ.setSql(t.sql, o);
    if (o.valid) BQ.valid(o.valid);
    if (o.result) BQ.result(id, o.result);
    return t;
  };
  BQ.setSql = function (sql, o = {}) {
    const t = BQ.tabs.find((x) => x.id === BQ.active);
    if (t) t.sql = sql;
    const lines = sql.split('\n');
    $('#gcLn').innerHTML = lines.map((_, i) => `<div>${i + 1}</div>`).join('');
    $('#gcSrc').innerHTML = lines.map((l, i) => `<div class="sl">${sqlHtml(l) || '&nbsp;'}${o.caret && i === lines.length - 1 ? '<span class="caret"></span>' : ''}</div>`).join('');
  };
  BQ.line = (n) => $$('#gcSrc .sl')[n];
  BQ.findLine = (needle) => $$('#gcSrc .sl').find((e) => e.textContent.includes(needle));
  /** { ok: true, text } | { ok: false, text } — the editor's validator at the bottom right */
  BQ.valid = function (v) {
    const el = $('#gcVal');
    if (!v) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.className = 'val ' + (v.ok ? 'ok' : 'ng');
    el.innerHTML = `${svg(v.ok ? 'ok' : 'err')}<span>${esc(v.text)}</span>`;
  };
  BQ.running = function (on) {
    const b = $('#gcRun');
    if (!b) return;
    b.classList.toggle('busy', on);
    b.innerHTML = on ? `${svg('clock')}実行中…` : `${svg('play')}実行`;
    if (on) $('#gcRes .rb').innerHTML = '<div class="empty">クエリを実行しています…</div>';
  };
  function cell(v, num) {
    if (v == null) return '<td class="null">null</td>';
    return `<td class="${num ? 'num' : ''}">${esc(v)}</td>`;
  }
  /** r: { error } | { cols, rows, num } ; r.job (ジョブ情報) ; r.tab */
  BQ.result = function (id, r) {
    const tabs = ['ジョブ情報', '結果', 'グラフ', 'JSON', '実行の詳細', '実行グラフ'];
    const on = r.tab || (r.error ? 'ジョブ情報' : '結果');
    let body = '';
    if (r.error) body = `<div class="err">${svg('err')}<div>${esc(r.error)}</div></div>`;
    else if (on === 'ジョブ情報') body = jobHtml(r.job || {});
    else {
      const num = new Set(r.num || []);
      body = `<table class="grid"><thead><tr><th class="rn">行</th>${r.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows.map((row, i) => `<tr><td class="rn">${i + 1}</td>${row.map((v, j) => cell(v, num.has(j))).join('')}</tr>`).join('')}</tbody></table>`;
    }
    $('#gcRes').innerHTML = `<div class="rh">クエリ結果<span class="gc-btn">${svg('save')}結果を保存${svg('drop')}</span><span class="gc-btn">${svg('explore')}データを探索${svg('drop')}</span></div>
      <div class="rt">${tabs.map((x) => `<span class="${x === on ? 'on' : ''}" data-rt="${x}">${x}</span>`).join('')}</div><div class="rb" id="gcRb">${body}</div>`;
    BQ.last = r;
  };
  function jobHtml(j) {
    const rows = [
      ['ジョブ ID', j.id], ['ユーザー', j.user], ['ロケーション', j.location || 'asia-northeast1'], ['作成日時', j.created], ['開始日時', j.started], ['終了日時', j.ended],
      ['期間', j.duration], ['処理されたバイト数', j.processed], ['課金されたバイト数', j.billed], ['スロットミリ秒', j.slot], ['ジョブの優先度', j.priority || 'INTERACTIVE'], ['宛先テーブル', j.dest || '一時テーブル'],
    ].filter(([, v]) => v != null);
    return `<div class="job"><dl class="gc-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd data-k="${esc(k)}">${esc(v)}</dd>`).join('')}</dl></div>`;
  }
  BQ.resultTab = function (name) {
    if (!BQ.last) return;
    BQ.result(BQ.active, { ...BQ.last, tab: name });
  };

  /* ---- a table's page */
  BQ.table = function (id, t) {
    BQ.tab(id, { title: t.name, kind: t.kind === 'VIEW' ? 'view' : 'table' });
    const tabs = ['スキーマ', '詳細', 'プレビュー', 'テーブル エクスプローラ', '系統', 'データ プロファイル', 'データ品質'];
    const on = t.tab || 'スキーマ';
    let body = '';
    if (on === 'スキーマ') {
      body = `<div style="display:flex;gap:8px;margin:4px 0 12px"><span class="gc-btn out">${svg('search')}フィルタ</span></div><table class="sch"><thead><tr><th class="ck"><span class="box"></span></th><th>フィールド名</th><th>種類</th><th>モード</th><th>キー</th><th>照合</th><th>デフォルト値</th><th>ポリシータグ</th><th>説明</th></tr></thead><tbody>${t.schema.map((f) => `<tr data-f="${esc(f.name)}"><td class="ck"><span class="box"></span></td><td>${esc(f.name)}</td><td>${esc(f.type)}</td><td>${esc(f.mode || 'NULLABLE')}</td><td>${esc(f.key || '-')}</td><td></td><td></td><td>${f.tag ? `<span class="tag">${svg('tag')}${esc(f.tag)}</span>` : ''}</td><td>${esc(f.desc || '')}</td></tr>`).join('')}</tbody></table>`;
    } else if (on === '詳細') {
      const kv = (title, pairs, idA) => `<div class="gc-h2"${idA ? ` id="${idA}"` : ''}>${title}</div><dl class="gc-kv">${pairs.filter(([, v]) => v != null).map(([k, v]) => `<dt>${esc(k)}</dt><dd data-k="${esc(k)}">${esc(v)}</dd>`).join('')}</dl>`;
      body = `<div class="det">${kv('テーブル情報', t.details || [], 'gcDetInfo')}${t.partition ? kv('パーティショニングとクラスタリング', t.partition, 'gcDetPart') : ''}${t.storage ? kv('ストレージ情報', t.storage, 'gcDetStore') : ''}</div>`;
    } else if (on === 'プレビュー') {
      const p = t.preview || { cols: [], rows: [] };
      body = `<table class="grid" style="font-size:13.5px"><thead><tr><th class="rn">行</th>${p.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${p.rows.map((row, i) => `<tr><td class="rn">${i + 1}</td>${row.map((v, j) => cell(v, (p.num || []).includes(j))).join('')}</tr>`).join('')}</tbody></table>`;
    }
    $('#gcPane').innerHTML = `
      <div class="th">${t.kind === 'VIEW' ? G.view : G.table}<h2>${esc(t.name)}</h2><span class="acts"><span class="gc-btn">${svg('search')}クエリ</span><span class="gc-btn">${svg('share')}共有</span><span class="gc-btn">${svg('copy')}コピー</span><span class="gc-btn">${svg('del')}削除</span><span class="gc-btn">${svg('dl')}エクスポート${svg('drop')}</span></span></div>
      <div class="tt">${tabs.map((x) => `<span class="${x === on ? 'on' : ''}" data-tt="${x}">${x}</span>`).join('')}</div>
      <div class="tb" id="gcTb">${body}</div>`;
    BQ.cur = t;
  };
  BQ.tableTab = function (name) { if (BQ.cur) BQ.table(BQ.active, { ...BQ.cur, tab: name }); };

  /* ============================================================== other products */
  /** a product page: { product: { icon, name }, nav: [[label, on?]…], title, back, actions: [html], tabs: [[label, on]], body } */
  GCP.page = function (o) {
    $('#gcBody').innerHTML = `
      <div class="gc-nav"><div class="pt">${o.product.icon || ''}<span>${esc(o.product.name)}</span></div>${(o.nav || []).map(([l, on, ic]) => (l.startsWith('#') ? `<div class="sec">${esc(l.slice(1))}</div>` : `<div class="it${on ? ' on' : ''}">${ic ? svg(ic) : ''}<span>${esc(l)}</span></div>`)).join('')}</div>
      <div class="gc-main">
        <div class="gc-ph">${o.back ? `<span class="back">${svg('back')}</span>` : ''}<h1>${esc(o.title)}</h1>${(o.actions || []).join('')}</div>
        ${o.tabs ? `<div class="gc-tabs">${o.tabs.map(([l, on]) => `<span class="${on ? 'on' : ''}">${esc(l)}</span>`).join('')}</div>` : ''}
        <div class="gc-content" id="gcContent">${o.body || ''}</div>
      </div>`;
  };
  GCP.btn = (label, o = {}) => `<span class="gc-btn${o.pri ? ' pri' : ''}${o.out ? ' out' : ''}"${o.id ? ` id="${o.id}"` : ''}>${o.icon ? svg(o.icon) : ''}${esc(label)}</span>`;
  GCP.status = (ok, text) => `<span class="gc-st ${ok === true ? 'ok' : ok === false ? 'ng' : 'run'}">${svg(ok === true ? 'ok' : ok === false ? 'err' : 'clock')}${esc(text || '')}</span>`;
  GCP.table = (cols, rows, o = {}) => `<table class="gc-tbl"${o.id ? ` id="${o.id}"` : ''}><thead><tr>${cols.map((c) => { const [l, cls] = Array.isArray(c) ? c : [c, '']; return `<th class="${cls}">${esc(l)}</th>`; }).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr${o.rowId ? ` data-row="${esc(o.rowId(r, i))}"` : ''}>${r.map((v, j) => { const cls = Array.isArray(cols[j]) ? cols[j][1] : ''; return `<td class="${cls}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  GCP.kv = (pairs) => `<dl class="gc-kv">${pairs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

  /* ---- Cloud Run (jobs) · Cloud Scheduler: pages built from the video's data */
  const RUN_ICON = '<svg viewBox="0 0 24 24"><path fill="#4285f4" d="M12 2 3 7v10l9 5 9-5V7z"/><path fill="#fff" d="m9 8 7 4-7 4z"/></svg>';
  const SCHED_ICON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#4285f4"/><path d="M12 7v5l4 2.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  GCP.ICONS = { run: RUN_ICON, sched: SCHED_ICON };
  GCP.run = {
    nav: (on) => [['サービス', on === 'svc', 'list'], ['ジョブ', on === 'job', 'job'], ['ワーカー プール', false, 'sync'], ['ドメイン マッピング', false, 'share']],
    /** jobs: [{ name, region, last: true|false|null, lastText, by, label }] */
    jobs(o) {
      GCP.page({ product: { icon: RUN_ICON, name: 'Cloud Run' }, nav: GCP.run.nav('job'), title: 'ジョブ', actions: [GCP.btn('ジョブをデプロイ', { icon: 'add' })],
        body: GCP.table([' ', '名前', 'リージョン', '最後の実行', '作成者', 'ラベル'], o.jobs.map((j) => [GCP.status(j.last, ''), '<a class="gc-link" data-job="' + esc(j.name) + '">' + esc(j.name) + '</a>', esc(j.region), esc(j.lastText || ''), esc(j.by || ''), esc(j.label || '')])) });
    },
    /** job: { name, region, tab, executions: [{ id, created, tasks, ok, duration, by }], logs: [{ t, sev, msg }], yaml } */
    job(o) {
      const tabs = ['履歴', 'タスク', 'ログ', 'YAML', 'トリガー'];
      const on = o.tab || '履歴';
      let body = '';
      if (on === '履歴') body = GCP.table([' ', '実行', '作成日時', 'タスク', '期間', '作成者'], o.executions.map((e) => [GCP.status(e.ok, ''), '<a class="gc-link">' + esc(e.id) + '</a>', esc(e.created), esc(e.tasks), esc(e.duration), esc(e.by || '')]), { id: 'gcExec', rowId: (r, i) => o.executions[i].id });
      else if (on === 'ログ') body = '<div class="gc-logs">' + o.logs.map((l) => '<div class="lg ' + esc(l.sev.toLowerCase()) + '"><span class="sv">' + svg(l.sev === 'ERROR' ? 'err' : 'info') + '</span><span class="tm">' + esc(l.t) + '</span><span class="ms">' + esc(l.msg) + '</span></div>').join('') + '</div>';
      else if (on === 'YAML') body = '<pre class="gc-yaml">' + esc(o.yaml || '') + '</pre>';
      GCP.page({ product: { icon: RUN_ICON, name: 'Cloud Run' }, nav: GCP.run.nav('job'), back: true, title: 'ジョブの詳細', actions: ['<span class="gc-chip">' + esc(o.name) + '</span>', GCP.btn('実行', { icon: 'play', id: 'gcExecute' }), GCP.btn('編集', { icon: 'edit' }), GCP.btn('削除', { icon: 'del' })],
        tabs: tabs.map((t) => [t, t === on]), body: '<div class="gc-sub">リージョン：' + esc(o.region) + '　タスク：1　最大再試行回数：' + esc(o.retries != null ? o.retries : 1) + '　タイムアウト：' + esc(o.timeout || '15 分') + '</div>' + body });
      $$('.gc-tabs span').forEach((e) => { e.dataset.tab = e.textContent; });
    },
  };
  GCP.scheduler = {
    /** jobs: [{ name, region, on, freq, tz, target, last, lastOk, next }] */
    list(o) {
      GCP.page({ product: { icon: SCHED_ICON, name: 'Cloud Scheduler' }, nav: [['スケジューラ ジョブ', true, 'clock'], ['App Engine cron ジョブ', false, 'list']], title: 'Cloud Scheduler', actions: [GCP.btn('ジョブを作成', { icon: 'add' })],
        tabs: [['スケジューラ ジョブ', true], ['App Engine cron ジョブ', false]],
        body: GCP.table(['名前', 'リージョン', '状態', '頻度', 'ターゲット', '最後の実行', '最後の実行の結果', '次回の実行'], o.jobs.map((j) => ['<a class="gc-link">' + esc(j.name) + '</a>', esc(j.region), esc(j.on ? '有効' : '一時停止'), '<span data-freq>' + esc(j.freq) + '（' + esc(j.tz) + '）</span>', esc(j.target), esc(j.last || '—'), j.lastOk == null ? '—' : GCP.status(j.lastOk, j.lastOk ? '成功' : '失敗'), '<span data-next>' + esc(j.next) + '</span>']), { id: 'gcSched' }) });
    },
  };
  window.GCP = GCP;
})();
