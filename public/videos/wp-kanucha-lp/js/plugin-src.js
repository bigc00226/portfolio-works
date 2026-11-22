/*
 * The plugin this video writes — wp-content/plugins/kanucha-concierge (Kanucha Concierge): the ONE source of the PHP / JS
 *   - VS Code shows and types (js/files.js, js/scenario.js — window.KC_PLUGIN), and
 *   - tools/snapshots/wp-kanucha-lp/capture-wp.js installs into the real WordPress (require()) and runs there,
 * so the plugin's admin screens in the video (設定 › AI コンシェルジュ, the Q&A list, the plugins list) are this code's
 * real output. The resort's own code is not public: the plugin is written for the demo. The AI service and the
 * availability feed it calls are not called in the capture (no keys, no network): the chat answers in the video are
 * reconstructed (js/apps.js), as the docs say.
 *
 * files(stage): 0 — as first written (the mistakes of the video), 1 — the answer language and the button label fixed
 * (= the final files). Indented with tabs (WordPress coding standards); written here with 4 spaces.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KC_PLUGIN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DIR = 'wp-content/plugins/kanucha-concierge/';
  const tabs = (s) => s.replace(/^((?: {4})+)/gm, (m) => '\t'.repeat(m.length / 4));
  const F = {};

  F['kanucha-concierge.php'] = String.raw`<?php
/**
 * Plugin Name:       Kanucha Concierge
 * Description:       訪沖旅行者向けの多言語 AI コンシェルジュ（旅行案内・アクティビティのおすすめ・空き状況・予約ページへの誘導・LINE 友だち割引）。
 * Version:           1.0.0
 * Requires at least: 6.6
 * Requires PHP:      8.1
 * Author:            Kanucha Resort Web Team
 * Text Domain:       kanucha-concierge
 *
 * @package Kanucha_Concierge
 */

defined( 'ABSPATH' ) || exit;

define( 'KC_VERSION', '1.0.0' );
define( 'KC_DIR', plugin_dir_path( __FILE__ ) );
define( 'KC_URL', plugin_dir_url( __FILE__ ) );

require_once KC_DIR . 'includes/class-kc-settings.php';
require_once KC_DIR . 'includes/class-kc-knowledge.php';
require_once KC_DIR . 'includes/class-kc-chat.php';

add_action( 'init', array( 'KC_Knowledge', 'register' ) );
add_action( 'admin_menu', array( 'KC_Settings', 'menu' ) );
add_action( 'admin_init', array( 'KC_Settings', 'register' ) );
add_action( 'rest_api_init', array( 'KC_Chat', 'routes' ) );

/**
 * The chat button on every page of the LP (the language of the page goes along: en / zh-hant / ja).
 */
add_action(
    'wp_enqueue_scripts',
    function () {
        wp_enqueue_style( 'kanucha-concierge', KC_URL . 'assets/concierge.css', array(), KC_VERSION );
        wp_enqueue_script( 'kanucha-concierge', KC_URL . 'assets/concierge.js', array(), KC_VERSION, array( 'strategy' => 'defer' ) );
        wp_localize_script(
            'kanucha-concierge',
            'KC',
            array(
                'endpoint' => esc_url_raw( rest_url( 'kanucha/v1/chat' ) ),
                'nonce'    => wp_create_nonce( 'wp_rest' ),
                'lang'     => KC_Settings::page_lang(),
            )
        );
    }
);
`;

  F['includes/class-kc-settings.php'] = String.raw`<?php
/**
 * 設定 › AI コンシェルジュ.
 *
 * @package Kanucha_Concierge
 */

defined( 'ABSPATH' ) || exit;

/**
 * The plugin's settings (one option: kc_settings).
 */
class KC_Settings {

    const OPTION = 'kc_settings';

    const LANGS = array(
        'ja'      => '日本語',
        'en'      => 'English',
        'zh-hant' => '繁體中文',
        'ko'      => '한국어',
    );

