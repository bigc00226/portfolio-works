/*
 * いちごの等級判定 AI（自主開発・画像は合成）— 画像分類の学習・Grad-CAM・現場の端末での推論
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-produce-grading/project/ (Python 3.12, PyTorch 2.6 CPU, torchvision, ONNX
 * Runtime, FastAPI), run at each stage of the video by tools/snapshots/ai-produce-grading/capture.js — every command's
 * output (js/runs.js), the pictures the project wrote (assets/*.webp) and the line page (js/site-snapshot.js) come from
 * those runs.
 */
window.VIDEO = {
  id: 'ai-produce-grading',
  title: 'いちごの等級判定 AI の開発（画像分類の学習・Grad-CAM・現場の端末での推論） デモ',
  start: '2026-11-04T21:00',
  open: 'code', active: 'code',
  steps: ['企画と合成画像', '転移学習', '検証のリーク', '色の水増し', '規格外の見逃し', 'Grad-CAM と ONNX', '選果ラインの画面'],
  intro: {
    kicker: '自主開発 — いちごの等級判定 AI',
    brand: 'ICHIGO GRADING DEMO',
    sub: 'Python × PyTorch × ONNX Runtime — 画像分類の転移学習・Grad-CAM・選果場の PC での推論',
    url: '選果ラインのカメラ画像から 秀・優・良・規格外 を判定する（いちごの画像はすべてコードで描いた合成画像）',
    steps: ['合成画像（形・着色・種・傷み・かび、1 果 4 方向）', 'ResNet18（ImageNet の重み）の転移学習を CPU で', '検証のリーク：同じ果実の画像が学習と検証の両方に', '色の水増し：色相を変えると着色の基準が消える', '規格外の見逃し：等級ごとの重み', 'Grad-CAM で判定の根拠・ONNX Runtime で 1 枚 15 ms（PyTorch は 93 ms）', '選果ラインの画面（FastAPI ＋ ONNX Runtime）'],
  },
  project: { name: 'ichigo-grading', path: 'C:\\dev\\ichigo-grading' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4810"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4810',
    css: '',
  },
};
