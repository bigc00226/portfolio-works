/*
 * Timeline: サンプル美術館 音声ガイド — a museum audio-guide PWA (self-developed, for museums; the museum, the works and
 * the texts are fictional). A slice of the work on 2026-11-06: the service worker (the app precached per version, the
 * audio cached when played) → the number pad, exhibit 3, English → a Playwright test finds two audios playing after the
 * language switch (no cleanup in the $effect) → fixed; the update banner → "save for offline", airplane mode: "続きから
 * 0:32" starts at 0:00 (the cached 200 answers the <audio>'s Range request: not seekable) → 206 from the cache → install
 * to the home screen, the special exhibit No.6 delivered as an update → old versions pile up in the storage page →
 * staleCaches() in activate → tests, commit.
 * Real: the code (movie-work/app-museum-guide/museum-guide), every build / preview / Vitest / Playwright run, the Kokoro
 * run's log, git, and the app's screens (the built PWA in headless Chrome: js/app-snapshot.js) —
 * tools/snapshots/app-museum-guide/capture.mjs. Reconstructed: the emulator, Chrome's toolbar, its install sheet, the home
 * screen, the splash, airplane mode. See docs/videos/app-museum-guide.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term } = K;
  const { Phone, TermTabs } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\museum-guide';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '音声：保存してあれば保存したものから、なければネットから（ファイル全体を別に取って保存）': [
      { r: 'onsei:', segs: ['音声', '：'] }, { r: 'hozonshitearebahozonshitamonokara,', segs: ['保存して', 'あれば', '保存した', 'ものから', '、'] },
      { r: 'nakerebanettokara(fairuzentaiwobetsunitottehozon)', segs: ['なければ', 'ネットから', '（', 'ファイル', '全体を', '別に', '取って', '保存', '）'] }],
    'は': { r: 'ha', segs: ['は'] },
    'で読み込む。206（一部）は保存できないので、ファイル全体を取り直して保存する': [
      { r: 'deyomikomu.', segs: ['で', '読み込む', '。'] }, { direct: '206' }, { r: '(ichibu)hahozondekinainode,', segs: ['（', '一部', '）', 'は', '保存', 'できない', 'ので', '、'] },
      { r: 'fairuzentaiwotorinaoshitehozonsuru', segs: ['ファイル', '全体を', '取り直して', '保存する'] }],
    'インストール：アプリ本体（': { r: 'insuto-ru:apurihontai(', segs: ['インストール', '：', 'アプリ', '本体', '（'] },
    '・': { r: '/', segs: ['・'] },
    '・ページ・画像）をまとめて保存。音声は聞いたとき・「オフライン用に保存」で': [
      { r: '/pe-ji/gazou)womatometehozon.', segs: ['・', 'ページ', '・', '画像', '）', 'を', 'まとめて', '保存', '。'] },
      { r: 'onseihakiitatoki/[ofurainnyounihozon]de', segs: ['音声は', '聞いた', 'とき', '・', '「', 'オフライン用に', '保存', '」', 'で'] }],
    '新しい版は、アプリの「更新」が押されるまで待つ（再生中に入れ替わらないように）': [
      { r: 'atarashiihanha,apurino[koushin]gaosarerumadematsu', segs: ['新しい', '版は', '、', 'アプリの', '「', '更新', '」', 'が', '押される', 'まで', '待つ'] },
      { r: '(saiseichuuniirekawaranaiyouni)', segs: ['（', '再生中に', '入れ替わらない', 'ように', '）'] }],
    '言語を切り替えても、鳴っている音声は': [{ r: 'gengowokirikaetemo,', segs: ['言語を', '切り替えても', '、'] }, { r: 'natteiruonseiha', segs: ['鳴っている', '音声は'] }],
    'つ': { r: 'tsu', segs: ['つ'] },
    '再生': { r: 'saisei', segs: ['再生'] },
    '鳴っている音声の数': { r: 'natteiruonseinokazu', segs: ['鳴っている', '音声の', '数'] },
    '前の音声を止める（言語を切り替えたとき、前の言語の音声が鳴り続けないように）': [
      { r: 'maenoonseiwotomeru(gengowokirikaetatoki,', segs: ['前の', '音声を', '止める', '（', '言語を', '切り替えた', 'とき', '、'] },
      { r: 'maenogengonoonseiganaritsuzukenaiyouni)', segs: ['前の', '言語の', '音声が', '鳴り', '続けない', 'ように', '）'] }],
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'sa-bisuwa-ka-:onseino', segs: ['サービスワーカー', '：', '音声の'] }, { direct: ' Range ' },
    { r: 'tofuruihannosakujo,gengonokirikae,tokubetsutenji', segs: ['と', '古い', '版の', '削除', '、', '言語の', '切り替え', '、', '特別', '展示'] }, { direct: ' No.6"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const SW_L = lines(A.swBug);
  const AUDIO_AT = SW_L.findIndex((l) => l.startsWith('/** 音声：'));
  const INSTALL_AT = SW_L.findIndex((l) => l.startsWith('// インストール'));
  const ACTIVATE_AT = SW_L.findIndex((l) => l.startsWith("sw.addEventListener('activate'"));
  const SW_HEAD = SW_L.slice(0, INSTALL_AT).join('\n') + '\n';
  const SW_TYPED = SW_L.slice(INSTALL_AT, ACTIVATE_AT - 1);
  const SW_MID = '\n' + SW_L.slice(ACTIVATE_AT - 1, AUDIO_AT).join('\n') + '\n';
  const RG_L = lines(A.range), RG_FN = RG_L.findIndex((l) => l.startsWith('export async function rangeResponse')), RG_END = RG_L.indexOf('}', RG_FN);
  const RG_DOC = RG_L.slice(0, RG_FN).join('\n') + '\n', RG_TYPED = RG_L.slice(RG_FN, RG_END + 1), RG_REST = '\n' + RG_L.slice(RG_END + 1).join('\n');
  const SW_AUDIO = SW_L.slice(AUDIO_AT);
  const PLAYER_FIX = between(A.player, '    // 前の音声を止める', '    };');
  const ACT_L = lines(A.sw), ACT_AT = ACT_L.findIndex((l) => l.startsWith("sw.addEventListener('activate'"));
  const ACT_FIX = between(ACT_L.slice(ACT_AT + 1).join('\n'), '  event.waitUntil(', '  );');

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    if (/^\s*✓/.test(l)) return e.replace('✓', '<span class="tg">✓</span>');
    if (/^\s*✔/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s*✘/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*ok\s+\d+ /.test(l)) return e.replace('ok', '<span class="tg">ok</span>');
    if (/^\s*x\s+\d+ /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\[WebServer\]/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^\s*(Error|TimeoutError)\b/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*Expected/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s*Received/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*>\s+\d+ \|/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*\d+ failed/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*\d+ passed/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s*(Test Files|Tests)\s/.test(l)) return e.replace(/(\d+ passed)/, '<span class="tg">$1</span>').replace(/(\d+ failed)/, '<span class="tr">$1</span>');
    if (/^\s*RUN\s/.test(l)) return e.replace('RUN', '<span class="tc">RUN</span>');
    if (/^vite v/.test(l)) return `<span class="tc">${e}</span>`;
    if (/^\[PLUGIN_TIMINGS\]/.test(l)) return `<span class="ty">${e}</span>`;
    if (/^> /.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^\s*➜/.test(l)) return e.replace('➜', '<span class="tg">➜</span>');
    if (/^(ja|en|zh)\/\d/.test(l)) return e.replace(/^(\S+)/, '<span class="tc">$1</span>');
    if (/│ gzip/.test(l)) return `<span class="tdim">${e}</span>`;
    return e;
  };
  const out = (t) => String(t).replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const pv = (n) => (O.preview[n] || []).filter((l, i, a) => l.trim() || (i > 0 && i < a.length - 1)).map(colour);

  /* ------------------------------------------------------------------ helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left - 4, top: x.top - 2, width: Math.min(x.width, w) + 8, height: y.bottom - x.top + 4 };
  };
  const termRect = (a, b = a, pad = 3) => () => {
    const rows = [...document.querySelectorAll('#vsTerm > div')];
    const i = rows.findIndex((d) => a.test(d.textContent));
    let j = -1;
    for (let k = rows.length - 1; k >= 0; k--) if (b.test(rows[k].textContent)) { j = k; break; }
    if (i < 0 || j < 0) return null;
    const t = $('#vsTerm').getBoundingClientRect();
    const r1 = rows[i].getBoundingClientRect(), r2 = rows[j].getBoundingClientRect();
    const top = Math.max(r1.top, t.top), bottom = Math.min(r2.bottom, t.bottom);
    if (bottom - top < 6) return null;
    const w = Math.max(...rows.slice(i, j + 1).map((d) => { const s = document.createRange(); s.selectNodeContents(d); return s.getBoundingClientRect().width; }));
    return { left: r1.left - pad, top: top - pad, width: Math.min(w, t.width - 30) + pad * 2 + 6, height: bottom - top + pad * 2 };
  };
  async function termScroll(re, ms = 700, above = 2) {
    const box = $('#vsTerm');
    const rows = [...box.children];
    const i = rows.findIndex((d) => re.test(d.textContent));
    if (i < 0) return;
    const from = box.scrollTop, to = Math.max(0, rows[Math.max(0, i - above)].offsetTop - box.offsetTop - 4);
    await D.tween(ms, (k) => { box.scrollTop = from + (to - from) * k; }, D.Ease.inOut);
  }
  async function collapse(path) {
    const n = Code.tree.find((x) => x.path === path);
    if (!n || !n.open) return;
    await clickUi(Code.node(path), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(180);
  }
  async function hover(el, ms = 800, o = {}) { const e = typeof el === 'function' ? el() : el; if (e) await hoverUi(e, { hold: ms, ...o }); else await wait(ms); }
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  /** a folder created with its first file (VS Code: "sw/range.ts" in the new-file box) */
  function ensureDir(dir) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const parent = dir.split('/').slice(0, -1).join('/');
    const at = Code.tree.findIndex((n) => !n.dir && n.path.split('/').slice(0, -1).join('/') === parent);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.svelte$/.test(path)) $('#vsLang').textContent = 'Svelte'; return r; };

  /* ------------------------------------------------------------------ the phone: Chrome on Android, install, home screen (reconstructed) */
  const SV = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = {
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    phone: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
    chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
    camera: 'M12 15.2A3.2 3.2 0 1 0 12 8.8a3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z',
  };
  const ICON_URL = 'assets/icon.svg', APP_NAME = 'サンプル美術館 音声ガイド';
  const CH = {
    mount() {
      const scr = Phone.el.screen;
      const app = (glyph, bg, fg, label) => `<span class="mg-icon"><i style="background:${bg}"><svg viewBox="0 0 24 24" fill="${fg}"><path d="${glyph}"/></svg></i>${label}</span>`;
      scr.insertAdjacentHTML('beforeend', `
        <div class="mg-bar"><span class="mg-ic">${SV(ICON.home)}</span><span class="mg-omni">${SV(ICON.info)}<span class="mg-url"></span></span><span class="mg-ic"><span class="mg-tabs">1</span></span><span class="mg-ic">${SV(ICON.more)}</span></div>
        <div class="mg-home"><p class="mg-glance">11月6日 金曜日</p><div class="mg-grid">${app(ICON.phone, '#e7f4e8', '#1e8e3e', '電話')}${app(ICON.chat, '#e3ecfb', '#1a73e8', 'メッセージ')}${app(ICON.camera, '#eceff1', '#455a64', 'カメラ')}${app(ICON.gear, '#eceff1', '#455a64', '設定')}</div><div class="mg-search">${SV(ICON.search)}<span>検索</span></div></div>
        <div class="mg-layer"><div class="mg-scrim"></div><div class="mg-sheet"><div class="mg-handle"></div><h4>アプリをインストール</h4><div class="mg-app"><img src="${ICON_URL}" alt=""><span><b>${APP_NAME}</b><small>localhost:4173</small></span></div><div class="mg-btns"><span class="mg-btn" data-b="cancel">キャンセル</span><span class="mg-btn fill" data-b="install">インストール</span></div></div><div class="mg-toast"></div></div>`);
      $('.mb-splash', Phone.win).insertAdjacentHTML('beforeend', `<p class="mg-name">${APP_NAME}</p>`);
    },
    browser(on) { Phone.win.classList.toggle('mg-browser', on); },
    url(u) {
      const m = String(u || '').replace(/^https?:\/\//, '').match(/^([^/]+)(\/.*)?$/);
      if (!m) return;
      const p = m[2] && m[2] !== '/' ? m[2] : '';
      $('.mg-url', Phone.win).innerHTML = `<span class="mg-host">${esc(m[1])}</span><span class="mg-path">${esc(p)}</span>`;
    },
    /** typing an address into the omnibox */
    async typeUrl(text) {
      await clickUi($('.mg-omni', Phone.win), { kind: 'arrow', after: 120 });
      const u = $('.mg-url', Phone.win);
      for (let i = 1; i <= text.length; i++) { u.textContent = text.slice(0, i); await wait(55); }
      await Keycap.show(['Enter'], 400);
    },
    async sheet(on) {
      $('.mg-scrim', Phone.win).classList.toggle('show', on);
      $('.mg-sheet', Phone.win).classList.toggle('show', on);
      await wait(on ? 420 : 300);
    },
    async toast(text, ms = 1600) {
      const t = $('.mg-toast', Phone.win);
      t.textContent = text;
      t.classList.add('show');
      await wait(ms);
      t.classList.remove('show');
    },
    home(on) { $('.mg-home', Phone.win).classList.toggle('show', on); },
    addIcon() {
      $('.mg-grid', Phone.win).insertAdjacentHTML('beforeend', `<span class="mg-icon new" data-pwa="1"><img src="${ICON_URL}" alt="">音声ガイド</span>`);
    },
  };
  /** the phone's screen → a captured state (the toolbar's address follows the page) */
  async function show(key, o = {}) {
    await Phone.show(key, o);
    const p = APP.pages[key];
    if (p && p.url) CH.url(p.url);
  }
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await show(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  async function airplane(on) {
    Phone.airplane(on);
    await Keycap.show([on ? '機内モード ON' : '機内モード OFF'], 600);
  }
  async function restartPreview(n) {
    await TermTabs.show('preview');
    await Keycap.show(['Ctrl', 'C'], 400);
    TermTabs.busy('preview', false);
    await Term.out(['^C'], { gap: 120 });
    await Term.run('npm run preview', pv(n), { gap: 50, noPrompt: true, kps: 18 });
    TermTabs.busy('preview', true);
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('サンプル美術館の音声ガイド（自主開発・PWA）。来館者が自分のスマホで聞く');
    await hover(Code.lineEl(3), 1000, { ax: 0.35 });
    const spots = [[/地下の展示室/, 0, 'オフラインでも聞ける'], [/3 か国語/, 0, '日本語・English・中文'], [/「続きから」/, 0, '途中から聞ける（展示・言語ごと）'], [/新しい版は「新しい内容があります/, 1, '更新の配信：ボタンで切り替え']];
    for (const [re, extra, label] of spots) {
      const i = Code.findLine(re);
      if (i < 0) continue;
      await Code.reveal(i, 400);
      await hover(Code.lineEl(i), 600, { ax: 0.3 });
      Issue.ok(linesRect(i, i + extra, 1180), label);
      await hold(1500);
      Issue.hide();
    }
    Caption.set('展示データ・音声（Kokoro-82M でこの PC の中で合成）・プレーヤーはできている');
    await Code.openFile('tools/audio/make-audio.mjs', { top: 0 });
    Issue.ok(linesRect(0, 4, 1180), '解説文 → 音素 → Kokoro-82M（WebAssembly）→ MP3');
    await hold(2000);
    Issue.hide();
    await Code.openFile(P.player, { top: 0 });
    const ef = Code.findLine(/\$effect\(\(\) => \{/);
    if (ef >= 0) { await Code.reveal(ef + 6, 500); Issue.ok(linesRect(ef - 1, ef + 2, 1000), '展示・言語ごとに new Audio()'); await hold(2300); Issue.hide(); }
    Caption.set('きょうはサービスワーカー：オフライン・音声のキャッシュ・更新の配信');
    await hold(1200);
    await collapse('tools');
    await collapse('docs');
  });

  /* 2 — the service worker */
  scene('sw', async () => {
    Caption.step(2);
    skip('17:01');
    Caption.set('src/service-worker.ts：アプリ本体はインストールのときに版ごとに保存');
    await Code.newFile(P.sw);
    await Code.paste(SW_HEAD);
    await Code.type(K.codeScript(SW_TYPED, JA), { kps: 17 });
    await Code.paste(SW_MID);
    const ins = Code.findLine(/sw\.addEventListener\('install'/);
    await Code.reveal(ins + 3, 400);
    Issue.ok(linesRect(ins - 1, ins + 3, 1150), 'JS・CSS・ページ・画像 → app-<版>（音声は除く）');
    await hold(2300);
    const msg = Code.findLine(/SKIP_WAITING/);
    Issue.ok(linesRect(msg - 2, msg, 1150), '新しい版は「更新」が押されたら skipWaiting');
    await hold(2300);
    Issue.hide();
    skip('17:06');
    Caption.set('音声は聞いたときに保存。<audio> の Range（206）は保存できないので全体を取り直す');
    const end = Code.files[P.sw].lines.length - 1;
    await Code.clickAt(end, 0);
    await Code.type(K.codeScript(SW_AUDIO, JA), { kps: 16 });
    await Code.save();
    check(P.sw, A.swBug, 'sw-bug');
    skip('17:12');
    Caption.set('本番と同じビルドで確かめる：npm run build → npm run preview');
    await Code.panel(true, { tall: true });
    await Term.run('npm run build', out(O.build[0]), { gap: 7 });
    Issue.ok(termRect(/Wrote site to/, /done/), 'build/ に書き出し（service-worker.js も）');
    await hold(1200);
    Issue.hide();
    await TermTabs.add({ id: 'preview', name: 'preview', cwd: ROOT });
    await Term.run('npm run preview', pv(0), { gap: 60, noPrompt: true });
    TermTabs.busy('preview', true);
    Caption.set('Android エミュレーターの Chrome で localhost:4173 を開く');
    Win.open('emu');
    CH.browser(true);
    Phone.bars({ status: '#ffffff', light: false });
    await CH.typeUrl('localhost:4173');
    await show('top', { anim: 'fade' });
    Caption.set('展示番号のテンキー・言語・展示一覧。サービスワーカーが登録された');
    await hover(PE('css:.pad'), 900);
    await tap('css:a.gear', 'storage-1', { anim: 'push' });
    Issue.ok(R(PE('css:li.current'), 2), 'アプリ本体を版ごとに保存（37 件）');
    await hold(2300);
    Issue.hide();
  });

  /* 3 — the number, exhibit 3, English: two audios → cleanup */
  scene('lang', async () => {
    Caption.step(3);
    skip('17:15');
    Caption.set('展示番号 3 →「聞く」→ 再生');
    await tap('← 展示一覧', 'top', { anim: 'pop' });
    await tap('3', 'top-3', { touch: true });
    await tap('聞く', 'ex3', { anim: 'push', touch: true });
    await tap('css:button.play', null, { touch: true });
    await wait(1400);
    await show('ex3-play');
    await hover(PE('css:.times'), 900);
    Caption.set('English に切り替え：解説も画面の文言も英語、音声は英語の最初から');
    await tap('English', 'ex3-en', { touch: true });
    await hold(1200);
    Caption.set('切り替えのテスト（Playwright・本番のビルド・スマホの大きさの Chrome）');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Code.expand('tests');
    await Code.newFile(P.guideSpec);
    await Code.type(K.codeScript(lines(A.guideSpec), JA), { kps: 18 });
    await Code.save({ noStatus: true });
    check(P.guideSpec, A.guideSpec, 'guide-spec');
    await collapse('tests');
    const pc = Code.findLine(/鳴っている音声の数/);
    Issue.ok(linesRect(pc, pc, 1100), '鳴っている音声は 1 つのはず');
    await hold(1200);
    Issue.hide();
    skip('17:18');
    await Term.run('npx playwright test guide.spec', out(O.e2e.guide1), { gap: 22 });
    await termScroll(/Error: 鳴っている音声の数/, 700, 1);
    Caption.issue('二重再生', '言語を切り替えると、日本語の音声が止まらず英語と同時に鳴る（2 つ）');
    Issue.show(termRect(/^\s*Expected:/, /^\s*Received:/), '鳴っている音声：2');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：$effect で new Audio() するが、前の音声を止める後片付け（return）がない');
    await Code.openFile(P.player, { top: 0 });
    const pl = Code.findLine(/if \(untrack\(\(\) => playing\)\) a\.play\(\);/);
    await Code.reveal(pl + 2, 500);
    Issue.show(linesRect(pl, pl + 1, 900), '前の音声はそのまま');
    await hold(2300);
    Issue.hide();
    await typeBelow('    if (untrack(() => playing)) a.play();', PLAYER_FIX, { kps: 18 });
    await Code.save();
    check(P.player, A.player, 'player-fix');
    skip('17:21');
    await Term.run('npx playwright test guide.spec', out(O.e2e.guide2), { gap: 30 });
    Caption.fixed('1 passed：切り替えると前の言語の音声は止まり、鳴るのは 1 つ');
    Issue.ok(termRect(/1 passed/), '1 passed');
    await hold(1600);
    Issue.hide();
    skip('17:22');
    await restartPreview(1);
    Caption.set('アプリで画面を移ると新しい版を確認 →「New content is available」');
    await Win.switchTo('emu');
    await tap('← Exhibits', 'top-en-update', { anim: 'pop', after: 600 });
    Issue.ok(R(PE('css:.update'), 3), '新しい版がインストール済みで待機');
    await hold(2300);
    Issue.hide();
    await tap('Update', 'top-en', { anim: 'fade' });
    Caption.set('Update → skipWaiting → 新しい版で読み込み直し。中文・日本語も');
    await tap('中文', 'top-zh', { touch: true, after: 900 });
    await tap('日本語', 'top-ja', { touch: true });
    skip('17:24');
    Caption.set('展示 3 を 0:32 まで聞いて一時停止（位置は端末に保存）');
    await tap('css:a[href="/e/3"]', 'ex3', { anim: 'push' });
    await tap('css:button.play', null, { touch: true });
    await wait(900);
    await show('ex3-pause32');
    await hover(PE('css:.times'), 1000);
  });

  /* 4 — offline: 続きから starts at 0:00 → 206 from the cache */
  scene('offline', async () => {
    Caption.step(4);
    skip('17:27');
    Caption.set('入館前に「オフライン用に保存」：日本語の音声 5 件');
    await tap('← 展示一覧', 'top-save', { anim: 'pop' });
    await tap('オフライン用に保存', APP.pages['top-saving'] ? 'top-saving' : 'top-saved', { touch: true, after: 300 });
    await show('top-saved');
    Issue.ok(R(PE('css:.done'), 3), '保存済み 5/5');
    await hold(1800);
    Issue.hide();
    skip('17:28');
    Caption.set('館内（地下の展示室）で電波がない想定：機内モード');
    await airplane(true);
    await tap('css:a[href="/e/3"]', 'ex3-resume', { anim: 'push' });
    Issue.ok(R(PE('css:button.resume'), 3), '続きから 0:32');
    await hold(1100);
    Issue.hide();
    await tap('css:button.resume', 'ex3-resume-bug', { touch: true, after: 600 });
    Caption.issue('続きから', '「続きから 0:32」を押したのに、0:00 から再生される');
    Issue.show(R(PE('css:.times'), 4), '0:32 からのはず');
    await hold(2200);
    Issue.hide();
    Caption.set('オフラインのテスト：保存 → 0:32 まで聞いた → 電波なし → 続きから');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Code.expand('tests');
    await Code.newFile(P.offlineSpec);
    await Code.paste(A.offlineSpec);
    await Code.save({ noStatus: true });
    check(P.offlineSpec, A.offlineSpec, 'offline-spec');
    await collapse('tests');
    skip('17:30');
    await Term.run('npx playwright test offline.spec', out(O.e2e.offline1), { gap: 22 });
    await termScroll(/Error: シークできる範囲/, 700, 1);
    Issue.show(termRect(/Error: シークできる範囲/), 'シークできる範囲が 0 秒');
    await hold(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：<audio> は Range（bytes=…）で読むのに、保存したファイル全体（200）を返している');
    await Code.openFile(P.sw, { top: 0 });
    const hb = Code.findLine(/if \(hit\) return hit;/);
    await Code.reveal(hb, 500);
    Issue.show(linesRect(hb, hb, 700), '200 のまま → Range 非対応と判断');
    await hold(2400);
    Issue.hide();
    skip('17:33');
    Caption.set('Range のリクエストには、保存したファイルから 206 で一部を返す');
    ensureDir('src/lib/sw');
    await Code.newFile(P.range);
    await Code.paste(RG_DOC);
    await Code.type(K.codeScript(RG_TYPED, JA), { kps: 19 });
    await Code.paste(RG_REST);
    await Code.save({ noStatus: true });
    check(P.range, A.range, 'range');
    const rr = Code.findLine(/status: 206/);
    await Code.reveal(rr, 400);
    Issue.ok(linesRect(rr - 1, rr + 7, 1000), '206・Content-Range・Accept-Ranges');
    await hold(2300);
    Issue.hide();
    await Code.newFile(P.rangeTest);
    await Code.paste(A.rangeTest);
    await Code.save({ noStatus: true });
    check(P.rangeTest, A.rangeTest, 'range-test');
    await Term.run('npm test', out(O.unit.u1), { gap: 26 });
    Issue.ok(termRect(/Test Files/, /^\s*Tests\s/), '単体テスト（Vitest）');
    await hold(1800);
    Issue.hide();
    await Code.openFile(P.sw, { top: 0 });
    await typeBelow("import { build, files, prerendered, version } from '$service-worker';", ["import { rangeResponse } from '$lib/sw/range';"], { kps: 20 });
    D.KeyStrip.hideNow();
    await Code.overwrite('return hit;', [{ direct: 'return rangeResponse(request, hit);' }], { kps: 18, from: Code.findLine(/async function audio/) });
    await Code.save();
    check(P.sw, A.swMid, 'sw-range');
    skip('17:38');
    await Term.run('npx playwright test offline.spec', out(O.e2e.offline2), { gap: 30 });
    Caption.fixed('1 passed：電波がなくても 0:32 から再生できる');
    Issue.ok(termRect(/1 passed/), '1 passed');
    await hold(1400);
    Issue.hide();
    skip('17:40');
    await restartPreview(2);
    Caption.set('エミュレーターでも：機内モードを切って更新 → もう一度電波なしで');
    await Win.switchTo('emu');
    await airplane(false);
    await tap('← 展示一覧', 'top-update2', { anim: 'pop', after: 500 });
    await tap('更新', 'top-v3', { anim: 'fade' });
    skip('17:41');
    await airplane(true);
    await tap('css:a[href="/e/3"]', 'ex3-offline', { anim: 'push' });
    Caption.set('シークバーで 0:32 へ → 電波がなくても、その位置から再生');
    await tap('css:.bar', null, { ax: 0.79, after: 200 });
    await tap('css:button.play', 'ex3-seek32', { touch: true });
    await hover(PE('css:.times'), 900);
    await tap('← 展示一覧', 'top-v3', { anim: 'pop', after: 200 });
    await tap('css:a[href="/e/3"]', 'ex3-resume2', { anim: 'push' });
    await tap('css:button.resume', 'ex3-resume-ok', { touch: true });
    Caption.fixed('「続きから」も保存した位置から（206 で途中から読める）');
    Issue.ok(R(PE('css:.times'), 4), '続きから再生');
    await hold(2300);
    Issue.hide();
  });

  /* 5 — install, the special exhibit as an update, old versions → staleCaches */
  scene('update', async () => {
    Caption.step(5);
    skip('17:46');
    Caption.set('ホーム画面に追加（beforeinstallprompt → Chrome のインストール）');
    await airplane(false);
    await tap('← 展示一覧', 'top-install', { anim: 'pop' });
    Issue.ok(R(PE('css:button.install'), 3), 'インストールできる（manifest・サービスワーカー）');
    await hold(1800);
    Issue.hide();
    await Phone.tap('css:button.install', { touch: true });
    await CH.sheet(true);
    await hold(600);
    await clickUi($('.mg-btn[data-b="install"]', Phone.win), { kind: 'arrow', after: 120 });
    await CH.sheet(false);
    await CH.toast('ホーム画面に追加しました', 1200);
    await clickUi($('.mb-tools [data-tool="home"]', Phone.win), { kind: 'arrow', after: 100 });
    CH.browser(false);
    CH.home(true);
    Phone.bars({ status: '#36506e', light: true });
    CH.addIcon();
    await wait(700);
    await clickUi($('.mg-icon[data-pwa]', Phone.win), { kind: 'arrow', after: 80 });
    Phone.bars({ status: '#1f3a5f', light: true });
    Phone.splash({ bg: '#f6f1e7', img: ICON_URL, size: 150 });
    CH.home(false);
    await wait(900);
    await show('sa-top');
    Phone.bars({ status: '#1f3a5f', light: true });
    Phone.splash(false);
    Caption.set('ホーム画面から開くと、Chrome のツールバーのないアプリの画面');
    await hold(1200);
    skip('17:52');
    Caption.set('更新の配信：あすからの特別展示 No.6 の解説を追加して、音声をつくる');
    await Win.switchTo('code');
    await collapse('src/routes');
    await Code.openFile(P.exhibits, { top: 0 });
    const last = Code.findLine(/^  \]$/) - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, Code.files[P.exhibits].lines[last].length);
    await Code.paste(A.exhibit6);
    await Code.save();
    check(P.exhibits, A.exhibits, 'exhibits');
    await TermTabs.show('sh');
    await Term.run('npm run audio -- 6', [...out(O.audio6).slice(0, 4), () => skip('17:57'), ...out(O.audio6).slice(4)], { gap: 260 });
    Code.setText(P.audio, A.audio);
    Issue.ok(termRect(/^ja\/6/, /^zh\/6/), '3 か国語の音声（ファイル名にハッシュ）');
    await hold(1500);
    Issue.hide();
    skip('17:58');
    await Term.run('npm run build', out(O.build[1]), { gap: 6 });
    await restartPreview(4);
    Caption.set('アプリに戻ると新しい版を確認 →「新しい内容があります」→ 更新');
    await Win.switchTo('emu');
    await show('sa-update', { anim: 'fade' });
    Issue.ok(R(PE('css:.update'), 3), '新しい内容があります');
    await hold(1800);
    Issue.hide();
    await tap('更新', 'sa-top-6', { anim: 'fade' });
    Issue.ok(R(PE('css:a[href="/e/6"]'), 3), '特別展示 No.6');
    await hold(1400);
    Issue.hide();
    await tap('css:a[href="/e/6"]', 'sa-ex6', { anim: 'push' });
    await hold(800);
    await tap('← 展示一覧', 'sa-top-6', { anim: 'pop', after: 200 });
    await tap('css:a.gear', 'sa-storage-bug', { anim: 'push' });
    Caption.issue('古い版', '保存データに古い版のアプリ本体が残る（更新のたびに増える）');
    Issue.show(R(PE('css:ul[data-testid="caches"]'), 3), '古い版が 3 つ');
    await hold(2600);
    Issue.hide();
    Caption.set('activate で古い版のアプリ本体を消す（保存した音声は残す）');
    await Win.switchTo('code');
    await Code.newFile(P.caches);
    await Code.paste(A.caches);
    await Code.save({ noStatus: true });
    check(P.caches, A.caches, 'caches');
    await Code.newFile(P.cachesTest);
    await Code.paste(A.cachesTest);
    await Code.save({ noStatus: true });
    check(P.cachesTest, A.cachesTest, 'caches-test');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.unit.u2), { gap: 24 });
    await Code.openFile(P.sw, { top: 0 });
    await typeBelow("import { rangeResponse } from '$lib/sw/range';", ["import { staleCaches } from '$lib/sw/caches';"], { kps: 20 });
    const act = Code.findLine(/event\.waitUntil\(sw\.clients\.claim\(\)\);/);
    await Code.reveal(act, 400);
    await Code.selectLines(act, act);
    await Code.type(K.codeScript(ACT_FIX, JA), { kps: 19 });
    await Code.save();
    check(P.sw, A.sw, 'sw-final');
    skip('18:06');
    await Term.run('npm run build', out(O.build[2]), { gap: 6 });
    await restartPreview(5);
    await Win.switchTo('emu');
    await show('sa-storage-update', { anim: 'fade' });
    await tap('更新', 'sa-storage-ok', { anim: 'fade' });
    Caption.fixed('アプリ本体はいまの版だけ。保存した音声（audio）は残っている');
    Issue.ok(R(PE('css:ul[data-testid="caches"]'), 3), 'いまの版＋音声');
    await hold(2200);
    Issue.hide();
  });

  /* 6 — tests, commit */
  scene('done', async () => {
    Caption.step(6);
    skip('18:10');
    Caption.set('最後に単体テストと Playwright をすべて実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.unit.u3), { gap: 16 });
    await Term.run('npx playwright test', out(O.e2e.all), { gap: 30 });
    Issue.ok(termRect(/\d+ passed/), 'すべて成功');
    await hold(1200);
    Issue.hide();
    skip('18:14');
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1800);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    Caption.allDone();
    Caption.set('音声ガイド：オフラインでも続きから・3 か国語・更新はボタンひとつで');
    await Win.switchTo('emu');
    await hover(PE('css:ul[data-testid="caches"]'), 1200);
    await wait(4800);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['src', 'dir', 1], ['src/lib', 'dir', 1], ['src/lib/content', 'dir', 0], [P.audio], [P.exhibits],
    ['src/lib/exhibits.test.ts'], ['src/lib/exhibits.ts'], ['src/lib/i18n.svelte.ts'], ['src/lib/offline.svelte.ts'], [P.player], ['src/lib/position.test.ts'], ['src/lib/position.ts'], ['src/lib/pwa.svelte.ts'],
    ['src/routes', 'dir', 1], ['src/routes/e', 'dir', 0], ['src/routes/e/[no]', 'dir', 0], ['src/routes/e/[no]/+page.svelte'], ['src/routes/e/[no]/+page.ts'],
    ['src/routes/settings', 'dir', 0], ['src/routes/settings/+page.svelte'], ['src/routes/+layout.svelte'], ['src/routes/+layout.ts'], ['src/routes/+page.svelte'],
    ['src/app.css'], ['src/app.d.ts'], ['src/app.html'],
    ['static', 'dir', 0], ['static/art', 'dir', 0], ...FL.binaries.art.map((f) => ['static/art/' + f]),
    ['static/audio', 'dir', 0], ...['en', 'ja', 'zh'].flatMap((l) => [['static/audio/' + l, 'dir', 0], ...FL.binaries.audio[l].filter((f) => !f.startsWith('06-')).map((f) => ['static/audio/' + l + '/' + f])]),
    ['static/icons', 'dir', 0], ...FL.binaries.icons.map((f) => ['static/icons/' + f]), ['static/manifest.webmanifest'],
    ['tests', 'dir', 0], ['tests/e2e', 'dir', 0], ['tests/e2e/helpers.ts'], ['tests/e2e/pages.spec.ts'],
    ['tools', 'dir', 1], ['tools/audio', 'dir', 1], ['tools/audio/g2p-ja.mjs'], ['tools/audio/g2p.py'], ['tools/audio/make-audio.mjs'], ['tools/audio/tts.html'], ['tools/audio/tts.js'],
    ['.gitignore'], ['package.json'], ['playwright.config.ts'], ['README.md'], ['svelte.config.js'], ['tsconfig.json'], ['vite.config.ts'],
  ];
  const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+SC:wght@400;500;700&family=Roboto:wght@400;500;700&display=swap';
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT) + '機内モード ON OFF アプリをインストール キャンセル ホーム画面に追加しました 11月6日 金曜日 電話 メッセージ カメラ 設定 検索 音声ガイド ' + APP_NAME,
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#ffffff', light: false }, nav: { bg: '#f6f1e7', light: false } });
      // the captured pages use Noto Sans JP / SC and Roboto, as Chrome on Android shows them
      Phone.snap.o.onLoad = (doc) => { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; doc.head.appendChild(l); };
      CH.mount();
      await Phone.preload(Object.keys(APP.pages));
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
