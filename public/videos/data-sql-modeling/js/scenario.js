/*
 * Timeline: the customer data of a fictional household-goods chain (self-developed, fictional data) — ~8 minutes: the
 * layers and the 名寄せ rule (raw → stg → int → mart; the same person = the same phone number and kana name) → stg (mistake
 * 1: the cards' issue date read with one format — 8,867 of 17,273 cards NULL; three formats) → the 名寄せ (mistake 2: the
 * card's kana and phone number cleaned like the EC's form data — half-width kana, a full-width space, 「ー」, brackets…;
 * only 10.3 % of the app-linked pairs share an ID; NORMALIZE NFKC + REGEXP_REPLACE) → the monthly KPI (mistake 3: joined
 * to the per-account map — sales 1.56 times the detail; one row per customer first) → from scratch.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-sql-modeling/.
 * The Google Cloud console is a reconstruction (shared/gcp/); its numbers come from the same runs (RUNS.meta.console).
 *
 * Keys:  Space = start / pause   R = restart   C = captions on/off   H = hide hint
 * URL :  ?t=83 (seek, s)   ?from=4 (start of scene 4)   ?speed=1.3   ?captions=0
 */
(function () {
  'use strict';
  const D = window.Demo, K = window.Kit, F = window.FILES, R = window.RUNS;
  const { wait, Caption, Issue, Keycap, Win } = D;
  const { Code, Term, Browser, readHold } = K;
  const { TT, Out, S, Con } = window.Data;
  const GCP = window.GCP, BQ = GCP.bq;
  const C = R.meta.console;
  const CARDS = 'sql/stg/pos_cards.sql', MAP = 'sql/int/customer_map.sql', KPI = 'sql/mart/customer_kpi_monthly.sql';
  const VENV = '(.venv) PS C:\\dev\\mihon-customer> ';
  const URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
  const TITLE = 'BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール';
  const DATES_Q = "python tools/bq_local.py query -e 'SELECT store_code, MIN(issued_on) AS example, COUNT(*) AS cards FROM `mihon-dwh-dev.raw_pos.cards` WHERE SAFE.PARSE_DATE(''%Y-%m-%d'', issued_on) IS NULL GROUP BY store_code ORDER BY store_code'";
  const KPI_Q = "python tools/bq_local.py query -e 'SELECT * FROM `mihon-dwh-dev.mart.customer_kpi_monthly` ORDER BY month'";

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    '新しいレジ': { r: 'atarashiireji', segs: ['新しい', 'レジ'] },
    '古いレジ': { r: 'furuireji', segs: ['古い', 'レジ'] },
    '本部の再発行': { r: 'honbunosaihakkou', segs: ['本部の', '再発行'] },
    '半角カナ・全角スペース': { r: 'hankakukana/zenkakusupe-su', segs: ['半角', 'カナ', '・', '全角', 'スペース'] },
    '全角・長音・括弧・空白': { r: 'zenkaku/chouon/kakko/kuuhaku', segs: ['全角', '・', '長音', '・', '括弧', '・', '空白'] },
    '顧客ごと・月ごと': { r: 'kokyakugoto/tsukigoto', segs: ['顧客ごと', '・', '月ごと'] },
    '登録日（新規の判定）': { r: 'tourokubi(shinkinohantei)', segs: ['登録日', '（新規の', '判定）'] },
    '顧客ごとにまとめる：いちばん早い登録日': { r: 'kokyakugotonimatomeru:ichibanhayaitourokubi', segs: ['顧客ごとに', 'まとめる', '：', 'いちばん', '早い', '登録日'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, hole, termRows, termScroll, again, check, plain } = S;

  /* ------------------------------------------------ the console's data (from the real runs) */
  const T = (fq) => C.tables[fq];
  const DATASETS = ['int', 'mart', 'raw_ec', 'raw_pos', 'stg'];
  function tree(open = {}, on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true }];
    for (const ds of DATASETS) {
      nodes.push({ id: ds, kind: 'dataset', name: ds, depth: 1, open: !!open[ds] });
      if (open[ds]) for (const fq of Object.keys(C.tables).filter((k) => k.startsWith(ds + '.')).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    }
    return nodes;
  }
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  function tablePage(fq, tab, at) {
    const t = T(fq);
    const when = `2026/11/05 ${at} UTC+9`;
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => ({ name: f.name, type: f.type, mode: 'NULLABLE' })),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', when], ['最終更新日時', when], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1'], ['説明', t.desc || '']],
      partition: null,
      storage: [['行数', fmt(t.rows)], ['論理バイト数合計', t.bytesH], ['アクティブな論理バイト数', t.bytesH]],
      preview: t.preview && { ...t.preview, num: t.preview.cols.map((c, i) => (/customers|sales/.test(c) ? i : -1)).filter((i) => i >= 0) },
    };
  }
  /** a directory node in VS Code's explorer (seed/ appears when make_seed.py runs) */
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the layers and the rule */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空の生活雑貨チェーン）の EC の会員と店舗の会員カードを名寄せし、顧客の KPI を作る');
    await hoverLine('**名寄せ** して共通の顧客 ID を作り', { ax: 0.4, hold: 1600 });
    Caption.set('raw（元のシステムのまま）→ stg（型と書き方をそろえる）→ int（名寄せ）→ mart（KPI）。ローカルは bq_local で');
    await hoverLine('層：`raw_ec`・`raw_pos`（元のシステムのまま）', { ax: 0.4, hold: 1700 });
    await hoverLine('python build.py                  # seed → raw', { ax: 0.4, hold: 1300 });
    await Code.openFile('docs/design.md', { top: 0 });
    Caption.set('目的：EC と店舗の両方で買う人を 1 人として数える。KPI は明細から数えた売上・顧客数と同じ数字に');
    await hoverLine('**1 人の顧客** として数える', { ax: 0.5, hold: 1500 });
    await hoverLine('**明細（stg.sales）から数えた売上・顧客数と同じ数字**', { ax: 0.5, hold: 1500 });
    Caption.set('店舗のカードは申込書を店員がレジに入力。レジの新旧と本部の再発行で書き出しの形が違う');
    await hoverLine('| 店舗のレジ | `raw_pos.cards` |', { ax: 0.5, hold: 1700 });
    Caption.set('本人がアプリでカードを連携した組は「答え」がわかっている：名寄せの答え合わせに使う');
    await hoverLine('| アプリ | `raw_ec.card_links` |', { ax: 0.5, hold: 1600 });
    Caption.set('同じ人 = 電話番号とカナ氏名がどちらも同じ。名前だけ（同姓同名）・電話番号だけ（家族の家の電話）では決めない');
    await hoverLine('**同じ人 = 電話番号とカナ氏名がどちらも同じ**', { ax: 0.5, hold: 1700 });
    await hoverLine('名前だけでは決めない', { ax: 0.5, hold: 1500 });
    await hoverLine('顧客 ID は「電話番号 | カナ氏名」のハッシュ', { ax: 0.5, hold: 1400 });
    await Code.openFile('sql/ddl/10_raw.sql', { top: 0 });
    Caption.set('raw は元のシステムの列のまま。カードの発行日はレジの書き出しのまま文字列');
    await hoverLine('name_kana STRING,           -- 申込書から店員が入力', { ax: 0.45, hold: 1300 });
    await hoverLine('issued_on STRING            -- レジの書き出しのまま（文字列）', { ax: 0.45, hold: 1400 });
  });

  /* 2 — stg (mistake 1: the issue date) */
  scene('stg', async () => {
    Caption.step(2);
    skip('20:45');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Caption.set('架空のデータを作り（決まった乱数の種）、ローカルの検証環境の raw に読み込む');
    await S.cmd('python devtools/make_seed.py', 'seed1');
    addDir('seed', 'sql');
    Code.addFile('seed/ec_members.csv', F.typed.seedMembers);
    Code.addFile('seed/pos_cards.csv', F.typed.seedCards);
    skip('20:46');
    await S.cmd('python build.py raw', 'raw1', { gap: 40 });
    Issue.ok(termRows(/raw_pos\.cards|raw_ec\.members/, 900, 8), '会員 15,618・カード 17,273');
    await readHold(2200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('seed/ec_members.csv', { top: 0 });
    Caption.set('EC の会員：Web のフォームの入力なので、電話番号は数字だけ、カナは全角で姓と名の間に半角スペース');
    await hoverLine(F.typed.seedMembers.split('\n')[3].slice(0, 30), { ax: 0.35, hold: 1800 });
    await Code.openFile('sql/stg/ec_members.sql', { top: 0 });
    Caption.set('EC の会員の stg：カナのスペースを除き、登録日は日本時間の日付');
    await hoverLine("REPLACE(name_kana, ' ', '') AS kana_norm,", { ax: 0.4, hold: 1400 });
    await hoverLine("DATE(created_at, 'Asia/Tokyo') AS registered_on", { ax: 0.4, hold: 1200 });
    await Code.openFile(CARDS, { top: 0 });
    Caption.set('店舗のカードも EC と同じ形に：カナのスペース・電話番号のハイフンを除き、発行日を DATE に（読めない値は NULL）');
    await hole(F.typed.cards, { kps: 16 });
    check(CARDS, F.want[CARDS][0], 'cards0');
    await Code.panel(true, { tall: true });
    skip('20:50');
    await S.cmd('python build.py stg', 'stg0', { gap: 40 });
    skip('20:51');
    await S.cmd('pytest tests/test_stg.py', 't1');
    Issue.show(termRows(/1 failed/, 900, 3), '発行日のテストが失敗');
    await wait(1200);
    Issue.hide();
    await termScroll(/AssertionError: 発行日/);
    Caption.issue('発行日の書式', '発行日が読めないカードが 8,867 枚（全 17,273 枚の半分）：SAFE.PARSE_DATE が NULL を返していた');
    Issue.show(termRows(/^E\s+AssertionError: 発行日/, 1000, 40), '8,867 枚が NULL');
    await wait(3400);
    Issue.hide();
    skip('20:53');
    Term.render('<span class="caret"></span>');
    Caption.set('読めなかった発行日を店ごとに見る');
    await S.cmd(DATES_Q, 'd1');
    Caption.issue('発行日の書式', '古いレジ（S01〜S06）は 2019/01/02、本部の再発行（HQ）は 20190521 の形。新しいレジだけが 2019-01-02');
    Issue.show(termRows(/\| (HQ|S0[1-6]) /, 900, 12), '/ 区切り・区切りなし');
    await wait(3800);
    Issue.hide();
    await Code.panel(false);
    Caption.set('3 つの書式を順に試し、最初に読めたものを使う（COALESCE）');
    await retype("SAFE.PARSE_DATE('%Y-%m-%d', issued_on) AS registered_on", 'AS registered_on', F.typed.date, { kps: 16 });
    await Code.save();
    check(CARDS, F.want[CARDS][1], 'cards1');
    await Code.panel(true, { tall: true });
    skip('20:57');
    Term.render('<span class="caret"></span>');
    await S.cmd('python build.py stg', 'stg1', { gap: 40 });
    skip('20:58');
    await S.cmd('pytest tests/test_stg.py', 't2');
    Caption.fixed('2 件とも合格：17,273 枚すべての発行日が読めた');
    Issue.ok(termRows(/2 passed/, 900, 3), '2 件合格');
    await readHold(2400);
    Issue.hide();
  });

  /* 3 — the 名寄せ (mistake 2: the kana and phone number) */
  scene('identity', async () => {
    Caption.step(3);
    skip('21:02');
    await Code.panel(false);
    await Code.openFile(MAP, { top: 0 });
    Caption.set('名寄せ：EC の会員と店舗のカードを 1 つの表にし、電話番号とカナ氏名から共通の顧客 ID を作る');
    await typeAfter('CREATE OR REPLACE TABLE `mihon-dwh-dev.int.customer_map` AS', F.typed.map, { kps: 18 });
    await Code.save();
    check(MAP, F.want[MAP], 'map');
    Caption.set('電話番号が 10〜11 桁でないアカウントはまとめない（その人だけの ID）。ハッシュなので作り直しても同じ ID');
    await hoverLine("IF(LENGTH(phone_norm) IN (10, 11), CONCAT(phone_norm, '|', kana_norm)", { ax: 0.5, hold: 1800 });
    await Code.openFile('tests/test_identity.py', { top: 0 });
    Caption.set('テスト：アプリで連携した組（本人が確かめた答え）がすべて同じ顧客 ID か。家族の家の電話はまとめないか');
    await hoverLine('assert same == total', { ax: 0.4, hold: 1600 });
    await hoverLine('def test_family_sharing_a_phone_stays_apart', { ax: 0.4, hold: 1300 });
    await Code.panel(true, { tall: true });
    skip('21:06');
    Term.render('<span class="caret"></span>');
    await S.cmd('python build.py int', 'int0', { gap: 30 });
    skip('21:07');
    await S.cmd('pytest tests/test_identity.py', 't3');
    await termScroll(/AssertionError: 連携済み/);
    Caption.issue('表記ゆれ', 'アプリで連携した 2,520 組のうち、同じ顧客 ID になったのは 260 組（10.3%）だけ');
    Issue.show(termRows(/^E\s+AssertionError: 連携済み/, 1000, 40), '10.3% しか名寄せできていない');
    await wait(3600);
    Issue.hide();
    skip('21:09');
    await Code.panel(false);
    await Code.openFile('sql/checks/link_mismatch.sql', { top: 0 });
    Caption.set('確認用のクエリ：連携済みなのに顧客 ID が分かれた組の、カードと EC の書き方を並べる');
    await hoverLine('WHERE p.customer_id != e.customer_id', { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    await S.cmd('python tools/bq_local.py query sql/checks/link_mismatch.sql', 'mis1');
    Caption.issue('表記ゆれ', '古いレジのカードは半角カナ（ﾑﾗｶﾐ ﾀｸﾐ）、新しいレジは姓と名の間が全角スペース');
    Issue.show(termRows(/\| S0[1-6] /, 900, 16), '半角カナ');
    await wait(3200);
    Issue.hide();
    Caption.issue('表記ゆれ', '電話番号も、ハイフンの代わりに空白（080 0156 2991）。ハイフンを除くだけでは足りない');
    Issue.show(termRows(/\d{3} \d{4} \d{4}/, 900, 16), '空白区切り');
    await wait(3200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('seed/pos_cards.csv', { top: 0 });
    Caption.issue('表記ゆれ', 'カードの元データ：全角の数字、長音の「ー」、括弧…　申込書から店員が入力するので書き方がばらばら');
    const seedLines = F.typed.seedCards.split('\n');
    const pick = (re) => (seedLines.find((l) => re.test(l)) || '').slice(0, 24);
    for (const re of [/０/, /ー\d/, /\(\d{3}\)/]) {
      const l = pick(re);
      if (l) await hoverLine(l, { ax: 0.6, hold: 1300 });
    }
    await Code.openFile(CARDS);
    Caption.set('NFKC で正規化（半角カナ → 全角・全角の数字と記号 → 半角）してから、空白や数字以外を正規表現で除く');
    await retype("REPLACE(name_kana, ' ', '') AS kana_norm,", "REPLACE(phone, '-', '') AS phone_norm,", F.typed.norm, { kps: 15 });
    await Code.save();
    check(CARDS, F.want[CARDS][2], 'cards2');
    await Code.panel(true, { tall: true });
    skip('21:15');
    Term.render('<span class="caret"></span>');
    await S.cmd('python build.py stg int', 'int1', { gap: 40 });
    skip('21:16');
    await S.cmd('pytest tests/test_identity.py', 't4');
    Caption.fixed('連携済みの 2,520 組がすべて同じ顧客 ID に。家の電話を家族で使う人はまとめていない');
    Issue.ok(termRows(/2 passed/, 900, 3), '2 件合格');
    await readHold(2400);
    Issue.hide();
    skip('21:17');
    await S.cmd('python tools/bq_local.py query sql/checks/link_mismatch.sql', 'mis2');
    Issue.ok(termRows(/0 行/, 600, 3), '分かれた組は 0');
    await readHold(1800);
    Issue.hide();

    skip('21:18');
    Caption.set('BigQuery のコンソールで 1 人の例を見る（画面は再現。結果はローカルで実際に実行したもの）');
    await Win.switchTo('browser');
    await Browser.typeUrl(URL);
    await Con.go(TITLE, URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click('#gcAdd');
    const q = C.queries.one;
    BQ.query('q1', { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(q.sql);
    await wait(600);
    BQ.valid({ ok: true, text: `このクエリを実行すると、${q.dry.bytesH} が処理されます。` });
    await wait(1200);
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(900);
    BQ.running(false);
    BQ.result('q1', { cols: q.cols, rows: q.rows, num: [] });
    Caption.fixed('EC の会員 1 つとカード 2 枚（なくして本部で再発行）が、同じ顧客 ID に');
    Issue.ok(Con.rect('#gcRes'), '3 アカウント → 1 人');
    await readHold(3400);
    Issue.hide();
  });

  /* 4 — the KPI (mistake 3: the fan-out) */
  scene('kpi', async () => {
    Caption.step(4);
    skip('21:22');
    await Win.switchTo('code');
    await Code.panel(false);
    await Code.openFile('docs/kpi.md', { top: 0 });
    Caption.set('KPI（月次）：買った顧客・売上・客単価・リピート（月 2 回以上）・併用（EC と店舗）・新規');
    await hoverLine('| `omni_customers` |', { ax: 0.5, hold: 1500 });
    await hoverLine('| `new_customers` |', { ax: 0.5, hold: 1500 });
    await hoverLine('顧客はアカウントではなく **名寄せした顧客 ID** で数える', { ax: 0.5, hold: 1600 });
    await Code.openFile(KPI, { top: 0 });
    Caption.set('売上の明細に顧客 ID を付け（sales）、顧客 × 月にまとめて、月ごとに数える。新規の判定に登録日を付ける');
    await hoverLine('ON m.source = s.source AND m.source_id = s.source_id', { ax: 0.45, hold: 1300 });
    await typeAfter('),', F.typed.kpi, { kps: 17 });
    await Code.save();
    check(KPI, F.want[KPI][0], 'kpi0');
    await Code.panel(true, { tall: true });
    skip('21:28');
    Term.render('<span class="caret"></span>');
    await S.cmd('python build.py mart', 'mart0', { gap: 30 });
    skip('21:29');
    await S.cmd(KPI_Q, 'k0');
    Caption.set('KPI ができた。テストで明細と突き合わせる');
    await readHold(2400);
    skip('21:30');
    await S.cmd('pytest tests/test_kpi.py', 't5');
    await termScroll(/AssertionError: 2025-11/);
    Caption.issue('二重計上', 'KPI の売上が明細の 1.56 倍：11 月は KPI 8,061 万円・明細 5,168 万円。顧客数も合わない');
    Issue.show(termRows(/^E\s+(AssertionError: 2025-11|2025-12|2026-01)/, 1000, 60), '1.56 倍');
    await wait(3800);
    Issue.hide();
    skip('21:32');
    Term.render('<span class="caret"></span>');
    Caption.set('名寄せの表（customer_map）は「アカウントごとに 1 行」。顧客ごとのアカウントの数を見る');
    await S.cmd('python tools/bq_local.py query sql/checks/accounts_per_customer.sql', 'acc1');
    Caption.issue('二重計上', '8,420 人はアカウントが 2 つ、235 人は 3 つ：その人の顧客 × 月の行が、結合で 2 倍・3 倍になっていた');
    Issue.show(termRows(/^\|\s+[23] \|/, 900, 8), '2 つ・3 つの顧客');
    await wait(3800);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile(KPI);
    Caption.issue('二重計上', 'customer_map（アカウントごと）と結合しているので、アカウントの数だけ行が増える');
    await hoverLine('JOIN `mihon-dwh-dev.int.customer_map` AS c USING (customer_id)', { ax: 0.4, hold: 2000 });
    Caption.set('先に顧客ごとに 1 行（いちばん早い登録日）にまとめてから結合する');
    await retype('monthly AS (  -- 顧客ごと・月ごと', 'monthly AS (', F.typed.cust, { kps: 16 });
    await retype('COUNTIF(DATE_TRUNC(c.registered_on, MONTH) = m.month) AS new_customers', 'AS new_customers', F.typed.newOk, { kps: 18 });
    await retype('JOIN `mihon-dwh-dev.int.customer_map` AS c USING (customer_id)', '(customer_id)', F.typed.joinOk, { kps: 18 });
    await Code.save();
    check(KPI, F.want[KPI][1], 'kpi1');
    await Code.panel(true, { tall: true });
    skip('21:37');
    Term.render('<span class="caret"></span>');
    await S.cmd('python build.py mart', 'mart1', { gap: 30 });
    skip('21:38');
    await S.cmd('pytest tests/test_kpi.py', 't6');
    Caption.fixed('2 件とも合格：月ごとの売上と顧客数が明細と同じ');
    Issue.ok(termRows(/2 passed/, 900, 3), '2 件合格');
    await readHold(2200);
    Issue.hide();
    skip('21:39');
    await S.cmd(KPI_Q, 'k1');
    Caption.fixed('11 月：買った顧客 6,184 人・売上 5,168 万円・客単価 8,358 円・併用 270 人');
    Issue.ok(termRows(/\| 2025-11-01 \|/, 1500, 16), '11 月');
    await readHold(3000);
    Issue.hide();

    skip('21:40');
    Caption.set('BigQuery のコンソールでも同じ KPI を見る');
    await Win.switchTo('browser');
    await Con.click('#gcAdd');
    const q = C.queries.kpi;
    BQ.query('q2', { title: '無題のクエリ', sql: '' });
    Browser.setTitle(Con.TAB, TITLE);
    await wait(300);
    await Con.click('#gcEd', { kind: 'text', ax: 0.4, ay: 0.2 });
    await Keycap.show(['Ctrl', 'V'], 600);
    BQ.setSql(q.sql);
    await wait(500);
    BQ.valid({ ok: true, text: `このクエリを実行すると、${q.dry.bytesH} が処理されます。` });
    await Con.click('#gcRun');
    BQ.running(true);
    await wait(800);
    BQ.running(false);
    BQ.result('q2', { cols: q.cols, rows: q.rows, num: [1, 2, 3, 4, 5, 6] });
    Caption.set('Looker Studio が読む mart.customer_kpi_monthly（12 か月）。数字はローカルの結果と同じ');
    await readHold(3600);
  });

  /* 5 — from scratch */
  scene('verify', async () => {
    Caption.step(5);
    skip('21:45');
    await Win.switchTo('code');
    await Code.panel(true, { tall: true });
    Term.render('<span class="caret"></span>');
    Caption.set('最初から作り直して確かめる：seed → raw → stg → int → mart → テスト');
    await Term.run('Remove-Item -Recurse data', [], { gap: 10 });
    await S.cmd('python build.py', 'all1', { gap: 40 });
    skip('21:46');
    await S.cmd('pytest', 'all2', { gap: 30 });
    Caption.set('6 件すべて合格：stg の件数と発行日・連携済みの組・家族の電話・KPI の売上と顧客数');
    Issue.ok(termRows(/6 passed/, 900, 4), 'すべて合格');
    await readHold(3000);
    Issue.hide();
    await S.cmd('python tools/bq_local.py tables', 'all3');
    await readHold(1600);
    await Win.switchTo('browser');
    await Con.click(BQ.node('int').querySelector('.tw'));
    BQ.tree(tree({ int: 1 }));
    await wait(300);
    await Con.click(BQ.node('mart').querySelector('.tw'));
    BQ.tree(tree({ int: 1, mart: 1 }));
    await wait(400);
    await Con.click(BQ.node('int.customer_map'));
    BQ.tree(tree({ int: 1, mart: 1 }, 'int.customer_map'));
    BQ.table('customer_map', tablePage('int.customer_map', 'プレビュー', '21:15:42'));
    Browser.setTitle(Con.TAB, 'customer_map – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`int.customer_map：アカウント ${fmt(T('int.customer_map').rows)} 件（EC の会員・店舗のカード）に共通の顧客 ID`);
    await wait(3600);
    Caption.set('raw（元のまま）→ stg（書き方をそろえる）→ int（名寄せ）→ mart（KPI）。KPI は明細と同じ数字をテストで確かめる');
    await wait(6500);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + F.typed.seedCards,
    async prepare() {
      Term.keep = 220;
      Term.prompt = VENV;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.py')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Term.render('<span class="caret"></span>');
      Con.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
