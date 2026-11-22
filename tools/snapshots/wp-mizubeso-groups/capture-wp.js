/*
 * The real WordPress screens of the wp-mizubeso-groups video, captured from WordPress itself
 * (tools/wp/playground.js: WordPress Playground — real WordPress + PHP in the browser, Japanese, no account).
 *
 *   node tools/snapshots/wp-mizubeso-groups/capture-wp.js [screenshot folder]
 *   → node tools/webp.js wp-mizubeso-groups
 *
 * The plugin is the video's own (public/videos/wp-mizubeso-groups/js/plugin-src.js — the same source VS Code shows),
 * installed and activated for real; every admin screen and the form are its real output at that stage of the work:
 *   stage 0  as first written → the quote of 19 students + 2 teachers without the group discount
 *   stage 1  the discount counts everyone → 10% off; the booking is sent (団体予約・仮予約)
 *            the class list from Excel (Shift_JIS) imported → names garbled, the teachers not recognised
 *   stage 2  the CSV converted to UTF-8 → 21 participants; the questionnaire requested → the students only (19)
 *   stage 3  everyone → the two teachers requested too; the answers; the guides / equipment; the ledger
 * The live site's theme (GeneratePress + GP Premium, GenerateBlocks) cannot be reproduced from the free parts: the page
 * of the form is a stand-in theme that wraps the content in the live /contact/ page's own markup and stylesheets.
 * Invented for the demo: every group, school, company, participant, teacher, guide and the equipment stock; the LINE
 * Messaging API is answered by a capture-only must-use plugin (no request leaves the machine); mail is not sent.
 * Changed: the Playground address → https://mizube.so (blurred in the video), the capture date → 2026-11-08.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const WPC = require(path.join(ROOT, 'tools/wp/playground'));
const PLUGIN = require(path.join(ROOT, 'public/videos/wp-mizubeso-groups/js/plugin-src.js'));
const ID = 'wp-mizubeso-groups';
const SHOTS = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const { log, wait } = WPC;
const LIVE = 'https://mizube.so';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const USER = 'mizube_web';

const pluginFiles = (stage) => Object.fromEntries(Object.entries(PLUGIN.files(stage)).map(([p, t]) => [PLUGIN.DIR + p, t]));

/* the class list the school sends (Excel → CSV): 19 students of 2年 and 2 teachers — invented */
const CSV = [
  '区分,氏名,ふりがな,学年・役職,年齢,性別,泳ぎ',
  '引率,田村 恵子,たむら けいこ,学年主任,48,女,可',
  '引率,岡本 大輔,おかもと だいすけ,2年1組 担任,34,男,可',
  ...[
    ['青木 陽向', 'あおき ひなた', '男', '可'], ['石川 美咲', 'いしかわ みさき', '女', '可'], ['上野 蓮', 'うえの れん', '男', '可'],
    ['江口 結衣', 'えぐち ゆい', '女', '少し'], ['大西 颯太', 'おおにし そうた', '男', '可'], ['小川 さくら', 'おがわ さくら', '女', '可'],
    ['加藤 悠真', 'かとう ゆうま', '男', '可'], ['木村 莉子', 'きむら りこ', '女', '可'], ['工藤 湊', 'くどう みなと', '男', '少し'],
    ['小林 葵', 'こばやし あおい', '女', '可'], ['斎藤 大和', 'さいとう やまと', '男', '可'], ['佐野 心春', 'さの こはる', '女', '不可'],
    ['清水 陸', 'しみず りく', '男', '可'], ['高橋 芽依', 'たかはし めい', '女', '可'], ['中村 樹', 'なかむら いつき', '男', '可'],
    ['野口 楓', 'のぐち かえで', '女', '可'], ['藤田 奏太', 'ふじた そうた', '男', '可'], ['松本 杏', 'まつもと あん', '女', '可'],
    ['山下 晴', 'やました はる', '男', '可'],
  ].map(([n, k, g, s], i) => `生徒,${n},${k},2年${i < 10 ? 1 : 2}組,13,${g},${s}`),
].join('\r\n') + '\r\n';

