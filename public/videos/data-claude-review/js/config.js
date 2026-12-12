/*
 * Claude Code で SQL を書くルールとレビュー（自主開発・データは架空）— MCP・CLAUDE.md・フック・自動チェック
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-claude-review/project/) and every command's output (js/runs.js), run at each
 * stage by tools/snapshots/data-claude-review/capture.js — the MCP server (official MCP Python SDK, called over stdio), the
 * PreToolUse hook (given the same JSON on stdin), the SQL review, BigQuery's SQL checked locally by tools/bq_local.py.
 * Claude Code's screen (its replies and tool calls) is a reconstruction; the results it shows are those runs.
 * The Google Cloud console is a reconstruction (shared/gcp/); the numbers it shows come from those runs.
 */
window.VIDEO = {
  id: 'data-claude-review',
  title: 'Claude Code で SQL を書くルールとレビュー（MCP・CLAUDE.md・フック・自動チェック） デモ',
  start: '2026-11-08T10:45',
  open: 'code', active: 'code',
  steps: ['ルールと仕組み（CLAUDE.md・MCP・フック）', 'MCP サーバーは読み取り専用に', 'Claude Code が書いた SQL をレビュー', '実行前のフックを dry run で', '粒度のルールと書き直し'],
  intro: {
    kicker: '自主開発 — AI と一緒に SQL を書く仕組み',
    brand: 'MIHON ANALYTICS DEMO',
    sub: 'Claude Code・MCP・フック・SQL の自動レビュー',
    url: 'Claude Code に BigQuery の SQL を書かせるときのルール（CLAUDE.md）・読み取り専用の MCP サーバー・実行前のフック・機械のレビューを作り、AI が書いた SQL の誤りを止める',
    steps: ['CLAUDE.md に SQL の書き方', 'MCP サーバーで BigQuery を調べる', '書き込みを止める（読み取り専用）', '実行前に dry run で止めるフック', '粒度・元のテーブルとの突き合わせ', 'ルールを足して Claude が書き直す'],
  },
  project: { name: 'mihon-analytics', path: 'C:\\dev\\mihon-analytics' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
