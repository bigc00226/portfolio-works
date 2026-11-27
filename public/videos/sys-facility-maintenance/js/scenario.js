/*
 * Timeline: 点検・作業指示 — a building-maintenance company's inspection and work-order system (self-developed; the
 * company, the customers, the buildings and the technicians are fictional). A slice of the work on 2026-11-14:
 * the inspection dates (monthly / yearly / 消防用設備等 6 か月・1 年) — a test finds that "毎月 31 日" skips November and
 * February → the month's last day → the daily job (Solid Queue) that creates 30 days of work orders and assigns
 * technicians by qualification, area and availability → the office dashboard's log shows one SQL per row (N+1) →
 * includes → the technician's report goes live to the office (Turbo Streams) — and to the other customer's page too
 * (one stream for everyone) → a stream per customer → the report PDF (Prawn) → tests, commit.
 * Real: the code (movie-work/sys-facility-maintenance/tenken), every Minitest run, bin/jobs and the job's log lines, the
 * server's log, git, the pages (js/web-snapshot.js, js/phone-snapshot.js) and the PDF in Chrome's viewer —
 * tools/snapshots/sys-facility-maintenance/capture.mjs. Reconstructed: the emulator and Chrome's toolbar on the phone.
 * See docs/videos/sys-facility-maintenance.md.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, M = window.Mobile;
  const { $, esc, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser } = K;
  const { Phone, TermTabs, Snap } = M;
  const FL = window.FILES, O = window.OUTPUTS, WEB = window.WEB_SNAPSHOT, PH = window.PHONE_SNAPSHOT;
  const P = FL.F, A = FL.after;
  const ROOT = 'C:\\dev\\tenken';
  const hold = (ms) => wait(ms + 1500);
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the project file'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  let Office = null, PA = null, PB = null;

  /* ------------------------------------------------------------------ IME (the Japanese typed in the code and the commit) */
  const JA = {
    'その月にない日は飛ばす': { r: 'sonotukininaihihatobasu', segs: ['その', '月に', 'ない', '日は', '飛ばす'] },
    '日のような、その月にない日は月末': [{ r: 'nichinoyouna,', segs: ['日の', 'ような', '、'] }, { r: 'sonotukininaihihagetsumatsu', segs: ['その', '月に', 'ない', '日は', '月末'] }],
    '作業指示の状態と部品の在庫を更新して、事務所の画面と、そのビルの顧客の画面へ届ける': [
      { r: 'sagyoushijinojoutaitobuhinnozaikowokoushinshite,', segs: ['作業指示の', '状態と', '部品の', '在庫を', '更新して', '、'] },
      { r: 'jimushonogamento,sonobirunokokyakunogamenetodokeru', segs: ['事務所の', '画面と', '、', 'その', 'ビルの', '顧客の', '画面へ', '届ける'] }],
    '正常': { r: 'seijou', segs: ['正常'] },
    '完了': { r: 'kanryou', segs: ['完了'] },
    '要修理': { r: 'youshuuri', segs: ['要修理'] },
    'フィルターを清掃・': { r: 'firuta-woseisou/', segs: ['フィルターを', '清掃', '・'] },
    '枚交換': { r: 'maikoukan', segs: ['枚', '交換'] },
    '作業指示': { r: 'sagyoushiji', segs: ['作業指示'] },
  };
  const COMMIT = [{ direct: 'git commit -m "' },
    { r: 'tenkenbinokeisan(getsumatsu)/sagyoushijinojidouseiseitowariate/', segs: ['点検日の', '計算', '（', '月末', '）', '・', '作業指示の', '自動生成と', '割り当て', '・'] },
    { r: 'dasshubo-dono', segs: ['ダッシュボードの'] }, { direct: ' N+1' }, { r: '/houkokunohaishinwookyakusamagotoni', segs: ['・', '報告の', '配信を', 'お客様', 'ごとに'] }, { direct: '"' }];
  const GREP = O.logs.cmd;
  const GREP_SCRIPT = (() => {
    const i = GREP.indexOf('作業指示');
    return [{ direct: GREP.slice(0, i) }, JA['作業指示'], { direct: GREP.slice(i + 4) }];
  })();

  /* ------------------------------------------------------------------ the code typed (from the project's files) */
  const lines = (t) => t.split('\n');
  const between = (text, from, to) => { const L = lines(text); const i = L.findIndex((l) => l.startsWith(from)); let j = i; while (!L[j].startsWith(to)) j++; return L.slice(i, j + 1); };
  const SB = lines(A.scheduleBug);
  const OCC_AT = SB.findIndex((l) => l.startsWith('  def occurrences'));
  const OCC_END = SB.indexOf('  end', OCC_AT);
  const SCHEDULE_HEAD = SB.slice(0, OCC_AT).join('\n') + '\n';
  const SCHEDULE_OCC = SB.slice(OCC_AT, OCC_END + 1);
  const SCHEDULE_REST = '\n' + SB.slice(OCC_END + 1).join('\n');
  const DAY_IN = ['', ...between(A.schedule, '  # 31 日のような', '  end')];
  const INCLUDES = lines(A.dash).filter((l) => l.includes('.includes('));
  const JB = lines(A.job), JB_AT = JB.findIndex((l) => l.startsWith('    InspectionPlan.includes')), JB_END = JB.indexOf('    end', JB_AT);
  const JOB_HEAD = JB.slice(0, JB_AT).join('\n') + '\n', JOB_LOOP = JB.slice(JB_AT, JB_END + 1), JOB_REST = '\n' + JB.slice(JB_END + 1).join('\n');
  const RB = lines(A.reportBug);
  const CB_AT = RB.findIndex((l) => l.startsWith('  after_create_commit'));
  const CALLBACK = RB.slice(CB_AT, RB.lastIndexOf('end'));

  /* ------------------------------------------------------------------ terminal output (real, coloured as the terminal does) */
  const colour = (l) => {
    const e = esc(l);
    if (/^Failure:|^Error:/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\s*Expected:/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^\s*Actual:/.test(l)) return `<span class="tr">${e}</span>`;
    if (/runs, .* 0 failures, 0 errors/.test(l)) return `<span class="tg">${e}</span>`;
    if (/runs, .* [1-9]\d* (failures|errors)/.test(l)) return `<span class="tr">${e}</span>`;
    if (/^bin\/rails test /.test(l)) return `<span class="tr">${e}</span>`;
    if (/^\.*F\.*$/.test(l)) return e.replace(/F/g, '<span class="tr">F</span>');
    if (/^\.+$/.test(l)) return `<span class="tg">${e}</span>`;
    if (/^Started (GET|POST)/.test(l)) return `<span class="tc">${e}</span>`;
    if (/^Completed 2\d\d/.test(l)) return e.replace(/(\(\d+ queries, \d+ cached\))/, '<span class="ty">$1</span>').replace(/^Completed (2\d\d [A-Za-z ]+)/, 'Completed <span class="tg">$1</span>');
    if (/\[ActionCable\] Broadcasting to/.test(l)) return e.replace('[ActionCable] Broadcasting to', '<span class="tm">[ActionCable] Broadcasting to</span>');
    if (/^SolidQueue-/.test(l)) return e.replace(/^(SolidQueue-[\d.]+)/, '<span class="tc">$1</span>');
    if (/作業指示：/.test(l)) return e.replace(/(作業指示：.*)$/, '<span class="tg">$1</span>');
    if (/^\s+(\w+ Load|\w+ Count|\w+ Exists|CACHE|TRANSACTION)/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^\s+(Rendered|↳)/.test(l)) return `<span class="tdim">${e}</span>`;
    if (/^=> |^\* |^Puma |^Use Ctrl-C/.test(l)) return `<span class="tdim">${e}</span>`;
    return e;
  };
  // the technicians' names (fictional, but people's names) blurred where the server log shows the office's rows
  const NAMES = /(北村 健一|北原 由美|北野 翔|南田 浩二|南雲 彩|南部 誠)/g;
  const blur = (h) => h.replace(NAMES, '<span class="pii">$1</span>');
  const out = (t) => String(t).replace(/^\n+/, '').replace(/\n+$/, '').split('\n').map((l) => blur(colour(l)));
  const srv = (from, to) => O.server.lines.slice(O.server[from], O.server[to]).map((l) => blur(colour(l)));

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
    let i = -1, j = -1;
    for (let k = rows.length - 1; k >= 0; k--) if (b.test(rows[k].textContent)) { j = k; break; }
    for (let k = j; k >= 0; k--) if (a.test(rows[k].textContent)) { i = k; break; }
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
    let i = -1;
    for (let k = rows.length - 1; k >= 0; k--) if (re.test(rows[k].textContent)) { i = k; break; }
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
  async function typeBelow(start, newLines, o = {}) {
    const i = Code.findLine(new RegExp('^' + start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const line = Code.files[Code.active].lines[i];
    await Code.clickAt(i, line.length);
    await Code.type(K.codeScript(newLines, JA, { after: line }), { kps: o.kps || 18 });
  }
  /** a whole file replaced (select all, paste) */
  async function replaceAll(path, text) {
    const n = Code.files[path].lines.length;
    await Code.selectLines(0, n - 1);
    await Code.paste(text);
  }
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) { const r = show0(path, o); if (/\.erb$/.test(path)) $('#vsLang').textContent = 'ERB'; return r; };

  /* ------------------------------------------------------------------ the phone: Chrome on Android around the technician's page (reconstructed) */
  const SV = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = {
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  };
  const CH = {
    mount() {
      Phone.el.screen.insertAdjacentHTML('beforeend', `<div class="mg-bar"><span class="mg-ic">${SV(ICON.home)}</span><span class="mg-omni">${SV(ICON.info)}<span class="mg-url"></span></span><span class="mg-ic"><span class="mg-tabs">1</span></span><span class="mg-ic">${SV(ICON.more)}</span></div>`);
      Phone.win.classList.add('mg-browser');
    },
    url(u) {
      const m = String(u || '').replace(/^https?:\/\//, '').match(/^([^/]+)(\/.*)?$/);
      if (!m) return;
      $('.mg-url', Phone.win).innerHTML = `<span class="mg-host">${esc(m[1])}</span><span class="mg-path">${esc(m[2] && m[2] !== '/' ? m[2] : '')}</span>`;
    },
  };
  async function phone(key, o = {}) {
    await Phone.show(key, o);
    const p = PH.pages[key];
    if (p && p.url) CH.url(p.url);
  }
  async function tap(what, next, o = {}) {
    await Phone.tap(what, o);
    Win.front('emu');
    if (next) await phone(next, { anim: o.anim || 'none' });
    await wait(o.after != null ? o.after : 380);
  }
  const PE = (what) => () => Phone.find(what);
  /** a Chrome tab's page → a captured state */
  const SNAPS = {};
  async function page(tab, key) {
    await Browser.clickTab(tab).catch(() => {});
    await SNAPS[tab].show(key);
    Browser.nav(tab, { title: WEB.pages[key].title, url: WEB.pages[key].url, page: tab, fav: 'dev' });
  }
  async function tabTo(id) { if (Browser.active !== id) await Browser.clickTab(id); }
  const WE = (tab, sel) => () => SNAPS[tab].el(sel);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the spec */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('ビル設備の保守点検・作業指示（自主開発・ビルメンテナンス会社向け）。Rails 8.1');
    await hover(Code.lineEl(2), 1000, { ax: 0.35 });
    const spots = [[/消防用設備等（消防法第17条の3の3）/, 0, '機器点検 6 か月・総合点検 1 年'], [/31 日のように/, 0, '月末に合わせる'], [/毎朝 6 時/, 0, 'Solid Queue の定期ジョブ'], [/技術者の割り当て/, 0, '資格・地区・休み・上限'], [/そのお客様のビルの報告だけ/, 0, 'お客様の画面には自分のビルだけ']];
    for (const [re, extra, label] of spots) {
      const i = Code.findLine(re);
      if (i < 0) continue;
      await Code.reveal(i, 400);
      await hover(Code.lineEl(i), 600, { ax: 0.3 });
      Issue.ok(linesRect(i, i + extra, 1180), label);
      await hold(1800);
      Issue.hide();
    }
    Caption.set('モデル・技術者の割り当て・画面・報告書 PDF はできている。きょうは点検日の計算から');
    await Code.openFile('app/models/technician_assigner.rb', { top: 0 });
    Issue.ok(linesRect(0, 0, 1180), '割り当ての決まり（できている）');
    await hold(1500);
    const q = Code.findLine(/qualified\?/);
    if (q >= 0) { Issue.ok(linesRect(q, q, 1150), '資格があって、担当地区のビル'); await hold(2000); }
    const ab = Code.findLine(/absent\?/);
    if (ab >= 0) { Issue.ok(linesRect(ab, ab, 1150), 'その日に休み・1 日の上限 → 除く'); await hold(2000); }
    const mb = Code.findLine(/min_by/);
    if (mb >= 0) { Issue.ok(linesRect(mb, mb, 1150), '件数の少ない人（同じなら id の順）'); await hold(2000); }
    Issue.hide();
    await collapse('docs');
  });

  /* 2 — the inspection dates: the 31st skips November and February */
  scene('schedule', async () => {
    Caption.step(2);
    skip('07:33');
    Caption.set('点検計画 → 期間のなかの点検日（月次・年次・消防用設備等 6 か月ごと）');
    await Code.newFile(P.schedule);
    await Code.paste(SCHEDULE_HEAD);
    await Code.type(K.codeScript(SCHEDULE_OCC, JA), { kps: 18 });
    await Code.paste(SCHEDULE_REST);
    await Code.save();
    check(P.schedule, A.scheduleBug, 'schedule-bug');
    const fi = Code.findLine(/when "fire"/);
    if (fi >= 0) { await Code.reveal(fi, 400); Issue.ok(linesRect(fi, fi, 1100), '6 か月ごと（12 か月ごとの回は総合点検）'); await hold(2000); Issue.hide(); }
    skip('07:37');
    Caption.set('テスト（Minitest）：毎月 15 日・毎月 31 日・消防用設備等');
    await Code.expand('test');
    await Code.newFile(P.scheduleTest);
    await Code.paste(A.scheduleTest);
    await Code.save({ noStatus: true });
    check(P.scheduleTest, A.scheduleTest, 'schedule-test');
    await collapse('test');
    const t31 = Code.findLine(/毎月 31 日/);
    if (t31 >= 0) { await Code.reveal(t31, 400); Issue.ok(linesRect(t31, t31 + 1, 1150), '11/30・12/31・1/31・2/28 のはず'); await hold(2000); Issue.hide(); }
    await Code.panel(true, { tall: true });
    await Term.run('bin/rails test test/models/inspection_schedule_test.rb', out(O.tests.t1), { gap: 26 });
    await termScroll(/^Failure:/, 600, 0);
    Caption.issue('月末の点検', '「毎月 31 日」が 11 月（30 日まで）と 2 月に出ない');
    Issue.show(termRect(/^-\[/, /^\+\[/), '11/30・2/28 がない');
    await hold(2400);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('原因：その月にない日を飛ばしていた。仕様は「その月にない日は月末」');
    await Code.openFile(P.schedule);
    const nx = Code.findLine(/next unless Date\.valid_date\?/);
    await Code.reveal(nx, 400);
    Issue.show(linesRect(nx, nx + 1, 1100), '31 日のない月は飛ばす');
    await hold(2000);
    Issue.hide();
    await Code.selectLines(nx, nx + 1);
    await Code.type(K.codeScript(['      date = day_in(first)'], JA), { kps: 18 });
    const me = Code.findLine(/^    \(0\.\.\)\.lazy/) + 1;
    await Code.clickAt(me, Code.files[P.schedule].lines[me].length);
    await Code.type(K.codeScript(DAY_IN, JA, { after: '  end' }), { kps: 18 });
    await Code.save();
    check(P.schedule, A.schedule, 'schedule-fix');
    await Term.run('bin/rails test test/models/inspection_schedule_test.rb', out(O.tests.t2), { gap: 30 });
    Caption.fixed('3 runs・0 failures：11/30・12/31・1/31・2/28');
    Issue.ok(termRect(/runs, .*0 failures/), '0 failures');
    await hold(1500);
    Issue.hide();
  });

  /* 3 — the daily job and the assignment */
  scene('job', async () => {
    Caption.step(3);
    skip('07:41');
    Caption.set('毎朝 6 時のジョブ：30 日ぶんの作業指示（2 回動いても重ならない）と割り当て');
    await Code.newFile(P.job);
    await Code.paste(JOB_HEAD);
    await Code.type(K.codeScript(JOB_LOOP, JA), { kps: 18 });
    await Code.paste(JOB_REST);
    await Code.save({ noStatus: true });
    check(P.job, A.job, 'job');
    const cf = Code.findLine(/create_or_find_by!/);
    await Code.reveal(cf + 4, 400);
    Issue.ok(linesRect(cf, cf, 1100), '計画と日付で一意（2 回目は作らない）');
    await hold(1700);
    const as = Code.findLine(/assigner = TechnicianAssigner\.new/);
    Issue.ok(linesRect(as, as + 2, 1100), '割り当てのない作業指示を割り当て');
    await hold(1500);
    Issue.hide();
    await Code.openFile(P.recurring, { top: 0 });
    await replaceAll(P.recurring, A.recurring);
    await Code.save();
    check(P.recurring, A.recurring, 'recurring');
    const sc = Code.findLine(/every day at 6am/);
    Issue.ok(linesRect(sc - 2, sc, 1100), '毎朝 6 時（Solid Queue の定期タスク）');
    await hold(2000);
    Issue.hide();
    await Code.expand('test');
    await Code.newFile(P.jobTest);
    await Code.paste(A.jobTest);
    await Code.save({ noStatus: true });
    check(P.jobTest, A.jobTest, 'job-test');
    await collapse('test');
    await Term.run('bin/rails test test/jobs test/models/technician_assigner_test.rb', out(O.tests.t3), { gap: 26 });
    skip('07:47');
    Caption.set('Solid Queue を起動（Windows ではプロセスを分けない async モード）して、ジョブを入れる');
    await TermTabs.add({ id: 'jobs', name: 'jobs', cwd: ROOT });
    await Term.run('bin/jobs start --mode async', [], { noPrompt: true, kps: 16 });
    TermTabs.busy('jobs', true);
    await wait(900);
    await TermTabs.show('sh');
    await Term.run('bin/rails runner "GenerateWorkOrdersJob.perform_later"', out(O.runner), { kps: 18, gap: 40 });
    await Term.run(GREP_SCRIPT, out(O.logs.jobs), { kps: 22, gap: 90 });
    Issue.ok(termRect(/作業指示：/), `${(O.logs.jobs.match(/作業指示：[^（]*/) || [''])[0]}`);
    await hold(2200);
    Issue.hide();
  });

  /* 4 — the office dashboard: N+1 */
  scene('office', async () => {
    Caption.step(4);
    skip('07:52');
    Caption.set('事務所の画面：これから 1 週間の作業指示');
    await TermTabs.add({ id: 'server', name: 'server', cwd: ROOT });
    await Term.run('bin/rails server', O.server.boot.map(colour), { gap: 60, noPrompt: true });
    TermTabs.busy('server', true);
    await Win.switchTo('browser');
    await Browser.typeUrl('localhost:3000', { after: 100 });
    Browser.loading('office', true);
    await page('office', 'office-1');
    Browser.loading('office', false);
    await hover(WE('office', 'table.orders tbody'), 1600, { ay: 0.3 });
    await hover(WE('office', 'table.orders tbody'), 1400, { ay: 0.7 });
    Issue.ok(R(WE('office', 'tr:has(.st.warn)'), 2), '未割当：資格のある人がその日は休み');
    await hold(2200);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.out('server', srv('n1', 'n1end'), { gap: 4 });
    await termScroll(/^Completed 200/, 600, 6);
    Caption.issue('N+1', '1 回の表示で SQL が行の数だけ増える（ビル・顧客・設備・技術者・報告）');
    Issue.show(termRect(/^Completed 200/), (O.server.lines.slice(O.server.n1, O.server.n1end).join('\n').match(/\(\d+ queries/) || [''])[0] + '）');
    await hold(2400);
    Issue.hide();
    Caption.set('テスト：作業指示が増えても SQL の数は同じ');
    await TermTabs.show('sh');
    await Code.expand('test');
    await Code.newFile(P.dashTest);
    await Code.paste(A.dashTest);
    await Code.save({ noStatus: true });
    check(P.dashTest, A.dashTest, 'dash-test');
    await collapse('test');
    await Term.run('bin/rails test test/controllers/dashboard_controller_test.rb', out(O.tests.t4), { gap: 24 });
    Issue.show(termRect(/^\s*Expected:/, /^\s*Actual:/), '1 件 → 6 件で SQL が増える');
    await hold(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('関連をまとめて読む（includes）');
    await Code.openFile(P.dash, { top: 0 });
    await typeBelow('    @orders = WorkOrder.where(scheduled_on: @today..@today + 6)', INCLUDES, { kps: 18 });
    await Code.save();
    check(P.dash, A.dash, 'dash-fix');
    await Term.run('bin/rails test test/controllers/dashboard_controller_test.rb', out(O.tests.t5), { gap: 28 });
    await Win.switchTo('browser');
    await page('office', 'office-2');
    await Win.switchTo('code');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('fixed', 'fixedEnd'), { gap: 30 });
    Caption.fixed('何行あっても SQL は 6 回（作業指示＋関連ごとに 1 回）');
    Issue.ok(termRect(/^Completed 200/), (O.server.lines.slice(O.server.fixed, O.server.fixedEnd).join('\n').match(/\(\d+ queries/) || [''])[0] + '）');
    await hold(2200);
    Issue.hide();
  });

  /* 5 — the field report, live: the other customer's page too → a stream per customer */
  scene('live', async () => {
    Caption.step(5);
    Caption.set('報告したら、事務所とお客様の画面にすぐ出す（Turbo Streams）');
    await TermTabs.show('sh');
    await Code.openFile(P.report, { top: 0 });
    const v = Code.findLine(/validates :result/) + 1;   // the blank line before the class's end
    await Code.clickAt(v, 0);
    await Code.type(K.codeScript(CALLBACK, JA, { after: '' }), { kps: 19 });
    await Code.save();
    check(P.report, A.reportBug, 'report-bug');
    await Code.openFile(P.dashView, { top: 0 });
    await typeBelow('<% content_for :title', ['<%= turbo_stream_from "office" %>'], { kps: 18 });
    await Code.save();
    check(P.dashView, A.dashView, 'dash-view');
    await Code.openFile(P.portalView, { top: 0 });
    await typeBelow('<% content_for :app_name', ['<%= turbo_stream_from "portal" %>'], { kps: 18 });
    await Code.save();
    check(P.portalView, A.portalViewBug, 'portal-view-bug');
    await collapse('app');
    await Win.switchTo('browser');
    await page('office', 'office-3');
    await Browser.newTab('pa');
    await Browser.typeUrl('localhost:3000/portal/' + WEB.pages['portalA-1'].url.split('/portal/')[1], { after: 80 });
    await page('pa', 'portalA-1');
    await Browser.newTab('pb');
    await Browser.typeUrl('localhost:3000/portal/' + WEB.pages['portalB-1'].url.split('/portal/')[1], { after: 80 });
    await page('pb', 'portalB-1');
    Caption.set('技術者のスマホ：きょうの作業 → 報告する（結果・メモ・使った部品）');
    Win.open('emu');
    await phone('tech-1', { anim: 'fade' });
    await tap('報告する', 'tech-form', { anim: 'push', touch: true });
    await Phone.hover('css:fieldset.results', 900);
    await Phone.tap('css:[data-demo-input="note"]');
    await D.typeInto(Phone.snap.typeInto('note'), K.codeScript(['フィルターを清掃・2 枚交換'], JA), { kps: 14 });
    await tap('css:select', 'tech-form-filled', { after: 500 });
    await Phone.hover('css:.usage', 1200);
    await tap('css:input[type=submit]', 'tech-done', { touch: true, after: 300 });
    await page('office', 'office-4');
    Issue.ok(R(WE('office', 'tr:has(.st.done)'), 2), '完了（すぐに反映）');
    await hold(2000);
    Issue.hide();
    await page('pa', 'portalA-2');
    await hover(WE('pa', '#reports li'), 900);
    await page('pb', 'portalB-2');
    Caption.issue('配信の宛先', 'サンプル不動産のビルの報告が、みほん町商事の画面にも出た');
    Issue.show(R(WE('pb', '#reports li'), 3), '別のお客様のビル');
    await hold(2400);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('live', 'liveEnd'), { gap: 6 });
    await termScroll(/Broadcasting to portal/, 700, 3);
    Issue.show(termRect(/Broadcasting to portal/), '全員が同じ "portal" を購読');
    await hold(2000);
    Issue.hide();
    Caption.set('テスト：報告は、そのビルのお客様の画面にだけ届く');
    await TermTabs.show('sh');
    await Code.expand('test');
    await Code.newFile(P.reportTest);
    await Code.paste(A.reportTest);
    await Code.save({ noStatus: true });
    check(P.reportTest, A.reportTest, 'report-test');
    await collapse('test');
    await Term.run('bin/rails test test/models/report_test.rb', out(O.tests.t6), { gap: 24 });
    Issue.show(termRect(/^Failure:/, /^\s*Expected|but|broadcast/i), 'お客様の stream に届いていない');
    await hold(2200);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    Caption.set('お客様ごとの stream（署名つきの名前）で配信・購読する');
    await Code.openFile(P.report, { top: 0 });
    await Code.overwrite('"portal"', [{ direct: '[work_order.building.customer, :portal]' }], { kps: 18 });
    await Code.save();
    check(P.report, A.report, 'report-fix');
    await Code.openFile(P.portalView, { top: 0 });
    await Code.overwrite('"portal"', [{ direct: '@customer, :portal' }], { kps: 18 });
    await Code.save();
    check(P.portalView, A.portalView, 'portal-view-fix');
    await Term.run('bin/rails test test/models/report_test.rb', out(O.tests.t7), { gap: 28 });
    Caption.set('もう一度：南区の技術者が、みほん町商事のビルを報告');
    await Win.switchTo('browser');
    await page('pa', 'portalA-3');
    await page('pb', 'portalB-3');
    await phone('tech2-1', { anim: 'fade' });
    await tap('報告する', 'tech2-form', { anim: 'push', touch: true });
    await tap('css:input[type=submit]', 'tech2-done', { touch: true, after: 300 });
    await page('pb', 'portalB-4');
    Caption.fixed('みほん町商事の画面にだけ届き、サンプル不動産の画面には出ない');
    Issue.ok(R(WE('pb', '#reports li'), 3), 'みほん町商事のビル');
    await hold(2000);
    await page('pa', 'portalA-4');
    Issue.ok(R(WE('pa', '#reports'), 3), '変わらない');
    await hold(2000);
    Issue.hide();
    await Win.switchTo('code');
    await TermTabs.show('server');
    await TermTabs.out('server', srv('scoped', 'scopedEnd'), { gap: 6 });
    await termScroll(/Broadcasting to \S+:portal/, 700, 3);
    Issue.ok(termRect(/Broadcasting to \S+:portal/), 'お客様ごとの stream');
    await hold(2000);
    Issue.hide();
  });

  /* 6 — the report PDF */
  scene('pdf', async () => {
    Caption.step(6);
    Caption.set('月ごとの点検報告書（PDF）：Prawn と BIZ UDPゴシック（OFL）');
    await Code.openFile('app/pdfs/inspection_report_pdf.rb', { top: 0 });
    const ff = Code.findLine(/font_families\.update/);
    Issue.ok(linesRect(ff, ff + 1, 1150), '日本語のフォント（app/assets/fonts）');
    await hold(2000);
    Issue.hide();
    await Win.switchTo('browser');
    await tabTo('pa');
    await Browser.newTab('pdf');
    await Browser.typeUrl('localhost:3000/buildings/1/inspection_report?month=2026-11', { after: 100 });
    Browser.nav('pdf', { title: 'tenken-1-202611.pdf', url: 'http://localhost:3000/buildings/1/inspection_report?month=2026-11', page: 'pdf', fav: 'dev' });
    await hover($('#pdfPage img'), 1600, { ax: 0.45, ay: 0.3 });
    await hover($('#pdfPage img'), 2400, { ax: 0.5, ay: 0.55 });
    await hover($('#pdfPage img'), 2200, { ax: 0.3, ay: 0.82 });
    await hold(1200);
  });

  /* 7 — tests, commit */
  scene('done', async () => {
    Caption.step(7);
    Caption.set('最後にすべてのテストを実行して、コミット');
    await Win.switchTo('code');
    await TermTabs.show('sh');
    await Term.run('bin/rails test', out(O.tests.all), { gap: 20 });
    Issue.ok(termRect(/runs, .*0 failures/), 'すべて成功');
    await hold(1200);
    Issue.hide();
    await Term.run('git status --short', out(O.git.status), { kps: 16, gap: 40 });
    await Term.run('git add -A', [], { kps: 16 });
    await Term.run(COMMIT, out(O.git.commit), { kps: 18 });
    Issue.ok(termRect(/^\[main /, /files? changed/), 'コミット');
    await hold(1300);
    Issue.hide();
    await Term.run('git log --oneline', out(O.git.log), { kps: 16, gap: 60 });
    Caption.allDone();
    Caption.set('点検・作業指示：月末の点検・毎朝の作業指示と割り当て・報告はそのお客様にだけ');
    await Win.switchTo('browser');
    await tabTo('office');
    await hover(WE('office', 'table.orders'), 1200, { ay: 0.2 });
    await wait(6200);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['app', 'dir', 1], ['app/assets', 'dir', 0], ['app/controllers', 'dir', 1], ['app/controllers/dashboard_controller.rb'], ['app/controllers/inspection_reports_controller.rb'],
    ['app/controllers/portal_controller.rb'], ['app/controllers/reports_controller.rb'], ['app/controllers/technicians_controller.rb'],
    ['app/helpers', 'dir', 0], ['app/helpers/application_helper.rb'], ['app/jobs', 'dir', 1],
    ['app/models', 'dir', 1], ['app/models/absence.rb'], ['app/models/building.rb'], ['app/models/clock.rb'], ['app/models/customer.rb'], ['app/models/equipment.rb'],
    ['app/models/inspection_plan.rb'], ['app/models/part.rb'], ['app/models/part_usage.rb'], ['app/models/report.rb'], ['app/models/technician.rb'], ['app/models/technician_assigner.rb'], ['app/models/work_order.rb'],
    ['app/pdfs', 'dir', 0], ['app/pdfs/inspection_report_pdf.rb'],
    ['app/views', 'dir', 0], ['app/views/dashboard', 'dir', 0], ['app/views/dashboard/_work_order.html.erb'], ['app/views/dashboard/index.html.erb'],
    ['app/views/layouts', 'dir', 0], ['app/views/layouts/application.html.erb'], ['app/views/portal', 'dir', 0], ['app/views/portal/_report.html.erb'], ['app/views/portal/show.html.erb'],
    ['app/views/reports', 'dir', 0], ['app/views/reports/new.html.erb'], ['app/views/technicians', 'dir', 0], ['app/views/technicians/show.html.erb'],
    ['config', 'dir', 0], ['config/environments', 'dir', 0], ['config/environments/development.rb'], ['config/database.yml'], ['config/queue.yml'], ['config/recurring.yml'], ['config/routes.rb'],
    ['db', 'dir', 0], ['db/migrate', 'dir', 0], ['db/migrate/20261110090000_create_maintenance.rb'], ['db/seeds.rb'],
    ['docs', 'dir', 1], ['docs/spec.md'],
    ['test', 'dir', 0], ['test/controllers', 'dir', 0], ['test/jobs', 'dir', 0], ['test/models', 'dir', 0], ['test/models/technician_assigner_test.rb'], ['test/pdfs', 'dir', 0], ['test/pdfs/inspection_report_pdf_test.rb'], ['test/test_helper.rb'],
    ['Gemfile'],
  ];
  const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Roboto:wght@400;500;700&display=swap';
  const font = (doc) => { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; doc.head.appendChild(l); };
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
      Phone.mount({ app: 'emu', skin: 'android', title: 'Android Emulator - Pixel_8_API_35:5554', snapshot: PH, screen: { w: 412, h: 859 }, scale: 0.92, status: { bg: '#ffffff', light: false }, nav: { bg: '#f4f6f9', light: false } });
      Phone.snap.o.onLoad = (doc) => { font(doc); doc.querySelectorAll('.tech').forEach((e) => e.classList.add('pii')); };
      CH.mount();
      await Phone.preload(Object.keys(PH.pages));
      // the office dashboard and the customers' pages in Chrome (the technicians' names blurred on the office page)
      const keys = (re) => Object.keys(WEB.pages).filter((k) => re.test(k));
      SNAPS.office = Office = new Snap(WEB, $('#officePage'), { cls: 'mb-sf', onLoad: (doc) => { font(doc); doc.querySelectorAll('td.tech').forEach((e) => e.classList.add('pii')); } });
      SNAPS.pa = PA = new Snap(WEB, $('#paPage'), { cls: 'mb-sf', onLoad: font });
      SNAPS.pb = PB = new Snap(WEB, $('#pbPage'), { cls: 'mb-sf', onLoad: font });
      await Office.preload(keys(/^office-/));
      await PA.preload(keys(/^portalA-/));
      await PB.preload(keys(/^portalB-/));
      Browser.addTab({ id: 'office', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('office');
      D.Win.open('browser', 'dock-left');
      D.Win.open('code', 'dock-left');
      K.hydrate();
    },
  });
})();