    /**
     * The settings with their defaults.
     */
    public static function get(): array {
        return wp_parse_args(
            (array) get_option( self::OPTION, array() ),
            array(
                'api_key'      => '',
                'model'        => 'claude-haiku-5-5',
                'langs'        => array( 'ja', 'en' ),
                'booking_url'  => '',
                'activity_url' => '',
                'line_url'     => '',
                'line_coupon'  => 0,
                'cache_min'    => 5,
            )
        );
    }

    /**
     * The language of the page the visitor is on (the site language of this subdomain).
     */
    public static function page_lang(): string {
        $locale = determine_locale();
        if ( str_starts_with( $locale, 'zh_TW' ) || str_starts_with( $locale, 'zh_HK' ) ) {
            return 'zh-hant';
        }
        return substr( $locale, 0, 2 );
    }

    public static function menu(): void {
        add_options_page( 'AI コンシェルジュ', 'AI コンシェルジュ', 'manage_options', 'kanucha-concierge', array( __CLASS__, 'page' ) );
    }

    public static function register(): void {
        register_setting( 'kanucha-concierge', self::OPTION, array( 'sanitize_callback' => array( __CLASS__, 'sanitize' ) ) );
    }

    public static function sanitize( $in ): array {
        $in = (array) $in;
        return array(
            'api_key'      => sanitize_text_field( $in['api_key'] ?? '' ),
            'model'        => sanitize_text_field( $in['model'] ?? 'claude-haiku-5-5' ),
            'langs'        => array_values( array_intersect( (array) ( $in['langs'] ?? array() ), array_keys( self::LANGS ) ) ),
            'booking_url'  => esc_url_raw( $in['booking_url'] ?? '' ),
            'activity_url' => esc_url_raw( $in['activity_url'] ?? '' ),
            'line_url'     => esc_url_raw( $in['line_url'] ?? '' ),
            'line_coupon'  => empty( $in['line_coupon'] ) ? 0 : 1,
            'cache_min'    => max( 1, min( 60, absint( $in['cache_min'] ?? 5 ) ) ),
        );
    }

    public static function page(): void {
        $s = self::get();
        $o = self::OPTION;
        ?>
        <div class="wrap">
            <h1>AI コンシェルジュ</h1>
            <p>英語・繁體中文・日本語の LP に表示するチャット（旅行案内・アクティビティのおすすめ・空き状況・予約ページへの誘導）の設定です。回答には「Q&amp;A（AI 用）」とアクティビティの情報を使います。</p>
            <form method="post" action="options.php">
                <?php settings_fields( 'kanucha-concierge' ); ?>
                <h2 class="title">AI</h2>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="kc_api_key">API キー</label></th>
                        <td><input type="password" id="kc_api_key" name="<?php echo esc_attr( $o ); ?>[api_key]" value="<?php echo esc_attr( $s['api_key'] ); ?>" class="regular-text" autocomplete="off"></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="kc_model">モデル</label></th>
                        <td><input type="text" id="kc_model" name="<?php echo esc_attr( $o ); ?>[model]" value="<?php echo esc_attr( $s['model'] ); ?>" class="regular-text"></td>
                    </tr>
                    <tr>
                        <th scope="row">回答する言語</th>
                        <td><fieldset>
                            <?php foreach ( self::LANGS as $code => $label ) : ?>
                                <label style="margin-right:1.4em"><input type="checkbox" id="kc_lang_<?php echo esc_attr( $code ); ?>" name="<?php echo esc_attr( $o ); ?>[langs][]" value="<?php echo esc_attr( $code ); ?>" <?php checked( in_array( $code, $s['langs'], true ) ); ?>> <?php echo esc_html( $label ); ?></label>
                            <?php endforeach; ?>
                            <p class="description">チェックのない言語で質問されたときは英語で答えます。</p>
                        </fieldset></td>
                    </tr>
                </table>
                <h2 class="title">予約ページへの誘導</h2>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="kc_booking_url">宿泊の予約</label></th>
                        <td><input type="url" id="kc_booking_url" name="<?php echo esc_attr( $o ); ?>[booking_url]" value="<?php echo esc_attr( $s['booking_url'] ); ?>" class="large-text"><p class="description">言語のパス（/en・/zh-tw・/ja）はチャットが付けます。</p></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="kc_activity_url">アクティビティの予約</label></th>
                        <td><input type="url" id="kc_activity_url" name="<?php echo esc_attr( $o ); ?>[activity_url]" value="<?php echo esc_attr( $s['activity_url'] ); ?>" class="large-text"></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="kc_cache_min">空き状況の更新間隔</label></th>
                        <td><input type="number" id="kc_cache_min" name="<?php echo esc_attr( $o ); ?>[cache_min]" value="<?php echo esc_attr( $s['cache_min'] ); ?>" min="1" max="60" class="small-text"> 分</td>
                    </tr>
                </table>
                <h2 class="title">LINE</h2>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="kc_line_url">友だち追加の URL</label></th>
                        <td><input type="url" id="kc_line_url" name="<?php echo esc_attr( $o ); ?>[line_url]" value="<?php echo esc_attr( $s['line_url'] ); ?>" class="large-text"></td>
                    </tr>
                    <tr>
                        <th scope="row">友だち割引</th>
                        <td><label><input type="checkbox" id="kc_line_coupon" name="<?php echo esc_attr( $o ); ?>[line_coupon]" value="1" <?php checked( $s['line_coupon'], 1 ); ?>> 予約の案内のあとに「LINE 友だち追加で 10%OFF クーポン」を表示する</label></td>
                    </tr>
                </table>
                <?php submit_button(); ?>
            </form>
        </div>
        <?php
    }
}
`;

  F['includes/class-kc-knowledge.php'] = String.raw`<?php
