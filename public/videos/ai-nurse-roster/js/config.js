/*
 * 病棟の勤務表の自動作成（自主開発・病棟と看護師は架空、データは合成）— 数理最適化（OR-Tools CP-SAT）・夜勤の制約・希望休
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-nurse-roster/project/ (Python 3.12, OR-Tools 9.9 CP-SAT, FastAPI), run at each
 * stage of the video by tools/snapshots/ai-nurse-roster/capture.js — every command's output (js/runs.js) and the roster
 * page's screens (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-nurse-roster',
  title: '病棟の勤務表の自動作成の開発（数理最適化・夜勤の制約・希望休） デモ',
  start: '2026-11-09T07:30',
  open: 'code', active: 'code',
  steps: ['企画とデータ', 'モデルと制約', '月またぎの検証', '希望休と公平さ', '勤務表の画面', '解けないとき'],
  intro: {
    kicker: '自主開発 — 病棟の勤務表の自動作成',
    brand: 'ROSTER DEMO',
    sub: 'Python × OR-Tools（CP-SAT）— 看護師 30 人 × 31 日の勤務表を数理最適化で',
    url: '夜勤 → 明け → 休み・リーダー・連続勤務・希望休・公平さ（病棟と看護師は架空、データは合成）',
    steps: ['ルールと合成データ（看護師・希望休・先月の勤務）', 'CP-SAT のモデル：変数とハード制約', '別のコードで検証：月またぎの明けと連続勤務', '希望休と公平さの目的関数', '勤務表の画面（FastAPI）', '解けないときの理由（assumptions）'],
  },
  project: { name: 'nurse-roster', path: 'C:\\dev\\nurse-roster' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4840"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4840',
    css: '',
  },
};
