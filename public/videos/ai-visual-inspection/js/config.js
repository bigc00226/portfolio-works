/*
 * 外観検査ステーション — 製造ラインの外観検査（アルミキャップの上面）を、良品の画像だけで学習する異常検知で行う
 * （自主開発。工場・ライン・製品・画像はすべて架空：画像はスクリプトが canvas で描いたもの）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'ai-visual-inspection',
  title: '製造ラインの外観検査（画像の異常検知）の開発',
  start: '2026-11-12T16:00',
  open: 'code', active: 'code',
  steps: ['要件とサンプル画像', '画像の特徴（DINOv2）', '良品の記憶と異常度', '評価：向き', '評価：印字かすれ', '検査ステーション', 'テスト・コミット'],
  intro: {
    kicker: 'AI・画像認識の開発（自主開発）',
    brand: '外観検査ステーション',
    sub: 'アルミキャップの上面をカメラで撮り、良品の画像だけで学習した AI が、キズ・欠け・印字かすれ・異物を NG にする',
    url: 'DINOv2-small（transformers.js・WebAssembly）でマスごとの特徴／PatchCore の考え方（良品の記憶といちばん近いマスまでの距離）／ヒートマップ — 製品の画像はすべて架空です',
    steps: ['要件・架空のサンプル画像（学習用の良品・検証用・テスト用・ラインのカメラ）', '画像の特徴：16×16 マス × 384 次元をブラウザーの中で', '良品の記憶（間引き）と異常度・単体テスト', '評価：向きのばらばらな良品が NG に → 位置合わせ', '評価：印字かすれが良品並み → 同じ位置のマスとだけ比べる', '検査ステーション：ラインの照明で良品が NG に → ラインの良品も記憶に', 'テストとコミット'],
  },
  project: { name: 'cap-inspection', path: 'C:\\dev\\cap-inspection' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { app: '<iframe id="inspFrame" title="外観検査ステーション"></iframe>' },
};
