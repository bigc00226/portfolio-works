/*
 * Shared pieces of the data-platform videos (data-*): the stages of a project, its real runs and the files VS Code shows.
 *
 *   const L = require('../_data/lib');
 *   const ST = L.stages(path.join(__dirname, 'project'), VARIANTS)   → ST.text(p, stage), ST.files(), ST.apply(stage, work)
 *   const run = L.runner({ work, shown: 'C:\\dev\\name', env, dropEnv })  → run.cmd(key, hhmm, exe, args, { ok }) …, run.write(videoId)
 *     (dropEnv: a RegExp of variables not passed to the commands)
 *   L.buildFiles(videoId, ST, { holes, want, typed, openDirs, extra })
 *
 * VARIANTS: file → [[fix, finished text, as first written], …] — a later fix is undone first (as in the earlier videos).
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '../../..');

/* ------------------------------------------------------------------ stages */
function stages(PROJECT, VARIANTS = {}, o = {}) {
  const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');
  function text(p, stage) {
    let s = finished(p);
    const vs = (VARIANTS[p] || []).map((v, i) => [...v, i]).sort((a, b) => b[0] - a[0] || b[3] - a[3]);
    for (const [fix, ok, bad] of vs) {
      if (stage >= fix) continue;
      if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 70)}…" not in ${p} (stage ${stage})`);
      s = s.replace(ok, () => bad);
    }
    return s;
  }
  function files(dir = PROJECT, base = '') {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '__pycache__' || e.name === 'node_modules') continue;
      const rel = base ? `${base}/${e.name}` : e.name;
      if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
      else out.push(rel);
    }
    return out.sort();
  }
  /** the project at `stage` in the working folder (sources only; .venv / data / big inputs stay) */
  function apply(stage, work) {
    for (const p of files()) {
      const t = text(p, stage);
      const dest = path.join(work, p);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
    }
    (o.absent || []).forEach(([p, upTo]) => { if (stage <= upTo) fs.rmSync(path.join(work, p), { force: true }); });
    const clean = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name === '.venv' || e.name === 'node_modules') continue;
        if (e.name === '__pycache__' || e.name === '.pytest_cache') fs.rmSync(path.join(d, e.name), { recursive: true, force: true });
        else clean(path.join(d, e.name));
      }
    };
    clean(work);
  }
  return { PROJECT, VARIANTS, text, files, apply, finished };
}

