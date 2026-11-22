/*
 * The parts of this video on top of the shared kit (shared/kit/kit.js), the real WordPress screens
 * (shared/wordpress/wp-frame.js, js/wp-snapshot.js) and the captured live site (js/site-snapshot.js):
 *   - tab icons: the site's own favicon (from the snapshot), Airtable / Make / Tally / Stripe's own favicons
 *     (assets/brand, tools/snapshots/wp-maruearth-booking/fetch-brand.js), Gmail's (shared/favicons)
 *   - AT   the Airtable base 「maru earth 予約管理」 (grid view of ツアー枠 / 予約 / 参加者, the field editor) — RECONSTRUCTED
 *   - MK   the Make scenario 「予約の自動登録」 (modules, routes, the run bubbles, a module's mapping panel) — RECONSTRUCTED
 *   - PAY  Stripe Checkout in setup mode (a card saved for the cancellation fee) — RECONSTRUCTED
 *   - TALLY the safety questionnaire (one per participant, pre-filled booking / participant) — RECONSTRUCTED
 *   - Mail the shop's and the guest's inbox (Gmail, js/gmail.js)
 *   - MARU.blurLinks(doc): every place the site's own address shows inside a screen is blurred (the user's request);
 *     the address bar is blurred through {{…}} (Kit.Browser.showUrl), see MARU.url()
 * These services need a login, so their screens are rebuilt; names, colours, icons and the wording follow the real apps.
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit;
  const { $, $$, esc } = D;
  const { Browser } = K;
  const HOST = 'zamami-maruearth.com';

  /* ---------------------------------------------------------------- favicons */
  const fav = (src) => `<img class="br-fav img" src="${src}" alt="">`;
  const siteIcon = (window.SITE_SNAPSHOT && window.SITE_SNAPSHOT.favicon) || '';
  Browser.FAV.store = siteIcon ? fav(siteIcon) : Browser.FAV.dev;
  Browser.FAV.wp = Browser.FAV.store;
  Browser.FAV.airtable = fav('assets/brand/airtable.ico');
  Browser.FAV.make = fav('assets/brand/make.ico');
  Browser.FAV.tally = fav('assets/brand/tally.svg');
  Browser.FAV.stripe = fav('assets/brand/stripe.svg');

  /* ---------------------------------------------------------------- the site's address, blurred */
  const MARU = {
    HOST,
    /** an address of the site for the address bar: host and path blurred ({{…}} → .pii in Kit.Browser.showUrl) */
    url(u) {
      const m = String(u).match(/^(https?:\/\/)([^/]+)(\/?)(.*)$/);
      if (!m) return u;
      return `${m[1]}{{${m[2]}}}${m[3]}${m[4] ? `{{${m[4]}}}` : ''}`;
    },
    /** wraps every text in `doc` that contains the site's address (and inputs holding it) in the blur */
    blurLinks(doc) {
      if (!doc || !doc.body || doc.__maruBlur) return;
      doc.__maruBlur = true;
      if (!doc.getElementById('maru-pii')) {
        const s = doc.createElement('style'); s.id = 'maru-pii';
        s.textContent = '.pii { filter: blur(5px); } .maru-pii-in { filter: blur(4px); }';
        (doc.head || doc.body).appendChild(s);
      }
      const re = /zamami-maruearth\.com[^\s"'<>）)]*/;
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const hits = [];
      while (walker.nextNode()) if (re.test(walker.currentNode.nodeValue)) hits.push(walker.currentNode);
      for (const n of hits) {
        const parts = n.nodeValue.split(/((?:https?:\/\/)?(?:[\w.-]+@)?zamami-maruearth\.com[^\s"'<>）)]*)/);
        const frag = doc.createDocumentFragment();
        parts.forEach((p, i) => { if (!p) return; if (i % 2) { const s = doc.createElement('span'); s.className = 'pii'; s.textContent = p; frag.appendChild(s); } else frag.appendChild(doc.createTextNode(p)); });
        n.replaceWith(frag);
      }
      doc.querySelectorAll('input, textarea').forEach((i) => { if (re.test(i.value || '') || re.test(i.getAttribute('value') || '')) i.classList.add('maru-pii-in'); });
    },
  };

  /* ================================================================ AIRTABLE */
  const AT_ICON = {
    text: '<path d="M4 6h16M4 12h10M4 18h13"/>', date: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', num: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/>',
    formula: '<path d="M10 4h7M7 20c3 0 3-3 4-8s1-8 4-8M6 11h8"/>', rollup: '<path d="M5 5h14v4H5zM5 13h6v6H5zM15 13l4 3-4 3"/>', select: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', check: '<path d="M4 4h16v16H4zM8 12l3 3 5-6"/>', money: '<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>', mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>', phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z"/>', auto: '<path d="M4 6h10M4 12h16M4 18h7M17 3v6M14 6h6"/>',
  };
  const ati = (t) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${AT_ICON[t] || AT_ICON.text}</svg>`;
  const yen = (n) => (n == null || n === '' ? '' : '¥' + Number(n).toLocaleString('ja-JP'));
  const SEL_COLOR = { '仮予約': '#ffeab6', '確定': '#d1f7c4', 'キャンセル': '#ffdce5', '未回答': '#eeeeee', '回答済': '#d1f7c4', '大人': '#d0f0fd', '子ども': '#ffdaf6' };
  const AT = {
    cur: 'slots',
    tables: {
      slots: { name: 'ツアー枠', fields: [
        { k: 'date', n: '日付', t: 'date', w: 120 }, { k: 'tour', n: 'ツアー', t: 'select', w: 300 }, { k: 'time', n: '時間', t: 'text', w: 110 },
        { k: 'cap', n: '定員', t: 'num', w: 80 }, { k: 'booked', n: '予約人数', t: 'rollup', w: 110 }, { k: 'left', n: '残席', t: 'formula', w: 90 },
      ], rows: [] },
      bookings: { name: '予約', fields: [
        { k: 'no', n: '予約番号', t: 'auto', w: 130 }, { k: 'slot', n: 'ツアー枠', t: 'link', w: 290 }, { k: 'name', n: '代表者', t: 'text', w: 120, pii: true },
        { k: 'email', n: 'メール', t: 'mail', w: 200, pii: true }, { k: 'people', n: '人数', t: 'num', w: 70 }, { k: 'fee', n: '料金', t: 'money', w: 100 },
        { k: 'status', n: 'ステータス', t: 'select', w: 110 }, { k: 'card', n: 'カード登録', t: 'check', w: 96 }, { k: 'line', n: 'LINE', t: 'check', w: 76 }, { k: 'q', n: '安全問診', t: 'rollup', w: 96 }, { k: 'cxl', n: 'キャンセル料', t: 'formula', w: 110 },
      ], rows: [] },
      people: { name: '参加者', fields: [
        { k: 'booking', n: '予約', t: 'link', w: 130 }, { k: 'idx', n: 'No.', t: 'num', w: 60 }, { k: 'age', n: '年齢', t: 'num', w: 70 },
        { k: 'kind', n: '区分', t: 'select', w: 90 }, { k: 'foot', n: '足のサイズ', t: 'num', w: 100 }, { k: 'q', n: '安全問診', t: 'select', w: 100 }, { k: 'tally', n: 'Tally 回答', t: 'text', w: 150 },
      ], rows: [] },
    },
    shell() {
      return `<div class="at">
        <div class="at-top"><span class="at-logo"><img src="assets/brand/airtable.ico" alt=""></span><b class="at-base">maru earth 予約管理</b><span class="at-caret">▾</span>
          <nav class="at-nav"><span class="on">データ</span><span>オートメーション</span><span>インターフェイス</span><span>フォーム</span></nav>
          <span class="at-share">共有</span><span class="at-av">M</span></div>
        <div class="at-tabs" id="atTabs"></div>
        <div class="at-bar"><span class="at-view">${ati('select')}グリッドビュー ▾</span><span>フィールドを非表示</span><span>フィルター</span><span>グループ</span><span>並べ替え</span><span>色</span><span class="at-find">🔍</span></div>
        <div class="at-grid" id="atGrid"></div>
        <div class="at-pop" id="atPop"></div>
      </div>`;
    },
    tabs() {
      $('#atTabs').innerHTML = Object.entries(this.tables).map(([k, t]) => `<span class="at-tab${k === this.cur ? ' on' : ''}" data-at="${k}">${esc(t.name)}${k === this.cur ? ' ▾' : ''}</span>`).join('') + '<span class="at-tab add">＋ 追加など</span>';
    },
    cellHtml(f, v) {
      if (v == null || v === '') return '';
      if (f.t === 'select') return `<span class="at-chip" style="background:${SEL_COLOR[v] || '#cfdfff'}">${esc(v)}</span>`;
      if (f.t === 'link') return `<span class="at-link">${esc(v)}</span>`;
      if (f.t === 'check') return v ? '<span class="at-ck">✓</span>' : '';
      if (f.t === 'money') return esc(yen(v));
      const s = esc(v);
      return f.pii ? `<span class="pii">${s}</span>` : s;
    },
    render(key = this.cur) {
      this.cur = key;
      this.tabs();
      const t = this.tables[key];
      const head = `<div class="at-r at-h"><span class="at-n"></span>${t.fields.map((f) => `<span class="at-c at-t-${f.t}" data-f="${f.k}" style="width:${f.w}px">${ati(f.t)}${esc(f.n)}</span>`).join('')}<span class="at-c plus">＋</span></div>`;
      const rows = t.rows.map((r, i) => `<div class="at-r${r._new ? ' new' : ''}" data-r="${i}"><span class="at-n">${i + 1}</span>${t.fields.map((f) => `<span class="at-c at-t-${f.t}${['num', 'money', 'formula', 'rollup'].includes(f.t) ? ' rt' : ''}" data-f="${f.k}" style="width:${f.w}px">${this.cellHtml(f, r[f.k])}</span>`).join('')}</div>`).join('');
      $('#atGrid').innerHTML = head + rows + `<div class="at-r at-add"><span class="at-n">＋</span></div><div class="at-foot">${t.rows.length} 件のレコード</div>`;
      t.rows.forEach((r) => { delete r._new; });
    },
    head(field) { return $(`#atGrid .at-h [data-f="${field}"]`); },
    cell(r, field) { return $(`#atGrid .at-r[data-r="${r}"] [data-f="${field}"]`); },
    row(r) { return $(`#atGrid .at-r[data-r="${r}"]`); },
    col(field) { return $$(`#atGrid [data-f="${field}"]`); },
    add(key, row) { const t = this.tables[key]; t.rows.push({ ...row, _new: true }); if (this.cur === key) this.render(key); },
    set(key, r, f, v, flash = true) {
      this.tables[key].rows[r][f] = v;
      if (this.cur !== key) return;
      const c = this.cell(r, f);
      if (c) { c.innerHTML = this.cellHtml(this.tables[key].fields.find((x) => x.k === f), v); if (flash) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); } }
    },
    /** the field editor under a column header: { box (.v for typing), ok button } */
    field(field, o) {
      const h = this.head(field);
      const pop = $('#atPop');
      pop.innerHTML = `<div class="at-fe"><div class="at-fe-name">${esc(o.name)}</div>
        <div class="at-fe-type">${ati(o.type)}${esc(o.typeName)} ▾</div>
        ${o.body}
        <div class="at-fe-btns"><span class="at-fe-cancel">キャンセル</span><span class="at-fe-ok" id="atFeOk">${esc(o.ok || '保存')}</span></div></div>`;
      const gr = $('#atGrid').getBoundingClientRect(), hr = h.getBoundingClientRect();
      pop.style.left = Math.max(10, Math.min(hr.left - gr.left, gr.width - 470)) + 'px';
      pop.style.top = (hr.bottom - gr.top + 98) + 'px';
      pop.classList.add('show');
      return pop;
    },
    closeField() { $('#atPop').classList.remove('show'); },
  };

  /* ================================================================ MAKE */
  const MK_APPS = {
    webhook: { c: '#c4167f', g: '<path d="M18 16.98h-6c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2M6 17l3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06M12 6l3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8"/>' },
    airtable: { c: '#ffffff', img: 'assets/brand/airtable.ico' },
    router: { c: '#79d02c', g: '<path d="M4 12h6l4-6h6M10 12l4 6h6M17 3l3 3-3 3M17 15l3 3-3 3"/>' },
    iterator: { c: '#79d02c', g: '<path d="M4 7h11a4 4 0 0 1 0 8H8M8 11l-4 4 4 4"/>' },
    stripe: { c: '#ffffff', img: 'assets/brand/stripe.svg' },
    gmail: { c: '#ffffff', img: '../../shared/favicons/gmail.ico' },
  };
  const MK = {
    mods: [
      { id: 1, app: 'webhook', name: 'Webhooks', op: 'Custom webhook', x: 120, y: 300 },
      { id: 2, app: 'airtable', name: 'Airtable', op: 'Search Records（ツアー枠）', x: 330, y: 300 },
      { id: 3, app: 'router', name: 'Router', op: '', x: 540, y: 300, small: true },
      { id: 4, app: 'airtable', name: 'Airtable', op: 'Create a Record（予約）', x: 740, y: 180 },
      { id: 5, app: 'iterator', name: 'Iterator', op: '参加者', x: 950, y: 180 },
      { id: 6, app: 'airtable', name: 'Airtable', op: 'Create a Record（参加者）', x: 1160, y: 180 },
      { id: 7, app: 'stripe', name: 'Stripe', op: 'Create a Checkout Session（カード登録）', x: 1370, y: 180 },
      { id: 8, app: 'gmail', name: 'Gmail', op: 'Send an Email（予約確認）', x: 1580, y: 180 },
      { id: 9, app: 'gmail', name: 'Gmail', op: 'Send an Email（満席のご連絡）', x: 740, y: 430 },
    ],
    links: [[1, 2], [2, 3], [3, 4, '空席あり'], [4, 5], [5, 6], [6, 7], [7, 8], [3, 9, '満席']],
    shell() {
      return `<div class="mk">
        <div class="mk-side"><span class="mk-logo"><img src="assets/brand/make.ico" alt=""></span>${['Organization', 'Scenarios', 'Templates', 'Connections', 'Webhooks', 'Data stores'].map((x, i) => `<span class="mk-si${i === 1 ? ' on' : ''}">${x}</span>`).join('')}</div>
        <div class="mk-main"><div class="mk-head"><span class="mk-back">‹</span><b>予約の自動登録</b><span class="mk-folder">maru earth</span><span class="mk-sp"></span><span class="mk-hbtn">Save</span></div>
          <div class="mk-canvas" id="mkCanvas"><svg class="mk-lines" id="mkLines"></svg></div>
          <div class="mk-bot"><span class="mk-run" id="mkRun">▶ Run once</span><span class="mk-sched"><i class="mk-tog" id="mkTog"></i>Immediately as data arrives</span><span class="mk-tools">⚙ ⋯</span><span class="mk-ops" id="mkOps"></span></div>
          <div class="mk-panel" id="mkPanel"></div></div></div>`;
    },
    shown: new Set(),
    render() {
      const cv = $('#mkCanvas');
      cv.querySelectorAll('.mk-mod, .mk-flt').forEach((e) => e.remove());
      for (const m of this.mods) {
        if (!this.shown.has(m.id)) continue;
        const a = MK_APPS[m.app];
        const el = document.createElement('div');
        el.className = 'mk-mod' + (m.small ? ' small' : '');
        el.dataset.m = m.id;
        el.style.left = m.x + 'px'; el.style.top = m.y + 'px';
        el.innerHTML = `<span class="mk-c" style="background:${a.c}">${a.img ? `<img src="${a.img}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${a.g}</svg>`}</span>
          ${m.small ? '' : `<b>${esc(m.name)}<i>${m.id}</i></b><small>${esc(m.op)}</small>`}<span class="mk-bub" hidden></span>`;
        cv.appendChild(el);
      }
      const pos = (id) => { const m = this.mods.find((x) => x.id === id); return { x: m.x + (m.small ? 30 : 48), y: m.y + (m.small ? 30 : 48) }; };
      $('#mkLines').innerHTML = this.links.filter(([a, b]) => this.shown.has(a) && this.shown.has(b)).map(([a, b, f]) => {
        const p = pos(a), q = pos(b);
        const mid = (p.x + q.x) / 2;
        return `<path d="M${p.x} ${p.y} C${mid} ${p.y} ${mid} ${q.y} ${q.x} ${q.y}" />${f ? `<text x="${mid}" y="${(p.y + q.y) / 2 - 10}">🔍 ${esc(f)}</text>` : ''}`;
      }).join('');
    },
    mod(id) { return $(`#mkCanvas .mk-mod[data-m="${id}"]`); },
    show(ids) { ids.forEach((i) => this.shown.add(i)); this.render(); },
    bubble(id, n) { const b = this.mod(id) && this.mod(id).querySelector('.mk-bub'); if (!b) return; b.hidden = false; b.textContent = n; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); },
    clearBubbles() { $$('#mkCanvas .mk-bub').forEach((b) => { b.hidden = true; }); },
    running(on) { $('#mkCanvas').classList.toggle('running', on); },
    /** a module's settings panel: rows [label, valueHtml, key] */
    panel(id, title, rows) {
      const m = this.mods.find((x) => x.id === id), a = MK_APPS[m.app];
      $('#mkPanel').innerHTML = `<div class="mk-ph"><span class="mk-c sm" style="background:${a.c}">${a.img ? `<img src="${a.img}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2">${a.g}</svg>`}</span><b>${esc(title)}</b><span class="mk-px">×</span></div>
        <div class="mk-pb">${rows.map(([l, v, k]) => `<div class="mk-pr"><label>${esc(l)}</label><div class="mk-pv"${k ? ` data-k="${k}"` : ''}>${v}</div></div>`).join('')}</div>
        <div class="mk-pf"><span class="mk-pcancel">Cancel</span><span class="mk-pok" id="mkOk">OK</span></div>`;
      $('#mkPanel').classList.add('show');
      return $('#mkPanel');
    },
    closePanel() { $('#mkPanel').classList.remove('show'); },
    pill: (t, o = '') => `<span class="mk-pill${o ? ' mk-p-' + o : ''}">${esc(t)}</span>`,
  };

  /* ================================================================ STRIPE CHECKOUT (setup) */
  const PAY = {
    html(o) {
      return `<div class="sx"><div class="sx-l"><div class="sx-m"><span class="sx-badge">ME</span><b>maru earth</b><span class="sx-test">テスト環境</span></div>
          <div class="sx-t">カードの登録</div><div class="sx-d">${esc(o.desc)}</div><div class="sx-note">ツアー代金は当日、現地でお支払いください（現金・PayPay・クレジットカード）。このカードは、前日・当日のキャンセル料のお支払いにのみ使用します。</div>
          <div class="sx-pw">Powered by <b>stripe</b> ｜ 規約 ｜ プライバシー</div></div>
        <div class="sx-r"><div class="sx-lab">メール</div><div class="sx-in pii">${esc(o.email)}</div>
          <div class="sx-lab">カード情報</div><div class="sx-card"><div class="sx-in sx-num" id="sxNum"><span class="v"></span><span class="sx-brands">VISA ・ MC ・ JCB ・ AMEX</span></div><div class="sx-row"><div class="sx-in" id="sxExp"><span class="v"></span></div><div class="sx-in" id="sxCvc"><span class="v"></span></div></div></div>
          <div class="sx-lab">カード保有者の名前</div><div class="sx-in pii" id="sxName"><span class="v">${esc(o.holder)}</span></div>
          <div class="sx-btn" id="sxSave">保存</div><div class="sx-fine">「保存」をクリックすると、maru earth が規約に従って今後の支払いにこのカードを使用することを許可したものとみなされます。</div></div></div>`;
    },
    done() { $('.sx-r').innerHTML = '<div class="sx-ok"><span>✓</span><b>カードが登録されました</b><p>このページを閉じてください。</p></div>'; },
  };

  /* ================================================================ TALLY */
  const TALLY = {
    html(o) {
      const q = (title, opts, multi) => `<div class="tl-q"><div class="tl-qt">${esc(title)}</div>${opts.map((x) => `<div class="tl-op" data-op="${esc(x)}"><i class="${multi ? 'sq' : ''}"></i>${esc(x)}</div>`).join('')}</div>`;
      return `<div class="tl"><div class="tl-cover"></div><div class="tl-body"><div class="tl-logo">ME</div><h1>安全問診（ツアー参加者ごと）</h1>
        <p class="tl-lead">maru earth のツアーに参加される方、お一人ずつのご回答をお願いします。お子さまは保護者の方がご回答ください。</p>
        <div class="tl-pre"><div><span>予約番号</span><b>${esc(o.no)}</b></div><div><span>参加者</span><b>${esc(o.who)}</b></div><div><span>ツアー</span><b>${esc(o.tour)}</b></div></div>
        ${q('25m 程度泳げますか？', ['泳げる', '少し泳げる', '泳げない'])}
        ${q('現在治療中の病気・持病はありますか？（心臓病・てんかん・喘息など）', ['ない', 'ある'])}
        ${q('当日の体調・服薬・妊娠中など、ガイドに伝えておきたいこと', ['特にない', 'ある（下に記入）'])}
        ${q('参加条件の確認', ['ガイドの指示に従い、ライフジャケットを着用します', '体調がすぐれない場合は参加を見合わせます'], true)}
        <div class="tl-btn" id="tlSend">送信 →</div><div class="tl-made">Made with Tally</div></div></div>`;
    },
    pick(text) { return $$('.tl-op').find((x) => x.dataset.op === text); },
    done() { $('.tl-body').innerHTML = '<div class="tl-thanks"><div class="tl-logo">ME</div><h1>ご回答ありがとうございました</h1><p>当日はお気をつけてお越しください。座間味の海でお待ちしています。</p><div class="tl-made">Made with Tally</div></div>'; },
  };

  /* ---------------------------------------------------------------- the pages in the browser */
  $('#brContent').insertAdjacentHTML('afterbegin', `
    <div class="br-page" data-page="airtable">${AT.shell()}</div>
    <div class="br-page" data-page="make">${MK.shell()}</div>
    <div class="br-page" data-page="stripe"><div id="sxPage"></div></div>
    <div class="br-page" data-page="tally"><div id="tlPage"></div></div>
    <div class="br-page" data-page="mail">${window.GmailUI.shell({ account: 'M', avatar: '#0b8a8f', labels: ['ツアー予約', 'キャンセル'], tabs: true })}</div>`);
  const Mail = {
    list: [],
    render(o = {}) {
      $('#wmBody').innerHTML = o.open != null ? this.reading(this.list[o.open]) : window.GmailUI.list(this.list, { ...o, newAll: true });
      window.GmailUI.count(this.list);
    },
    reading(m) { return window.GmailUI.reading({ ...m, addrPii: m.addrPii !== false, toHtml: `<span class="pii">${esc(m.to)}</span>` }, this.list); },
    add(m) { this.list.unshift({ read: false, ...m }); },
    row(i) { return $(`#wmBody .wm-row[data-mail="${i}"]`); },
  };

  window.MARU = MARU;
  window.AT = AT;
  window.MK = MK;
  window.PAY = PAY;
  window.TALLY = TALLY;
  window.Mail = Mail;
})();
