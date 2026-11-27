/*
 * 後払い審査モデルの運用基盤（自主開発・架空の申込者と加盟店・データは合成）— MLflow・ドリフト監視・段階的な切り替え
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-credit-mlops/project/ (Python 3.12, MLflow 3.18, scikit-learn, pandas,
 * FastAPI), run at each stage of the video by tools/snapshots/ai-credit-mlops/capture.js against a real MLflow tracking
 * server — every command's output (js/runs.js) and every screen of MLflow and of the API's dashboard
 * (js/app-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-credit-mlops',
  title: '後払い審査モデルの運用基盤の開発（MLflow・ドリフト監視・段階的な切り替え） デモ',
  start: '2026-11-15T16:40',
  open: 'code', active: 'code',
  steps: ['企画とデータ', '学習と MLflow', '推論 API', 'challenger とシャドー', 'カナリア', 'ドリフトの監視', '再学習とテスト'],
  intro: {
    kicker: '自主開発 — EC の後払いの審査モデル',
    brand: 'credit-mlops',
    sub: 'Python × MLflow × FastAPI × scikit-learn — 記録・別名での切り替え・監視',
    url: '審査モデルを安全に入れ替える：シャドー → カナリア 10% → ドリフトの監視 → 再学習（データは合成）',
    steps: ['合成した申込と支払いの結果', '学習のパイプラインと MLflow（記録・登録・別名）', '推論 API：学習と推論の食い違い', 'challenger とシャドー', 'カナリア 10%（申込者ごとに固定）', 'ドリフトの監視（PSI）', '再学習のトリガーとテスト'],
  },
  project: { name: 'credit-mlops', path: 'C:\\dev\\credit-mlops' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    wp: '<div id="wpPage"></div>',   // MLflow and the API's dashboard (js/app-snapshot.js, shared/wordpress/wp-frame.js)
  },
};
