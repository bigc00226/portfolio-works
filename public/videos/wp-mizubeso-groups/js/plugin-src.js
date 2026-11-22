/*
 * The plugin this video writes — wp-content/plugins/mizube-groups (水辺荘 団体予約): the ONE source of the PHP that
 *   - VS Code shows and types (js/files.js, js/scenario.js — window.MZ_PLUGIN), and
 *   - tools/snapshots/wp-mizubeso-groups/capture-wp.js installs into the real WordPress (require()) and runs there,
 * so the admin screens and the form of the video are this code's real output.
 * The site's own code is not public: the plugin is written for the demo. The plans' prices for schools / companies, the
 * guides and the equipment stock are reconstructions (the MEGA SUP charter follows the live /event-sup/ page).
 *
 * files(stage): the files at a stage of the work — 0: as first written (three mistakes), 1: the group discount counts
 * the teachers too, 2: CSV from Excel (Shift_JIS) read correctly, 3: the safety questionnaire goes to everyone
 * (= the final files). Indented with tabs (WordPress coding standards); written here with 4 spaces.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MZ_PLUGIN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DIR = 'wp-content/plugins/mizube-groups/';
  const tabs = (s) => s.replace(/^((?: {4})+)/gm, (m) => '\t'.repeat(m.length / 4));

  const F = {};

  F['mizube-groups.php'] = String.raw`<?php
/**
 * Plugin Name:       水辺荘 団体予約
 * Description:       学校・企業・団体の SUP 体験の予約（グループ料金・参加者の一括登録・安全問診・LINE 連絡・ガイド / 機材の割り当て・予約台帳）。
 * Version:           1.0.0
 * Requires at least: 6.6
 * Requires PHP:      8.1
 * Author:            水辺荘
 * Text Domain:       mizube-groups
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

define( 'MIZUBE_GROUPS_VERSION', '1.0.0' );
define( 'MIZUBE_GROUPS_DIR', plugin_dir_path( __FILE__ ) );

require_once MIZUBE_GROUPS_DIR . 'includes/plans.php';
require_once MIZUBE_GROUPS_DIR . 'includes/post-type.php';
require_once MIZUBE_GROUPS_DIR . 'includes/form.php';
require_once MIZUBE_GROUPS_DIR . 'includes/participants.php';
require_once MIZUBE_GROUPS_DIR . 'includes/line.php';
require_once MIZUBE_GROUPS_DIR . 'includes/report.php';
`;

  F['includes/plans.php'] = String.raw`<?php
/**
 * 体験プランとグループ料金（人数別・団体割引）。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

/** 団体割引：この人数以上で 10% 引き。 */
const MIZUBE_GROUPS_DISCOUNT_MIN  = 20;
const MIZUBE_GROUPS_DISCOUNT_RATE = 0.1;

/**
 * 体験プラン（料金は税込）。
 *
 * @return array<string, array<string, mixed>>
 */
function mizube_groups_plans() {
    return array(
        'school-sup' => array(
            'label'   => '教育旅行 SUP 体験（大岡川・90分）',
            'unit'    => 'person',
            'price'   => 4950,
            'per'     => 1,
            'minutes' => 90,
        ),
        'mega-sup'   => array(
            'label'   => 'MEGA SUP 貸切（2時間・1艇 8名まで）',
            'unit'    => 'boat',
            'price'   => 19800,
            'per'     => 8,
            'minutes' => 120,
        ),
        'company'    => array(
            'label'   => '企業研修・チームビルディング SUP（2時間）',
            'unit'    => 'person',
            'price'   => 6600,
            'per'     => 1,
            'minutes' => 120,
        ),
    );
}

/**
 * 見積もり：人数別の料金と団体割引。
 *
 * @param string $plan     プランのキー。
 * @param int    $students 生徒・参加者の人数。
 * @param int    $staff    引率者・スタッフの人数。
 * @return array<string, int>|null
 */
function mizube_groups_quote( $plan, $students, $staff ) {
    $plans = mizube_groups_plans();
    if ( ! isset( $plans[ $plan ] ) ) {
        return null;
    }
    $p        = $plans[ $plan ];
    $students = max( 0, (int) $students );
    $people   = $students + max( 0, (int) $staff );
    $units    = 'boat' === $p['unit'] ? (int) ceil( $people / $p['per'] ) : $people;
    $sub      = $units * $p['price'];
    // 団体割引は、引率者・スタッフも含めた人数で判定する。
    $disc = 'person' === $p['unit'] && $people >= MIZUBE_GROUPS_DISCOUNT_MIN ? (int) floor( $sub * MIZUBE_GROUPS_DISCOUNT_RATE ) : 0;

    return array(
        'people'     => $people,
        'units'      => $units,
        'unit_price' => $p['price'],
        'subtotal'   => $sub,
        'discount'   => $disc,
        'total'      => $sub - $disc,
    );
}

/**
 * 金額の表示（例：98,010円）。
 *
 * @param int $yen 金額。
 * @return string
 */
function mizube_groups_yen( $yen ) {
    return number_format( (int) $yen ) . '円';
}
`;

  F['includes/post-type.php'] = String.raw`<?php
/**
 * 団体予約（カスタム投稿タイプ mz_group）：一覧の列・申込内容・ガイドと機材の割り当て。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

const MIZUBE_GROUPS_STATUSES = array(
    'tentative' => '仮予約',
    'confirmed' => '確定',
    'done'      => '催行済み',
    'cancelled' => '中止',
);

const MIZUBE_GROUPS_TYPES = array(
    'school'  => '学校・教育機関',
    'company' => '企業・団体',
    'other'   => 'その他',
);

const MIZUBE_GROUPS_SLOTS = array(
    'am' => '午前（9:30〜）',
    'pm' => '午後（13:30〜）',
);

/** ガイド（SIJ 公認インストラクター）。 */
const MIZUBE_GROUPS_GUIDES = array(
    'ito'    => '伊藤',
    'kato'   => '加藤',
    'sasaki' => '佐々木',
    'mori'   => '森',
    'ueda'   => '上田',
);

/** 機材の保有数。 */
const MIZUBE_GROUPS_STOCK = array(
    'board'  => 30,
    'mega'   => 2,
    'jacket' => 40,
);

/** ガイド 1 名あたりの参加者数（安全基準）。 */
const MIZUBE_GROUPS_GUIDE_RATIO = 8;

add_action( 'init', 'mizube_groups_register_post_type' );

/** 団体予約の投稿タイプ。 */
function mizube_groups_register_post_type() {
    register_post_type(
        'mz_group',
        array(
            'labels'        => array(
                'name'          => '団体予約',
                'singular_name' => '団体予約',
                'add_new'       => '新規追加',
                'add_new_item'  => '団体予約を追加',
                'edit_item'     => '団体予約を編集',
                'all_items'     => '団体予約の一覧',
                'menu_name'     => '団体予約',
                'search_items'  => '団体予約を検索',
                'not_found'     => '団体予約はまだありません',
            ),
            'public'        => false,
            'show_ui'       => true,
            'menu_icon'     => 'dashicons-groups',
            'menu_position' => 26,
            'supports'      => array( 'title' ),
        )
    );
}

