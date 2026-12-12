/*
 * Google Workspace screens in Kit.Browser tabs — reconstructions (they need a login; the videos use public sources only):
 * the Apps Script project (triggers), Google Sheets (a sheet) and Gmail (a mail). Real: the favicons (shared/favicons/
 * apps-script.png, sheets.ico, gmail.ico — tools/favicons.js). What a video shows in them (rows, mails, triggers) comes
 * from that video's real local runs (js/runs.js).
 *
 *   GWS.gas('#gwGas', { project, page: 'triggers', triggers: [{ fn, event, last, deploy, err }] })
 *   GWS.sheets('#gwSheets', { title, sheet, cols: [{ name, w, num }], rows: [[…]], sel: 'A1', tabs: [...] })
 *   GWS.gmail('#gwGmail', { account, nav: [{ name, n, on, label }], mail: { subject, from, to, when, body, chips } })
 *   GWS.$(root, sel)
 */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const P = {
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    help: 'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
    info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
    code: 'M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z',
    alarm: 'M22 5.72l-4.6-3.86-1.29 1.53 4.6 3.86L22 5.72zM7.88 3.39 6.6 1.86 2 5.71l1.29 1.53 4.59-3.85zM12.5 8H11v6l4.75 2.85.75-1.23-4-2.37V8zM12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a9 9 0 0 0 0-18zm0 16c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    list: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
    add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    star: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
    inbox: 'M19 3H4.99c-1.11 0-1.98.9-1.98 2L3 19c0 1.1.88 2 1.99 2H19c1.1 0 2-.9 2-2V5a2 2 0 0 0-2-2zm0 12h-4c0 1.66-1.35 3-3 3s-3-1.34-3-3H4.99V5H19v10z',
    send: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
    draft: 'M21.99 8c0-.72-.37-1.35-.94-1.7L12 1 2.95 6.3C2.38 6.65 2 7.28 2 8v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2l-.01-10zM12 13 3.74 7.84 12 3l8.26 4.84L12 13z',
    clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
    label: 'M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z',
    pen: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    reply: 'M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z',
    undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
    redo: 'M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z',
    print: 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z',
    share: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    drop: 'M7 10l5 5 5-5z',
    filter: 'M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z',
    sum: 'M18 4H6v2l6.5 6L6 18v2h12v-3h-7l5-5-5-5h7z',
    grid: 'M3 3v18h18V3H3zm8 16H5v-6h6v6zm0-8H5V5h6v6zm8 8h-6v-6h6v6zm0-8h-6V5h6v6z',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24"><path d="${P[k]}"/></svg>`;
  const FAVI = (f) => `<img class="br-fav img" src="../../shared/favicons/${f}" alt="">`;
  const FAV = { gas: FAVI('apps-script.png'), sheets: FAVI('sheets.ico'), gmail: FAVI('gmail.ico') };
  if (window.Kit && window.Kit.Browser) Object.assign(window.Kit.Browser.FAV, FAV);
  const at = (t) => (typeof t === 'string' ? document.querySelector(t) : t);

  /* ============================================================== Apps Script (script.google.com) */
  const GAS_NAV = [['info', '概要', 'overview'], ['code', 'エディタ', 'editor'], ['alarm', 'トリガー', 'triggers'], ['list', '実行数', 'executions'], ['gear', 'プロジェクトの設定', 'settings']];
  function gas(target, o = {}) {
    const root = at(target);
    const page = o.page || 'triggers';
    const rows = (o.triggers || []).map((t) => `
      <div class="tr">
        <span>${esc(t.owner || '自分')}</span><span>${esc(t.last || '—')}</span><span>${esc(t.deploy || 'Head')}</span>
        <span class="ev">${esc(t.event)}</span><span class="fn">${esc(t.fn)}</span><span>${esc(t.err || '—')}</span>
        <span class="act">${svg('more')}</span>
      </div>`).join('');
    root.innerHTML = `
      <div class="gw gw-gas">
        <div class="gw-top">
          <img class="lg" src="../../shared/favicons/apps-script.png" alt="">
          <span class="nm">Apps Script</span>
          <span class="pj">${esc(o.project || '')}</span>
          <span class="sp"></span>
          <span class="gw-btn pri">デプロイ ${svg('drop')}</span>
          <span class="gw-ib">${svg('help')}</span>
          <span class="gw-av">${esc(o.user || 'H')}</span>
        </div>
        <div class="gw-body">
          <div class="rail">${GAS_NAV.map(([i, l, k]) => `<span class="ri${k === page ? ' on' : ''}" data-k="${k}" title="${esc(l)}">${svg(i)}</span>`).join('')}</div>
          <div class="main" id="gwGasMain">
            <div class="hd"><h1>トリガー</h1></div>
            <div class="tbl">
              <div class="tr th"><span>所有者</span><span>最終実行</span><span>デプロイ</span><span>イベント</span><span>関数</span><span>エラー率</span><span></span></div>
              ${rows || '<div class="none">トリガーはありません</div>'}
            </div>
            <div class="add"><span class="gw-btn pri" id="gwAddTrigger">${svg('add')}トリガーを追加</span></div>
          </div>
        </div>
      </div>`;
    return root;
  }

  /* ============================================================== Google Sheets */
  const colName = (i) => String.fromCharCode(65 + i);
  function sheets(target, o = {}) {
    const root = at(target);
    const cols = o.cols || [];
    const rowsN = Math.max(o.minRows || 30, (o.rows || []).length + 1);
    const W = cols.map((c) => c.w || 100);
    const head = `<div class="r hd"><span class="rn"></span>${cols.map((c, i) => `<span class="c" style="width:${W[i]}px">${colName(i)}</span>`).join('')}<span class="c fill"></span></div>`;
    const body = Array.from({ length: rowsN }, (_, r) => {
      const vals = r === 0 ? cols.map((c) => c.name) : (o.rows[r - 1] || []);
      return `<div class="r${r === 0 ? ' frz' : ''}" data-r="${r + 1}"><span class="rn">${r + 1}</span>${cols.map((c, i) => {
        const v = vals[i];
        const cls = ['c', r === 0 ? 'b' : '', r > 0 && c.num ? 'num' : ''].filter(Boolean).join(' ');
        return `<span class="${cls}" style="width:${W[i]}px" data-c="${colName(i)}${r + 1}">${esc(v == null ? '' : v)}</span>`;
      }).join('')}<span class="c fill"></span></div>`;
    }).join('');
    const tabs = (o.tabs || [o.sheet]).map((t) => `<span class="tab${t === o.sheet ? ' on' : ''}">${esc(t)}${t === o.sheet ? svg('drop') : ''}</span>`).join('');
    const menu = ['ファイル', '編集', '表示', '挿入', '表示形式', 'データ', 'ツール', '拡張機能', 'ヘルプ'];
    root.innerHTML = `
      <div class="gw gw-sh">
        <div class="sh-top">
          <img class="lg" src="../../shared/favicons/sheets.ico" alt="">
          <div class="ttl"><div class="nm">${esc(o.title || '')}<span class="st">${svg('star')}</span></div>
            <div class="mn">${menu.map((m) => `<span>${m}</span>`).join('')}</div></div>
          <span class="sp"></span>
          <span class="gw-ib">${svg('clock')}</span>
          <span class="gw-btn share">${svg('share')}共有</span>
          <span class="gw-av">${esc(o.user || 'H')}</span>
        </div>
        <div class="sh-tool">
          <span class="ti">${svg('search')}</span><span class="ti">${svg('undo')}</span><span class="ti">${svg('redo')}</span><span class="ti">${svg('print')}</span>
          <span class="sep"></span><span class="tx">100% ${svg('drop')}</span><span class="sep"></span>
          <span class="tx">¥</span><span class="tx">%</span><span class="tx">.0</span><span class="tx">.00</span><span class="tx">123 ${svg('drop')}</span>
          <span class="sep"></span><span class="tx">デフォルト... ${svg('drop')}</span><span class="sep"></span><span class="tx">10</span>
          <span class="sep"></span><span class="tx b">B</span><span class="tx i">I</span><span class="tx s">S</span><span class="tx u">A</span>
          <span class="sep"></span><span class="ti">${svg('filter')}</span><span class="ti">${svg('sum')}</span>
        </div>
        <div class="sh-fx"><span class="ref" id="gwRef">${esc(o.sel || 'A1')}</span><span class="fx"><i>fx</i></span><span class="val" id="gwVal">${esc(o.val || '')}</span></div>
        <div class="sh-grid" id="gwGrid">${head}${body}</div>
        <div class="sh-tabs"><span class="ti">${svg('add')}</span><span class="ti">${svg('list')}</span>${tabs}<span class="sp"></span>${o.status ? `<span class="sum">${esc(o.status)}</span>` : ''}</div>
      </div>`;
    if (o.sel) select(root, o.sel);
    return root;
  }
  /** selects a cell (or a column's cells r1..r2: 'G2:G117') and shows its value in the formula bar */
  function select(target, ref, val) {
    const root = at(target);
    root.querySelectorAll('.sh-grid .c.sel, .sh-grid .c.rng').forEach((e) => e.classList.remove('sel', 'rng'));
    const [a, b] = ref.split(':');
    const cellEl = (r) => root.querySelector(`.sh-grid [data-c="${r}"]`);
    if (b) {
      const col = a.replace(/\d+/g, ''), r1 = +a.replace(/\D/g, ''), r2 = +b.replace(/\D/g, '');
      for (let r = r1; r <= r2; r++) { const e = cellEl(col + r); if (e) e.classList.add('rng'); }
    }
    const first = cellEl(a);
    if (first) first.classList.add('sel');
    root.querySelector('#gwRef').textContent = ref;
    root.querySelector('#gwVal').textContent = val != null ? val : first ? first.textContent : '';
  }

  /* ============================================================== Gmail */
  function gmail(target, o = {}) {
    const root = at(target);
    const nav = (o.nav || []).map((n) => {
      if (n.sec) return `<div class="sec">${esc(n.sec)}<span>${svg('add')}</span></div>`;
      const ic = n.label ? 'label' : n.icon || 'inbox';
      return `<div class="it${n.on ? ' on' : ''}" data-nav="${esc(n.name)}"><span class="ic">${svg(ic)}</span><span class="nm">${esc(n.name)}</span>${n.n != null ? `<span class="n">${esc(n.n)}</span>` : ''}</div>`;
    }).join('');
    const m = o.mail || {};
    const chips = (m.chips || []).map((c) => `<span class="chip">${esc(c)}<i>×</i></span>`).join('');
    root.innerHTML = `
      <div class="gw gw-gm">
        <div class="gm-top">
          <span class="gw-ib">${svg('menu')}</span>
          <span class="lg"><img src="../../shared/favicons/gmail.ico" alt=""><b>Gmail</b></span>
          <span class="srch">${svg('search')}<span>メールを検索</span>${svg('filter')}</span>
          <span class="sp"></span>
          <span class="gw-ib">${svg('help')}</span><span class="gw-ib">${svg('gear')}</span>
          <span class="gw-av">${esc(o.user || 'H')}</span>
        </div>
        <div class="gm-body">
          <div class="gm-nav">
            <div class="cmp">${svg('pen')}作成</div>
            ${nav}
          </div>
          <div class="gm-main">
            <div class="gm-bar"><span class="gw-ib">${svg('back')}</span><span class="sp"></span><span class="pg">${esc(m.pos || '')}</span></div>
            <div class="gm-mail">
              <div class="subj"><h2>${esc(m.subject || '')}</h2>${chips}</div>
              <div class="hdr">
                <span class="av">${esc((m.fromName || 'H').slice(0, 1))}</span>
                <div class="who"><div><b>${esc(m.fromName || '')}</b> <span class="addr">&lt;${esc(m.from || '')}&gt;</span></div>
                  <div class="to">To: ${esc(m.to || '')} ${svg('drop')}</div></div>
                <span class="when">${esc(m.when || '')}</span>
                <span class="gw-ib">${svg('star')}</span><span class="gw-ib">${svg('reply')}</span><span class="gw-ib">${svg('more')}</span>
              </div>
              <pre class="txt" id="gwMailBody">${esc(m.body || '')}</pre>
            </div>
          </div>
        </div>
      </div>`;
    return root;
  }

  window.GWS = { gas, sheets, select, gmail, FAV, esc, svg, $: (target, sel) => at(target).querySelector(sel) };
})();
