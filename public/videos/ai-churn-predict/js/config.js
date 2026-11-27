/*
 * サブスクの解約予測と要因分析（自主開発・データは合成）— 機械学習・SHAP・施策の対象選び
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-churn-predict/project/ (Python 3.12, pandas, scikit-learn, SHAP, FastAPI),
 * run at each stage of the video by tools/snapshots/ai-churn-predict/capture.js — every command's output (js/runs.js)
 * and the dashboard's pages (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-churn-predict',
  title: 'サブスクの解約予測と要因分析の開発（機械学習・SHAP・施策の対象選び） デモ',
  start: '2026-11-03T07:30',
  open: 'code', active: 'code',
  steps: ['企画とデータ', '特徴量', 'ベースラインと評価', '勾配ブースティングとリーク', '確率の校正と施策の対象', 'ダッシュボード'],
  intro: {
    kicker: '自主開発 — サブスクの解約予測',
    brand: 'CHURN DEMO',
    sub: 'Python × scikit-learn × pandas — 解約予測・SHAP・施策の対象選び',
    url: '月初に「30 日以内に解約しそうで、引き止める価値がある会員」を選ぶ（会員とデータは合成）',
    steps: ['合成データ（視聴・問い合わせ・支払い・ページの閲覧）', '特徴量と時系列の分割', 'ロジスティック回帰のベースラインと評価指標', '勾配ブースティング・リークのテスト', '確率の校正と期待値で選ぶ施策の対象', 'SHAP で理由を見るダッシュボード'],
  },
  project: { name: 'churn-predict', path: 'C:\\dev\\churn-predict' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4800"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4800',
    css: '',
  },
};
