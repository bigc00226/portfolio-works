/*
 * コールセンターの入電予測と人員計画（自主開発・会社は架空、入電データは合成）— Prophet・アーラン C
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-call-forecast/project/ (Python 3.12, Prophet 1.5, FastAPI), run at each stage
 * of the video by tools/snapshots/ai-call-forecast/capture.js — every command's output (js/runs.js) and the dashboard's
 * screens (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-call-forecast',
  title: 'コールセンターの入電予測と人員計画の開発（時系列予測・アーラン C） デモ',
  start: '2026-11-01T07:30',
  open: 'code', active: 'code',
  steps: ['企画とデータ', '検証と祝日', '1 日の中の形', 'アーラン C', '人員計画の画面'],
  intro: {
    kicker: '自主開発 — コールセンターの入電予測と人員計画',
    brand: 'CALL FORECAST DEMO',
    sub: 'Python × Prophet — 30 分ごとの入電予測とアーラン C の必要人数',
    url: '祝日・月初・キャンペーン・朝の山 → 20 秒以内に 80% に必要な人数とシフト（会社は架空、データは合成）',
    steps: ['2 年分の 30 分ごとの入電（合成）', 'Prophet とローリング・オリジンの検証・祝日', '日の予測を 30 分ごとに分ける：朝の山', 'アーラン C とテスト・離席とシフト', '人員計画の画面（FastAPI）'],
  },
  project: { name: 'call-forecast', path: 'C:\\dev\\call-forecast' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4841"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4841',
    css: '',
  },
};