/* the bookings already in the system (all invented) */
const SEED = [
  { title: 'ベイサイド企画株式会社 新人研修', type: 'company', date: '2026-11-12', slot: 'pm', plan: 'company', students: 14, staff: 0, status: 'confirmed', guides: ['ito', 'ueda'], boards: 14, mega: 0, jackets: 14, rep: ['人事部 西田', 'nishida@bayside-kikaku.example', '045-000-1234'] },
  { title: '港北ジュニアカヌークラブ', type: 'other', date: '2026-11-15', slot: 'am', plan: 'school-sup', students: 10, staff: 2, status: 'cancelled', guides: [], boards: 0, mega: 0, jackets: 0, rep: ['代表 宮田', 'miyata@kohoku-jc.example', '090-0000-5678'] },
  { title: 'NPO法人 みなと子ども自然学校', type: 'other', date: '2026-11-20', slot: 'am', plan: 'mega-sup', students: 12, staff: 3, status: 'confirmed', guides: ['mori', 'kato'], boards: 0, mega: 2, jackets: 15, rep: ['事務局 小野', 'ono@minato-shizen.example', '045-000-9876'], people: 15 },
  { title: '株式会社オーシャンテック 秋の懇親会', type: 'company', date: '2026-11-27', slot: 'pm', plan: 'mega-sup', students: 16, staff: 0, status: 'tentative', guides: [], boards: 0, mega: 0, jackets: 0, rep: ['総務 福田', 'fukuda@oceantech.example', '03-0000-2468'] },
];
/** the form as the video fills it in */
const FORM = { org: '横浜みらい学院 中等部', rep: '岡本 大輔', email: 'okamoto@yokohama-mirai.example', tel: '045-000-3355', date: '2026-11-20', students: '19', staff: '2', note: '総合学習「横浜の川と海」の一環です。泳ぎが苦手な生徒が数名います。' };

