/*
 * PHP for the sys-rent-settlement video (a Laravel app) — only through WebAssembly: @php-wasm/node (the same runner as
 * the EC-CUBE videos, ../eccube-local/runner; nothing installed on the system, no php.exe). The user approved only this
 * route for PHP.
 *
 *   node tools/snapshots/sys-rent-settlement/php.js <args…>            php <args…> in the project folder (artisan …)
 *   node tools/snapshots/sys-rent-settlement/php.js composer <args…>   Composer (bin/composer.phar) in php-wasm
 *   node tools/snapshots/sys-rent-settlement/php.js serve [port]       the app over HTTP (public/index.php), like `artisan serve`
 *
 * The work folder (movie-work/sys-rent-settlement) is mounted at /srv/work; the project is /srv/work/<APP>.
 * php-wasm's outbound networking (a WebSocket → TCP proxy inside @php-wasm/node) lets Composer reach Packagist and
 * GitHub. Child processes PHP asks for (Composer's "@php artisan …", Laravel's `php artisan` sub-commands) run as a
 * new php-wasm instance; any other program is "not found" (exit 127), so nothing native is ever started.
 */
const fs = require('fs');
const path = require('path');
const http = require('http');

const REPO = path.resolve(__dirname, '../../..');
const LOCAL = path.join(REPO, '..', 'eccube-local');
const WORK = path.resolve(process.env.RENT_WORK || path.join(REPO, '..', 'movie-work', 'sys-rent-settlement'));
const APP = process.env.RENT_APP || 'moveout-settlement';
const MODULES = path.join(LOCAL, 'runner', 'node_modules');
const need = (m) => require(require.resolve(m, { paths: [MODULES] }));
const { PHP, PHPRequestHandler, setPhpIniEntries } = need('@php-wasm/universal');
const { loadNodeRuntime, createNodeFsMountHandler } = need('@php-wasm/node');
const { createSpawnHandler } = need('@php-wasm/util');

const VERSION = '8.4';
const ROOT = '/srv/work';
const APPDIR = `${ROOT}/${APP}`;
/** the project folder, or the work folder before the project exists */
const home = () => (fs.existsSync(path.join(WORK, APP)) ? APPDIR : ROOT);
const INI = {
  memory_limit: '-1', 'date.timezone': 'Asia/Tokyo', max_execution_time: '0', display_errors: '1', error_reporting: String(32767 & ~8192),
  'opcache.enable': '0', 'opcache.enable_cli': '0', 'session.save_path': '/tmp', 'zend.assertions': '1',
};
const ENV = {
  HOME: `${ROOT}/home`, COMPOSER_HOME: `${ROOT}/home/.composer`, COMPOSER_CACHE_DIR: `${ROOT}/home/.cache`, COMPOSER_MEMORY_LIMIT: '-1',
  COMPOSER_NO_INTERACTION: '1', COMPOSER_ALLOW_SUPERUSER: '1', TERM: 'xterm-256color', COLUMNS: '120', LANG: 'ja_JP.UTF-8', TZ: 'Asia/Tokyo',
};
let pid = 10;

/** a shell-like split ('a b' "c d" e) */
function split(s) {
  const out = [];
  let cur = null, q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; continue; }
    if (c === "'" || c === '"') { q = c; cur = cur || ''; continue; }
    if (/\s/.test(c)) { if (cur !== null) { out.push(cur); cur = null; } continue; }
    cur = (cur || '') + c;
  }
  if (cur !== null) out.push(cur);
  return out;
}
/** the argv of a spawned command: sh -c '…' unwrapped, a leading exec dropped, 2>&1 etc. ignored */
function argvOf(command) {
  let a = Array.isArray(command) ? [...command] : split(String(command));
  if (a.length >= 3 && /(^|\/)(ba)?sh$/.test(a[0]) && a[1] === '-c') a = split(a.slice(2).join(' '));
  if (a.length === 1 && /\s/.test(a[0])) a = split(a[0]);
  while (a[0] === 'exec') a.shift();
  return a.filter((x) => !/^\d?>&?\d?$|^2>&1$/.test(x));
}

