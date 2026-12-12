#!/usr/bin/env node
/*
 * kintone-local — kintone の開発用の代わり（自作）。本物の kintone ではありません。
 *
 *   node server.js --data <フォルダー> [--port 4796] [--user sato]
 *
 * cybozu developer network の公開資料に書かれた仕様（REST API・JavaScript API・プラグイン）のとおりに作った、
 * ローカルで確かめるためのサーバーです。画面（一覧・詳細・追加・編集・プラグインの設定）は kintone ヘルプの
 * 画面写真をもとにした再現で、そこでアプリの JavaScript カスタマイズとプラグインが動きます。
 * 公式の @kintone/rest-api-client・cli-kintone・dts-gen は、--base-url http://localhost:4796 で使えます。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { open } = require('./lib/store');
const { api, ApiError } = require('./lib/rest');
const { multipart } = require('./lib/util');
const page = require('./ui/page');

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DATA = path.resolve(arg('--data', path.join(__dirname, 'data')));
const PORT = Number(arg('--port', process.env.KINTONE_LOCAL_PORT || 4796));
const S = open(DATA);
const A = api(S);
const sessions = new Map(); // id → { user, token }

const C = { dim: '\x1b[2m', g: '\x1b[32m', y: '\x1b[33m', r: '\x1b[31m', c: '\x1b[36m', b: '\x1b[1m', x: '\x1b[0m' };
const hms = () => { const t = new Date(S.now().getTime() + 9 * 3600e3); return t.toISOString().slice(11, 19); };
function log(method, url, status, ms, via) {
  const col = status >= 500 ? C.r : status >= 400 ? C.y : C.g;
  const u = decodeURIComponent(url.split('?')[0]);
  console.log(`${C.dim}${hms()}${C.x} ${method.padEnd(6)} ${u} ${col}${status}${C.x} ${C.dim}${ms}ms${via ? ' ' + via : ''}${C.x}`);
}

/* ------------------------------------------------------------------ request → params */
function parseQuery(qs) {
  const out = {};
  for (const [k, v] of new URLSearchParams(qs)) {
    const m = /^([^[]+)\[(\d*)\]$/.exec(k);
    if (m) { out[m[1]] = out[m[1]] || []; if (m[2] === '') out[m[1]].push(v); else out[m[1]][+m[2]] = v; } else out[k] = v;
  }
  return out;
}
const readBody = (req) => new Promise((resolve) => { const b = []; req.on('data', (d) => b.push(d)); req.on('end', () => resolve(Buffer.concat(b))); });
function cookies(req) { return Object.fromEntries((req.headers.cookie || '').split(';').map((s) => s.trim().split('=')).filter((x) => x[0])); }

/* ------------------------------------------------------------------ who is calling */
function auth(req, body) {
  const tok = req.headers['x-cybozu-api-token'];
  if (tok) {
    const apps = [];
    for (const t of String(tok).split(',').map((s) => s.trim())) {
      const a = S.conf.apps.find((x) => (x.tokens || []).some((y) => y.token === t));
      if (!a) throw new ApiError(520, 'GAIA_IA02', '指定したAPIトークンが無効です。');
      apps.push(String(a.id));
    }
    return { via: 'token', apps, user: null, label: 'APIトークン' };
  }
  const pw = req.headers['x-cybozu-authorization'];
  if (pw) {
    const [name, ...rest] = Buffer.from(String(pw), 'base64').toString('utf8').split(':');
    const u = S.login(name, rest.join(':'));
    if (!u) throw new ApiError(401, 'CB_WA01', 'ユーザーのパスワード認証に失敗しました。「X-Cybozu-Authorization」ヘッダーの値が正しくありません。');
    return { via: 'password', user: u, label: u.code };
  }
  const sid = cookies(req).kl_session;
  const s = sid && sessions.get(sid);
  if (s && req.headers['x-requested-with'] === 'XMLHttpRequest') {
    if (req.method !== 'GET' && !req.headers['x-http-method-override']) {
      const t = body && (body.__REQUEST_TOKEN__ || (body.$fields && body.$fields.__REQUEST_TOKEN__));
      if (t !== s.token) throw new ApiError(400, 'GAIA_RT01', 'リクエストトークンが正しくありません。');
    }
    return { via: 'session', user: s.user, label: `${s.user.code}（画面）` };
  }
  throw new ApiError(401, 'CB_AU01', 'ログインしてください。');
}
function session(req, res) {
  let sid = cookies(req).kl_session;
  if (!sid || !sessions.has(sid)) {
    sid = crypto.randomBytes(12).toString('hex');
    const u = S.user(arg('--user', S.conf.loginUser || (S.conf.users[0] && S.conf.users[0].code)));
    sessions.set(sid, { user: u, token: crypto.randomBytes(16).toString('hex') });
    res.setHeader('Set-Cookie', `kl_session=${sid}; Path=/; HttpOnly`);
  }
  return sessions.get(sid);
}

/* ------------------------------------------------------------------ static files */
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
function sendFile(res, file, type) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return 404; }
  res.writeHead(200, { 'Content-Type': type || TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(file));
  return 200;
}

