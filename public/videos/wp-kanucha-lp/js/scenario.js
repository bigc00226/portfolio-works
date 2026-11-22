/*
 * Timeline: カヌチャリゾート (en.kanucha.jp — 名護市・やんばるのリゾート) — the English / 繁體中文 LP gets a multilingual AI
 * concierge (a WordPress plugin, Kanucha Concierge) that answers from the LP's Q&A and the season's activities, shows
 * the free places and hands over to the booking pages in the visitor's language, with the LINE friend coupon (10%).
 * A slice of the work: the request and the live LP → the plugin's chat endpoint (VS Code) → the real WordPress admin
 * (plugins, Q&A（AI 用）, 設定 › AI コンシェルジュ) → a test on the dev copy in English (answers came in Japanese; the
 * buttons were Japanese too) → 繁體中文 (not enabled in the settings) → the LINE coupon → deploy, the live LP.
 * Every WordPress screen is real (js/wp-snapshot.js, tools/snapshots/wp-kanucha-lp/capture-wp.js); the LP is the live
 * en.kanucha.jp / zh-hant.kanucha.jp (js/site-snapshot.js); the chat window is the plugin's front end drawn on it, the
 * AI's answers and the availability figures are reconstructed (js/apps.js). Every address of the real sites is blurred.
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, S = window.SITE_SNAPSHOT, WP = window.WP, KCW = window.KCW, KC = window.KC, PL = window.KC_PLUGIN, LineOA = window.LineOA;
  const { $, esc, wait, Caption, Issue, Keycap, KeyStrip, Win, screenRect, typeInto, clickUi, hoverUi } = D;
  const { Code, Term, Browser, Store, DevTools } = K;
  const DEV = 'http://localhost:8888';
  // the live sites' addresses: always blurred ({{…}} in the address bar)
  const LIVE = { home: 'https://{{en.kanucha.jp}}/', act: 'https://{{en.kanucha.jp}}/{{activities/}}', zh: 'https://{{zh-hant.kanucha.jp}}/' };
  /** a pause long enough to read a frame / caption */
  const hold = (ms) => wait(ms + 900);
  /** an element of the WordPress screen on display (never one of the hidden, preloaded frames) */
  const W = (sel) => WP.el(sel, WP.screen);
  const mark = (label) => { (window.__marks = window.__marks || []).push([label, D.Clock.t]); };
  const skip = (hhmm) => { if (window.Win11 && window.Win11.skipTo) window.Win11.skipTo(hhmm); };
  const CHAT = 'includes/class-kc-chat.php';
  const P = PL.DIR;

  /* ------------------------------------------------ what the visitors ask, and the AI's answers (reconstructed) */
  const Q = {
    en: "Hi! We're a family of four (kids 6 and 9) staying Dec 19–22. What can we do on the 20th?",
    zh: '我們是一對情侶，12月想入住兩晚。有什麼適合晚上參加的活動嗎？',
    en2: "None of us speak Japanese. Is that okay?",
    en3: 'Do we need to book the stargazing in advance?',
  };
  const A = {
    enWrong: 'ご家族でのご滞在、ありがとうございます。12月20日は、グラスボートツアー、ジェルキャンドル作り体験、星空観察がおすすめです。',
    en: "Great choice for a family winter trip! For Dec 20 I'd suggest:\n\n• Glass-Bottom Boat Tour — calm-water sea life, fine for ages 6 and 9 (10:30 · 6 seats left)\n• Gel Candle Making Experience — an indoor craft the kids can take home (14:00 · 4 seats left)\n• Stargazing & Space Walk — the Yanbaru night sky (19:30 · 2 seats left)\n\nPopular tours fill up, so booking ahead is recommended.",
    en2: 'Please rest assured. Our signs and menus are multilingual, and we have staff who speak foreign languages. You can also keep asking me here in English anytime during your stay.',
    en3: 'Yes — we recommend booking popular activities in advance. Stargazing & Space Walk on Dec 20 has 2 seats left, so reserving now is the safest. You can book it here, or at the activity counter in the resort.',
    zhWrong: "For a couple's winter evening, I'd suggest Stargazing & Space Walk (19:30 · 2 seats left on Dec 20) and dinner at one of our restaurants.",
    zh: '冬季的夜晚推薦您：\n\n• 星空觀察 & 太空漫步（Stargazing & Space Walk）— 在山原（Yanbaru）的星空下度過浪漫時光（12月20日 19:30・剩 2 位）\n• 凝膠蠟燭製作體驗 — 兩人一起做的回憶小物（14:00・剩 4 位）\n\n熱門活動容易額滿，建議提前預約。',
  };
  const CTA = {
    ja: [{ label: '宿泊を予約する' }, { label: 'このアクティビティを予約する', alt: true }],
    en: [{ label: 'Book your stay' }, { label: 'Reserve this activity', alt: true }, { label: 'Add us on LINE — 10% OFF coupon', line: true }],
    zh: [{ label: '預訂住宿' }, { label: '預約此活動', alt: true }, { label: '加入 LINE 好友即享 9 折優惠券', line: true }],
  };

  /* ------------------------------------------------------------- helpers */
  const R = (el, pad = 0) => () => { const e = typeof el === 'function' ? el() : typeof el === 'string' ? WP.el(el) : el; if (!e) return null; const r = screenRect(e); return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; };
  const linesRect = (a, b, w = 1100) => () => {
    const r1 = Code.lineEl(a), r2 = Code.lineEl(b);
    if (!r1 || !r2) return null;
    const x = screenRect(r1.querySelector('.lc')), y = screenRect(r2.querySelector('.lc'));
    return { left: x.left, top: x.top, width: Math.min(x.width, w), height: y.bottom - x.top };
  };
  const byText = (root, sel, re) => [...root.querySelectorAll(sel)].find((e) => e.offsetParent !== null && re.test(e.textContent.trim()));
  /** typing script for tab-indented lines (PHP, WordPress coding standards): Enter + auto-indent, corrected */
  function tabScript(lines, after) {
    const out = [];
    let prev = after;
    for (const line of lines) {
      const tabs = line.match(/^\t*/)[0].length, body = line.slice(tabs);
      if (prev != null) {
        out.push({ key: 'Enter' });
        const auto = K.indentAfter(prev, '\t').match(/^\t*/)[0].length;
        if (auto > tabs) out.push({ key: 'Backspace', n: auto - tabs });
        else if (auto < tabs) out.push({ direct: '\t'.repeat(tabs - auto) });
      } else if (tabs) out.push({ direct: '\t'.repeat(tabs) });
      if (body) out.push(...K.codeScript([body], {}));
      prev = line;
    }
    return out;
  }
  /** the last answer, as far as it is visible inside the chat window (it may have scrolled up) */
  const BOT = () => {
    const m = KCW.lastBot();
    if (!m) return null;
    const a = screenRect(m), b = screenRect(KCW.el.body);
    const top = Math.max(a.top, b.top), bottom = Math.min(a.top + a.height, b.top + b.height);
    return { left: a.left - 4, top: top - 4, width: a.width + 8, height: Math.max(20, bottom - top) + 8 };
  };
  async function click(el, o = {}) { if (el) await clickUi(el, { kind: 'hand', after: 60, ...o }); else await wait(400); }
  async function hover(el, hold = 800, o = {}) { if (el) await hoverUi(el, { hold, ...o }); else await wait(hold); }
  /** a WordPress screen in the admin tab */
  async function wpScreen(key, o = {}) {
    if (o.loading !== false) { Browser.loading('wp', true); await wait(o.ms || 450); }
    await WP.show(key);
    KC.blurInputs(WP.doc(key));
    Browser.nav('wp', { title: WP.title(key), url: WP.url(key), page: 'wp' });
    if (o.loading !== false) Browser.loading('wp', false);
    await wait(o.after != null ? o.after : 300);
  }
  /** a page of the LP in the site tab (dev copy or live), with the plugin's chat button */
  async function lp(page, url, o = {}) {
    Browser.loading('site', true);
    await Store.load(page);
    // the cookie bar of the live site (accepted on the first visit)
    const doc = Store.doc;
    [...doc.querySelectorAll('body *')].filter((e) => /cookie/i.test(e.textContent) && /Got it|知道了|了解/.test(e.textContent) && e.textContent.length < 400)
      .sort((a, b) => b.textContent.length - a.textContent.length).slice(0, 1).forEach((e) => { e.style.display = 'none'; });
    Browser.nav('site', { url, title: (S.pages && S.pages[page] && S.pages[page].title) || S.title, page: 'store', fav: 'store' });
    Browser.loading('site', false);
    if (o.chat !== false) KCW.mount(Store.doc, o.lang || 'en');
    await wait(o.after != null ? o.after : 400);
  }
  /** the visitor's question: typed (or pasted) into the chat box, sent */
  async function ask(text, o = {}) {
    await click(KCW.el.input, { kind: 'text' });
    KCW.focus(true);
    if (o.paste) { await Keycap.show(['Ctrl', 'V'], 600); KCW.target().render(text); await wait(500); }
    else await typeInto(KCW.target(), [{ direct: text }], { kps: Math.min(o.kps || 11, 11), quietMode: true });
    KCW.target().done();
    await click(KCW.el.send);
    KCW.send();
  }
  /** a secret typed into a captured box: ● in the key strip, the box blurred */
  async function secretType(name) {
    const box = WP.field(name);
    await clickUi(box, { kind: 'text', ax: 0.2, after: 60 });
    WP.focus(box, true);
    box.classList.add('pii');
    await D.Ime.setMode(false, true);
    let v = '';
    for (let i = 0; i < 40; i++) { KeyStrip.key('●'); v += '•'; box.textContent = v; await D.kw(1000 / 24 * (0.55 + Math.random() * 0.9)); }
    KeyStrip.idleHide(700);
    WP.blur(name);
  }
  /** an address pasted into a captured box (from the resort's request mail): blurred */
  async function urlPaste(name, text) {
    const box = WP.field(name);
    await clickUi(box, { kind: 'text', ax: 0.2, after: 60 });
    WP.focus(box, true);
    box.classList.add('pii');
    await Keycap.show(['Ctrl', 'V'], 550);
    box.textContent = text;
    await wait(250);
    WP.blur(name);
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });

  scene('intro', K.introScene);

  /* 1 — the request, the live LP */
  scene('lp', async () => {
    Caption.step(1);
    Caption.set('ご依頼：海外からの問い合わせが増え返信に 1〜2 日。Q&A に答えがある質問が多く、予約ページに進む人も少ない');
    await Code.openFile('docs/request.md', { top: 0 });
    await hover(Code.lineEl(6), 1300, { ax: 0.4 });
    Issue.ok(linesRect(10, 15, 900), 'AI コンシェルジュ：見ているページの言語で・Q&A と季節のアクティビティだけから答える');
    await hold(3000);
    Issue.hide();
    Caption.set('公開中の英語 LP：「Featured Stories」「Activities」「Q&A」— 予約はヘッダーの「Book Your Stay」から');
    await Win.switchTo('browser');
    await Browser.clickTab('site');
    await lp('home', LIVE.home, { chat: false, after: 600 });
    const lang = Store.doc.querySelector('select');
    if (lang) { await hover(lang, 900); Issue.ok(R(() => lang, 4), '言語：English / 繁體中文 / 日本語'); await hold(2000); Issue.hide(); }
    const bar = byText(Store.doc, 'a, div, span', /^Click here for search with children/);
    if (bar) { await hover(bar, 900); Issue.ok(R(() => bar.closest('div') || bar, 4), '空室検索（予約エンジンへ）'); await hold(2200); Issue.hide(); }
    await Store.scroll(900, 1700);
    await wait(700);
    await Store.scroll(2600, 1800);
    await wait(700);
    const qa = byText(Store.doc, 'h2, h3', /^Q&A$/);
    if (qa) {
      await Store.scrollToEl(qa, 120, 1600);
      for (const q of [...Store.doc.querySelectorAll('.faq-question-title')].slice(0, 4)) await hover(q, 1100);
      Issue.ok(R(() => qa.parentElement || qa, 6), 'Q&A：AI の答えの元にする 4 問');
      await hold(2400);
      Issue.hide();
    }
    Caption.set('Activities：季節ごとのアクティビティ（冬：Glass-Bottom Boat Tour・Stargazing & Space Walk など）');
    await lp('act', LIVE.act, { chat: false, after: 500 });
    const winter = byText(Store.doc, 'h2, h3, h4', /^Winter Season$/);
    if (winter) {
      await Store.scrollToEl(winter, 140, 1800);
      Issue.ok(R(() => winter, 8), '冬のアクティビティ（12 月のおすすめに使う）');
      await hold(2200);
      Issue.hide();
      const items = [...Store.doc.querySelectorAll('h2, h3, h4')].filter((h) => /^(Glass-Bottom Boat Tour|Gel Candle Making Experience|Stargazing & Space Walk|Scuba Diving for beginner)$/.test(h.textContent.trim()));
      for (const h of items) { await Store.scrollToEl(h, 260, 900); await hover(h, 1000); }
    }
    await Store.scroll(0, 900);
  });

  /* 2 — the plugin: the chat endpoint */
  scene('plugin', async () => {
    Caption.step(2);
    Caption.set('プラグイン Kanucha Concierge：設定・Q&A（AI 用）は作成済み。今日はチャットの API（POST /wp-json/kanucha/v1/chat）');
    await Win.switchTo('code');
    await Code.openFile(P + 'kanucha-concierge.php', { top: 0 });
    await hover(Code.lineEl(19), 1000, { ax: 0.4 });
    await Code.openFile(P + 'includes/class-kc-settings.php', { top: 0 });
    const lg = Code.findLine(/const LANGS = array\(/);
    if (lg >= 0) { await Code.reveal(lg + 3, 600); Issue.ok(linesRect(lg, lg + 5, 900), '回答する言語（設定で選ぶ）'); await hold(2200); Issue.hide(); }
    // the chat endpoint: typed (the rest pasted from the team's snippets)
    await Code.newFile(P + CHAT);
    const src = F.P[CHAT].split('\n');
    const at = (re, from = 0) => src.findIndex((l, j) => j >= from && re.test(l));
    const fnEnd = (i) => { for (let j = i + 1; j < src.length; j++) if (src[j] === '\t}') return j; return i; };
    const iRoutes = at(/public static function routes\(/), iLang = at(/public static function lang\(/), iSys = at(/\$system = implode\(/), iCtas = at(/public static function ctas\(/);
    const iSysEnd = at(/^\t\t\);$/, iSys);
    Caption.set('チャットの API：クラスの頭（ボタンの文言・予約ページの言語パス）はチームの雛形から');
    await Code.paste(src.slice(0, iRoutes - 1).join('\n'));
    await wait(600);
    Caption.set('REST API のルート：POST /wp-json/kanucha/v1/chat（質問・言語・会話の履歴）');
    await Code.type(tabScript(src.slice(iRoutes - 1, fnEnd(iRoutes) + 1), src[iRoutes - 2]), { kps: 18 });
    await wait(500);
    Caption.set('回答の言語：設定で有効にした言語なら、その言語で答える（それ以外は既定の言語）');
    await Code.paste('\n' + src.slice(fnEnd(iRoutes) + 1, iLang - 1).join('\n'));
    await Code.type(tabScript(src.slice(iLang - 1, fnEnd(iLang) + 1), src[iLang - 2]), { kps: 18 });
    await wait(600);
    skip('15:41');
    Caption.set('AI への指示：答えるのはサイトの Q&A と今の季節のアクティビティ（空き状況つき）だけ。おすすめは 3 つまで');
    await Code.paste('\n' + src.slice(fnEnd(iLang) + 1, iSys - 1).join('\n'));
    await Code.type(tabScript(src.slice(iSys - 1, iSysEnd + 1), src[iSys - 2]), { kps: 18 });
    const sys = Code.findLine(/Use only the facts below/);
    if (sys >= 0) { await Code.reveal(sys, 600); Issue.ok(linesRect(sys - 1, sys + 1, 1000), '料金・プランを作らない（知らなければ問い合わせフォームへ）'); await hold(2800); Issue.hide(); }
    Caption.set('AI の API を呼ぶ部分は、ほかの案件と同じ書き方（タイムアウト 20 秒・失敗したら 503）');
    await Code.paste('\n' + src.slice(iSysEnd + 1, iCtas - 4).join('\n'));
    await wait(900);
    Caption.set('回答の下のボタン：宿泊・アクティビティの予約ページ（訪問者の言語のパス）と LINE 友だち割引');
    await Code.type(tabScript(src.slice(iCtas - 4, fnEnd(iCtas) + 1), src[iCtas - 5]), { kps: 18 });
    const ct = Code.findLine(/public static function ctas\(/);
    if (ct >= 0) { await Code.reveal(ct + 6, 600); Issue.ok(linesRect(ct + 3, ct + 6, 1100), '予約ページを言語つきで開く（/en・/zh-tw・lng=en-US）'); await hold(2600); Issue.hide(); }
    await Code.paste('\n' + src.slice(fnEnd(iCtas) + 1).join('\n'));
    await Code.save({ status: 'U' });
    skip('15:44');
    // the coding standards, the dev site
    Caption.set('WordPress コーディング規約（PHPCS）で確認してから、開発環境（wp-env）で有効化');
    await Code.openFile(P + 'assets/concierge.js', { top: 0 });
    const ak = Code.findLine(/async function ask\(/);
    if (ak >= 0) { await Code.reveal(ak + 4, 600); Issue.ok(linesRect(ak, ak + 10, 1000), 'チャット画面：ページの言語（KC.lang）を送る'); await hold(2600); Issue.hide(); }
    await Code.panel(true);
    await Term.run('npx wp-env start', ['WordPress development site started at http://localhost:8888', 'WordPress test site started at http://localhost:8889', 'MySQL is listening on port 51638', '', '✔ Done! (in 18s 402ms)'], { kps: 24 });
    await wait(500);
    await Term.run('vendor/bin/phpcs --standard=WordPress wp-content/plugins/kanucha-concierge', ['', 'Time: 612ms; Memory: 12MB', '', '<span class="tg">No violations found.</span>'], { kps: 24 });
    await wait(500);
    await Term.run('npx wp-env run cli wp plugin activate kanucha-concierge', ['ℹ Starting \'wp plugin activate kanucha-concierge\' on the cli container.', '', 'Plugin \'kanucha-concierge\' activated.', '<span class="tg">Success:</span> Activated 1 of 1 plugins.', '✔ Ran `wp plugin activate kanucha-concierge` in \'cli\'. (in 2s 108ms)'], { kps: 24 });
    await wait(900);
  });

  /* 3 — the admin: plugins, Q&A, settings */
  scene('admin', async () => {
    Caption.step(3);
    Caption.set('WordPress の管理画面：プラグイン一覧で Kanucha Concierge が有効');
    await Win.switchTo('browser');
    await Browser.clickTab('wp');
    await wpScreen('plugins', { ms: 600 });
    const row = WP.el('tr[data-slug="kanucha-concierge"]', 'plugins');
    if (row) { Issue.ok(R(row, 2), 'Kanucha Concierge 1.0.0（有効）'); await hold(2000); Issue.hide(); }
    Caption.set('Q&A（AI 用）：LP の Q&A 4 問を登録済み（AI はここに書いたことだけを答える）');
    await click(W('#menu-posts-kc_faq > a'));
    await wpScreen('faq', { loading: false, after: 400 });
    const list = WP.el('#the-list', 'faq');
    if (list) {
      for (const tr of [...list.querySelectorAll('tr')].slice(0, 4)) await hover(tr.querySelector('.row-title') || tr, 900);
      Issue.ok(R(list, 2), 'LP の Q&A と同じ 4 問（子ども連れ・日本語・予約先・事前予約）');
      await hold(2600);
      Issue.hide();
    }
    Caption.set('設定 › AI コンシェルジュ：API キー、予約ページ、LINE の友だち追加');
    const mset = W('#menu-settings');
    await hover(W('#menu-settings > a'), 300);
    if (mset) mset.classList.add('opensub');
    await wait(250);
    await click(W('#menu-settings a[href*="kanucha-concierge"]') || W('#menu-settings > a'));
    if (mset) mset.classList.remove('opensub');
    await wpScreen('settings', { loading: false, after: 400 });
    const fs0 = W('#kc_lang_ja');
    if (fs0) { await hover(fs0.closest('fieldset') || fs0, 1200); Issue.ok(R(() => fs0.closest('td') || fs0, 4), '回答する言語（既定：日本語・English）'); await hold(1800); Issue.hide(); }
    await secretType('api_key');
    Caption.set('予約ページ：宿泊（予約エンジン）とアクティビティ予約のアドレス（Web チームのメールからコピー）');
    await urlPaste('booking', 'https://go-kanucharesort.reservation.jp');
    await urlPaste('activity', 'https://activity.kanucha.jp/top');
    await WP.scroll(420, 800);
    await urlPaste('line', 'https://page.line.me/kanucharesort');
    const cb = W('#kc_line_coupon');
    if (cb) { await click(cb, { kind: 'arrow' }); cb.checked = true; }
    await click(W('#submit'));
    skip('15:48');
    await wpScreen('settings-saved', { after: 500 });
    const ok = W('#setting-error-settings_updated');
    if (ok) { Issue.ok(R(ok, 2), '設定を保存しました。'); await wait(1600); Issue.hide(); }
    Caption.set('空き状況は 5 分ごとに更新（予約が埋まったツアーを勧めないように、キャッシュを短く）');
    const cache = W('#kc_cache_min');
    if (cache) { await hover(cache, 1000); Issue.ok(R(cache, 4), '5 分'); await wait(1800); Issue.hide(); }
    const langs = W('#kc_lang_ja');
    if (langs) { await hover(langs.closest('fieldset') || langs, 1600); }
  });

  /* 4 — the test in English (dev copy) */
  scene('test-en', async () => {
    Caption.step(4);
    Caption.set('開発環境の英語 LP（localhost:8888）でテスト：右下に「Ask our concierge」');
    await Browser.clickTab('site');
    await lp('home', DEV + '/', { lang: 'en', after: 500 });
    // the button sits on the LP's own fixed booking bar
    const fixedBar = Store.doc.querySelector('.l-site-footer-fixed');
    await hover(KCW.el.launch, 900);
    Caption.issue('表示崩れ', 'チャットのボタンが、画面下に固定された空室検索バー（予約の入口）に重なっている');
    Issue.show(R(() => KCW.el.launch, 6), 'ボタンが空室検索バーに重なる');
    await hold(3000);
    Issue.hide();
    if (fixedBar) { await hover(fixedBar, 1400); }
    Caption.set('concierge.css：ボタンとチャット画面を空室検索バー（高さ 85px）の上へ');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile(P + 'assets/concierge.css', { top: 0 });
    await Code.overwrite('bottom: 28px', [{ direct: 'bottom: 108px' }], { kps: 14 });
    await Code.overwrite('bottom: 100px', [{ direct: 'bottom: 180px' }], { kps: 14 });
    await Code.save();
    await Win.switchTo('browser');
    KCW.bottom = 108;
    await Browser.reload(async () => { await lp('home', DEV + '/', { lang: 'en', after: 200 }); }, { key: 'F5' });
    Caption.fixed('ボタンが空室検索バーの上に。予約の入口をふさがない');
    Issue.ok(R(() => KCW.el.launch, 6), '空室検索バーの上');
    await hold(2400);
    Issue.hide();
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(900);
    Caption.set('家族旅行のお客様を想定して英語で質問');
    await ask(Q.en, { kps: 22 });
    await KCW.answer(A.enWrong, CTA.ja, { think: 1700 });
    Caption.issue('言語', '英語のページで英語で質問したのに、日本語で答えている（ボタンも日本語）');
    Issue.show(BOT, '日本語の回答');
    await hold(3200);
    Issue.hide();
    // what the chat sent and got back
    Caption.set('DevTools › ネットワーク：チャットは lang=en を送っているのに、API の返事は "lang": "ja"');
    await Keycap.show(['F12'], 600);
    await DevTools.open(true);
    const net = (hl, body) => DevTools.panel('network', '<div class="dt-net"><table><thead><tr><th>名前</th><th>ステータス</th><th>タイプ</th><th>開始元</th><th>サイズ</th><th>時間</th></tr></thead><tbody>' +
      [['localhost', '200', 'document', 'その他', '148 kB', '212 ms'], ['concierge.js?ver=1.0.0', '200', 'script', '(index)', '2.1 kB', '6 ms'], ['chat', '200', 'fetch', 'concierge.js:12', '1.4 kB', '3.82 s', 1]]
        .map((r) => '<tr' + (r[6] && hl ? ' class="kb-net-hl"' : '') + '>' + r.slice(0, 6).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>' + (body || '') + '</div>');
    net(false);
    await wait(700);
    net(true, '<pre class="kc-json">ペイロード  {"message":"Hi! We\'re a family of four …","lang":"en","history":[]}\nプレビュー    {"lang":"ja","answer":"ご家族でのご滞在、ありがとうございます。…","ctas":[{"label":"宿泊を予約する","url":"<span class="pii">https://…/ja</span>"}, …]}</pre>');
    await hoverUi($('.kb-net-hl td'), { hold: 1400 });
    const pre = $('.kc-json');
    if (pre) { Issue.show(() => screenRect(pre), 'lang: en を送って lang: ja が返る'); await hold(2800); Issue.hide(); }
    await Keycap.show(['F12'], 500);
    await DevTools.open(false);
    // the cause: lang() took the site's locale
    Caption.set('原因：回答の言語をサイトのロケール（このコピーは ja）から決めていた。チャットが送る lang を使う');
    await Win.switchTo('code');
    await Code.panel(false);
    const b0 = PL.bug(0);
    await Code.openFile(P + CHAT);
    const l0 = Code.findLine(/KC_Settings::page_lang\(\);/);
    if (l0 >= 0) { await Code.reveal(l0, 600); Issue.show(linesRect(l0, l0 + 1, 900), 'サイトの言語（ja）で答えていた'); await hold(2400); Issue.hide(); }
    await Code.overwrite('KC_Settings::page_lang()', [{ direct: "sanitize_key( (string) $req->get_param( 'lang' ) )" }], { kps: 30 });
    await Code.overwrite("$lang : 'ja';", [{ direct: "$lang : 'en';" }], { kps: 18, offset: 8, len: 4 });
    Caption.set('ボタンの文言も、日本語に固定していたのを訪問者の言語に');
    await Code.overwrite("self::LABELS['ja'];", [{ direct: "self::LABELS[ $lang ] ?? self::LABELS['en'];" }], { kps: 30 });
    void b0;
    await Code.save();
    skip('15:56');
    // again
    await Win.switchTo('browser');
    await Browser.reload(async () => { await lp('home', DEV + '/', { lang: 'en', after: 200 }); }, { key: 'F5' });
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(600);
    await ask(Q.en, { paste: true });
    await KCW.answer(A.en, CTA.en.slice(0, 2), { think: 1800, ms: 28 });
    Caption.fixed('英語で回答：冬のアクティビティから 3 つ、空き状況つき。ボタンも英語に');
    Issue.ok(BOT, 'Glass-Bottom Boat Tour・Gel Candle・Stargazing');
    await hold(3000);
    Issue.hide();
    const ctas = KCW.ctaEls();
    await hover(ctas[0], 900);
    ctas[0].classList.add('hover');
    Caption.set('「Book your stay」→ 予約エンジンの英語ページ（/en）、「Reserve this activity」→ アクティビティ予約（lng=en-US）');
    await hold(2600);
    ctas[0].classList.remove('hover');
    // the response again: lang en, the buttons' addresses with /en
    await Keycap.show(['F12'], 600);
    await DevTools.open(true);
    DevTools.panel('network', '<div class="dt-net"><table><thead><tr><th>名前</th><th>ステータス</th><th>タイプ</th><th>開始元</th><th>サイズ</th><th>時間</th></tr></thead><tbody><tr class="kb-net-hl"><td>chat</td><td>200</td><td>fetch</td><td>concierge.js:12</td><td>1.9 kB</td><td>4.06 s</td></tr></tbody></table>' +
      '<pre class="kc-json">プレビュー    {"lang":"en","answer":"Great choice for a family winter trip! …","ctas":[{"label":"Book your stay","url":"<span class="pii">https://…/en</span>"},{"label":"Reserve this activity","url":"<span class="pii">https://…?lng=en-US</span>"},{"label":"Add us on LINE — 10% OFF coupon","line":true, …}]}</pre></div>');
    const pre2 = $('.kc-json');
    if (pre2) { Issue.ok(() => screenRect(pre2), '"lang":"en"・予約ページは /en・lng=en-US'); await hold(2600); Issue.hide(); }
    await Keycap.show(['F12'], 500);
    await DevTools.open(false);
    skip('15:58');
    // follow-up questions: the answers come from the Q&A
    Caption.set('続けて質問：Q&A に答えがある質問（日本語が話せなくても大丈夫？）');
    await ask(Q.en2, { kps: 22 });
    await KCW.answer(A.en2, [], { think: 1500, ms: 32 });
    Issue.ok(BOT, 'Q&A「Is it okay if I don\'t speak Japanese?」の答え');
    await hold(2600);
    Issue.hide();
    Caption.set('予約が必要か：Q&A（人気のアクティビティは事前予約）＋ 空き状況（残り 2 席）→ そのまま予約ボタン');
    await ask(Q.en3, { kps: 22 });
    await KCW.answer(A.en3, [{ label: 'Reserve this activity' }], { think: 1500, ms: 32 });
    const act = KCW.ctaEls().pop();
    await hover(act, 1200);
    Issue.ok(R(act, 3), 'アクティビティ予約へ（英語）');
    await hold(2200);
    Issue.hide();
  });

  /* 5 — 繁體中文 */
  scene('zh', async () => {
    Caption.step(5);
    Caption.set('繁體中文の LP（開発環境）で、台湾からのカップルを想定して質問（テスト用の質問をコピー）');
    await lp('zh', 'http://localhost:8889/', { lang: 'zh-hant', after: 500 });
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(700);
    await ask(Q.zh, { paste: true });
    await KCW.answer(A.zhWrong, CTA.en.slice(0, 2), { think: 1700, ms: 30 });
    Caption.issue('設定もれ', '繁體中文のページなのに英語で回答：設定の「回答する言語」に繁體中文が入っていない');
    Issue.show(BOT, '英語の回答');
    await hold(3000);
    Issue.hide();
    await Browser.clickTab('wp');
    await wpScreen('settings-saved', { loading: false, after: 400 });
    const zh = W('#kc_lang_zh-hant');
    if (zh) { Issue.show(R(() => zh.closest('label'), 4), '繁體中文：未チェック'); await hold(2000); Issue.hide(); await click(zh, { kind: 'arrow' }); zh.checked = true; }
    await click(W('#submit'));
    await wpScreen('settings-zh', { after: 400 });
    skip('16:02');
    await Browser.clickTab('site');
    await Browser.reload(async () => { await lp('zh', 'http://localhost:8889/', { lang: 'zh-hant', after: 200 }); }, { key: 'F5' });
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(600);
    await ask(Q.zh, { paste: true });
    await KCW.answer(A.zh, CTA.zh, { think: 1800, ms: 28 });
    Caption.fixed('繁體中文で回答。予約ボタンは予約エンジンの繁體中文ページ（/zh-tw）');
    Issue.ok(BOT, '繁體中文の回答');
    await hold(2800);
    Issue.hide();
    Caption.set('もう 1 問：Q&A の英語の答え（日本語が話せなくても大丈夫）を、繁體中文で返す');
    await ask('我們不會說日語，沒問題嗎？', { paste: true });
    await KCW.answer('請放心。館內的標示與菜單皆有多國語言，也有會說外語的工作人員。住宿期間也可以隨時在這裡用中文詢問。', [], { think: 1500, ms: 34 });
    Issue.ok(BOT, 'Q&A の答えを繁體中文で');
    await hold(2400);
    Issue.hide();
  });

  /* 6 — the LINE coupon */
  scene('line', async () => {
    Caption.step(6);
    Caption.set('予約の案内のあとに LINE 友だち割引：友だち追加で 10%OFF のクーポン（LINE 公式アカウントで配信）');
    const line = KCW.ctaEls().find((e) => e.classList.contains('kcw-line'));
    if (line) { await hover(line, 1200); Issue.ok(R(line, 3), '加入 LINE 好友即享 9 折優惠券（= 10%OFF）'); await hold(2600); Issue.hide(); }
    // the coupon itself: LINE Official Account Manager (friends only, sent with the greeting when they add the account)
    Caption.set('LINE 公式アカウント › クーポン：友だち限定 10%OFF（11/16 公開予定）を確認');
    await Browser.newTab('line');
    Browser.nav('line', { title: 'クーポン | LINE Official Account Manager', url: 'https://manager.line.biz/account/{{@kanucharesort}}/coupon', page: 'line', fav: 'line' });
    Browser.loading('line', true);
    LineOA.show('list');
    await wait(700);
    Browser.loading('line', false);
    const rowL = document.getElementById('loaRow');
    await hover(rowL, 1200);
    if (rowL) rowL.classList.add('is-hover');
    await click(rowL);
    Browser.loading('line', true);
    LineOA.show('detail');
    Browser.setUrl('line', 'https://manager.line.biz/account/{{@kanucharesort}}/coupon/{{edit/8812}}');
    await wait(600);
    Browser.loading('line', false);
    const form = document.querySelector('.loa-form');
    if (form) { await hover(form.rows[2], 900); Issue.ok(R(form.rows[2], 2), '割引 10%OFF'); await wait(1800); Issue.hide(); await hover(form.rows[4], 900); Issue.ok(R(form.rows[4], 2), '公開範囲：友だちのみ'); await wait(1800); Issue.hide(); }
    const greet = document.getElementById('loaGreet');
    Caption.set('あいさつメッセージ：友だち追加と同時にクーポンが届く（チャットの LINE ボタン → 友だち追加 → クーポン）');
    if (greet) { await hover(greet, 1000); Issue.ok(R(greet, 3), '友だち追加でクーポンを自動送信'); await hold(2600); Issue.hide(); }
    const prev = document.getElementById('loaPrev');
    if (prev) { await hover(prev, 1600); }
    Caption.set('設定の「友だち割引」をオフにすれば、ボタンは出なくなる（キャンペーン期間だけ表示）');
    await Browser.clickTab('wp');
    await wpScreen('settings-zh', { loading: false, after: 300 });
    await WP.scroll(520, 900);
    const cb = W('#kc_line_coupon');
    if (cb) { await hover(cb.closest('label') || cb, 1400); Issue.ok(R(() => cb.closest('label') || cb, 3), 'LINE 友だち割引の表示'); await hold(2000); Issue.hide(); }
    await WP.scroll(0, 700);
  });

  /* 7 — deploy, the live LP */
  scene('live', async () => {
    Caption.step(7);
    Caption.set('公開の前に E2E テスト（Playwright）：3 言語で質問し、回答の言語と予約ボタンのリンク先を確認');
    await Win.switchTo('code');
    await Code.panel(true);
    await Term.run('npx playwright test tests/concierge.spec.ts', [
      '', 'Running 6 tests using 3 workers', '',
      '  <span class="tg">✓</span>  1 [chromium] › concierge.spec.ts:8:3 › en: answers in English (4.1s)',
      '  <span class="tg">✓</span>  2 [chromium] › concierge.spec.ts:19:3 › en: booking buttons open /en and lng=en-US (3.8s)',
      '  <span class="tg">✓</span>  3 [chromium] › concierge.spec.ts:8:3 › zh-hant: answers in Traditional Chinese (4.4s)',
      '  <span class="tg">✓</span>  4 [chromium] › concierge.spec.ts:19:3 › zh-hant: booking buttons open /zh-tw and lng=zh-TW (3.9s)',
      '  <span class="tg">✓</span>  5 [chromium] › concierge.spec.ts:8:3 › ja: answers in Japanese (4.0s)',
      '  <span class="tg">✓</span>  6 [chromium] › concierge.spec.ts:31:3 › launcher does not cover the booking bar (1.2s)',
      '', '  <span class="tg">6 passed</span> (13.6s)'], { kps: 26 });
    await hold(1600);
    Caption.set('コミットして本番へ（英語・繁體中文の LP に同時に反映）');
    await Term.run('git add -A && git commit -m "Kanucha Concierge: chat endpoint, answer language, CTA labels"', ['[main 4f2c9e1] Kanucha Concierge: chat endpoint, answer language, CTA labels', ' 2 files changed, 168 insertions(+), 2 deletions(-)', ' create mode 100644 wp-content/plugins/kanucha-concierge/includes/class-kc-chat.php'], { kps: 30 });
    await Term.run('git push production main', ['Enumerating objects: 11, done.', 'Writing objects: 100% (7/7), 4.12 KiB | 4.12 MiB/s, done.', 'remote: Deploying to en / zh-hant … done.', 'To production:kanucha-lp.git', '   9b31d07..4f2c9e1  main -> main'], { kps: 30 });
    await wait(600);
    skip('16:14');
    Caption.allDone();
    Caption.set('公開中の英語 LP：右下にコンシェルジュ。Q&A・季節のアクティビティから案内し、予約ページへ');
    await Win.switchTo('browser');
    await Browser.clickTab('site');
    await lp('home', LIVE.home, { lang: 'en', after: 500 });
    mark('live');
    await Store.scroll(700, 1500);
    await wait(500);
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(1200);
    Caption.set('本番で確認：Q&A の質問（小さな子ども連れでも楽しめる？）');
    await ask('Can families with small children enjoy their stay?', { kps: 22 });
    await KCW.answer("Absolutely. We have spacious rooms, a kids' pool, and children's menus so the whole family can have a wonderful time. In winter, the Glass-Bottom Boat Tour is a family favorite.", CTA.en.slice(0, 1), { think: 1500, ms: 32 });
    await hold(2200);
    Caption.set('繁體中文の LP も同じく反映（ボタンの文言・回答の言語）');
    await lp('zh', LIVE.zh, { lang: 'zh-hant', after: 600 });
    await hover(KCW.el.launch, 1400);
    Issue.ok(R(KCW.el.launch, 4), '詢問禮賓服務');
    await hold(2000);
    Issue.hide();
    await click(KCW.el.launch);
    KCW.open(true);
    await wait(800);
    await ask('從那霸機場要怎麼去？', { paste: true });
    await KCW.answer('從那霸機場可搭乘飯店的接駁巴士（需預約）或計程車，開車約 1 小時 30 分鐘。也可以在度假村租車（Kanucha Car Rental）。詳細請參考「Access」頁面。', [], { think: 1500, ms: 34 });
    Issue.ok(BOT, 'アクセスの質問にも繁體中文で');
    await hold(2200);
    Issue.hide();
    KCW.open(false);
    await Store.scroll(800, 1600);
    await wait(800);
    Caption.set('カヌチャリゾートの観光 LP：多言語 AI コンシェルジュ・空き状況・予約導線・LINE 友だち割引');
    await wait(4200);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: ['home', 'act', 'zh'],
    fontText: JSON.stringify(Q) + JSON.stringify(A) + JSON.stringify(CTA) + F.REQ,
    async prepare() {
      const tree = [['docs', 'dir', 1], ['docs/request.md'], ['wp-content', 'dir', 1], ['wp-content/plugins', 'dir', 1], [P.slice(0, -1), 'dir', 1], [P + 'assets', 'dir', 0], [P + 'assets/concierge.css'], [P + 'assets/concierge.js'], [P + 'includes', 'dir', 1], [P + 'includes/class-kc-knowledge.php'], [P + 'includes/class-kc-settings.php'], [P + 'kanucha-concierge.php'], ['README.md']];
      const files = { ...F.files };
      delete files[P + CHAT];
      Code.init(files, tree);
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Browser.addTab({ id: 'wp', title: WP.title('plugins'), url: WP.url('plugins'), page: 'wp', fav: 'wp' });
      Browser.addTab({ id: 'site', title: (S.pages && S.pages.home && S.pages.home.title) || S.title, url: LIVE.home, page: 'store', fav: 'store' });
      Browser.activate('wp');
      await WP.preload(Object.keys(window.WP_SNAPSHOT.pages));
      await WP.show('plugins');
      D.Win.open('browser', 'max');
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
})();
