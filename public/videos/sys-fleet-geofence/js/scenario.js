/*
 * Timeline: real-time vehicle positions and geofences (self-developed, fictional data) — the core of it, ~8 minutes:
 *   the rules and the tables (sites as GeoJSON polygons, pings, enter / exit events) → how a ping is judged (ray casting,
 *   an R-tree with rstar, the tracker) and the map with the simulated fleet (mistake 1: no enter / exit at all — the
 *   point was [latitude, longitude] while GeoJSON is [longitude, latitude]) → a benchmark (R-tree vs a linear scan) →
 *   GPS jitter at a site's gate (mistake 2: enter / exit again and again; fixed with a 20 m hysteresis band) → a late
 *   batch from a truck that was out of coverage (mistake 3: an exit before the enter, a negative dwell; fixed by judging
 *   in device-time order) → the whole run on the live map, all tests.
 * Real: every file VS Code shows (js/files.js, from the project that ran), every command's output (js/runs.js) and
 * every screen of the map page (js/site-snapshot.js) — tools/snapshots/sys-fleet-geofence/.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, clickUi, hoverUi } = D;
  const { Code, Term, Browser, readHold } = K;
  const { App, TT, Out } = window.Tk;
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const TR = 'geofence/src/tracker.rs';
  const URL0 = 'localhost:4744';

  /* ------------------------------------------------ Japanese typed through the IME (comments in the fixes) */
  const JA = {
    'と同じ': { r: 'toonaji', segs: ['と', '同じ'] },
    '経度': { r: 'keido', segs: ['経度'] },
    '緯度': { r: 'ido', segs: ['緯度'] },
    '敷地の外に出たと判定する距離（': { r: 'shikichinosotonidetatohanteisurukyori(', segs: ['敷地の', '外に', '出たと', '判定する', '距離', '（'] },
    'の揺れより大きく）': { r: 'noyureyoriookiku)', segs: ['の', '揺れより', '大きく', '）'] },
    '境界の近く（': { r: 'kyoukainochikaku(', segs: ['境界の', '近く', '（'] },
    'の揺れの範囲）は、まだ中とみなす（ヒステリシス）': { r: 'noyurenohanni)ha,madanakatominasu(hisuterishisu)', segs: ['の', '揺れの', '範囲', '）は', '、', 'まだ', '中と', 'みなす', '（', 'ヒステリシス', '）'] },
    '判定に使った最後の位置の時刻': { r: 'hanteinitsukattasaigonoichinojikoku', segs: ['判定に', '使った', '最後の', '位置の', '時刻'] },
    '端末の時刻の順に': { r: 'tanmatsunojikokunojunnni', segs: ['端末の', '時刻の', '順に'] },
    'すでに判定した時刻より古い位置（遅れて届いたもの）は記録だけ。判定には使わない': { r: 'sudenihanteishitajikokuyorifuruiichi(okuretetodoitamono)hakirokudake.hanteinihatsukawanai', segs: ['すでに', '判定した', '時刻より', '古い', '位置', '（', '遅れて', '届いた', 'もの', '）は', '記録だけ', '。', '判定には', '使わない'] },
  };
  const code = (lines, o = {}) => K.codeScript(lines, JA, { unit: '    ', ...o });

  /* ------------------------------------------------------------- helpers */
  const linesRect = (a, b, w = 1000) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const termRows = (re, w = 900, last = 80) => () => {
    const ls = [...$('#vsTerm').children].slice(-last).filter((e) => re.test(e.textContent));
    if (!ls.length) return null;
    const a = screenRect(ls[0]), b = screenRect(ls[ls.length - 1]);
    return { left: a.left, top: a.top, width: w, height: b.bottom - a.top };
  };
  /** the terminal scrolled up (mouse wheel) so that the first line matching re sits near its top */
  async function termScroll(re, ms = 700) {
    const box = $('#vsTerm');
    const ls = [...box.children].filter((e) => re.test(e.textContent));
    if (!ls.length) return;
    await hoverUi(box, { ax: 0.4, ay: 0.4, hold: 286 });
    const from = box.scrollTop, to = Math.max(0, ls[0].offsetTop - box.offsetTop - 30);
    await D.tween(ms, (e) => { box.scrollTop = from + (to - from) * e; }, D.Ease.inOut);
  }
  const inApp = (sel, pad = 4) => () => {
    const els = [...App.doc('app').querySelectorAll(sel)];
    if (!els.length) return null;
    const a = screenRect(els[0]), b = screenRect(els[els.length - 1]);
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    return { left: left - pad, top: a.top - pad, width: right - left + pad * 2, height: b.top + b.height - a.top + pad * 2 };
  };
  const el = (sel) => App.$('app', sel);
  async function hoverLine(needle, o = {}) {
    const p = Code.find(needle);
    if (!p) { console.warn('[demo] hoverLine: not found ' + needle); return; }
    await Code.reveal(p.line, 500);
    await hoverUi(Code.lineEl(p.line), { ax: o.ax || 0.3, hold: o.hold || 1300 });
  }
  const lineOf = (needle) => { const p = Code.find(needle); if (!p) throw new Error('not found: ' + needle); return p.line; };
  /** the line containing `needle`, selected, then typed over */
  async function retypeLine(needle, lines, o = {}) {
    const a = lineOf(needle);
    await Code.scrollTo(Math.max(0, a - 6), 500);
    await Code.selectLines(a, a);
    await Code.type(code(lines), { kps: o.kps || 30 });
  }
  /** new lines typed after line `a` */
  async function typeAfterLine(a, lines, o = {}) {
    await Code.scrollTo(Math.max(0, a - 6), 500);
    await Code.newLineAfter(a);
    await Code.type(code(lines, { after: Code.files[Code.active].lines[a] }), { kps: o.kps || 30 });
  }
  async function collapse(dir) {
    const n = Code.tree.find((x) => x.path === dir);
    if (!n || !n.open) return;
    await clickUi(Code.node(dir), { after: 40 });
    n.open = false;
    Code.renderTree();
    await wait(160);
  }
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const slow = (key, ms) => [ms, ...Out(key)];
  const plain = (key) => R[key].html.join('\n').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const num = (key, re) => (plain(key).match(re) || [])[1] || '?';
  const tail = (key, n) => Out(key).slice(-n);
  const count = (key, re) => plain(key).split('\n').filter((l) => re.test(l)).length;
  /** the map page in the tab: navigated to / reloaded (the captured page loaded) */
  async function go(key, o = {}) {
    Browser.nav('app', { url: URL0 + '/', title: App.title(key), page: 'app', fav: 'app' });
    Browser.loading('app', true);
    await wait(o.ms != null ? o.ms : 450);
    await App.load('app', key);
    Browser.loading('app', false);
    await wait(o.after != null ? o.after : 450);
  }
  /** the server started again on a new database: Ctrl+C, then cargo run -p fleetd -- reset; cargo run -p fleetd */
  async function restart(key) {
    await TT.pick('fleetd');
    await Keycap.show(['Ctrl', 'C'], 600);
    TT.serving(false);
    Term.render('<span class="caret"></span>');
    await wait(400);
    await Term.run('cargo run -p fleetd -- reset; cargo run -p fleetd', [600, ...Out(key + 'Reset'), 500, ...Out(key)], { kps: 11, noPrompt: true, gap: 50, kps: 22 });
    TT.serving(true);
  }
  /** the simulator in the shell, the server's lines meanwhile in its terminal */
  async function simulate(key, ms) {
    await TT.pick('powershell');
    await Term.run('cargo run -p fleetd --bin sim', slow(key, ms), { kps: 11, gap: 160 });
    TT.print('fleetd', tail(key + 'Log', 30));
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the rules and the tables */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：車両の位置（GPS）とジオフェンス（Rust ＋ PostgreSQL）。地区・車両・位置はすべて架空');
    await hoverLine('cargo run -p fleetd --bin sim', { ax: 0.35, hold: 2475 });
    await Code.openFile('docs/requirements.md', { top: 0 });
    Caption.set('端末は 10 秒ごとに位置を送る：電波のよい車は WebSocket で 1 件ずつ、古い端末は HTTP でまとめて');
    await hoverLine('1. 車両の端末は', { hold: 2666 });
    await hoverLine('2. 敷地は GeoJSON の多角形', { hold: 2475 });
    Caption.set('入場・退場と滞在時間。境界の GPS の揺れ、遅れて届いた位置でも、正しい滞在時間に');
    await hoverLine('3. 敷地への **入場・退場**', { hold: 2475 });
    await hoverLine('4. 圏外のあいだ', { hold: 2666 });
    await Code.openFile('fleetd/db/001_init.sql', { top: 0 });
    Caption.set('テーブル：敷地（GeoJSON の多角形）・届いた位置（すべて記録）・入場と退場（滞在時間つき）');
    await hoverLine('polygon jsonb NOT NULL', { ax: 0.4, hold: 2094 });
    await hoverLine('CREATE TABLE pings (', { hold: 1523 });
    await hoverLine('via         text NOT NULL', { ax: 0.5, hold: 1904 });
    await hoverLine('CREATE TABLE fence_events (', { hold: 1714 });
    await Code.openFile('fleetd/db/seed.sql', { top: 0 });
    Caption.set('開発用データ：架空の「みほん臨海地区」の 5 か所。GeoJSON の座標は [経度, 緯度] の順');
    await hoverLine("(3, '現場 A（みほん 3 丁目）'", { ax: 0.6, hold: 3046 });
    await Code.expand('fleetd');
    await Code.expand('fleetd/src');
    await Code.openFile('fleetd/src/main.rs', { top: 0 });
    Caption.set('サーバー（Axum）：位置は WebSocket /ws/ingest か HTTP POST /api/pings。どちらも ingest で記録して判定');
    await hoverLine('.route("/api/pings", post(batch))', { ax: 0.45, hold: 2475 });
    await hoverLine('.route("/ws/ingest", get(ws_ingest))', { ax: 0.45, hold: 2285 });
    await hoverLine('async fn ingest(app: &App, pings: Vec<Ping>, via: &str)', { ax: 0.45, hold: 2856 });
    await hoverLine('if via == "ws" { pings.iter().flat_map(|p| t.on_ping(p)).collect() } else { t.on_batch(pings.clone()) }', { ax: 0.55, hold: 3237 });
    await Code.openFile('fleetd/src/db.rs', { top: 0 });
    Caption.set('pglite-server は全部の接続を 1 つのセッションで処理する：接続は 1 本、名前のない文（query_typed）で送る');
    await hoverLine('//! pglite-server はすべての接続を', { ax: 0.4, hold: 4189 });
    await hoverLine('db.query_typed(', { ax: 0.4, hold: 2856 });
    await collapse('fleetd');
    skip('21:47');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true);
    TT.init('db');
    Term.render('<span class="caret"></span>');
    await wait(300);
    await Term.run('npm run db', Out('db1'), { kps: 11, noPrompt: true, gap: 80 });
    TT.serving(true);
    Caption.set('開発用の PostgreSQL は PGlite（WebAssembly）を pglite-server で。Rust からは tokio-postgres で接続');
    await wait(900);
    await TT.add('powershell');
    await Term.run('cargo run -p fleetd -- reset', slow('reset1', 2200), { kps: 11, gap: 90 });
    Issue.ok(termRows(/migrated 001_init|seed: 敷地/), 'テーブルと開発用データ');
    await readHold(4860);
    Issue.hide();
  });

  /* 2 — judging a ping (ray casting, R-tree), the map (mistake 1: lat / lng), the benchmark */
  scene('judge', async () => {
    Caption.step(2);
    skip('21:55');
    await Code.panel(false);
    await Code.openFile('geofence/src/geo.rs', { top: 0 });
    Caption.set('敷地の内外：点から右へ伸ばした線が辺と交わる回数が奇数なら中（レイキャスティング）');
    await hoverLine('pub fn contains(ring: &[LngLat], p: LngLat) -> bool {', { ax: 0.4, hold: 2285 });
    await hoverLine('if (y1 > p[1]) != (y2 > p[1])', { ax: 0.5, hold: 2666 });
    await Code.openFile('geofence/src/index.rs', { top: 0 });
    Caption.set('数千か所でも速いように、R-tree（rstar）で外接矩形に点が入る敷地だけを確かめる');
    await hoverLine('impl RTreeObject for Entry {', { ax: 0.4, hold: 1904 });
    await hoverLine('.locate_in_envelope_intersecting(&AABB::from_point(p))', { ax: 0.5, hold: 2475 });
    await hoverLine('.filter(|f| geo::contains(&f.ring, p))', { ax: 0.5, hold: 1904 });
    await Code.openFile(TR, { top: 0 });
    Caption.set('車両ごとに、いま中にいる敷地を覚えておき、出入りで入場・退場（退場のときに滞在時間）');
    await hoverLine('pub fn on_ping(&mut self, ping: &Ping) -> Vec<Event> {', { ax: 0.4, hold: 2094 });
    await hoverLine('let p: LngLat = [ping.lat, ping.lng]; // 緯度・経度', { ax: 0.5, hold: 2094 });
    await hoverLine('dwell_ms: Some(ping.ts - since)', { ax: 0.6, hold: 1904 });

    skip('22:01');
    await Code.panel(true, { tall: true });
    await TT.add('fleetd');
    await Term.run('cargo run -p fleetd', slow('srv0', 1800), { kps: 11, noPrompt: true, gap: 60 });
    TT.serving(true);
    Caption.set('サーバー（Axum・4744 番）。シミュレーターで車両 8 台の位置を送る（合成した動き・120 倍の速さ）');
    await simulate('sim0', 3200);
    await readHold(2430);
    await Win.switchTo('browser');
    await Browser.typeUrl(URL0);
    await go('map0', { ms: 800 });
    Caption.issue('入場・退場がない', '地図では車両が敷地の中にいるのに、入場・退場が 1 件もない');
    await hoverUi(el('#map'), { ax: 0.62, ay: 0.55, hold: 3046 });
    await hoverUi(el('#vehicles tbody'), { ax: 0.5, ay: 0.3, hold: 3046 });
    Issue.show(inApp('#events, #dwell'), '0 件');
    await wait(5460);
    Issue.hide();

    await Win.switchTo('code');
    skip('22:05');
    await Term.run('cargo test -p geofence', slow('test0', 2600), { kps: 11, gap: 30 });
    await termScroll(/---- 敷地の中の位置で入場する stdout/);
    Caption.set('テストでも：敷地の中の位置なのに入場しない（ほかの 2 件も、入場がないので失敗）');
    await wait(1560);
    Issue.show(termRows(/敷地の中の位置で入場する stdout|left: \[\]|right: \[\(1, Enter\)\]/, 900, 80), '入場しない');
    await wait(5096);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    await Code.panel(false);
    const a = lineOf('let p: LngLat = [ping.lat, ping.lng]; // 緯度・経度');
    await Code.reveal(a, 400);
    Caption.set('原因：GeoJSON の座標は [経度, 緯度] なのに、点を [緯度, 経度] で作っていた（緯度と経度が逆）');
    Issue.show(linesRect(a, a, 900), '[緯度, 経度]');
    await wait(5096);
    Issue.hide();
    await retypeLine('let p: LngLat = [ping.lat, ping.lng]; // 緯度・経度', F.typed.swap, { kps: 13 });
    await Code.save();
    check(TR, F.want[0], 'swap');
    await Code.panel(true, { tall: true });
    skip('22:09');
    await Term.run('cargo test -p geofence', slow('test1', 2400), { kps: 11, gap: 30 });
    Caption.fixed('入場のテストは合格。残りの 2 件（境界の揺れ・遅れて届いた位置）は、このあと地図で');
    Issue.ok(termRows(/test 敷地の中の位置で入場する \.\.\. ok/, 900, 60), '合格');
    await readHold(4860);
    Issue.hide();
    Term.render('<span class="caret"></span>');

    skip('22:11');
    await Code.panel(false);
    await Code.expand('geofence/benches');
    await Code.openFile('geofence/benches/lookup.rs', { top: 0 });
    Caption.set('ベンチマーク：合成の敷地 2,000 か所に 10 万点。R-tree と、全部を順に確かめる場合');
    await hoverLine('let fences = (0..2000u32)', { ax: 0.4, hold: 2475 });
    await hoverLine('for (name, linear) in [("R-tree", false)', { ax: 0.4, hold: 2285 });
    await Code.panel(true, { tall: true });
    await Term.run('cargo bench -p geofence', slow('bench1', 3000), { kps: 11, gap: 60 });
    Caption.fixed(`1 点あたり R-tree ${num('bench1', /R-tree\s+1 点あたり\s+([\d.]+ µs)/)}、全部を順に ${num('bench1', /全件を順に\s+1 点あたり\s+([\d.]+ µs)/)}（release ビルド）`);
    Issue.ok(termRows(/1 点あたり/, 1000, 8), 'R-tree');
    await readHold(6075);
    Issue.hide();
  });

  /* 3 — GPS jitter at the gate (mistake 2: flapping) */
  scene('jitter', async () => {
    Caption.step(3);
    skip('22:20');
    await restart('srv1');
    await simulate('sim1', 3000);
    await TT.pick('fleetd');
    Caption.issue('境界での揺れ', `現場 A の門の近くに止まった T-03 が、入場・退場を ${count('sim1Log', /T-03 (入場|退場) 現場 A/)} 回くり返す`);
    Issue.show(termRows(/T-03 (入場|退場) 現場 A/, 1000, 30), '入退場のくり返し');
    await wait(5460);
    Issue.hide();
    await Win.switchTo('browser');
    await go('map1', { ms: 600 });
    Caption.set('地図でも、T-03 の入場と退場が並ぶ（滞在 10 秒・20 秒…）。GPS の揺れ（±10 m 前後）で境界をまたいでいる');
    Issue.show(inApp('#events li[data-device="T-03"]'), 'T-03');
    await wait(5460);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('geofence/tests/tracker.rs', { top: 0 });
    Caption.set('テスト：境界の東西 ±12 m で揺れる 30 件の位置 → 入場・退場は 1 回ずつのはず');
    await hoverLine('fn 境界での揺れで入退場をくり返さない()', { ax: 0.4, hold: 2475 });
    await hoverLine('let jitter = [-9.0, 7.0, -4.0, 11.0, -12.0, 6.0][i % 6];', { ax: 0.5, hold: 2856 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await termScroll(/---- 境界での揺れで入退場をくり返さない stdout/);
    Caption.set(`さっきのテストの結果：${num('test1', /(入場 \d+ 回・退場 \d+ 回)/)}（1 回ずつのはず）`);
    Issue.show(termRows(/境界での揺れで入退場をくり返さない stdout|入場 \d+ 回・退場|left: \(\d+, \d+\)/, 900, 400), '揺れで入退場');
    await wait(4680);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(TR);
    Caption.set('直す：外に出たと判定するのは、境界から 20 m より外のときだけ（ヒステリシス）');
    await retypeLine('use crate::geo::LngLat;', F.typed.use, { kps: 13 });
    await typeAfterLine(lineOf('pub dwell_ms: Option<i64>,') + 1, ['', ...F.typed.margin], { kps: 13 });
    await typeAfterLine(lineOf('for id in left {'), F.typed.hyst, { kps: 13 });
    await Code.save();
    check(TR, F.want[1], 'hyst');
    await hoverLine('if geo::distance_to_edge_m(ring, p) <= EXIT_MARGIN_M {', { ax: 0.5, hold: 2475 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('22:29');
    await Term.run('cargo test -p geofence', slow('test2', 2200), { kps: 11, gap: 30 });
    Caption.fixed('揺れのテストは合格（入場・退場は 1 回ずつ）。残りは 1 件');
    Issue.ok(termRows(/test 境界での揺れで入退場をくり返さない \.\.\. ok/, 900, 60), '合格');
    await readHold(4860);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 4 — a late batch (mistake 3: a negative dwell) */
  scene('order', async () => {
    Caption.step(4);
    skip('22:38');
    await restart('srv2');
    await simulate('sim2', 3000);
    await Win.switchTo('browser');
    await go('map2', { ms: 600 });
    const neg = (plain('sim2Log').match(/T-05 退場 現場 B[^（]*（滞在 (-[^）]+)）/) || [])[1] || '';
    Caption.issue('マイナスの滞在時間', `T-05 の現場 B の滞在が ${neg.replace('-', '−')}：圏外でためた位置が、電波が戻ってから届いた`);
    Issue.show(inApp('#events li.exit[data-device="T-05"], #dwell tbody tr:nth-child(4)'), 'マイナス');
    await wait(5824);
    Issue.hide();

    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('fleetd/src/bin/sim.rs', { top: 0 });
    Caption.set('T-05 は 20:10〜20:17 に圏外。20:18 の位置（もう現場 B の中）を送ってから、ためた分を新しい順に');
    await hoverLine('T-05 は 20:10〜20:17 に圏外', { ax: 0.4, hold: 2856 });
    await hoverLine('old.reverse();', { ax: 0.4, hold: 2475 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    await termScroll(/---- 遅れて届いた位置で滞在時間がマイナスにならない stdout/);
    Caption.set(`テストでも：${num('test2', /(滞在時間 \[[^\]]*\] 分)/)}（20:18〜20:40 の 22 分のはず）`);
    Issue.show(termRows(/遅れて届いた位置で滞在時間がマイナスにならない stdout|滞在時間 \[|left: \[/, 900, 400), 'マイナス');
    await wait(4680);
    Issue.hide();
    Term.render('<span class="caret"></span>');
    await Code.panel(false);
    await Code.openFile(TR);
    const a = lineOf('pub fn on_batch(&mut self, pings: Vec<Ping>) -> Vec<Event> {');
    await Code.reveal(a, 400);
    Caption.set('原因：届いた順に判定していた。20:18 の入場のあとに、20:16 の「外」が来て退場（滞在がマイナス）');
    Issue.show(linesRect(a, a + 2, 900), '届いた順');
    await wait(5096);
    Issue.hide();
    Caption.set('直す：端末の時刻の順に並べて、すでに判定した時刻より古い位置は記録だけ（判定には使わない）');
    await typeAfterLine(lineOf('struct Device {'), F.typed.lastField, { kps: 13 });
    await retypeLine('pub fn on_batch(&mut self, pings: Vec<Ping>) -> Vec<Event> {', F.typed.batch, { kps: 13 });
    await typeAfterLine(lineOf('pub fn on_batch(&mut self, mut pings: Vec<Ping>) -> Vec<Event> {'), F.typed.sort, { kps: 13 });
    await typeAfterLine(lineOf('let dev = self.devices.entry(ping.device.clone()).or_default();'), F.typed.guard, { kps: 13 });
    await Code.save();
    check(TR, F.want[2], 'order');
    await hoverLine('if dev.last_ts.is_some_and(|t| ping.ts <= t) {', { ax: 0.5, hold: 3046 });
    await Code.panel(true, { tall: true });
    await TT.pick('powershell');
    skip('22:47');
    await Term.run('cargo test -p geofence', slow('test3', 2200), { kps: 11, gap: 30 });
    Caption.fixed('テストすべて合格：遅れて届いた位置でも、滞在は 20:18〜20:40 の 22 分');
    Issue.ok(termRows(/test result: ok\. 3 passed/, 900, 40), '合格');
    await readHold(4860);
    Issue.hide();
    Term.render('<span class="caret"></span>');
  });

  /* 5 — the whole run on the live map */
  scene('final', async () => {
    Caption.allDone();
    skip('22:58');
    await restart('srv3');
    await TT.pick('powershell');
    const s3 = Out('sim3');
    await Term.run('cargo run -p fleetd --bin sim', [1200, ...s3.slice(0, 3)], { kps: 11, noPrompt: true, gap: 160 });
    await wait(600);
    await Win.switchTo('browser');
    await go('map3a', { ms: 600 });
    Caption.set('最後に、地図を開いたまま全体を流す：車両 8 台、WebSocket と HTTP（まとめて）の位置');
    await readHold(5265);
    App.swap('app', 'map3b');
    Caption.set('入場・退場は届くたびに画面へ（/ws/live）。敷地の中は緑、移動中は青、まとめて送る端末は茶色');
    await hoverUi(el('#events'), { ax: 0.4, ay: 0.2, hold: 4189 });
    await hoverUi(el('#map'), { ax: 0.55, ay: 0.4, hold: 3427 });
    App.swap('app', 'map3c');
    Caption.set('T-03 は門の近くでも入場 1 回・退場 1 回、T-05 の現場 B は 20:18 から（遅れて届いた分は記録だけ）');
    await hoverUi(el('#vehicles tbody tr[data-device="T-05"]'), { ax: 0.4, hold: 4950 });
    App.swap('app', 'map3d');
    Caption.fixed('敷地ごとの滞在：回数・合計・最短。マイナスの滞在も、くり返しの入退場もない');
    await hoverUi(el('#map'), { ax: 0.7, ay: 0.5, hold: 3046 });
    Issue.ok(inApp('#dwell'), '敷地ごとの滞在');
    await readHold(6480);
    Issue.hide();
    await Win.switchTo('code');
    Term.lines.push(...s3.slice(3));
    Term.render('<span class="caret"></span>');
    TT.print('fleetd', tail('sim3Log', 30));
    await TT.pick('fleetd');
    Caption.set('サーバーのログ：T-03 の現場 A は入場 1 回・退場 1 回、T-05 の現場 B は 20:18:00 から 18 分 50 秒');
    Issue.ok(termRows(/T-03 (入場|退場) 現場 A|T-05 (入場|退場) 現場 B/, 1000, 30), '1 回ずつ');
    await wait(5460);
    Issue.hide();
    await TT.pick('powershell');
    skip('23:02');
    await Term.run('cargo test', slow('testAll', 2600), { kps: 11, gap: 30 });
    Caption.set('テストすべて合格：多角形の内外・入場・境界の揺れ・遅れて届いた位置');
    Issue.ok(termRows(/test result: ok\. 3 passed/, 900, 40), '合格');
    await readHold(5265);
    Issue.hide();
    Caption.set('緯度と経度・境界の揺れ・届く順の入れ替わりを、テストと地図で確かめた車両の位置のリアルタイム処理に');
    await wait(7150);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA),
    async prepare() {
      Term.keep = 260;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.rs')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.FAV.app = '<img class="br-fav img" src="assets/app-icon.svg" alt="">';
      Browser.addTab({ id: 'app', title: '新しいタブ', url: '', page: 'blank', fav: 'blank' });
      Browser.activate('app');
      Browser.tab('app').onShow = () => App.fit('app');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
