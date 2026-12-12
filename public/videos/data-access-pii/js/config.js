/*
 * 最小権限のサービスアカウントと個人情報の列の制限（自主開発・データは架空）— IAM・Secret Manager・ポリシータグ
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-access-pii/project/) and every command's output (js/runs.js), run at each stage
 * by tools/snapshots/data-access-pii/capture.js — the permission simulator and the access checker (Python), detect-secrets
 * through pre-commit in a real git repository, BigQuery's SQL checked locally by tools/bq_local.py (sqlglot → DuckDB).
 * The Google Cloud console is a reconstruction (shared/gcp/); what it shows comes from the repository and those runs.
 */
window.VIDEO = {
  id: 'data-access-pii',
  title: '最小権限のサービスアカウントと個人情報の列の制限（IAM・Secret Manager・ポリシータグ） デモ',
  start: '2026-11-07T07:00',
  open: 'code', active: 'code',
  steps: ['要件と権限の設計', '最小権限のサービスアカウント', '秘密の値は Secret Manager に', '個人情報の列と分析用の鍵', '動作確認'],
  intro: {
    kicker: '自主開発 — データ基盤の権限と個人情報',
    brand: 'MIHON PLATFORM DEMO',
    sub: 'Google Cloud の IAM・Secret Manager・BigQuery のポリシータグ',
    url: '取り込みのサービスアカウントを最小権限にし、パスワードを Secret Manager へ移し、個人情報の列をポリシータグで守って分析用のテーブルから本人を特定できないようにする',
    steps: ['誰に・どこで・どのロールを（YAML）', '管理者ロール → jobUser と dataEditor', 'コミット前の detect-secrets', 'パスワードは Secret Manager から', '個人情報の列にポリシータグ', '配信リストと突き合わせられない鍵'],
  },
  project: { name: 'mihon-platform', path: 'C:\\dev\\mihon-platform' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
