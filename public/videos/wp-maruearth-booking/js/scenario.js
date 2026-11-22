/*
 * Timeline: the booking & participant system of maru earth (座間味島のマリンショップ, the live reservation form is MW WP
 * Form 「ツアー予約」) — a part of the work, ~8 minutes:
 *   the Airtable base (ツアー枠 with 定員 / 予約人数 / 残席) → the seat check as a validation rule of MW WP Form
 *   (the video's plugin, VS Code → the real MW WP Form screens) → the Make scenario (webhook → Airtable → Router →
 *   participants → Stripe setup → Gmail) and the plugin's settings → a test booking on the reservation page →
 *   the participants (Make's Iterator mapped to one item → fixed) → the confirmation e-mail, the card (Stripe) and the
 *   safety questionnaire (Tally) → a booking over the seats left (the children not counted → fixed) → a cancellation
 *   (the rollup still counting it → fixed) → the live site.
 * Real: the live site (js/site-snapshot.js) and every WordPress screen (js/wp-snapshot.js, WordPress Playground with
 * MW WP Form and the plugin). Rebuilt (logins): Airtable, Make, Stripe Checkout, Tally, Gmail (js/apps.js).
 * The site's own address is blurred wherever it shows (MARU.url / MARU.blurLinks).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, S = window.SITE_SNAPSHOT, WP = window.WP;
  const { MARU, AT, MK, PAY, TALLY, Mail } = window;
  const { $, $$, esc, wait, Caption, Issue, Keycap, KeyStrip, screenRect, typeInto, clickUi, hoverUi } = D;
  const { Code, Term, Browser, Store } = K;
  const SITE = 'https://' + MARU.HOST;
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    formula: [{ direct: '{' }, { r: 'teiin', segs: ['定員'] }, { direct: '} - {' }, { r: 'yoyakuninzuu', segs: ['予約人数'] }, { direct: '}' }],
    name: [{ r: 'miyazato', segs: ['宮里'] }, { direct: ' ' }, { r: 'nanako', segs: ['菜々子'] }],
    kana: [{ r: 'miyazato', segs: ['ミヤザト'] }, { direct: ' ' }, { r: 'nanako', segs: ['ナナコ'] }],
    name2: [{ r: 'higa', segs: ['比嘉'] }, { direct: ' ' }, { r: 'kenta', segs: ['健太'] }],
  };
  const TOUR = 'SUP & シュノーケリング：午前';
  const BOOK = {
    no: 'ME-1104-0007', name: '宮里 菜々子', kana: 'ミヤザト ナナコ', tel: ['090', '4821', '7356'], email: 'test-booking@example.com',
    date: '2026年11月14日', arrival: '2026年11月13日', depart: '2026年11月15日', ferryIn: '泊港 15：00または16：00（クィーンざまみ）', ferryOut: '座間味港 14：20（クィーンざまみ）',
    men: 1, women: 1, kids: 1, ages: ['38', '36', '7'], feet: ['27', '24', '19'], fee: 24200,
  };
  const BOOK2 = { name: '比嘉 健太', men: 2, women: 2, kids: 2 };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : typeof el === 'string' ? WP.el(el) : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  const LAST = {};
  /** code lines typed with VS Code's auto-indent (tabs): Enter, then Backspace / Tab to the line's own indent */
  function tabScript(lines, after) {
    const out = [];
    let prev = after;
    for (const line of lines) {
      const tabs = line.match(/^\t*/)[0].length, body = line.slice(tabs);
      out.push({ key: 'Enter' });
      const auto = K.indentAfter(prev, '\t').match(/^\t*/)[0].length;
      if (auto > tabs) out.push({ key: 'Backspace', n: auto - tabs });
      else if (auto < tabs) out.push({ direct: '\t'.repeat(tabs - auto) });
      if (body) out.push({ direct: body });
      prev = line;
    }
    return out;
  }
  /** a WordPress screen in the WordPress tab (its real title; its address blurred) */
  async function wpScreen(key, o = {}) {
    if (o.loading !== false) { Browser.loading('wp', true); await wait(o.ms || 450); }
    await WP.show(key);
    MARU.blurLinks(WP.doc(key));
    LAST.wp = key;
    Browser.nav('wp', { title: WP.title(key), url: MARU.url(WP.url(key)), page: 'wp' });
    if (o.loading !== false) Browser.loading('wp', false);
    await wait(o.after != null ? o.after : 300);
  }
  /** a page of the live site in the site tab (address blurred) */
  async function sitePage(page, path, o = {}) {
    Browser.nav('site', { url: MARU.url(SITE + path), title: o.title || S.title, page: 'store', fav: 'store' });
    Browser.loading('site', true);
    await Store.load(page);
    MARU.blurLinks(Store.doc);
    Browser.loading('site', false);
    await wait(o.after != null ? o.after : 400);
    return Store.doc;
  }
  /** a real <input> of the live form: typed key by key (ASCII) */
  async function inputType(inp, text, o = {}) {
    if (!inp) return;
    await clickUi(inp, { kind: 'text', ax: 0.15, after: 60 });
    await D.Ime.setMode(false, true);
    inp.value = o.keep ? inp.value : '';
    for (const ch of text) { KeyStrip.key(ch === '\n' ? 'Enter' : ch); inp.value += ch; await D.kw(1000 / (o.kps || 13) * (0.55 + Math.random() * 0.9)); }
    KeyStrip.idleHide(600);
    if (o.pii) inp.classList.add('maru-pii-in');
  }
  /** Japanese into a real <input> of the live form (the composition shown in the box) */
  async function imeType(inp, script, o = {}) {
    if (!inp) return '';
    await clickUi(inp, { kind: 'text', ax: 0.15, after: 60 });
    const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    const t = await typeInto({ render(text, comp) { inp.value = text + strip(comp || ''); }, anchor() { return screenRect(inp); } }, script, { kps: o.kps || 11 });
    inp.value = t;
    if (o.pii) inp.classList.add('maru-pii-in');
    return t;
  }
  const form = () => { const id = Store.doc && Store.doc.querySelector('[name="mw-wp-form-form-id"]'); return id ? id.closest('form') : null; };
  const fld = (name) => form() && form().querySelector(`[name="${name}"]`);
  const radio = (name, value) => form() && [...form().querySelectorAll(`input[name="${name}"]`)].find((i) => i.value === value);
  async function pickRadio(name, value) { const r = radio(name, value); if (!r) return; await click(r.closest('label') || r); r.checked = true; }
  async function pickSelect(name, value) {
    const s = fld(name); if (!s) return;
    await click(s);
    const norm = (t) => String(t).replace(/[\s　]/g, '');
    const o = [...s.options].find((x) => norm(x.textContent) === norm(value)) || [...s.options].find((x) => norm(x.textContent).startsWith(norm(value).slice(0, 8)));
    if (o) { s.value = o.value; o.selected = true; }
    await wait(350);
  }
  /** MW WP Form's confirmation step, from the values in the live form (its own table, the values as text) */
  function confirmView(doc) {
    const f = doc.querySelector('form');
    f.querySelectorAll('table tr').forEach((tr) => {
      const td = tr.querySelector('td');
      if (!td) return;
      const ins = [...td.querySelectorAll('input:not([type=hidden]), select, textarea')];
      let v = '';
      if (ins.some((i) => i.type === 'radio')) v = (ins.find((i) => i.checked) || {}).value || '';
      else if (td.querySelector('.mwform-tel-field')) v = ins.map((i) => i.value).filter(Boolean).join('-');
      else v = ins.map((i) => (i.tagName === 'SELECT' ? (i.selectedOptions[0] || {}).textContent || '' : i.value)).join(' ');
      const pii = ins.some((i) => i.classList.contains('maru-pii-in'));
      td.innerHTML = `<span class="${pii ? 'pii' : ''}">${esc(v).replace(/\n/g, '<br>')}</span>`;
    });
    const area = f.querySelector('.button-area');
    if (area) area.innerHTML = '<input type="submit" name="submitBack" value="入力内容を修正する" class="button" style="margin-right:16px;opacity:.8"> <input type="submit" name="submit" value="送信する" class="button">';
  }
  function completeView(doc) {
    const f = doc.querySelector('form');
    const box = doc.createElement('div');
    box.className = 'mw_wp_form mw_wp_form_complete';
    box.innerHTML = '<p style="text-align:center;font-size:18px;line-height:2;margin:80px 0 120px">ご予約のお申込みありがとうございました。<br>確認メールをお送りしましたので、ご確認ください。</p>';
    f.replaceWith(box);
  }
  /** MW WP Form's error under a field (span.error, as its validation prints it) */
  function fieldError(name, msg) {
    const td = fld(name) && fld(name).closest('td');
    if (!td) return null;
    const s = Store.doc.createElement('span');
    s.className = 'error';
    s.style.cssText = 'display:block;color:#e00;font-weight:bold;margin-top:8px';
    s.textContent = msg;
    td.appendChild(s);
    return s;
  }
  const atTab = async (key) => { const t = $(`#atTabs [data-at="${key}"]`); await click(t); AT.render(key); await wait(300); };
  const slotRow = (date, tour) => AT.tables.slots.rows.findIndex((r) => r.date === date && r.tour === tour);
  function recompute() {
    const S2 = AT.tables.slots, B = AT.tables.bookings;
    S2.rows.forEach((r, i) => {
      const n = B.rows.filter((b) => b.slot === `${r.date} ${r.tour}` && (!AT.rollupFilter || b.status !== 'キャンセル')).reduce((a, b) => a + (b.people || 0), 0) + (r.base || 0);
      if (r.booked !== n) AT.set('slots', i, 'booked', n);
      if (AT.formulaOn && r.left !== r.cap - n) AT.set('slots', i, 'left', r.cap - n);
    });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the data: Airtable */
  scene('airtable', async () => {
    Caption.step(1);
    Caption.set('要件の確認：申込みを予約台帳へ自動で登録し、定員・空席をリアルタイムに管理（二重予約・定員超過を防ぐ）');
    await Code.openFile('docs/requirements.md', { top: 0 });
    await hover(Code.lineEl(4), 1600, { ax: 0.4 });
    await hover(Code.lineEl(5), 1300, { ax: 0.4 });
    await hover(Code.lineEl(6), 1300, { ax: 0.4 });
    Caption.set('ツアーと時間帯・料金は公式サイトのツアーメニューと同じ（午前・午後・サンライズ・サンセット、大人／子ども）');
    await hover(Code.lineEl(10), 1800, { ax: 0.5 });
    await hover(Code.lineEl(11), 1400, { ax: 0.5 });
    await hover(Code.lineEl(13), 1400, { ax: 0.5 });
    Caption.set('参加条件（足のサイズ・言語・経験・年齢）と、キャンセル規定（前日 50％・当日 100％）');
    await hover(Code.lineEl(18), 1500, { ax: 0.4 });
    await hover(Code.lineEl(22), 1700, { ax: 0.4 });
    await hover(Code.lineEl(23), 1500, { ax: 0.4 });
    Caption.set('予約台帳の設計：ツアー枠（定員・予約人数・残席）／予約／参加者の 3 テーブル');
    await Code.openFile('docs/airtable.md', { top: 0 });
    await hover(Code.lineEl(5), 1500, { ax: 0.4 });
    await hover(Code.lineEl(7), 1500, { ax: 0.4 });
    await hover(Code.lineEl(12), 1400, { ax: 0.4 });
    await hover(Code.lineEl(15), 1300, { ax: 0.4 });
    Caption.set('Airtable：ベース「maru earth 予約管理」 › ツアー枠（日付 × ツアー × 時間帯、ガイドと機材の数から定員）');
    await D.Win.switchTo('browser');
    await Browser.clickTab('airtable');
    AT.render('slots');
    await wait(500);
    await hover(AT.head('cap'), 900);
    await hover(AT.head('booked'), 1100);
    Caption.set('予約人数は「予約」テーブルの人数の合計（ロールアップ）。残席は数式フィールドで計算する');
    await click(AT.head('left'));
    const pop = AT.field('left', { name: '残席', type: 'formula', typeName: '数式', body: '<div class="at-fe-lab">数式</div><div class="at-fe-code" id="atCode"><span class="v"></span></div>' });
    const code = $('#atCode', pop);
    await click(code, { kind: 'text' });
    code.classList.add('focus');
    await typeInto(D.fieldTarget($('.v', code)), JA.formula, { kps: 7 });
    await wait(900);
    code.classList.remove('focus');
    $('.v', code).innerHTML = '<span class="fld">{定員}</span> - <span class="fld">{予約人数}</span>';
    pop.querySelector('.at-fe').insertAdjacentHTML('beforeend', '');
    await wait(500);
    await click($('#atFeOk'));
    AT.closeField();
    AT.formulaOn = true;
    recompute();
    await wait(700);
    for (let i = 0; i < AT.tables.slots.rows.length; i++) await hover(AT.cell(i, 'left'), 380);
    const r0 = slotRow('2026/11/14', 'SUP：サンセット');
    Issue.ok(R(() => AT.row(r0), 1), '定員 6・予約 6 名 → 残席 0（満席）');
    await wait(2600);
    Issue.hide();
    const rk = slotRow('2026/11/14', 'カヤック & シュノーケリング：午前');
    Issue.ok(R(() => AT.row(rk), 1), '定員 6・予約 4 名 → 残席 2');
    await wait(2200);
    Issue.hide();
    Caption.set('予約テーブル（ステータス・カード登録・安全問診・キャンセル料）と、参加者テーブル（年齢・足のサイズ・問診）');
    await atTab('bookings');
    await hover(AT.head('slot'), 1100);
    await hover(AT.head('status'), 1100);
    await hover(AT.head('card'), 1000);
    await hover(AT.head('q'), 900);
    await hover(AT.head('cxl'), 1000);
    Caption.set('これまでの予約（手入力）はここに。今回から、フォームの申込みが自動でこの台帳に入る');
    await hover(AT.row(3), 1800);
    await atTab('people');
    await hover(AT.head('age'), 1000);
    await hover(AT.head('foot'), 1100);
    await hover(AT.head('q'), 1100);
    await atTab('slots');
    await wait(2600);
  });

  /* 2 — the seat check in the form (the plugin, MW WP Form) */
  scene('plugin', async () => {
    Caption.step(2);
    skip('15:52');
    Caption.set('予約フォームは MW WP Form。申込人数が残席を超えたら確認画面へ進ませない「残席チェック」を、独自プラグインのバリデーションルールとして作る');
    await D.Win.switchTo('code');
    await Code.openFile('maru-booking.php', { top: 0 });
    await hover(Code.lineEl(Code.findLine(/MARU_FORM_KEY = /)), 1600, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/new MARU_Seats_Rule/)), 1600, { ax: 0.5 });
    Caption.set('ルールの中身：その回（日付 × ツアー）の残席を読み、申込人数が上回ったらエラーの文言を返す');
    await Code.openFile(F.RULE_PATH, { top: 0 });
    await wait(500);
    const at = Code.findLine(/\$people = /);
    await hover(Code.lineEl(at), 1400, { ax: 0.5 });
    await Code.reveal(at);
    await Code.newLineAfter(at);
    await Code.type(tabScript(F.TYPED, Code.files[F.RULE_PATH].lines[at]), { kps: 15 });
    await Code.save();
    await hover(Code.lineEl(Code.findLine(/満席です/)), 1500, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/残りは %d 名/)), 1500, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/残席チェック（Airtable）/)), 1400, { ax: 0.5 });
    Caption.set('残席は Airtable の API から（60 秒キャッシュ・読み取り専用トークン）。送信後の予約データは Make の Webhook へ');
    await Code.openFile('inc/airtable.php', { top: 0 });
    await hover(Code.lineEl(Code.findLine(/filterByFormula/)), 1600, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/set_transient/)), 1300, { ax: 0.5 });
    await Code.openFile('inc/send.php', { top: 0 });
    Caption.set('参加者は「年齢」「足のサイズ」の欄から 1 人ずつ（カンマ・改行区切り）。送ったら、その回の残席キャッシュを消す');
    await hover(Code.lineEl(Code.findLine(/\$ages  = /)), 1300, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/participants/)), 1800, { ax: 0.5 });
    await hover(Code.lineEl(Code.findLine(/delete_transient/)), 1500, { ax: 0.5 });
    // the real WordPress: the plugin active, the rule in MW WP Form's own validation settings
    Caption.set('WordPress：プラグイン「maru earth 予約連携」を有効化（MW WP Form と一緒に）');
    await D.Win.switchTo('browser');
    await Browser.clickTab('wp');
    await wpScreen('plugins', { ms: 600 });
    const row = WP.el('tr[data-slug="maru-booking"]') || WP.els('tr').find((t) => /maru earth 予約連携/.test(t.textContent));
    if (row) { await hover(row, 900); Issue.ok(R(row, 2), 'maru earth 予約連携（有効）'); await wait(1800); Issue.hide(); }
    Caption.set('MW WP Form › フォーム「ツアー予約」 › バリデーションルール：tourmenu（ご希望のツアー）に「残席チェック（Airtable）」');
    await wpScreen('mwf-edit', { ms: 700 });
    const cb = WP.el('#demo-seats');
    const ruleBox = WP.el('#demo-rule-tourmenu');
    if (ruleBox) await hover(ruleBox, 1500);
    Caption.set('「必須項目」と並んで、プラグインの「残席チェック（Airtable）」が MW WP Form のルールの一覧に出ている');
    const rlist = ruleBox && [...ruleBox.querySelectorAll('label')];
    if (rlist) for (const l of rlist.slice(0, 4)) await hover(l, 450);
    if (cb) { await click(cb.closest('label') || cb); cb.checked = true; Issue.ok(R(cb.closest('label') || cb, 4), '残席チェック（Airtable）'); await wait(1700); Issue.hide(); }
    Caption.set('「更新」で保存（MW WP Form のフォーム設定に保存される）');
    // the side column follows the scroll (fixed to the bottom while the page is scrolled down, captured so);
    // back at the top it sits in its place again, the 「更新」 box first
    const side = (on) => { const e = WP.el('#side-sortables'); if (e) Object.assign(e.style, on ? { position: 'fixed', top: 'auto', bottom: '20px' } : { position: '', top: '', bottom: '' }); };
    await WP.scroll(0, 1000);
    side(false);
    await wait(300);
    await click(WP.el('#publish'));
    await wpScreen('mwf-saved', { loading: true, ms: 700 });
    await WP.scroll(0, 1);
    side(false);
    const msg = WP.el('#message') || WP.el('.notice-success, .updated');
    if (msg && msg.getBoundingClientRect().height) { Issue.ok(R(msg, 2), 'フォームを更新'); await wait(2400); Issue.hide(); }
    const saved = WP.el('#demo-rule-tourmenu');
    if (saved) {
      const y = saved.getBoundingClientRect().top + WP.doc().defaultView.scrollY - 260;
      await WP.scroll(y, 1000);
      side(true);
      const cb2 = WP.el('#demo-seats');
      if (cb2) { Issue.ok(R(cb2.closest('label') || cb2, 4), '残席チェック：保存済み'); await wait(2000); Issue.hide(); }
    }
    await wait(500);
  });

  /* 3 — Make */
  scene('make', async () => {
    Caption.step(3);
    skip('16:14');
    Caption.set('Make：シナリオ「予約の自動登録」 — Webhook で受け取り、残席を確認して、予約と参加者を Airtable へ');
    await Browser.newTab('make');
    Browser.nav('make', { url: 'https://us2.make.com/284611/scenarios/3918204/edit', title: '予約の自動登録 | Make', page: 'make', fav: 'make' });
    MK.show([1]);
    await wait(600);
    for (const ids of [[2], [3], [4, 9], [5], [6], [7], [8]]) { MK.show(ids); await wait(420); }
    await hover(MK.mod(1), 900);
    Caption.set('Router：残席 ≥ 人数 なら登録、満席ならお詫びのメール（フォームのチェックをすり抜けた同時申込みもここで止める）');
    await hover(MK.mod(3), 1400);
    await hover(MK.mod(9), 900);
    Caption.set('Airtable › Search Records：ツアー枠から、申込みの日付 × ツアーの 1 件（残席）');
    await click(MK.mod(2));
    MK.mod(2).classList.add('sel');
    MK.panel(2, 'Airtable — Search Records', [
      ['Base', MK.pill('maru earth 予約管理', 'at')],
      ['Table', MK.pill('ツアー枠', 'at')],
      ['Formula', `<span style="font-family:Consolas,monospace">AND(DATESTR({日付})='</span>${MK.pill('1. date')}<span style="font-family:Consolas,monospace">', {ツアー}='</span>${MK.pill('1. tour')}<span style="font-family:Consolas,monospace">')</span>`],
      ['Limit', '1'],
    ]);
    await wait(3900);
    await click($('#mkOk'));
    MK.closePanel();
    MK.mod(2).classList.remove('sel');
    Caption.set('Router のフィルター「空席あり」：残席 ≥ 男性 + 女性 + お子様');
    const flt = [...$$('#mkLines text')].find((t) => /空席あり/.test(t.textContent));
    await click(flt || MK.mod(3));
    MK.panel(3, 'Set up a filter — 空席あり', [
      ['Label', '空席あり'],
      ['Condition', `${MK.pill('2. 残席', 'at')} <span>Numeric operators: Greater than or equal to</span> ${MK.pill('sum(1. men; 1. women; 1. kids)', 'fn')}`],
    ]);
    await wait(3900);
    await click($('#mkOk'));
    MK.closePanel();
    Caption.set('Stripe：Checkout Session（mode: setup）— ツアー代金は現地払い。前日・当日のキャンセル料のためにカードだけ登録');
    await click(MK.mod(7));
    MK.mod(7).classList.add('sel');
    MK.panel(7, 'Stripe — Create a Checkout Session', [
      ['Mode', MK.pill('setup', 'st')],
      ['Customer email', MK.pill('1. email')],
      ['Success URL', '<span style="color:#6b5d84">（予約確認ページ）</span>'],
      ['Metadata › booking', MK.pill('4. 予約番号', 'at')],
    ]);
    await wait(2800);
    await click($('#mkOk'));
    MK.closePanel();
    MK.mod(7).classList.remove('sel');
    Caption.set('Gmail：予約確認メール — カード登録の URL、参加者ごとの安全問診（Tally）の URL、LINE 友だち追加');
    await click(MK.mod(8));
    MK.mod(8).classList.add('sel');
    MK.panel(8, 'Gmail — Send an Email', [
      ['To', MK.pill('1. email')],
      ['Subject', `【maru earth】ご予約を承りました（${MK.pill('4. 予約番号', 'at')}）`],
      ['Content', `${MK.pill('1. name')} 様 … カード登録：${MK.pill('7. url', 'st')} … 安全問診：${MK.pill('join(map(6. 参加者; Tally URL); 改行)', 'fn')}`],
    ]);
    await wait(3200);
    await click($('#mkOk'));
    MK.closePanel();
    MK.mod(8).classList.remove('sel');
    // the webhook's address → the plugin's settings
    Caption.set('Webhook の URL をコピーして、WordPress の 設定 › maru earth 予約連携 へ');
    await click(MK.mod(1));
    MK.panel(1, 'Webhooks — Custom webhook', [['Webhook', MK.pill('maru earth 予約（WordPress）')], ['URL', '<span class="pii" id="mkUrl">https://hook.us2.make.com/7k2m9xq4w8ybn3c5tfj6rhd1pz0vagle</span> <span style="color:#6d00cc">Copy address to clipboard</span>']]);
    await wait(900);
    await click($('#mkPanel .mk-pv span:last-child'));
    await Keycap.show(['Ctrl', 'C'], 400);
    await click($('#mkOk'));
    MK.closePanel();
    await Browser.clickTab('wp');
    await wpScreen('settings', { ms: 600 });
    const wb = WP.field('webhook');
    if (wb) { await clickUi(wb, { kind: 'text', ax: 0.2 }); WP.focus(wb, true); await Keycap.show(['Ctrl', 'V'], 500); wb.innerHTML = '<span class="pii">https://hook.us2.make.com/7k2m9xq4w8ybn3c5tfj6rhd1pz0vagle</span>'; WP.focus(wb, false); }
    await typeInto(WP.typeInto('base'), [{ direct: 'appR7mQ2xKz9LbN4c' }], { kps: 14 });
    WP.blur('base');
    const tk = WP.field('token');
    if (tk) { await clickUi(tk, { kind: 'text', ax: 0.2 }); WP.focus(tk, true); await Keycap.show(['Ctrl', 'V'], 500); tk.innerHTML = '<span class="pii">••••••••••••••••••••••••••••••••••••••••</span>'; WP.focus(tk, false); }
    Caption.set('Airtable のトークンは読み取り専用（残席の確認だけ）。登録・更新は Make 側の接続で行う');
    await click(WP.el('#submit'));
    await wpScreen('settings-saved', { ms: 600 });
    const ok = WP.el('#setting-error-settings_updated') || WP.el('.notice-success, .updated');
    if (ok) { Issue.ok(R(ok, 2), '設定を保存しました。'); await wait(2400); Issue.hide(); }
    await Browser.clickTab('make');
    Caption.set('シナリオを ON（Immediately as data arrives）：申込みが届いたらすぐに実行');
    await click($('#mkTog'));
    $('#mkTog').classList.add('on');
    await wait(1200);
    Caption.set('満席ルート：Router の「満席」→ お詫びのメール（別の日程・時間帯のご案内）。台帳には登録しない');
    await hover(MK.mod(9), 1800);
    await wait(900);
  });

  /* 4 — a test booking, the participants */
  scene('test', async () => {
    Caption.step(4);
    skip('16:41');
    Caption.set('テスト予約：ツアー予約ページから 11/14（土）SUP & シュノーケリング 午前・大人 2 名と子ども 1 名');
    await Browser.newTab('site');
    await sitePage('reservation', '/reservation/', { title: 'ツアー予約 | maru earth' });
    mark('form');
    const f = form();
    if (f) await Store.scrollToEl(f, 120, 900);
    await imeType(fld('name'), JA.name, { pii: true });
    await imeType(fld('kana'), JA.kana, { pii: true });
    const tels = form() ? [...form().querySelectorAll('.mwform-tel-field input')] : [];
    for (let i = 0; i < tels.length; i++) await inputType(tels[i], BOOK.tel[i], { pii: true, kps: 11 });
    await inputType(fld('mailaddress'), BOOK.email, { pii: true, kps: 13 });
    await inputType(fld('nationality'), '日本', { kps: 6 });
    await inputType(fld('tourdate'), BOOK.date, { kps: 9 });
    if (radio('tourmenu', TOUR)) await Store.scrollToEl(radio('tourmenu', TOUR), 300, 700);
    await pickRadio('tourmenu', TOUR);
    Caption.set('到着・出発のフェリー、人数、言語・経験・参加条件、参加者全員の年齢と足のサイズ');
    await inputType(fld('arrivaldate'), BOOK.arrival, { kps: 12 });
    await pickSelect('arrivalferry', BOOK.ferryIn);
    await inputType(fld('departuredate'), BOOK.depart, { kps: 12 });
    await pickSelect('departureferry', BOOK.ferryOut);
    if (fld('numberOfMen')) await Store.scrollToEl(fld('numberOfMen'), 260, 700);
    await inputType(fld('numberOfMen'), String(BOOK.men));
    await inputType(fld('numberOfWomen'), String(BOOK.women));
    await inputType(fld('numberOfKids'), String(BOOK.kids));
    await pickRadio('language', '全員が日本語か英語を話せる');
    await pickRadio('snorkel', '1人以上は経験あり');
    await pickRadio('over60', 'いない');
    await pickRadio('over75kg', 'いない');
    if (fld('age')) await Store.scrollToEl(fld('age'), 260, 700);
    await inputType(fld('age'), BOOK.ages.join(', '), { kps: 8 });
    await wait(500);
    await inputType(fld('footsize'), BOOK.feet.join(', '), { kps: 8 });
    await wait(700);
    const btn = form() && form().querySelector('[name="submitConfirm"]');
    await click(btn);
    Browser.loading('site', true); await wait(600);
    confirmView(Store.doc);
    Browser.loading('site', false);
    await Store.scroll(0, 600);
    Caption.set('確認画面（MW WP Form）：残席チェックを通過（残席 8・申込 3 名）');
    await Store.scrollToEl(form(), 100, 900);
    await wait(2400);
    const rows = form() ? [...form().querySelectorAll('table tr')] : [];
    for (const tr of rows.filter((x, i) => i % 3 === 0)) { await Store.scrollToEl(tr, 260, 650); await wait(550); }
    const send = form() && form().querySelector('[name="submit"]');
    if (send) await Store.scrollToEl(send, 500, 900);
    await click(send);
    Browser.loading('site', true); await wait(700);
    completeView(Store.doc);
    Browser.loading('site', false);
    await Store.scroll(0, 500);
    await wait(900);
    // Make runs
    Caption.set('Make：Webhook が予約データを受け取り、シナリオが実行された');
    await Browser.clickTab('make');
    MK.running(true);
    for (const [id, n] of [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1]]) { MK.bubble(id, n); await wait(640); }
    MK.running(false);
    await wait(500);
    Caption.set('Webhook の受信データ（バンドル）：ツアー・日付・人数・参加者（年齢・足のサイズ）');
    await click($('#mkCanvas .mk-mod[data-m="1"] .mk-bub'));
    MK.panel(1, 'Webhooks — 1 bundle', [
      ['tour', esc(TOUR)], ['date', '2026-11-14'], ['men / women / kids', '1 / 1 / 1'],
      ['participants', '[ { age: 38, foot: 27 }, { age: 36, foot: 24 }, { age: 7, foot: 19 } ]'], ['email', `<span class="pii">${esc(BOOK.email)}</span>`],
    ]);
    await wait(3200);
    await click($('#mkOk'));
    MK.closePanel();
    await Browser.clickTab('airtable');
    AT.add('bookings', { no: BOOK.no, slot: `2026/11/14 ${TOUR}`, name: BOOK.name, email: BOOK.email, people: 3, fee: BOOK.fee, status: '仮予約' });
    recompute();
    await atTab('people');
    AT.add('people', { booking: BOOK.no, idx: 1, age: 38, kind: '大人', foot: 27, q: '未回答' });
    await wait(900);
    Caption.issue('参加者が 1 名だけ', '3 名で申し込んだのに、参加者テーブルには 1 人目（38 歳）しか登録されていない');
    Issue.show(R(() => $('#atGrid'), -2), '参加者 1 名（3 名のはず）');
    await wait(2800);
    Issue.hide();
    await Browser.clickTab('make');
    await click(MK.mod(5));
    MK.mod(5).classList.add('warn');
    MK.panel(5, 'Iterator', [['Array', `<span id="mkArr">${MK.pill('1. participants[1]')}</span>`, 'arr']]);
    Issue.show(R(() => $('#mkPanel [data-k="arr"]'), 3), 'participants[1]：配列の 1 件目だけ');
    await wait(2600);
    Issue.hide();
    const arr = $('#mkPanel [data-k="arr"]');
    await click(arr, { kind: 'text' });
    arr.classList.add('focus');
    await Keycap.show(['Backspace'], 400);
    $('#mkArr').innerHTML = MK.pill('1. participants[]', 'new');
    arr.classList.remove('focus');
    Caption.fixed('Iterator の配列を participants[]（配列全体）に：参加者 1 人ずつ繰り返す');
    await wait(1600);
    await click($('#mkOk'));
    MK.closePanel();
    MK.mod(5).classList.remove('warn');
    Caption.set('テストの予約と参加者を消して、同じデータで再実行（Webhook の履歴から Replay）');
    await Browser.clickTab('airtable');
    AT.tables.people.rows = [];
    AT.render('people');
    AT.tables.bookings.rows.pop();
    recompute();
    await Browser.clickTab('make');
    MK.clearBubbles();
    await click($('#mkRun'));
    MK.running(true);
    for (const [id, n] of [[1, 1], [2, 1], [3, 1], [4, 1], [5, 3], [6, 3], [7, 1], [8, 1]]) { MK.bubble(id, n); await wait(640); }
    MK.running(false);
    await Browser.clickTab('airtable');
    AT.add('bookings', { no: BOOK.no, slot: `2026/11/14 ${TOUR}`, name: BOOK.name, email: BOOK.email, people: 3, fee: BOOK.fee, status: '仮予約', q: '0 / 3' });
    recompute();
    BOOK.ages.forEach((a, i) => AT.tables.people.rows.push({ booking: BOOK.no, idx: i + 1, age: +a, kind: +a <= 12 ? '子ども' : '大人', foot: +BOOK.feet[i], q: '未回答', _new: true }));
    AT.render('people');
    Caption.fixed('参加者 3 名（38・36・7 歳、足のサイズ 27・24・19）が登録された');
    Issue.ok(R(() => $('#atGrid'), -2), '参加者 3 名');
    await wait(2400);
    Issue.hide();
    for (let i = 0; i < 3; i++) await hover(AT.cell(i, 'kind'), 600);
    Issue.ok(R(() => AT.cell(2, 'kind'), 3), '7 歳 → 子ども（料金・ライフジャケットのサイズ）');
    await wait(2200);
    Issue.hide();
    await atTab('slots');
    const r1 = slotRow('2026/11/14', TOUR);
    Issue.ok(R(() => AT.row(r1), 1), '予約人数 3 → 残席 5');
    await wait(2000);
    Issue.hide();
  });

  /* 5 — the confirmation e-mail, the card, the safety questionnaire */
  scene('mail', async () => {
    Caption.step(5);
    skip('17:03');
    Caption.set('予約確認メール（Gmail）：予約内容・料金・キャンセル規定、カード登録と、参加者ごとの安全問診の URL');
    const html = `<p><span class="pii">${esc(BOOK.name)}</span> 様</p><p>maru earth のツアーにお申込みいただき、ありがとうございます。仮予約を承りました。</p>
      <p>予約番号：${BOOK.no}<br>ツアー：${esc(TOUR)}（10:00〜12:30）<br>日程：2026年11月14日（土）<br>人数：大人 2 名・子ども 1 名<br>料金：${'24,200'}円（当日、現地でお支払いください）</p>
      <p>■ キャンセル料のためのカード登録（Stripe）<br><a id="mlStripe" style="color:#1a73e8">カードを登録する</a></p>
      <p>■ 安全問診（参加者お一人ずつ・ツアー前日までにご回答ください）<br><a id="mlTally1" style="color:#1a73e8">参加者 1（38歳）</a>　<a id="mlTally2" style="color:#1a73e8">参加者 2（36歳）</a>　<a style="color:#1a73e8">参加者 3（7歳）</a></p>
      <p>■ 当日のご連絡は LINE で（友だち追加）<br><a style="color:#1a73e8">https://lin.ee/m4ruEa7</a></p>
      <p>キャンセル規定：前日 50％・当日／無断 100％<br>maru earth　<span class="pii">${SITE}/</span></p>`;
    Mail.add({ from: 'maru earth', addr: 'info@' + MARU.HOST, to: BOOK.email, subject: `【maru earth】ご予約を承りました（${BOOK.no}）`, snippet: '仮予約を承りました。', html, time: window.Win11.fmt.time(), label: 'ツアー予約' });
    await Browser.newTab('mail');
    Browser.nav('mail', { url: 'https://mail.google.com/mail/u/0/#inbox', title: '受信トレイ (1) - Gmail', page: 'mail', fav: 'gmail' });
    Mail.render({ newIdx: 0 });
    await wait(500);
    await click(Mail.row(0));
    Mail.list[0].read = true;
    Mail.render({ open: 0 });
    await wait(1500);
    for (const p of $$('#wmText p')) { await hover(p, 950, { ax: 0.3 }); }
    Issue.ok(() => screenRect($('#wmText')), '料金 24,200円（大人 8,800円 × 2・子ども 6,600円）');
    await wait(2400);
    Issue.hide();
    // the card
    Caption.set('「カードを登録する」→ Stripe Checkout（テスト環境・セットアップモード）。代金は請求されない');
    await click($('#mlStripe'));
    await Browser.newTab('stripe');
    $('#sxPage').innerHTML = PAY.html({ desc: 'キャンセル料のお支払い用', email: BOOK.email, holder: 'NANAKO MIYAZATO' });
    Browser.nav('stripe', { url: 'https://checkout.stripe.com/c/pay/cs_test_c1Xk8Qw…', title: 'maru earth', page: 'stripe', fav: 'stripe' });
    await wait(700);
    await K.typeInput($('#sxNum'), '4242 4242 4242 4242', { kps: 16 });
    await K.typeInput($('#sxExp'), '12 / 28', { kps: 10 });
    await K.typeInput($('#sxCvc'), '123', { kps: 8 });
    await click($('#sxSave'));
    await wait(600);
    PAY.done();
    await wait(1100);
    await Browser.clickTab('airtable');
    await atTab('bookings');
    const bi = AT.tables.bookings.rows.findIndex((r) => r.no === BOOK.no);
    AT.set('bookings', bi, 'card', true);
    Caption.set('Stripe の Webhook（setup_intent.succeeded）→ Make → 予約の「カード登録」に ✓');
    Issue.ok(R(() => AT.cell(bi, 'card'), 3), 'カード登録済み');
    await wait(1800);
    Issue.hide();
    // the questionnaire
    Caption.set('参加者ごとの安全問診（Tally）：予約番号と参加者は URL から入った状態。泳力・持病・体調・参加条件');
    await Browser.clickTab('mail');
    await click($('#mlTally1'));
    await Browser.newTab('tally');
    $('#tlPage').innerHTML = TALLY.html({ no: BOOK.no, who: '参加者 1（38歳・大人）', tour: '11/14 SUP & シュノーケリング 午前' });
    Browser.nav('tally', { url: `https://tally.so/r/w7Kx2p?booking=${BOOK.no}&p=1`, title: '安全問診（ツアー参加者ごと）', page: 'tally', fav: 'tally' });
    await wait(700);
    for (const o of ['泳げる', 'ない', '特にない', 'ガイドの指示に従い、ライフジャケットを着用します', '体調がすぐれない場合は参加を見合わせます']) {
      const op = TALLY.pick(o);
      if (op) { await click(op); op.classList.add('on'); }
    }
    await click($('#tlSend'));
    TALLY.done();
    await wait(900);
    await Browser.clickTab('airtable');
    await atTab('people');
    AT.set('people', 0, 'q', '回答済');
    AT.set('people', 0, 'tally', 'rec8Hq2Lm1Zx');
    Issue.ok(R(() => AT.row(0), 1), '参加者 1：安全問診 回答済（1 / 3）');
    await wait(2000);
    Issue.hide();
    AT.tables.bookings.rows[bi].q = '1 / 3';
    Caption.set('参加者 2 の問診も（同じフォーム・URL の参加者番号だけ違う）。持病「ある」→ ガイドに共有');
    await Browser.clickTab('mail');
    await click($('#mlTally2'));
    await Browser.clickTab('tally');
    $('#tlPage').innerHTML = TALLY.html({ no: BOOK.no, who: '参加者 2（36歳・大人）', tour: '11/14 SUP & シュノーケリング 午前' });
    Browser.nav('tally', { url: `https://tally.so/r/w7Kx2p?booking=${BOOK.no}&p=2`, title: '安全問診（ツアー参加者ごと）' });
    await wait(700);
    for (const o of ['少し泳げる', 'ある', 'ある（下に記入）', 'ガイドの指示に従い、ライフジャケットを着用します', '体調がすぐれない場合は参加を見合わせます']) {
      const op = TALLY.pick(o);
      if (op) { await click(op); op.classList.add('on'); }
    }
    await click($('#tlSend'));
    TALLY.done();
    await wait(800);
    await Browser.clickTab('airtable');
    AT.set('people', 1, 'q', '回答済');
    AT.set('people', 1, 'tally', 'recQ4nT7vB9s');
    Issue.ok(R(() => AT.row(1), 1), '参加者 2：回答済（持病あり → 当日ガイドが確認）');
    await wait(2400);
    Issue.hide();
    AT.tables.bookings.rows[bi].q = '2 / 3';
    // LINE: the guest adds the shop and sends the booking number → Make (LINE の Webhook) → the booking gets the LINE user
    Caption.set('LINE 友だち追加 → 予約番号を送ると、Make（LINE の Webhook）が予約に LINE ユーザーを紐付け：当日の連絡は LINE で');
    await atTab('bookings');
    await hover(AT.head('line'), 1200);
    AT.set('bookings', bi, 'line', true);
    Issue.ok(R(() => AT.cell(bi, 'line'), 3), 'LINE 紐付け済み（予約番号 ' + BOOK.no + '）');
    await wait(2600);
    Issue.hide();
    await hover(AT.cell(bi, 'q'), 1200);
  });

  /* 6 — the seats, double booking */
  scene('seats', async () => {
    Caption.step(6);
    skip('17:21');
    Caption.set('定員超過のテスト：同じ 11/14 SUP & シュノーケリング 午前（残席 5）に、大人 4 名・子ども 2 名の 6 名で申込み');
    await Browser.clickTab('site');
    await sitePage('reservation', '/reservation/', { title: 'ツアー予約 | maru earth' });
    if (form()) await Store.scrollToEl(form(), 120, 700);
    await imeType(fld('name'), JA.name2, { pii: true });
    await inputType(fld('tourdate'), BOOK.date, { kps: 12 });
    if (radio('tourmenu', TOUR)) await Store.scrollToEl(radio('tourmenu', TOUR), 300, 600);
    await pickRadio('tourmenu', TOUR);
    if (fld('numberOfMen')) await Store.scrollToEl(fld('numberOfMen'), 260, 600);
    await inputType(fld('numberOfMen'), String(BOOK2.men));
    await inputType(fld('numberOfWomen'), String(BOOK2.women));
    await inputType(fld('numberOfKids'), String(BOOK2.kids));
    const btn = form() && form().querySelector('[name="submitConfirm"]');
    if (btn) await Store.scrollToEl(btn, 500, 600);
    await click(btn);
    Browser.loading('site', true); await wait(600);
    confirmView(Store.doc);
    Browser.loading('site', false);
    await Store.scrollToEl(form(), 100, 700);
    Caption.issue('定員超過', '残席 5 に 6 名なのに、確認画面へ進めてしまった（このまま送信すると定員オーバー）');
    Issue.show(R(() => form() && form().querySelector('table')), '6 名で確認画面へ');
    await wait(3800);
    Issue.hide();
    // the cause: the children are not counted
    await D.Win.switchTo('code');
    await Code.openFile(F.RULE_PATH, { top: 0 });
    const pl = Code.findLine(/\$people = /);
    Issue.show(() => { const e = Code.lineEl(pl); return e ? screenRect(e.querySelector('.lc') || e) : null; }, '人数 = 男性 + 女性（お子様の人数がない）');
    await wait(2600);
    Issue.hide();
    await Code.overwrite("(int) $this->Data->get( 'numberOfWomen' );", [{ direct: "(int) $this->Data->get( 'numberOfWomen' ) + (int) $this->Data->get( 'numberOfKids' );" }], { kps: 24 });
    await Code.save();
    Caption.set('本番へ反映（inc/ だけ）');
    await Code.panel(true);
    await Term.run('rsync -az inc/ maruearth:public_html/wp-content/plugins/maru-booking/inc/', ['<span class="tdim">sending incremental file list</span>', 'class-seats-rule.php', '<span class="tdim">sent 1,284 bytes  received 47 bytes</span>'], { kps: 24 });
    await wait(500);
    await D.Win.switchTo('browser');
    const back = form() && form().querySelector('[name="submitBack"]');
    await click(back);
    Browser.loading('site', true); await wait(500);
    await sitePage('reservation', '/reservation/', { title: 'ツアー予約 | maru earth', after: 200 });
    for (const [n, v] of [['tourdate', BOOK.date], ['numberOfMen', '2'], ['numberOfWomen', '2'], ['numberOfKids', '2']]) { const i = fld(n); if (i) i.value = v; }
    const rr = radio('tourmenu', TOUR); if (rr) rr.checked = true;
    const ni = fld('name'); if (ni) { ni.value = BOOK2.name; ni.classList.add('maru-pii-in'); }
    Browser.loading('site', false);
    const btn2 = form() && form().querySelector('[name="submitConfirm"]');
    if (btn2) await Store.scrollToEl(btn2, 500, 600);
    await click(btn2);
    Browser.loading('site', true); await wait(600);
    Browser.loading('site', false);
    const err = fieldError('tourmenu', 'この回の残りは 5 名です。人数か日程・時間帯を変更してください。');
    if (err) await Store.scrollToEl(err, 300, 800);
    Caption.fixed('お子様の人数も数えるように：6 名は「この回の残りは 5 名です」で確認画面へ進めない');
    Issue.ok(R(() => err), '残り 5 名のエラー');
    await wait(3600);
    Issue.hide();
  });

  /* 7 — a cancellation */
  scene('cancel', async () => {
    Caption.step(7);
    skip('17:38');
    // a change of date: the booking moves to another slot, both slots' seats follow
    Caption.set('予約変更のテスト：ME-1104-0006（2 名）を 11/15 カヤック 午前 → 11/14 カヤック 午後 へ（LINE でのご相談を想定）');
    await Browser.clickTab('airtable');
    await atTab('bookings');
    const ci = AT.tables.bookings.rows.findIndex((r) => r.no === 'ME-1104-0006');
    await hover(AT.row(ci), 900);
    await click(AT.cell(ci, 'slot'));
    await wait(700);
    AT.set('bookings', ci, 'slot', '2026/11/14 カヤック & シュノーケリング：午後');
    await wait(900);
    recompute();
    await atTab('slots');
    const ka = slotRow('2026/11/14', 'カヤック & シュノーケリング：午後'), kb = slotRow('2026/11/15', 'カヤック & シュノーケリング：午前');
    recompute();
    Caption.set('ツアー枠の予約人数と残席は、リンクとロールアップなので自動で入れ替わる（11/14 午後 残席 4・11/15 午前 残席 6）');
    Issue.ok(R(() => AT.row(ka), 1), '11/14 カヤック 午後：残席 6 → 4');
    await wait(2400);
    Issue.ok(R(() => AT.row(kb), 1), '11/15 カヤック 午前：残席 4 → 6');
    await wait(2400);
    Issue.hide();
    Caption.set('キャンセルのテスト：テスト予約を「キャンセル」に（キャンセル日 11/13 ＝ ツアーの前日）');
    await atTab('bookings');
    const bi = AT.tables.bookings.rows.findIndex((r) => r.no === BOOK.no);
    await click(AT.cell(bi, 'status'));
    AT.set('bookings', bi, 'status', 'キャンセル');
    AT.set('bookings', bi, 'cxl', '¥12,100');
    Issue.ok(R(() => AT.cell(bi, 'cxl'), 3), '前日：料金の 50％ = 12,100円');
    await wait(2200);
    Issue.hide();
    recompute();
    await atTab('slots');
    const r1 = slotRow('2026/11/14', TOUR);
    Caption.issue('残席が戻らない', 'キャンセルしたのに、ツアー枠の予約人数は 3・残席 5 のまま（キャンセルした予約も数えている）');
    Issue.show(R(() => AT.row(r1), 1), '残席 5 のまま');
    await wait(2800);
    Issue.hide();
    await click(AT.head('booked'));
    const pop = AT.field('booked', { name: '予約人数', type: 'rollup', typeName: 'ロールアップ', body: '<div class="at-fe-lab">リンク：予約 › フィールド：人数 › 集計：SUM(values)</div><div class="at-fe-lab">条件に合うレコードだけを集計</div><div id="atCond"></div>', ok: '保存' });
    await wait(600);
    $('#atCond', pop).innerHTML = '<div class="at-fe-cond added"><span>ステータス</span><span>が次ではない</span><span>キャンセル</span></div>';
    await hover($('#atCond .at-fe-cond', pop), 1200);
    await click($('#atFeOk'));
    AT.closeField();
    AT.rollupFilter = true;
    recompute();
    await wait(600);
    Caption.fixed('ロールアップを「ステータスがキャンセルではない予約」だけに：予約人数 0・残席 8 に戻った');
    Issue.ok(R(() => AT.row(r1), 1), '残席 8');
    await wait(2400);
    Issue.hide();
    // the cancellation mail (Make: ステータスがキャンセルになった予約 → Gmail)
    Caption.set('キャンセル受付のメール（Make の別シナリオ：ステータスが「キャンセル」になった予約）');
    Mail.add({ from: 'maru earth', addr: 'info@' + MARU.HOST, to: BOOK.email, subject: `【maru earth】キャンセルを承りました（${BOOK.no}）`, snippet: 'キャンセル料 12,100円', html: `<p><span class="pii">${esc(BOOK.name)}</span> 様</p><p>ご予約（${BOOK.no}・2026年11月14日 ${esc(TOUR)}）のキャンセルを承りました。</p><p>前日のキャンセルのため、キャンセル料はご予約料金の 50％、12,100円です。ご登録のカードにご請求いたします。</p><p>またのご利用をお待ちしております。<br>maru earth　<span class="pii">${SITE}/</span></p>`, time: window.Win11.fmt.time(), label: 'キャンセル' });
    await Browser.clickTab('mail');
    Mail.render({ newIdx: 0 });
    await wait(500);
    await click(Mail.row(0));
    Mail.list[0].read = true;
    Mail.render({ open: 0 });
    await wait(1200);
    Issue.ok(() => screenRect($('#wmText')), 'キャンセル料 12,100円（前日 50％）');
    await wait(2600);
    Issue.hide();
  });

  /* 8 — the live site */
  scene('live', async () => {
    Caption.allDone();
    Caption.set('公開中のサイト：ツアーメニューとツアー予約（申込みは予約台帳・確認メール・カード登録・安全問診まで自動）');
    await Browser.clickTab('site');
    await sitePage('home', '/', { after: 2200 });
    mark('live');
    await Store.scroll(900, 1800);
    await wait(1000);
    await Store.scroll(1900, 1800);
    await wait(1000);
    await sitePage('tourmenu', '/tourmenu/', { title: 'ツアーメニュー | maru earth', after: 900 });
    await Store.scroll(700, 1800);
    await wait(1900);
    await Store.scroll(1500, 1800);
    await wait(1900);
    await sitePage('reservation', '/reservation/', { title: 'ツアー予約 | maru earth', after: 800 });
    await Store.scroll(500, 1400);
    await wait(900);
    Caption.set('スマートフォン（幅 390px）：予約フォームも同じ項目で');
    await Keycap.show(['Ctrl', 'Shift', 'M'], 600);
    Store.device(true);
    await Store.loadSp('reservation');
    MARU.blurLinks(Store.spDoc);
    await wait(1500);
    await Store.scroll(700, 1600, true);
    await wait(2200);
    await Store.scroll(1500, 1600, true);
    await wait(2200);
    await Keycap.show(['Ctrl', 'Shift', 'M'], 500);
    Store.device(false);
    Caption.set('maru earth：予約フォーム × Airtable・Make・Stripe・Tally — 空席管理・二重予約防止・参加者ごとの安全問診');
    await wait(5200);
    Caption.hide();
  });

  /* ============================================================ setup */
  function seed() {
    const T = (date, tour, time, cap, base) => ({ date, tour, time, cap, base, booked: base, left: '' });
    AT.tables.slots.rows = [
      T('2026/11/14', TOUR, '10:00〜12:30', 8, 0), T('2026/11/14', 'SUP & シュノーケリング：午後', '13:00〜15:30', 8, 2),
      T('2026/11/14', 'カヤック & シュノーケリング：午前', '10:00〜12:30', 6, 4), T('2026/11/14', 'カヤック & シュノーケリング：午後', '13:00〜15:30', 6, 0),
      T('2026/11/14', 'ビーチエントリーシュノーケリング：午前', '10:00〜11:30', 10, 3), T('2026/11/14', 'SUP：サンセット', '17:00〜18:30', 6, 6),
      T('2026/11/15', TOUR, '10:00〜12:30', 8, 5), T('2026/11/15', 'カヤック & シュノーケリング：午前', '10:00〜12:30', 6, 2),
    ];
    const B = (no, slot, name, people, fee, status) => ({ no, slot, name, email: '••••@••••', people: 0, shown: people, fee, status, card: status === '確定', q: '' });
    // the bookings before this system (entered by hand): counted in 予約人数 through `base`
    AT.tables.bookings.rows = [
      B('ME-1104-0001', '2026/11/14 SUP & シュノーケリング：午後', '••• •••', 2, 17600, '確定'),
      B('ME-1104-0002', '2026/11/14 カヤック & シュノーケリング：午前', '••• •••', 4, 30800, '確定'),
      B('ME-1104-0003', '2026/11/14 ビーチエントリーシュノーケリング：午前', '••• •••', 3, 17500, '確定'),
      B('ME-1104-0004', '2026/11/14 SUP：サンセット', '••• •••', 6, 35000, '確定'),
      B('ME-1104-0005', '2026/11/15 SUP & シュノーケリング：午前', '••• •••', 5, 40000, '確定'),
      B('ME-1104-0006', '2026/11/15 カヤック & シュノーケリング：午前', '••• •••', 2, 17600, '確定'),
    ].map((b) => ({ ...b, people: b.shown }));
    AT.tables.slots.rows.forEach((r) => { r.base = 0; });
    AT.tables.people.rows = [];
    AT.formulaOn = false;
    AT.rollupFilter = false;
    // booked from the bookings (no base now: every earlier booking is in the table)
    AT.tables.slots.rows.forEach((r) => { r.booked = AT.tables.bookings.rows.filter((b) => b.slot === `${r.date} ${r.tour}`).reduce((a, b) => a + b.people, 0); });
  }
  K.run({
    scenes: SCENES,
    warm: ['home', 'reservation'],
    fontText: JSON.stringify(JA) + F.REQ + F.AIRTABLE + F.MAKE + BOOK.name + BOOK2.name + 'ご予約を承りました安全問診カードの登録保存送信泳げる特にない',
    async prepare() {
      seed();
      const tree = [['docs', 'dir', 1], ['docs/airtable.md'], ['docs/make-scenario.md'], ['docs/requirements.md'], ['inc', 'dir', 1], ['inc/airtable.php'], ['inc/class-seats-rule.php'], ['inc/send.php'], ['inc/settings.php'], ['maru-booking.php'], ['README.md']];
      Code.init(F.files, tree);
      Code.show('README.md', { top: 0 });
      Term.prompt = 'PS C:\\dev\\maru-booking> ';
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'airtable', title: 'maru earth 予約管理: ツアー枠 - Airtable', url: 'https://airtable.com/appR7mQ2xKz9LbN4c/tblT0ur5lotsMx2/viwGr1d', page: 'airtable', fav: 'airtable' });
      Browser.addTab({ id: 'wp', title: WP.title('plugins'), url: MARU.url(WP.url('plugins')), page: 'wp', fav: 'wp' }, { activate: false });
      await WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
      await WP.show('plugins');
      MARU.blurLinks(WP.doc('plugins'));
      Browser.activate('airtable');
      AT.render('slots');
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
