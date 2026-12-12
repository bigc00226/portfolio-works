/*
 * Timeline: the permissions and personal data of a fictional household-goods chain's data platform (self-developed,
 * fictional data) — ~8 minutes: the rules (least privilege, secrets in Secret Manager, personal data protected by column,
 * nothing identifying in share) → the ETL's service account (mistake 1: roles/bigquery.admin on the project after an
 * Access Denied — it can delete datasets; jobUser + dataEditor on its datasets) → the 基幹's password (mistake 2: written
 * in etl/config.py — detect-secrets stops the commit; Secret Manager, .env locally, secretAccessor on that secret only) →
 * the personal data's columns (policy tags) and share.members (mistake 3: the e-mail address's SHA-256 as the member key —
 * 2,400 of the newsletter list's 3,000 addresses link back; a random token in pii) → all checks, the commands, the console.
 * Real: every file VS Code shows (js/files.js) and every command's output (js/runs.js) — tools/snapshots/data-access-pii/.
 * The Google Cloud console is a reconstruction (shared/gcp/): what it shows comes from the repository and the same runs.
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
  const BIND = 'iam/bindings.yaml', CONFIG = 'etl/config.py', SECRETS = 'etl/secrets.py', ENVX = '.env.example';
  const SHARE = 'sql/share/members.sql', TOKENS = 'sql/pii/member_tokens.sql', BUILD = 'build.py';
  const VENV = '(.venv) PS C:\\dev\\mihon-platform> ';
  const SIM = (who, perm, res) => `python tools/iam_sim.py ${who} ${perm} ${res}`;
  const SHARE_Q = "python tools/bq_local.py query -e 'SELECT * FROM `mihon-dwh-dev.share.members` ORDER BY registered_on LIMIT 3'";
  const CFG_Q = "python -c \"import etl.config as c; print(c.MYSQL_HOST, c.MYSQL_USER, '*' * len(c.MYSQL_PASSWORD))\"";
  const MSG1 = '取り込みのサービスアカウントを最小権限に・基幹の接続設定';
  const MSG2 = '取り込みのサービスアカウントを最小権限に・基幹のパスワードは Secret Manager から';
  const MSG3 = '分析用の会員の鍵を乱数のトークンに（メールアドレスのハッシュをやめる）';

  /* ------------------------------------------------ Japanese typed through the IME */
  const JA = {
    [MSG1]: { r: 'torikominosa-bisuakauntowosaishoukengenni/kikannosetsuzokusettei', segs: ['取り込みの', 'サービス', 'アカウントを', '最小権限に', '・', '基幹の', '接続設定'] },
    '取り込みのサービスアカウントを最小権限に・基幹のパスワードは': { r: 'torikominosa-bisuakauntowosaishoukengenni/kikannopasuwa-doha', segs: ['取り込みの', 'サービス', 'アカウントを', '最小権限に', '・', '基幹の', 'パスワードは'] },
    'から': { r: 'kara', segs: ['から'] },
    [MSG3]: { r: 'bunsekiyounokaiinnokagiworansuunoto-kunni(me-ruadoresunohasshuwoyameru)', segs: ['分析用の', '会員の', '鍵を', '乱数の', 'トークンに', '（メール', 'アドレスの', 'ハッシュを', 'やめる）'] },
    '（値ではなく名前）': { r: '(ataidehanakunamae)', segs: ['（値では', 'なく', '名前）'] },
    '秘密の値は': { r: 'himitsunoataiha', segs: ['秘密の', '値は'] },
    'から読む（ローカルでは': { r: 'karayomu(ro-karudeha', segs: ['から', '読む', '（ローカルでは'] },
    'の': { r: 'no', segs: ['の'] },
    'で始まる変数）': { r: 'dehajimaruhensuu)', segs: ['で', '始まる', '変数）'] },
    '会員ごとの乱数のトークン（分析用の鍵）。新しい会員にだけ作り、作ったトークンは変えない': { r: 'kaiingotonoransuunoto-kun(bunsekiyounokagi).atarashiikaiinnidaketsukuri,tsukuttato-kunhakaenai', segs: ['会員ごとの', '乱数の', 'トークン', '（分析用の', '鍵）。', '新しい', '会員にだけ', '作り、', '作った', 'トークンは', '変えない'] },
    '乱数のトークン（元に戻せない）': { r: 'ransuunoto-kun(motonimodosenai)', segs: ['乱数の', 'トークン', '（元に', '戻せない）'] },
  };
  S.init({ JA });
  const { skip, hoverLine, typeAfter, retype, termRows, termScroll, check } = S;
  /** a command with Japanese in it (the commit's message through the IME) */
  const jcmd = (line, key, o = {}) => Term.run(K.codeScript([line], JA), Out(key), { gap: 60, ...o });
  const caret = () => Term.render('<span class="caret"></span>');
  async function commit(msg, key) {
    caret();
    await Term.run('git add -A', [], { gap: 10 });
    await jcmd(`git commit -m "${msg}"`, key, { gap: 30 });
  }
  /** a directory node in VS Code's explorer (seed/ appears when make_seed.py runs, sql/pii/ for the new file) */
  function addDir(dir, before) {
    if (Code.tree.some((n) => n.path === dir)) return;
    const at = Code.tree.findIndex((n) => n.path === before);
    Code.tree.splice(at < 0 ? Code.tree.length : at, 0, { path: dir, dir: true, open: true });
    Code.renderTree();
  }
  async function newFile(path, lines, o = {}) {
    await Code.newFile(path);
    if (o.indent) { Code.files[path].indent = o.indent; document.querySelector('#vsIndent').textContent = `スペース: ${o.indent.length}`; }
    await Code.type(S.code(lines), { kps: o.kps || 16 });
    await Code.save();
  }

  /* ------------------------------------------------ the console's data (from the repository and the real runs) */
  const T = (fq) => C.tables[fq];
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  const TAGS = { 'pii-high': '個人情報（高）' }; // policy/taxonomy.yaml
  const SCHEMA = JSON.parse(F.files['schemas/raw_ec.members.json']);
  const DATASETS = ['pii', 'raw_ec', 'share'];
  function tree(open = {}, on = null) {
    const nodes = [{ id: 'p', kind: 'project', name: 'mihon-dwh-dev', depth: 0, open: true }];
    for (const ds of DATASETS) {
      nodes.push({ id: ds, kind: 'dataset', name: ds, depth: 1, open: !!open[ds] });
      if (open[ds]) for (const fq of Object.keys(C.tables).filter((k) => k.startsWith(ds + '.')).sort()) nodes.push({ id: fq, kind: 'table', name: fq.split('.')[1], depth: 2, on: fq === on });
    }
    return nodes;
  }
  function tablePage(fq, tab, at) {
    const t = T(fq);
    const when = `2026/11/07 ${at} UTC+9`;
    const def = fq === 'raw_ec.members' ? SCHEMA : [];
    return {
      name: fq.split('.')[1], kind: t.kind, tab,
      schema: t.schema.map((f) => {
        const d = def.find((x) => x.name === f.name) || {};
        const tag = d.policyTags && d.policyTags.names[0];
        return { name: f.name, type: f.type, mode: d.mode || 'NULLABLE', tag: tag ? TAGS[tag] || tag : '' };
      }),
      details: [['テーブル ID', `mihon-dwh-dev.${fq}`], ['作成日時', when], ['最終更新日時', when], ['テーブルの有効期限', 'なし'], ['データのロケーション', 'asia-northeast1']],
      partition: null,
      storage: [['行数', fmt(t.rows)], ['論理バイト数合計', t.bytesH]],
      preview: t.preview && { ...t.preview, num: t.preview.cols.map((c, i) => (/decade/.test(c) ? i : -1)).filter((i) => i >= 0) },
    };
  }
  /** the bindings as finished (iam/bindings.yaml in the editor) */
  function bindings() {
    const text = Code.text(BIND);
    const who = {};
    for (const m of text.matchAll(/^ {2}([\w-]+): (serviceAccount|group|user):(\S+)/gm)) who[m[1]] = { kind: m[2], id: m[3] };
    const list = [...text.matchAll(/\{ who: ([\w-]+), role: (roles\/[\w.]+), at: "?([^"}]+?)"? \}/g)].map((m) => ({ who: m[1], role: m[2], at: m[3] }));
    return { who, list };
  }
  const ROLE_NAME = { 'roles/owner': 'オーナー', 'roles/bigquery.jobUser': 'BigQuery ジョブユーザー', 'roles/bigquery.user': 'BigQuery ユーザー', 'roles/secretmanager.secretAccessor': 'Secret Manager のシークレット アクセサー' };
  const KIND = { serviceAccount: 'サービス アカウント', group: 'グループ', user: 'ユーザー' };
  const IAM_ICON = '<svg viewBox="0 0 24 24"><path fill="#4285f4" d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5z"/><circle cx="12" cy="9.5" r="2.5" fill="#fff"/><path fill="#fff" d="M7.8 16c.6-2 2.3-3.2 4.2-3.2s3.6 1.2 4.2 3.2z"/></svg>';
  const SM_ICON = '<svg viewBox="0 0 24 24"><path fill="#4285f4" d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5z"/><circle cx="12" cy="10" r="2.6" fill="#fff"/><path fill="#fff" d="M11 12h2v5h-2z"/></svg>';
  const member = (b, w) => [KIND[b.who[w].kind], GCP.esc(b.who[w].id), b.who[w].kind === 'serviceAccount' ? w : ''];
  function iamPage() {
    const b = bindings();
    const rows = [['ユーザー', 'dev@example.invalid', 'dev', 'オーナー']];
    const ids = ['dev'];
    for (const w of Object.keys(b.who)) {
      const roles = b.list.filter((x) => x.who === w && x.at === 'project').map((x) => ROLE_NAME[x.role] || x.role);
      if (roles.length) { rows.push([...member(b, w), roles.join('<br>')]); ids.push(w); }
    }
    GCP.page({
      product: { icon: IAM_ICON, name: 'IAM と管理' },
      nav: [['IAM', true, 'list'], ['組織のポリシー', false], ['サービス アカウント', false], ['ロール', false], ['監査ログ', false]],
      title: '「mihon-dwh-dev」プロジェクトの権限',
      actions: [GCP.btn('アクセスを許可', { icon: 'add' }), GCP.btn('アクセス権を削除', { icon: 'del' })],
      tabs: [['プリンシパル別に表示', true], ['ロール別に表示', false]],
      body: '<div class="gc-sub">プロジェクトに付けたロール（データセット・シークレットに付けたロールは、それぞれのリソースの権限に表示）</div>' + GCP.table(['種類', 'プリンシパル', '名前', 'ロール'], rows, { id: 'gcIam', rowId: (r, i) => ids[i] }),
    });
  }
  function secretPage() {
    const b = bindings();
    const rows = b.list.filter((x) => x.at === 'secret:mysql-etl-password').map((x) => [...member(b, x.who), ROLE_NAME[x.role] || x.role]);
    GCP.page({
      product: { icon: SM_ICON, name: 'Secret Manager' },
      nav: [['シークレット', true, 'list'], ['パラメータ', false]],
      back: true, title: 'シークレットの詳細',
      actions: ['<span class="gc-chip">mysql-etl-password</span>', GCP.btn('新しいバージョン', { icon: 'add' }), GCP.btn('削除', { icon: 'del' })],
      tabs: [['概要', false], ['バージョン', false], ['権限', true], ['ログ', false]],
      body: '<div class="gc-sub">このシークレットに直接付けたアクセス権（値は表示しない）</div>' + GCP.table(['種類', 'プリンシパル', '名前', 'ロール'], rows, { id: 'gcSecIam' }),
    });
  }

  /* ================================================================ scenes */
  const SCENES = [];
  const scene = (name, fn) => SCENES.push({ name, fn });
  scene('intro', K.introScene);

  /* 1 — the rules */
  scene('design', async () => {
    Caption.step(1);
    Caption.set('自主開発：みほん生活館（架空の生活雑貨チェーン）のデータ基盤の、権限と個人情報の設定');
    await hoverLine('- 権限：`iam/bindings.yaml`', { ax: 0.4, hold: 1500 });
    await hoverLine('- 秘密の値：Secret Manager', { ax: 0.4, hold: 1500 });
    await hoverLine('- 個人情報：列にポリシータグ', { ax: 0.4, hold: 1500 });
    await Code.openFile('docs/access-design.md', { top: 0 });
    Caption.set('決まり 1：サービスアカウントには、仕事に要るロールだけを要る場所にだけ。管理者ロールは付けない');
    await hoverLine('1. **最小権限**', { ax: 0.5, hold: 1800 });
    Caption.set('決まり 2：パスワードやトークンはコードにも git にも置かない（Secret Manager）');
    await hoverLine('2. **秘密の値は Secret Manager**', { ax: 0.5, hold: 1600 });
    Caption.set('決まり 3・4：個人情報は列ごとに制限し、分析用の share には本人を特定できる値を置かない');
    await hoverLine('3. **個人情報は列で守る**', { ax: 0.5, hold: 1500 });
    await hoverLine('4. **分析用（share）には本人を特定できる値を置かない**', { ax: 0.5, hold: 1700 });
    Caption.set('誰が何をするか：取り込み・変換・ダッシュボードはサービスアカウント、分析と問い合わせ対応はグループ');
    await hoverLine('| etl-runner（サービスアカウント） |', { ax: 0.5, hold: 1500 });
    await hoverLine('| analysts（グループ） |', { ax: 0.5, hold: 1400 });
    await Code.openFile(BIND, { top: 0 });
    Caption.set('権限は YAML に「誰に・どこで・どのロールを」。tools/apply_iam.py が gcloud と bq のコマンドにする');
    await hoverLine('etl-runner: serviceAccount:', { ax: 0.4, hold: 1500 });
    Caption.set('取り込みのサービスアカウントには、前に Access Denied が出たときに付けた BigQuery 管理者が残っている');
    await hoverLine('role: roles/bigquery.admin', { ax: 0.5, hold: 2200 });
  });

  /* 2 — least privilege (mistake 1: bigquery.admin) */
  scene('least', async () => {
    Caption.step(2);
    skip('7:06');
    await Keycap.show(['Ctrl', '@'], 600);
    await Code.panel(true, { tall: true });
    TT.init('powershell');
    Caption.set('権限のシミュレーター（iam/roles.json のロールの権限で判定）で、取り込みのジョブに何ができるかを見る');
    await S.cmd(SIM('etl-runner', 'bigquery.datasets.delete', 'dataset:raw_ec'), 'sim1');
    skip('7:07');
    await S.cmd(SIM('etl-runner', 'bigquery.tables.delete', 'table:share.members'), 'sim2');
    Caption.issue('管理者ロール', 'データセットも分析用の share.members も削除できてしまう（取り込みには要らない権限）');
    Issue.show(termRows(/→ 許可|roles\/bigquery\.admin/, 1000, 6), 'どちらも許可');
    await wait(3600);
    Issue.hide();
    skip('7:08');
    caret();
    await S.cmd('python tools/check_access.py', 'chk1');
    Caption.issue('管理者ロール', '決まりの確認（CI でも実行）も NG：サービスアカウントに管理者ロール');
    Issue.show(termRows(/^NG|etl-runner：roles/, 1100, 6), '問題 1 件');
    await wait(3200);
    Issue.hide();
    await Code.panel(false);
    await Code.openFile('docs/access-design.md');
    Caption.set('前の Access Denied の原因：データの編集（dataEditor）には、ジョブの実行の権限が含まれない');
    await hoverLine('BigQuery のデータの編集（dataEditor）にはジョブの実行', { ax: 0.5, hold: 2200 });
    await Code.openFile('iam/roles.json', { top: 0 });
    Caption.set('読み込みもクエリも「ジョブ」：bigquery.jobs.create は jobUser にある。管理者は全部（bigquery.*）');
    await hoverLine('"roles/bigquery.admin": ["bigquery.*"]', { ax: 0.4, hold: 1500 });
    await hoverLine('"roles/bigquery.jobUser"', { ax: 0.4, hold: 1700 });
    await hoverLine('"roles/bigquery.dataEditor"', { ax: 0.4, hold: 1500 });
    await Code.openFile(BIND);
    Caption.set('管理者をやめ、プロジェクトに jobUser・書き込むデータセット（raw_ec・raw_pos・ops）にだけ dataEditor');
    await retype('role: roles/bigquery.admin', 'role: roles/bigquery.admin', F.typed.adminOk, { kps: 17 });
    await Code.save();
    check(BIND, F.want[BIND][0], 'bind1');
    Code.mark(BIND, 'M');
    await Code.panel(true, { tall: true });
    skip('7:14');
    caret();
    await S.cmd(SIM('etl-runner', 'bigquery.jobs.create', 'project'), 'sim3');
    await S.cmd(SIM('etl-runner', 'bigquery.datasets.delete', 'dataset:raw_ec'), 'sim4');
    Caption.fixed('ジョブの実行は jobUser で許可。データセットの削除は拒否');
    Issue.ok(termRows(/→ (許可|拒否)/, 1000, 8), '要る権限だけ');
    await readHold(2600);
    Issue.hide();
    skip('7:15');
    await S.cmd('python tools/check_access.py', 'chk2');
    Caption.fixed('決まりの確認も問題なし');
    Issue.ok(termRows(/問題なし/, 600, 3), '問題なし');
    await readHold(1800);
    Issue.hide();
  });

  /* 3 — the password (mistake 2: in the code) */
  scene('secret', async () => {
    Caption.step(3);
    skip('7:20');
    await Code.panel(false);
    await Code.openFile(CONFIG, { top: 0 });
    Caption.set('基幹（MySQL）の接続設定。読み取り専用ユーザーのパスワードを、とりあえず直接書いていた');
    await hoverLine('MYSQL_PASSWORD = "', { ax: 0.4, hold: 2000 });
    await Code.openFile('.pre-commit-config.yaml', { top: 0 });
    Caption.set('このリポジトリは、コミットの前に detect-secrets が秘密の値を探す（pre-commit のフック）');
    await hoverLine('entry: detect-secrets-hook', { ax: 0.4, hold: 1800 });
    await Code.panel(true, { tall: true });
    skip('7:23');
    await commit(MSG1, 'commit1');
    await termScroll(/Secret Type/);
    Caption.issue('パスワード', 'コミットが止まった：etl\\config.py の 10 行目に秘密の値（Secret Keyword）');
    Issue.show(termRows(/Failed|Secret Type|Location:/, 900, 20), 'コミットされていない');
    await wait(3800);
    Issue.hide();
    Caption.set('git には入っていない。値は Secret Manager に置き、コードにはシークレットの名前だけを書く');
    await readHold(2200);
    await Code.panel(false);
    skip('7:25');
    await newFile(SECRETS, F.typed.secrets, { indent: '    ', kps: 17 });
    check(SECRETS, F.want[SECRETS], 'secrets');
    Caption.set('ローカルでは .env の SECRET_MYSQL_ETL_PASSWORD を使い、本番は Cloud Run のサービスアカウントで読む');
    await hoverLine('local = os.environ.get("SECRET_"', { ax: 0.4, hold: 1700 });
    await hoverLine('client.access_secret_version', { ax: 0.4, hold: 1500 });
    await Code.openFile(CONFIG);
    await typeAfter('from dotenv import load_dotenv', F.typed.imp, { kps: 18 });
    await retype('MYSQL_PASSWORD = "', 'MYSQL_PASSWORD = "', F.typed.pw, { kps: 17 });
    await Code.save();
    check(CONFIG, F.want[CONFIG], 'config');
    await Code.openFile(ENVX, { top: 0 });
    await typeAfter('MYSQL_HOST=127.0.0.1', F.typed.envx, { kps: 16 });
    await Code.save();
    check(ENVX, F.want[ENVX], 'envx');
    Code.mark(ENVX, 'M');
    skip('7:28');
    Caption.set('手元の .env（.gitignore で除外）には、開発用の値だけを書く');
    await Code.newFile('.env');
    await Code.type(S.code(F.typed.env), { kps: 16 });
    await Code.save();
    delete Code.status['.env'];
    Code.renderTree();
    Code.gitBadge();
    await Code.openFile(BIND);
    Caption.set('取り込みのサービスアカウントが読めるのは、このシークレットだけ（secretAccessor）');
    await typeAfter('at: "dataset:ops" }', F.typed.secretBind, { kps: 17 });
    await Code.save();
    check(BIND, F.want[BIND][1], 'bind2');
    Caption.set('detect-secrets は「secret:」の後ろを値と見なすので、名前だけの行には allowlist の印を付けておく');
    await hoverLine('pragma: allowlist secret', { ax: 0.7, hold: 2000 });
    await Code.panel(true, { tall: true });
    skip('7:31');
    caret();
    await S.cmd(CFG_Q, 'cfg1');
    Caption.fixed('パスワードは .env から読めた（画面には * だけ）');
    Issue.ok(termRows(/etl_reader \*+/, 700, 3), '.env から');
    await readHold(2000);
    Issue.hide();
    skip('7:32');
    await commit(MSG2, 'commit2');
    Caption.fixed('detect-secrets を通ってコミットできた');
    Issue.ok(termRows(/Passed|\[main /, 1100, 10), 'Passed');
    await readHold(2400);
    Issue.hide();
    Code.clearStatus();
    skip('7:33');
    await S.cmd('git status --short --ignored', 'status1');
    Caption.set('.env はコミットされない（!! = .gitignore で無視）');
    Issue.ok(termRows(/!! \.env$/, 500, 4), '.env は無視');
    await readHold(2000);
    Issue.hide();
  });

  /* 4 — the personal data's columns and share (mistake 3: the e-mail address's hash) */
  scene('pii', async () => {
    Caption.step(4);
    skip('7:38');
    await Code.panel(false);
    await Code.openFile('schemas/raw_ec.members.json', { top: 0 });
    Caption.set('EC の会員：カナ氏名・メールアドレス・電話番号にポリシータグ（BigQuery の列レベルのアクセス制御）');
    await hoverLine('{"name": "email"', { ax: 0.6, hold: 1800 });
    await Code.openFile('policy/taxonomy.yaml', { top: 0 });
    Caption.set('タグの分類「個人情報（高）」を読めるのは、問い合わせ対応（pii-readers）と変換のパイプラインだけ');
    await hoverLine('display: 個人情報（高）', { ax: 0.4, hold: 1700 });
    await Code.panel(true, { tall: true });
    skip('7:40');
    caret();
    Caption.set('架空の会員とメルマガの配信リストを作り、ローカルの検証環境に読み込む');
    await S.cmd('python devtools/make_seed.py', 'seed1');
    addDir('seed', 'sql');
    Code.addFile('seed/members.csv', F.typed.seedMembers);
    Code.addFile('seed/newsletter.csv', F.typed.seedNews);
    skip('7:41');
    await S.cmd('python build.py', 'build1', { gap: 40 });
    skip('7:43');
    await S.cmd(SIM('analysts', 'bigquery.tables.getData', 'table:raw_ec.members'), 'sim5');
    Caption.set('分析の人（analysts）は会員のテーブルを読めるが、ポリシータグの 3 列は読めない');
    Issue.ok(termRows(/ただし列/, 1100, 4), '個人情報の列は読めない');
    await readHold(2600);
    Issue.hide();
    await S.cmd(SIM('pii-readers', 'bigquery.tables.getData', 'table:raw_ec.members'), 'sim6');
    Caption.set('問い合わせ対応（pii-readers）は、タグの列も読める');
    await readHold(2000);
    await Code.panel(false);
    await Code.openFile(SHARE, { top: 0 });
    Caption.set('分析用の share.members：個人情報の列は出さず、会員の鍵にメールアドレスの SHA-256 を入れていた');
    await hoverLine('TO_HEX(SHA256(LOWER(m.email))) AS email_hash', { ax: 0.5, hold: 2200 });
    await Code.panel(true, { tall: true });
    skip('7:44');
    caret();
    await S.cmd(SHARE_Q, 'q0');
    await readHold(1600);
    await Code.panel(false);
    await Code.openFile('tests/test_reidentification.py', { top: 0 });
    Caption.set('テスト：分析の人が持つ配信リストのアドレス（とそのハッシュ）と、share のどの列も結び付かないこと');
    await hoverLine('known |= {hashlib.new(algo', { ax: 0.5, hold: 2000 });
    await hoverLine('assert not linked', { ax: 0.4, hold: 1400 });
    await Code.panel(true, { tall: true });
    skip('7:45');
    caret();
    await S.cmd('pytest tests/test_reidentification.py', 't1');
    await termScroll(/^E\s+AssertionError/);
    Caption.issue('再識別', '配信リスト 3,000 件のうち 2,400 件が、email_hash で share.members の行に結び付いた');
    Issue.show(termRows(/^E\s+(AssertionError|assert not)/, 1300, 30), '2,400 行');
    await wait(3800);
    Issue.hide();
    Caption.issue('再識別', '同じアドレスを同じ方法でハッシュすれば一致する：ハッシュでは本人を隠せない');
    await readHold(3000);
    await Code.panel(false);
    skip('7:48');
    Caption.set('会員ごとの乱数のトークンを pii（個人情報を扱う人とパイプラインだけ）に作り、share はそれを鍵にする');
    addDir('sql/pii', 'sql/share');
    await newFile(TOKENS, F.typed.tokens, { kps: 17 });
    check(TOKENS, F.want[TOKENS], 'tokens');
    await Code.openFile(SHARE);
    await retype('TO_HEX(SHA256(LOWER(m.email))) AS email_hash', 'AS email_hash', F.typed.key, { kps: 17 });
    await retype('FROM `mihon-dwh-dev.raw_ec.members` AS m;', 'AS m;', F.typed.join, { kps: 18 });
    await Code.save();
    check(SHARE, F.want[SHARE], 'share');
    Code.mark(SHARE, 'M');
    await Code.openFile(BUILD, { top: 0 });
    Caption.set('作る順番に pii のトークンを足す（share より先）');
    await retype('STEPS = [', 'STEPS = [', F.typed.steps, { kps: 20 });
    await Code.save();
    check(BUILD, F.want[BUILD], 'build');
    Code.mark(BUILD, 'M');
    await Code.panel(true, { tall: true });
    skip('7:53');
    caret();
    await S.cmd('python build.py', 'build2', { gap: 40 });
    skip('7:54');
    await S.cmd('pytest tests/test_reidentification.py', 't2');
    Caption.fixed('合格：配信リストのどのアドレスとも結び付かない');
    Issue.ok(termRows(/1 passed/, 900, 3), '1 件合格');
    await readHold(2200);
    Issue.hide();
    caret();
    await S.cmd(SHARE_Q, 'q1');
    Caption.fixed('鍵は乱数のトークン。分析ではこれで会員ごとに数えられ、本人には戻せない');
    Issue.ok(termRows(/^\| [0-9a-f]{8}-/, 700, 10), 'member_key');
    await readHold(2600);
    Issue.hide();
  });

  /* 5 — all checks, the commands, the console */
  scene('verify', async () => {
    Caption.step(5);
    skip('8:00');
    caret();
    Caption.set('全部のテストと決まりの確認');
    await S.cmd('pytest', 't3', { gap: 30 });
    Issue.ok(termRows(/3 passed/, 900, 3), '3 件合格');
    await readHold(1600);
    Issue.hide();
    skip('8:01');
    await S.cmd('python tools/check_access.py', 'chk3');
    await readHold(1200);
    caret();
    Caption.set('YAML から適用するコマンドを書き出す：プロジェクトは gcloud、データセットは BigQuery の GRANT');
    await S.cmd('python tools/apply_iam.py', 'apply1', { gap: 30 });
    Issue.ok(termRows(/etl-runner@/, 1500, 22), '取り込みのサービスアカウント');
    await readHold(3000);
    Issue.hide();
    skip('8:02');
    await commit(MSG3, 'commit3');
    Caption.fixed('コミットできた（detect-secrets も Passed）');
    await readHold(1600);
    Code.clearStatus();

    skip('8:04');
    Caption.set('適用したあとの Google Cloud のコンソール（画面は再現。中身はリポジトリの設定とローカルの実行結果）');
    await Win.switchTo('browser');
    const IAM_URL = 'console.cloud.google.com/iam-admin/iam?project=mihon-dwh-dev';
    await Browser.typeUrl(IAM_URL);
    await Con.go('IAM – IAM と管理 – mihon-dwh-dev – Google Cloud コンソール', IAM_URL, iamPage, { ms: 900 });
    Caption.fixed('プロジェクトでは、取り込みのサービスアカウントは BigQuery ジョブユーザーだけ');
    Issue.ok(Con.rect('#gcIam tr[data-row="etl-runner"]'), '管理者ではない');
    await readHold(3000);
    Issue.hide();
    const SM_URL = 'console.cloud.google.com/security/secret-manager/secret/mysql-etl-password/permissions?project=mihon-dwh-dev';
    await Browser.typeUrl(SM_URL);
    await Con.go('mysql-etl-password – Secret Manager – mihon-dwh-dev – Google Cloud コンソール', SM_URL, secretPage, { ms: 800 });
    Caption.fixed('基幹のパスワードを読めるのは、取り込みのサービスアカウントだけ');
    Issue.ok(Con.rect('#gcSecIam tbody tr'), 'シークレット アクセサー');
    await readHold(2800);
    Issue.hide();

    const BQ_URL = 'console.cloud.google.com/bigquery?project=mihon-dwh-dev';
    await Browser.typeUrl(BQ_URL);
    await Con.go('BigQuery Studio – BigQuery – mihon-dwh-dev – Google Cloud コンソール', BQ_URL, () => BQ.open({ tree: tree() }), { ms: 900 });
    await Con.click(BQ.node('raw_ec').querySelector('.tw'));
    BQ.tree(tree({ raw_ec: 1 }));
    await wait(300);
    await Con.click(BQ.node('raw_ec.members'));
    BQ.tree(tree({ raw_ec: 1 }, 'raw_ec.members'));
    BQ.table('members', tablePage('raw_ec.members', 'スキーマ', '07:41:12'));
    Browser.setTitle(Con.TAB, 'members – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.fixed('raw_ec.members のスキーマ：カナ氏名・メールアドレス・電話番号にポリシータグ「個人情報（高）」');
    Issue.ok(Con.rect(() => ['name_kana', 'phone'].map((f) => Con.el(`.sch tr[data-f="${f}"]`))), 'ポリシータグ');
    await readHold(3200);
    Issue.hide();
    await Con.click(BQ.node('share').querySelector('.tw'));
    BQ.tree(tree({ raw_ec: 1, share: 1 }, 'raw_ec.members'));
    await wait(300);
    await Con.click(BQ.node('share.members'));
    BQ.tree(tree({ raw_ec: 1, share: 1 }, 'share.members'));
    BQ.table('share_members', tablePage('share.members', 'プレビュー', '07:53:40'));
    Browser.setTitle(Con.TAB, 'members – BigQuery – mihon-dwh-dev – Google Cloud コンソール');
    Caption.set(`分析用の share.members（${fmt(T('share.members').rows)} 行）：鍵は乱数のトークン、年代と都道府県と登録日だけ`);
    await wait(3800);
    Caption.set('要る権限だけ・秘密の値は Secret Manager・個人情報は列で制限、分析用には本人に戻せる値を置かない');
    await wait(6000);
    Caption.hide();
  });

  /* ============================================================ setup */
  K.run({
    scenes: SCENES,
    warm: false,
    fontText: JSON.stringify(JA) + F.typed.seedMembers + F.typed.seedNews,
    async prepare() {
      Term.keep = 220;
      Term.prompt = VENV;
      Code.init(F.files, F.tree);
      for (const p of Object.keys(Code.files)) if (p.endsWith('.py')) Code.files[p].indent = '    ';
      Code.show('README.md', { top: 0 });
      Code.status = { 'etl/__init__.py': 'U', 'etl/config.py': 'U' };
      Code.renderTree();
      Code.gitBadge();
      Term.render('<span class="caret"></span>');
      Con.setup();
      D.Win.open('code', 'max');
      K.hydrate();
    },
  });
  window.__JA = JA;
})();
