/*
 * The parts of this video on top of the shared kit (shared/kit/kit.js) and the real WordPress screens
 * (shared/wordpress/wp-frame.js, js/wp-snapshot.js):
 *   - the tab icons: Kanucha Resort's own (assets/favicon.webp, from the live site); wp-admin shows WordPress'
 *   - KCW: the plugin's chat window (assets/concierge.js / .css of js/plugin-src.js) drawn into the captured LP
 *     (js/site-snapshot.js). RECONSTRUCTED: the AI's answers are written for the video (the AI service is not called),
 *     the availability figures are invented; the activities named are the live Activities page's winter season.
 *   - KC.blurInputs(doc): the booking / LINE addresses typed in the settings are shown blurred (the site's links)
 * Class names: kcw-… (never ad-like names — ad blockers hide those).
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit;
  const { esc, wait, screenRect } = D;
  const { Browser } = K;

  Browser.FAV.store = `<img class="br-fav img" src="${(window.SITE_SNAPSHOT && window.SITE_SNAPSHOT.favicon) || ''}" alt="">`;
  Browser.FAV.wp = '<img class="br-fav img" src="../../shared/favicons/wordpress.png" alt="">';
  Browser.FAV.line = '<img class="br-fav img" src="assets/line/favicon.ico" alt="">';

  const CSS = `
    .kcw-panel, .kcw-panel *, .kcw-launch, .kcw-launch * { box-sizing: border-box; text-align: left; letter-spacing: normal; text-indent: 0; text-transform: none; font-family: 'Segoe UI', 'Noto Sans JP', 'Microsoft JhengHei', sans-serif; font-style: normal; }
    .kcw-panel p, .kcw-panel div, .kcw-panel span, .kcw-panel b, .kcw-panel small, .kcw-panel a { line-height: 1.65; margin-top: 0; }
    .kcw-head b, .kcw-head small, .kcw-head .lg { color: #fff; }
    .kcw-cta { text-align: center !important; }
    .kcw-launch { position: fixed; right: 30px; bottom: 30px; z-index: 2147483000; display: flex; align-items: center; gap: 10px; height: 58px; padding: 0 22px 0 18px;
      border-radius: 29px; background: #0f6a7a; color: #fff; font: 600 15px/1 "Segoe UI", "Noto Sans JP", "Microsoft JhengHei", sans-serif; box-shadow: 0 12px 30px -10px rgba(15,106,122,.8); cursor: pointer; }
    .kcw-launch svg { width: 24px; height: 24px; }
    .kcw-panel { position: fixed; right: 30px; bottom: 102px; z-index: 2147483000; width: 420px; height: 640px; display: none; flex-direction: column; border-radius: 18px; overflow: hidden;
      background: #fff; color: #1b2a30; box-shadow: 0 30px 70px -20px rgba(0,30,40,.45), 0 0 0 1px rgba(0,0,0,.06); font: 14.5px/1.65 "Segoe UI", "Noto Sans JP", "Microsoft JhengHei", sans-serif; }
    .kcw-panel.open { display: flex; animation: kcwIn .35s ease; }
    @keyframes kcwIn { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
    .kcw-head { flex: none; display: flex; align-items: center; gap: 12px; padding: 16px 18px; background: linear-gradient(120deg, #0f6a7a, #1a8f8a); color: #fff; }
    .kcw-head .av { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,.18); display: grid; place-items: center; }
    .kcw-head .av svg { width: 20px; height: 20px; }
    .kcw-head b { display: block; font-size: 15.5px; }
    .kcw-head small { display: block; font-size: 12px; opacity: .85; }
    .kcw-head .lg { margin-left: auto; padding: 3px 9px; border-radius: 999px; background: rgba(255,255,255,.2); font-size: 12px; font-weight: 600; }
    .kcw-body { flex: 1; min-height: 0; overflow: auto; padding: 16px 16px 8px; background: #f4f7f7; }
    .kcw-msg { max-width: 86%; margin: 0 0 12px; padding: 10px 14px; border-radius: 14px; white-space: pre-wrap; word-break: break-word; }
    .kcw-msg.bot { background: #fff; border: 1px solid #e3eaeb; border-top-left-radius: 4px; }
    .kcw-msg.me { margin-left: auto; background: #0f6a7a; color: #fff; border-top-right-radius: 4px; }
    .kcw-msg .kcw-av { display: inline-block; margin: 0 0 4px; font-size: 11.5px; font-weight: 700; color: #0f6a7a; }
    .kcw-dots span { display: inline-block; width: 7px; height: 7px; margin: 0 2px; border-radius: 50%; background: #9db3b6; animation: kcwDot 1s infinite; }
    .kcw-dots span:nth-child(2) { animation-delay: .15s; } .kcw-dots span:nth-child(3) { animation-delay: .3s; }
    @keyframes kcwDot { 0%, 80%, 100% { opacity: .3; } 40% { opacity: 1; } }
    .kcw-ctas { margin: -4px 0 14px; max-width: 86%; }
    .kcw-cta { display: block; margin: 0 0 8px; padding: 10px 14px; border-radius: 10px; background: #0f6a7a; color: #fff; text-align: center; font-weight: 600; text-decoration: none; }
    .kcw-cta.alt { background: #fff; color: #0f6a7a; border: 1.5px solid #0f6a7a; }
    .kcw-cta.kcw-line { background: #06c755; color: #fff; }
    .kcw-cta.hover { filter: brightness(1.08); }
    .kcw-foot { flex: none; display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e3eaeb; background: #fff; }
    .kcw-in { flex: 1; min-height: 42px; padding: 10px 12px; border-radius: 10px; border: 1px solid #cfdbdc; color: #1b2a30; white-space: pre-wrap; }
    .kcw-in .ph { color: #8aa0a4; }
    .kcw-in.focus { border-color: #0f6a7a; box-shadow: 0 0 0 3px rgba(15,106,122,.15); }
    .kcw-send { width: 42px; height: 42px; border-radius: 10px; background: #0f6a7a; color: #fff; display: grid; place-items: center; }
    .kcw-send svg { width: 18px; height: 18px; }
    .kcw-caret { display: inline-block; width: 1px; height: 1.1em; background: #1b2a30; vertical-align: -0.2em; animation: kcwBlink 1s steps(1) infinite; }
    @keyframes kcwBlink { 50% { opacity: 0; } }
    .kcw-note { font-size: 11.5px; color: #6f8488; text-align: center; margin: 2px 0 10px; }`;
  const ICON = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>',
    wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><circle cx="16" cy="6" r="3"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-2-6-8-2z"/></svg>',
  };
  const T = {
    en: { title: 'Kanucha Concierge', sub: 'AI guide · replies in seconds', hello: 'Hello! How can I help you plan your stay?', ph: 'Ask about activities, dining, access…', lg: 'EN', launch: 'Ask our concierge', note: 'AI answers from our Q&A and this season\'s activities.' },
    'zh-hant': { title: '卡努佳禮賓服務', sub: 'AI 導覽・即時回覆', hello: '您好！有什麼可以幫您規劃行程的嗎？', ph: '請輸入您的問題…', lg: '繁中', launch: '詢問禮賓服務', note: 'AI 依據本館 Q&A 與當季活動資訊回覆。' },
    ja: { title: 'カヌチャ コンシェルジュ', sub: 'AI がすぐにお答えします', hello: 'こんにちは。ご滞在のご計画をお手伝いします。', ph: 'アクティビティ・お食事・アクセスなど', lg: 'JA', launch: 'コンシェルジュに質問', note: 'サイトの Q&A と今の季節のアクティビティからお答えします。' },
  };

  const KCW = {
    doc: null, lang: 'en', el: {},
    /** the launcher's distance from the bottom (concierge.css: 28px as first written, 108px above the booking bar) */
    bottom: 28,
    /** the plugin's chat button + window, in the captured page */
    mount(doc, lang = 'en') {
      this.doc = doc; this.lang = lang;
      const t = T[lang];
      let st = doc.getElementById('kcw-css');
      if (!st) { st = doc.createElement('style'); st.id = 'kcw-css'; st.textContent = CSS; doc.head.appendChild(st); }
      doc.querySelectorAll('.kcw-launch, .kcw-panel').forEach((e) => e.remove());
      const launch = doc.createElement('div');
      launch.className = 'kcw-launch';
      launch.innerHTML = `${ICON.chat}<span>${esc(t.launch)}</span>`;
      const panel = doc.createElement('div');
      panel.className = 'kcw-panel';
      panel.innerHTML = `<div class="kcw-head"><span class="av">${ICON.wave}</span><div><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></div><span class="lg">${esc(t.lg)}</span></div>
        <div class="kcw-body"><div class="kcw-note">${esc(t.note)}</div></div>
        <div class="kcw-foot"><div class="kcw-in"><span class="ph">${esc(t.ph)}</span></div><span class="kcw-send">${ICON.send}</span></div>`;
      launch.style.bottom = this.bottom + 'px';
      panel.style.bottom = (this.bottom + 72) + 'px';
      panel.style.height = this.bottom > 60 ? '560px' : '640px';
      doc.body.append(launch, panel);
      this.el = { launch, panel, body: panel.querySelector('.kcw-body'), input: panel.querySelector('.kcw-in'), send: panel.querySelector('.kcw-send') };
      return this.el;
    },
    open(on = true) {
      this.el.panel.classList.toggle('open', on);
      if (on && !this.el.body.querySelector('.kcw-msg')) this.add('bot', T[this.lang].hello);
    },
    reset() { this.el.body.innerHTML = `<div class="kcw-note">${esc(T[this.lang].note)}</div>`; this.add('bot', T[this.lang].hello); },
    add(who, text) {
      const m = this.doc.createElement('div');
      m.className = 'kcw-msg ' + who;
      m.innerHTML = (who === 'bot' ? `<span class="kcw-av">${esc(T[this.lang].title)}</span><br>` : '') + `<span class="tx">${esc(text)}</span>`;
      this.el.body.appendChild(m);
      this.el.body.scrollTop = this.el.body.scrollHeight;
      return m;
    },
    /** the typing target of the input box (for Demo.typeInto) */
    target() {
      const box = this.el.input;
      return {
        cls: { comp: 'demo-ime' },
        render(text) { box.innerHTML = (text ? esc(text) : '') + '<span class="kcw-caret"></span>'; },
        anchor() { return screenRect(box.querySelector('.kcw-caret') || box); },
        done() { const c = box.querySelector('.kcw-caret'); if (c) c.remove(); },
      };
    },
    focus(on) { this.el.input.classList.toggle('focus', on); },
    /** sends what is in the box: the visitor's bubble, then the AI "typing" */
    send() {
      const text = this.el.input.textContent;
      this.el.input.innerHTML = `<span class="ph">${esc(T[this.lang].ph)}</span>`;
      this.focus(false);
      this.add('me', text);
      const d = this.doc.createElement('div');
      d.className = 'kcw-msg bot kcw-dots';
      d.innerHTML = '<span></span><span></span><span></span>';
      this.el.body.appendChild(d);
      this.el.body.scrollTop = this.el.body.scrollHeight;
      return d;
    },
    /** the AI's answer, streamed; then its buttons (cta: [{ label, alt?, line? }]) */
    async answer(text, ctas = [], o = {}) {
      const dots = this.el.body.querySelector('.kcw-dots');
      await wait(o.think || 1400);
      if (dots) dots.remove();
      const m = this.add('bot', '');
      const tx = m.querySelector('.tx');
      // streamed like the AI's answer arrives: a few characters at a time
      const step = /[　-鿿]/.test(text) ? 1 : 3;
      for (let i = 0; i < text.length; i += step) { tx.textContent = text.slice(0, i + step); this.el.body.scrollTop = this.el.body.scrollHeight; await wait(Math.max(o.ms || 45, 62)); }
      tx.textContent = text;
      if (ctas.length) {
        const box = this.doc.createElement('div');
        box.className = 'kcw-ctas';
        box.innerHTML = ctas.map((c) => `<a class="kcw-cta${c.alt ? ' alt' : ''}${c.line ? ' kcw-line' : ''}">${esc(c.label)}</a>`).join('');
        this.el.body.appendChild(box);
      }
      this.el.body.scrollTop = this.el.body.scrollHeight;
      await wait(300);
      return m;
    },
    ctaEls() { return [...this.el.body.querySelectorAll('.kcw-cta')]; },
    lastBot() { const a = [...this.el.body.querySelectorAll('.kcw-msg.bot:not(.kcw-dots)')]; return a[a.length - 1]; },
  };

  /** the addresses typed into the plugin's settings (look-alike boxes and saved inputs) are the site's links: blurred */
  const KC = {
    blurInputs(doc) {
      if (!doc) return;
      ['booking', 'activity', 'line'].forEach((n) => { const b = doc.querySelector(`[data-demo-input="${n}"]`); if (b) b.classList.add('pii'); });
      ['#kc_booking_url', '#kc_activity_url', '#kc_line_url'].forEach((s) => { const i = doc.querySelector(s); if (i) i.classList.add('pii'); });
      let st = doc.getElementById('kc-pii');
      if (!st) { st = doc.createElement('style'); st.id = 'kc-pii'; st.textContent = '.pii { filter: blur(5px); }'; doc.head.appendChild(st); }
    },
  };

  /*
   * LINE Official Account Manager › クーポン (RECONSTRUCTED: it needs a login; the tab icon is the manager's own favicon).
   * The coupon is the one the plugin's LINE button leads to: friends only, 10% OFF; its URL is blurred.
   */
  const LineOA = {
    nav: ['ホーム', 'チャット', 'メッセージ配信', 'あいさつメッセージ', 'リッチメニュー', 'クーポン', 'ショップカード', '分析'],
    frame(main) {
      return `<div class="loa"><div class="loa-top"><img src="assets/line/favicon.ico" alt=""><b>LINE Official Account Manager</b><span class="loa-acc"><i></i>カヌチャリゾート</span><span class="loa-me"></span></div>
        <div class="loa-wrap"><nav class="loa-nav">${this.nav.map((n) => `<span class="${n === 'クーポン' ? 'on' : ''}">${esc(n)}</span>`).join('')}</nav><main class="loa-main">${main}</main></div></div>`;
    },
    list() {
      return this.frame(`<div class="loa-h"><h1>クーポン</h1><span class="loa-btn pri" id="loaNew">作成</span></div>
        <div class="loa-tabs"><span class="on">すべて</span><span>公開中</span><span>予約</span><span>下書き</span><span>終了</span></div>
        <table class="loa-tbl"><thead><tr><th>クーポン名</th><th>有効期間</th><th>ステータス</th><th>取得数</th></tr></thead><tbody>
        <tr id="loaRow"><td><b>【LINE友だち限定】ご宿泊・アクティビティ 10%OFF</b><small>割引（10%）</small></td><td>2026/11/16 00:00 〜 2027/03/31 23:59</td><td><span class="loa-tag sch">公開予定</span></td><td>—</td></tr>
        <tr><td><b>レストラン ドリンク 1 杯サービス</b><small>無料</small></td><td>2026/07/01 〜 2026/09/30</td><td><span class="loa-tag end">終了</span></td><td>1,284</td></tr>
        </tbody></table>`);
    },
    detail() {
      const row = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`;
      return this.frame(`<div class="loa-h"><h1>クーポンを編集</h1><span class="loa-btn">プレビュー</span><span class="loa-btn pri">保存</span></div>
        <div class="loa-grid"><table class="loa-form">
        ${row('クーポン名', '【LINE友だち限定】ご宿泊・アクティビティ 10%OFF')}
        ${row('有効期間', '2026/11/16 00:00 〜 2027/03/31 23:59')}
        ${row('クーポンタイプ', '割引　<b>10</b> %OFF')}
        ${row('利用ガイド', '公式サイトのご予約時、またはアクティビティカウンターでこの画面をご提示ください。他の割引との併用はできません。')}
        ${row('公開範囲', '友だちのみ')}
        ${row('使用可能回数', '1 回のみ')}
        ${row('クーポン URL', '<span class="pii">https://line.me/R/coupon/?id=kanucha10off</span>')}
        </table>
        <div class="loa-prev" id="loaPrev"><div class="loa-phone"><div class="loa-cp"><span>カヌチャリゾート</span><b>10%OFF</b><p>【LINE友だち限定】<br>ご宿泊・アクティビティ</p><small>2027/03/31 23:59 まで</small></div></div></div></div>
        <div class="loa-note" id="loaGreet"><b>あいさつメッセージ</b>　友だち追加のときに、このクーポンを自動で送信する <span class="loa-sw on"></span></div>`);
    },
    show(which) { const p = document.getElementById('linePage'); if (p) p.innerHTML = this[which](); },
  };

  window.KCW = KCW;
  window.KC = KC;
  window.LineOA = LineOA;
})();
