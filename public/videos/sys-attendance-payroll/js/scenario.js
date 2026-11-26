/*
 * Timeline: 介護事業所の勤怠・給与計算（自主開発）— Node.js 22 running TypeScript as is, PostgreSQL (PGlite).
 * The rules and the punch data (a night shift that runs into the next morning) → work time, breaks, overtime, late
 * night and statutory holidays (overtime rounded down to 15 minutes each day) → the 36 agreement's limits ("under
 * 100 hours" checked as "over 100") → the monthly screen and one staff member's month (the night shift split in two
 * days) → premium pay and the CSV for the payroll software → type check, tests, commit.
 * Everything on screen is the real project, run for real (tools/snapshots/sys-attendance-payroll/capture.js): the code
 * at each stage (js/project-src.js), the terminal output and the CSV (js/run-log.js), the app's pages as Chrome loaded
 * them (js/site-snapshot.js). The home, the staff and every figure are invented; staff names are blurred.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, W11 = window.Win11;
  const P = window.PROJECT_SRC, LOG = window.RUN_LOG;
  const { $, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Browser, Store, Term } = K;
  const HOST = 'localhost:8080';
  const MONTH = '/attendance?month=2026-10';
  const WORK = 'src/worktime.ts', A36 = 'src/agreement36.ts', T_WORK = 'test/worktime.test.ts', T_A36 = 'test/agreement36.test.ts';
  const CSV = LOG.csv.name;
  const at = (stage, file) => P.files(stage)[file];
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));
  const TITLE = (k) => ((S.pages[k] && S.pages[k].pc || '').match(/<title>([^<]*)<\/title>/) || [])[1] || '勤怠・給与計算';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '日付ごとに集計': { r: 'hidukegotonishuukei', segs: ['日付', 'ごとに', '集計'] },
    '分単位で切り捨て': { r: 'funtanidekirisute', segs: ['分単位で', '切り捨て'] },
    '月': { r: 'tsuki', segs: ['月'] },
    '時間超（年': { r: 'jikanchou(nen', segs: ['時間超', '（', '年'] },
    '回目）': { r: 'kaime)', segs: ['回目', '）'] },
    '時間（': { r: 'jikan(', segs: ['時間', '（'] },
    '時間未満）': { r: 'jikanmiman)', segs: ['時間', '未満', '）'] },
    'か月平均': { r: 'kagetsuheikin', segs: ['か月', '平均'] },
    '時間以内）': { r: 'jikanninai)', segs: ['時間', '以内', '）'] },
    '日をまたぐ勤務も、始業時刻の日の': [{ r: 'hiwomatagukinmumo,', segs: ['日を', 'またぐ', '勤務も、'] }, { r: 'shigyoujikokunohino', segs: ['始業', '時刻の', '日の'] }],
    '日': { r: 'hi', segs: ['日'] },
    '日をまたぐ夜勤は始業日の': [{ r: 'hiwomatagu', segs: ['日を', 'またぐ'] }, { r: 'yakinhashigyoubino', segs: ['夜勤は', '始業日の'] }],
    '日（急変対応で': { r: 'hi(kyuuhentaioude', segs: ['日', '（', '急変', '対応で'] },
    'まで）': { r: 'made)', segs: ['まで', '）'] },
  };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const RS = (els, pad = 2) => () => {
    const list = (typeof els === 'function' ? els() : els).filter(Boolean);
    if (!list.length) return null;
    const rs = list.map((e) => screenRect(e));
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top)), r2 = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
    return { left: l - pad, top: t - pad, width: r2 - l + pad * 2, height: b - t + pad * 2 };
  };
  const linesRect = (a, b, w = 1100) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re) => [...document.querySelectorAll('#vsTerm > div')].filter((x) => re.test(x.textContent));
  const termRect = (reA, reB, w = 820) => () => {
    const a = termRows(reA).pop(), b = reB ? termRows(reB).pop() : a;
    if (!a || !b) return null;
    const r1 = screenRect(a), r2 = screenRect(b);
    return { left: r1.left - 4, top: r1.top, width: w, height: r2.bottom - r1.top };
  };
  const openAt = async (path, o) => { if (Code.files[path]) Code.files[path].lastLeft = 0; await Code.openFile(path, o); };
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  async function flash(rect, label, ms = 2400, ok = true) { (ok ? Issue.ok : Issue.show).call(Issue, rect, label); await wait(ms); Issue.hide(); }
  /** a command typed in the terminal and its real output (js/run-log.js) */
  async function run(log, o = {}) {
    const out = [o.pause != null ? o.pause : 500, ...log.lines];
    if (o.hold) out.splice(o.hold[0] + 1, 0, o.hold[1]);
    await Term.run(o.cmd || log.cmd, out, { kps: o.kps || 18, gap: o.gap || 28, noPrompt: o.noPrompt });
  }
  /** typed after line `after` (Enter + the editor's indent), as the stage-0 text has it */
  async function typeAfter(path, after, i, kps = 15) {
    const ln = lineOf(Code.text(path), after);
    await Code.reveal(ln + 8, 500);
    await Code.newLineAfter(ln, { clickCol: 6 });
    const lines = P.typed(i).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(lines, JA, { after: Code.files[path].lines[ln] }), { kps });
  }

  /* ------------------------------------------------------- the dev server's log (npm run dev) */
  const DEV = LOG.dev;
  const devQueue = [];
  function devLog(re) {
    while (devQueue.length) {
      const l = devQueue.shift();
      Term.lines.push(l);
      if (re.test(l.replace(/<[^>]+>/g, ''))) break;
    }
    Term.render(null);
  }

  /* ------------------------------------------------------------ the app in Chrome */
  const q = (sel) => Store.doc && Store.doc.querySelector(sel);
  const qa = (sel) => (Store.doc ? [...Store.doc.querySelectorAll(sel)] : []);
  async function appPage(key, path, o = {}) {
    Browser.nav('app', { title: TITLE(key), url: HOST + path, page: 'store', fav: 'dev' });
    Browser.loading('app', true);
    await Store.load(key);
    await wait(o.ms || 320);
    Browser.loading('app', false);
    if (o.log) devLog(o.log);
    await wait(o.after != null ? o.after : 400);
  }
  const staffRow = (id) => q(`tr[data-staff="${id}"]`);
  const dayRow = (d) => q(`tr[data-date="${d}"]`);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the punch data */
  scene('data', async () => {
    Caption.step(1);
    Caption.set('自主開発：介護事業所（特養）の勤怠・給与計算 — 打刻はタイムレコーダー、集計は Excel の手作業');
    const req = Code.text('docs/requirements.md');
    await hover(Code.lineEl(lineOf(req, '特別養護老人ホーム')), 1700, { ax: 0.35 });
    await hover(Code.lineEl(lineOf(req, '夜勤は日をまたぐ')), 1500, { ax: 0.3 });
    await hover(Code.lineEl(lineOf(req, '休憩：労働時間が')), 1500, { ax: 0.3 });
    const w0 = lineOf(req, '## 労働時間');
    Caption.set('労働基準法：休憩（6 時間超 45 分・8 時間超 60 分）・時間外（1 日 8 時間・週 40 時間）・深夜・法定休日');
    await flash(linesRect(w0 + 2, w0 + 8, 1000), '打刻どおり 1 分単位・日をまたぐ勤務は始業日の 1 日', 3400);
    const p0 = lineOf(req, '## 割増賃金');
    Caption.set('割増賃金：時間外 25%・月 60 時間超 50%・深夜 25%・法定休日 35%、丸めてよいのは月の合計だけ');
    await flash(linesRect(p0 + 2, p0 + 3, 1000), '端数は月の合計を 30 分単位で', 3000);
    const a0 = lineOf(req, '## 36 協定');
    Caption.set('36 協定（特別条項つき）：原則は月 45 時間・年 360 時間、特別条項でも 100 時間未満・平均 80 時間・年 720 時間');
    await flash(linesRect(a0, a0 + 3, 1000), '36 協定の上限', 3000);
    await hover(Code.lineEl(lineOf(req, '月の集計を CSV')), 1800, { ax: 0.3 });
    const x0 = lineOf(req, '## 対象外');
    await Code.reveal(x0 + 4, 400);
    Caption.set('今回は作らないもの：1 か月単位の変形労働時間制（シフトは 1 日 8 時間・週 40 時間の範囲で組む）');
    await flash(linesRect(x0 + 2, x0 + 3, 1000), '対象外として書いておく', 3000);
    // the tables, the data
    Caption.set('PostgreSQL のテーブル：職員・シフト表（法休 = 法定休日）・打刻・締めた月の実績');
    await openAt('db/schema.sql', { top: 0 });
    const sql = Code.text('db/schema.sql');
    const s0 = lineOf(sql, 'CREATE TABLE schedules');
    await flash(linesRect(s0 - 1, s0 + 4, 1000), 'シフト表：法定休日は週に 1 日（日曜始まり）', 2800);
    const pn = lineOf(sql, 'CREATE TABLE punches');
    await flash(linesRect(pn - 1, pn + 5, 1000), '打刻：出勤・休憩入・休憩戻・退勤', 2600);
    Caption.set('開発用のデータ（scripts/seed.ts・すべて架空）：いつもと違う勤務と、4〜9 月の実績も入れておく');
    await openAt('scripts/seed.ts', { top: 30 });
    const sd = Code.text('scripts/seed.ts');
    const ex = lineOf(sd, 'const EXTRA');
    await flash(linesRect(ex, ex + 5, 1250), '急変対応で明けの 9:30 まで・法定休日の呼び出し・休憩 30 分の日', 3400);
    const ps = lineOf(sd, 'const PAST');
    await flash(linesRect(ps, ps + 9, 1000), '締めた月（4〜9 月）の時間外と法定休日（36 協定の判定用）', 3000);
    Caption.set('データを作り直す：職員 8 人・シフト表・打刻（9/27〜11/1）・4〜9 月の実績（PGlite：WebAssembly の PostgreSQL）');
    await Code.panel(true);
    await run(LOG.dbReset, { pause: 300, hold: [4, 2600] });
    mark('db');
    await wait(1200);
    Caption.set('K001 の 10/13 の夜勤：急変対応で、明けの朝 9:36 まで残っていた');
    await Code.panel(true, { tall: true });
    await run(LOG.sqlNight, { kps: 26, pause: 700 });
    await wait(500);
    Issue.show(termRect(/10\/13 21:56/, /10\/14 09:36/, 300), '22 時前に出勤 → 翌朝 9:36 に退勤');
    await wait(3400);
    Issue.hide();
  });

  /* 2 — work time, breaks, overtime, late night, statutory holidays */
  scene('worktime', async () => {
    Caption.step(2);
    W11.skipTo('19:44');
    Caption.set('テストから（test/worktime.test.ts）：休憩の境目・深夜・1 日 8 時間・週 40 時間・法定休日・月の端数');
    await Code.panel(false);
    await openAt(T_WORK, { top: 0 });
    const tw = Code.text(T_WORK);
    const b0 = lineOf(tw, "test('休憩");
    await flash(linesRect(b0, b0 + 2, 1000), '6 時間ちょうどは 0 分・6 時間超は 45 分・8 時間超は 60 分', 3000);
    const k0 = lineOf(tw, "test('1 週 40 時間");
    await Code.reveal(k0 + 12, 500);
    await flash(linesRect(k0, k0 + 3, 1100), '月〜土の 6 日目は、全部が時間外', 2600);
    await flash(linesRect(k0 + 5, k0 + 9, 1100), '法定休日の 8 時間は休日労働（時間外にしない）', 2600);
    const r0 = lineOf(tw, "test('時間外は日ごとに丸めない");
    await Code.reveal(r0 + 5, 400);
    await flash(linesRect(r0, r0 + 4, 1100), '14 分 × 3 日 = 42 分 → 月の合計で 1 時間', 3000);
    // the core: minute by minute
    Caption.set('src/worktime.ts：打刻の勤務を 1 分ずつたどって、休憩・深夜・法定休日・時間外（日 / 週）に分ける');
    await openAt(WORK, { top: 0 });
    const w = Code.text(WORK);
    const rb = lineOf(w, 'export function requiredBreak');
    await flash(linesRect(rb - 1, rb + 2, 1000), '休憩の下限（労基法 34 条）', 2400);
    await typeAfter(WORK, 'const breaks = s.breaks.map', 0, 14);
    const lp = lineOf(Code.text(WORK), 'for (let m = toMin(s.start)');
    await flash(linesRect(lp + 6, lp + 11, 1100), '深夜 → 法定休日（暦日）→ 1 日 8 時間・週 40 時間', 3000);
    await flash(linesRect(lp + 10, lp + 11, 1250), 'その日の法定内が 8 時間を超えた分・週の法定内が 40 時間に達したあとの分', 3000);
    Caption.set('1 か月の集計：出勤日数・労働時間・時間外・深夜・法定休日');
    await typeAfter(WORK, 'const holiday = sum(days.map', 2, 15);
    await Code.save();
    check(WORK, at(0, WORK), 'worktime typed');
    mark('worktime-typed');
    await Code.panel(true, { tall: true });
    await run(LOG.worktime0, { pause: 900, gap: 16 });
    mark('worktime-fail');
    Caption.issue('時間外の丸め', '日ごとに 15 分単位で切り捨て、14 分 × 3 日が 0 に — 丸めてよいのは月の合計だけ');
    Issue.show(termRect(/actual: 0,/, /expected: 60,/, 300), '0 分（42 分が消えた）');
    await wait(3600);
    Issue.hide();
    // the fix
    await Code.panel(false);
    await openAt(WORK);
    const f0 = lineOf(Code.text(WORK), 'Math.floor(d.overtime / 15) * 15');
    await Code.reveal(f0, 500);
    Issue.show(linesRect(f0, f0, 1100), '日ごとの切り捨ては賃金の未払いになる');
    await wait(2600);
    Issue.hide();
    Caption.set('基発 150 号：1 か月の時間外・休日・深夜の合計だけ、30 分未満切り捨て・30 分以上切り上げ（round30）');
    await Code.overwrite('sum(days.map((d) => Math.floor(d.overtime / 15) * 15)), // 15 分単位で切り捨て', 'round30(overtime),', { kps: 16 });
    await Code.save();
    check(WORK, at(1, WORK), 'worktime fix 1');
    const r30 = lineOf(Code.text(WORK), 'export const round30');
    await flash(linesRect(r30 - 1, r30, 1250), '月の合計の端数処理', 2400);
    await Code.panel(true, { tall: true });
    await run(LOG.worktime1, { pause: 800, gap: 30 });
    mark('worktime-ok');
    Caption.fixed('時間外は 1 分単位のまま集計し、月の合計だけ 30 分単位で — テスト 7 件成功');
    Issue.ok(termRect(/ℹ pass 7/, null, 300), 'テスト 7 件成功');
    await wait(2800);
    Issue.hide();
    await Code.panel(false);
    const nt = lineOf(Code.text(WORK), 'export function isNight');
    await Code.reveal(nt, 400);
    await flash(linesRect(nt - 1, nt + 3, 1000), '深夜 22:00〜5:00（日をまたいでも同じ式）', 2800);
  });

  /* 3 — the 36 agreement */
  scene('agreement', async () => {
    Caption.step(3);
    W11.skipTo('20:21');
    Caption.set('36 協定のチェック（src/agreement36.ts）：上限は協定の対象期間（2026/4/1〜2027/3/31）ごとに');
    await Code.panel(false);
    await openAt(A36, { top: 0 });
    const l0 = lineOf(Code.text(A36), 'export const LIMIT');
    await flash(linesRect(l0, l0 + 7, 1000), '原則 45 / 360・特別条項 100 未満 / 平均 80 以内 / 720・年 6 か月', 3400);
    Caption.set('月 45 時間を超えた回数・時間外 + 休日の月 100 時間・2〜6 か月平均 80 時間を判定する');
    await typeAfter(A36, 'const out: Check[] = [];', 1, 14);
    await Code.save();
    check(A36, at(0, A36), 'agreement typed');
    mark('agreement-typed');
    await openAt(T_A36, { top: 0 });
    const t100 = lineOf(Code.text(T_A36), "test('時間外 + 休日は月 100 時間未満");
    await flash(linesRect(t100, t100 + 3, 1100), '時間外 40 + 休日 60 = ちょうど 100 時間', 2800);
    await flash(linesRect(t100 + 5, t100 + 8, 1100), '80 時間ちょうどは可・80.5 時間は上限超え', 2800);
    await Code.panel(true, { tall: true });
    await run(LOG.agreement1, { pause: 900, gap: 16 });
    mark('agreement-fail');
    Caption.issue('上限の境目', '「100 時間未満」なので 100 時間ちょうども上限超え — 「100 時間を超えたら」で判定していた');
    Issue.show(termRect(/actual: \[\],/, /expected: \[/, 420), '100 時間ちょうどが通っている');
    await wait(3600);
    Issue.hide();
    await Code.panel(false);
    await openAt(A36);
    const c0 = lineOf(Code.text(A36), 'total(cur) > LIMIT.monthTotal');
    await Code.reveal(c0, 500);
    await Code.overwrite('total(cur) > LIMIT', '>=', { offset: 11, len: 1, kps: 10 });
    await Code.save();
    check(A36, at(2, A36), 'agreement fix');
    Issue.ok(linesRect(c0, c0, 1100), '100 時間以上は上限超え（平均は 80 時間「以内」なので > のまま）');
    await wait(2800);
    Issue.hide();
    await Code.panel(true, { tall: true });
    await run(LOG.agreement2, { pause: 800, gap: 30 });
    mark('agreement-ok');
    Caption.fixed('月 100 時間未満・2〜6 か月平均 80 時間以内・年 720 時間 — 境目どおり、テスト 4 件成功');
    Issue.ok(termRect(/ℹ pass 4/, null, 300), 'テスト 4 件成功');
    await wait(2600);
    Issue.hide();
    await Code.panel(false);
    const tm = lineOf(Code.text(A36), 'const times = records.filter');
    await Code.reveal(tm + 6, 400);
    Caption.set('45 時間を超えた月は数えておき、7 回目からは上限超え。平均は直近 2〜6 か月のそれぞれで');
    await flash(linesRect(tm, tm + 1, 1250), '月 45 時間超の回数（年 6 回まで）', 2800);
    await flash(linesRect(tm + 3, tm + 6, 1250), '2・3・4・5・6 か月平均', 2800);
  });

  /* 4 — the monthly screen, one staff member's month (the night shift split in two days) */
  scene('screens', async () => {
    Caption.step(4);
    W11.skipTo('20:58');
    Caption.set('画面（src/report.ts）：週 40 時間を数えるため、月初めの週は前月の 9/27（日）からの勤務も読む');
    await Code.panel(false);
    await openAt('src/report.ts', { top: 0 });
    const rp = lineOf(Code.text('src/report.ts'), 'export async function monthReport');
    await Code.reveal(rp + 14, 500);
    await flash(linesRect(rp + 3, rp + 7, 1250), '9/27〜・打刻 → 勤務 → classify → 36 協定', 3000);
    Caption.set('npm run dev：2026 年 10 月の勤怠（締めた月）を確認');
    await Code.panel(true);
    devQueue.push(...DEV.start);
    await Term.run(DEV.cmd, [], { kps: 16, noPrompt: true });
    devLog(/http:\/\/localhost:8080/);
    await wait(1200);
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST + MONTH);
    await appPage('month-bug', MONTH, { log: /GET \/favicon/ });
    mark('month-bug');
    Caption.set('職員 8 人の 10 月：36 協定の上限超え 1 人・注意 1 人・休憩不足 1 日');
    await flash(RS(() => qa('.card.over, .card.warn'), 4), '上限超え・注意・休憩不足', 2600);
    await hover(staffRow('K007') && staffRow('K007').querySelector('.checks'), 1800);
    await hover(staffRow('K002') && staffRow('K002').querySelector('.checks'), 1600);
    await hover(staffRow('K006') && staffRow('K006').querySelector('.checks'), 1400);
    Caption.issue('出勤日数', 'K001 の出勤日数が 27 日？ シフト表では 23 日（夜勤 4 回を含む）');
    Issue.show(R(staffRow('K001') && staffRow('K001').querySelectorAll('td')[3], 4), '27 日');
    await wait(3000);
    Issue.hide();
    await click(q('a[href="/attendance/K001?month=2026-10"]'));
    await appPage('k001-bug', '/attendance/K001?month=2026-10', { log: /GET \/attendance\/K001/ });
    mark('k001-bug');
    const sp = RS(() => [dayRow('2026-10-13'), dayRow('2026-10-14')], 2);
    await Store.scroll(Math.max(0, Store.yOf(dayRow('2026-10-13'), 380)), 900);
    Caption.issue('日をまたぐ夜勤', '10/13 の夜勤が 13 日と 14 日（明け）に分かれ、時間外 2:40 が 0:36 に — 日付ごとに集計していた');
    Issue.show(sp, '1 回の夜勤が 2 日に');
    await wait(3800);
    Issue.hide();
    // the fix
    await Win.switchTo('code');
    await openAt(WORK);
    const d0 = lineOf(Code.text(WORK), 'const date = dateAt(m);');
    await Code.reveal(d0, 500);
    Caption.set('通達：2 暦日にわたる勤務は、始業時刻の日の 1 日の労働 — 分の日付ではなく勤務の日付で');
    Issue.show(linesRect(d0, d0, 1000), '分ごとの暦日で日を分けていた');
    await wait(2600);
    Issue.hide();
    await Code.overwrite('dateAt(m); // 日付ごとに集計', K.codeScript(['s.date; // 日をまたぐ勤務も、始業時刻の日の 1 日'], JA), { kps: 16 });
    await Code.save();
    check(WORK, at(3, WORK), 'worktime fix 3');
    // node --watch restarts the server (it clears the terminal first)
    await wait(500);
    devQueue.length = 0;
    devQueue.push(...DEV.restart[0]);
    Term.lines = [];
    devLog(/http:\/\/localhost:8080/);
    await wait(1400);
    Caption.set('テストを追加：22:00〜翌 9:30 の夜勤は 10/13 の 1 日・労働 10:30・時間外 2:30・深夜 6:00');
    await openAt(T_WORK);
    const last = Code.files[T_WORK].lines.length - 1;
    await Code.reveal(last, 500);
    await Code.clickAt(last, 0);
    const test = at(3, T_WORK).slice(at(2, T_WORK).length).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(['', ...test.slice(1), ''], JA), { kps: 18 });
    await Code.save();
    check(T_WORK, at(3, T_WORK), 'worktime test');
    // again in the browser
    await Win.switchTo('browser');
    await Browser.reload(async () => { await Store.load('k001'); devLog(/GET \/attendance\/K001/); }, { key: 'F5' });
    await Store.scroll(Math.max(0, Store.yOf(dayRow('2026-10-13'), 380)), 10);
    mark('k001-ok');
    Caption.fixed('10/13 の夜勤は 1 日：21:56〜翌 9:36・労働 10:40・時間外 2:40・深夜 6:00、10/14 は明け');
    Issue.ok(R(dayRow('2026-10-13'), 3), '始業日の 1 日');
    await wait(3400);
    Issue.hide();
    await Store.scroll(0, 900);
    await flash(R(q('.cards'), 4), '出勤日数 23 日・時間外 7:00（実 6:44）', 2600);
    await hover(q('table.months'), 1800, { ax: 0.4 });
    await Store.scroll(Math.max(0, Store.yOf(dayRow('2026-10-20'), 300)), 1100);
    await hover(dayRow('2026-10-20'), 1400, { ax: 0.3 });
    await hover(dayRow('2026-10-27'), 1400, { ax: 0.3 });
    await Store.scroll(0, 900);
    // the whole month again, the one over the limit
    await click(q('.crumbs a'));
    await appPage('month', MONTH, { log: /GET \/attendance \d/ });
    mark('month');
    Caption.set('K004：10/20 の法定休日に呼び出しの 8 時間は休日労働（35%）・夜勤 5 回で深夜 30 時間');
    await hover(staffRow('K004'), 2600, { ax: 0.5 });
    Caption.set('K006（パート）：10/21 は 9:00〜16:30 で労働 7 時間なのに休憩 30 分 — 6 時間を超えたら 45 分');
    await click(q('a[href="/attendance/K006?month=2026-10"]'));
    await appPage('k006', '/attendance/K006?month=2026-10', { log: /GET \/attendance\/K006/ });
    await Store.scroll(Math.max(0, Store.yOf(dayRow('2026-10-21'), 380)), 900);
    await flash(R(dayRow('2026-10-21'), 3), '休憩不足（労基法 34 条）', 3400, false);
    await click(q('.crumbs a'));
    await appPage('month-3', MONTH, { log: /GET \/attendance \d/ });
    Caption.set('K007：時間外 74 時間（うち 60 時間超 14 時間）＋ 法定休日 8 時間 — 2 か月平均が 80 時間を超える');
    await flash(R(staffRow('K007'), 2), '上限超え', 2400, false);
    await click(q('a[href="/attendance/K007?month=2026-10"]'));
    await appPage('k007', '/attendance/K007?month=2026-10', { log: /GET \/attendance\/K007/ });
    mark('k007');
    await flash(R(q('table.months'), 4), '9 月 85:30・10 月 82:15 → 2 か月平均 83.9 時間', 3600, false);
    await flash(R(q('.cards'), 4), '時間外 74:00（実 74:11）・法定休日 8:00（実 8:04）', 2800);
    Caption.set('特別条項でも違反になる手前で止めるための画面：次の月のシフトを組み直す判断に使う');
    await hover(q('.head .actions'), 2000);
  });

  /* 5 — premium pay and the CSV for the payroll software */
  scene('csv', async () => {
    Caption.step(5);
    W11.skipTo('21:39');
    Caption.set('割増賃金（src/payroll.ts）：時間外 1.25・60 時間超 1.5・深夜 0.25 加算・休日 1.35 — 月の合計（丸めた時間）から');
    await Win.switchTo('code');
    await Code.panel(false);
    await openAt('src/payroll.ts', { top: 0 });
    const pv = Code.text('src/payroll.ts');
    const rt = lineOf(pv, 'export const RATE');
    await flash(linesRect(rt - 1, rt + 1, 1250), '割増率（労基法 37 条）', 2600);
    const pp = lineOf(pv, 'export function premiumPay');
    await flash(linesRect(pp, pp + 9, 1100), '60 時間までと超えた分・円未満は四捨五入', 3000);
    const cv = lineOf(pv, 'export function payrollCsv');
    await flash(linesRect(cv - 1, cv + 7, 1250), 'UTF-8（BOM 付き）・CRLF・時間は h:mm', 2800);
    await openAt('test/payroll.test.ts', { top: 0 });
    const pt = lineOf(Code.text('test/payroll.test.ts'), "test('割増賃金");
    await flash(linesRect(pt, pt + 3, 1250), '72 時間 = 60 × 1.25 + 12 × 1.5・深夜 6 時間・休日 8 時間', 3000);
    await flash(linesRect(pt + 5, pt + 7, 1250), '784.375 円 → 784 円', 2400);
    await Win.switchTo('browser');
    await click(q('.crumbs a'));
    await appPage('month-2', MONTH, { log: /GET \/attendance \d/ });
    Caption.set('給与ソフト用 CSV をダウンロード（職員ごとの時間と手当）');
    await click(q('a.btn[href^="/payroll.csv"]'));
    devLog(/GET \/payroll\.csv/);
    await Browser.download(CSV, '1 KB', { hold: 1800 });
    mark('csv-download');
    // the downloaded CSV in VS Code (the names blurred)
    await Win.switchTo('code');
    await Keycap.show(['Ctrl', 'O'], 600);
    const text = LOG.csv.text.replace(/^﻿/, '').replace(/\r\n$/, '').replace(/\r\n/g, '\n');
    Code.addFile(CSV, text, { silent: true });
    Object.assign(Code.files[CSV], { crlf: true, enc: 'UTF-8 with BOM' });
    document.body.classList.add('csv-blur');
    Code.show(CSV, { top: 0 });
    await wait(900);
    mark('csv');
    Caption.set('取り込み用 CSV：対象月・職員番号・氏名・出勤日数・労働時間・時間外（60 時間まで / 超）・深夜・法定休日・各手当');
    await flash(linesRect(0, 0, 1700), '見出し', 2200);
    const k7 = lineOf(text, ',K007,');
    await flash(linesRect(k7, k7, 1700), 'K007：60:00 × 1.25 + 14:00 × 1.5 → 時間外手当 177,600 円・休日手当 19,980 円', 4200);
    const k4 = lineOf(text, ',K004,');
    await flash(linesRect(k4, k4, 1700), 'K004：夜勤の深夜 30:00 → 深夜手当 12,150 円', 3000);
    const k5 = lineOf(text, ',K005,');
    await flash(linesRect(k5, k5 + 1, 1700), 'パートの 2 人：時間外・深夜・休日なし（基本給は給与ソフトで時給 × 労働時間）', 3000);
    const k2 = lineOf(text, ',K002,');
    await flash(linesRect(k2, k2, 1700), 'K002：時間外 48:00（実 47:57）→ 時間外手当 106,800 円', 3000);
    await flash(RS(() => [$('#vsEnc'), $('#vsEol')], 4), '給与ソフトの取り込み形式：UTF-8（BOM 付き）・CRLF', 2800);
  });

  /* 6 — type check, all the tests, commit */
  scene('finish', async () => {
    Caption.step(6);
    W11.skipTo('22:04');
    Caption.set('仕上げ：開発サーバーを止めて、型チェックとテストをまとめて実行');
    document.body.classList.remove('csv-blur');
    await openAt(WORK);
    await Code.panel(true, { tall: true });
    await wait(900);
    await Keycap.show(['Ctrl', 'C'], 700);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await run(LOG.typecheck, { pause: 2000 });
    Issue.ok(termRect(/> tsc --noEmit/, null, 360), '型エラーなし（tsc 6・strict）');
    await wait(1800);
    Issue.hide();
    await run(LOG.testAll, { pause: 1400, gap: 22, kps: 20 });
    mark('tests');
    Caption.set('テスト 15 件すべて成功・カバレッジ：計算の 3 ファイルは行 100%');
    Issue.ok(termRect(/ℹ start of coverage report/, /ℹ end of coverage report/, 780), 'カバレッジ');
    await wait(3400);
    Issue.hide();
    Caption.set('テストがないのは time.ts の addMonths（14〜15 行）だけ — 月の切り替えは画面で確認済み');
    Issue.show(termRect(/^ℹ\s+time\.ts\s+\|/, null, 780), '14-15 行');
    await wait(3000);
    Issue.hide();
    await run(LOG.status, { pause: 300, kps: 18 });
    Issue.ok(termRect(/src\/agreement36\.ts/, /test\/worktime\.test\.ts/, 300), '3 ファイル');
    await wait(2200);
    Issue.hide();
    await Term.run('git add -A', [], { kps: 18 });
    await run(LOG.commit, { pause: 500, kps: 22 });
    Code.clearStatus();
    Issue.ok(termRect(/^\[main /, /files changed/, 620), 'コミット');
    await wait(2200);
    Issue.hide();
    await run(LOG.gitLog, { pause: 300, kps: 18 });
    await wait(1600);
    Caption.allDone();
    Caption.set('介護事業所の勤怠・給与計算：1 分単位の労働時間・日をまたぐ夜勤・割増賃金・36 協定の上限チェック・給与ソフト用 CSV');
    await wait(10000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['data', 'dir', 0], ['db', 'dir', 1], ['db/schema.sql'], ['docs', 'dir', 1], ['docs/requirements.md'], ['node_modules', 'dir', 0],
    ['scripts', 'dir', 0], ['scripts/seed.ts'], ['scripts/sql.ts'],
    ['src', 'dir', 1], ['src/agreement36.ts'], ['src/clock.ts'], ['src/db.ts'], ['src/payroll.ts'], ['src/report.ts'], ['src/server.ts'], ['src/shifts.ts'], ['src/time.ts'], ['src/types.ts'], ['src/views.ts'], ['src/worktime.ts'],
    ['test', 'dir', 1], ['test/agreement36.test.ts'], ['test/payroll.test.ts'], ['test/worktime.test.ts'],
    ['.gitignore'], ['package.json'], ['README.md'], ['tsconfig.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: ['month-bug', 'k001-bug', 'k001', 'month', 'k007', 'month-2'],
    fontText: JSON.stringify(JA) + P.FILES['docs/requirements.md'] + '勤怠・給与計算',
    async prepare() {
      Code.init(P.files(0, true), TREE);
      Code.show('docs/requirements.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