/**
 * What the AI may answer from: the Q&A (custom post type kc_faq) and the activities of the season.
 *
 * @package Kanucha_Concierge
 */

defined( 'ABSPATH' ) || exit;

/**
 * The knowledge the AI concierge is given (nothing else: it does not invent plans or prices).
 */
class KC_Knowledge {

    public static function register(): void {
        register_post_type(
            'kc_faq',
            array(
                'label'        => 'Q&A（AI 用）',
                'labels'       => array(
                    'name'          => 'Q&A（AI 用）',
                    'singular_name' => 'Q&A',
                    'add_new_item'  => 'Q&A を追加',
                ),
                'public'       => false,
                'show_ui'      => true,
                'show_in_rest' => true,
                'menu_icon'    => 'dashicons-format-chat',
                'supports'     => array( 'title', 'editor' ),
            )
        );
    }

    /**
     * The Q&A as text for the AI (question / answer pairs).
     */
    public static function faq(): string {
        $out = array();
        foreach ( get_posts( array( 'post_type' => 'kc_faq', 'numberposts' => 50, 'orderby' => 'menu_order', 'order' => 'ASC' ) ) as $p ) {
            $out[] = 'Q: ' . $p->post_title . "\nA: " . wp_strip_all_tags( $p->post_content );
        }
        return implode( "\n\n", $out );
    }
}
`;

  F['includes/class-kc-chat.php'] = String.raw`<?php
/**
 * POST /wp-json/kanucha/v1/chat — one turn of the conversation.
 *
 * @package Kanucha_Concierge
 */

defined( 'ABSPATH' ) || exit;

/**
 * The AI concierge: answers in the visitor's language, recommends activities, checks availability and
 * hands over to the booking pages.
 */
class KC_Chat {

    const LABELS = array(
        'en'      => array( 'book' => 'Book your stay', 'activity' => 'Reserve this activity', 'line' => 'Add us on LINE — 10% OFF coupon' ),
        'zh-hant' => array( 'book' => '預訂住宿', 'activity' => '預約此活動', 'line' => '加入 LINE 好友即享 9 折優惠券' ),
        'ja'      => array( 'book' => '宿泊を予約する', 'activity' => 'このアクティビティを予約する', 'line' => 'LINE 友だち追加で 10%OFF クーポン' ),
    );

    const PATHS = array( 'en' => '/en', 'zh-hant' => '/zh-tw', 'ja' => '/ja' );

