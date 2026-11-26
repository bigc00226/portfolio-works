/*
 * Timeline: 設備モニタリング（工場設備の IoT・自主開発）— Node.js 22 running TypeScript as is, an MQTT broker in JavaScript
 * (aedes), PostgreSQL (PGlite), WebSocket (ws).
 * The rules, the topics and the sensor simulator → receiving over MQTT, saving in batches, the detector (an
 * exponentially weighted z-score) → a replay of two hours: alerts on and off every 20 seconds (no hysteresis) → the
 * control-room dashboard: a bearing heating slowly is never caught (the average climbs with it); the machine page's
 * chart of 1-minute averages hides a 2-second spike → type check, tests, commit.
 * Everything on screen is the real project, run for real (tools/snapshots/sys-iot-monitor/capture.js): the code at each
 * stage (js/project-src.js), the terminal output (js/run-log.js), the app's pages as Chrome showed them while the
 * simulator ran (js/site-snapshot.js). The sensors are a simulator: the factory, the machines and every value are made up.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, S = window.SITE_SNAPSHOT, W11 = window.Win11, M = window.Mobile;
  const P = window.PROJECT_SRC, LOG = window.RUN_LOG;
  const { $, wait, Caption, Issue, Keycap, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Browser, Store, Term } = K;
  const { TermTabs } = M;
  const HOST = 'localhost:4630';
  const ROOT = window.VIDEO.project.path;
  const INGEST = 'src/ingest.ts', DETECT = 'src/detect.ts', VIEWS = 'src/views.ts', SERVER = 'src/server.ts', STORE = 'src/store.ts', T_DETECT = 'test/detect.test.ts';
  const at = (stage, file) => P.files(stage)[file];
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));
  const TITLE = (k) => ((S.pages[k] && S.pages[k].pc || '').match(/<title>([^<]*)<\/title>/) || [])[1] || '設備モニタリング';
  const plain = (l) => l.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '平均から標準偏差いくつぶん離れたか': { r: 'heikinkarahyoujunhensaikutsubunhanaretaka', segs: ['平均から', '標準偏差', 'いくつぶん', '離れたか'] },
    '外れ値では平均もばらつきも更新しない': { r: 'hazurechidehaheikinmobaratsukimokoushinshinai', segs: ['外れ値では', '平均も', 'ばらつきも', '更新しない'] },
    '復旧：': { r: 'fukkyuu:', segs: ['復旧', '：'] },
    'が': { r: 'ga', segs: ['が'] },
    'より小さい状態が': { r: 'yorichiisaijoutaiga', segs: ['より', '小さい', '状態が'] },
    '秒つづいたら（ヒステリシス）': { r: 'byoutsuduitara(hisuterishisu)', segs: ['秒', 'つづいたら', '（', 'ヒステリシス', '）'] },
    '復旧のあと、同じセンサーで次の警報を出さない時間': { r: 'fukkyuunoato,onajisensa-detsuginokeihouwodasanaijikan', segs: ['復旧のあと、', '同じ', 'センサーで', '次の', '警報を', '出さない', '時間'] },
    'ゆっくりした変化：学び終えたときの平均（正常時の基準）から、これだけ離れたら警報': [{ r: 'yukkurishitahenka:', segs: ['ゆっくりした', '変化', '：'] }, { r: 'manabioetatokinoheikin(seijoujinokijun)kara,', segs: ['学び終えた', 'ときの', '平均', '（', '正常時の', '基準', '）', 'から、'] }, { r: 'koredakehanaretarakeihou', segs: ['これだけ', '離れたら', '警報'] }],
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
  const termRect = (reA, reB, w = 820, first = false) => () => {
    const as = termRows(reA), a = first ? as[0] : as.pop(), b = reB ? termRows(reB).pop() : a;
    if (!a || !b) return null;
    const r1 = screenRect(a), r2 = screenRect(b);
    return { left: r1.left - 4, top: r1.top, width: w, height: r2.bottom - r1.top };
  };
  const see = async (a, b) => { await Code.reveal(b, 300); await Code.reveal(a, 300); };
  const openAt = async (path, o) => { if (Code.files[path]) Code.files[path].lastLeft = 0; await Code.openFile(path, o); };
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  async function flash(rect, label, ms = 2400, ok = true) { (ok ? Issue.ok : Issue.show).call(Issue, rect, label); await wait(ms); Issue.hide(); }
  /** a command typed in the terminal on show and its real output (js/run-log.js) */
  async function run(log, o = {}) {
    const out = [o.pause != null ? o.pause : 500, ...(o.lines || log.lines)];
    await Term.run(o.cmd || log.cmd, out, { kps: o.kps || 18, gap: o.gap || 28, noPrompt: o.noPrompt });
  }
  /** typed after line `after` (Enter + the editor's indent), as the stage-0 text has it */
  async function typeAfter(path, after, i, kps = 12) {
    const ln = lineOf(Code.text(path), after);
    await Code.reveal(ln + 10, 500);
    await Code.newLineAfter(ln, { clickCol: 6 });
    const lines = P.typed(i).replace(/\n$/, '').split('\n');
    await Code.type(K.codeScript(lines, JA, { after: Code.files[path].lines[ln] }), { kps });
  }
  /** typed after the line containing `after` */
  async function typeLines(path, after, lines, kps = 13) {
    const ln = lineOf(Code.text(path), after);
    await Code.reveal(ln + 8, 400);
    await Code.newLineAfter(ln, { clickCol: 0 });
    await Code.type(K.codeScript(lines, JA, { after: Code.files[path].lines[ln] }), { kps });
  }
  /** a fix made off-camera (a cut): the file as it is at `stage`, saved */
  async function cutTo(path, stage) {
    if (Code.active !== path) await openAt(path);
    Code.setText(path, at(stage, path));
    await Code.save();
    check(path, at(stage, path), path + ' @' + stage);
  }

  /* ------------------------------------------------------- the dev server's log (npm run dev), the simulator's */
  const DEV = LOG.dev;
  const devQueue = [];
  /** the time a log line is about (its simulated hh:mm:ss), or null */
  const timeOf = (l) => { const m = plain(l).match(/^\[(?:警報|復旧|再生)\] (\d\d:\d\d:\d\d)/); return m ? m[1] : null; };
  /** moves the dev server's lines into its terminal, up to simulated time `hms` (null: up to the first line with a time);
   *  request lines (GET …) wait for the browser (devRequest) */
  async function devUntil(hms) {
    const out = [];
    while (devQueue.length) {
      const l = plain(devQueue[0]), t = timeOf(devQueue[0]);
      if (/^GET (?!\/favicon)/.test(l) || (hms === null ? t !== null : t !== null && t > hms)) break;
      out.push(devQueue.shift());
    }
    if (out.length) await TermTabs.out('dev', out);
  }
  /** the dev server's next request line(s) (GET …) */
  async function devRequest(re) {
    const out = [];
    while (devQueue.length) { const l = devQueue.shift(); out.push(l); if (re.test(plain(l))) break; }
    await TermTabs.out('dev', out);
  }

  /* ------------------------------------------------------------ the app in Chrome */
  const q = (sel) => Store.doc && Store.doc.querySelector(sel);
  const qa = (sel) => (Store.doc ? [...Store.doc.querySelectorAll(sel)] : []);
  async function appPage(key, path, o = {}) {
    Browser.nav('app', { title: TITLE(key), url: HOST + path, page: 'store', fav: 'dev' });
    Browser.loading('app', true);
    await Store.load(key);
    await wait(o.ms || 360);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 400);
  }
  /** the dashboard's own WebSocket update: the parts it rewrites (clock, receive count, machines, alerts), as the page had them */
  const parsed = {};
  function live(key) {
    const d = parsed[key] || (parsed[key] = new DOMParser().parseFromString(S.pages[key].pc, 'text/html'));
    for (const id of ['clock', 'stat', 'cards', 'alerts']) { const from = d.getElementById(id), to = Store.doc && Store.doc.getElementById(id); if (from && to) to.innerHTML = from.innerHTML; }
  }
  const card = (m) => q(`.card[data-m="${m}"]`);
  const row = (m, s) => q(`.card[data-m="${m}"] .row[data-s="${s}"]`);

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules, the topics, the simulator */
  scene('spec', async () => {
    Caption.step(1);
    Caption.set('自主開発：成形ライン 6 台に振動・温度・電流のセンサー — 1 秒ごとの値を MQTT で受けて、異常を見つける');
    const req = Code.text('docs/requirements.md');
    await hover(Code.lineEl(lineOf(req, '成形ライン 6 台')), 1700, { ax: 0.35 });
    await hover(Code.lineEl(lineOf(req, 'ベアリングの焼き付き')), 1700, { ax: 0.35 });
    const t0 = lineOf(req, '## 受け取るもの');
    Caption.set('トピックは plant/ライン/設備/センサー、本文は時刻と値の JSON — 形の違うものは捨てる');
    await flash(linesRect(t0 + 2, t0 + 4, 1150), 'トピック・本文・保存', 3200);
    const f0 = lineOf(req, '## 見つけたいこと');
    Caption.set('見つけたいこと：急な変化・ゆっくりした変化 — そして、警報を出しすぎない');
    await flash(linesRect(f0 + 2, f0 + 4, 1100), '急な変化・ゆっくりした変化・出しすぎない', 3400);
    const d0 = lineOf(req, '## 開発中の確かめ方');
    await Code.reveal(d0 + 3, 400);
    Caption.set('実機の代わりにシミュレーター：値は作りもの — 送る経路（MQTT・保存・異常検知・画面）は本物');
    await flash(linesRect(d0 + 2, d0 + 3, 1150), 'シミュレーター（作りものの値）', 3000);
    await openAt('src/machines.ts', { top: 0 });
    const ms = lineOf(Code.text('src/machines.ts'), 'export const MACHINES');
    await flash(linesRect(ms, ms + 7, 900), '設備 6 台（M01〜M06）', 2400);
    await openAt('src/types.ts', { top: 0 });
    const ty = lineOf(Code.text('src/types.ts'), 'export type Sensor');
    await flash(linesRect(ty - 1, ty + 3, 1100), '振動 mm/s・温度 ℃・電流 A', 2400);
    Caption.set('PostgreSQL：測定値は（設備・センサー・時刻）で 1 件 — MQTT の再送で同じ値が来ても重複しない');
    await openAt('db/schema.sql', { top: 0 });
    const sq = Code.text('db/schema.sql');
    const r0 = lineOf(sq, 'CREATE TABLE IF NOT EXISTS readings');
    await flash(linesRect(r0 - 1, r0 + 6, 1000), '測定値（主キー：設備・センサー・時刻）', 3000);
    Caption.set('シミュレーター（scripts/simulate.ts）：17:00〜19:00 を 120 倍速で再生。入れてある異常は 3 つ');
    await openAt('scripts/simulate.ts', { top: 0 });
    const sim = Code.text('scripts/simulate.ts');
    await flash(linesRect(0, 2, 1300), '値は作りもの・入れてある異常', 3200);
    const v0 = lineOf(sim, 'ベアリングの温度上昇（1 分');
    await Code.reveal(v0 + 8, 400);
    await flash(linesRect(v0, v0 + 2, 1300), 'M03 温度 1 分 0.16℃・M05 振動 2 秒・M06 電流 20 秒ごと', 3600);
    const p0 = lineOf(sim, 'client.publish(`plant/');
    await flash(linesRect(p0, p0, 1250), 'plant/seikei/M03/temp へ {"ts", "v"}', 2600);
    const pc = lineOf(sim, 'const wait = t0 + (t - FROM) / SPEED');
    await flash(linesRect(pc, pc + 1, 1100), '再生の速さ：1 秒ぶんを 1/120 秒ごとに', 2400);
  });

  /* 2 — receiving, saving, the detector */
  scene('ingest', async () => {
    Caption.step(2);
    W11.skipTo('19:44');
    Caption.set('src/server.ts：MQTT ブローカー（aedes）を同じプロセスで動かし、届いた値を 保存・画面・異常検知 へ');
    await openAt(SERVER, { top: 0 });
    const sv = Code.text(SERVER);
    const b0 = lineOf(sv, 'const broker = await Aedes.createBroker()');
    await Code.reveal(b0 + 18, 400);
    await see(b0, b0 + 1);
    await flash(linesRect(b0, b0 + 1, 1100), 'MQTT ブローカー（JavaScript だけで動く）', 2600);
    const s0 = lineOf(sv, 'if (packet.topic === \'plant/_sim/start\')');
    await see(s0, s0 + 9);
    await flash(linesRect(s0, s0 + 9, 1150), 'シミュレーターの再生の始まり：その時間帯をまっさらに', 2800);
    Caption.set('届いた値：測定値に直して → まとめて保存 → 画面用の最新値 → 異常検知（警報はログ・DB・画面へ）');
    const ln = lineOf(sv, 'console.log(`[再生]') + 2;
    await Code.reveal(ln + 8, 400);
    await Code.newLineAfter(ln, { clickCol: 2 });
    await Code.type(K.codeScript(P.typed(2).replace(/\n$/, '').split('\n'), JA, { after: Code.files[SERVER].lines[ln] }), { kps: 11 });
    await Code.save();
    check(SERVER, at(0, SERVER), 'server typed');
    mark('server-typed');
    const tc = lineOf(Code.text(SERVER), 'createTcpServer((socket)');
    await flash(linesRect(tc, tc, 1250), 'TCP 4631 番で待ち受け', 2400);
    Caption.set('src/ingest.ts：トピックを正規表現で分けて、本文の JSON を読む — 形の違うものは null');
    await openAt(INGEST, { top: 0 });
    await typeAfter(INGEST, 'export function parse', 0, 11);
    await Code.save();
    check(INGEST, at(0, INGEST), 'ingest typed');
    mark('ingest-typed');
    Caption.set('src/store.ts：1 秒に 2,000 件を超えるので、250 ms ぶんをまとめて 1 回の INSERT に（同じ値は無視）');
    await openAt(STORE, { top: 0 });
    const qp = lineOf(Code.text(STORE), 'queue.push(r);') + 1;
    await Code.reveal(qp + 10, 400);
    await Code.newLineAfter(qp, { clickCol: 1 });
    await Code.type(K.codeScript(P.typed(3).replace(/\n$/, '').split('\n'), JA, { after: Code.files[STORE].lines[qp] }), { kps: 13 });
    await Code.save();
    check(STORE, at(0, STORE), 'store typed');
    mark('store-typed');
    const sr = lineOf(Code.text(STORE), 'export async function series');
    await Code.reveal(sr + 12, 400);
    await flash(linesRect(sr + 1, sr + 4, 1250), 'グラフ用：date_bin で 1 分ごとに 最小・最大・平均', 3000);
    // the screen: parts made on the server, pushed over WebSocket
    Caption.set('画面：サーバーで HTML の部品（時計・受信件数・設備・警報）を作り、WebSocket で 0.5 秒ごとに送る');
    await openAt(SERVER);
    const ws0 = lineOf(Code.text(SERVER), 'const wss = new WebSocketServer');
    await Code.reveal(ws0 + 7, 400);
    await flash(linesRect(ws0, ws0 + 5, 1100), '0.5 秒ごとに、つないでいる画面へ', 2600);
    await openAt(VIEWS, { top: 0 });
    const pa = lineOf(Code.text(VIEWS), 'export function parts');
    await Code.reveal(pa + 22, 400);
    await see(pa - 1, pa);
    await flash(linesRect(pa - 1, pa, 1100), '時計・受信件数・設備・警報の HTML', 2400);
    const sc = lineOf(Code.text(VIEWS), "const ws = new WebSocket('ws://'");
    await Code.reveal(sc + 6, 400);
    await flash(linesRect(sc, sc + 2, 1250), 'ページ側：届いた部品で書き換えるだけ', 2600);
    // the detector
    Caption.set('src/detect.ts：センサーごとに、平均とばらつきを指数移動平均で — z = 平均からのずれ ÷ 標準偏差');
    await openAt(DETECT, { top: 0 });
    const dt = Code.text(DETECT);
    const a0 = lineOf(dt, 'export const ALPHA');
    await flash(linesRect(a0 - 1, a0 + 4, 1100), '重み 0.02（直近 50 秒ほど）・z が 5 以上で警報・最初の 120 件は学ぶだけ', 3200);
    await typeAfter(DETECT, 'if (!s) this.states.set', 1, 11);
    await Code.save();
    check(DETECT, at(0, DETECT), 'detect typed');
    mark('detect-typed');
    const z0 = lineOf(Code.text(DETECT), 'if (s.n < WARMUP || Math.abs(z) < ENTER)');
    await flash(linesRect(z0, z0 + 5, 1100), '外れ値で平均・ばらつきを汚さない', 2600);
    const al = lineOf(Code.text(DETECT), 'if (!s.alert && Math.abs(z) >= ENTER)');
    await Code.reveal(al + 10, 400);
    await flash(linesRect(al, al + 10, 1100), 'z が 5 以上で発生・5 を下回ったら復旧', 2800);
    // the tests
    Caption.set('テスト：一瞬のスパイクで警報（学習中は出さない）・トピックと本文の読み取り');
    await Code.panel(true, { tall: true });
    await run(LOG.test0, { pause: 700, gap: 26 });
    mark('test0');
    await flash(termRect(/ℹ pass 3/, null, 300), 'テスト 3 件成功', 2200);
  });

  /* 3 — a replay of two hours: the alerts */
  scene('replay', async () => {
    Caption.step(3);
    W11.skipTo('20:12');
    Caption.set('開発サーバー：MQTT ブローカー（mqtt://localhost:4631）と画面（http://localhost:4630）');
    await TermTabs.add({ id: 'dev', name: 'dev', cwd: ROOT });
    devQueue.push(...DEV.start);
    await Term.run(DEV.cmd, [], { kps: 16, noPrompt: true });
    TermTabs.busy('dev', true);
    await devUntil(null);
    await wait(1400);
    Caption.set('もう 1 つのターミナルでシミュレーター：17:00〜19:00 の 2 時間を 120 倍速で（1 秒に 2,160 件）');
    await TermTabs.add({ id: 'sim', name: 'simulate', cwd: ROOT });
    const sim0 = LOG.sim0.lines;
    const head = sim0.findIndex((l) => /^再生 /.test(plain(l)));
    await Term.run(LOG.sim0.cmd, [600, ...sim0.slice(0, head + 1)], { kps: 16, gap: 120, noPrompt: true });
    TermTabs.busy('sim', true);
    for (const l of sim0.slice(head + 1)) {
      await Term.out([l], { gap: 0 });
      const t = plain(l).slice(0, 5) + ':00';
      await devUntil(t);
      await wait(1300);
      if (t === '17:50:00') {
        await TermTabs.show('dev');
        Caption.set('開発サーバーのログ：17:42 の M05 の振動スパイクで 警報 → 2 秒後に復旧 — 届いた値が検知まで流れている');
        await flash(termRect(/^\[警報\] 17:42/, /^\[復旧\] 17:42/, 760), 'M05 振動の警報', 3000);
        await TermTabs.show('sim');
      }
    }
    await devUntil('99:99:99');
    mark('sim0');
    await TermTabs.show('dev');
    Caption.issue('警報の嵐', 'M06 の電流：20 秒ごとに 発生 → 復旧 をくり返して 15 分で 45 件 — これでは誰も見なくなる');
    Issue.show(termRect(/^\[警報\] 18:0\d:\d\d M06/, /^\[復旧\] 18:\d\d:\d\d M06/, 760, true), '同じ原因で 45 件');
    await wait(5200);
    Issue.hide();
    await TermTabs.show('sim');
    await Keycap.show(['Ctrl', 'C'], 700);
    TermTabs.busy('sim', false);
    // the fix (a cut): hysteresis, cooldown
    await Code.panel(false);
    await openAt(DETECT);
    const al0 = lineOf(Code.text(DETECT), 'if (!s.alert && Math.abs(z) >= ENTER)');
    await Code.reveal(al0 + 12, 400);
    Issue.show(linesRect(al0, al0 + 10, 1100), 'z が 5 をまたぐたびに 発生・復旧');
    await wait(3200);
    Issue.hide();
    Caption.set('ヒステリシス：発生は z ≥ 5、復旧は z < 2 が 60 秒つづいてから。復旧のあと 10 分は同じ警報を出さない');
    await typeLines(DETECT, 'export const ENTER = 5;', ['/** 復旧：z が EXIT より小さい状態が CLEAR_SEC 秒つづいたら（ヒステリシス） */', 'export const EXIT = 2;', 'export const CLEAR_SEC = 60;', '/** 復旧のあと、同じセンサーで次の警報を出さない時間 */', 'export const COOLDOWN_SEC = 600;']);
    W11.skipTo('20:24');
    Caption.set('判定を書き換え：発生中は落ち着いた秒数を数えて 60 秒で復旧、復旧した時刻からクールダウン');
    await cutTo(DETECT, 1);
    const ex = lineOf(Code.text(DETECT), 'export const EXIT');
    await Code.reveal(ex + 30, 400);
    await flash(linesRect(ex - 1, ex + 3, 1100), '復旧の条件・クールダウン', 2800);
    const bl = lineOf(Code.text(DETECT), 's.below = Math.abs(z) < EXIT');
    await see(bl - 6, bl + 6);
    await flash(linesRect(bl - 6, bl + 6, 1100), '発生中は、落ち着いた状態が 60 秒つづくまで復旧しない', 3200);
    await openAt(T_DETECT, { top: 0 });
    await cutTo(T_DETECT, 1);
    const th = lineOf(Code.text(T_DETECT), "test('上がったり下がったりしても");
    await Code.reveal(th + 6, 400);
    await flash(linesRect(th, th + 4, 1250), '20 秒ごとに 3 秒上がる → 警報は 1 件', 2800);
    await Code.panel(true, { tall: true });
    await TermTabs.show('sh');
    await run(LOG.test1, { pause: 700, gap: 26 });
    await flash(termRect(/ℹ pass 2/, null, 300), 'テスト 2 件成功', 2000);
    // node --watch restarted the dev server
    devQueue.length = 0;
    devQueue.push(...DEV.restart[0]);
    await TermTabs.show('dev');
    TermTabs.get('dev').lines.length = 0;
    Term.render(null);
    await devUntil(null);
    await wait(1200);
  });

  /* 4 — the control-room dashboard */
  scene('dashboard', async () => {
    Caption.step(4);
    W11.skipTo('20:31');
    Caption.set('制御室の画面：設備ごとの最新値と直近 30 分の線・警報の一覧 — WebSocket で 0.5 秒ごとに書き換わる');
    await Win.switchTo('browser');
    await Browser.typeUrl(HOST + '/');
    await appPage('dash-0', '/');
    await devRequest(/^GET \/ /);
    mark('dash-0');
    await hover(q('#stat'), 1200);
    await hover(q('#alerts'), 1200, { ax: 0.4 });
    // the simulator again (VS Code), then the screen
    await Win.switchTo('code');
    await TermTabs.show('sim');
    const sim1 = LOG.sim1.lines;
    const head = sim1.findIndex((l) => /^再生 /.test(plain(l)));
    await Term.run(LOG.sim1.cmd, [500, ...sim1.slice(0, head + 1)], { kps: 18, gap: 100, noPrompt: true });
    TermTabs.busy('sim', true);
    await Win.switchTo('browser');
    live('s1-a');
    Caption.set('再生が始まると、最新値と直近 30 分の線（15 秒ごとの最大）が 0.5 秒ごとに書き換わる（受信 2,000 件/秒前後）');
    await hover(row('M01', 'vib'), 1800, { ax: 0.75 });
    await hover(q('#stat'), 1600);
    live('s1-b');
    await wait(1200);
    mark('s1-b');
    Caption.set('17:42 に M05 搬送コンベアの振動が一瞬だけ跳ねた → 急な変化の警報（ピーク 17.8 mm/s）・3 分後に復旧');
    await flash(RS(() => [q('.al[data-m="M05"]'), card('M05')].filter(Boolean), 4), 'M05 振動（急な変化）', 3000, false);
    live('s1-c');
    mark('s1-c');
    Caption.set('18:05〜 M06 の電流が 20 秒ごとに上がる — 今度は警報 1 件のまま（発生中・18:26 に復旧）');
    await flash(RS(() => [card('M06'), q('.al[data-m="M06"]')].filter(Boolean), 4), '警報は 1 件', 3000, false);
    live('s1-d');
    Caption.set('18:26 に M06 は復旧 — 一方、M03 の温度は 72.8℃ までじわじわ上がっている');
    await hover(row('M03', 'temp'), 2400, { ax: 0.7 });
    live('s1-e');
    mark('s1-e');
    Caption.issue('見逃し', 'M03 の温度は 2 時間で 61 → 76℃ と上がりつづけているのに「正常」— 警報が出ていない');
    Issue.show(R(() => row('M03', 'temp'), 6), 'ベアリングの温度上昇');
    await wait(4400);
    Issue.hide();
    live('s1-end');
    await TermTabs.out('sim', sim1.slice(head + 1));
    TermTabs.busy('sim', false);
    await devUntil('99:99:99');
    // the fix (a cut): slow changes
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    await TermTabs.show('sim');
    await flash(termRect(/完了/, null, 700), '2 時間ぶん 129,600 件を 60 秒で', 2400);
    await TermTabs.show('dev');
    await flash(termRect(/^\[警報\] 17:42/, /^\[復旧\] 18:2/, 760), '警報 2 件（M05・M06）— M03 は出ていない', 3000);
    await Code.panel(false);
    await openAt(DETECT);
    const zl = lineOf(Code.text(DETECT), 'const z = s.var > 0');
    await Code.reveal(zl + 8, 400);
    Caption.set('1 分 0.16℃ の上昇なら平均の遅れは 0.13℃ ほど → z は 0.4 前後で、5 にはとどかない');
    Issue.show(linesRect(zl, zl + 6, 1100), '平均もいっしょに上がる');
    await wait(3800);
    Issue.hide();
    await typeLines(DETECT, 'export const WARMUP = 120;', ['/** ゆっくりした変化：学び終えたときの平均（正常時の基準）から、これだけ離れたら警報 */', 'export const DRIFT: Record<Sensor, number> = { vib: 3, temp: 8, cur: 4 };']);
    W11.skipTo('20:47');
    Caption.set('ゆっくり上がると平均もいっしょに上がる → z は小さいまま。学び終えたときの平均（正常時）からのずれも見る');
    await cutTo(DETECT, 2);
    const dr = lineOf(Code.text(DETECT), 'export const DRIFT');
    await Code.reveal(dr + 30, 400);
    await see(dr - 1, dr);
    await flash(linesRect(dr - 1, dr, 1150), '基準からのずれ：振動 3・温度 8・電流 4', 3000);
    const ba = lineOf(Code.text(DETECT), 'if (s.n === WARMUP) s.base');
    await see(ba, ba + 2);
    await flash(linesRect(ba, ba + 2, 1150), '正常時の基準・ゆっくりした変化', 2800);
    await openAt(T_DETECT);
    await cutTo(T_DETECT, 2);
    const td = lineOf(Code.text(T_DETECT), "test('ゆっくりした温度上昇も警報");
    await Code.reveal(td + 6, 400);
    await flash(linesRect(td, td + 5, 1250), '10 分後から 1 秒 0.004℃ → +8℃ で警報', 2800);
    await Code.panel(true, { tall: true });
    await TermTabs.show('sh');
    await run(LOG.test2, { pause: 700, gap: 26 });
    await flash(termRect(/ℹ pass 3/, null, 300), 'テスト 3 件成功', 1800);
    // the dev server restarted; the simulator once more
    devQueue.length = 0;
    devQueue.push(...DEV.restart[1]);
    TermTabs.get('dev').lines.length = 0;
    await devUntil(null);
    await TermTabs.show('sim');
    const sim2 = LOG.sim2.lines;
    const h2 = sim2.findIndex((l) => /^再生 /.test(plain(l)));
    await Term.run(LOG.sim2.cmd, [500, ...sim2.slice(0, h2 + 1)], { kps: 18, gap: 100, noPrompt: true });
    TermTabs.busy('sim', true);
    await Win.switchTo('browser');
    await Browser.reload(async () => { await Store.load('dash-0'); await devRequest(/^GET \/ /); }, { key: 'F5' });
    for (const [key, ms] of [['s2-a', 2200], ['s2-b', 1200]]) { live(key); await wait(ms); }
    mark('s2-b');
    Caption.fixed('18:10 に M03 の温度が正常時 +8℃ を超えて「ゆっくりした変化」の警報 — 発生中のまま');
    await flash(RS(() => [card('M03'), q('.al[data-m="M03"]')].filter(Boolean), 4), 'ゆっくりした変化', 3400);
    live('s2-c');
    await hover(row('M03', 'temp'), 2000, { ax: 0.7 });
    live('s2-end');
    await TermTabs.out('sim', sim2.slice(h2 + 1));
    TermTabs.busy('sim', false);
    await devUntil('99:99:99');
    await hover(q('#alerts'), 1600, { ax: 0.5 });
    // the machine page: 2 hours, 1-minute buckets
    await click(q('.card[data-m="M05"] header a'));
    await appPage('m05-avg', '/machine/M05');
    await devRequest(/^GET \/machine\/M05/);
    mark('m05-avg');
    await hover(q('aside .al'), 1800, { ax: 0.4 });
    Caption.issue('グラフ', 'ピーク 17.8 mm/s の警報なのに振動のグラフは平ら — 1 分ごとの平均だけを描いていた（2 秒が 60 秒に埋もれる）');
    Issue.show(R(() => q('.chart[data-s="vib"]'), 4), 'スパイクが見えない');
    await wait(4200);
    Issue.hide();
    // the fix: the min–max band
    await Win.switchTo('code');
    await Code.panel(false);
    await openAt(VIEWS);
    const pt = lineOf(Code.text(VIEWS), "const pts = (k: 'min' | 'avg' | 'max')");
    await Code.reveal(pt + 8, 500);
    Caption.set('SQL は最小・最大も返している — 最小〜最大を帯で描いて、平均の線と重ねる');
    await Code.newLineAfter(pt, { clickCol: 6 });
    await Code.type(K.codeScript(["  const band = [...pts('max'), ...pts('min').reverse()].join(' ');"], JA, { after: Code.files[VIEWS].lines[pt] }), { kps: 14 });
    await Code.overwrite('<polyline class="avg" points="', '<polygon class="band" points="${band}"/>', { offset: 0, len: 0, kps: 14 });
    await Code.save();
    check(VIEWS, at(3, VIEWS), 'views band');
    devQueue.length = 0;
    devQueue.push(...DEV.restart[2]);
    TermTabs.get('dev').lines.length = 0;
    await devUntil(null);
    await Win.switchTo('browser');
    await Browser.reload(async () => { await Store.load('m05'); await devRequest(/^GET \/machine\/M05/); }, { key: 'F5' });
    mark('m05');
    Caption.fixed('17:42 のスパイクが帯の山として見える（最大 17.8 mm/s）— 平均の線はそのまま');
    await flash(R(() => q('.chart[data-s="vib"]'), 4), '最小〜最大の帯', 3400);
    await hover(q('.chart[data-s="temp"]'), 1500, { ax: 0.5 });
    await hover(q('.chart[data-s="cur"]'), 1500, { ax: 0.5 });
    await Browser.typeUrl(HOST + '/machine/M03');
    await appPage('m03', '/machine/M03');
    await devRequest(/^GET \/machine\/M03/);
    mark('m03');
    Caption.set('M03：温度は 17:20 からゆっくり上がりつづけ、18:10 に警報 — ベアリングの点検を前倒しで');
    await flash(R(() => q('.chart[data-s="temp"]'), 4), '温度のゆっくりした上昇', 3400);
    await hover(q('aside .al'), 2000, { ax: 0.4 });
  });

  /* 5 — type check, all the tests, commit */
  scene('finish', async () => {
    Caption.step(5);
    W11.skipTo('21:38');
    Caption.set('仕上げ：開発サーバーを止めて、型チェックとテストをまとめて実行');
    await Win.switchTo('code');
    await openAt(DETECT);
    await Code.panel(true, { tall: true });
    await TermTabs.show('dev');
    await Keycap.show(['Ctrl', 'C'], 700);
    TermTabs.busy('dev', false);
    await TermTabs.show('sh');
    await run(LOG.typecheck, { pause: 2000 });
    await flash(termRect(/> tsc --noEmit/, null, 360), '型エラーなし（tsc 6・strict）', 1600);
    await run(LOG.testAll, { pause: 1400, gap: 22, kps: 20 });
    mark('tests');
    Caption.set('テスト 5 件すべて成功：スパイク・ヒステリシスとクールダウン・ゆっくりした変化・MQTT の本文');
    await flash(termRect(/✔ 一瞬のスパイク/, /✔ 形の違うものは捨てる/, 700), '5 件成功', 3000);
    await run(LOG.status, { pause: 300, kps: 18 });
    await Term.run('git add -A', [], { kps: 18 });
    await run(LOG.commit, { pause: 500, kps: 22 });
    Code.clearStatus();
    await flash(termRect(/^\[main /, /changed/, 680), 'コミット', 2200);
    await run(LOG.gitLog, { pause: 300, kps: 18 });
    await wait(2400);
    Caption.allDone();
    Caption.set('設備モニタリング：MQTT で受信 → まとめて保存 → z スコアと基準からのずれで検知 → 制御室の画面');
    await wait(10000);
    Caption.hide();
  });

  /* ============================================================ setup */
  const TREE = [
    ['data', 'dir', 0], ['db', 'dir', 1], ['db/schema.sql'], ['docs', 'dir', 1], ['docs/requirements.md'], ['node_modules', 'dir', 0],
    ['scripts', 'dir', 1], ['scripts/simulate.ts'],
    ['src', 'dir', 1], ['src/detect.ts'], ['src/ingest.ts'], ['src/live.ts'], ['src/machines.ts'], ['src/server.ts'], ['src/store.ts'], ['src/types.ts'], ['src/views.ts'],
    ['test', 'dir', 1], ['test/detect.test.ts'], ['test/ingest.test.ts'],
    ['.gitignore'], ['package.json'], ['README.md'], ['tsconfig.json'],
  ];
  K.run({
    scenes: SCENES,
    warm: ['dash-0', 's1-e', 's2-c', 'm05-avg', 'm05', 'm03'],
    fontText: JSON.stringify(JA) + P.FILES['docs/requirements.md'] + '設備モニタリング',
    async prepare() {
      Code.init(P.files(0, true), TREE);
      Code.show('docs/requirements.md', { top: 0 });
      TermTabs.init([{ id: 'sh', name: 'powershell', cwd: ROOT }]);
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
