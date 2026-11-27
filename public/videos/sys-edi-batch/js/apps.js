/*
 * sys-edi-batch — the pieces of this video around the kit:
 *   App    the admin app's real screens (js/site-snapshot.js, captured from the running app at each step by
 *          tools/snapshots/sys-edi-batch/capture.js) in a frame of their own, the page laid out at 1920 px and scaled
 *          like the kit's store frame
 *   TT     VS Code's terminals: the database server, the shell, the admin app — the list at the right of the panel
 *   Out    the real output of a command (js/runs.js)
 *   Explorer  VS Code's "compact folders" (its default): a folder whose only child is a folder shares its row
 *          (src/main/java/com/example/edi → "java\com\example\edi"), and git-ignored folders are dimmed
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, R = window.RUNS;
  const { $, esc, wait, clickUi, Keycap } = D;
  const { Term, Code } = K;

  /* ------------------------------------------------------------------ the app's screens */
  const FRAMES = { app: 'apApp' };
  const App = {
    cur: {},
    frame(page) { return $('#' + FRAMES[page]); },
    doc(page) { return this.frame(page).contentDocument; },
    $(page, sel) { return this.doc(page).querySelector(sel); },
    fit(page) {
      const f = this.frame(page);
      if (!f) return;
      const fit = f.parentElement, box = fit.parentElement;
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      const s = W / 1920;
      fit.style.width = '1920px';
      fit.style.height = Math.ceil(H / s) + 'px';
      fit.style.transform = `scale(${s})`;
    },
    /** a captured page in the tab's frame (loaded) */
    async load(page, key) {
      this.fit(page);
      const doc = await window.StoreFrame.load(this.frame(page), key, 'pc');
      this.cur[page] = key;
      return doc;
    },
    /** scrolls the page in the tab's frame (the mouse wheel) */
    async scroll(page, y, ms = 900) {
      const w = this.frame(page).contentWindow;
      const s = w.scrollY;
      await D.tween(ms, (e) => w.scrollTo(0, s + (y - s) * e), D.Ease.inOut);
    },
    title(key) { return S.titles[key]; },
  };
  window.addEventListener('resize', () => Object.keys(FRAMES).forEach((p) => App.fit(p)));

  /* ------------------------------------------------------------------ VS Code's terminals */
  const TT = {
    list: [], cur: null,
    init(name) { this.list = [{ name, lines: Term.lines, input: true }]; this.cur = this.list[0]; this.render(); },
    render() {
      let el = $('#ttList');
      if (!el) { el = document.createElement('div'); el.id = 'ttList'; el.className = 'tt-list'; $('#vsPanel').appendChild(el); }
      el.innerHTML = this.list.map((t) => `<div class="tt-i${t === this.cur ? ' on' : ''}" data-t="${esc(t.name)}"><span class="ci">&#xea85;</span>${esc(t.name)}</div>`).join('');
      $('#vsPanel').classList.toggle('tt-multi', this.list.length > 1);
      const sh = $('#vsPanel .vs-pt-sh');
      if (sh) sh.textContent = this.cur.name;
    },
    get(name) { return this.list.find((t) => t.name === name); },
    /** shows a terminal (its lines; the prompt unless a server runs in it) */
    show(name) {
      this.cur.lines = Term.lines;
      this.cur = this.get(name);
      Term.lines = this.cur.lines;
      Term.render(this.cur.input ? '<span class="caret"></span>' : null);
      this.render();
    },
    /** 新しいターミナル (Ctrl+Shift+@) */
    async add(name) {
      await Keycap.show(['Ctrl', 'Shift', '@'], 600);
      this.cur.lines = Term.lines;
      const t = { name, lines: [], input: true };
      this.list.push(t);
      this.cur = t;
      Term.lines = t.lines;
      Term.render('<span class="caret"></span>');
      this.render();
      await wait(300);
    },
    async pick(name) { await clickUi($(`.tt-i[data-t="${name}"]`), { after: 60 }); this.show(name); await wait(200); },
    /** a server started / stopped in the current terminal */
    serving(on) { this.cur.input = !on; },
    /** lines a server printed (also while its terminal is not the one shown) */
    print(name, lines) {
      const t = this.get(name);
      if (t === this.cur) { Term.lines.push(...lines); Term.render(t.input ? '<span class="caret"></span>' : null); } else t.lines.push(...lines);
    },
  };

  /** the real output of a command, as terminal lines (an empty line keeps its height, as in the terminal) */
  const Out = (key) => R[key].html.map((l) => (l === '' ? ' ' : l));

  /* ------------------------------------------------------------------ the explorer (compact folders) */
  const IGNORED = new Set(['data', 'node_modules', 'outbox', 'report', 'target']);
  const kids = (dir) => Code.tree.filter((n) => {
    const p = n.path.replace(/#new$/, '');
    return dir == null ? !p.includes('/') : p.startsWith(dir + '/') && !p.slice(dir.length + 1).includes('/');
  });
  /** the explorer's rows: a chain of single-folder folders is one row (the deepest folder; the others are its aliases) */
  function rows() {
    const out = [];
    const visit = (parent, depth) => {
      for (const n of kids(parent)) {
        if (!n.dir) { out.push({ n, depth, label: n.path.split('/').pop(), alias: [] }); continue; }
        let cur = n, label = n.path.split('/').pop();
        const alias = [];
        for (let k = kids(cur.path); k.length === 1 && k[0].dir; k = kids(cur.path)) {
          alias.push(cur.path);
          cur = k[0];
          label += '\\' + cur.path.split('/').pop();
        }
        out.push({ n: cur, depth, label, alias, dir: true });
        if (cur.open) visit(cur.path, depth + 1);
      }
    };
    visit(null, 0);
    return out;
  }
  Code.renderTree = function () {
    const fileIcon = (p) => window.VSC.fileIcon(p), ci = (n) => window.VSC.ci(n);
    $('#vsTree').innerHTML = rows().map(({ n, depth, label, alias, dir }) => {
      const pad = `padding-left:${6 + depth * 12}px`;
      if (n.input != null) return `<div class="vs-node input" data-path="${esc(n.path)}" style="${pad}"><span class="tw"></span>${fileIcon(n.input || 'x.txt')}<span class="vs-nin">${esc(n.input)}<span class="caret"></span></span></div>`;
      const s = this.status[n.path] || '';
      const ign = IGNORED.has(n.path.split('/')[0]);
      return `<div class="vs-node${n.path === this.active ? ' focus' : ''}${s === 'M' ? ' mod' : s === 'U' ? ' add' : ''}${ign ? ' ign' : ''}" data-path="${esc(n.path)}" data-alias="${esc(alias.join('|'))}" style="${pad}">` +
        (dir ? `<span class="tw">${ci(n.open ? 'chevron-down' : 'chevron-right')}</span>` : `<span class="tw"></span>${fileIcon(n.path)}`) +
        `<span class="nm">${esc(label)}</span>${s && !dir ? `<span class="st">${s}</span>` : ''}</div>`;
    }).join('');
  };
  /** a row of the explorer by path (a folder inside a compact row: that row) */
  Code.node = function (p) {
    return $(`.vs-node[data-path="${CSS.escape(p)}"]`) || [...document.querySelectorAll('.vs-node[data-alias]')].find((e) => e.dataset.alias.split('|').includes(p)) || null;
  };
  const Explorer = {
    /** the folders inside a compact chain count as open (only the chain's last folder opens and closes) */
    compact() {
      for (const n of Code.tree) if (n.dir) { const k = kids(n.path); if (k.length === 1 && k[0].dir) n.open = true; }
      Code.renderTree();
    },
    /** a new (git-ignored) folder at the top level, in VS Code's order */
    addDir(name) {
      if (Code.tree.some((n) => n.path === name)) return;
      const tops = Code.tree.map((n, i) => [n, i]).filter(([n]) => n.dir && !n.path.includes('/'));
      const after = tops.filter(([n]) => n.path.localeCompare(name, 'en', { sensitivity: 'base' }) < 0).pop();
      let at = 0;
      if (after) { at = after[1] + 1; while (at < Code.tree.length && Code.tree[at].path.startsWith(after[0].path + '/')) at++; }
      Code.tree.splice(at, 0, { path: name, dir: true, open: false });
      Code.renderTree();
    },
    /** a file of a git-ignored folder appears (the folder made if needed) */
    addFile(p, text, o = {}) {
      const parts = p.split('/');
      this.addDir(parts[0]);
      for (let i = 2; i < parts.length; i++) {
        const d = parts.slice(0, i).join('/');
        if (!Code.tree.some((n) => n.path === d)) {
          const parent = parts.slice(0, i - 1).join('/');
          const pi = Code.tree.findIndex((n) => n.path === parent);
          Code.tree.splice(pi + 1, 0, { path: d, dir: true, open: false });
        }
      }
      const f = Code.addFile(p, text, o);
      if (o.enc) f.enc = o.enc;
      if (o.crlf) f.crlf = true;
      return f;
    },
  };

  window.Tk = { App, TT, Out, Explorer };
})();
