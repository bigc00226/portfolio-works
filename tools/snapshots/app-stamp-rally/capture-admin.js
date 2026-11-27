/*
 * The admin page again, at the width of Chrome docked beside the emulator (1444 × 947), from the working folder's
 * database as capture.js left it (the end of the video). Same servers and same capture as capture.js's last part.
 *
 *   node tools/snapshots/app-stamp-rally/capture-admin.js [working folder]
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../../..');
const MC = require(path.join(ROOT, 'tools/mobile/capture.js'));
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/app-stamp-rally/stamp-rally');
const WEB = 'http://localhost:4750', API = 'http://localhost:4751';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: process.env, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 1200 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
const stop = (s) => { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };

(async () => {
  const all = [];
  try {
    all.push(await server('db', /listening on/i));
    all.push(await server('dev:api', /API: http/));
    all.push(await server('dev:web', /ready in/));
    await fetch(`${API}/api/dev/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: '2026-11-07T12:53:00+09:00' }) });
    const webCap = await MC.start({ id: 'app-stamp-rally', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web' });
    const adm = await webCap.page({ width: 1444, height: 947, now: '2026-11-07T12:53:00+09:00' });
    await adm.goto(WEB + '/admin', { waitUntil: 'networkidle0' });
    await wait(600);
    await webCap.capture(adm, 'admin', { url: WEB + '/admin' });
    await webCap.finish();
    console.log('admin captured');
  } finally {
    for (const s of all.reverse()) stop(s);
  }
})().catch((e) => { console.error(e); process.exit(1); });
