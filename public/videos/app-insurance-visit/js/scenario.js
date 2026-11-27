/*
 * Timeline: ほけん訪問ノート — an insurance agency's sales app (self-developed, for insurance agencies; the insurer
 * 「みほん生命」, its rates and the customers are fictional). A slice of the work on 2026-11-02: 保険年齢 (the age at the
 * contract date, +1 when the remainder is over 6 months) counted by month numbers → 2 tests fail at the boundary → by
 * dates → 必要保障額 (living costs + education + housing − survivors' pension − savings) → the premium from the rate
 * table: 3,900 × 2.09 = 8150.999… floors to 8,150 (the insurer's example says 8,151) → computed in 銭 → the app (the web
 * build at the Pixel 8's size and density): customers, the needs, the quote → the signature: the ink shrinks to the top
 * left on the 2.625× screen (no ctx.scale(dpr)) → fixed, ng serve reloads → signed again → the confirmation PDF (pdf-lib
 * + harfbuzz subset) in Chrome's viewer → the visit kept on the device → tests, commit.
 * Real: the code (movie-work/app-insurance-visit/hoken-visit), every test run, ng serve's output, git, the app's screens
 * (the Ionic / Angular web build rendered by headless Chrome, DOM + CSS with the shadow DOM: js/app-snapshot.js), the
 * signature's strokes (real pointer events on the app's canvas), the PDF — tools/snapshots/app-insurance-visit/capture.mjs.
 * Reconstructed: the emulator frame and Android's parts (Capacitor's native shells were not built: the web build with the
 * plugins' web implementations runs), the ink appearing under the pointer while signing (redrawn from the recorded
 * strokes; the screens after it are the app's), moving the PDF off the device. See docs/videos/app-insurance-visit.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi, Cursor } = D;
  const { Code, Term, Browser } = K;
  const { Phone, TermTabs } = M;
  const FL = window.FILES, O = window.OUTPUTS, APP = window.APP_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\hoken-visit';
  const PDF_URL = 'file:///C:/dev/kakunin-c1-2026-11-02.pdf';
  const hold = (ms) => wait(ms + 1700);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    '生まれてからの月数': { r: 'umaretekaranotsukisuu', segs: ['生まれてから', 'の', '月数'] },
    '→': { r: 'migi', segs: ['→'] },
    '満年齢と端数の月': { r: 'mannenreitohasuunotsuki', segs: ['満年齢', 'と', '端数', 'の', '月'] },
    '契約日の満年齢': { r: 'keiyakubinomannenrei', segs: ['契約日', 'の', '満年齢'] },
    '直前の誕生日の': { r: 'chokuzennotanjoubino', segs: ['直前の', '誕生日の'] },
    'か月後': { r: 'kagetsugo', segs: ['か月後'] },
    'か月ちょうどまでは切り捨て、': { r: 'kagetsuchoudomadehakirisute,', segs: ['か月', 'ちょうど', 'までは', '切り捨て', '、'] },
    'か月を超えたら': { r: 'kagetsuwokoetara', segs: ['か月を', '超えたら'] },
    '歳を加える': { r: 'saiwokuwaeru', segs: ['歳を', '加える'] },
    '割合は整数（': { r: 'wariaihaseisuu(', segs: ['割合は', '整数', '（'] },
    '）で計算して、円の小数を出さない': { r: ')dekeisanshite,ennoshousuuwodasanai', segs: ['）', 'で', '計算して、', '円の', '小数を', '出さない'] },
    '持ち家は団信で完済': { r: 'mochiiehadanshindekansai', segs: ['持ち家は', '団信で', '完済'] },
    '保険金額は': { r: 'hokenkingakuha', segs: ['保険金額は'] },
    '万円単位です': { r: 'manentanidesu', segs: ['万円', '単位です'] },
    '料率は小数': { r: 'ryouritsuhashousuu', segs: ['料率は', '小数'] },
    'けた：浮動小数点のずれ（': { r: 'keta:fudoushousuutennozure(', segs: ['けた', '：', '浮動小数点の', 'ずれ', '（'] },
    '…）を避けて、銭（整数）で計算する': { r: '...)wosakete,sen(seisuu)dekeisansuru', segs: ['…', '）', 'を', '避けて、', '銭', '（', '整数', '）', 'で', '計算する'] },
    '描くときは': { r: 'egakutokiha', segs: ['描く', 'ときは'] },
    'の座標のまま（画素が': { r: 'nozahyounomama(gasoga', segs: ['の', '座標の', 'まま', '（', '画素が'] },
    '倍なので、座標も': { r: 'bainanode,zahyoumo', segs: ['倍', 'なので、', '座標も'] },
    '倍に）': { r: 'baini)', segs: ['倍に', '）'] },
    'か月ちょうどは切り捨て': { r: 'kagetsuchoudohakirisute', segs: ['か月', 'ちょうどは', '切り捨て'] },
    'か月と': { r: 'kagetsuto', segs: ['か月と'] },
    '日は': { r: 'hiha', segs: ['日は'] },
    '設計書の例：': { r: 'sekkeishonorei:', segs: ['設計書の', '例', '：'] },
    '歳・男性・': { r: 'sai/dansei/', segs: ['歳', '・', '男性', '・'] },
    '万円': { r: 'manen', segs: ['万円'] },
    '円': { r: 'en', segs: ['円'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' }, { r: 'hokennenrei/hitsuyouhoshougaku/', segs: ['保険年齢', '・', '必要保障額', '・'] },
    { r: 'hokenryounokeisantotesuto,', segs: ['保険料の', '計算と', 'テスト', '、'] },
    { r: 'shomeinoichi(kouseisainogamen)woshuusei', segs: ['署名の', '位置', '（', '高精細の', '画面', '）', 'を', '修正'] }, { direct: '"' }];

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const AGE_BUG = between(A.ageBug, '  const b = parseDate(birth);', '  return months % 12');
  const AGE_FIX = between(A.age, '  const years = ageOn(b, c);', '  return compare(c, half)');
  const NEEDS_CORE = between(A.needs, '  // 割合は整数', '  return { living');
  const PREM_BUG = between(A.premiumBug, '  if (p.amount <= 0', '  return Math.floor(units');
  const PREM_FIX = between(A.premium, '  // 料率は小数', '  return Math.floor((units');
  const PAD_FIX = between(A.pad, '    // 描くときは', '    this.ctx.scale(dpr, dpr);');
  /** a spec file: pasted head, the tests typed (lines from…to the line starting with `last`), the rest pasted */
  const specParts = (text, from, last) => {
    const L = lines(text);
    const i = L.findIndex((l) => l.startsWith(from));
    let j = i;
    while (!L[j].startsWith(last)) j++;
    return { head: L.slice(0, i).join('\n') + '\n', typed: L.slice(i, j + 1), rest: '\n' + L.slice(j + 1).join('\n') };
  };
  const AGE_SPEC = specParts(A.ageSpec, "  it('6 か月ちょうどは切り捨て'", "    expect(insuranceAge('1989-05-31'");
  const PREM_SPEC = specParts(A.premiumSpec, "  it('設計書の例", '    expect(monthlyPremium');

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    const tag = (s) => s.replace('|hoken-visit|', '<span class="tdim">|hoken-visit|</span>').replace(/ (\d+ms)$/, ' <span class="tdim">$1</span>');
    if (/^\s*✓ /.test(l)) return tag(e.replace('✓', '<span class="tg">✓</span>'));
    if (/^\s*× /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*→ /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*FAIL /.test(l)) return tag(e.replace('FAIL', '<span class="tr">FAIL</span>'));
    if (/^AssertionError/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^- (Expected|\d)/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\+ (Received|\d)/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s+❯ /.test(l)) return `<span class="tc">${e}</span>`;
    if (/^\s+\|\s+\^/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^⎯/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*(Test Files|Tests)\s/.test(l)) return e.replace(/(\d+ failed)/, '<span class="tr">$1</span>').replace(/(\d+ passed)/, '<span class="tg">$1</span>');
    if (/^ RUN /.test(l)) return e.replace('RUN', '<span class="tc">RUN</span>').replace(/(C:\/\S+)$/, '<span class="tdim">$1</span>');
    if (/^> /.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^✔ /.test(l)) return `<span class="tg">✔</span>${e.slice(1)}`;
    if (/^❯ /.test(l)) return `<span class="tc">❯</span>${e.slice(1)}`;
    if (/Local:/.test(l)) return e.replace(/(http:\/\/\S+)/, '<span class="tc">$1</span>');
    if (/^(Initial|Lazy) chunk files/.test(l)) return `<b>${e}</b>`;
    if (/^Page reload sent/.test(l)) return `<span class="tm">${e}</span>`;
    return e;
  };
  const out = (t) => t.replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map(colour);
  const srv = (phase) => O.serve.filter((l) => l.phase === phase).map((l) => colour(l.line));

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
  const termLast = (re, pad = 3) => () => {
    const rows = [...document.querySelectorAll('#vsTerm > div')];
    let k = rows.length - 1;
    while (k >= 0 && !re.test(rows[k].textContent)) k--;
    if (k < 0) return null;
    const t = $('#vsTerm').getBoundingClientRect(), r = rows[k].getBoundingClientRect();
    if (r.bottom < t.top || r.top > t.bottom) return null;
    const s = document.createRange();
    s.selectNodeContents(rows[k]);
    return { left: r.left - pad, top: r.top - pad, width: Math.min(s.getBoundingClientRect().width, t.width - 30) + pad * 2 + 6, height: r.height + pad * 2 };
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
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await Phone.show(next, { anim: o.anim || 'fade' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  /** caret at the end of the line starting with `start`, then the lines typed below it */
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  /** replaces the line matching `re` (or lines re … re+n) with the typed lines */
  async function typeOver(re, newLines, n = 0, o = {}) {
    const i = Code.findLine(re);
    await Code.reveal(i + n, 500);
    await Code.selectLines(i, i + n);
    await Code.type(K.codeScript(newLines, JA), { kps: o.kps || 15 });
  }
  /** a part of a screenshot (natural px of the image, shown with object-fit: cover from the top left) */
  const imgRect = (sel, x1, y1, x2, y2) => () => {
    const img = $(sel);
    if (!img || !img.naturalWidth) return null;
    const r = screenRect(img);
    const s = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight);
    const top = r.top + y1 * s, bottom = Math.min(r.bottom, r.top + y2 * s);
    return bottom - top < 8 ? null : { left: r.left + x1 * s, top, width: (x2 - x1) * s, height: bottom - top };
  };

  /**
   * the signature on the pad of the screen on show: the pointer follows the strokes recorded on the app's canvas
   * (APP.data.strokes, CSS px) and the ink appears as the app's canvas drew it — without ctx.scale(dpr) (the version
   * before the fix) its pixels are 2.625× smaller than the finger's position, with it they follow the finger
   */
  async function drawSignature(fixed) {
    const doc = Phone.doc();
    const img = doc && doc.querySelector('img[data-demo-canvas]');
    if (!img) return () => {};
    const pad = APP.data.pad, strokes = APP.data.strokes;
    const cv = doc.createElement('canvas');
    cv.width = pad.cw;
    cv.height = pad.ch;
    cv.setAttribute('style', 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none');
    img.parentElement.appendChild(cv);
    const ctx = cv.getContext('2d');
    if (fixed) ctx.scale(pad.dpr, pad.dpr);
    Object.assign(ctx, { lineWidth: 2.6, lineCap: 'round', lineJoin: 'round', strokeStyle: '#1b1f3b' });
    const seg = (a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const hint = doc.querySelector('.hint');
    const r = screenRect(img);
    const at = (p) => [r.left + (p.x * r.width) / pad.w, r.top + (p.y * r.height) / pad.h];
    Cursor.kind('arrow');
    for (let i = 0; i < strokes.length; i++) {
      const st = strokes[i];
      const [x0, y0] = at(st[0]);
      await Cursor.moveTo(x0, y0, { ms: i ? 150 : 520 });
      Cursor.press();
      seg(st[0], { x: st[0].x + 0.01, y: st[0].y });
      for (let k = 1; k < st.length; k++) {
        const [x, y] = at(st[k]);
        await Cursor.moveTo(x, y, { ms: 17, bend: 0 });
        seg(st[k - 1], st[k]);
      }
      Cursor.release();
      if (i === 0 && hint) hint.style.visibility = 'hidden';
    }
    await wait(200);
    return () => { cv.remove(); if (hint) hint.style.visibility = ''; };
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('ほけん訪問ノート：保険代理店の営業支援アプリ（自主開発）。訪問先のスマホで試算から署名まで');
    await hover(Code.lineEl(2), 1000, { ax: 0.35 });
    const nd = Code.findLine(/^必要保障額 ＝/);
    if (nd >= 0) { await hover(Code.lineEl(nd), 700, { ax: 0.3 }); Issue.ok(linesRect(nd, nd, 1180), '必要保障額 ＝ 生活費＋教育費＋住居費 − 年金 − 貯蓄'); await hold(1900); Issue.hide(); }
    const ag = Code.findLine(/6 か月を超える/);
    if (ag >= 0) { await hover(Code.lineEl(ag), 700, { ax: 0.3 }); Issue.ok(linesRect(ag, ag + 1, 1180), '保険年齢：6 か月を超えたら 1 歳を加える'); await hold(2000); Issue.hide(); }
    const pr = Code.findLine(/1 円未満は切り捨て/);
    if (pr >= 0) { await hover(Code.lineEl(pr), 700, { ax: 0.3 }); Issue.ok(linesRect(pr, pr + 1, 1180), '料率表・1 円未満は切り捨て・設計書の例'); await hold(2000); Issue.hide(); }
    const sg = Code.findLine(/手書きで署名/);
    if (sg >= 0) { await hover(Code.lineEl(sg), 700, { ax: 0.3 }); Issue.ok(linesRect(sg, sg + 2, 1180), '署名 → 確認書の PDF'); await hold(1800); Issue.hide(); }
    Caption.set('画面と保存（Capacitor Preferences）はできている。今日は計算の中身と署名から');
    await collapse('docs');
    await Code.openFile(P.age, { top: 0 });
    const t = Code.findLine(/TODO: insuranceAge/);
    Issue.show(linesRect(t - 1, t + 1, 1000), 'insuranceAge：これから');
    await hold(1300);
    Issue.hide();
  });

  /* 2 — 保険年齢: counted by month numbers → the 6-month boundary fails */
  scene('age', async () => {
    Caption.step(2);
    skip('18:05');
    Caption.set('保険年齢：契約日の満年齢に、端数が 6 か月を超えたら 1 歳を加える');
    await typeOver(/TODO: insuranceAge/, AGE_BUG);
    await Code.save();
    check(P.age, A.ageBug, 'age-bug');
    skip('18:09');
    Caption.set('テスト（Vitest）：規定の境目 — 6 か月ちょうど・6 か月と 1 日・5 か月 16 日・月末生まれ');
    await Code.newFile(P.ageSpec);
    await Code.paste(AGE_SPEC.head);
    Caption.set('契約日 2026-12-01：1989-06-01 生まれは 6 か月ちょうど（37 歳）、05-31 生まれは 1 日超える（38 歳）');
    await Code.type(K.codeScript(AGE_SPEC.typed, JA), { kps: 16 });
    await Code.paste(AGE_SPEC.rest, { flash: false });
    await Code.save({ noStatus: true });
    check(P.ageSpec, A.ageSpec, 'age-spec');
    const b1 = Code.findLine(/6 か月ちょうどは切り捨て/);
    if (b1 >= 0) { await Code.reveal(b1 + 6, 400); await hover(Code.lineEl(b1 + 1), 900, { ax: 0.5 }); Issue.ok(linesRect(b1, b1 + 5, 1100), '6 か月ちょうど → 37 歳・6 か月と 1 日 → 38 歳'); await hold(1600); Issue.hide(); }
    const m5 = Code.findLine(/5 か月 16 日は切り捨て/);
    if (m5 >= 0) { await Code.reveal(m5 + 6, 400); await hover(Code.lineEl(m5 + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(m5, m5 + 6, 1100), '月の数では 6 か月・日付では 5 か月 16 日／月末生まれ'); await hold(1500); Issue.hide(); }
    await Code.panel(true, { tall: true });
    skip('18:12');
    await Term.run('npm test', out(O.tests.t1), { gap: 16 });
    Caption.issue('保険年齢の 6 か月', '6 か月ちょうど・5 か月 16 日が 38 歳に。月の数だけで数えていた');
    await termScroll(/^ × .*6 か月ちょうど/, 800, 1);
    Issue.show(termRect(/^ × .*6 か月ちょうど/, /^\s+→ expected 38 to be 37/), '37 歳のはずが 38 歳');
    await hold(2000);
    Issue.show(termRect(/^ × .*5 か月 16 日/, /^ ✓ .*月末生まれ/), '5 か月 16 日も 38 歳');
    await hold(1800);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：12 月 − 6 月 ＝ 6 か月と月の数だけで数え、日を見ていない。6 か月ちょうども 1 歳を加えていた');
    await Code.openFile(P.age);
    const bug = Code.findLine(/生まれてからの月数/);
    Issue.show(linesRect(bug + 1, bug + 3, 1000), '月の数だけ・6 か月ちょうども 1 歳を加えていた');
    await hold(1900);
    Issue.hide();
    Caption.set('満年齢（dates.ts の ageOn）と、直前の誕生日の 6 か月後（月末は丸める）を日付で比べる');
    await typeOver(/生まれてからの月数/, AGE_FIX, 3);
    await Code.save();
    check(P.age, A.age, 'age-fix');
    skip('18:16');
    await Term.run('npm test', out(O.tests.t2), { gap: 18 });
    Caption.fixed('7 件すべて成功：6 か月ちょうどは切り捨て、6 か月と 1 日で 1 歳を加える');
    Issue.ok(termRect(/^\s*Tests\s+7 passed/), 'Tests 7 passed');
    await hold(1700);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 3 — 必要保障額 */
  scene('needs', async () => {
    Caption.step(3);
    skip('18:24');
    Caption.set('必要保障額：家族の年齢から、末子の独立・配偶者 65 歳までの年数（パラメーターは架空）');
    await Code.openFile(P.needs, { top: 0 });
    const prm = Code.findLine(/^export const NEEDS/);
    if (prm >= 0) { await hover(Code.lineEl(prm + 2), 900, { ax: 0.4 }); Issue.ok(linesRect(prm, prm + 5, 1000), '生活費 70% → 50%・独立 22 歳・配偶者 65 歳'); await hold(1700); Issue.hide(); }
    const td = Code.findLine(/TODO: needs/);
    await Code.reveal(td, 600);
    Issue.show(linesRect(td - 3, td - 1, 1100), '年数はここまで');
    await hold(1200);
    Issue.hide();
    Caption.set('生活費 ＋ 教育費 ＋ 住居費 − 遺族年金 − 貯蓄。割合は % の整数で計算して円の小数を出さない');
    await typeOver(/TODO: needs/, NEEDS_CORE, 0, { kps: 17 });
    await Code.save();
    check(P.needs, A.needs, 'needs');
    skip('18:29');
    Caption.set('テスト：見本さん（37 歳・妻 35 歳・子 7 歳と 4 歳・持ち家）・大学が私立・賃貸・準備が多いとき');
    await Code.newFile(P.needsSpec);
    await Code.paste(A.needsSpec);
    await Code.save({ noStatus: true });
    check(P.needsSpec, A.needsSpec, 'needs-spec');
    const ex = Code.findLine(/expect\(n\.total\)\.toBe\(38_796_000\)/);
    if (ex >= 0) { await Code.reveal(ex - 5, 400); await Code.reveal(ex + 2, 300); await hover(Code.lineEl(ex), 800, { ax: 0.5 }); Issue.ok(linesRect(ex - 4, ex + 1, 1100), '3,879.6 万円 → 提案 3,900 万円'); await hold(1600); Issue.hide(); }
    skip('18:31');
    await Term.run('npm test', out(O.tests.t3), { gap: 14 });
    Caption.fixed('11 件成功：見本さんの必要保障額は 3,879.6 万円 → 100 万円単位で 3,900 万円');
    Issue.ok(termRect(/^\s*Tests\s+11 passed/), 'Tests 11 passed');
    await hold(1500);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 4 — the premium: 8150.999… */
  scene('premium', async () => {
    Caption.step(4);
    skip('18:38');
    Caption.set('保険料：みほん生命（架空）の料率表。保険金額 1 万円あたりの月払（円・小数 2 けた）');
    await collapse('src/app/pages');
    await Code.openFile('src/app/core/rates.ts', { top: 0 });
    const row = Code.findLine(/^\s+1\.37, 1\.46/);
    if (row >= 0) { await hover(Code.lineEl(row), 800, { ax: 0.5 }); Issue.ok(linesRect(row, row, 900), '男性 30〜39 歳（37 歳は 2.09）'); await hold(1700); Issue.hide(); }
    await Code.openFile(P.premium, { top: 0 });
    Caption.set('保険金額（万円）× 料率、1 円未満は切り捨て');
    await typeOver(/TODO: monthlyPremium/, PREM_BUG);
    await Code.save();
    check(P.premium, A.premiumBug, 'premium-bug');
    skip('18:42');
    Caption.set('テスト：設計書の例（37 歳・男性・3,900 万円 → 8,151 円）と切り捨て・引受範囲');
    await Code.newFile(P.premiumSpec);
    await Code.paste(PREM_SPEC.head);
    await Code.type(K.codeScript(PREM_SPEC.typed, JA), { kps: 16 });
    await Code.paste(PREM_SPEC.rest, { flash: false });
    await Code.save({ noStatus: true });
    check(P.premiumSpec, A.premiumSpec, 'premium-spec');
    const cut = Code.findLine(/1 円未満は切り捨て：33 歳/);
    if (cut >= 0) { await hover(Code.lineEl(cut + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(cut, cut + 2, 1100), '2,550 × 1.15 ＝ 2,932.5 → 2,932 円'); await hold(1400); Issue.hide(); }
    skip('18:44');
    await Term.run('npm test', out(O.tests.t4), { gap: 12 });
    Caption.issue('保険料が 1 円ずれる', '3,900 × 2.09 が 8150.999…（浮動小数点）→ 切り捨てで 8,150 円');
    await termScroll(/^ × .*設計書の例/, 800, 0);
    Issue.show(termRect(/^ × .*設計書の例/, /^\s+→ expected 8150 to be 8151/), '8,151 円のはずが 8,150 円');
    await hold(2300);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    // Node 22 で実行した結果（node -p）
    await Term.run('node -p "3900 * 2.09"', ['8150.999999999999'], { kps: 14 });
    Issue.show(termLast(/^8150\.999999999999$/), '2.09 は 2 進数でぴったり表せない');
    await hold(1600);
    Issue.hide();
    await Term.run('node -p "3900 * 209 / 100"', ['8151'], { kps: 14 });
    Issue.ok(termLast(/^8151$/), '銭（整数）で掛ければ 8151');
    await hold(1300);
    Issue.hide();
    Caption.set('料率を銭（整数）にしてから掛ける：3,900 × 209 ＝ 815,100 銭 → 8,151 円');
    await Code.openFile(P.premium);
    await typeOver(/return Math\.floor\(units \* rateOf/, PREM_FIX);
    await Code.save();
    check(P.premium, A.premium, 'premium-fix');
    skip('18:48');
    await Term.run('npm test', out(O.tests.t5), { gap: 10 });
    Caption.fixed('15 件すべて成功：設計書の例どおり 8,151 円');
    Issue.ok(termRect(/^\s*Tests\s+15 passed/), 'Tests 15 passed');
    await hold(1600);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 5 — the app: customers, the needs, the quote */
  scene('app', async () => {
    Caption.step(5);
    skip('18:52');
    Caption.set('見積もりの画面：Angular のシグナル（computed）で 契約日 → 保険年齢 → 必要保障額 → 保険料');
    await collapse('src/app/core');
    await Code.openFile('src/app/pages/quote/quote.page.ts', { top: 0 });
    const qc = Code.findLine(/readonly quote = computed/);
    if (qc >= 0) {
      await Code.reveal(qc + 10, 500);
      await hover(Code.lineEl(qc + 5), 900, { ax: 0.45 });
      Issue.ok(linesRect(qc + 4, qc + 8, 1100), 'contractDateOf → insuranceAge → needs → monthlyPremium');
      await hold(2000);
      Issue.hide();
    }
    const ts = Code.findLine(/toSign\(\) \{/);
    if (ts >= 0) { await Code.reveal(ts + 9, 500); await hover(Code.lineEl(ts + 5), 700, { ax: 0.4 }); Issue.ok(linesRect(ts + 4, ts + 8, 1100), '申込内容（下書き）を持って署名へ'); await hold(1500); Issue.hide(); }
    await collapse('src/app/pages');
    skip('18:54');
    Caption.set('アプリを起動（ng serve）。Ionic の画面を Android のスマホの大きさ・密度（2.625 倍）で');
    await TermTabs.add({ id: 'serve', name: 'ng serve', cwd: ROOT });
    await Term.run('npm start', srv('serve'), { gap: 45, noPrompt: true });
    TermTabs.busy('serve', true);
    Issue.ok(termLast(/Local:/), 'http://localhost:4790/');
    await hold(900);
    Issue.hide();
    Win.open('emu');
    await Phone.show('list', { anim: 'fade' });
    Caption.set('画面は Web ビルド（Capacitor のプラグインは Web の実装）。お客さまは端末に保存');
    await hover(PE('見本 正一'), 1000);
    await tap('見本 正一', 'customer', { anim: 'push' });
    skip('18:57');
    Caption.set('家族・生活費・住まい・貯蓄（前回のヒアリング）。必要保障額を試算する');
    await hover(PE('css:app-customer ion-card'), 1300, { ay: 0.4 });
    await hover(PE('ヒアリング'), 900);
    Issue.ok(R(PE('css:app-customer ion-list'), 2), '訪問の記録（端末に保存）');
    await hold(1300);
    Issue.hide();
    await tap('必要保障額を試算する', 'needs', { anim: 'push' });
    Issue.ok(R(PE('css:[data-testid="needs-total"]'), 6), '3,879.6 万円 → 3,900 万円');
    await hold(1500);
    Issue.ok(R(PE('css:app-needs ion-card:not(.total)'), 2), '必要な額と準備できる額（足りない額を保険で）');
    await hold(1700);
    Issue.hide();
    Caption.set('大学を私立にすると教育費が 400 万円ふえて、提案は 4,300 万円');
    await tap('大学は私立', 'needs-private', { anim: 'none', after: 300 });
    Issue.ok(R(PE('css:[data-testid="needs-proposal"]'), 4), '4,300 万円');
    await hold(1500);
    Issue.hide();
    await tap('大学は公立', 'needs-public', { anim: 'none', after: 300 });
    await hover(PE('css:.bar'), 900);
    skip('19:02');
    await tap('この金額で見積もる', 'quote', { anim: 'push' });
    Caption.fixed('見積もり：契約日 12 月 1 日に満 37 歳 6 か月 → 保険年齢 37 歳・月 8,151 円');
    Issue.ok(R(PE('css:[data-testid="age"]'), 6), '37 歳（6 か月ちょうど）');
    await hold(1700);
    Issue.ok(R(PE('css:[data-testid="premium"]'), 6), '8,151 円');
    await hold(1500);
    Issue.hide();
  });

  /* 6 — the signature (2.625× screen), the fix, the PDF */
  scene('sign', async () => {
    Caption.step(6);
    skip('19:04');
    Caption.set('申込内容を確認して、お客さまが画面に手書きで署名');
    await tap('申込内容を確認して署名へ', 'sign', { anim: 'push' });
    await tap('重要事項の説明を受け、申込内容を確認しました', 'sign-agreed', { anim: 'none' });
    skip('19:06');
    const undo = await drawSignature(false);
    await Phone.show('sign-bug');
    undo();
    Caption.issue('署名の位置', '指で書いた線が小さく左上に（画面の密度 2.625 倍の端末）');
    Issue.show(R(PE('css:img[data-demo-canvas]'), 2), '線が 1/2.625 に縮んでいる');
    await hold(2300);
    Issue.hide();
    Caption.set('原因：canvas の画素を devicePixelRatio 倍にしたのに、描く座標は CSS ピクセルのまま');
    await Win.switchTo('code');
    await Code.openFile(P.pad, { top: 0 });
    const w = Code.findLine(/canvas\.width = Math\.round/);
    await hover(Code.lineEl(w), 700, { ax: 0.5 });
    Issue.show(linesRect(w - 2, w + 2, 1000), '画素は 992 × 467（378 × 178 の 2.625 倍）');
    await hold(2000);
    Issue.hide();
    Caption.set('ctx.scale(dpr, dpr)：座標も dpr 倍にして、指の位置にそのまま描く');
    await typeBelow("    this.ctx = canvas.getContext('2d')!;", PAD_FIX);
    await Code.save();
    check(P.pad, A.pad, 'pad-fix');
    skip('19:13');
    await TermTabs.out('serve', srv('fix-pad'), { gap: 70 });
    Issue.ok(termLast(/Page reload sent/), 'アプリを読み込み直す');
    await hold(1200);
    Issue.hide();
    skip('19:14');
    await Phone.show('quote-2', { anim: 'fade' });
    Caption.set('読み込み直したアプリは見積もりから（申込内容は保存しない下書き）。もう一度署名');
    await tap('申込内容を確認して署名へ', 'sign-2', { anim: 'push' });
    await tap('重要事項の説明を受け、申込内容を確認しました', 'sign-agreed', { anim: 'none' });
    skip('19:15');
    const undo2 = await drawSignature(true);
    await Phone.show('sign-ok');
    undo2();
    Caption.fixed('指で書いたところに線が出る（画素は 2.625 倍のまま、にじまない）');
    Issue.ok(R(PE('css:img[data-demo-canvas]'), 2), '見本 正一');
    await hold(1800);
    Issue.hide();
    skip('19:16');
    await tap('署名して確認書（PDF）を作る', 'sign-saved', { anim: 'none', after: 500 });
    Caption.set('確認書の PDF を端末に保存（Filesystem）、訪問の記録に「申込」を追加');
    Issue.ok(R(PE('css:.saved'), 4), 'kakunin-c1-2026-11-02.pdf（51 KB）');
    await hold(1800);
    Issue.hide();
    // the PDF in Chrome's viewer
    skip('19:18');
    Caption.set('作った PDF を PC の Chrome で確認：日本語は使う文字だけのフォント（pdf-lib ＋ harfbuzz）');
    await Win.switchTo('browser');
    await Browser.typeUrl('C:\\dev\\kakunin-c1-2026-11-02.pdf', { after: 120 });
    Browser.loading('pdf', true);
    Browser.nav('pdf', { title: 'お申込み内容の確認書（控え）', url: PDF_URL, page: 'pdf', fav: 'dev' });
    await wait(400);
    Browser.loading('pdf', false);
    await hover($('#pdfPage img'), 1500, { ax: 0.55, ay: 0.4 });
    Issue.ok(imgRect('#pdfPage img', 548, 460, 1196, 556), '保険年齢 37 歳・月払 8,151 円');
    await hold(1600);
    Issue.ok(imgRect('#pdfPage img', 548, 703, 1196, 937), '手書きの署名（canvas の PNG）');
    await hold(1600);
    Issue.hide();
    // how the PDF is made
    Caption.set('確認書：harfbuzz（WebAssembly）でフォントを使う文字だけにして、pdf-lib に埋め込む');
    await Win.switchTo('code');
    await Code.openFile('src/app/core/pdf.ts', { top: 0 });
    const sf = Code.findLine(/const font = await subsetFont/);
    if (sf >= 0) { await Code.reveal(sf + 6, 400); await hover(Code.lineEl(sf), 800, { ax: 0.5 }); Issue.ok(linesRect(sf - 2, sf + 6, 1150), '使う文字だけ → embedFont'); await hold(1800); Issue.hide(); }
    await Code.openFile('src/app/core/font-subset.ts', { top: 0 });
    const hs = Code.findLine(/hb_subset_input_unicode_set/);
    if (hs >= 0) { await Code.reveal(hs + 4, 400); await hover(Code.lineEl(hs + 1), 800, { ax: 0.5 }); Issue.ok(linesRect(hs, hs + 2, 1100), '文字ごとに hb_set_add → hb_subset_or_fail'); await hold(1800); Issue.hide(); }
    skip('19:20');
    Caption.set('アプリを開き直しても、訪問の記録は端末に残っている（Capacitor Preferences）');
    await Code.openFile('src/app/core/store.ts', { top: 0 });
    const pf = Code.findLine(/Preferences\.set/);
    if (pf >= 0) { await Code.reveal(pf + 2, 400); await hover(Code.lineEl(pf), 700, { ax: 0.4 }); Issue.ok(linesRect(pf - 1, pf + 1, 1000), 'Preferences（Web では localStorage）'); await hold(1400); Issue.hide(); }
    await Phone.show('customer-after', { anim: 'fade' });
    Win.front('emu');
    Issue.ok(R(PE('css:ion-list ion-item'), 2), '申込：3,900 万円・月払 8,151 円（署名済み）');
    await hold(2000);
    Issue.hide();
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    skip('19:24');
    Caption.set('最後にもう一度テストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('npm test', out(O.tests.t6), { gap: 10 });
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 50 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1400);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    await hold(600);
    Caption.allDone();
    Caption.set('ほけん訪問ノート：保険年齢の境目・1 円まで合う保険料・高精細の画面でも指の位置に署名');
    await hover(PE('css:ion-list ion-item'), 1400);
    await wait(5000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['public', 'dir', 0],
    ['src', 'dir', 1], ['src/app', 'dir', 1], ['src/app/core', 'dir', 1],
    ['src/app/core/dates.ts'], ['src/app/core/font-subset.ts'], ['src/app/core/insurance-age.ts'], ['src/app/core/models.ts'], ['src/app/core/needs.ts'],
    ['src/app/core/pdf.ts'], ['src/app/core/premium.ts'], ['src/app/core/rates.ts'], ['src/app/core/seed.ts'], ['src/app/core/signature-pad.ts'], ['src/app/core/store.ts'],
    ['src/app/pages', 'dir', 0],
    ['src/app/pages/customer', 'dir', 0], ['src/app/pages/customer/customer.page.html'], ['src/app/pages/customer/customer.page.scss'], ['src/app/pages/customer/customer.page.ts'],
    ['src/app/pages/customers', 'dir', 0], ['src/app/pages/customers/customers.page.html'], ['src/app/pages/customers/customers.page.scss'], ['src/app/pages/customers/customers.page.ts'],
    ['src/app/pages/needs', 'dir', 0], ['src/app/pages/needs/needs.page.html'], ['src/app/pages/needs/needs.page.scss'], ['src/app/pages/needs/needs.page.ts'],
    ['src/app/pages/quote', 'dir', 0], ['src/app/pages/quote/quote.page.html'], ['src/app/pages/quote/quote.page.scss'], ['src/app/pages/quote/quote.page.ts'],
    ['src/app/pages/sign', 'dir', 0], ['src/app/pages/sign/sign.page.html'], ['src/app/pages/sign/sign.page.scss'], ['src/app/pages/sign/sign.page.ts'],
    ['src/app/app.config.ts'], ['src/app/app.html'], ['src/app/app.routes.ts'], ['src/app/app.ts'],
    ['src/theme', 'dir', 0], ['src/theme/variables.css'],
    ['src/index.html'], ['src/main.ts'], ['src/styles.scss'],
    ['.gitignore'], ['angular.json'], ['capacitor.config.ts'], ['ionic.config.json'], ['package.json'], ['tsconfig.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + JSON.stringify(COMMIT),
    async prepare() {
      const files = {};
      for (const [p] of TREE) if (FL.files[p] != null) files[p] = FL.files[p];
      Code.init(files, TREE);
      Code.show('docs/spec.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: APP, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#2a62c9', light: true }, nav: { bg: '#f4f6fa', light: false } });
      await Phone.preload(Object.keys(APP.pages));
      Browser.addTab({ id: 'pdf', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('pdf');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
