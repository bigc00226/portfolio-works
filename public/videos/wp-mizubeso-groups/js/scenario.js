/*
 * Timeline: 水辺荘 (横浜・大岡川の SUP) — group bookings for school trips, companies and groups, a WordPress plugin of
 * its own (mizube-groups). A slice of the work: the request and the live 団体・企業向け page → the plugin → the booking
 * form for schools (the group discount forgot the teachers) → the class list from Excel (Shift_JIS: names blank) →
 * the safety questionnaire for everyone and LINE (the teachers left out) → the guides and the equipment, the ledger →
 * the live site.
 * Every WordPress screen and the form are the plugin's real output (js/wp-snapshot.js,
 * tools/snapshots/wp-mizubeso-groups/capture-wp.js); the site's pages are the live ones (js/site-snapshot.js).
 * The site's address is blurred everywhere (the user's request): MZ.url() in the address bar, "pii" in the pages.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, S = window.SITE_SNAPSHOT, WP = window.WP, W11 = window.Win11, MZ = window.MZ;
  const { $, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, typeInto, clickUi, hoverUi } = D;
  const { Code, Browser, Store, FileDialog } = K;
  const PL = F.PL, PD = PL.DIR;
  const SITE = 'https://mizube.so';
  const PLANS = PD + 'includes/plans.php', PART = PD + 'includes/participants.php', LINE = PD + 'includes/line.php';
  const at = (stage, file) => PL.files(stage)[file.slice(PD.length)];
  const TITLE = (k) => ((S && S.pages[k] && S.pages[k].pc || '').match(/<title>([^<]*)<\/title>/) || [])[1] || (S && S.title) || '水辺荘';
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const check = (path, want, tag) => { if (Code.text(path) !== want) { console.warn('[demo] ' + path + ' differs from the expected text'); window.__typeDiff = (window.__typeDiff || []).concat(tag); } };
  const lineOf = (text, needle, from = 0) => text.split('\n').findIndex((l, i) => i >= from && l.includes(needle));

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    org: [{ r: 'yokohamamirai', segs: ['横浜', 'みらい'] }, { r: 'gakuin', segs: ['学院'] }, { direct: ' ' }, { r: 'chuutoubu', segs: ['中等部'] }],
    rep: [{ r: 'okamoto', segs: ['岡本'] }, { direct: ' ' }, { r: 'daisuke', segs: ['大輔'] }],
    note: [{ r: 'sougougakushuu', segs: ['総合', '学習'] }, { r: '[', segs: ['「'] }, { r: 'yokohamanokawatoumi', segs: ['横浜の', '川と', '海'] }, { r: ']', segs: ['」'] },
      { r: 'noikkandesu.', segs: ['の', '一環です。'] }, { r: 'oyogiganigatena', segs: ['泳ぎが', '苦手な'] }, { r: 'seitogasuumeiimasu.', segs: ['生徒が', '数名', 'います。'] }],
    '団体割引は、引率者・スタッフも含めた人数で判定する。': [{ r: 'dantaiwaribikiha,', segs: ['団体', '割引は、'] }, { r: 'inritsusha/sutaffumo', segs: ['引率者・', 'スタッフも'] }, { r: 'fukumetaninzuudehanteisuru.', segs: ['含めた', '人数で', '判定する。'] }],
    '見積もり：人数別の料金と団体割引。': [{ r: 'mitsumori:', segs: ['見積もり：'] }, { r: 'ninzuubetsunoryoukinto', segs: ['人数別の', '料金と'] }, { r: 'dantaiwaribiki.', segs: ['団体', '割引。'] }],
    'プランのキー。': { r: 'purannoki-.', segs: ['プランの', 'キー。'] },
    '生徒・参加者の人数。': { r: 'seito/sankashanoninzuu.', segs: ['生徒・', '参加者の', '人数。'] },
    '引率者・スタッフの人数。': { r: 'inritsusha/sutaffunoninzuu.', segs: ['引率者・', 'スタッフの', '人数。'] },
    '引率者・スタッフも含め、参加者全員に依頼する。': [{ r: 'inritsusha/sutaffumo', segs: ['引率者・', 'スタッフも'] }, { r: 'fukume,sankashazenninni', segs: ['含め、', '参加者', '全員に'] }, { r: 'iraisuru.', segs: ['依頼する。'] }],
  };
  /** typing script for tab-indented lines (PHP, WordPress coding standards): Enter + auto-indent, corrected */
  function tabScript(lines, after) {
    const out = [];
    let prev = after;
    for (const line of lines) {
      // the leading tabs / spaces as they should be (docblock lines start with a space)
      const lead = line.match(/^[\t ]*/)[0], body = line.slice(lead.length);
      if (prev != null) {
        out.push({ key: 'Enter' });
        const auto = K.indentAfter(prev, '\t');
        if (lead.startsWith(auto)) { if (lead.length > auto.length) out.push({ direct: lead.slice(auto.length) }); }
        else { if (auto.length) out.push({ key: 'Backspace', n: auto.length }); if (lead) out.push({ direct: lead }); }
      } else if (lead) out.push({ direct: lead });
      if (body) out.push(...K.codeScript([body], JA));
      prev = line;
    }
    return out;
  }
  const openAt = async (path, o) => { if (Code.files[path]) Code.files[path].lastLeft = 0; await Code.openFile(path, o); };
  const show0 = Code.show.bind(Code);
  Code.show = function (path, o) {
    const f = Code.files[path];
    if (f && /\.php$/.test(path)) f.indent = '\t';
    show0(path, o);
  };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : typeof el === 'string' ? WP.el(el) : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  /** several elements as one box */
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
  const byText = (sel, re) => WP.els(sel).find((e) => e.offsetParent !== null && re.test(e.textContent.trim()));
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  const wpKey = {};
  /** a WordPress screen (or a page of the site served by it) in a tab: its real title, its address with the domain blurred */
  async function wpScreen(key, o = {}) {
    const tab = o.tab || 'wp';
    if (o.loading !== false) { Browser.loading(tab, true); await wait(o.ms || 450); }
    await WP.show(key);
    wpKey[tab] = key;
    Browser.nav(tab, { title: WP.title(key), url: MZ.url(o.url || WP.url(key)), page: 'wp', fav: /^front/.test(key) ? 'store' : 'wp' });
    if (o.loading !== false) Browser.loading(tab, false);
    if (o.y != null) await WP.scroll(o.y, 10);
    await wait(o.after != null ? o.after : 300);
  }
  async function toTab(id) {
    await Browser.clickTab(id);
    if (Browser.tab(id).page === 'wp' && wpKey[id]) await WP.show(wpKey[id]);
  }
  /** a page of the live site (the address and the e-mail address in the footer blurred) */
  async function sitePage(tab, page, url, o = {}) {
    Browser.nav(tab, { title: TITLE(page), url: MZ.url(url), page: 'store', fav: 'store' });
    Browser.loading(tab, true);
    await Store.load(page, { states: ['blurAddr'] });
    Browser.loading(tab, false);
    await wait(o.after != null ? o.after : 500);
  }
  /** an address of the site typed into the address bar: blurred while typed, the domain blurred afterwards */
  async function typeSiteUrl(text) {
    $('#brOmni').classList.add('mz-blur');
    await Browser.typeUrl(text);
    $('#brOmni').classList.remove('mz-blur');
  }
  /** types into a look-alike box of a captured form (o.pii: personal data → blurred) */
  async function wpType(name, script, o = {}) {
    const box = WP.field(name);
    if (!box) return;
    if (o.pii) box.classList.add('pii');
    await clickUi(box, { kind: 'text', ax: o.ax != null ? o.ax : 0.12, after: 60 });
    WP.focus(box, true);
    await typeInto(WP.typeInto(name), typeof script === 'string' ? [{ direct: script }] : script, { kps: o.kps || 12 });
    WP.blur(name);
  }
  /** a real <input> of a captured screen: its value typed key by key */
  async function inputType(inp, text) {
    if (!inp) return;
    await clickUi(inp, { kind: 'text', ax: 0.3, after: 60 });
    await Keycap.show(['Ctrl', 'A'], 350);
    await D.Ime.setMode(false, true);
    inp.value = '';
    for (const ch of text) { KeyStrip.key(ch); inp.value += ch; await D.kw(1000 / 10 * (0.6 + Math.random() * 0.8)); }
    KeyStrip.idleHide(600);
  }
  /** the menu of the plugin: 団体予約 › … */
  async function groupMenu(page, key, o = {}) {
    const li = WP.el('#menu-posts-mz_group');
    const open = li && li.classList.contains('wp-has-current-submenu');
    // from another menu: the submenu flies out on hover (WordPress' own .opensub)
    if (li && !open) { await hover(li.querySelector('a'), 250); li.classList.add('opensub'); await wait(250); }
    const a = WP.el(page ? `#menu-posts-mz_group a[href*="page=${page}"]` : '#menu-posts-mz_group .wp-submenu a[href="edit.php?post_type=mz_group"]');
    await click(a && a.getBoundingClientRect().width ? a : li && li.querySelector('a'));
    if (li) li.classList.remove('opensub');
    await wpScreen(key, o);
  }
  const quoteRow = (label) => WP.els('.mzg-quote tr').find((tr) => tr.textContent.includes(label));
  const rowOf = (text) => WP.els('.wp-list-table tbody tr').find((tr) => tr.textContent.includes(text));
  const staffRows = () => WP.els('.mzg-people tr[data-role="staff"]');
  /** the class list picked in Windows' 開く dialog */
  const CSV = '2年_SUP体験_参加者名簿.csv';
  async function pickCsv() {
    await click(WP.el('#mz-csv'), { kind: 'arrow' });
    await FileDialog.pick({ folder: ['PC', 'ダウンロード'], look: 700, files: [
      { name: CSV, date: '2026/11/08 15:36', type: 'Microsoft Excel CSV ファイル', size: '2 KB' },
      { name: '横浜みらい学院_SUP体験_しおり.pdf', date: '2026/11/06 18:12', type: 'Microsoft Edge PDF Document', size: '412 KB' },
      { name: '水辺荘_料金表_2026.pdf', date: '2026/10/14 10:03', type: 'Microsoft Edge PDF Document', size: '96 KB' },
    ], pick: CSV });
  }
  const DATA = WP.data || {};
  /** the quote function of plans.php, typed in scene 1 (taken out of the file before the video starts) */
  let QUOTE = [];
  function takeQuote() {
    const L = Code.files[PLANS].lines;
    const a = L.findIndex((l) => l === ' * 見積もり：人数別の料金と団体割引。') - 1;
    let b = L.findIndex((l, i) => i > a && /^function mizube_groups_quote\(/.test(l));
    while (b < L.length && L[b] !== '}') b++;
    QUOTE = L.slice(a, b + 1);
    L.splice(a, b - a + 2);   // the function and the blank line after it
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the live page for groups, the plugin */
  scene('request', async () => {
    Caption.step(1);
    Caption.set('ご依頼：学校の教育旅行・企業研修の団体予約を、メール・電話・Excel から、サイトの予約フォームと管理画面へ');
    await openAt('docs/group-booking.md', { top: 0 });
    await hover(Code.lineEl(4), 1600, { ax: 0.4 });
    await hover(Code.lineEl(6), 1400, { ax: 0.4 });
    await hover(Code.lineEl(8), 1400, { ax: 0.4 });
    const t0 = lineOf(Code.text(), '| プラン |');
    Issue.ok(linesRect(t0, t0 + 5, 980), 'プランと料金・団体割引（合計 20名以上で 10%）');
    await wait(2600);
    Issue.hide();
    const s0 = lineOf(Code.text(), '## 安全');
    await Code.reveal(s0 + 3, 500);
    Issue.ok(linesRect(s0 + 2, s0 + 4, 980), 'ガイド 1名に 8名まで・問診は参加者全員（引率者も）');
    await wait(2600);
    Issue.hide();
    // the live page for groups and companies
    Caption.set('サイトの「団体・企業向け」ページ：MEGA SUP のチャーター（1艇 2時間 18,000円〜 税別）');
    await Win.switchTo('browser');
    await Browser.newTab('live');
    await typeSiteUrl('mizube.so/event-sup/');
    await sitePage('live', 'event', SITE + '/event-sup/');
    mark('live-event');
    const price = [...Store.doc.querySelectorAll('h2, h3, h4, p, div')].filter((e) => e.children.length < 6 && /18,000/.test(e.textContent)).sort((a, b) => a.textContent.length - b.textContent.length)[0];
    if (price) {
      const y = price.getBoundingClientRect().top + Store.doc.defaultView.scrollY - 360;
      await Store.scroll(Math.max(0, y), 1300);
      Issue.ok(() => screenRect(price), 'チャータープラン（クルー 1名付）');
      await wait(2600);
      Issue.hide();
    } else await Store.scroll(900, 1300);
    // the plugin: the quote (the rest of the plugin is written: a part of the work)
    Caption.set('独自プラグイン「水辺荘 団体予約」：プランの次に、見積もり（人数別の料金と団体割引）を書く');
    await Win.switchTo('code');
    await openAt(PLANS);
    const after = lineOf(Code.text(PLANS), ' * 金額の表示') - 2;   // the blank line after mizube_groups_plans()
    await Code.reveal(after, 600);
    await Code.clickAt(after, 0);
    await Code.type(tabScript([...QUOTE, ''], ''), { kps: 30 });
    await Code.save();
    check(PLANS, at(0, PLANS), 'plans quote');
    const q = lineOf(Code.text(PLANS), 'function mizube_groups_quote(');
    Issue.ok(linesRect(q + 4, q + 18, 1050), '合計人数・艇数・小計・団体割引');
    await wait(2400);
    Issue.hide();
    await Win.switchTo('browser');
    await toTab('wp');
    await wpScreen('plugins', { ms: 600 });
    const row = WP.el('tr[data-slug="mizube-groups"]') || byText('tr', /水辺荘 団体予約/);
    Issue.ok(R(row, 2), '水辺荘 団体予約（有効化済み）');
    await wait(2000);
    Issue.hide();
  });

  /* 2 — the booking form for schools: the group discount */
  scene('form', async () => {
    Caption.step(2);
    Caption.set('教育旅行・団体専用の予約フォーム（固定ページにショートコード）：テストで申し込む');
    await Browser.newTab('site');
    await typeSiteUrl('mizube.so/group-reservation/');
    await wpScreen('front-form', { tab: 'site', ms: 700 });
    mark('form');
    const form = WP.el('.mzg-form');
    if (form) await WP.scroll(Math.max(0, form.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 140), 900);
    Caption.set('学校名・ご担当者・希望日・プラン（テスト用の架空の学校）');
    await wpType('org', JA.org, { kps: 10 });
    await wpType('rep', JA.rep, { pii: true });
    await wpType('email', 'okamoto@yokohama-mirai.example', { pii: true, kps: 16 });
    await wpType('tel', '045-000-3355', { pii: true, kps: 14 });
    await wpType('date', '2026/11/20', { kps: 12 });
    await hover(WP.el('#mz_slot'), 900);
    await hover(WP.el('#mz_plan'), 1400);
    await WP.scroll(WP.doc().defaultView.scrollY + 330, 700);
    Caption.set('人数：生徒 19名・引率の先生 2名（合計 21名 → 団体割引の対象）');
    await wpType('students', '19', { kps: 8 });
    await wpType('staff', '2', { kps: 8 });
    await hover(WP.el('.mzg-hint'), 1000);
    await wpType('note', JA.note, { kps: 10 });
    await click(WP.el('button[name="mz_quote"]'));
    await wpScreen('front-quote-bug', { tab: 'site', ms: 600 });
    const qt = WP.el('.mzg-quote');
    if (qt) await WP.scroll(Math.max(0, qt.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 420), 10);
    await wait(500);
    Caption.issue('団体割引の漏れ', '合計 21名（20名以上）なのに、団体割引が「対象外」');
    Issue.show(R(quoteRow('団体割引'), 3), '団体割引：対象外');
    await wait(3200);
    Issue.hide();
    await hover(WP.el('.mzg-hint'), 1800);
    // the cause, the fix
    Caption.set('原因：割引の判定が生徒の人数（19名）だけ — 引率者 2名を数えていなかった');
    await Win.switchTo('code');
    await openAt(PLANS);
    const b0 = PL.bug(0);
    const l0 = lineOf(Code.text(PLANS), "$students >= MIZUBE_GROUPS_DISCOUNT_MIN");
    await Code.reveal(l0, 500);
    Issue.show(linesRect(l0, l0, 1150), '$students だけで判定');
    await wait(2400);
    Issue.hide();
    await Code.selectLines(l0, l0);
    await Code.type(tabScript(b0.good.split('\n')), { kps: 22 });
    await Code.save();
    check(PLANS, at(1, PLANS), 'plans discount');
    Issue.ok(linesRect(l0, l0 + 1, 1150), '引率者・スタッフも含めた人数（$people）');
    await wait(2000);
    Issue.hide();
    // the quote of the same booking in the dev environment (the plugin's real answer)
    Caption.set('開発環境で確認：生徒 19名・引率 2名の見積もり（WP-CLI）');
    await Code.panel(true);
    const Q = DATA.quoteOk || { people: 21, units: 21, unit_price: 4950, subtotal: 103950, discount: 10395, total: 93555 };
    await K.Term.run(`npx wp-env run cli wp eval 'print_r( mizube_groups_quote( "school-sup", 19, 2 ) );'`, [
      '<span class="tc">ℹ</span> Starting \'wp eval\' on the cli container.', ' ', 'Array', '(',
      ...Object.entries(Q).map(([k, v]) => `    [${k}] =&gt; ${v}`), ')',
      `<span class="tg">✔</span> Ran \`wp eval\` in 'cli'. <span class="tdim">(in 2s 418ms)</span>`], { kps: 30 });
    Issue.ok(() => { const rows = [...document.querySelectorAll('#vsTerm > div')]; const a = rows.find((x) => x.textContent.includes('[discount]')); const b = rows.find((x) => x.textContent.includes('[total]')); if (!a || !b) return null; const r1 = screenRect(a), r2 = screenRect(b); return { left: r1.left, top: r1.top, width: 420, height: r2.bottom - r1.top }; }, '割引 10,395円・合計 93,555円');
    await wait(2400);
    Issue.hide();
    await Code.panel(false);
    // again
    await Win.switchTo('browser');
    await Browser.reload(async () => { await WP.show('front-quote-ok'); wpKey.site = 'front-quote-ok'; }, { key: 'F5' });
    const qo = WP.el('.mzg-quote');
    if (qo) await WP.scroll(Math.max(0, qo.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 420), 10);
    Caption.fixed('団体割引 −10,395円：お見積もり 93,555円（税込）');
    Issue.ok(RS(() => [quoteRow('団体割引'), quoteRow('お見積もり')]), '団体割引 10%');
    await wait(2600);
    Issue.hide();
    await click(WP.el('button[name="mz_send"]'));
    await wpScreen('front-done', { tab: 'site', ms: 700, y: 0 });
    const done = WP.el('.mzg-done');
    if (done) await WP.scroll(Math.max(0, done.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 360), 10);
    Caption.set('受付完了：お店と代表者にメール、管理画面には「仮予約」として入る');
    await hover(WP.el('.mzg-done-title'), 2200);
    Issue.ok(R(done, 6), '受付番号と、名簿・安全問診の案内');
    await wait(2200);
    Issue.hide();
    await toTab('wp');
    await groupMenu(null, 'groups-new', { ms: 600 });
    Issue.ok(R(rowOf('横浜みらい学院'), 2), '仮予約：11/20 午前・21名・93,555円');
    await wait(2600);
    Issue.hide();
  });

  /* 3 — the class list from Excel */
  scene('participants', async () => {
    Caption.step(3);
    W11.skipTo('15:37');
    Caption.set('参加者・安全問診：団体の代表者から届いた名簿（Excel で作った CSV・テスト用）を取り込む');
    await groupMenu('mz-participants', 'part-empty', { ms: 600 });
    await pickCsv();
    await click(WP.el('#mz-import'));
    await wpScreen('part-garbled', { ms: 800 });
    mark('csv');
    const rows = WP.els('.mzg-people tbody tr').slice(0, 3);
    Caption.issue('名簿が読めない', '氏名・ふりがなが空欄、引率の先生（48歳・34歳）も「生徒」になった');
    Issue.show(RS(rows), '氏名が空欄・区分がすべて生徒');
    await wait(4400);
    Issue.hide();
    Caption.set('届いたファイルの文字コードを確認');
    await Win.switchTo('code');
    await Code.panel(true);
    await K.Term.run(`npx chardet "$HOME\\Downloads\\${CSV}"`, [`<span class="tdim">${CSV}:</span> Shift_JIS <span class="tdim">(confidence: 100)</span>`], { kps: 26 });
    Issue.show(() => { const rows = [...document.querySelectorAll('#vsTerm > div')]; const r = rows.find((x) => x.textContent.includes('Shift_JIS')); return r ? screenRect(r) : null; }, 'Shift_JIS（Excel の既定）');
    await wait(2400);
    Issue.hide();
    await Code.panel(false);
    Caption.set('原因：Excel の CSV は Shift_JIS → UTF-8 でない文字を sanitize_text_field() が消していた');
    await openAt(PART);
    const b1 = PL.bug(1), b2 = PL.bug(2);
    // the helper before the importer's doc comment
    const d0 = lineOf(Code.text(PART), ' * 名簿（CSV：区分') - 1;
    await Code.reveal(d0 + 6, 500);
    await Code.newLineAfter(d0 - 1);
    await Code.paste('\n' + b1.good.replace(/\n$/, ''));
    await Code.save();
    const u0 = lineOf(Code.text(PART), b2.bad);
    await Code.reveal(u0, 500);
    const line = Code.text(PART).split('\n')[u0];
    await Code.selectLines(u0, u0);
    await Code.type(tabScript([line.replace(b2.bad, b2.good)]), { kps: 24 });
    await Code.save();
    check(PART, at(2, PART), 'participants utf8');
    const h0 = lineOf(Code.text(PART), 'function mizube_groups_to_utf8(');
    Issue.ok(linesRect(h0 - 6, h0 + 4, 1100), 'Shift_JIS も UTF-8 にしてから読む');
    await wait(2600);
    Issue.hide();
    await Win.switchTo('browser');
    W11.skipTo('15:44');
    await pickCsv();
    await click(WP.el('#mz-import'));
    await wpScreen('part-ok', { ms: 800 });
    Caption.fixed('21名を登録：生徒 19名・引率 2名（氏名・ふりがなは個人情報のため、ぼかしています）');
    Issue.ok(RS(staffRows()), '引率の先生 2名');
    await wait(2800);
    Issue.hide();
    await WP.scroll(520, 1500);
    await wait(1600);
    await WP.scroll(0, 900);
    await wait(500);
  });

  /* 4 — the safety questionnaire for everyone, LINE */
  scene('safety', async () => {
    Caption.step(4);
    Caption.set('安全問診を依頼：参加者ごとの回答フォームのリンクを、代表者へ LINE（公式アカウント）とメールで');
    await click(WP.el('#mz-request'));
    await wpScreen('part-sent-bug', { ms: 800 });
    Caption.issue('問診の依頼漏れ', '依頼は 19名分だけ — 引率の先生 2名が「未依頼」（安全問診は参加者全員）');
    Issue.show(RS(staffRows()), '引率者：未依頼');
    await wait(3400);
    Issue.hide();
    Caption.set('原因：依頼の対象を「生徒」に絞っていた → 引率者・スタッフも含め、全員に');
    await Win.switchTo('code');
    await openAt(PART);
    const b3 = PL.bug(3);
    const r0 = lineOf(Code.text(PART), "'student' === $p['role'] && ''");
    await Code.reveal(r0, 500);
    Issue.show(linesRect(r0, r0, 1000), '生徒だけ');
    await wait(2000);
    Issue.hide();
    await Code.selectLines(r0, r0);
    await Code.type(tabScript(b3.good.split('\n')), { kps: 22 });
    await Code.save();
    check(PART, at(3, PART), 'participants request');
    // LINE: the Messaging API
    Caption.set('LINE：Messaging API のプッシュメッセージ（チャネルアクセストークンは wp-config.php）');
    await openAt(LINE);
    const p0 = lineOf(Code.text(LINE), 'wp_remote_post(');
    await Code.reveal(p0 + 6, 500);
    Issue.ok(linesRect(p0, p0 + 2, 900), 'api.line.me/v2/bot/message/push');
    await wait(2400);
    Issue.hide();
    await Win.switchTo('browser');
    await click(WP.el('#mz-request'));
    await wpScreen('part-sent', { ms: 800 });
    Caption.fixed('引率者 2名分を追加で依頼（代表者へ LINE とメール）：21名全員が依頼済み');
    Issue.ok(R(WP.el('.notice-success'), 2), '2名分を依頼（LINE と メール）');
    await wait(2600);
    Issue.hide();
    // what the representative receives (the messages the plugin sent)
    Caption.set('代表者の LINE：水辺荘の公式アカウントから、回答フォームのリンク（19名分・追加の 2名分）');
    const msgs = (DATA.line || []).map((x) => x.messages && x.messages[0] && x.messages[0].text).filter(Boolean);
    if (msgs.length) {
      MZ.Line.show(msgs, W11.fmt ? W11.fmt.time() : '');
      await wait(4200);
      MZ.Line.hide();
      await wait(500);
    }
    // the answers (a test: the representative's part played by the staff)
    W11.skipTo('16:40');
    Caption.set('テスト：代表者の役で 21名分の回答を入力 → 持病・服薬・泳げない人は「要確認」（ガイドリーダーが電話で確認）');
    await Browser.reload(async () => { await WP.show('part-answered'); wpKey.wp = 'part-answered'; }, { key: 'F5' });
    mark('answers');
    const check2 = WP.els('.mzg-people tbody tr').filter((tr) => /要確認/.test(tr.textContent));
    if (check2[0]) await WP.scroll(Math.max(0, check2[0].getBoundingClientRect().top + WP.doc().defaultView.scrollY - 320), 800);
    for (const tr of check2) { Issue.ok(R(tr, 2), tr.textContent.includes('喘息') ? '要確認：喘息（吸入薬を持参）' : '要確認：泳ぎ「不可」'); await wait(2800); }
    Issue.hide();
  });

  /* 5 — guides and equipment, the ledger */
  scene('assign', async () => {
    Caption.step(5);
    Caption.set('団体予約の一覧：安全問診 21／21・要確認 2名 — ガイドはまだ割り当てていない');
    await groupMenu(null, 'groups-mid', { ms: 600 });
    const row = rowOf('横浜みらい学院');
    await hover(row, 1200);
    await click(row && row.querySelector('a.row-title'));
    await wpScreen('group-edit', { ms: 700 });
    Caption.set('申込内容：11/20 午前・生徒 19名／引率 2名・見積額（団体割引）・代表者は LINE の友だち登録済み');
    await hover(byText('th', /^見積額$/), 1400);
    await hover(byText('th', /^LINE$/), 1400);
    const box = WP.el('#mz-assign');
    if (box) await WP.scroll(Math.max(0, box.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 220), 800);
    Caption.set('ガイドは 8名に 1名 → 3名必要。同じ日の午前にほかの団体を担当している加藤・森は選べない');
    Issue.ok(R(WP.el('.mzg-guides'), 4), '同日の担当は選べない');
    await wait(2600);
    Issue.hide();
    for (const k of ['ito', 'sasaki', 'ueda']) {
      const c = WP.el(`input[name="mz_guides[]"][value="${k}"]`);
      await click(c, { kind: 'arrow' });
      if (c) c.checked = true;
    }
    Caption.set('機材：SUP ボードとライフジャケットを 21（全員分）、状況を「確定」に');
    await inputType(WP.el('#mz_boards'), '21');
    await inputType(WP.el('#mz_jackets'), '21');
    const st = WP.el('select[name="mz_status"]');
    if (st) { await WP.scroll(WP.doc().defaultView.scrollY - 420, 600); await click(st, { kind: 'arrow' }); st.value = 'confirmed'; await wait(300); }
    await click(WP.el('#publish'));
    await wpScreen('group-edit-saved', { ms: 800, y: 0 });
    await hover(WP.el('#message'), 1400);
    const box2 = WP.el('#mz-assign');
    if (box2) {
      await WP.scroll(Math.max(0, box2.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 220), 900);
      Issue.ok(R(box2, 4), 'ガイド 3名・SUP 21枚・ライフジャケット 21着');
      await wait(2600);
      Issue.hide();
    }
    // the list and the ledger
    await groupMenu(null, 'groups-final', { ms: 600 });
    Caption.fixed('確定：ガイド 伊藤・佐々木・上田、SUP 21枚');
    Issue.ok(R(rowOf('横浜みらい学院'), 2), '確定・ガイド 3名');
    await wait(2400);
    Issue.hide();
    Caption.set('予約台帳・レポート：月ごとの団体予約・人数・売上見込・問診と参加可否・ガイドと機材');
    await groupMenu('mz-report', 'report', { ms: 700 });
    mark('report');
    Issue.ok(R(WP.el('.mzg-cards'), 4), '2026年11月：4件・66名');
    await wait(2400);
    Issue.ok(R(rowOf('横浜みらい学院'), 2), '要確認 2名・ガイド 3名');
    await wait(2400);
    Issue.ok(R(rowOf('港北ジュニア'), 2), '中止：売上見込から除く');
    await wait(2200);
    Issue.ok(R(rowOf('オーシャンテック'), 2), '仮予約：名簿待ち・ガイド未定');
    await wait(2200);
    Issue.hide();
  });

  /* 6 — the code check, to production, the live site */
  scene('live', async () => {
    Caption.step(6);
    W11.skipTo('16:52');
    Caption.set('コードチェック（PHPCS・WordPress のコーディング規約）');
    await Win.switchTo('code');
    await Code.panel(true);
    const T = K.Term;
    await T.run('composer phpcs', [' ', '<span class="tdim">&gt; phpcs --standard=phpcs.xml.dist wp-content/plugins/mizube-groups</span>', ' ', '.......  7 / 7 (100%)', ' ', '<span class="tdim">Time: 0.62 secs; Memory: 12MB</span>'], { kps: 18 });
    Issue.ok(() => { const rows = [...document.querySelectorAll('#vsTerm > div')]; const r = rows.find((x) => x.textContent.includes('7 / 7')); return r ? screenRect(r) : null; }, 'エラー・警告なし');
    await wait(2000);
    Issue.hide();
    Caption.set('本番へ：コミットして main へ push → GitHub Actions がデプロイ');
    await T.run('git add wp-content/plugins/mizube-groups docs/group-booking.md', [], { kps: 22 });
    await T.run('git commit -m "Add group bookings: quote, class list import, safety questionnaire, LINE"', ['[main 3f9c2ab] Add group bookings: quote, class list import, safety questionnaire, LINE', ' 8 files changed, 921 insertions(+)'], { kps: 26 });
    await T.run('git push', ['Enumerating objects: 17, done.', 'Writing objects: 100% (14/14), 11.42 KiB | 1.90 MiB/s, done.', 'To github.com:<span class="pii">mizubeso/mizubeso-wp</span>.git', '   7c1d2e4..3f9c2ab  main -&gt; main'], { kps: 20 });
    await wait(1600);
    await Code.panel(false);
    Caption.allDone();
    Caption.set('公開中のサイト：トップページ');
    await Win.switchTo('browser');
    await toTab('live');
    await typeSiteUrl('mizube.so');
    await sitePage('live', 'home', SITE + '/');
    mark('live-home');
    await wait(1600);
    await Store.scroll(800, 1700);
    await wait(1400);
    Caption.set('初心者向けツアー（体験の流れ・料金・開始スケジュール）');
    await typeSiteUrl('mizube.so/lessontour/');
    await sitePage('live', 'lesson', SITE + '/lessontour/');
    await wait(1200);
    await Store.scroll(900, 1600);
    await wait(1400);
    Caption.set('服装・持ち物（安全ガイド）');
    await typeSiteUrl('mizube.so/clothes/');
    await sitePage('live', 'clothes', SITE + '/clothes/');
    await wait(1200);
    await Store.scroll(700, 1500);
    await wait(1000);
    Caption.set('よくある質問');
    await typeSiteUrl('mizube.so/faq/');
    await sitePage('live', 'faq', SITE + '/faq/');
    await wait(1000);
    await Store.scroll(600, 1400);
    await wait(1600);
    await Store.scroll(1300, 1600);
    await wait(1800);
    Caption.set('アクセス（集合場所・交通案内）');
    await typeSiteUrl('mizube.so/access/');
    await sitePage('live', 'access', SITE + '/access/');
    mark('live');
    await wait(1600);
    await Store.scroll(500, 1400);
    await wait(2200);
    Caption.set('WordPress の独自プラグイン：団体予約フォームとグループ料金・名簿の一括登録・全員の安全問診と LINE 連絡・ガイド / 機材の割り当て・予約台帳');
    await wait(6400);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: ['event', 'home', 'lesson', 'clothes', 'faq', 'access'],
    fontText: JSON.stringify(JA) + F.files['docs/group-booking.md'] + Object.keys(S.pages).map(TITLE).join('') + '団体割引見積もり対象外参加者安全問診依頼済み未依頼回答済み要確認喘息吸入薬持参泳ぎ不可確定伊藤佐々木上田予約台帳レポート',
    async prepare() {
      const tree = [
        ['docs', 'dir', 1], ['docs/group-booking.md'],
        ['wp-content', 'dir', 1], ['wp-content/plugins', 'dir', 1], ['wp-content/plugins/mizube-groups', 'dir', 1], ['wp-content/plugins/mizube-groups/includes', 'dir', 1],
        [PD + 'includes/form.php'], [LINE], [PART], [PLANS], [PD + 'includes/post-type.php'], [PD + 'includes/report.php'], [PD + 'mizube-groups.php'],
        ['README.md'],
      ];
      Code.init({ ...F.files }, tree);
      for (const p of Object.keys(F.files)) if (/\.php$/.test(p)) Code.files[p].indent = '\t';
      takeQuote();
      Code.show('docs/group-booking.md', { top: 0 });
      K.Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'wp', title: WP.title('groups-before'), url: MZ.url(WP.url('groups-before')), page: 'wp', fav: 'wp' });
      await WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
      await WP.show('groups-before');
      wpKey.wp = 'groups-before';
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
  window.__DATA = DATA;
})();