/* ------------------------------------------------------------------ the live page around the form */
async function livePage() {
  let h = await (await fetch(LIVE + '/contact/', { headers: { 'user-agent': UA, 'accept-language': 'ja' } })).text();
  h = h.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '');
  for (const m of [...h.matchAll(/<link[^>]+rel=['"]stylesheet['"][^>]*>/gi)]) {
    let href = (m[0].match(/href=['"]([^'"]+)['"]/) || [])[1];
    if (!href) continue;
    href = href.replace(/&#038;/g, '&');
    if (href.startsWith('//')) href = 'https:' + href;
    if (!/^https:\/\/(mizube\.so|fonts\.googleapis\.com)\//.test(href)) continue;
    try {
      let css = await (await fetch(href, { headers: { 'user-agent': UA } })).text();
      css = css.replace(/url\((['"]?)(.*?)\1\)/g, (all, q, u) => (/^(data:|#)/.test(u) ? all : `url(${q}${new URL(u, href).href}${q})`));
      h = h.replace(m[0], () => `<style data-live="${href.replace(/"/g, '')}">${css.replace(/<\/style/gi, '<\\/style')}</style>`);
    } catch (e) { log('css failed', href, e.message); }
  }
  const open = h.indexOf('<div class="entry-content"');
  const inner = h.indexOf('>', open) + 1;
  const art = h.indexOf('</article>');
  const p1 = h.lastIndexOf('</div>', art);
  const close = h.lastIndexOf('</div>', p1 - 1);
  let before = h.slice(0, inner), after = h.slice(close);
  before = before.replace(/<title>[^<]*<\/title>/, '<title><?php echo esc_html( get_the_title() ); ?>｜【公式】水辺荘</title>')
    .replace(/(<span property="name" class="post post-page current-item">)お問い合わせ(<\/span>)/, '$1<?php the_title(); ?>$2')
    .replace('</head>', '<?php wp_head(); ?>\n</head>');
  after = after.replace(/info@mizube\.so/g, '<span class="pii">info@mizube.so</span>').replace('</body>', '<?php wp_footer(); ?>\n</body>');
  before = before.replace(/info@mizube\.so/g, '<span class="pii">info@mizube.so</span>');
  return { before, after };
}

const LINE_MOCK = `<?php
/* capture only: answers the LINE Messaging API (no request leaves the machine) and keeps what was sent */
add_filter( 'pre_http_request', function ( $pre, $args, $url ) {
\tif ( 0 !== strpos( $url, 'https://api.line.me/' ) ) return $pre;
\t$log = get_option( 'demo_line_sent', array() );
\t$log[] = json_decode( $args['body'], true );
\tupdate_option( 'demo_line_sent', $log, false );
\treturn array( 'headers' => array( 'content-type' => 'application/json' ), 'body' => '{}', 'response' => array( 'code' => 200, 'message' => 'OK' ), 'cookies' => array(), 'filename' => null );
}, 10, 3 );
add_filter( 'pre_wp_mail', '__return_true' );
add_filter( 'show_admin_bar', '__return_false' );
add_filter( 'show_advanced_plugins', fn( $show, $type ) => 'mustuse' === $type || 'dropins' === $type ? false : $show, 10, 2 );
`;

(async () => {
  const page = await livePage();
  log('live page', page.before.length + page.after.length, 'chars');
  const cap = await WPC.start({ id: ID, site: LIVE, date: '2026-11-08', time: '15:24', shots: SHOTS, serverPath: '/home/mizubeso/public_html/wp-content/' });
  await cap.boot(WPC.blueprint({
    title: '水辺荘',
    tagline: '横浜みなとみらいと大岡川を中心としたSUPツアー',
    themes: ['twentytwentyfive'],
    consts: { DISABLE_WP_CRON: true, MIZUBE_LINE_TOKEN: 'demo-line-channel-access-token' },
  }));
  const tpl = `<?php\n/* stand-in for GeneratePress (+ GP Premium, GenerateBlocks): the live page's markup around the content */\nwhile ( have_posts() ) : the_post(); ?>\n${page.before}\n<?php the_content(); ?>\n${page.after}\n<?php endwhile;\n`;
  const T = 'wp-content/themes/generatepress/';
  await cap.files({
    [T + 'style.css']: '/*\nTheme Name: GeneratePress\nTheme URI: https://generatepress.com\nAuthor: Tom Usborne\nVersion: 3.3.1\nText Domain: generatepress\n*/\n',
    [T + 'index.php']: tpl,
    [T + 'page.php']: tpl,
    'wp-content/mu-plugins/zz-demo-capture.php': LINE_MOCK,
  });
  const ids = await cap.php(`
    require_once ABSPATH . 'wp-admin/includes/plugin.php';
    switch_theme( 'generatepress' );
    foreach ( get_posts( [ 'post_type' => [ 'post', 'page' ], 'post_status' => 'any', 'numberposts' => -1 ] ) as $p ) wp_delete_post( $p->ID, true );
    if ( file_exists( WP_PLUGIN_DIR . '/hello.php' ) ) unlink( WP_PLUGIN_DIR . '/hello.php' );
    if ( is_dir( WP_PLUGIN_DIR . '/akismet' ) ) { require_once ABSPATH . 'wp-admin/includes/file.php'; delete_plugins( [ 'akismet/akismet.php' ] ); }
    $content = '<!-- wp:html --><div class="gb-container gb-container-2705afc7"><h1 class="wp-block-heading has-text-align-center has-accent-color has-text-color" style="font-size:2rem;font-weight:700;letter-spacing:0.1em">団体・教育旅行のご予約</h1><p style="text-align:center">学校・教育機関、企業・団体のお客様向けの SUP 体験です。<br>人数とご希望日をご入力いただくと、その場でお見積もりを確認できます。</p>[mizube_group_form]</div><!-- /wp:html -->';
    $page = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '団体・教育旅行のご予約', 'post_name' => 'group-reservation', 'post_content' => $content ] );
    $u = wp_create_user( '${USER}', 'password', 'web@mizube-demo.example' );
    wp_update_user( [ 'ID' => $u, 'role' => 'administrator', 'display_name' => '水辺荘 Web担当', 'nickname' => '水辺荘 Web担当' ] );
    update_user_meta( $u, 'show_welcome_panel', 0 );
    update_option( 'permalink_structure', '/%postname%/' ); flush_rewrite_rules();
    return [ 'page' => $page, 'user' => $u ];`);
  log('setup', JSON.stringify(ids));

  /* ---------------------------------------------------------------- stage 0: the plugin installed */
  await cap.files(pluginFiles(0));
  const lint = await cap.php(`$bad = []; foreach ( array_merge( glob( WP_PLUGIN_DIR . '/mizube-groups/*.php' ), glob( WP_PLUGIN_DIR . '/mizube-groups/includes/*.php' ) ) as $f ) { try { token_get_all( file_get_contents( $f ), TOKEN_PARSE ); } catch ( ParseError $e ) { $bad[] = basename( $f ) . ':' . $e->getLine() . ' ' . $e->getMessage(); } } return $bad;`);
  if (lint.length) throw new Error('PHP syntax: ' + lint.join(' | '));
  const act = await cap.php("require_once ABSPATH . 'wp-admin/includes/plugin.php'; $r = activate_plugin( 'mizube-groups/mizube-groups.php' ); return is_wp_error( $r ) ? $r->get_error_message() : 'ok';");
  log('activate', act, 'mbstring', await cap.php("return function_exists( 'mb_convert_encoding' );"));
  // the bookings already in the system
  cap.data.seed = await cap.php(`$out = [];
    foreach ( $data as $s ) {
      $id = wp_insert_post( [ 'post_type' => 'mz_group', 'post_status' => 'publish', 'post_title' => $s['title'], 'post_date' => '2026-10-' . ( 10 + count( $out ) * 6 ) . ' 10:00:00' ] );
      foreach ( [ 'type', 'date', 'slot', 'plan', 'students', 'staff', 'status', 'guides', 'boards', 'mega', 'jackets' ] as $k ) update_post_meta( $id, '_mz_' . $k, $s[ $k ] );
      update_post_meta( $id, '_mz_rep_name', $s['rep'][0] ); update_post_meta( $id, '_mz_rep_email', $s['rep'][1] ); update_post_meta( $id, '_mz_rep_tel', $s['rep'][2] );
      $out[] = $id;
    }
    return $out;`, SEED);
  // the NPO's class list and answers (done before): 15 people, everyone 可
  await cap.php(`$csv = "区分,氏名,ふりがな,学年・役職,年齢,性別,泳ぎ\\n";
    for ( $i = 1; $i <= 15; $i++ ) $csv .= ( $i <= 3 ? '引率' : '生徒' ) . ",参加者 $i,さんかしゃ,—,10,—,可\\n";
    mizube_groups_import_csv( $data, $csv );
    foreach ( range( 1, 15 ) as $n ) mizube_groups_save_answer( $data, $n, [ 'health' => '' ] );
    return true;`, cap.data.seed[2]);
  await cap.translations();
  await cap.logout();
  await cap.login(USER, 'password');

  await cap.go('/wp-admin/plugins.php', '.wp-list-table.plugins');
  await cap.capture('plugins');
  await cap.go('/wp-admin/edit.php?post_type=mz_group', '.wp-list-table');
  await cap.capture('groups-before');

  /* ---------------------------------------------------------------- the form (stage 0): the quote without the discount */
  const formInputs = [['#mz_org', 'org'], ['#mz_rep_name', 'rep'], ['#mz_rep_email', 'email'], ['#mz_rep_tel', 'tel'], ['#mz_date', 'date'], ['#mz_students', 'students'], ['#mz_staff', 'staff'], ['#mz_note', 'note']];
  await cap.go('/group-reservation/', '.mzg-form');
  await wait(1500);
  await cap.capture('front-form', { inputs: formInputs, settle: 800 });
  async function fillAndQuote() {
    await cap.go('/group-reservation/', '.mzg-form');
    await wait(800);
    await cap.type('#mz_org', FORM.org);
    await cap.type('#mz_rep_name', FORM.rep);
    await cap.type('#mz_rep_email', FORM.email);
    await cap.type('#mz_rep_tel', FORM.tel);
    await cap.eval((d) => { document.querySelector('#mz_date').value = d; document.querySelector('#mz_slot').value = 'am'; document.querySelector('#mz_plan').value = 'school-sup'; }, FORM.date);
    await cap.type('#mz_students', FORM.students);
    await cap.type('#mz_staff', FORM.staff);
    await cap.type('#mz_note', FORM.note);
    await cap.click('button[name="mz_quote"]');
    await cap.settle('.mzg-quote');
    await wait(1200);
  }
  await fillAndQuote();
  await cap.eval(() => document.querySelector('.mzg-quote').scrollIntoView({ block: 'center' }));
  await cap.capture('front-quote-bug', { settle: 800 });
  cap.data.quoteBug = await cap.php("return mizube_groups_quote( 'school-sup', 19, 2 );");

  /* ---------------------------------------------------------------- stage 1: the discount counts everyone; the booking sent */
  await cap.files(pluginFiles(1));
  await fillAndQuote();
  await cap.eval(() => document.querySelector('.mzg-quote').scrollIntoView({ block: 'center' }));
  await cap.capture('front-quote-ok', { settle: 800 });
  cap.data.quoteOk = await cap.php("return mizube_groups_quote( 'school-sup', 19, 2 );");
  await cap.click('button[name="mz_send"]');
  await cap.settle('.mzg-done');
  await wait(1000);
  await cap.capture('front-done', { settle: 800 });
  const gid = await cap.php("$p = get_posts( [ 'post_type' => 'mz_group', 'title' => $data, 'numberposts' => 1, 'fields' => 'ids' ] ); return $p[0] ?? 0;", FORM.org);
  cap.data.group = gid;
  log('group', gid);
  // the booking was made on the video's clock
  await cap.php("global $wpdb; $t = strtotime( '2026-11-08 15:31:08 Asia/Tokyo' ); $wpdb->update( $wpdb->posts, [ 'post_date' => wp_date( 'Y-m-d H:i:s', $t ), 'post_date_gmt' => gmdate( 'Y-m-d H:i:s', $t ), 'post_modified' => wp_date( 'Y-m-d H:i:s', $t ), 'post_modified_gmt' => gmdate( 'Y-m-d H:i:s', $t ) ], [ 'ID' => $data ] ); clean_post_cache( $data ); return true;", gid);
  await cap.go('/wp-admin/edit.php?post_type=mz_group', '.wp-list-table');
  await cap.capture('groups-new');

  /* ---------------------------------------------------------------- participants: the class list from Excel (stage 1: garbled) */
  const P = `/wp-admin/edit.php?post_type=mz_group&page=mz-participants&group=${gid}`;
  await cap.go(P, '#mz-csv');
  await cap.capture('part-empty');
  const sjis = (csv) => cap.php("return base64_encode( mb_convert_encoding( $data, 'SJIS-win', 'UTF-8' ) );", csv);
  const csvSjis = await sjis(CSV);
  cap.data.importBug = await cap.php("return mizube_groups_import_csv( $data[0], base64_decode( $data[1] ) );", [gid, csvSjis]);
  await cap.go(P + `&mz_imported=${cap.data.importBug}`, '.mzg-people');
  await cap.capture('part-garbled');

  /* ---------------------------------------------------------------- stage 2: UTF-8 → 21 participants; the request (students only) */
  await cap.files(pluginFiles(2));
  cap.data.importOk = await cap.php("return mizube_groups_import_csv( $data[0], base64_decode( $data[1] ) );", [gid, csvSjis]);
  await cap.go(P + `&mz_imported=${cap.data.importOk}`, '.mzg-people');
  await cap.capture('part-ok');
  await cap.php("update_post_meta( $data, '_mz_rep_line', 'U8f3c0d2e7a41b95c6d0e2f7a1b3c5d9e' ); return true;", gid);
  cap.data.reqBug = await cap.php('return mizube_groups_request_safety( $data );', gid);
  await cap.go(P + `&mz_requested=${cap.data.reqBug}`, '.mzg-people');
  await cap.capture('part-sent-bug');

  /* ---------------------------------------------------------------- stage 3: everyone; the answers */
  await cap.files(pluginFiles(3));
  cap.data.reqOk = await cap.php('return mizube_groups_request_safety( $data );', gid);
  await cap.go(P + `&mz_requested=${cap.data.reqOk}`, '.mzg-people');
  await cap.capture('part-sent');
  cap.data.line = await cap.php("return get_option( 'demo_line_sent', [] );");
  await cap.php(`foreach ( range( 1, 21 ) as $n ) {
      $a = [ 'health' => '' ];
      if ( 9 === $n ) { $a['condition'] = '喘息（吸入薬を持参）'; $a['medicine'] = true; }
      mizube_groups_save_answer( $data, $n, $a );
    }
    return true;`, gid);
  await cap.go(P, '.mzg-people');
  await cap.capture('part-answered');
  cap.data.people = await cap.php("return array_map( fn( $p ) => [ $p['no'], $p['role'], $p['safety'], $p['allow'] ], mizube_groups_get( $data )['participants'] );", gid);

  await cap.go('/wp-admin/edit.php?post_type=mz_group', '.wp-list-table');
  await cap.capture('groups-mid');

  /* ---------------------------------------------------------------- guides and equipment */
  await cap.go(`/wp-admin/post.php?post=${gid}&action=edit`, '#mz-assign');
  await cap.capture('group-edit');
  await cap.eval(() => {
    for (const k of ['ito', 'sasaki', 'ueda']) { const c = document.querySelector(`input[name="mz_guides[]"][value="${k}"]`); if (c) c.checked = true; }
    document.querySelector('#mz_boards').value = '21';
    document.querySelector('#mz_jackets').value = '21';
    document.querySelector('select[name="mz_status"]').value = 'confirmed';
  });
  await cap.click('#publish');
  await cap.settle('#message');
  await wait(800);
  await cap.capture('group-edit-saved');
  await cap.go('/wp-admin/edit.php?post_type=mz_group', '.wp-list-table');
  await cap.capture('groups-final');
  await cap.go('/wp-admin/edit.php?post_type=mz_group&page=mz-report&month=2026-11', '.wp-list-table');
  await cap.capture('report');

  await cap.finish();
  // the participants' and representatives' personal data: blurred like any personal data in the videos
  const file = path.join(ROOT, 'public/videos', ID, 'js/wp-snapshot.js');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/class=\\"mzg-private\\"/g, 'class=\\"mzg-private pii\\"'));
  log('done');
})().catch((e) => { console.error(e); process.exit(1); });