/**
 * 団体予約の値。
 *
 * @param int $post_id 団体予約の ID。
 * @return array<string, mixed>
 */
function mizube_groups_get( $post_id ) {
    $m = static function ( $key, $fallback = '' ) use ( $post_id ) {
        $v = get_post_meta( $post_id, '_mz_' . $key, true );
        return '' === $v || null === $v ? $fallback : $v;
    };
    return array(
        'id'           => $post_id,
        'name'         => get_the_title( $post_id ),
        'type'         => $m( 'type', 'school' ),
        'date'         => $m( 'date' ),
        'slot'         => $m( 'slot', 'am' ),
        'plan'         => $m( 'plan', 'school-sup' ),
        'students'     => (int) $m( 'students', 0 ),
        'staff'        => (int) $m( 'staff', 0 ),
        'rep_name'     => $m( 'rep_name' ),
        'rep_email'    => $m( 'rep_email' ),
        'rep_tel'      => $m( 'rep_tel' ),
        'rep_line'     => $m( 'rep_line' ),
        'note'         => $m( 'note' ),
        'status'       => $m( 'status', 'tentative' ),
        'guides'       => (array) $m( 'guides', array() ),
        'boards'       => (int) $m( 'boards', 0 ),
        'mega'         => (int) $m( 'mega', 0 ),
        'jackets'      => (int) $m( 'jackets', 0 ),
        'participants' => (array) $m( 'participants', array() ),
    );
}

/**
 * 必要なガイドの人数。
 *
 * @param array<string, mixed> $g 団体予約。
 * @return int
 */
function mizube_groups_guides_needed( $g ) {
    return (int) max( 1, ceil( ( $g['students'] + $g['staff'] ) / MIZUBE_GROUPS_GUIDE_RATIO ) );
}

/**
 * 同じ日・同じ時間帯に、ほかの団体を担当しているガイド。
 *
 * @param array<string, mixed> $g 団体予約。
 * @return array<string, string> ガイドのキー => 担当している団体名。
 */
function mizube_groups_busy_guides( $g ) {
    $busy = array();
    $ids  = get_posts(
        array(
            'post_type'   => 'mz_group',
            'numberposts' => -1,
            'fields'      => 'ids',
            'exclude'     => array( $g['id'] ),
            'meta_query'  => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query
                array( 'key' => '_mz_date', 'value' => $g['date'] ),
                array( 'key' => '_mz_slot', 'value' => $g['slot'] ),
            ),
        )
    );
    foreach ( $ids as $id ) {
        foreach ( (array) get_post_meta( $id, '_mz_guides', true ) as $key ) {
            $busy[ $key ] = get_the_title( $id );
        }
    }
    return $busy;
}

/* ------------------------------------------------------------------ 一覧の列 */

add_filter( 'manage_mz_group_posts_columns', 'mizube_groups_columns' );

/**
 * 一覧の列。
 *
 * @param array<string, string> $cols 列。
 * @return array<string, string>
 */
function mizube_groups_columns( $cols ) {
    return array(
        'cb'          => $cols['cb'],
        'title'       => '団体名',
        'mz_date'     => '体験日',
        'mz_plan'     => 'プラン',
        'mz_people'   => '人数',
        'mz_total'    => '見積額',
        'mz_safety'   => '安全問診',
        'mz_staffing' => 'ガイド・機材',
        'mz_status'   => '状況',
    );
}

add_action( 'manage_mz_group_posts_custom_column', 'mizube_groups_column', 10, 2 );

/**
 * 一覧の列の中身。
 *
 * @param string $col     列。
 * @param int    $post_id 団体予約の ID。
 */
function mizube_groups_column( $col, $post_id ) {
    $g     = mizube_groups_get( $post_id );
    $plans = mizube_groups_plans();
    switch ( $col ) {
        case 'mz_date':
            echo esc_html( $g['date'] ? wp_date( 'Y/n/j（D）', strtotime( $g['date'] ) ) : '—' );
            echo '<br><span class="description">' . esc_html( MIZUBE_GROUPS_SLOTS[ $g['slot'] ] ?? '' ) . '</span>';
            break;
        case 'mz_plan':
            echo esc_html( $plans[ $g['plan'] ]['label'] ?? '' );
            echo '<br><span class="description">' . esc_html( MIZUBE_GROUPS_TYPES[ $g['type'] ] ?? '' ) . '</span>';
            break;
        case 'mz_people':
            /* translators: 1: students, 2: staff */
            echo esc_html( sprintf( '%1$d名（生徒・参加者 %2$d／引率 %3$d）', $g['students'] + $g['staff'], $g['students'], $g['staff'] ) );
            break;
        case 'mz_total':
            $q = mizube_groups_quote( $g['plan'], $g['students'], $g['staff'] );
            echo esc_html( $q ? mizube_groups_yen( $q['total'] ) : '—' );
            if ( $q && $q['discount'] ) {
                echo '<br><span class="description">団体割引 −' . esc_html( mizube_groups_yen( $q['discount'] ) ) . '</span>';
            }
            break;
        case 'mz_safety':
            $all  = count( $g['participants'] );
            $done = count( array_filter( $g['participants'], static fn( $p ) => 'done' === ( $p['safety'] ?? '' ) ) );
            $warn = count( array_filter( $g['participants'], static fn( $p ) => '可' !== ( $p['allow'] ?? '可' ) && 'done' === ( $p['safety'] ?? '' ) ) );
            if ( ! $all ) {
                echo '<span class="description">参加者 未登録</span>';
                break;
            }
            echo esc_html( sprintf( '回答 %1$d／%2$d', $done, $all ) );
            if ( $warn ) {
                echo '<br><span style="color:#b32d2e">要確認 ' . (int) $warn . '名</span>';
            }
            break;
        case 'mz_staffing':
            $need = mizube_groups_guides_needed( $g );
            $have = count( $g['guides'] );
            $names = array_map( static fn( $k ) => MIZUBE_GROUPS_GUIDES[ $k ] ?? $k, $g['guides'] );
            echo $have ? esc_html( implode( '・', $names ) ) : '<span class="description">ガイド 未割り当て</span>';
            if ( $have && $have < $need ) {
                echo '<br><span style="color:#b32d2e">' . esc_html( sprintf( 'ガイド不足（必要 %d名）', $need ) ) . '</span>';
            }
            if ( $g['boards'] || $g['mega'] ) {
                echo '<br><span class="description">' . esc_html( sprintf( 'SUP %1$d枚・MEGA %2$d艇', $g['boards'], $g['mega'] ) ) . '</span>';
            }
            break;
        case 'mz_status':
            echo esc_html( MIZUBE_GROUPS_STATUSES[ $g['status'] ] ?? '' );
            break;
    }
}