    public static function routes(): void {
        register_rest_route(
            'kanucha/v1',
            '/chat',
            array(
                'methods'             => 'POST',
                'callback'            => array( __CLASS__, 'reply' ),
                'permission_callback' => '__return_true',
                'args'                => array(
                    'message' => array( 'required' => true, 'type' => 'string' ),
                    'lang'    => array( 'type' => 'string' ),
                    'history' => array( 'type' => 'array' ),
                ),
            )
        );
    }

    /**
     * The language of the answer: the visitor's (the page they are on), if it is enabled; else English.
     */
    public static function lang( WP_REST_Request $req ): string {
        $s    = KC_Settings::get();
        $lang = sanitize_key( (string) $req->get_param( 'lang' ) );
        return in_array( $lang, $s['langs'], true ) ? $lang : 'en';
    }

    public static function reply( WP_REST_Request $req ) {
        $s    = KC_Settings::get();
        $lang = self::lang( $req );
        $text = mb_substr( sanitize_textarea_field( $req->get_param( 'message' ) ), 0, 600 );

        $system = implode(
            "\n",
            array(
                'You are the concierge of Kanucha Resort (Nago, Okinawa: the Yanbaru area of Okinawa Island).',
                'Answer in ' . $lang . '. Be brief and warm. Use only the facts below; if unsure, offer the inquiry form.',
                'Recommend at most three activities of the season, with their availability.',
                '--- Q&A ---',
                KC_Knowledge::faq(),
                '--- Activities (this season) ---',
                wp_json_encode( KC_Availability::season( $s['cache_min'] ), JSON_UNESCAPED_UNICODE ),
            )
        );

        $res = wp_remote_post(
            'https://api.anthropic.com/v1/messages',
            array(
                'timeout' => 20,
                'headers' => array(
                    'x-api-key'         => $s['api_key'],
                    'anthropic-version' => '2023-06-01',
                    'content-type'      => 'application/json',
                ),
                'body'    => wp_json_encode(
                    array(
                        'model'      => $s['model'],
                        'max_tokens' => 700,
                        'system'     => $system,
                        'messages'   => array_merge( (array) $req->get_param( 'history' ), array( array( 'role' => 'user', 'content' => $text ) ) ),
                    )
                ),
            )
        );
        if ( is_wp_error( $res ) || 200 !== wp_remote_retrieve_response_code( $res ) ) {
            return new WP_REST_Response( array( 'error' => 'unavailable' ), 503 );
        }
        $body = json_decode( wp_remote_retrieve_body( $res ), true );

        return array(
            'lang'   => $lang,
            'answer' => $body['content'][0]['text'] ?? '',
            'ctas'   => self::ctas( $lang, $s ),
        );
    }

    /**
     * The buttons under an answer: the booking pages in the visitor's language, and the LINE coupon.
     */
    public static function ctas( string $lang, array $s ): array {
        $l    = self::LABELS[ $lang ] ?? self::LABELS['en'];
        $ctas = array(
            array( 'label' => $l['book'], 'url' => untrailingslashit( $s['booking_url'] ) . ( self::PATHS[ $lang ] ?? '/en' ) ),
            array( 'label' => $l['activity'], 'url' => add_query_arg( 'lng', 'ja' === $lang ? 'ja-JP' : ( 'zh-hant' === $lang ? 'zh-TW' : 'en-US' ), $s['activity_url'] ) ),
        );
        if ( $s['line_coupon'] && $s['line_url'] ) {
            $ctas[] = array( 'label' => $l['line'], 'url' => $s['line_url'], 'line' => true );
        }
        return $ctas;
    }
}

/**
 * The season's activities and their free places (the activity booking system's feed, cached for a few minutes).
 */
class KC_Availability {

    public static function season( int $minutes ): array {
        $cached = get_transient( 'kc_availability' );
        if ( false !== $cached ) {
            return $cached;
        }
        $res  = wp_remote_get( apply_filters( 'kc_availability_feed', '' ), array( 'timeout' => 8 ) );
        $data = is_wp_error( $res ) ? array() : (array) json_decode( wp_remote_retrieve_body( $res ), true );
        set_transient( 'kc_availability', $data, $minutes * MINUTE_IN_SECONDS );
        return $data;
    }
}
`;

  F['assets/concierge.js'] = String.raw`/* Kanucha Concierge — the chat window of the LP (no framework; KC comes from wp_localize_script). */
