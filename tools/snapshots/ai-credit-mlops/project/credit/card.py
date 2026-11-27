"""モデルカード：学習のたびに作り、モデルと一緒に MLflow に残す"""
from . import features, metrics


def render(kind, until, train, test, m):
    return f"""# モデルカード：credit-scoring（{kind}）

- 目的：EC の後払いの申込の一次審査。未払い（支払期限から 30 日たっても支払いがない）の確率 PD を出す
- 使い方：PD < {metrics.THRESHOLD} は承認、それ以外は保留（担当者が確認）。このモデルだけで否決はしない
- 学習データ：{train.applied_at.min():%Y-%m-%d}〜{train.applied_at.max():%Y-%m-%d} の申込 {len(train):,} 件（合成データ）
- テスト：{test.applied_at.min():%Y-%m-%d}〜{test.applied_at.max():%Y-%m-%d} の申込 {len(test):,} 件（学習より後の期間）
- 特徴量：{", ".join(features.FEATURES)}

## テストの指標
| 指標 | 値 |
| --- | --- |
| AUC | {m["auc"]:.3f} |
| KS | {m["ks"]:.3f} |
| 承認率 | {m["approval_rate"]:.1%} |
| 承認した中の未払い率 | {m["bad_rate_approved"]:.2%} |
| 全体の未払い率 | {m["bad_rate"]:.2%} |

## 監視
- 本番の申込の年齢・年収・注文金額・スコアを、学習データ（monitoring/reference.csv）と PSI で比べる
- PSI 0.1〜0.25 は注意、0.25 以上で再学習のトリガー（{until} より後の結果がそろってから）

## 限界
- データは合成。年収は申込者の自己申告
- 学習期間に少ない客層（新しい加盟店のキャンペーンなど）では、精度が下がるおそれがある
- 年齢を使っている：判定の理由の説明と、年齢による差の確認が必要
"""
