/*
 * The real WordPress screens of the wp-kanucha-lp video, captured from WordPress itself
 * (tools/wp/playground.js: WordPress Playground — real WordPress + PHP in the browser, Japanese admin, no account).
 *
 *   node tools/snapshots/wp-kanucha-lp/capture-wp.js [screenshot folder]
 *   → node tools/webp.js wp-kanucha-lp
 *
 * The site is the developer's local copy of the English LP (http://localhost:8888, as wp-env serves it). The plugin is the
 * video's own (public/videos/wp-kanucha-lp/js/plugin-src.js — the same source VS Code shows), installed and activated for
 * real; every screen of it is its real output:
 *   plugins         the plugins list with Kanucha Concierge active
 *   faq             Q&A（AI 用）: the four questions of the live LP's Q&A section (text as published on en.kanucha.jp)
 *   settings        設定 › AI コンシェルジュ as first opened (defaults: 日本語・English)
 *   settings-saved  saved as typed in the video (the booking pages, LINE, the coupon on — 繁體中文 still off)
 *   settings-zh     繁體中文 ticked and saved again
 * The booking / LINE addresses are typed into look-alike boxes in the video and shown blurred; here they are stand-ins
 * (example.test) so that no real address of the resort is stored in the capture.
 * Changed for the demo: the Playground address → http://localhost:8888, the capture date → 2026-11-14.
 */
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const WPC = require(path.join(ROOT, 'tools/wp/playground'));
const PLUGIN = require(path.join(ROOT, 'public/videos/wp-kanucha-lp/js/plugin-src.js'));
const ID = 'wp-kanucha-lp';
const SHOTS = process.argv[2] || null;
const { log } = WPC;
const DEV = 'http://localhost:8888';

// the Q&A of the live LP (en.kanucha.jp, top page, "Q&A")
const FAQ = [
  ['Can families with small children enjoy their stay?', "Absolutely. We have spacious rooms, a kids' pool, and children's menus to ensure the whole family can have a wonderful time. Please enjoy a worry-free stay."],
  ["Is it okay if I don't speak Japanese?", 'Please rest assured. Our signs and menus are multilingual, and we have staff who speak foreign languages. Please feel free to reach out to us anytime during your stay.'],
  ['Where is the best place to book? Are there any benefits for booking on the official website?', 'Our official website offers the "Best Rate Guarantee" and accommodation plans with exclusive benefits. We recommend booking through our official website.'],
  ['Do activities require advance reservations?', 'We recommend booking popular activities in advance. You can make reservations and inquiries on our official website or at the activity counter in the resort.'],
];

const pluginFiles = (stage) => Object.fromEntries(Object.entries(PLUGIN.files(stage)).map(([p, t]) => [PLUGIN.DIR + p, t]));

(async () => {
  const cap = await WPC.start({ id: ID, site: DEV, date: '2026-11-14', time: '15:52', shots: SHOTS, serverPath: '/var/www/html/wp-content/' });
  await cap.boot(WPC.blueprint({
    title: 'Kanucha Resort',
    tagline: "Okinawa's Expansive Paradise Resort Hotel & Golf",
    themes: ['twentytwentyfive'],
  }));

  await cap.files(pluginFiles(0));
  const lint = await cap.php("$bad = []; foreach ( array_merge( glob( WP_PLUGIN_DIR . '/kanucha-concierge/*.php' ), glob( WP_PLUGIN_DIR . '/kanucha-concierge/includes/*.php' ) ) as $f ) { try { token_get_all( file_get_contents( $f ), TOKEN_PARSE ); } catch ( ParseError $e ) { $bad[] = basename( $f ) . ':' . $e->getLine() . ' ' . $e->getMessage(); } } return $bad;");
  if (lint.length) throw new Error('PHP syntax: ' + lint.join(' | '));
  await cap.php(`
    require_once ABSPATH . 'wp-admin/includes/plugin.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    if ( file_exists( WP_PLUGIN_DIR . '/hello.php' ) ) unlink( WP_PLUGIN_DIR . '/hello.php' );
    if ( is_dir( WP_PLUGIN_DIR . '/akismet' ) ) delete_plugins( [ 'akismet/akismet.php' ] );
    $r = activate_plugin( 'kanucha-concierge/kanucha-concierge.php' );
    update_user_meta( 1, 'show_welcome_panel', 0 );
    foreach ( get_posts( [ 'post_type' => [ 'post', 'page' ], 'post_status' => 'any', 'numberposts' => -1 ] ) as $p ) wp_delete_post( $p->ID, true );
    return is_wp_error( $r ) ? $r->get_error_message() : 'ok';`);
  // the Q&A, published one minute apart in the video's afternoon
  await cap.php(`
    KC_Knowledge::register();
    foreach ( $data as $i => $qa ) {
      $t = strtotime( '2026-11-14 15:4' . $i . ':00 Asia/Tokyo' );
      wp_insert_post( [ 'post_type' => 'kc_faq', 'post_status' => 'publish', 'post_title' => $qa[0], 'post_content' => $qa[1], 'menu_order' => $i,
        'post_date' => wp_date( 'Y-m-d H:i:s', $t ), 'post_date_gmt' => gmdate( 'Y-m-d H:i:s', $t ) ] );
    }
    return wp_count_posts( 'kc_faq' )->publish;`, FAQ);
  await cap.translations();

  await cap.go('/wp-admin/plugins.php', '.wp-list-table.plugins');
  await cap.capture('plugins');
  await cap.go('/wp-admin/edit.php?post_type=kc_faq', '.wp-list-table');
  await cap.capture('faq');
  await cap.go('/wp-admin/options-general.php?page=kanucha-concierge', '#kc_api_key');
  await cap.capture('settings', { inputs: [['#kc_api_key', 'api_key'], ['#kc_booking_url', 'booking'], ['#kc_activity_url', 'activity'], ['#kc_line_url', 'line']] });

  // saved as in the video: 繁體中文 still off, the LINE coupon on
  await cap.type('#kc_api_key', 'sk-ant-demo-0000000000000000');
  await cap.type('#kc_booking_url', 'https://booking.example.test');
  await cap.type('#kc_activity_url', 'https://activity.example.test/top');
  await cap.type('#kc_line_url', 'https://line.example.test/add');
  await cap.click('#kc_line_coupon');
  await cap.click('#submit');
  await cap.settle('#setting-error-settings_updated');
  await cap.capture('settings-saved');
  log('saved', JSON.stringify(await cap.php("return get_option( 'kc_settings' );")));

  // 繁體中文 ticked, saved again
  await cap.click('#kc_lang_zh-hant');
  await cap.click('#submit');
  await cap.settle('#setting-error-settings_updated');
  await cap.capture('settings-zh');
  cap.data.settings = await cap.php("$s = get_option( 'kc_settings' ); unset( $s['api_key'] ); return $s;");

  // the final files (the language and labels fixed): same admin screens
  await cap.files(pluginFiles(1));
  await cap.finish();
})().catch((e) => { console.error(e); process.exit(1); });
