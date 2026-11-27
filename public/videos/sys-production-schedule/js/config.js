/*
 * 金属加工工場の生産計画システム（自主開発・データは架空）— 設備の負荷・段取り・納期回答
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-production-schedule/project/ (.NET 10: ASP.NET Core + Blazor Server + EF Core
 * SQLite, xUnit), run at each stage of the video by tools/snapshots/sys-production-schedule/capture.js — its screens
 * (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-production-schedule',
  title: '金属加工工場の生産計画システムの開発（設備の負荷・段取り・納期回答） デモ',
  start: '2026-11-06T07:00',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '稼働カレンダー', '段取りと割り付け', '設備の負荷と遅れ', '納期回答', '動作確認'],
  intro: {
    kicker: '自主開発 — 金属加工工場の生産計画',
    brand: 'FACTORY PLAN DEMO',
    sub: 'ASP.NET Core × Blazor × EF Core — 設備の負荷・段取り・納期回答',
    url: '注文を工程の順に、稼働カレンダーと段取りを守って設備へ前詰めで割り付け、遅れと負荷を見て、ほかの注文を遅らせない納期を回答する',
    steps: ['品目・工程・設備・カレンダーと EF Core（SQLite）', '稼働時間で進める（休憩・終業・休日）', '直前の品目で決まる段取り・前詰めの割り付け', 'ガントチャート・設備の負荷・納期遅れ', '納期回答（計画と同じ規則で、ほかを遅らせない日）', 'xUnit と画面で確かめる'],
  },
  project: { name: 'seisan-plan', path: 'C:\\dev\\seisan-plan' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    plan: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apPlan" title="localhost:4730"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4730',
    css: '',
  },
};
