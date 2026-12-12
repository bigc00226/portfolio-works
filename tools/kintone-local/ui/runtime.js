/*
 * kintone-local の画面と JavaScript API（window.kintone）— 開発用の代わり（自作・本物の kintone ではありません）
 * API の動きは cybozu developer network の JavaScript API のページのとおりです：
 *  - kintone.events.on / off。同じイベントの複数のハンドラーは登録順に実行し、最後のハンドラーが return したイベント
 *    オブジェクトを反映（return しなければ反映しない）。
 *  - Promise（thenable）を return できるのは、表示・保存・保存後などのイベント。値を変更したときのイベント（change）は
 *    Promise に対応していないので、Promise を return しても反映しない。
 *  - 書き換えられないフィールド（レコード番号・作成者・作成日時・更新者・更新日時・計算・添付ファイル など）は反映しない。
 *  - field.error / event.error / field.disabled / event.url。
 *  - kintone.app.record.get() / set() は kintone.events.on() のハンドラーの中では使えない。
 *  - kintone.plugin.app.getConfig / setConfig（値は文字列だけ）。
 * 画面の見た目は kintone ヘルプの画面写真をもとにした再現です。
 */
(function () {
  'use strict';
  const B = window.__KL__;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  const SYSTEM = ['RECORD_NUMBER', 'CREATOR', 'CREATED_TIME', 'MODIFIER', 'UPDATED_TIME', 'STATUS', 'STATUS_ASSIGNEE', 'CATEGORY', '__ID__', '__REVISION__'];
  const NOT_WRITABLE = new Set([...SYSTEM, 'CALC', 'FILE']);
  const F = (B.app && B.app.fields) || {};

  /* ---------------------------------------------------------------- icons (drawn for this reconstruction) */
  const I = {
    menu: '<svg viewBox="0 0 24 24"><path d="M3 6h18v2.2H3zm0 5h18v2.2H3zm0 5h18v2.2H3z"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M12 3 2 12h3v9h5.5v-6h3v6H19v-9h3z"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M12 22a2.3 2.3 0 0 0 2.3-2.3H9.7A2.3 2.3 0 0 0 12 22zm7-6.2V11c0-3.3-2.2-6-5.3-6.7V3.5a1.7 1.7 0 0 0-3.4 0v.8C7.2 5 5 7.7 5 11v4.8L3 18v1h18v-1z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 2.5 2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4l-6.1 3.5 1.5-6.8-5.2-4.6 6.9-.7z"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
    help: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 17h-2v-2h2zm2.1-7.7-.9.9c-.7.7-1.2 1.3-1.2 2.8h-2v-.5c0-1.1.5-2.1 1.2-2.8l1.2-1.3a2 2 0 1 0-3.4-1.4H8a4 4 0 1 1 7.1 2.3z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 4.2-1.6l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M5.6 8.6 12 15l6.4-6.4 1.2 1.2L12 17.4 4.4 9.8z"/></svg>',
    chevR: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7-1.2-1.2 5.8-5.8-5.8-5.8z"/></svg>',
    chevL: '<svg viewBox="0 0 24 24"><path d="m15 5 1.2 1.2-5.8 5.8 5.8 5.8L15 19l-7-7z"/></svg>',
    listv: '<svg viewBox="0 0 28 20"><rect x="1" y="1" width="26" height="18" rx="1.5" fill="#fff" stroke="#3498db" stroke-width="1.6"/><path d="M1 6.5h26M1 12.5h26M9 1v18" stroke="#3498db" stroke-width="1.4"/></svg>',
    graph: '<svg viewBox="0 0 32 24"><path d="M3 18 10 8l7 7 10-11" fill="none" stroke="#fff" stroke-width="2"/><circle cx="3" cy="18" r="2.6" fill="#3498db" stroke="#fff" stroke-width="1.8"/><circle cx="10" cy="8" r="2.6" fill="#3498db" stroke="#fff" stroke-width="1.8"/><circle cx="17" cy="15" r="2.6" fill="#3498db" stroke="#fff" stroke-width="1.8"/><circle cx="27" cy="4" r="2.6" fill="#3498db" stroke="#fff" stroke-width="1.8"/></svg>',
    filter: '<svg viewBox="0 0 24 24"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M5 9h3v11H5zm5.5-5h3v16h-3zM16 12h3v8h-3z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
    doc: '<svg viewBox="0 0 16 20"><path d="M1 1h9.5L15 5.5V19H1z" fill="#3498db"/><path d="M10.5 1v4.5H15" fill="#2a7ab8"/></svg>',
    pencil: '<svg viewBox="0 0 24 24"><path d="M3 17.3V21h3.8L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z"/></svg>',
    xc: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m8.5 8.5 7 7m0-7-7 7" stroke="#fff" stroke-width="2.2"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M16 3v2h-1v6l2 2v2h-4v6h-2v-6H7v-2l2-2V5H8V3z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M11 10h2v8h-2zm0-4h2v2h-2z" fill="#fff"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h16v1.6H4zM14.6 4.4l2.9 2.9L9 15.8l-3.6.7.7-3.6z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><path d="M8 3h9l4 4v11H8z M4 7h3v13h10v1.5H2.5V7z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    add: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 7v10M7 12h10" stroke="#fff" stroke-width="2.2"/></svg>',
    remove: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7 12h10" stroke="#fff" stroke-width="2.2"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><path d="M7 2h2v2h6V2h2v2h3v17H4V4h3zm-1 7v10h12V9z"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.6-4.4 4-7 8.5-7s7.9 2.6 8.5 7z"/></svg>',
    clip: '<svg viewBox="0 0 24 24"><path d="M16.5 6v11.5a4.5 4.5 0 0 1-9 0V5a3 3 0 0 1 6 0v10.5a1.5 1.5 0 0 1-3 0V6H9v9.5a3 3 0 0 0 6 0V5a4.5 4.5 0 0 0-9 0v12.5a6 6 0 0 0 12 0V6z"/></svg>',
    appicon: {
      doc: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#e5545e"/><path d="M14 9h15l7 7v23H14z" fill="#fff"/><path d="M29 9v7h7" fill="#f3b6ba"/><path d="M18 22h14M18 27h14M18 32h10" stroke="#e5545e" stroke-width="2"/></svg>',
      yen: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#3aa8d8"/><path d="M12 10h24v28H12z" fill="#fff"/><path d="m18 15 6 8 6-8M24 23v12M18 25h12M18 30h12" stroke="#3aa8d8" stroke-width="2.4" fill="none"/></svg>',
      wrench: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#f0a830"/><path d="M33 10a7 7 0 0 0-8.4 8.6L12 31.2l4.8 4.8 12.6-12.6A7 7 0 0 0 38 15l-4 4-3.4-1-1-3.4 4-4z" fill="#fff"/></svg>',
      building: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#5a9e6f"/><path d="M14 38V12h14v26zm14 0V20h8v18z" fill="#fff"/><path d="M18 16h2v3h-2zm4 0h2v3h-2zm-4 6h2v3h-2zm4 0h2v3h-2zm-4 6h2v3h-2zm4 0h2v3h-2zm9-4h2v3h-2zm0 6h2v3h-2z" fill="#5a9e6f"/></svg>',
      box: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#8a6fc9"/><path d="M24 9 38 16v16l-14 7-14-7V16z" fill="#fff"/><path d="m10 16 14 7 14-7M24 23v16" stroke="#8a6fc9" stroke-width="2" fill="none"/></svg>',
    },
  };

  /* ---------------------------------------------------------------- formatting */
  function fmtNumber(f, v) {
    if (v === '' || v == null) return '';
    let s = String(v);
    if (f.displayScale !== undefined && f.displayScale !== '' && isFinite(+s)) s = (+s).toFixed(+f.displayScale);
    if (f.digit) { const [i, d] = s.split('.'); s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d != null ? '.' + d : ''); }
    if (f.unit) s = f.unitPosition === 'AFTER' ? s + f.unit : f.unit + s;
    return s;
  }
  function jst(iso) {
    if (!iso) return '';
    const t = new Date(new Date(iso).getTime() + 9 * 3600e3);
    return t.toISOString().slice(0, 16).replace('T', ' ');
  }
  function display(f, cell) {
    if (!cell) return '';
    const v = cell.value;
    switch (f.type) {
      case 'NUMBER': case 'CALC': return esc(fmtNumber(f, v));
      case 'CREATED_TIME': case 'UPDATED_TIME': case 'DATETIME': return esc(jst(v));
      case 'CREATOR': case 'MODIFIER': return `<span class="kl-user">${I.user}${esc(v && v.name)}</span>`;
      case 'USER_SELECT': return (v || []).map((u) => `<span class="kl-user">${I.user}${esc(u.name)}</span>`).join(' ');
      case 'CHECK_BOX': case 'MULTI_SELECT': return (v || []).map(esc).join('<br>');
      case 'FILE': return (v || []).map((x) => `<a class="kl-file" href="/k/v1/file.json?fileKey=${encodeURIComponent(x.fileKey)}">${I.clip}${esc(x.name)}</a> <span class="kl-file-size">(${Math.max(1, Math.round(+x.size / 1024))} KB)</span>`).join('<br>');
      case 'MULTI_LINE_TEXT': return esc(v).replace(/\n/g, '<br>');
      case 'LINK': return `<a href="${esc(v)}">${esc(v)}</a>`;
      default: return esc(v);
    }
  }

  /* ---------------------------------------------------------------- events */
  const handlers = {};
  let inHandler = 0;
  const events = {
    on(type, fn) { (Array.isArray(type) ? type : [type]).forEach((t) => (handlers[t] = handlers[t] || []).push(fn)); },
    off(type, fn) {
      if (type == null) { Object.keys(handlers).forEach((k) => delete handlers[k]); return true; }
      (Array.isArray(type) ? type : [type]).forEach((t) => { if (!fn) delete handlers[t]; else handlers[t] = (handlers[t] || []).filter((x) => x !== fn); });
      return true;
    },
  };
  const isThenable = (x) => x && typeof x.then === 'function';
  /** runs the handlers of a type; resolves to what the last handler returned (undefined: nothing to apply) */
  async function dispatch(type, ev, promiseOk) {
    let last;
    for (const fn of handlers[type] || []) {
      let r;
      inHandler++;
      try { r = fn(ev); } catch (e) { console.error(e); r = undefined; } finally { inHandler--; }
      if (isThenable(r)) {
        if (!promiseOk) r = undefined; // 値を変更したときのイベントは Promise に対応していない
        else { try { r = await r; } catch (e) { console.error(e); return { cancelled: true }; } }
      }
      last = r;
    }
    return last;
  }

  /* ---------------------------------------------------------------- chrome */
  function chrome(crumbs) {
    const app = B.app;
    const icon = app ? I.appicon[app.icon] || I.appicon.doc : '';
    return `
      <div class="kl-header"><a class="kl-logo" href="/k/"><img src="/k/static/logo.svg" alt="kintone"></a><span class="kl-sp"></span>
        <div class="kl-usermenu"><span class="kl-avatar">${I.user}</span><span class="kl-username">${esc(B.user.name)}</span><span class="kl-uchev">${I.chev}</span></div></div>
      <div class="kl-toolbar"><span class="kl-tool">${I.menu}</span><a class="kl-tool" href="/k/">${I.home}</a><span class="kl-tool">${I.bell}</span><span class="kl-tool">${I.star}</span><span class="kl-sp"></span>
        <span class="kl-tool">${I.gear}</span><span class="kl-tool">${I.help}</span><div class="kl-search"><input placeholder="${app ? 'アプリ内検索' : 'kintone内検索'}"><span class="kl-search-btn">${I.search}</span></div></div>
      ${app ? `<div class="kl-apptitle"><span class="kl-appicon">${icon}</span><span class="kl-appname">${esc(app.name)}</span></div>` : ''}
      <div class="kl-crumbs"><a class="kl-crumb-home" href="/k/">${I.home}</a>${crumbs.map((c) => `<span class="kl-crumb">${c}</span>`).join('')}<span class="kl-sp"></span><span class="kl-crumb-ico">${I.pin}</span><span class="kl-crumb-ico kl-crumb-info">${I.info}</span></div>`;
  }
  const appLink = () => `アプリ: <a href="/k/${B.app.id}/">${esc(B.app.name)}</a>`;

  /* ================================================================ record list */
  function renderIndex() {
    const v = B.view;
    const cols = v.fields.filter((c) => F[c] || c === 'レコード番号');
    const from = B.total ? B.offset + 1 : 0, to = B.offset + B.records.length;
    const row = (r, i) => `<tr class="kl-row${i % 2 ? ' kl-odd' : ''}" data-id="${r.$id.value}"><td class="kl-cell-detail"><a href="/k/${B.app.id}/show#record=${r.$id.value}">${I.doc}</a></td>${cols.map((c) => `<td class="kl-cell kl-cell-${F[c] ? F[c].type.toLowerCase() : ''}" data-code="${esc(c)}"><div class="kl-cell-in">${display(F[c] || { type: 'TEXT' }, r[c])}</div></td>`).join('')}<td class="kl-cell-ops"><a href="/k/${B.app.id}/show#record=${r.$id.value}&mode=edit" class="kl-op-edit">${I.pencil}</a><span class="kl-op-del">${I.xc}</span></td></tr>`;
    $('#kl-root').innerHTML = `${chrome([appLink()])}
      <div class="kl-content kl-index">
        <div class="kl-index-toolbar">
          <div class="kl-viewsel"><span class="kl-viewsel-ico">${I.listv}</span><span class="kl-viewsel-name">${esc(v.name)}</span><span class="kl-viewsel-chev">${I.chev}</span></div><div class="kl-graphsel">${I.graph}<span class="kl-viewsel-chev">${I.chev}</span></div>
          <span class="kl-tb-btn">${I.filter}</span><span class="kl-tb-btn">${I.chart}</span>
          <div class="kl-hms" id="kl-index-hms"></div>
          <span class="kl-sp"></span>
          <a class="kl-add" href="/k/${B.app.id}/edit" title="レコードを追加する">${I.plus}</a><span class="kl-tb-ico">${I.gear}<span class="kl-mini-chev">${I.chev}</span></span><span class="kl-tb-ico">${I.more}</span>
        </div>
        <div class="kl-header-space" id="kl-index-hs"></div>
        <div class="kl-pager"><span>${from} - ${to}　（${B.total.toLocaleString()}件中）</span><span class="kl-pg${B.offset > 0 ? '' : ' off'}">${I.chevL}</span><span class="kl-pg${to < B.total ? '' : ' off'}">${I.chevR}</span></div>
        <div class="kl-list-wrap"><table class="kl-list"><thead><tr><th class="kl-th-detail"></th>${cols.map((c) => `<th data-code="${esc(c)}"><div class="kl-th-in">${esc(F[c] ? F[c].label || c : c)}</div></th>`).join('')}<th class="kl-th-ops"></th></tr></thead>
        <tbody>${B.records.map(row).join('')}</tbody></table></div>
      </div>`;
    return dispatch('app.record.index.show', { type: 'app.record.index.show', appId: Number(B.app.id), viewType: 'list', viewId: Number(v.id), viewName: v.name, records: clone(B.records), offset: B.offset, size: B.records.length, date: null }, true);
  }

  /* ================================================================ record (detail / create / edit) */
  const st = { mode: null, record: null, recordId: null, revision: null, shown: {}, topError: null, saving: false };
  function hashParams() { return Object.fromEntries(location.hash.replace(/^#/, '').split('&').filter(Boolean).map((s) => s.split('=').map(decodeURIComponent))); }

  async function loadRecord(id) {
    const r = await kintone.api(kintone.api.url('/k/v1/record.json', true), 'GET', { app: B.app.id, id });
    return r.record;
  }
  function newRecord() {
    const rec = {};
    for (const [c, f] of Object.entries(F)) {
      if (['LABEL', 'SPACER', 'HR', 'GROUP', 'REFERENCE_TABLE'].includes(f.type)) continue;
      if (SYSTEM.includes(f.type)) { rec[c] = { type: f.type, value: f.type === 'CREATOR' || f.type === 'MODIFIER' ? { code: B.user.code, name: B.user.name } : '' }; continue; }
      let v;
      if (f.type === 'SUBTABLE') v = [newRow(f)];
      else if (['CHECK_BOX', 'MULTI_SELECT', 'USER_SELECT', 'FILE'].includes(f.type)) v = [];
      else if (f.type === 'DATE' && f.defaultNowValue) v = new Date(new Date(B.now).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
      else if (f.type === 'RADIO_BUTTON') v = f.defaultValue || Object.keys(f.options || {})[0] || '';
      else v = f.defaultValue != null ? String(f.defaultValue) : '';
      rec[c] = { type: f.type, value: v };
    }
    return rec;
  }
  let tmpRow = 0;
  function newRow(t) {
    const value = {};
    for (const [c, f] of Object.entries(t.fields)) value[c] = { type: f.type, value: f.defaultValue != null ? String(f.defaultValue) : '' };
    return { id: null, value, $tmp: `tmp-${++tmpRow}` };
  }
  const editing = () => st.mode === 'edit' || st.mode === 'create';
  const evPrefix = () => (st.mode === 'create' ? 'app.record.create' : st.mode === 'edit' ? 'app.record.edit' : 'app.record.detail');
  /** the record as the events and kintone.app.record.get() see it */
  function exposed() {
    const r = clone(st.record);
    for (const [c, cell] of Object.entries(r)) {
      if (cell.type === 'SUBTABLE') cell.value.forEach((row) => { delete row.$tmp; });
    }
    return r;
  }
  /** what a handler returned (or kintone.app.record.set() got) → the record on the screen */
  function apply(rec, o = {}) {
    if (!rec) return;
    for (const [c, given] of Object.entries(rec)) {
      const cur = st.record[c];
      if (!cur || !given) continue;
      if ('error' in given) cur.error = given.error; else if (o.clearErrors) delete cur.error;
      if (o.disabled && 'disabled' in given) cur.disabled = !!given.disabled;
      if (o.values && !NOT_WRITABLE.has(cur.type)) {
        if (cur.type === 'SUBTABLE') {
          const rows = Array.isArray(given.value) ? given.value : [];
          cur.value = rows.map((row, i) => {
            const old = cur.value.find((x) => row.id != null && String(x.id) === String(row.id)) || cur.value[i] || newRow(F[c]);
            const out = { id: row.id != null ? row.id : old.id, value: {}, $tmp: old.$tmp };
            for (const [k, ff] of Object.entries(F[c].fields)) {
              const g = row.value && row.value[k];
              const keep = old.value[k] || { type: ff.type, value: '' };
              out.value[k] = { type: ff.type, value: g && 'value' in g && !NOT_WRITABLE.has(ff.type) ? normalize(ff, g.value) : keep.value };
              if (g && 'error' in g) out.value[k].error = g.error;
              if (g && o.disabled && 'disabled' in g) out.value[k].disabled = !!g.disabled; else if (keep.disabled) out.value[k].disabled = keep.disabled;
            }
            return out;
          });
        } else if ('value' in given) cur.value = normalize(F[c], given.value);
      }
    }
  }
  function normalize(f, v) {
    if (f.type === 'NUMBER') { if (v === null || v === undefined) return ''; if (v === '#INVALID!') return undefined; return String(v); }
    if (['CHECK_BOX', 'MULTI_SELECT', 'USER_SELECT'].includes(f.type)) return Array.isArray(v) ? v : [];
    return v == null ? '' : v;
  }

  /* ---- layout */
  function fieldBox(code, f, size, cell, key) {
    const shown = st.shown[code] !== false;
    const w = size && size.width ? ` style="width:${size.width}px"` : '';
    const req = f.required ? '<span class="kl-req">*</span>' : '';
    const err = cell && cell.error ? `<div class="kl-ferr">${esc(cell.error)}</div>` : '';
    const ctl = editing() && !SYSTEM.includes(f.type) && f.type !== 'CALC' ? control(code, f, cell, key, size) : `<div class="kl-value kl-value-${f.type.toLowerCase()}"${size && size.width ? ` style="width:${size.width}px"` : ''}>${display(f, cell) || '&nbsp;'}</div>`;
    return `<div class="kl-field kl-field-${f.type.toLowerCase()}${shown ? '' : ' kl-hidden'}${cell && cell.error ? ' kl-has-err' : ''}" data-code="${esc(code)}"${w}><div class="kl-label">${esc(f.label || code)}${req}</div>${ctl}${err}</div>`;
  }
  function control(code, f, cell, key, size) {
    const v = cell ? cell.value : '';
    const dis = cell && cell.disabled ? ' disabled' : '';
    const k = ` data-key="${esc(key)}"`;
    const w = size && size.width ? ` style="width:${size.width}px"` : '';
    switch (f.type) {
      case 'SINGLE_LINE_TEXT': case 'LINK': return `<div class="kl-ctl"${w}><input class="kl-input" type="text"${k} value="${esc(v)}"${dis}></div>`;
      case 'NUMBER': return `<div class="kl-ctl kl-ctl-num"${w}>${f.unit && f.unitPosition !== 'AFTER' ? `<span class="kl-unit">${esc(f.unit)}</span>` : ''}<input class="kl-input kl-input-num" type="text"${k} value="${esc(v)}"${dis}>${f.unit && f.unitPosition === 'AFTER' ? `<span class="kl-unit">${esc(f.unit)}</span>` : ''}</div>`;
      case 'MULTI_LINE_TEXT': return `<div class="kl-ctl"${w}><textarea class="kl-input kl-textarea"${k}${dis}>${esc(v)}</textarea></div>`;
      case 'DATE': return `<div class="kl-ctl kl-ctl-date"><input class="kl-input kl-input-date" type="text"${k} value="${esc(v)}"${dis}><span class="kl-cal">${I.cal}</span></div>`;
      case 'DROP_DOWN': {
        const opts = Object.keys(f.options || {}).sort((a, b) => optIndex(f, a) - optIndex(f, b));
        return `<div class="kl-ctl kl-ctl-dd"${w}><select class="kl-select"${k}${dis}><option value="">-----</option>${opts.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select><span class="kl-dd-chev">${I.chev}</span></div>`;
      }
      case 'RADIO_BUTTON': {
        const opts = Object.keys(f.options || {}).sort((a, b) => optIndex(f, a) - optIndex(f, b));
        return `<div class="kl-ctl kl-ctl-radio">${opts.map((o) => `<label class="kl-radio"><input type="radio" name="${esc(key)}"${k} value="${esc(o)}"${o === v ? ' checked' : ''}${dis}><span>${esc(o)}</span></label>`).join('')}</div>`;
      }
      case 'USER_SELECT': return `<div class="kl-ctl kl-ctl-user"><div class="kl-user-list">${(v || []).map((u) => `<span class="kl-user">${I.user}${esc(u.name)}</span>`).join('')}</div><span class="kl-user-btn">${I.search}</span><span class="kl-user-btn kl-user-me">${I.user}</span></div>`;
      case 'FILE': return `<div class="kl-ctl kl-ctl-file"><span class="kl-file-pick">参照</span><span class="kl-file-max">(最大1 GB)</span></div>`;
      default: return `<div class="kl-value">${display(f, cell)}</div>`;
    }
  }
  const optIndex = (f, o) => { const x = f.options[o]; return Number(x && typeof x === 'object' ? x.index : x) || 0; };
  function subtable(code, f) {
    const cell = st.record[code];
    const cols = Object.entries(f.fields);
    const lay = (B.app.layout.find((x) => x.type === 'SUBTABLE' && x.code === code) || {}).fields || [];
    const sizeOf = (c) => (lay.find((x) => x.code === c) || {}).size;
    const head = cols.map(([c, ff]) => `<th class="kl-st-th" style="${sizeOf(c) && sizeOf(c).width ? `width:${sizeOf(c).width}px` : ''}">${esc(ff.label || c)}${ff.required ? '<span class="kl-req">*</span>' : ''}</th>`).join('');
    const rows = cell.value.map((row, i) => `<tr class="kl-st-row">${cols.map(([c, ff]) => {
      const x = row.value[c];
      const key = `${code}.${i}.${c}`;
      const inner = editing() && !SYSTEM.includes(ff.type) && ff.type !== 'CALC' ? control(c, ff, x, key, sizeOf(c)) : `<div class="kl-st-value">${display(ff, x) || '&nbsp;'}</div>`;
      return `<td class="kl-st-td kl-st-${ff.type.toLowerCase()}${x && x.error ? ' kl-has-err' : ''}">${inner}${x && x.error ? `<div class="kl-ferr">${esc(x.error)}</div>` : ''}</td>`;
    }).join('')}${editing() ? `<td class="kl-st-ops"><span class="kl-st-add" data-row="${i}" data-table="${esc(code)}">${I.add}</span>${cell.value.length > 1 ? `<span class="kl-st-del" data-row="${i}" data-table="${esc(code)}">${I.remove}</span>` : ''}</td>` : ''}</tr>`).join('');
    return `<div class="kl-subtable${st.shown[code] === false ? ' kl-hidden' : ''}" data-code="${esc(code)}"><div class="kl-label">${esc(f.label || code)}</div><table class="kl-st"><thead><tr>${head}${editing() ? '<th class="kl-st-th-ops"></th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function layoutHtml(rows) {
    return rows.map((row) => {
      if (row.type === 'SUBTABLE') return `<div class="kl-row-l">${subtable(row.code, F[row.code])}</div>`;
      if (row.type === 'GROUP') return `<div class="kl-group"><div class="kl-group-label">${esc(F[row.code] ? F[row.code].label : row.code)}</div>${layoutHtml(row.layout || [])}</div>`;
      const cells = (row.fields || []).map((x) => {
        if (x.type === 'SPACER') return `<div class="kl-spacer" id="kl-space-${esc(x.elementId)}" data-element-id="${esc(x.elementId)}" style="width:${(x.size && x.size.width) || 120}px;min-height:${(x.size && x.size.height) || 40}px"></div>`;
        if (x.type === 'LABEL') return `<div class="kl-flabel" style="${x.size && x.size.width ? `width:${x.size.width}px` : ''}">${x.label}</div>`;
        if (x.type === 'HR') return `<hr class="kl-hr" style="width:${(x.size && x.size.width) || 600}px">`;
        const f = F[x.code];
        if (!f) return '';
        return fieldBox(x.code, f, x.size, st.record[x.code], x.code);
      }).join('');
      return `<div class="kl-row-l">${cells}</div>`;
    }).join('');
  }

  function renderRecord() {
    const crumbs = [appLink(), `一覧: <a href="/k/${B.app.id}/">一覧</a>`];
    if (st.mode !== 'create') crumbs.push(`レコード: ${esc(st.record.レコード番号 ? st.record.レコード番号.value : st.recordId)}`);
    else crumbs.push('レコードの追加');
    const top = editing()
      ? `<div class="kl-edit-bar"><span class="kl-btn kl-btn-cancel" id="kl-cancel">キャンセル</span><span class="kl-btn kl-btn-save" id="kl-save">保存</span><div class="kl-hms" id="kl-record-hms"></div></div>`
      : `<div class="kl-record-bar"><div class="kl-hms" id="kl-record-hms"></div><span class="kl-sp"></span><a class="kl-rb-ico" href="/k/${B.app.id}/show#record=${st.recordId}&mode=edit" title="レコードを編集する">${I.edit}</a><span class="kl-rb-ico" title="再利用する">${I.copy}</span><span class="kl-rb-ico">${I.more}</span><span class="kl-rb-nav">${I.chevL}</span><span class="kl-rb-nav">${I.chevR}</span></div>`;
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    const old = $('#kl-record-hms');
    $('#kl-root').innerHTML = `${chrome(crumbs)}<div class="kl-content kl-record kl-mode-${st.mode}">${top}${st.topError ? `<div class="kl-top-err">${esc(st.topError)}</div>` : ''}<div class="kl-form">${layoutHtml(B.app.layout)}</div></div>`;
    if (old && old.childNodes.length) $('#kl-record-hms').replaceWith(old); // the customization's buttons stay
    if (keepSpaces) for (const [id, el] of Object.entries(keepSpaces)) { const at = $(`#kl-space-${CSS.escape(id)}`); if (at && el) at.replaceWith(el); }
    if (focused) { const el = $(`[data-key="${CSS.escape(focused)}"]`); if (el) el.focus(); }
    bindEdit();
  }
  let keepSpaces = null;
  function rerender() {
    keepSpaces = {};
    $$('.kl-spacer').forEach((el) => { keepSpaces[el.dataset.elementId] = el; });
    renderRecord();
  }

  function cellOf(key) {
    const p = key.split('.');
    if (p.length === 3) return { cell: st.record[p[0]].value[+p[1]].value[p[2]], table: p[0], row: +p[1], code: p[2] };
    return { cell: st.record[key], code: key };
  }
  async function onChange(key, value) {
    const x = cellOf(key);
    x.cell.value = value;
    const r = exposed();
    const ev = { type: `${evPrefix()}.change.${x.code}`, appId: Number(B.app.id), recordId: st.recordId ? Number(st.recordId) : null, record: r, changes: { field: x.table ? r[x.table].value[x.row].value[x.code] : r[x.code], row: x.table ? r[x.table].value[x.row] : null } };
    const ret = await dispatch(ev.type, ev, false);
    if (ret && ret.record) { apply(ret.record, { values: true, disabled: true }); if ('error' in ret) st.topError = ret.error; }
    rerender();
  }
  async function onTable(code, kind, i) {
    const t = st.record[code];
    if (kind === 'add') t.value.splice(i + 1, 0, newRow(F[code])); else t.value.splice(i, 1);
    const r = exposed();
    const ev = { type: `${evPrefix()}.change.${code}`, appId: Number(B.app.id), recordId: st.recordId ? Number(st.recordId) : null, record: r, changes: { field: r[code], row: kind === 'add' ? r[code].value[i + 1] : null } };
    rerender();
    const ret = await dispatch(ev.type, ev, false);
    if (ret && ret.record) apply(ret.record, { values: true, disabled: true });
    rerender();
  }
  function bindEdit() {
    if (!editing()) return;
    $$('[data-key]').forEach((el) => {
      const key = el.dataset.key;
      if (el.tagName === 'SELECT' || el.type === 'radio') el.addEventListener('change', () => onChange(key, el.value));
      else el.addEventListener('change', () => onChange(key, el.value));
    });
    $$('.kl-st-add').forEach((el) => el.addEventListener('click', () => onTable(el.dataset.table, 'add', +el.dataset.row)));
    $$('.kl-st-del').forEach((el) => el.addEventListener('click', () => onTable(el.dataset.table, 'del', +el.dataset.row)));
    $('#kl-cancel').addEventListener('click', () => { location.href = st.mode === 'create' ? `/k/${B.app.id}/` : `/k/${B.app.id}/show#record=${st.recordId}`; });
    $('#kl-save').addEventListener('click', save);
  }
  function clearErrors() {
    st.topError = null;
    for (const cell of Object.values(st.record)) { delete cell.error; if (cell.type === 'SUBTABLE') cell.value.forEach((row) => Object.values(row.value).forEach((x) => delete x.error)); }
  }
  async function save() {
    if (st.saving) return;
    st.saving = true;
    try {
      // the value being typed counts (its change event first)
      const a = document.activeElement;
      if (a && a.dataset && a.dataset.key && a.value !== cellOf(a.dataset.key).cell.value) { a.blur(); await new Promise((r) => setTimeout(r, 30)); }
      clearErrors();
      const type = `${evPrefix()}.submit`;
      const ret = await dispatch(type, { type, appId: Number(B.app.id), recordId: st.recordId ? Number(st.recordId) : null, record: exposed() }, true);
      if (ret && ret.cancelled) { rerender(); return; }
      if (ret && ret.record) {
        apply(ret.record, { values: true });
        const fieldErr = Object.values(ret.record).some((c) => c && (c.error || (c.type === 'SUBTABLE' && (c.value || []).some((row) => Object.values(row.value).some((x) => x && x.error)))));
        if (ret.error || fieldErr) { st.topError = ret.error || null; rerender(); window.scrollTo(0, 0); return; }
      }
      const body = { app: B.app.id, record: {} };
      for (const [c, cell] of Object.entries(st.record)) {
        if (NOT_WRITABLE.has(cell.type)) continue; // FILE too: this screen does not change the files (left out = unchanged)
        if (cell.type === 'SUBTABLE') { body.record[c] = { value: cell.value.map((row) => ({ ...(row.id ? { id: row.id } : {}), value: Object.fromEntries(Object.entries(row.value).filter(([, x]) => !NOT_WRITABLE.has(x.type)).map(([k, x]) => [k, { value: x.value }])) })) }; continue; }
        body.record[c] = { value: cell.value };
      }
      let id = st.recordId;
      try {
        if (st.mode === 'create') { const r = await kintone.api(kintone.api.url('/k/v1/record.json', true), 'POST', body); id = r.id; } else { await kintone.api(kintone.api.url('/k/v1/record.json', true), 'PUT', { ...body, id, revision: st.revision }); }
      } catch (e) {
        st.topError = (e && e.message) || '保存できませんでした。';
        for (const [k, x] of Object.entries((e && e.errors) || {})) {
          const m = /^record\.([^.[]+)(?:\.value\[(\d+)\]\.value\.([^.]+))?\.value$/.exec(k);
          if (!m) continue;
          const cell = m[2] != null ? st.record[m[1]].value[+m[2]].value[m[3]] : st.record[m[1]];
          if (cell) cell.error = x.messages.join(' ');
        }
        rerender(); window.scrollTo(0, 0); return;
      }
      const saved = await loadRecord(id);
      const t2 = `${evPrefix()}.submit.success`;
      const r2 = await dispatch(t2, { type: t2, appId: Number(B.app.id), recordId: Number(id), record: saved }, true);
      if (r2 && r2.url) { location.href = r2.url; return; }
      location.href = `/k/${B.app.id}/show#record=${id}`; // edit → detail is a hash change (hashchange starts the detail screen)
    } finally { st.saving = false; }
  }

  async function startRecord() {
    const h = hashParams();
    st.recordId = h.record || null;
    st.mode = B.page === 'create' ? 'create' : h.mode === 'edit' ? 'edit' : 'detail';
    st.topError = null; keepSpaces = null;
    if (st.mode === 'create') st.record = newRecord(); else { st.record = await loadRecord(st.recordId); st.revision = st.record.$revision.value; }
    const old = $('#kl-record-hms'); if (old) old.innerHTML = '';
    renderRecord();
    const type = `${evPrefix()}.show`;
    const ev = { type, appId: Number(B.app.id), record: exposed() };
    if (st.mode !== 'create') ev.recordId = Number(st.recordId);
    if (st.mode === 'create') ev.reuse = false;
    const ret = await dispatch(type, ev, true);
    if (ret && ret.record && editing()) { apply(ret.record, { values: true, disabled: true }); rerender(); }
  }

  /* ================================================================ plugin settings */
  function renderPluginConfig() {
    const p = B.plugin;
    $('#kl-root').innerHTML = `${chrome([appLink(), `<a href="#">アプリの設定</a>`, `<a href="#">プラグイン</a>`, esc(p.name)])}
      <div class="kl-content kl-plugin-config"><div class="kl-pc-head"><h1 class="kl-pc-title">${esc(p.name)}</h1><span class="kl-pc-ver">バージョン ${esc(p.version)}</span></div>
      <div class="kl-pc-desc">${esc(p.description || '')}</div><div class="kl-pc-body" id="kl-plugin-config">${p.html}</div></div>`;
  }

  /* ================================================================ app settings */
  function renderSettings() {
    const tabs = ['フォーム', '一覧', 'グラフ', '設定'];
    $('#kl-root').innerHTML = `${chrome([appLink(), 'アプリの設定'])}
      <div class="kl-content kl-settings">
        <div class="kl-set-head"><span class="kl-set-icon">${I.appicon[B.app.icon] || I.appicon.doc}</span><div class="kl-set-title"><div class="kl-set-name">${esc(B.app.name)}</div><div class="kl-set-memo">アプリ管理者用メモはありません</div></div><span class="kl-sp"></span>
          <a class="kl-btn kl-btn-cancel" href="/k/${B.app.id}/">変更を中止</a><span class="kl-btn kl-btn-save" id="kl-deploy">アプリを更新</span></div>
        <div class="kl-set-tabs">${tabs.map((t) => `<span class="kl-set-tab${t === '設定' ? ' on' : ''}">${t}</span>`).join('')}</div>
        ${B.pending ? '<div class="kl-set-note">変更内容はまだ運用環境に反映されていません。「アプリを更新」をクリックすると反映されます。</div>' : ''}
        <h3 class="kl-set-h">プラグイン</h3>
        <table class="kl-set-plugins"><thead><tr><th>状態</th><th>プラグイン名</th><th>設定</th><th>説明</th></tr></thead><tbody>
        ${B.plugins.map((x) => `<tr><td class="kl-set-on">有効</td><td>${esc(x.name)}</td><td><a class="kl-set-gear" href="/k/admin/app/${B.app.id}/plugin/config?pluginId=${encodeURIComponent(x.id)}">${I.gear}</a></td><td>${esc(x.description || '')}</td></tr>`).join('') || '<tr><td colspan="4">プラグインは追加されていません。</td></tr>'}
        </tbody></table>
      </div>`;
    $('#kl-deploy').addEventListener('click', async () => {
      await kintone.api(kintone.api.url('/k/v1/preview/app/deploy.json', true), 'POST', { apps: [{ app: B.app.id }] });
      location.href = `/k/${B.app.id}/`;
    });
  }

  /* ================================================================ portal */
  function renderPortal() {
    $('#kl-root').innerHTML = `${chrome(['ポータル'])}<div class="kl-content kl-portal"><h2 class="kl-portal-h">アプリ</h2><div class="kl-portal-apps">${B.apps.map((a) => `<a class="kl-portal-app" href="/k/${a.id}/"><span class="kl-appicon">${I.appicon[a.icon] || I.appicon.doc}</span><span>${esc(a.name)}</span></a>`).join('')}</div></div>`;
  }

  /* ================================================================ window.kintone */
  function qs(params) {
    const out = [];
    const add = (k, v) => {
      if (v == null) return;
      if (Array.isArray(v)) v.forEach((x, i) => add(`${k}[${i}]`, x));
      else if (typeof v === 'object') Object.entries(v).forEach(([kk, vv]) => add(`${k}.${kk}`, vv));
      else out.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    };
    Object.entries(params || {}).forEach(([k, v]) => add(k, v));
    return out.join('&');
  }
  function api(pathOrUrl, method, params, success, failure) {
    const url = new URL(pathOrUrl, location.origin);
    const m = String(method).toUpperCase();
    const p = (async () => {
      const opt = { method: m, headers: { 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' };
      let u = url.pathname;
      if (m === 'GET' || m === 'DELETE') { if (m === 'DELETE') { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify({ ...params, __REQUEST_TOKEN__: B.token }); } else u += `?${qs(params)}`; } else { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify({ ...params, __REQUEST_TOKEN__: B.token }); }
      const res = await fetch(u, opt);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw body;
      return body;
    })();
    if (success) { p.then(success, failure || (() => {})); return undefined; }
    return p;
  }
  api.url = (path) => `${location.origin}${path}`;
  api.urlForGet = (path, params) => `${location.origin}${path}?${qs(params)}`;
  api.getConcurrencyLimit = () => Promise.resolve({ limit: 100, running: 0 });
  const space = (id) => document.getElementById(id);
  const guard = (name) => { if (inHandler) throw new Error(`${name} は kintone.events.on() のイベントハンドラーの中では使えません。`); };

  window.kintone = {
    events,
    Promise: window.Promise,
    $PLUGIN_ID: undefined,
    api,
    getRequestToken: () => B.token,
    getLoginUser: () => ({ ...B.user }),
    getUiVersion: () => 2,
    app: {
      getId: () => (B.app ? Number(B.app.id) : null),
      getHeaderMenuSpaceElement: () => (B.page === 'index' ? space('kl-index-hms') : null),
      getHeaderSpaceElement: () => (B.page === 'index' ? space('kl-index-hs') : null),
      getQueryCondition: () => (B.page === 'index' ? B.condition : null),
      getQuery: () => (B.page === 'index' ? B.query : null),
      getFieldElements: (code) => (B.page === 'index' ? $$(`.kl-list tbody td[data-code="${CSS.escape(code)}"]`) : null),
      record: {
        getId: () => (st.recordId ? Number(st.recordId) : null),
        get: () => { guard('kintone.app.record.get()'); return st.record ? { record: exposed() } : null; },
        set: (obj) => { guard('kintone.app.record.set()'); if (!editing() || !obj || !obj.record) return; apply(obj.record, { values: true, disabled: true }); rerender(); },
        getHeaderMenuSpaceElement: () => (B.page === 'show' || B.page === 'create' ? space('kl-record-hms') : null),
        getSpaceElement: (id) => space(`kl-space-${id}`),
        getFieldElement: (code) => (st.mode === 'detail' ? $(`.kl-field[data-code="${CSS.escape(code)}"] .kl-value`) : null),
        setFieldShown: (code, shown) => { st.shown[code] = !!shown; const el = $(`.kl-field[data-code="${CSS.escape(code)}"], .kl-subtable[data-code="${CSS.escape(code)}"]`); if (el) el.classList.toggle('kl-hidden', !shown); },
        setGroupFieldOpen: () => {},
      },
    },
    plugin: {
      app: {
        getConfig: (pluginId) => {
          if (!pluginId) throw new Error('プラグインIDを指定してください。');
          return clone(B.pluginConfigs[pluginId] || {});
        },
        setConfig: (config, successCallback) => {
          for (const [k, v] of Object.entries(config || {})) if (typeof v !== 'string') throw new Error(`プラグインの設定の値は文字列で指定してください（${k}）。`);
          const pluginId = B.plugin && B.plugin.id;
          fetch('/k/local/plugin-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: B.app.id, pluginId, config, __REQUEST_TOKEN__: B.token }) }).then(() => {
            B.pluginConfigs[pluginId] = clone(config);
            if (successCallback) successCallback(); else location.href = `/k/admin/app/${B.app.id}/plugin/`;
          });
        },
      },
    },
  };

  // the plugin's settings screen: its HTML is on the page before the plugin's config JS runs
  if (B.page === 'pluginConfig') renderPluginConfig();

  window.kintoneLocal = {
    async start() {
      document.body.classList.add(`kl-page-${B.page}`);
      if (B.page === 'index') await renderIndex();
      else if (B.page === 'show' || B.page === 'create') {
        await startRecord();
        window.addEventListener('hashchange', () => startRecord());
      } else if (B.page === 'settings') renderSettings();
      else if (B.page !== 'pluginConfig') renderPortal();
      document.body.dataset.klReady = '1';
    },
  };
})();