/* ------------------------------------------------------------------ 編集画面 */

add_action( 'add_meta_boxes_mz_group', 'mizube_groups_meta_boxes' );

/** 申込内容と、ガイド・機材の割り当て。 */
function mizube_groups_meta_boxes() {
    add_meta_box( 'mz-request', '申込内容', 'mizube_groups_box_request', 'mz_group', 'normal', 'high' );
    add_meta_box( 'mz-assign', 'ガイド・機材の割り当て', 'mizube_groups_box_assign', 'mz_group', 'normal', 'default' );
}

/**
 * 申込内容。
 *
 * @param WP_Post $post 団体予約。
 */
function mizube_groups_box_request( $post ) {
    $g     = mizube_groups_get( $post->ID );
    $plans = mizube_groups_plans();
    $q     = mizube_groups_quote( $g['plan'], $g['students'], $g['staff'] );
    wp_nonce_field( 'mz_group_save', 'mz_group_save_nonce' );
    echo '<table class="form-table" role="presentation"><tbody>';
    $row = static function ( $label, $html ) {
        echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . $html . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- 呼び出し側でエスケープ済み。
    };
    $row( '区分', esc_html( MIZUBE_GROUPS_TYPES[ $g['type'] ] ?? '' ) );
    $row( '体験日', esc_html( ( $g['date'] ? wp_date( 'Y年n月j日（D）', strtotime( $g['date'] ) ) : '' ) . ' ' . ( MIZUBE_GROUPS_SLOTS[ $g['slot'] ] ?? '' ) ) );
    $row( 'プラン', esc_html( $plans[ $g['plan'] ]['label'] ?? '' ) );
    $row( '人数', esc_html( sprintf( '生徒・参加者 %1$d名／引率者・スタッフ %2$d名（合計 %3$d名）', $g['students'], $g['staff'], $g['students'] + $g['staff'] ) ) );
    $row( '見積額', $q ? esc_html( mizube_groups_yen( $q['total'] ) ) . ( $q['discount'] ? ' <span class="description">（団体割引 −' . esc_html( mizube_groups_yen( $q['discount'] ) ) . '）</span>' : '' ) : '—' );
    $row( '代表者', '<span class="mzg-private">' . esc_html( $g['rep_name'] ) . '<br>' . esc_html( $g['rep_email'] ) . '<br>' . esc_html( $g['rep_tel'] ) . '</span>' );
    $row( 'LINE', $g['rep_line'] ? '友だち登録済み（代表者）' : '<span class="description">未連携</span>' );
    $row( 'ご要望', nl2br( esc_html( $g['note'] ) ) );
    $status = '<select name="mz_status">';
    foreach ( MIZUBE_GROUPS_STATUSES as $k => $label ) {
        $status .= '<option value="' . esc_attr( $k ) . '"' . selected( $g['status'], $k, false ) . '>' . esc_html( $label ) . '</option>';
    }
    $row( '状況', $status . '</select>' );
    echo '</tbody></table>';
}

/**
 * ガイド・機材の割り当て。
 *
 * @param WP_Post $post 団体予約。
 */
function mizube_groups_box_assign( $post ) {
    $g      = mizube_groups_get( $post->ID );
    $need   = mizube_groups_guides_needed( $g );
    $busy   = mizube_groups_busy_guides( $g );
    $people = $g['students'] + $g['staff'];
    printf( '<p>ガイドは参加者 %1$d名に 1名（この団体は <strong>%2$d名</strong> 必要）。同じ日・同じ時間帯にほかの団体を担当しているガイドは選べません。</p>', (int) MIZUBE_GROUPS_GUIDE_RATIO, (int) $need );
    echo '<fieldset class="mzg-guides">';
    foreach ( MIZUBE_GROUPS_GUIDES as $key => $name ) {
        $off = isset( $busy[ $key ] );
        printf(
            '<label style="display:inline-block;margin:0 18px 8px 0"><input type="checkbox" name="mz_guides[]" value="%1$s"%2$s%3$s> %4$s%5$s</label>',
            esc_attr( $key ),
            checked( in_array( $key, $g['guides'], true ), true, false ),
            disabled( $off, true, false ),
            esc_html( $name ),
            $off ? ' <span class="description">（同日：' . esc_html( $busy[ $key ] ) . '）</span>' : ''
        );
    }
    echo '</fieldset><table class="form-table" role="presentation"><tbody>';
    $num = static function ( $label, $name, $value, $stock, $hint ) {
        printf( '<tr><th scope="row"><label for="mz_%2$s">%1$s</label></th><td><input type="number" min="0" max="%4$d" id="mz_%2$s" name="mz_%2$s" value="%3$d" class="small-text"> <span class="description">%5$s（保有 %4$d）</span></td></tr>', esc_html( $label ), esc_attr( $name ), (int) $value, (int) $stock, esc_html( $hint ) );
    };
    $num( 'SUP ボード', 'boards', $g['boards'], MIZUBE_GROUPS_STOCK['board'], 'MEGA SUP 以外は 1人 1枚' );
    $num( 'MEGA SUP', 'mega', $g['mega'], MIZUBE_GROUPS_STOCK['mega'], '1艇 8名まで' );
    $num( 'ライフジャケット', 'jackets', $g['jackets'], MIZUBE_GROUPS_STOCK['jacket'], sprintf( '全員分 %d着', $people ) );
    echo '</tbody></table>';
}

add_action( 'save_post_mz_group', 'mizube_groups_save', 10, 2 );

/**
 * 状況・ガイド・機材の保存。
 *
 * @param int     $post_id 団体予約の ID。
 * @param WP_Post $post    団体予約。
 */
function mizube_groups_save( $post_id, $post ) {
    if ( ! isset( $_POST['mz_group_save_nonce'] ) || ! wp_verify_nonce( sanitize_key( wp_unslash( $_POST['mz_group_save_nonce'] ) ), 'mz_group_save' ) || ! current_user_can( 'edit_post', $post_id ) ) {
        return;
    }
    $status = sanitize_key( wp_unslash( $_POST['mz_status'] ?? '' ) );
    if ( isset( MIZUBE_GROUPS_STATUSES[ $status ] ) ) {
        update_post_meta( $post_id, '_mz_status', $status );
    }
    $guides = array_values( array_intersect( array_map( 'sanitize_key', (array) wp_unslash( $_POST['mz_guides'] ?? array() ) ), array_keys( MIZUBE_GROUPS_GUIDES ) ) );
    update_post_meta( $post_id, '_mz_guides', $guides );
    foreach ( array( 'boards' => 'board', 'mega' => 'mega', 'jackets' => 'jacket' ) as $field => $stock ) {
        update_post_meta( $post_id, '_mz_' . $field, min( MIZUBE_GROUPS_STOCK[ $stock ], absint( $_POST[ 'mz_' . $field ] ?? 0 ) ) );
    }
}
`;

  F['includes/form.php'] = String.raw`<?php
