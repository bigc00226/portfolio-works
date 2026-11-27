"""学習と API で、同じ申込のスコアが同じになること（学習と推論の食い違いを見つける）"""
import numpy as np

from credit import features, metrics, registry


def test_api_scores_like_training(api, test_rows, checkout):
    client = api("champion")
    _, model = registry.load("champion")
    offline = model.predict_proba(features.frame(test_rows))[:, 1]
    online = np.array([client.post("/score", json=checkout(r)).json()["pd"] for r in test_rows.to_dict("records")])
    gap = np.abs(online - offline).max()
    approve = lambda p: (p < metrics.THRESHOLD).mean()
    assert gap < 1e-5, f"スコアの差 最大 {gap:.3f}（承認率 学習時 {approve(offline):.1%} ／ API {approve(online):.1%}）"