/* ------------------------------------------------------------------ terminal output → HTML (the colours of VS Code's terminal) */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function runner(o) {
  const WORK = path.resolve(o.work);
  const SHOWN = o.shown;
  const w = WORK.replace(/\//g, '\\');
  const PATHS = [
    [w.replace(/\\/g, '\\\\'), SHOWN.replace(/\\/g, '\\\\')],
    [w, SHOWN],
    [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')],
    ...(o.paths || []),
  ].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
  const shown = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, () => to), s);
  function toHtml(raw) {
    const text = (o.filter ? o.filter(shown(raw)) : shown(raw)).replace(/\r+\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
    let bold = false, dim = false, fg = null, bg = null;
    const lines = [''];
    const cls = () => [bold && 'tb', dim && 'tdim', fg, bg].filter(Boolean).join(' ');
    const put = (s) => {
      s.split('\n').forEach((part, i) => {
        if (i) lines.push('');
        if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
        if (!part) return;
        const c = cls();
        lines[lines.length - 1] += c ? `<span class="${c}">${escHtml(part)}</span>` : escHtml(part);
      });
    };
    const re = /\x1b\[([\d;?]*)([A-Za-z])/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      put(text.slice(last, m.index));
      last = re.lastIndex;
      if (m[2] !== 'm') continue;
      for (const c of (m[1] || '0').split(';').map(Number)) {
        if (c === 0) { bold = dim = false; fg = bg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false; else if (c === 39) fg = null; else if (c === 49) bg = null; else if (CLS[c]) fg = CLS[c]; else if (BG[c]) bg = BG[c];
      }
    }
    put(text.slice(last));
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }
  const RUNS = {};
  const META = {};
  const log = (...a) => console.log('[capture]', ...a);
  function record(key, raw, hhmm, extra = {}) {
    RUNS[key] = { html: toHtml(raw), at: hhmm, ...extra };
    log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
    return RUNS[key];
  }
  function proc(exe, args, po = {}) {
    return new Promise((resolve) => {
      const t0 = Date.now();
      const envAll = { ...process.env, ...o.env, ...po.env };
      if (o.dropEnv) for (const k of Object.keys(envAll)) if (o.dropEnv.test(k)) delete envAll[k];
      const p = spawn(exe, args, { cwd: po.cwd || WORK, env: envAll, shell: !!po.shell, windowsHide: true });
      let buf = '';
      p.stdout.on('data', (d) => (buf += d));
      p.stderr.on('data', (d) => (buf += d));
      if (po.input != null) { p.stdin.write(po.input); p.stdin.end(); }
      p.on('close', (code) => resolve({ code, raw: buf, ms: Date.now() - t0 }));
    });
  }
  /** runs a command and records its output; ok: true / false / null (either) */
  async function cmd(key, hhmm, exe, args, po = {}) {
    const r = await proc(exe, args, po);
    record(key, r.raw, hhmm, { code: r.code, ms: r.ms, ...(po.extra || {}) });
    if (po.ok != null && (r.code === 0) !== po.ok) throw new Error(`${key}: expected ${po.ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
    return r;
  }
  function write(videoId, extra = {}) {
    const OUT = path.join(ROOT, 'public/videos', videoId, 'js');
    fs.mkdirSync(OUT, { recursive: true });
    const head = `/* Auto-generated by tools/snapshots/${videoId}/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n`;
    fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), meta: META, ...RUNS })};\n`);
    for (const [name, data] of Object.entries(extra)) fs.writeFileSync(path.join(OUT, `${name}.js`), `${head}${data}\n`);
    log('wrote', Object.keys(RUNS).length, 'runs', Object.keys(extra).join(' '));
  }
  return { WORK, SHOWN, toHtml, record, proc, cmd, write, RUNS, META, shown, log };
}

/* ------------------------------------------------------------------ files.js (what VS Code shows and types) */
const split = (s) => s.split('\n');
const idx = (L, needle, from = 0) => {
  const i = L.findIndex((l, k) => k >= from && l.includes(needle));
  if (i < 0) throw new Error('not found: ' + needle);
  return i;
};
/** lines from `a` to the line containing `b` (inclusive) → typed; replaced by `todo` */
function hole(text, a, b, todo) {
  const L = split(text);
  const i = idx(L, a), j = idx(L, b, i);
  return { typed: L.slice(i, j + 1), text: [...L.slice(0, i), ...(todo == null ? [] : [todo]), ...L.slice(j + 1)].join('\n') };
}
function buildFiles(videoId, ST, o = {}) {
  const OUT = path.join(ROOT, 'public/videos', videoId, 'js/files.js');
  const files = {};
  for (const p of ST.files()) {
    if ((o.skip || []).some((re) => re.test(p))) continue;
    files[p] = ST.text(p, o.stage || 0);
  }
  Object.assign(files, o.extraFiles || {});
  const typed = {};
  for (const [name, h] of Object.entries(o.holes || {})) {
    const r = hole(files[h.file], h.from, h.to, h.todo);
    files[h.file] = r.text;
    typed[name] = r.typed;
  }
  Object.assign(typed, o.typed || {});
  const all = new Set();
  for (const p of Object.keys(files)) {
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) all.add(parts.slice(0, i).join('/') + '/');
    all.add(p);
  }
  (o.extraDirs || []).forEach((d) => all.add(d + '/'));
  const cmp = (x, y) => (y.startsWith('.') - x.startsWith('.')) || x.replace(/^[._]/, '').localeCompare(y.replace(/^[._]/, ''), 'en', { sensitivity: 'base', numeric: true });
  const children = (dir) => {
    const kids = [...all].filter((p) => { const rest = p.slice(dir.length); return p.startsWith(dir) && rest && !rest.replace(/\/$/, '').includes('/'); });
    return [...kids.filter((p) => p.endsWith('/')).sort(cmp), ...kids.filter((p) => !p.endsWith('/')).sort(cmp)];
  };
  const OPEN = new Set(o.openDirs || []);
  const tree = [];
  (function walk(dir) {
    for (const k of children(dir)) {
      if (k.endsWith('/')) { const d = k.slice(0, -1); tree.push([d, 'dir', OPEN.has(d) ? 1 : 0]); if (!(o.closedDirs || []).includes(d)) walk(k); } else tree.push([k]);
    }
  })('');
  const data = { files, tree, typed, want: o.want || {} };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `/* Auto-generated by tools/snapshots/${videoId}/build-files.js from the real project (project/ + stages.js) — do not edit by hand */\nwindow.FILES = ${JSON.stringify(data, null, 1)};\n`);
  console.log('files.js', Object.keys(files).length, 'files', tree.length, 'tree rows', (fs.statSync(OUT).size / 1024).toFixed(1), 'KB');
  return data;
}

module.exports = { ROOT, stages, runner, buildFiles, hole, split, idx, escHtml };
