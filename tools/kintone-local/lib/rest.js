/*
 * kintone REST API（/k/v1/…）— 開発用の代わり。仕様は cybozu developer network の各 API のページのとおり。
 * エラーは { id, code, message, errors } の形で返します（公開資料の形）。文面は公開資料に載っているもの
 * （GAIA_RE01 など）はそのまま、載っていないものは再現です。
 */
'use strict';
const crypto = require('crypto');
const F = require('./fields');
const Q = require('./query');
const { readPlugin } = require('./util');

class ApiError extends Error {
  constructor(status, code, message, errors) { super(message); this.status = status; this.code = code; this.errors = errors; }
}
const errId = () => `${Math.floor(Date.now() / 1000)}-${crypto.randomInt(1e9, 2e9)}`;
const invalid = (errors) => new ApiError(400, 'CB_VA01', '入力内容が正しくありません。', errors);
const notFoundApp = (id) => new ApiError(404, 'GAIA_AP01', `指定したアプリ（id: ${id}）が見つかりません。削除されている可能性があります。`);
const notFoundRecord = (id) => new ApiError(404, 'GAIA_RE01', `指定したレコード（id: ${id}）が見つかりません。`);
const noRight = () => new ApiError(403, 'CB_NO02', '権限がありません。');

function api(S) {
  /* ---------------------------------------------------------------- helpers */
  const getApp = (id, who) => {
    if (id == null || id === '') throw invalid({ app: { messages: ['必須です。'] } });
    const a = S.app(id);
    if (!a) throw notFoundApp(id);
    if (who.via === 'token' && !who.apps.includes(String(a.id))) throw noRight();
    return a;
  };
  const adminOnly = (who) => { if (who.via === 'token') throw new ApiError(403, 'GAIA_NO01', 'このAPIはAPIトークン認証では使用できません。'); };
  const fieldTypes = (a) => {
    const t = { $id: { type: '__ID__' } };
    for (const [c, f] of Object.entries(a.fields)) t[c] = f;
    return t;
  };
  const sysFields = (a) => Object.entries(a.fields).filter(([, f]) => F.SYSTEM.has(f.type));
  /** a stored record as the API returns it (+ $id / $revision, the system fields) */
  function present(a, r, fields) {
    const out = {};
    for (const [code, f] of Object.entries(a.fields)) {
      if (F.DECOR.has(f.type)) continue;
      if (fields && fields.length && !fields.includes(code)) continue;
      if (f.type === 'RECORD_NUMBER') out[code] = { type: f.type, value: a.code ? `${a.code}-${r.$id.value}` : r.$id.value };
      else if (f.type === 'CREATOR') out[code] = { type: f.type, value: r.$meta.creator };
      else if (f.type === 'MODIFIER') out[code] = { type: f.type, value: r.$meta.modifier };
      else if (f.type === 'CREATED_TIME') out[code] = { type: f.type, value: r.$meta.created };
      else if (f.type === 'UPDATED_TIME') out[code] = { type: f.type, value: r.$meta.updated };
      else if (f.type === 'CALC') out[code] = { type: f.type, value: calc(a, f, r) };
      else if (r[code]) out[code] = JSON.parse(JSON.stringify(r[code]));
    }
    if (!fields || !fields.length || fields.includes('$id')) out.$id = { type: '__ID__', value: r.$id.value };
    if (!fields || !fields.length || fields.includes('$revision')) out.$revision = { type: '__REVISION__', value: r.$revision.value };
    return out;
  }
  // 計算フィールド：SUM(テーブル内のフィールド) と四則演算だけ（このプロジェクトで使う分）
  function calc(a, f, r) {
    try {
      const expr = String(f.expression || '').replace(/SUM\(([^)]+)\)/g, (m, c) => {
        const t = Object.entries(a.fields).find(([, x]) => x.type === 'SUBTABLE' && x.fields[c.trim()]);
        if (!t) return '0';
        return String((r[t[0]] ? r[t[0]].value : []).reduce((s, row) => s + Number(row.value[c.trim()].value || 0), 0));
      }).replace(/[^\s\d.+\-*/()]+/g, (c) => { const v = r[c] ? r[c].value : ''; return String(Number(v || 0)); });
      if (!/^[\d\s.+\-*/()]*$/.test(expr)) return '';
      // eslint-disable-next-line no-new-func
      const v = Function(`return (${expr || 0})`)();
      return Number.isFinite(v) ? String(v) : '';
    } catch (e) { return ''; }
  }
  const userOf = (who) => (who.user ? { code: who.user.code, name: who.user.name } : { code: 'Administrator', name: 'Administrator' });
  const nextIds = (a) => { a.nextId = a.nextId || 1 + Math.max(0, ...S.records(a.id).map((r) => +r.$id.value)); return a; };
  const rowId = (a) => () => { a.nextRowId = (a.nextRowId || 1000) + 1; return a.nextRowId; };

  function unique(a, list, exceptId) {
    return (code, v) => list.some((r) => r.$id.value !== exceptId && r[code] && r[code].value === v);
  }
  /** a new record (not saved): { record, errors } */
  function build(a, input, key, who, list) {
    const r = F.write(a, null, input, { key, users: S.conf.users, files: { attach: S.attachUpload }, unique: unique(a, list, null), nextRowId: rowId(a) });
    return r;
  }
  function insert(a, rec, who) {
    nextIds(a);
    const id = String(a.nextId++);
    const at = S.stamp();
    const u = userOf(who);
    const r = { $id: { type: '__ID__', value: id }, $revision: { type: '__REVISION__', value: '1' }, $meta: { creator: u, modifier: u, created: at, updated: at }, ...rec };
    S.records(a.id).push(r);
    return r;
  }
  function findRecord(a, id, updateKey) {
    const list = S.records(a.id);
    if (updateKey) {
      const f = a.fields[updateKey.field];
      if (!f || !f.unique) throw invalid({ 'updateKey.field': { messages: ['重複禁止が設定されたフィールドを指定してください。'] } });
      return list.find((r) => r[updateKey.field] && r[updateKey.field].value === String(updateKey.value)) || null;
    }
    return list.find((r) => r.$id.value === String(id)) || null;
  }
  function update(a, r, input, revision, key, who) {
    if (revision != null && String(revision) !== '-1' && String(revision) !== r.$revision.value) {
      throw new ApiError(409, 'GAIA_CO02', `指定したリビジョン（${revision}）は最新ではありません。ほかのユーザーがレコードを更新した可能性があります。`);
    }
    const list = S.records(a.id);
    const res = F.write(a, r, input, { key, users: S.conf.users, files: { attach: S.attachUpload }, unique: unique(a, list, r.$id.value), currentValue: (c) => r[c] && r[c].value, nextRowId: rowId(a) });
    if (res.errors) return res;
    Object.assign(r, res.record);
    r.$revision.value = String(+r.$revision.value + 1);
    r.$meta.modifier = userOf(who);
    r.$meta.updated = S.stamp();
    return { record: r };
  }

  /* ---------------------------------------------------------------- the APIs */
  const H = {};
  // ---- records
  H['GET /k/v1/record.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const r = findRecord(a, p.id);
    if (!r) throw notFoundRecord(p.id);
    return { record: present(a, r) };
  };
  H['POST /k/v1/record.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const list = S.records(a.id);
    const b = build(a, p.record || {}, 'record', who, list);
    if (b.errors) throw invalid(b.errors);
    const r = insert(a, b.record, who);
    S.saveRecords(a.id); S.saveConf();
    return { id: r.$id.value, revision: r.$revision.value };
  };
  H['PUT /k/v1/record.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const r = findRecord(a, p.id, p.updateKey);
    if (!r) throw p.updateKey ? invalid({ 'updateKey.value': { messages: ['指定したレコードが見つかりません。'] } }) : notFoundRecord(p.id);
    const u = update(a, r, p.record || {}, p.revision, 'record', who);
    if (u.errors) throw invalid(u.errors);
    S.saveRecords(a.id); S.saveConf();
    return { revision: r.$revision.value };
  };
  H['GET /k/v1/records.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const fields = arr(p.fields);
    let res;
    try { res = Q.run(p.query || '', S.records(a.id), { fields: fieldTypes(a), now: () => S.now(), user: who.user }); } catch (e) { throw queryError(e); }
    return { records: res.records.map((r) => present(a, r, fields)), totalCount: truthy(p.totalCount) ? String(res.total) : null };
  };
  H['POST /k/v1/records.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const input = p.records || [];
    if (input.length > 100) throw invalid({ records: { messages: ['一度に100件までのレコードを登録できます。'] } });
    const list = S.records(a.id);
    const built = [];
    let errors = null;
    input.forEach((rec, i) => {
      const b = F.write(a, null, rec, { key: `records[${i}]`, users: S.conf.users, files: { attach: S.attachUpload }, unique: (code, v) => list.some((r) => r[code] && r[code].value === v) || built.some((x) => x[code] && x[code].value === v), nextRowId: rowId(a) });
      if (b.errors) errors = { ...(errors || {}), ...b.errors };
      built.push(b.record);
    });
    if (errors) throw invalid(errors);
    const done = built.map((rec) => insert(a, rec, who));
    S.saveRecords(a.id); S.saveConf();
    return { ids: done.map((r) => r.$id.value), revisions: done.map((r) => r.$revision.value) };
  };
  H['PUT /k/v1/records.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const input = p.records || [];
    if (input.length > 100) throw invalid({ records: { messages: ['一度に100件までのレコードを更新できます。'] } });
    const list = S.records(a.id);
    const snapshot = JSON.stringify(list);
    const out = [];
    let errors = null;
    const restore = () => { S.records(a.id).splice(0, Infinity, ...JSON.parse(snapshot)); };
    try { input.forEach((x, i) => {
      if (errors) return;
      const r = findRecord(a, x.id, x.updateKey);
      if (!r) {
        if (p.upsert && x.updateKey) {
          const rec = { ...(x.record || {}), [x.updateKey.field]: { value: x.updateKey.value } };
          const b = F.write(a, null, rec, { key: `records[${i}]`, users: S.conf.users, files: { attach: S.attachUpload }, unique: unique(a, list, null), nextRowId: rowId(a) });
          if (b.errors) { errors = b.errors; return; }
          const n = insert(a, b.record, who);
          out.push({ id: n.$id.value, revision: n.$revision.value, operation: 'INSERT' });
          return;
        }
        if (x.updateKey) { errors = { [`records[${i}].updateKey.value`]: { messages: ['指定したレコードが見つかりません。'] } }; return; }
        throw notFoundRecord(x.id);
      }
      const u = update(a, r, x.record || {}, x.revision, `records[${i}]`, who);
      if (u.errors) { errors = u.errors; return; }
      out.push(p.upsert ? { id: r.$id.value, revision: r.$revision.value, operation: 'UPDATE' } : { id: r.$id.value, revision: r.$revision.value });
    }); } catch (e) { restore(); throw e; }
    if (errors) { restore(); throw invalid(errors); }
    S.saveRecords(a.id); S.saveConf();
    return { records: out };
  };
  H['DELETE /k/v1/records.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const ids = arr(p.ids).map(String);
    if (ids.length > 100) throw invalid({ ids: { messages: ['一度に100件までのレコードを削除できます。'] } });
    const list = S.records(a.id);
    for (const id of ids) if (!list.some((r) => r.$id.value === id)) throw notFoundRecord(id);
    S.records(a.id).splice(0, Infinity, ...list.filter((r) => !ids.includes(r.$id.value)));
    S.saveRecords(a.id);
    return {};
  };
  // ---- cursor
  const cursors = new Map();
  H['POST /k/v1/records/cursor.json'] = (p, who) => {
    const a = getApp(p.app, who);
    const size = p.size == null ? 100 : Number(p.size);
    if (size > 500) throw invalid({ size: { messages: ['500以下である必要があります。'] } });
    if (/\b(limit|offset)\b/i.test(p.query || '')) throw invalid({ query: { messages: ['カーソルAPIのクエリには limit と offset を指定できません。'] } });
    if (cursors.size >= 10) throw new ApiError(400, 'GAIA_TM12', '作成できるカーソルの上限に達しているため、カーソルを作成できません。不要なカーソルを削除するか、しばらく経ってから再実行してください。');
    let res;
    try { res = Q.run(p.query || '', S.records(a.id), { fields: fieldTypes(a), now: () => S.now(), user: who.user }, { cursor: true }); } catch (e) { throw queryError(e); }
    const id = crypto.randomUUID();
    cursors.set(id, { a, fields: arr(p.fields), list: res.records, pos: 0, size });
    return { id, totalCount: String(res.total) };
  };
  H['GET /k/v1/records/cursor.json'] = (p) => {
    const c = cursors.get(p.id);
    if (!c) throw new ApiError(404, 'GAIA_CR01', '指定したカーソルが見つかりません。');
    const part = c.list.slice(c.pos, c.pos + c.size);
    c.pos += c.size;
    const next = c.pos < c.list.length;
    if (!next) cursors.delete(p.id);
    return { records: part.map((r) => present(c.a, r, c.fields)), next };
  };
  H['DELETE /k/v1/records/cursor.json'] = (p) => {
    if (!cursors.delete(p.id)) throw new ApiError(404, 'GAIA_CR01', '指定したカーソルが見つかりません。');
    return {};
  };
  // ---- bulk (all or nothing)
  H['POST /k/v1/bulkRequest.json'] = (p, who) => {
    const reqs = p.requests || [];
    if (reqs.length > 20) throw invalid({ requests: { messages: ['20件以下である必要があります。'] } });
    const touched = new Set();
    for (const r of reqs) if (r.payload && r.payload.app) touched.add(String(r.payload.app));
    const backup = {};
    for (const id of touched) if (S.app(id)) backup[id] = JSON.stringify(S.records(id));
    const confBackup = JSON.stringify(S.conf.apps.map((a) => [a.id, a.nextId, a.nextRowId]));
    const results = [];
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i];
      const h = H[`${r.method} ${String(r.api).replace(/^\/k\/guest\/\d+\/v1/, '/k/v1')}`];
      try {
        if (!h) throw new ApiError(400, 'CB_IL02', '不正なリクエストです。');
        results.push(h(r.payload || {}, who));
      } catch (e) {
        for (const [id, s] of Object.entries(backup)) S.records(id).splice(0, Infinity, ...JSON.parse(s));
        for (const [id, n, rn] of JSON.parse(confBackup)) { const a = S.app(id); if (a) { a.nextId = n; a.nextRowId = rn; } }
        const err = e instanceof ApiError ? e : new ApiError(500, 'CB_IL01', e.message);
        const out = reqs.map(() => ({}));
        out[i] = { id: errId(), code: err.code, message: err.message, ...(err.errors ? { errors: err.errors } : {}) };
        const be = new ApiError(err.status, err.code, err.message);
        be.body = { results: out };
        throw be;
      }
    }
    for (const id of touched) S.saveRecords(id);
    S.saveConf();
    return { results };
  };
  // ---- files
  H['POST /k/v1/file.json'] = (p, who, req) => {
    const f = req.files && req.files.find((x) => x.name === 'file');
    if (!f) throw invalid({ file: { messages: ['必須です。'] } });
    return { fileKey: S.putTemp(f.filename, f.contentType, f.buf) };
  };
  H['GET /k/v1/file.json'] = (p) => {
    const f = S.readFile(p.fileKey);
    if (!f) throw new ApiError(404, 'GAIA_BL01', '指定したファイル（id: ' + p.fileKey + '）が見つかりません。');
    return { $binary: f };
  };
  // ---- apps
  const appInfo = (a) => ({ appId: String(a.id), code: a.code || '', name: a.name, description: a.description || '', spaceId: null, threadId: null, createdAt: a.createdAt || '2026-10-01T00:00:00Z', creator: { code: 'Administrator', name: 'Administrator' }, modifiedAt: a.modifiedAt || a.createdAt || '2026-10-01T00:00:00Z', modifier: { code: 'Administrator', name: 'Administrator' } });
  H['GET /k/v1/app.json'] = (p, who) => appInfo(getApp(p.id, who));
  H['GET /k/v1/apps.json'] = (p, who) => ({ apps: S.conf.apps.filter((a) => who.via !== 'token' || who.apps.includes(String(a.id))).map(appInfo) });
  const formFields = (a) => {
    const props = {};
    for (const [code, f] of Object.entries(a.fields)) {
      if (['LABEL', 'SPACER', 'HR'].includes(f.type)) continue;
      const x = { type: f.type, code, label: f.label || code, noLabel: false };
      if (!F.SYSTEM.has(f.type) && f.type !== 'SUBTABLE' && f.type !== 'GROUP') { x.required = !!f.required; }
      if (['SINGLE_LINE_TEXT', 'NUMBER', 'LINK'].includes(f.type)) x.unique = !!f.unique;
      if (f.options) x.options = Object.fromEntries(Object.entries(f.options).map(([k, v]) => [k, { label: k, index: String(v.index != null ? v.index : v) }]));
      if (f.type === 'NUMBER') Object.assign(x, { minValue: '', maxValue: '', digit: !!f.digit, unique: !!f.unique, defaultValue: f.defaultValue || '', displayScale: f.displayScale || '', unit: f.unit || '', unitPosition: f.unitPosition || 'BEFORE' });
      if (f.type === 'SINGLE_LINE_TEXT') Object.assign(x, { minLength: '', maxLength: f.maxLength || '', expression: '', hideExpression: false, unique: !!f.unique, defaultValue: f.defaultValue || '' });
      if (f.type === 'DATE') Object.assign(x, { unique: false, defaultValue: '', defaultNowValue: !!f.defaultNowValue });
      if (f.type === 'DROP_DOWN' || f.type === 'RADIO_BUTTON') x.defaultValue = f.defaultValue || '';
      if (f.type === 'CALC') Object.assign(x, { expression: f.expression, format: f.format || 'NUMBER', displayScale: f.displayScale || '', hideExpression: false, unit: f.unit || '', unitPosition: f.unitPosition || 'BEFORE' });
      if (f.type === 'SUBTABLE') x.fields = Object.fromEntries(Object.entries(f.fields).map(([c, ff]) => [c, formFields({ fields: { [c]: ff } })[c]]));
      props[code] = x;
    }
    return props;
  };
  H['GET /k/v1/app/form/fields.json'] = (p, who) => { const a = getApp(p.app, who); return { properties: formFields(a), revision: String(a.revision || 1) }; };
  H['GET /k/v1/preview/app/form/fields.json'] = H['GET /k/v1/app/form/fields.json'];
  H['GET /k/v1/app/form/layout.json'] = (p, who) => { const a = getApp(p.app, who); return { layout: a.layout || [], revision: String(a.revision || 1) }; };
  H['GET /k/v1/app/views.json'] = (p, who) => { const a = getApp(p.app, who); return { views: a.views || {}, revision: String(a.revision || 1) }; };
  // ---- JavaScript / CSS customization (preview → deploy)
  const custom = (a, which) => a[which] || { scope: 'ALL', desktop: { js: [], css: [] }, mobile: { js: [], css: [] } };
  const showCustom = (a, which) => {
    const c = custom(a, which);
    const side = (l) => (l || []).map((x) => (x.type === 'URL' ? { type: 'URL', url: x.url } : { type: 'FILE', file: { ...x.file } }));
    return { scope: c.scope, desktop: { js: side(c.desktop.js), css: side(c.desktop.css) }, mobile: { js: side(c.mobile.js), css: side(c.mobile.css) }, revision: String(a.revision || 1) };
  };
  H['GET /k/v1/app/customize.json'] = (p, who) => { adminOnly(who); return showCustom(getApp(p.app, who), 'customize'); };
  H['GET /k/v1/preview/app/customize.json'] = (p, who) => { adminOnly(who); const a = getApp(p.app, who); return showCustom(a, a.previewCustomize ? 'previewCustomize' : 'customize'); };
  H['PUT /k/v1/preview/app/customize.json'] = (p, who) => {
    adminOnly(who);
    const a = getApp(p.app, who);
    const cur = custom(a, a.previewCustomize ? 'previewCustomize' : 'customize');
    const side = (list, old) => (list == null ? old : list.map((x) => {
      if (x.type === 'URL') return { type: 'URL', url: x.url };
      const f = S.attach(x.file && x.file.fileKey);
      if (!f) throw invalid({ 'desktop.js': { messages: [`指定したファイル（fileKey: ${x.file && x.file.fileKey}）が見つかりません。`] } });
      return { type: 'FILE', file: { fileKey: f.fileKey, name: f.name, contentType: f.contentType, size: f.size } };
    }));
    a.previewCustomize = {
      scope: p.scope || cur.scope,
      desktop: { js: side(p.desktop && p.desktop.js, cur.desktop.js), css: side(p.desktop && p.desktop.css, cur.desktop.css) },
      mobile: { js: side(p.mobile && p.mobile.js, cur.mobile.js), css: side(p.mobile && p.mobile.css, cur.mobile.css) },
    };
    a.previewRevision = Math.max(Number(a.previewRevision || 0), Number(a.revision || 1)) + 1;
    S.saveConf();
    return { revision: String(a.previewRevision) };
  };
  H['POST /k/v1/preview/app/deploy.json'] = (p, who) => {
    adminOnly(who);
    for (const x of p.apps || []) {
      const a = getApp(x.app, who);
      if (p.revert) { delete a.previewCustomize; delete a.previewPlugins; delete a.previewPluginConfigs; continue; }
      if (a.previewCustomize) { a.customize = a.previewCustomize; delete a.previewCustomize; }
      if (a.previewPluginConfigs) { a.pluginConfigs = { ...(a.pluginConfigs || {}), ...a.previewPluginConfigs }; delete a.previewPluginConfigs; }
      if (a.previewPlugins) { a.plugins = a.previewPlugins; delete a.previewPlugins; }
      a.revision = Math.max(Number(a.previewRevision || 0), Number(a.revision || 1) + 1); delete a.previewRevision;
      a.deployedAt = S.stamp();
    }
    S.saveConf();
    return {};
  };
  H['GET /k/v1/preview/app/deploy.json'] = (p, who) => {
    adminOnly(who);
    return { apps: arr(p.apps).map((id) => ({ app: String(id), status: 'SUCCESS' })) };
  };
  // ---- plugins
  const pluginInfo = (x) => ({ id: x.id, name: x.name, isMarketPlugin: false, version: String(x.version) });
  H['GET /k/v1/plugins.json'] = (p, who) => { adminOnly(who); return { plugins: S.conf.plugins.map((x) => ({ ...pluginInfo(x), description: x.description || '' })) }; };
  function loadPlugin(fileKey) {
    const t = S.takeTemp(fileKey);
    if (!t) throw invalid({ fileKey: { messages: [`指定したファイル（fileKey: ${fileKey}）が見つかりません。`] } });
    let pl;
    try { pl = readPlugin(t.buf); } catch (e) { throw new ApiError(400, 'GAIA_PL01', e.message); }
    const fs = require('fs'), path = require('path');
    const dir = S.P('plugins', pl.id);
    fs.rmSync(dir, { recursive: true, force: true });
    for (const [name, buf] of Object.entries(pl.files)) { const f = path.join(dir, ...name.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); }
    const m = pl.manifest;
    const ja = (x) => (x && typeof x === 'object' ? x.ja || x.en : x);
    return { id: pl.id, name: ja(m.name), description: ja(m.description), version: String(m.version), manifest: m };
  }
  H['POST /k/v1/plugin.json'] = (p, who) => {
    adminOnly(who);
    const x = loadPlugin(p.fileKey);
    if (S.conf.plugins.some((y) => y.id === x.id)) throw new ApiError(400, 'GAIA_PL18', 'このプラグインはすでに読み込まれています。');
    S.conf.plugins.push(x); S.saveConf();
    return { id: x.id, version: x.version };
  };
  H['PUT /k/v1/plugin.json'] = (p, who) => {
    adminOnly(who);
    const i = S.conf.plugins.findIndex((y) => y.id === p.id);
    if (i < 0) throw new ApiError(404, 'GAIA_PL19', `指定したプラグイン（id: ${p.id}）が見つかりません。`);
    const x = loadPlugin(p.fileKey);
    if (x.id !== p.id) throw new ApiError(400, 'GAIA_PL20', 'プラグインのIDが一致しません。');
    S.conf.plugins[i] = x; S.saveConf();
    return { id: x.id, version: x.version };
  };
  H['GET /k/v1/app/plugins.json'] = (p, who) => { adminOnly(who); const a = getApp(p.app, who); return { plugins: (a.plugins || []).map((x) => { const pl = S.conf.plugins.find((y) => y.id === x.id) || { id: x.id, name: x.id, version: '?' }; return { id: x.id, name: pl.name, enabled: x.enabled !== false }; }), revision: String(a.revision || 1) }; };
  H['GET /k/v1/preview/app/plugins.json'] = H['GET /k/v1/app/plugins.json'];
  H['POST /k/v1/preview/app/plugins.json'] = (p, who) => {
    adminOnly(who);
    const a = getApp(p.app, who);
    for (const id of arr(p.ids)) if (!S.conf.plugins.some((y) => y.id === id)) throw new ApiError(404, 'GAIA_PL19', `指定したプラグイン（id: ${id}）が見つかりません。`);
    a.previewPlugins = [...(a.previewPlugins || a.plugins || [])];
    for (const id of arr(p.ids)) if (!a.previewPlugins.some((x) => x.id === id)) a.previewPlugins.push({ id, enabled: true });
    a.previewRevision = Math.max(Number(a.previewRevision || 0), Number(a.revision || 1)) + 1;
    S.saveConf();
    return { revision: String(a.previewRevision) };
  };

  return { H, ApiError, errId, present, update, build, insert, findRecord, getApp, invalid, calc };
}

function arr(v) {
  if (v == null || v === '') return [];
  if (Array.isArray(v)) return v;
  if (typeof v === 'object') return Object.keys(v).sort((a, b) => a - b).map((k) => v[k]);
  return [v];
}
const truthy = (v) => v === true || v === 'true';
function queryError(e) {
  if (e instanceof Q.QueryError) {
    if (e.kind === 'field') return new ApiError(400, 'GAIA_IQ11', e.message);
    return new ApiError(400, 'CB_VA01', '入力内容が正しくありません。', { query: { messages: [e.message] } });
  }
  return e;
}

module.exports = { api, ApiError, arr };