/* ------------------------------------------------------------------ server */
const server = http.createServer(async (req, res) => {
  const t0 = Date.now();
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  let status = 200, via = '';
  try {
    if (p.startsWith('/k/v1/') || /^\/k\/guest\/\d+\/v1\//.test(p)) {
      const raw = await readBody(req);
      const ct = req.headers['content-type'] || '';
      let body = {}, files = null;
      if (/multipart\/form-data/i.test(ct)) { const m = multipart(raw, ct); files = m.files; body = { ...m.fields, $fields: m.fields }; } else if (raw.length) { try { body = JSON.parse(raw.toString('utf8')); } catch (e) { throw new ApiError(400, 'CB_IJ01', '不正なJSON文字列です。'); } }
      const method = (req.headers['x-http-method-override'] || req.method).toUpperCase();
      const who = auth(req, body);
      const params = method === 'GET' || method === 'DELETE' ? { ...parseQuery(url.search), ...body } : { ...body };
      delete params.__REQUEST_TOKEN__; delete params.$fields;
      via = who.label;
      const h = A.H[`${method} ${p.replace(/^\/k\/guest\/\d+\/v1/, '/k/v1')}`];
      if (!h) throw new ApiError(404, 'CB_NF01', '指定したAPIが見つかりません。');
      const out = h(params, who, { files });
      if (out && out.$binary) {
        const f = out.$binary;
        res.writeHead(200, { 'Content-Type': f.contentType, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'X-ConcurrencyLimit-Limit': '100', 'X-ConcurrencyLimit-Running': '1' });
        res.end(f.buf);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'X-ConcurrencyLimit-Limit': '100', 'X-ConcurrencyLimit-Running': '1' });
        res.end(JSON.stringify(out));
      }
    } else if (p === '/favicon.ico') {
      status = sendFile(res, path.join(__dirname, 'ui', 'favicon.ico'), 'image/x-icon');
    } else if (p.startsWith('/k/static/')) {
      status = sendFile(res, path.join(__dirname, 'ui', ...p.slice('/k/static/'.length).split('/').filter((s) => s !== '..')));
    } else if (p.startsWith('/k/local/file/')) { // customization / attached files, as the screens load them
      const key = decodeURIComponent(p.split('/')[4]);
      const f = S.readFile(key);
      if (!f) { status = 404; res.writeHead(404); res.end(); } else { res.writeHead(200, { 'Content-Type': f.contentType, 'Cache-Control': 'no-store' }); res.end(f.buf); }
    } else if (p.startsWith('/k/local/plugin/')) { // a plugin's files
      const [, , , , id, ...rest] = p.split('/');
      status = sendFile(res, path.join(S.P('plugins', id), ...rest.map(decodeURIComponent).filter((s) => s !== '..')));
    } else if (p === '/k/local/plugin-config' && req.method === 'POST') { // kintone.plugin.app.setConfig
      const s = session(req, res);
      const b = JSON.parse((await readBody(req)).toString('utf8'));
      if (b.__REQUEST_TOKEN__ !== s.token) throw new ApiError(400, 'GAIA_RT01', 'リクエストトークンが正しくありません。');
      const a = S.app(b.app);
      a.previewPluginConfigs = a.previewPluginConfigs || {}; // 運用環境に反映するのは「アプリを更新」のとき
      a.previewPluginConfigs[b.pluginId] = b.config;
      S.saveConf();
      via = `${s.user.code}（画面）`;
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}');
    } else if (p === '/k/' || p === '/k' || p === '/') {
      const s = session(req, res);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(page.portal(S, s));
    } else {
      let m;
      const s = session(req, res);
      let html = null;
      if ((m = /^\/k\/(\d+)\/?$/.exec(p))) html = page.app(S, s, m[1], 'index', url);
      else if ((m = /^\/k\/(\d+)\/show$/.exec(p))) html = page.app(S, s, m[1], 'show', url);
      else if ((m = /^\/k\/(\d+)\/edit$/.exec(p))) html = page.app(S, s, m[1], 'create', url);
      else if ((m = /^\/k\/admin\/app\/(\d+)\/plugin\/config$/.exec(p))) html = page.pluginConfig(S, s, m[1], url.searchParams.get('pluginId'));
      else if (p === '/k/admin/app/flow') html = page.settings(S, s, url.searchParams.get('app'));
      else if ((m = /^\/k\/admin\/app\/(\d+)\/plugin\/?$/.exec(p))) html = page.settings(S, s, m[1]);
      if (html == null) { status = 404; res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('ページが見つかりません。'); } else { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); }
    }
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError(500, 'CB_IL01', e.message);
    if (!(e instanceof ApiError)) console.error(e);
    status = err.status;
    const out = err.body || { id: A.errId(), code: err.code, message: err.message, ...(err.errors ? { errors: err.errors } : {}) };
    if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(out));
  }
  if (p.startsWith('/k/v1/') || p === '/k/local/plugin-config' || (process.env.KINTONE_LOCAL_LOG_PAGES && !p.startsWith('/k/static/'))) log(req.headers['x-http-method-override'] || req.method, req.url, status, Date.now() - t0, via);
});

server.listen(PORT, 'localhost', () => {
  const apps = S.conf.apps.map((a) => `${a.id} ${a.name}（${S.records(a.id).length.toLocaleString()} 件）`).join(' / ');
  console.log(`${C.b}kintone-local${C.x} — kintone の開発用の代わり（本物の kintone ではありません）`);
  console.log(`  ${C.c}http://localhost:${PORT}/k/${C.x}  データ：${DATA}`);
  console.log(`  アプリ：${apps || 'なし'}`);
  if (S.conf.plugins.length) console.log(`  プラグイン：${S.conf.plugins.map((x) => `${x.name} v${x.version}`).join(' / ')}`);
});
process.on('SIGINT', () => { S.flush(); process.exit(0); });
process.on('SIGTERM', () => { S.flush(); process.exit(0); });