(() => {
    const T = {
        en: { title: 'Kanucha Concierge', hello: 'Hello! How can I help you plan your stay?', ph: 'Ask about activities, dining, access…' },
        'zh-hant': { title: '卡努佳禮賓服務', hello: '您好！有什麼可以幫您規劃行程的嗎？', ph: '請輸入您的問題…' },
        ja: { title: 'カヌチャ コンシェルジュ', hello: 'こんにちは。ご滞在のご計画をお手伝いします。', ph: 'アクティビティ・お食事・アクセスなど' },
    };
    const t = T[KC.lang] || T.en;
    const history = [];

    async function ask(message) {
        const res = await fetch(KC.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': KC.nonce },
            body: JSON.stringify({ message, lang: KC.lang, history }),
        });
        if (!res.ok) throw new Error('unavailable');
        const data = await res.json();
        history.push({ role: 'user', content: message }, { role: 'assistant', content: data.answer });
        return data;
    }

    function button(cta) {
        const a = document.createElement('a');
        a.className = 'kc-cta' + (cta.line ? ' kc-line' : '');
        a.href = cta.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = cta.label;
        return a;
    }

    window.KanuchaConcierge = { t, ask, button };
})();
`;

  F['assets/concierge.css'] = String.raw`/* above the LP's own fixed booking bar (.l-site-footer-fixed, 85px) */
.kc-launch { position: fixed; right: 28px; bottom: 108px; z-index: 9999; }
.kc-panel { position: fixed; right: 28px; bottom: 180px; width: 380px; max-height: 70vh; border-radius: 18px; background: #fff; }
.kc-cta { display: block; margin-top: 8px; padding: 10px 14px; border-radius: 10px; background: #0f6a7a; color: #fff; text-align: center; }
.kc-cta.kc-line { background: #06c755; }
`;

  /*
   * the mistakes: [file, as the final file has it, as it was first written] — files(stage) puts back the ones not fixed
   *   0  the answer language: the site's locale (determine_locale) — the English LP's visitors got Japanese answers
   *   1  the button labels: one Japanese label for every language
   */
  const BUGS = [
    ['includes/class-kc-chat.php',
      `        $lang = sanitize_key( (string) $req->get_param( 'lang' ) );
        return in_array( $lang, $s['langs'], true ) ? $lang : 'en';`,
      `        $lang = KC_Settings::page_lang();
        return in_array( $lang, $s['langs'], true ) ? $lang : 'ja';`],
    ['includes/class-kc-chat.php',
      `        $l    = self::LABELS[ $lang ] ?? self::LABELS['en'];`,
      `        $l    = self::LABELS['ja'];`],
    // 2  the chat button over the LP's fixed booking bar (空室検索)
    ['assets/concierge.css',
      `/* above the LP's own fixed booking bar (.l-site-footer-fixed, 85px) */
.kc-launch { position: fixed; right: 28px; bottom: 108px; z-index: 9999; }
.kc-panel { position: fixed; right: 28px; bottom: 180px;`,
      `.kc-launch { position: fixed; right: 28px; bottom: 28px; z-index: 9999; }
.kc-panel { position: fixed; right: 28px; bottom: 100px;`],
  ];
  const FIXED_AT = [1, 1, 1];

  function files(stage = 1) {
    const out = {};
    for (const [p, text] of Object.entries(F)) out[p] = text;
    BUGS.forEach(([p, good, bad], i) => {
      if (stage >= FIXED_AT[i]) return;
      if (!out[p].includes(good)) throw new Error('KC_PLUGIN: fix ' + i + ' not found in ' + p);
      out[p] = out[p].split(good).join(bad);
    });
    for (const p of Object.keys(out)) out[p] = /\.(php)$/.test(p) ? tabs(out[p]) : out[p];
    return out;
  }
  const bug = (i) => ({ file: BUGS[i][0], good: tabs(BUGS[i][1]), bad: tabs(BUGS[i][2]) });

  return { DIR, files, bug, tabs, ORDER: Object.keys(F) };
});
