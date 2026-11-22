/*
 * The REAL WordPress screens of the wp-maruearth-booking video, from WordPress itself (WordPress Playground through
 * tools/wp/playground.js).
 *
 *   node tools/snapshots/wp-maruearth-booking/capture-wp.js [shots folder]   → node tools/webp.js wp-maruearth-booking
 *
 * The site as zamami-maruearth.com runs it: its theme's slug (maru_earth — a stand-in theme, the admin never shows its
 * pages), MW WP Form (the live reservation form is MW WP Form "mw-wp-form-747"); the form 「ツアー予約」 is created with
 * the id 747 and the live form's fields (names, choices, placeholders as published on /reservation/).
 * The plugin is the video's own (public/videos/wp-maruearth-booking/js/plugin-src.js — the same source VS Code shows),
 * installed and activated for real; every admin screen is its real output:
 *   plugins          the plugin list (MW WP Form, maru earth 予約連携)
 *   mwf-edit         the form's edit screen, the validation rule of 「tourmenu」 opened: the plugin's 残席チェック listed
 *                    by MW WP Form itself (registered through mwform_validation_rules), not yet ticked
 *   mwf-saved        ticked and 更新 pressed (the real update)
 *   settings         設定 › maru earth 予約連携 (empty; its three boxes are typed in the video)
 *   settings-saved   saved (WordPress' own 「設定を保存しました。」), the token as the password box shows it
 * The Make webhook, the Airtable base id and token are invented (the token never shows: a password box, blurred).
 * Changed for the demo (besides tools/wp/playground.js' rules): none.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const WPC = require(path.join(ROOT, 'tools/wp/playground'));
const PLUGIN = require(path.join(ROOT, 'public/videos/wp-maruearth-booking/js/plugin-src.js'));
const ID = 'wp-maruearth-booking';
const SHOTS = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const { log, wait } = WPC;
const SITE = 'https://zamami-maruearth.com';
const OPT = {
  webhook: 'https://hook.us2.make.com/7k2m9xq4w8ybn3c5tfj6rhd1pz0vagle',
  base: 'appR7mQ2xKz9LbN4c',
  token: 'patX8wVq2mKc7Rb4N.9f3e1c7a5b2d8064e9a1c3f5b7d9e2a4c6f8b0d2e4a6c8f0b1d3e5a7c9f1b3d5e7',
};

// the live reservation form's fields (zamami-maruearth.com/reservation/, MW WP Form)
const TOURS = ['SUP & シュノーケリング：午前', 'SUP & シュノーケリング：午後', 'SUP：サンライズ', 'SUP：サンセット', 'カヤック & シュノーケリング：午前', 'カヤック & シュノーケリング：午後', 'カヤック：サンライズ', 'カヤック：サンセット', 'ビーチエントリーシュノーケリング：午前', 'ビーチエントリーシュノーケリング：午後', 'SUP or カヤックのみ：午前', 'SUP or カヤックのみ：午後', 'アクセサリーワークショップ（雨天時 & 土日）：午前', 'アクセサリーワークショップ（雨天時 & 土日）：午後'];
const ARRIVE = ['泊港 09：00（クィーンざまみ）', '泊港 13：00（クィーンざまみ）', '泊港 15：00または16：00（クィーンざまみ）', '泊港 10：00（フェリーざまみ）', '阿嘉港 08：00（村内航路）', '阿嘉港 12：15（村内航路）', '阿嘉港 15：30（村内航路）', '阿嘉港 17：45（村内航路）', '上記以外の航路（備考欄にお書き下さい）', '未定'];
const LEAVE = ['座間味港 10：00（クィーンざまみ）', '座間味港 14：20（クィーンざまみ）', '座間味港 16：20または17：00（クィーンざまみ）', '座間味港 14：00 / 15：00 / 16：00（フェリーざまみ）', '阿嘉港行 14：30（村内航路）', '阿嘉港行 17：15または17：30（村内航路）', 'それ以外の航路（備考欄にお書きください）', '未定'];
const row = (req, label, field) => `<tr><th>${req ? '<span class="req">必須</span>' : '<span class="opt">任意</span>'}${label}</th><td>${field}</td></tr>`;
const FORM = `<table class="formTable">
${row(1, 'お名前', '[mwform_text name="name" size="60"]')}
${row(1, 'フリガナ', '[mwform_text name="kana" size="60"]')}
${row(1, '電話番号', '[mwform_tel name="tel"]')}
${row(1, 'メールアドレス', '[mwform_email name="mailaddress" size="60"]')}
${row(1, '国籍', '[mwform_text name="nationality" size="60" placeholder="日本"]')}
${row(1, 'ツアー希望日', '[mwform_datepicker name="tourdate" placeholder="クリックしてカレンダー表示"]')}
${row(1, 'ご希望のツアー', `[mwform_radio name="tourmenu" children="${TOURS.join(',')}" vertically="true"]`)}
${row(1, '座間味島への到着日', '[mwform_datepicker name="arrivaldate" placeholder="クリックしてカレンダー表示"]')}
${row(1, '到着時の乗船フェリー', `[mwform_select name="arrivalferry" children=":選択してください,${ARRIVE.join(',')}"]`)}
${row(0, '宿泊先', '[mwform_text name="accommodation" size="60"]')}
${row(1, '座間味島からの出発日', '[mwform_datepicker name="departuredate" placeholder="クリックしてカレンダー表示"]')}
${row(1, '出発時の乗船フェリー', `[mwform_select name="departureferry" children=":選択してください,${LEAVE.join(',')}"]`)}
${row(1, '男性人数', '[mwform_number name="numberOfMen" min="0"]')}
${row(1, '女性人数', '[mwform_number name="numberOfWomen" min="0"]')}
${row(0, 'お子様の人数', '[mwform_number name="numberOfKids" min="0"]')}
${row(1, '参加者の言語対応', '[mwform_radio name="language" children="全員が日本語か英語を話せる,1人以上は話せる,誰も話せない"]')}
${row(1, '海でのシュノーケル経験', '[mwform_radio name="snorkel" children="全員経験あり,1人以上は経験あり,誰も経験なし"]')}
${row(1, '60歳以上の方', '[mwform_radio name="over60" children="いる,いない"]')}
${row(1, '体重が75kg以上ある方', '[mwform_radio name="over75kg" children="いる,いない"]')}
${row(1, 'ツアー参加者 年齢', '[mwform_textarea name="age" placeholder="ツアー参加者全員の年齢をご記入ください"]')}
${row(1, 'ツアー参加者 足サイズ', '[mwform_textarea name="footsize" placeholder="ツアー参加者の足のサイズをご記入ください"]')}
${row(0, '参加者情報', '[mwform_textarea name="feature" placeholder="参加者の身長と体重（任意）と年齢をご記入ください"]')}
${row(0, '備考', '[mwform_textarea name="remarks" placeholder="その他にも補足情報があればご記入ください"]')}
</table>
<p class="submitBtn">[mwform_backButton value="入力内容を修正する"][mwform_submitButton name="submitConfirm" confirm_value="送信内容を確認する" submit_value="送信する"]</p>`;
const REQUIRED = ['name', 'kana', 'tel', 'mailaddress', 'nationality', 'tourdate', 'tourmenu', 'arrivaldate', 'arrivalferry', 'departuredate', 'departureferry', 'numberOfMen', 'numberOfWomen', 'language', 'snorkel', 'over60', 'over75kg', 'age', 'footsize'];
const SETTING = {
  querystring: false,
  usedb: true,
  mail_subject: '【maru earth】ツアーのご予約を承りました（仮予約）',
  mail_from: 'info@zamami-maruearth.com',
  mail_sender: 'maru earth',
  mail_content: '{name} 様\n\nこの度は maru earth のツアーにお申込みいただき、ありがとうございます。\n空き状況を確認のうえ、改めてご予約確定のご連絡をいたします。',
  automatic_reply_email: 'mailaddress',
  mail_to: 'info@zamami-maruearth.com',
  admin_mail_subject: '【ツアー予約】{tourdate} {tourmenu} {name} 様',
  complete_message: 'ご予約のお申込みありがとうございました。\n確認メールをお送りしましたので、ご確認ください。',
  input_url: '/reservation/', confirmation_url: '', complete_url: '/reservation/complete/', validation_error_url: '',
  validation: REQUIRED.map((k) => ({ target: k, noempty: '1', ...(k === 'mailaddress' ? { mail: '1' } : {}), ...(k === 'tel' ? { tel: '1' } : {}) })),
};

const pluginFiles = () => Object.fromEntries(Object.entries(PLUGIN.files(2)).map(([p, t]) => [PLUGIN.DIR + p, t]));

(async () => {
  const cap = await WPC.start({ id: ID, site: SITE, date: '2026-11-04', time: '15:52', shots: SHOTS });
  await cap.boot(WPC.blueprint({ title: 'maru earth', tagline: '小さなお子さまから大人まで、家族一緒に楽しめるマリンショップ', plugins: ['mw-wp-form'] }));
  const php = async (code, data) => {
    for (let i = 0; ; i++) {
      try { return await cap.php(code, data); } catch (e) { if (i > 5 || !/could not connect|PHP failed \(404\)|reloading/i.test(e.message)) throw e; log('  php retry', i + 1); await wait(4000); await cap.go('/wp-admin/', '#wpadminbar').catch(() => null); }
    }
  };
  await wait(3000);
  // the live theme's slug (a stand-in: no screen of the video shows its pages from here)
  await cap.files({
    'wp-content/themes/maru_earth/style.css': '/*\nTheme Name: maru_earth\n*/\n',
    'wp-content/themes/maru_earth/index.php': "<?php get_header(); while ( have_posts() ) { the_post(); the_content(); } get_footer();\n",
    'wp-content/themes/maru_earth/header.php': '<!DOCTYPE html><html <?php language_attributes(); ?>><head><meta charset="utf-8"><?php wp_head(); ?></head><body <?php body_class(); ?>>\n',
    'wp-content/themes/maru_earth/footer.php': '<?php wp_footer(); ?></body></html>\n',
  });
  await php("switch_theme( 'maru_earth' ); @unlink( WP_PLUGIN_DIR . '/hello.php' ); return get_stylesheet();");
  // the pages of the live site's menu, the reservation form (id 747 as on the live site) with its settings
  const ids = await php(`$ids = [];
    foreach ( [ 1, 2, 3 ] as $x ) wp_delete_post( $x, true );
    foreach ( $data['pages'] as $p ) $ids[ $p[1] ] = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $p[0], 'post_name' => $p[1] ] );
    $f = wp_insert_post( [ 'import_id' => 747, 'post_type' => 'mw-wp-form', 'post_status' => 'publish', 'post_title' => 'ツアー予約', 'post_content' => $data['form'] ] );
    update_post_meta( $f, 'mw-wp-form', $data['setting'] );
    wp_update_post( [ 'ID' => $ids['reservation'], 'post_content' => '[mwform_formkey key="' . $f . '"]' ] );
    update_option( 'show_on_front', 'page' ); update_option( 'page_on_front', $ids['home'] );
    $ids['form'] = $f; return $ids;`, { pages: [['HOME', 'home'], ['ツアーメニュー', 'tourmenu'], ['ツアー予約', 'reservation'], ['よくある質問', 'faq'], ['お知らせ', 'news'], ['お問い合わせ', 'contact'], ['プライバシーポリシー', 'policy']], form: FORM, setting: SETTING });
  log('ids', ids);
  if (+ids.form !== 747) throw new Error('form id ' + ids.form);
  // the plugin: its files, activated
  await cap.files(pluginFiles());
  const act = await php("$r = activate_plugin( 'maru-booking/maru-booking.php' ); return is_wp_error( $r ) ? $r->get_error_message() : is_plugin_active( 'maru-booking/maru-booking.php' );");
  log('activate', act);
  cap.data.formId = 747;
  await cap.view('max');

  // ---- the plugin list
  await cap.go('/wp-admin/plugins.php', '.wp-list-table');
  await cap.capture('plugins');

  // ---- the form: its validation rule for tourmenu opened, 残席チェック listed (not ticked)
  await cap.go('/wp-admin/post.php?post=747&action=edit', '#post-body');
  await wait(2500);
  const openRule = async () => cap.eval(() => {
    const box = [...document.querySelectorAll('.repeatable-box')].find((b) => (b.querySelector('.targetKey') || {}).value === 'tourmenu');
    if (!box) throw new Error('no tourmenu rule');
    box.querySelector('.repeatable-box-content').style.display = 'block';
    box.classList.add('demo-open');
    box.id = 'demo-rule-tourmenu';
    const mv = document.querySelector('#mw-wp-form_validation, [id*="validation"].postbox');
    window.scrollTo(0, box.getBoundingClientRect().top + window.scrollY - 260);
    const cb = box.querySelector('input[name*="[maru_seats]"]');
    if (cb) cb.id = 'demo-seats';
    return { hasSeats: !!cb, box: !!mv };
  });
  cap.data.rule = await openRule();
  log('rule', cap.data.rule);
  await cap.capture('mwf-edit');
  // ticked, 更新 (the real update)
  await cap.eval(() => { const cb = document.querySelector('#demo-seats'); cb.checked = true; const b = document.querySelector('#publish'); setTimeout(() => b.click(), 0); });
  await wait(6000);
  await cap.go('/wp-admin/post.php?post=747&action=edit&message=1', '#post-body');
  await wait(2500);
  cap.data.saved = await openRule();
  cap.data.savedTicked = await cap.eval(() => document.querySelector('#demo-seats').checked);
  log('saved', cap.data.saved, cap.data.savedTicked);
  await cap.capture('mwf-saved');

  // ---- the plugin's settings
  await cap.go('/wp-admin/options-general.php?page=maru-booking', '#maru-webhook');
  await cap.capture('settings', { inputs: [['#maru-webhook', 'webhook'], ['#maru-base', 'base'], ['#maru-token', 'token']] });
  await php("update_option( 'maru_booking', $data ); return get_option( 'maru_booking' )['base'];", OPT);
  await cap.go('/wp-admin/options-general.php?page=maru-booking&settings-updated=true', '#maru-webhook');
  await cap.capture('settings-saved');

  await cap.finish();
})().catch((e) => { console.error(e); process.exit(1); });