async function newPHP(o = {}) {
  const php = new PHP(await loadNodeRuntime(o.version || VERSION, { extensions: o.ext || ['intl'], emscriptenOptions: { processId: pid++ } }));
  php.mkdir(ROOT);
  await php.mount(ROOT, createNodeFsMountHandler(WORK));
  php.mkdir('/tmp');
  await setPhpIniEntries(php, { ...INI, ...(o.ini || {}) });
  php.chdir(o.cwd || home());
  await php.setSpawnHandler(createSpawnHandler(async (command, api, opts) => {
    const a = argvOf(command);
    const bin = (a[0] || '').split('/').pop();
    api.notifySpawn && api.notifySpawn();
    if (/^php[\d.]*$/.test(bin) || a[0] === 'php') {
      const r = await cli(a.slice(1), { cwd: (opts && opts.cwd) || o.cwd || home(), env: (opts && opts.env) || o.env });
      if (r.out) api.stdout(r.out);
      if (r.err) api.stderr(r.err);
      api.exit(r.code);
      return;
    }
    if (o.trace) console.error('[spawn refused]', a.join(' '));
    api.stderr(`sh: ${bin}: command not found\n`);
    api.exit(127);
  }));
  return php;
}

/** php <args…> in a fresh instance (the CLI uses an instance up) → { code, out, err } */
async function cli(args, o = {}) {
  const php = await newPHP(o);
  const r = await php.cli(['php', ...args], { env: { ...ENV, ...(o.env || {}) }, cwd: o.cwd || home() });
  if (o.stream) {
    const pipe = async (s, w) => { const rd = s.getReader(); const dec = new TextDecoder(); let t = ''; for (;;) { const { done, value } = await rd.read(); if (done) break; const x = dec.decode(value, { stream: true }); t += x; w.write(x); } return t; };
    const [out, err, code] = await Promise.all([pipe(r.stdout, process.stdout), pipe(r.stderr, process.stderr), r.exitCode]);
    try { php.exit(); } catch (e) { /* done */ }
    return { code, out, err };
  }
  const [out, err, code] = await Promise.all([r.stdoutText, r.stderrText, r.exitCode]);
  try { php.exit(); } catch (e) { /* done */ }
  return { code, out, err };
}
const composer = (args, o = {}) => cli([`${ROOT}/bin/composer.phar`, ...args, '--no-interaction'], { cwd: home(), ...o });
const artisan = (args, o = {}) => cli(['artisan', ...args], o);

/**
 * the app over HTTP on 127.0.0.1:<port> like `php artisan serve`: files under public/ as they are, everything else
 * through public/index.php. One PHP request at a time (one instance). → { url, port, close(), log[] }
 */
async function serve(port = 0, o = {}) {
  // opcache on for the server's one long-lived instance (files changed on disk are picked up within 2 s)
  const php = await newPHP({ cwd: APPDIR, ...o, ini: { 'opcache.enable': '1', 'opcache.validate_timestamps': '1', 'opcache.revalidate_freq': '2', ...(o.ini || {}) } });
  let lock = Promise.resolve();
  const serial = (fn) => (lock = lock.then(fn, fn));
  let handler = null;
  const log = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) headers[k] = Array.isArray(v) ? v.join(', ') : v;
    const t0 = Date.now();
    try {
      const r = await serial(() => handler.request({ url: req.url, method: req.method, headers, body: body.length ? new Uint8Array(body) : undefined }));
      res.writeHead(r.httpStatusCode, r.headers);
      res.end(Buffer.from(r.bytes));
      const ms = Date.now() - t0;
      log.push({ at: new Date(), method: req.method, url: req.url, status: r.httpStatusCode, ms });
      if (o.log) console.log(`${req.method} ${req.url} → ${r.httpStatusCode} ${ms} ms`);
    } catch (e) {
      console.error('[serve]', req.url, e && e.message);
      res.writeHead(500, { 'Content-Type': 'text/plain' }); res.end(String(e && e.stack));
    }
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  handler = new PHPRequestHandler({ php, documentRoot: APPDIR + '/public', absoluteUrl: o.absoluteUrl || url, getFileNotFoundAction: () => ({ type: 'internal-redirect', uri: '/index.php' }) });
  return { url, port: server.address().port, log, php, close: () => new Promise((r) => { server.close(r); try { php.exit(); } catch (e) { /* done */ } }) };
}

module.exports = { WORK, APP, ROOT, APPDIR, cli, composer, artisan, serve, newPHP, argvOf };

if (require.main === module) {
  const [cmd, ...rest] = process.argv.slice(2);
  // the shell's folder inside the work folder → the same folder in php-wasm (bin/php.cmd runs this as `php …`)
  const rel = path.relative(WORK, process.cwd());
  const cwd = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? `${ROOT}/${rel.split(path.sep).join('/')}` : home();
  (async () => {
    if (cmd === 'serve') { const s = await serve(+(rest[0] || 0), { log: true }); console.log('serving', s.url); return; }
    const r = cmd === 'composer' ? await composer(rest, { stream: true, trace: !!process.env.PHP_WASM_TRACE }) : await cli([cmd, ...rest], { stream: true, cwd, trace: !!process.env.PHP_WASM_TRACE });
    process.exit(r.code);
  })().catch((e) => { console.error(e); process.exit(1); });
}
