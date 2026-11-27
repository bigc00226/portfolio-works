/*
 * 部品トレイの個数カウント AI（自主開発・画像は合成）— 物体検出の学習データ作成・数え間違いの対策
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-parts-counting/project/ (Python 3.12, Ultralytics YOLO, PyTorch 2.6 CPU, OpenCV,
 * FastAPI), run at each stage of the video by tools/snapshots/ai-parts-counting/capture.js — every command's output
 * (js/runs.js), the images VS Code shows (assets/*.webp) and the inspection station (js/site-snapshot.js) come from those
 * runs.
 */
window.VIDEO = {
  id: 'ai-parts-counting',
  title: '部品トレイの個数カウント AI の開発（物体検出の学習データ作成・数え間違いの対策） デモ',
  start: '2026-11-13T07:00',
  open: 'code', active: 'code',
  steps: ['企画と合成データ', 'トレイの位置合わせ', 'YOLO の学習', '小さな部品', '重なった部品', '別のラインの照明', '検品ステーション'],
  intro: {
    kicker: '自主開発 — 部品トレイの個数カウント AI',
    brand: 'TRAY COUNT DEMO',
    sub: 'Python × Ultralytics YOLO × OpenCV — 物体検出の学習データを作り、数え間違いを減らす',
    url: 'トレイのボルト・ナット・ワッシャー・ばねを数え、部品セットの入り数と比べる（トレイの画像はすべてコードで描いた合成画像）',
    steps: ['合成画像と正解の枠（描いた位置から自動で）', 'OpenCV でトレイを真上から見た形に', 'YOLO11n（Ultralytics・AGPL-3.0）を CPU で学習', '小さな部品（ナット・ワッシャー）の見逃し：画像の大きさ', '重なった部品が 1 個に：NMS の重なりのしきい値', '2 番ラインの照明：照明のランダム化', '検品ステーション（FastAPI）でセットの入り数と比べる'],
  },
  project: { name: 'tray-counter', path: 'C:\\dev\\tray-counter' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4811"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4811',
    css: '',
  },
};
