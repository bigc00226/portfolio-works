/*
 * 中古車の買取価格査定 AI（自主開発・架空の車種・データは合成）— 予測区間・単調性の制約・根拠の表示
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-usedcar-price/project/ (Python 3.12, LightGBM, Optuna, pandas, scikit-learn,
 * FastAPI), run at each stage of the video by tools/snapshots/ai-usedcar-price/capture.js — every command's output
 * (js/runs.js) and the appraisal page's states (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-usedcar-price',
  title: '中古車の買取価格査定 AI の開発（予測区間・単調性の制約・根拠の表示） デモ',
  start: '2026-11-10T11:55',
  open: 'code', active: 'code',
  steps: ['企画とデータ', '同じ車と分け方', 'Optuna', '単調性の制約', '予測区間', '査定画面'],
  intro: {
    kicker: '自主開発 — 中古車の買取査定',
    brand: 'SATEI DEMO',
    sub: 'Python × LightGBM × Optuna — 予測区間・単調性の制約・根拠（SHAP）',
    url: '車の情報から査定額と「8 割が入る範囲」を出し、根拠を添える（車種は架空・データは合成）',
    steps: ['合成した取引データ（同じ車が何度も売られる）', '同じ車を学習とテストに分けない', 'Optuna でパラメーター', '走行距離・年式の単調性の制約', '10〜90% の範囲の補正', '査定画面（FastAPI）と根拠'],
  },
  project: { name: 'usedcar-price', path: 'C:\\dev\\usedcar-price' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4801"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4801',
    css: '',
  },
};