/**
 * 教育旅行・団体専用の予約フォーム [mizube_group_form]：見積もりの確認 → お申し込み。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

add_shortcode( 'mizube_group_form', 'mizube_groups_form_shortcode' );

/** フォームの項目と初期値。 */
function mizube_groups_form_fields() {
    return array(
        'type'      => 'school',
        'org'       => '',
        'rep_name'  => '',
        'rep_email' => '',
        'rep_tel'   => '',
        'date'      => '',
        'slot'      => 'am',
        'plan'      => 'school-sup',
        'students'  => '',
        'staff'     => '',
        'note'      => '',
    );
}

/**
 * フォーム（送信後は、見積もり・エラー・受付完了）。
 *
 * @return string
 */
function mizube_groups_form_shortcode() {
    $v      = mizube_groups_form_fields();
    $errors = array();
    $quote  = null;
    $done   = 0;
    if ( isset( $_POST['mz_group_nonce'] ) && wp_verify_nonce( sanitize_key( wp_unslash( $_POST['mz_group_nonce'] ) ), 'mz_group_form' ) ) {
        foreach ( array_keys( $v ) as $k ) {
            if ( isset( $_POST[ 'mz_' . $k ] ) ) {
                $raw     = wp_unslash( $_POST[ 'mz_' . $k ] ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- 次の行で無害化。
                $v[ $k ] = 'note' === $k ? sanitize_textarea_field( $raw ) : sanitize_text_field( $raw );
            }
        }
        foreach ( array( 'org' => '団体名', 'rep_name' => 'ご担当者', 'rep_email' => 'メールアドレス', 'date' => 'ご希望日', 'students' => '生徒・参加者の人数' ) as $k => $label ) {
            if ( '' === $v[ $k ] ) {
                $errors[] = $label . 'を入力してください。';
            }
        }
        $quote = mizube_groups_quote( $v['plan'], (int) $v['students'], (int) $v['staff'] );
        if ( ! $errors && isset( $_POST['mz_send'] ) ) {
            $done = mizube_groups_create( $v );
        }
    }
    $plans = mizube_groups_plans();
    ob_start();
    mizube_groups_form_css();
    if ( $done ) {
        printf( '<div class="mzg-done"><p class="mzg-done-title">お申し込みを受け付けました（受付番号 G-%1$s）</p><p>担当者より 2 営業日以内に、メールでご連絡いたします。確定後、参加者名簿（CSV）の登録と、参加者全員の安全問診をお願いしています。</p></div>', esc_html( str_pad( (string) $done, 4, '0', STR_PAD_LEFT ) ) );
        return ob_get_clean();
    }
    ?>
    <form class="mzg-form" method="post">
        <?php wp_nonce_field( 'mz_group_form', 'mz_group_nonce' ); ?>
        <?php if ( $errors ) : ?>
            <div class="mzg-errors"><?php echo wp_kses_post( implode( '<br>', array_map( 'esc_html', $errors ) ) ); ?></div>
        <?php endif; ?>
        <div class="mzg-row"><label class="mzg-label">区分</label><div class="mzg-choice">
            <?php foreach ( MIZUBE_GROUPS_TYPES as $k => $label ) : ?>
                <label><input type="radio" name="mz_type" value="<?php echo esc_attr( $k ); ?>" <?php checked( $v['type'], $k ); ?>> <?php echo esc_html( $label ); ?></label>
            <?php endforeach; ?>
        </div></div>
        <div class="mzg-row"><label class="mzg-label" for="mz_org">学校名・団体名 <span class="mzg-req">必須</span></label><input id="mz_org" name="mz_org" type="text" value="<?php echo esc_attr( $v['org'] ); ?>"></div>
        <div class="mzg-row"><label class="mzg-label" for="mz_rep_name">ご担当者（代表者） <span class="mzg-req">必須</span></label><input id="mz_rep_name" name="mz_rep_name" type="text" value="<?php echo esc_attr( $v['rep_name'] ); ?>"></div>
        <div class="mzg-row mzg-2"><div><label class="mzg-label" for="mz_rep_email">メールアドレス <span class="mzg-req">必須</span></label><input id="mz_rep_email" name="mz_rep_email" type="email" value="<?php echo esc_attr( $v['rep_email'] ); ?>"></div>
            <div><label class="mzg-label" for="mz_rep_tel">電話番号</label><input id="mz_rep_tel" name="mz_rep_tel" type="tel" value="<?php echo esc_attr( $v['rep_tel'] ); ?>"></div></div>
        <div class="mzg-row mzg-2"><div><label class="mzg-label" for="mz_date">ご希望日 <span class="mzg-req">必須</span></label><input id="mz_date" name="mz_date" type="date" value="<?php echo esc_attr( $v['date'] ); ?>"></div>
            <div><label class="mzg-label" for="mz_slot">時間帯</label><select id="mz_slot" name="mz_slot">
                <?php foreach ( MIZUBE_GROUPS_SLOTS as $k => $label ) : ?>
                    <option value="<?php echo esc_attr( $k ); ?>" <?php selected( $v['slot'], $k ); ?>><?php echo esc_html( $label ); ?></option>
                <?php endforeach; ?>
            </select></div></div>
        <div class="mzg-row"><label class="mzg-label" for="mz_plan">プラン</label><select id="mz_plan" name="mz_plan">
            <?php foreach ( $plans as $k => $p ) : ?>
                <option value="<?php echo esc_attr( $k ); ?>" <?php selected( $v['plan'], $k ); ?>><?php echo esc_html( $p['label'] . '　' . mizube_groups_yen( $p['price'] ) . ( 'boat' === $p['unit'] ? '／艇' : '／人' ) ); ?></option>
            <?php endforeach; ?>
        </select></div>
        <div class="mzg-row mzg-2"><div><label class="mzg-label" for="mz_students">生徒・参加者 <span class="mzg-req">必須</span></label><input id="mz_students" name="mz_students" type="number" min="1" value="<?php echo esc_attr( $v['students'] ); ?>"> 名</div>
            <div><label class="mzg-label" for="mz_staff">引率者・スタッフ</label><input id="mz_staff" name="mz_staff" type="number" min="0" value="<?php echo esc_attr( $v['staff'] ); ?>"> 名</div></div>
        <p class="mzg-hint">合計 <?php echo (int) MIZUBE_GROUPS_DISCOUNT_MIN; ?>名以上で団体割引（10%）。小学生は 4年生以上が対象です。</p>
        <div class="mzg-row"><label class="mzg-label" for="mz_note">ご要望（学習のねらい・配慮が必要なことなど）</label><textarea id="mz_note" name="mz_note" rows="3"><?php echo esc_textarea( $v['note'] ); ?></textarea></div>
        <?php if ( $quote ) : ?>
            <table class="mzg-quote"><tbody>
                <tr><th>人数</th><td><?php echo esc_html( $quote['people'] . '名' . ( $quote['units'] !== $quote['people'] ? '（' . $quote['units'] . '艇）' : '' ) ); ?></td></tr>
                <tr><th>小計</th><td><?php echo esc_html( mizube_groups_yen( $quote['unit_price'] ) . ' × ' . $quote['units'] . ' ＝ ' . mizube_groups_yen( $quote['subtotal'] ) ); ?></td></tr>
                <tr><th>団体割引</th><td><?php echo esc_html( $quote['discount'] ? '−' . mizube_groups_yen( $quote['discount'] ) : '対象外' ); ?></td></tr>
                <tr class="mzg-total"><th>お見積もり（税込）</th><td><?php echo esc_html( mizube_groups_yen( $quote['total'] ) ); ?></td></tr>
            </tbody></table>
        <?php endif; ?>
        <div class="mzg-actions">
            <button type="submit" name="mz_quote" value="1" class="mzg-btn mzg-btn--sub">見積もりを確認</button>
            <button type="submit" name="mz_send" value="1" class="mzg-btn">この内容で申し込む</button>
        </div>
    </form>
    <?php
    return ob_get_clean();
}

/** フォームの見た目（サイトの文字・色に合わせる）。1 ページに 1 回だけ出す。 */
function mizube_groups_form_css() {
    static $done = false;
    if ( $done ) {
        return;
    }
    $done = true;
    ?>
    <style id="mzg-css">
    .mzg-form { max-width: 760px; margin: 0 auto 40px; font-size: 16px; }
    .mzg-row { margin: 0 0 18px; }
    .mzg-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .mzg-label { display: block; margin: 0 0 6px; font-weight: 700; color: #1d3a52; }
    .mzg-req { margin-left: 6px; padding: 1px 6px; border-radius: 3px; background: #e9546b; color: #fff; font-size: 11px; vertical-align: 2px; }
    .mzg-form input[type="text"], .mzg-form input[type="email"], .mzg-form input[type="tel"], .mzg-form input[type="date"], .mzg-form select, .mzg-form textarea { width: 100%; padding: 10px 12px; border: 1px solid #c9d6e2; border-radius: 6px; background: #fff; font: inherit; }
    .mzg-form input[type="number"] { width: 110px; padding: 10px 12px; border: 1px solid #c9d6e2; border-radius: 6px; font: inherit; }
    .mzg-choice label { display: inline-block; margin: 0 22px 6px 0; }
    .mzg-hint { margin: -4px 0 18px; color: #2a7ab8; font-size: 14px; }
    .mzg-errors { margin: 0 0 18px; padding: 12px 16px; border-radius: 6px; background: #fdecee; color: #b3261e; }
    .mzg-quote { width: 100%; margin: 8px 0 22px; border-collapse: collapse; background: #f2f8fc; }
    .mzg-quote th, .mzg-quote td { padding: 10px 16px; border-bottom: 1px solid #d9e6f0; text-align: left; }
    .mzg-quote th { width: 38%; color: #48647a; font-weight: 500; }
    .mzg-total th, .mzg-total td { font-size: 19px; font-weight: 700; color: #1d3a52; }
    .mzg-actions { display: flex; gap: 14px; justify-content: center; }
    .mzg-btn { padding: 14px 34px; border: 0; border-radius: 40px; background: #1f6fa8; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .mzg-btn--sub { background: #fff; color: #1f6fa8; box-shadow: inset 0 0 0 2px #1f6fa8; }
    .mzg-done { max-width: 760px; margin: 0 auto 40px; padding: 28px 32px; border-radius: 10px; background: #f2f8fc; }
    .mzg-done-title { margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #1d3a52; }
    </style>
    <?php
}

/**
 * お申し込みを団体予約（仮予約）として保存し、お店と代表者へメールで知らせる。
 *
 * @param array<string, string> $v フォームの値。
 * @return int 団体予約の ID。
 */
function mizube_groups_create( $v ) {
    $id = wp_insert_post(
        array(
            'post_type'   => 'mz_group',
            'post_status' => 'publish',
            'post_title'  => $v['org'],
        )
    );
    if ( ! $id || is_wp_error( $id ) ) {
        return 0;
    }
    foreach ( array( 'type', 'date', 'slot', 'plan', 'rep_name', 'rep_email', 'rep_tel', 'note' ) as $k ) {
        update_post_meta( $id, '_mz_' . $k, $v[ $k ] );
    }
    update_post_meta( $id, '_mz_students', (int) $v['students'] );
    update_post_meta( $id, '_mz_staff', (int) $v['staff'] );
    update_post_meta( $id, '_mz_status', 'tentative' );
    $q = mizube_groups_quote( $v['plan'], (int) $v['students'], (int) $v['staff'] );
    wp_mail( get_option( 'admin_email' ), '【団体予約】' . $v['org'] . '（' . $v['date'] . '）', '団体予約のお申し込みがありました。見積額：' . mizube_groups_yen( $q['total'] ?? 0 ) );
    wp_mail( $v['rep_email'], '【水辺荘】団体予約のお申し込みを受け付けました', $v['rep_name'] . ' 様' . "\n\n" . 'お申し込みありがとうございます。担当者より 2 営業日以内にご連絡いたします。' );
    return (int) $id;
}
`;

  F['includes/participants.php'] = String.raw`<?php
/**
 * 参加者・安全問診：団体代表者の名簿（CSV）の一括登録、参加者全員への安全問診、当日の体調と参加可否。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', 'mizube_groups_participants_menu' );

/** 団体予約 › 参加者・安全問診。 */
function mizube_groups_participants_menu() {
    add_submenu_page( 'edit.php?post_type=mz_group', '参加者・安全問診', '参加者・安全問診', 'edit_posts', 'mz-participants', 'mizube_groups_participants_page' );
}

/**
 * Excel の CSV（Shift_JIS）も UTF-8 のファイルも、UTF-8 にして読む。
 *
 * @param string $raw ファイルの中身。
 * @return string
 */
function mizube_groups_to_utf8( $raw ) {
    $raw = preg_replace( '/^\xEF\xBB\xBF/', '', $raw );
    $enc = mb_detect_encoding( $raw, array( 'UTF-8', 'SJIS-win' ), true );
    return $enc && 'UTF-8' !== $enc ? mb_convert_encoding( $raw, 'UTF-8', $enc ) : $raw;
}

/**
 * 名簿（CSV：区分,氏名,ふりがな,学年・役職,年齢,性別,泳ぎ）を取り込む。
 *
 * @param int    $group_id 団体予約の ID。
 * @param string $raw      CSV ファイルの中身。
 * @return int 取り込んだ人数。
 */
function mizube_groups_import_csv( $group_id, $raw ) {
    $rows = array_map( 'str_getcsv', preg_split( '/\r\n|\n|\r/', trim( mizube_groups_to_utf8( $raw ) ) ) );
    array_shift( $rows );
    $list = array();
    foreach ( $rows as $r ) {
        if ( count( $r ) < 4 ) {
            continue;
        }
        list( $role, $name, $kana, $grade, $age, $gender, $swim ) = array_pad( array_map( 'sanitize_text_field', $r ), 7, '' );
        $list[] = array(
            'no'     => count( $list ) + 1,
            'role'   => false !== strpos( $role, '引率' ) ? 'staff' : 'student',
            'name'   => $name,
            'kana'   => $kana,
            'grade'  => $grade,
            'age'    => (int) $age,
            'gender' => $gender,
            'swim'   => $swim,
            'token'  => wp_generate_password( 20, false ),
            'safety' => '',
            'health' => '',
            'allow'  => '',
        );
    }
    update_post_meta( $group_id, '_mz_participants', $list );
    return count( $list );
}

/**
 * 安全問診を依頼する：参加者ごとの回答用リンクを、代表者へ LINE とメールで送る。
 *
 * @param int $group_id 団体予約の ID。
 * @return int 依頼した人数。
 */
function mizube_groups_request_safety( $group_id ) {
    $g    = mizube_groups_get( $group_id );
    $list = $g['participants'];
    $n    = 0;
    foreach ( $list as $i => $p ) {
        // 引率者・スタッフも含め、参加者全員に依頼する。
        if ( '' === $p['safety'] ) {
            $list[ $i ]['safety'] = 'sent';
            ++$n;
        }
    }
    update_post_meta( $group_id, '_mz_participants', $list );
    $url  = add_query_arg( array( 'g' => $group_id ), home_url( '/safety/' ) );
    $text = sprintf( "【水辺荘】%1\$s の SUP 体験に向けて、参加者 %2\$d名分の安全問診をお願いします。\n参加者ごとの回答フォーム：%3\$s\n回答期限：体験日の 3日前", wp_date( 'n月j日', strtotime( $g['date'] ) ), $n, $url );
    if ( $g['rep_line'] ) {
        mizube_groups_line_push( $g['rep_line'], $text );
    }
    wp_mail( $g['rep_email'], '【水辺荘】安全問診のお願い', $text );
    return $n;
}

/**
 * 問診の回答と当日の体調から、参加可否を決める（持病・服薬・泳げない → 要確認、当日の体調不良 → 不可）。
 *
 * @param int                  $group_id 団体予約の ID。
 * @param int                  $no       参加者の番号。
 * @param array<string, mixed> $answers  回答。
 */
function mizube_groups_save_answer( $group_id, $no, $answers ) {
    $list = mizube_groups_get( $group_id )['participants'];
    foreach ( $list as $i => $p ) {
        if ( (int) $p['no'] !== (int) $no ) {
            continue;
        }
        $check = ! empty( $answers['condition'] ) || ! empty( $answers['medicine'] ) || '不可' === $p['swim'];
        $list[ $i ]['safety'] = 'done';
        $list[ $i ]['health'] = $answers['health'] ?? '';
        $list[ $i ]['note']   = sanitize_text_field( $answers['condition'] ?? '' );
        $list[ $i ]['allow']  = 'ng' === ( $answers['health'] ?? '' ) ? '不可' : ( $check ? '要確認' : '可' );
    }
    update_post_meta( $group_id, '_mz_participants', $list );
}

add_action( 'admin_post_mz_import', 'mizube_groups_handle_import' );
add_action( 'admin_post_mz_request_safety', 'mizube_groups_handle_request' );

/** 名簿のアップロード。 */
function mizube_groups_handle_import() {
    $id = absint( $_POST['group'] ?? 0 );
    check_admin_referer( 'mz_import_' . $id );
    $n = 0;
    if ( ! empty( $_FILES['csv']['tmp_name'] ) && is_uploaded_file( $_FILES['csv']['tmp_name'] ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- 一時ファイルのパス。
        $n = mizube_groups_import_csv( $id, (string) file_get_contents( $_FILES['csv']['tmp_name'] ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
    }
    wp_safe_redirect( admin_url( 'edit.php?post_type=mz_group&page=mz-participants&group=' . $id . '&mz_imported=' . $n ) );
    exit;
}

/** 安全問診の依頼。 */
function mizube_groups_handle_request() {
    $id = absint( $_POST['group'] ?? 0 );
    check_admin_referer( 'mz_request_' . $id );
    $n = mizube_groups_request_safety( $id );
    wp_safe_redirect( admin_url( 'edit.php?post_type=mz_group&page=mz-participants&group=' . $id . '&mz_requested=' . $n ) );
    exit;
}

/** 参加者・安全問診の画面。 */
function mizube_groups_participants_page() {
    $id = absint( $_GET['group'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- 表示するだけ。
    echo '<div class="wrap"><h1 class="wp-heading-inline">参加者・安全問診</h1>';
    $groups = get_posts( array( 'post_type' => 'mz_group', 'numberposts' => -1, 'meta_key' => '_mz_date', 'orderby' => 'meta_value', 'order' => 'ASC' ) ); // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
    echo '<form method="get" style="margin:12px 0"><input type="hidden" name="post_type" value="mz_group"><input type="hidden" name="page" value="mz-participants"><select name="group" id="mz-group">';
    foreach ( $groups as $p ) {
        $d = get_post_meta( $p->ID, '_mz_date', true );
        printf( '<option value="%1$d"%2$s>%3$s　%4$s</option>', (int) $p->ID, selected( $id, $p->ID, false ), esc_html( $d ? wp_date( 'n/j', strtotime( $d ) ) : '' ), esc_html( $p->post_title ) );
    }
    echo '</select> <button class="button">表示</button></form>';
    if ( ! $id ) {
        echo '</div>';
        return;
    }
    $g = mizube_groups_get( $id );
    // phpcs:disable WordPress.Security.NonceVerification.Recommended -- 結果の表示だけ。
    if ( isset( $_GET['mz_imported'] ) ) {
        printf( '<div class="notice notice-success is-dismissible"><p>名簿を取り込みました：%d名</p></div>', absint( $_GET['mz_imported'] ) );
    }
    if ( isset( $_GET['mz_requested'] ) ) {
        printf( '<div class="notice notice-success is-dismissible"><p>安全問診を依頼しました：%1$d名分（代表者へ%2$sメールで送信）</p></div>', absint( $_GET['mz_requested'] ), $g['rep_line'] ? 'LINE と' : '' );
    }
    // phpcs:enable
    $students = count( array_filter( $g['participants'], static fn( $p ) => 'student' === $p['role'] ) );
    printf( '<h2 class="mzg-title">%1$s <span class="description">%2$s ／ 生徒・参加者 %3$d名・引率者 %4$d名</span></h2>', esc_html( $g['name'] ), esc_html( wp_date( 'Y年n月j日（D）', strtotime( $g['date'] ) ) . ' ' . ( MIZUBE_GROUPS_SLOTS[ $g['slot'] ] ?? '' ) ), (int) $students, count( $g['participants'] ) - $students );
    echo '<div style="display:flex;gap:12px;align-items:center;margin:10px 0 16px">';
    printf( '<form method="post" action="%1$s" enctype="multipart/form-data" class="mzg-import"><input type="hidden" name="action" value="mz_import"><input type="hidden" name="group" value="%2$d">', esc_url( admin_url( 'admin-post.php' ) ), (int) $id );
    wp_nonce_field( 'mz_import_' . $id );
    echo '<input type="file" name="csv" id="mz-csv" accept=".csv"> <button class="button" id="mz-import">名簿（CSV）を取り込む</button></form>';
    if ( $g['participants'] ) {
        printf( '<form method="post" action="%1$s"><input type="hidden" name="action" value="mz_request_safety"><input type="hidden" name="group" value="%2$d">', esc_url( admin_url( 'admin-post.php' ) ), (int) $id );
        wp_nonce_field( 'mz_request_' . $id );
        echo '<button class="button button-primary" id="mz-request">安全問診を依頼（LINE・メール）</button></form>';
    }
    echo '</div>';
    if ( ! $g['participants'] ) {
        echo '<p class="description">団体代表者から届いた名簿（CSV：区分,氏名,ふりがな,学年・役職,年齢,性別,泳ぎ）を取り込みます。</p></div>';
        return;
    }
    $labels = array( '' => '未依頼', 'sent' => '依頼済み（未回答）', 'done' => '回答済み' );
    echo '<table class="wp-list-table widefat fixed striped mzg-people"><thead><tr><th style="width:44px">No.</th><th style="width:72px">区分</th><th>氏名</th><th>ふりがな</th><th style="width:110px">学年・役職</th><th style="width:56px">年齢</th><th style="width:56px">性別</th><th style="width:70px">泳ぎ</th><th>安全問診</th><th style="width:90px">当日体調</th><th style="width:90px">参加可否</th></tr></thead><tbody>';
    foreach ( $g['participants'] as $p ) {
        $allow = $p['allow'] ? '<strong style="color:' . ( '可' === $p['allow'] ? '#008a20' : '#b32d2e' ) . '">' . esc_html( $p['allow'] ) . '</strong>' : '—';
        printf(
            '<tr data-no="%1$d" data-role="%2$s"><td>%1$d</td><td>%3$s</td><td><span class="mzg-private">%4$s</span></td><td><span class="mzg-private">%5$s</span></td><td>%6$s</td><td>%7$s</td><td>%8$s</td><td>%9$s</td><td class="mzg-safety">%10$s%11$s</td><td>%12$s</td><td>%13$s</td></tr>',
            (int) $p['no'],
            esc_attr( $p['role'] ),
            'staff' === $p['role'] ? '引率' : '生徒',
            esc_html( $p['name'] ),
            esc_html( $p['kana'] ),
            esc_html( $p['grade'] ),
            $p['age'] ? (int) $p['age'] : '—',
            esc_html( $p['gender'] ),
            esc_html( $p['swim'] ),
            esc_html( $labels[ $p['safety'] ] ?? '' ),
            ! empty( $p['note'] ) ? '<br><span class="description">' . esc_html( $p['note'] ) . '</span>' : '',
            'ok' === $p['health'] ? '良好' : ( 'ng' === $p['health'] ? '不良' : '—' ),
            $allow // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- 上でエスケープ済み。
        );
    }
    echo '</tbody></table></div>';
}
`;

  F['includes/line.php'] = String.raw`<?php
/**
 * LINE 公式アカウント（Messaging API）で、団体の代表者へ連絡する。
 *
 * アクセストークンは wp-config.php の MIZUBE_LINE_TOKEN（チャネルアクセストークン・長期）。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

/**
 * メッセージを 1 通送る（プッシュメッセージ）。
 *
 * @param string $to   送信先の LINE ユーザー ID（友だち登録のときに受け取ったもの）。
 * @param string $text 本文。
 * @return true|WP_Error
 */
function mizube_groups_line_push( $to, $text ) {
    if ( ! defined( 'MIZUBE_LINE_TOKEN' ) || ! $to ) {
        return new WP_Error( 'mz_line', 'LINE の設定がありません。' );
    }
    $res = wp_remote_post(
        'https://api.line.me/v2/bot/message/push',
        array(
            'timeout' => 10,
            'headers' => array(
                'Authorization' => 'Bearer ' . MIZUBE_LINE_TOKEN,
                'Content-Type'  => 'application/json',
            ),
            'body'    => wp_json_encode(
                array(
                    'to'       => $to,
                    'messages' => array(
                        array(
                            'type' => 'text',
                            'text' => $text,
                        ),
                    ),
                )
            ),
        )
    );
    if ( is_wp_error( $res ) ) {
        return $res;
    }
    $code = (int) wp_remote_retrieve_response_code( $res );
    return 200 === $code ? true : new WP_Error( 'mz_line', 'LINE API のエラー：' . $code );
}
`;

  F['includes/report.php'] = String.raw`<?php
/**
 * 予約台帳・レポート：月ごとの団体予約（人数・見積額・問診・参加可否・ガイドと機材・状況）。
 *
 * @package Mizube_Groups
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', 'mizube_groups_report_menu' );

/** 団体予約 › 予約台帳・レポート。 */
function mizube_groups_report_menu() {
    add_submenu_page( 'edit.php?post_type=mz_group', '予約台帳・レポート', '予約台帳・レポート', 'edit_posts', 'mz-report', 'mizube_groups_report_page' );
}

/** 予約台帳・レポートの画面。 */
function mizube_groups_report_page() {
    $month = sanitize_text_field( wp_unslash( $_GET['month'] ?? wp_date( 'Y-m' ) ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- 表示するだけ。
    $ids   = get_posts(
        array(
            'post_type'   => 'mz_group',
            'numberposts' => -1,
            'fields'      => 'ids',
            'meta_key'    => '_mz_date', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
            'orderby'     => 'meta_value',
            'order'       => 'ASC',
            'meta_query'  => array( array( 'key' => '_mz_date', 'value' => $month, 'compare' => 'LIKE' ) ), // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query
        )
    );
    $groups = array_map( 'mizube_groups_get', $ids );
    $sum    = array( 'groups' => 0, 'people' => 0, 'total' => 0, 'confirmed' => 0, 'cancelled' => 0 );
    foreach ( $groups as $g ) {
        if ( 'cancelled' === $g['status'] ) {
            ++$sum['cancelled'];
            continue;
        }
        $q = mizube_groups_quote( $g['plan'], $g['students'], $g['staff'] );
        ++$sum['groups'];
        $sum['people'] += $g['students'] + $g['staff'];
        $sum['total']  += $q ? $q['total'] : 0;
        if ( in_array( $g['status'], array( 'confirmed', 'done' ), true ) ) {
            ++$sum['confirmed'];
        }
    }
    printf( '<div class="wrap"><h1>予約台帳・レポート <span class="description">%s</span></h1>', esc_html( wp_date( 'Y年n月', strtotime( $month . '-01' ) ) ) );
    echo '<div class="mzg-cards" style="display:flex;gap:12px;margin:16px 0">';
    foreach ( array( '団体予約' => $sum['groups'] . '件', '参加人数' => $sum['people'] . '名', '売上見込（税込）' => mizube_groups_yen( $sum['total'] ), '確定・催行' => $sum['confirmed'] . '件', '中止' => $sum['cancelled'] . '件' ) as $label => $value ) {
        printf( '<div class="card" style="margin:0;min-width:150px;padding:10px 16px"><p style="margin:0;color:#646970">%1$s</p><p style="margin:4px 0 0;font-size:22px;font-weight:600">%2$s</p></div>', esc_html( $label ), esc_html( $value ) );
    }
    echo '</div><table class="wp-list-table widefat fixed striped"><thead><tr><th style="width:120px">体験日</th><th>団体名</th><th>プラン</th><th style="width:80px">人数</th><th style="width:110px">見積額</th><th style="width:120px">安全問診</th><th style="width:110px">参加可否</th><th>ガイド・機材</th><th style="width:80px">状況</th></tr></thead><tbody>';
    $plans = mizube_groups_plans();
    foreach ( $groups as $g ) {
        $q     = mizube_groups_quote( $g['plan'], $g['students'], $g['staff'] );
        $done  = count( array_filter( $g['participants'], static fn( $p ) => 'done' === $p['safety'] ) );
        $check = count( array_filter( $g['participants'], static fn( $p ) => in_array( $p['allow'], array( '要確認', '不可' ), true ) ) );
        $names = implode( '・', array_map( static fn( $k ) => MIZUBE_GROUPS_GUIDES[ $k ] ?? $k, $g['guides'] ) );
        printf(
            '<tr><td>%1$s<br><span class="description">%2$s</span></td><td><strong>%3$s</strong></td><td>%4$s</td><td>%5$d名</td><td>%6$s</td><td>%7$s</td><td>%8$s</td><td>%9$s</td><td>%10$s</td></tr>',
            esc_html( wp_date( 'n/j（D）', strtotime( $g['date'] ) ) ),
            esc_html( MIZUBE_GROUPS_SLOTS[ $g['slot'] ] ?? '' ),
            esc_html( $g['name'] ),
            esc_html( $plans[ $g['plan'] ]['label'] ?? '' ),
            (int) ( $g['students'] + $g['staff'] ),
            esc_html( $q ? mizube_groups_yen( $q['total'] ) : '—' ),
            $g['participants'] ? esc_html( sprintf( '回答 %1$d／%2$d', $done, count( $g['participants'] ) ) ) : '<span class="description">名簿待ち</span>',
            $check ? '<span style="color:#b32d2e">要確認 ' . (int) $check . '名</span>' : ( $done ? '全員 可' : '—' ),
            esc_html( ( $names ? $names : 'ガイド未定' ) . ( $g['boards'] || $g['mega'] ? sprintf( '／SUP %1$d・MEGA %2$d', $g['boards'], $g['mega'] ) : '' ) ),
            esc_html( MIZUBE_GROUPS_STATUSES[ $g['status'] ] ?? '' )
        );
    }
    echo '</tbody></table></div>';
}
`;

  /*
   * The three mistakes of the video (the good code above; the bad one is what was first written):
   *   0  the group discount counted only the students — 19 students + 2 teachers = 21, no discount
   *   1  the CSV from Excel (Shift_JIS) read as UTF-8 — names garbled, the teachers not recognised
   *   2  the safety questionnaire requested from the students only — the teachers left out
   */
  const BUGS = [
    ['includes/plans.php',
      `    // 団体割引は、引率者・スタッフも含めた人数で判定する。
    $disc = 'person' === $p['unit'] && $people >= MIZUBE_GROUPS_DISCOUNT_MIN ? (int) floor( $sub * MIZUBE_GROUPS_DISCOUNT_RATE ) : 0;`,
      `    $disc     = 'person' === $p['unit'] && $students >= MIZUBE_GROUPS_DISCOUNT_MIN ? (int) floor( $sub * MIZUBE_GROUPS_DISCOUNT_RATE ) : 0;`],
    ['includes/participants.php',
      String.raw`/**
 * Excel の CSV（Shift_JIS）も UTF-8 のファイルも、UTF-8 にして読む。
 *
 * @param string $raw ファイルの中身。
 * @return string
 */
function mizube_groups_to_utf8( $raw ) {
    $raw = preg_replace( '/^\xEF\xBB\xBF/', '', $raw );
    $enc = mb_detect_encoding( $raw, array( 'UTF-8', 'SJIS-win' ), true );
    return $enc && 'UTF-8' !== $enc ? mb_convert_encoding( $raw, 'UTF-8', $enc ) : $raw;
}

`, ''],
    ['includes/participants.php',
      `trim( mizube_groups_to_utf8( $raw ) )`, `trim( $raw )`],
    ['includes/participants.php',
      `        // 引率者・スタッフも含め、参加者全員に依頼する。
        if ( '' === $p['safety'] ) {`,
      `        if ( 'student' === $p['role'] && '' === $p['safety'] ) {`],
  ];
  // the stage at which each of BUGS is fixed
  const FIXED_AT = [1, 2, 2, 3];

  /** the plugin's files at a stage (paths relative to the plugin folder), tab-indented */
  function files(stage = 3) {
    const out = {};
    for (const [p, text] of Object.entries(F)) out[p] = text;
    BUGS.forEach(([p, good, bad], i) => {
      if (stage >= FIXED_AT[i]) return;
      if (!out[p].includes(good)) throw new Error('MZ_PLUGIN: fix ' + i + ' not found in ' + p);
      out[p] = out[p].split(good).join(bad);
    });
    for (const p of Object.keys(out)) out[p] = tabs(out[p]);
    return out;
  }
  /** the snippets of a mistake, tab-indented: { file, good, bad } */
  const bug = (i) => ({ file: BUGS[i][0], good: tabs(BUGS[i][1]), bad: tabs(BUGS[i][2]) });

  return { DIR, files, bug, tabs, ORDER: Object.keys(F) };
});
