/*
 * 画面の HTML（中身は ui/runtime.js が描きます）。アプリの JavaScript カスタマイズとプラグインのファイルを、
 * kintone と同じく画面のスクリプトとして読み込みます（プラグインのファイルの実行中は kintone.$PLUGIN_ID がそのプラグインの ID）。
 */
'use strict';
const Q = require('../lib/query');

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const PAGE_TITLE = { index: 'レコードの一覧', show: 'レコードの詳細', create: 'レコードの追加' };

function shell({ title, boot, css = [], scripts = [] }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/k/static/kintone.css">
${css.map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join('\n')}
</head>
<body class="kl-body">
<div id="kl-root"></div>
<script>window.__KL__ = ${json(boot)};</script>
<script src="/k/static/runtime.js"></script>
${scripts.join('\n')}
<script>kintoneLocal.start();</script>
</body>
</html>`;
}

function user(s) { return { id: s.user.id || '1', code: s.user.code, name: s.user.name, email: s.user.email || '', isGuest: false, language: 'ja', timezone: 'Asia/Tokyo' }; }

/** the files of the app's customization and of its plugins, in kintone's order: plugins first, then the app's own files */
function assets(S, a, side, s) {
  const css = [], scripts = [];
  for (const x of a.plugins || []) {
    if (x.enabled === false) continue;
    const pl = S.conf.plugins.find((y) => y.id === x.id);
    if (!pl) continue;
    const m = pl.manifest[side] || {};
    const url = (f) => (/^https?:/.test(f) ? f : `/k/local/plugin/${pl.id}/${f}`);
    (m.css || []).forEach((f) => css.push(url(f)));
    for (const f of m.js || []) scripts.push(`<script>kintone.$PLUGIN_ID = ${json(pl.id)};</script><script src="${esc(url(f))}"></script>`);
  }
  if (scripts.length) scripts.push('<script>kintone.$PLUGIN_ID = undefined;</script>');
  const c = a.customize;
  const on = c && (c.scope === 'ALL' || (c.scope === 'ADMIN' && s.user.admin));
  if (on) {
    for (const x of c.desktop.css || []) css.push(x.type === 'URL' ? x.url : `/k/local/file/${encodeURIComponent(x.file.fileKey)}/${encodeURIComponent(x.file.name)}`);
    for (const x of c.desktop.js || []) scripts.push(`<script src="${esc(x.type === 'URL' ? x.url : `/k/local/file/${encodeURIComponent(x.file.fileKey)}/${encodeURIComponent(x.file.name)}`)}"></script>`);
  }
  return { css, scripts };
}

function appBoot(S, a) {
  return { id: String(a.id), name: a.name, icon: a.icon || 'doc', theme: a.theme || 'WHITE', fields: a.fields, layout: a.layout || [], views: a.views || {}, code: a.code || '' };
}

function app(S, s, id, kind, url) {
  const a = S.app(id);
  if (!a) return null;
  const boot = { page: kind, app: appBoot(S, a), user: user(s), token: s.token, now: S.now().toISOString(), pluginConfigs: a.pluginConfigs || {} };
  if (kind === 'index') {
    const views = Object.values(a.views || {}).sort((x, y) => Number(x.index) - Number(y.index));
    const v = views.find((x) => String(x.id) === url.searchParams.get('view')) || views[0] || { id: '20', name: '（すべて）', type: 'LIST', fields: Object.keys(a.fields).filter((c) => !['SUBTABLE', 'SPACER', 'LABEL', 'HR', 'GROUP', 'FILE'].includes(a.fields[c].type)).slice(0, 8), filterCond: '', sort: 'レコード番号 desc' };
    const offset = Number(url.searchParams.get('offset') || 0);
    const size = 20;
    const cond = [v.filterCond, url.searchParams.get('q') || ''].filter(Boolean).map((x) => `(${x})`).join(' and ');
    const order = v.sort ? ` order by ${v.sort.replace(/レコード番号/g, '$id')}` : ' order by $id desc';
    const fieldTypes = { $id: { type: '__ID__' }, ...a.fields };
    let res;
    try { res = Q.run(`${cond}${order} limit ${size} offset ${offset}`, S.records(a.id), { fields: fieldTypes, now: () => S.now(), user: s.user }); } catch (e) { res = { records: [], total: 0 }; }
    const rest = require('../lib/rest');
    const A = rest.api(S);
    boot.view = { id: String(v.id), name: v.name, type: v.type || 'LIST', fields: v.fields || [], index: v.index };
    boot.views = views.map((x) => ({ id: String(x.id), name: x.name }));
    boot.records = res.records.map((r) => A.present(a, r));
    boot.offset = offset; boot.size = size; boot.total = res.total;
    boot.query = `${cond}${order} limit ${size} offset ${offset}`;
    boot.condition = cond;
  }
  const { css, scripts } = assets(S, a, 'desktop', s);
  return shell({ title: `${a.name} - ${PAGE_TITLE[kind]}`, boot, css, scripts });
}

function pluginConfig(S, s, id, pluginId) {
  const a = S.app(id);
  const pl = S.conf.plugins.find((y) => y.id === pluginId);
  if (!a || !pl) return null;
  const m = pl.manifest.config || {};
  const fs = require('fs'), path = require('path');
  const html = m.html ? fs.readFileSync(path.join(S.P('plugins', pl.id), ...m.html.split('/')), 'utf8') : '';
  const url = (f) => (/^https?:/.test(f) ? f : `/k/local/plugin/${pl.id}/${f}`);
  const scripts = (m.js || []).map((f) => `<script>kintone.$PLUGIN_ID = ${json(pl.id)};</script><script src="${esc(url(f))}"></script>`);
  const boot = { page: 'pluginConfig', app: appBoot(S, a), user: user(s), token: s.token, now: S.now().toISOString(), pluginConfigs: { ...(a.pluginConfigs || {}), ...(a.previewPluginConfigs || {}) }, plugin: { id: pl.id, name: pl.name, description: pl.description, version: pl.version, html } };
  return shell({ title: `${pl.name} - プラグインの設定`, boot, css: (m.css || []).map(url), scripts });
}

/** アプリの設定（「アプリを更新」で、プラグインの設定などを運用環境に反映） */
function settings(S, s, id) {
  const a = S.app(id);
  if (!a) return null;
  const pending = !!(a.previewCustomize || a.previewPlugins || a.previewPluginConfigs);
  const plugins = (a.previewPlugins || a.plugins || []).map((x) => S.conf.plugins.find((y) => y.id === x.id)).filter(Boolean).map((pl) => ({ id: pl.id, name: pl.name, description: pl.description, version: pl.version }));
  const boot = { page: 'settings', app: appBoot(S, a), user: user(s), token: s.token, now: S.now().toISOString(), pluginConfigs: {}, pending, plugins };
  return shell({ title: `${a.name} - アプリの設定`, boot });
}

function portal(S, s) {
  const boot = { page: 'portal', user: user(s), token: s.token, now: S.now().toISOString(), apps: S.conf.apps.map((a) => ({ id: String(a.id), name: a.name, icon: a.icon || 'doc' })) };
  return shell({ title: 'ポータル', boot });
}

module.exports = { app, pluginConfig, settings, portal };
