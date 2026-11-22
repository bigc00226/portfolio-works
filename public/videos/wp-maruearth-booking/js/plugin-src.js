/*
 * The video's own WordPress plugin, maru-booking ("maru earth 予約連携"): the same source VS Code shows and WordPress
 * Playground runs (tools/snapshots/wp-maruearth-booking/capture-wp.js).
 *   - a validation rule of MW WP Form (残席チェック): the people of a booking against the seats left in Airtable's
 *     「ツアー枠」 (cached 60 s) — selected for the tour field in the form's own validation settings
 *   - after the form is sent: the booking (and each participant from the age / foot-size lines) to Make's webhook
 *   - 設定 › maru earth 予約連携: the webhook, the Airtable base and token
 * stage 1 = as first written: the people counted without the children (the bug found in the double-booking test);
 * stage 2 = fixed.
 * Loaded as a plain script by the video (window.MARU_PLUGIN) and by Node (module.exports).
 */
(function (root) {
  'use strict';
  const DIR = 'wp-content/plugins/maru-booking/';
  const MAIN = `<?php
/**
 * Plugin Name: maru earth 予約連携
 * Description: ツアー予約フォーム（MW WP Form）の空席確認と、Make（Airtable・Stripe・Gmail・Tally）への予約データの送信。
 * Version:     1.0.0
 * Author:      maru earth
 * Requires Plugins: mw-wp-form
 * Text Domain: maru-booking
 */

defined( 'ABSPATH' ) || exit;

const MARU_FORM_KEY = 'mw-wp-form-747'; // 「ツアー予約」フォーム

require_once __DIR__ . '/inc/settings.php';
require_once __DIR__ . '/inc/airtable.php';
require_once __DIR__ . '/inc/send.php';

// 残席チェック：MW WP Form のバリデーションルールとして登録（フォーム編集画面の「バリデーションルール」で選べる）
add_action( 'plugins_loaded', function () {
	if ( ! class_exists( 'MW_WP_Form_Abstract_Validation_Rule' ) ) {
		return;
	}
	require_once __DIR__ . '/inc/class-seats-rule.php';
	new MARU_Seats_Rule();
} );
`;

  const people = (stage) => stage >= 2
    ? `$people = (int) $this->Data->get( 'numberOfMen' ) + (int) $this->Data->get( 'numberOfWomen' ) + (int) $this->Data->get( 'numberOfKids' );`
    : `$people = (int) $this->Data->get( 'numberOfMen' ) + (int) $this->Data->get( 'numberOfWomen' );`;

  const RULE = (stage) => `<?php
/**
 * 残席チェック：申込人数がその回の残席を超えたら、確認画面へ進ませない（定員超過・二重予約の防止）
 */
class MARU_Seats_Rule extends MW_WP_Form_Abstract_Validation_Rule {

	protected $name = 'maru_seats';

	public function rule( $name, array $options = array() ) {
		$date = (string) $this->Data->get( 'tourdate' );
		$tour = (string) $this->Data->get( $name );
		if ( '' === $date || '' === $tour ) {
			return;
		}
		${people(stage)}
		$left   = maru_seats_left( $date, $tour );
		if ( null === $left || $people <= $left ) {
			return;
		}
		return 0 === $left
			? 'この回は満席です。別の日程・時間帯をお選びください。'
			: sprintf( 'この回の残りは %d 名です。人数か日程・時間帯を変更してください。', $left );
	}

	public function admin( $key, $value ) {
		?>
		<label>
			<input type="checkbox" <?php checked( ! empty( $value[ $this->get_name() ] ), true ); ?> name="<?php echo esc_attr( MWF_Config::NAME ); ?>[validation][<?php echo esc_attr( $key ); ?>][<?php echo esc_attr( $this->get_name() ); ?>]" value="1">
			残席チェック（Airtable）
		</label>
		<?php
	}
}
`;

  const AIRTABLE = `<?php
/**
 * フォームの日付（2026年11月14日）→ 2026-11-14
 */
function maru_date( string $d ): string {
	return preg_match( '/(\\d{4})\\D+(\\d{1,2})\\D+(\\d{1,2})/', $d, $m ) ? sprintf( '%04d-%02d-%02d', $m[1], $m[2], $m[3] ) : $d;
}

/**
 * Airtable：ツアー枠（日付 × ツアー）の残席を読む。60 秒キャッシュ（フォームの入力中に何度も問い合わせない）
 *
 * @return int|null 残席。読めないときは null
 */
function maru_seats_left( string $date, string $tour ) {
	$cache = 'maru_seats_' . md5( $date . '|' . $tour );
	$left  = get_transient( $cache );
	if ( false !== $left ) {
		return (int) $left;
	}
	$o   = maru_booking_options();
	$url = add_query_arg(
		array(
			'filterByFormula' => sprintf( "AND(DATESTR({日付})='%s',{ツアー}='%s')", maru_date( $date ), addslashes( $tour ) ),
			'fields[]'        => '残席',
			'maxRecords'      => 1,
		),
		'https://api.airtable.com/v0/' . $o['base'] . '/' . rawurlencode( 'ツアー枠' )
	);
	$res = wp_remote_get( $url, array( 'headers' => array( 'Authorization' => 'Bearer ' . $o['token'] ), 'timeout' => 8 ) );
	if ( is_wp_error( $res ) || 200 !== wp_remote_retrieve_response_code( $res ) ) {
		return null;
	}
	$records = json_decode( wp_remote_retrieve_body( $res ), true )['records'] ?? array();
	$left    = $records ? (int) ( $records[0]['fields']['残席'] ?? 0 ) : 0;
	set_transient( $cache, $left, MINUTE_IN_SECONDS );
	return $left;
}
`;

  const SEND = `<?php
/**
 * フォームの送信後：予約と参加者を Make の Webhook へ（Airtable 登録・Stripe・確認メール・Tally はシナリオ側）
 */
add_action( 'mwform_after_send_' . MARU_FORM_KEY, function ( $data ) {
	$o     = maru_booking_options();
	$lines = fn( $k ) => array_values( array_filter( array_map( 'trim', preg_split( '/[\\r\\n,、，]+/u', (string) $data->get( $k ) ) ) ) );
	$ages  = $lines( 'age' );
	$feet  = $lines( 'footsize' );
	$body  = array(
		'tour'       => $data->get( 'tourmenu' ),
		'date'       => maru_date( (string) $data->get( 'tourdate' ) ),
		'name'       => $data->get( 'name' ),
		'kana'       => $data->get( 'kana' ),
		'email'      => $data->get( 'mailaddress' ),
		'tel'        => $data->get( 'tel' ),
		'nationality'=> $data->get( 'nationality' ),
		'men'        => (int) $data->get( 'numberOfMen' ),
		'women'      => (int) $data->get( 'numberOfWomen' ),
		'kids'       => (int) $data->get( 'numberOfKids' ),
		'language'   => $data->get( 'language' ),
		'snorkel'    => $data->get( 'snorkel' ),
		'arrival'    => $data->get( 'arrivalferry' ),
		'participants' => array_map( fn( $i ) => array( 'age' => $ages[ $i ], 'foot' => $feet[ $i ] ?? '' ), array_keys( $ages ) ),
		'remarks'    => $data->get( 'remarks' ),
	);
	$res = wp_remote_post( $o['webhook'], array( 'headers' => array( 'Content-Type' => 'application/json' ), 'body' => wp_json_encode( $body ), 'timeout' => 10 ) );
	if ( is_wp_error( $res ) ) {
		error_log( '[maru-booking] webhook: ' . $res->get_error_message() );
	}
	// 残席は変わったので、その回のキャッシュを消す
	delete_transient( 'maru_seats_' . md5( $data->get( 'tourdate' ) . '|' . $data->get( 'tourmenu' ) ) );
} );
`;

  const SETTINGS = `<?php
/**
 * 設定 › maru earth 予約連携
 */
function maru_booking_options() {
	return wp_parse_args( get_option( 'maru_booking', array() ), array( 'webhook' => '', 'base' => '', 'token' => '' ) );
}

add_action( 'admin_init', function () {
	register_setting( 'maru_booking', 'maru_booking', array(
		'sanitize_callback' => fn( $v ) => array(
			'webhook' => esc_url_raw( $v['webhook'] ?? '' ),
			'base'    => sanitize_text_field( $v['base'] ?? '' ),
			'token'   => sanitize_text_field( $v['token'] ?? '' ),
		),
	) );
} );

add_action( 'admin_menu', function () {
	add_options_page( 'maru earth 予約連携', 'maru earth 予約連携', 'manage_options', 'maru-booking', function () {
		$o = maru_booking_options();
		?>
		<div class="wrap">
			<h1>maru earth 予約連携</h1>
			<p>ツアー予約フォーム（MW WP Form「ツアー予約」）の空席確認と、送信後の予約データを Make へ送る設定です。</p>
			<form method="post" action="options.php">
				<?php settings_fields( 'maru_booking' ); ?>
				<table class="form-table" role="presentation">
					<tr><th scope="row"><label for="maru-webhook">Make の Webhook URL</label></th>
						<td><input name="maru_booking[webhook]" id="maru-webhook" type="url" class="regular-text code" value="<?php echo esc_attr( $o['webhook'] ); ?>">
						<p class="description">シナリオ「予約の自動登録」の Custom webhook</p></td></tr>
					<tr><th scope="row"><label for="maru-base">Airtable ベース ID</label></th>
						<td><input name="maru_booking[base]" id="maru-base" type="text" class="regular-text code" value="<?php echo esc_attr( $o['base'] ); ?>">
						<p class="description">「maru earth 予約管理」（app で始まる ID）</p></td></tr>
					<tr><th scope="row"><label for="maru-token">Airtable トークン</label></th>
						<td><input name="maru_booking[token]" id="maru-token" type="password" class="regular-text code" value="<?php echo esc_attr( $o['token'] ); ?>" autocomplete="off">
						<p class="description">読み取り専用（data.records:read）。残席の確認にだけ使います</p></td></tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	} );
} );
`;

  function files(stage = 2) {
    return {
      'maru-booking.php': MAIN,
      'inc/class-seats-rule.php': RULE(stage),
      'inc/airtable.php': AIRTABLE,
      'inc/send.php': SEND,
      'inc/settings.php': SETTINGS,
    };
  }
  const api = { DIR, files };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MARU_PLUGIN = api;
})(typeof window !== 'undefined' ? window : globalThis);
