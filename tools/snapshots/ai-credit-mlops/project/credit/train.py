"""学習のパイプライン：データ → 学習 → テストで評価 → MLflow に記録 → モデルレジストリに登録

    python -m credit.train --model hgb --alias champion
    python -m credit.train --model logreg --alias challenger
"""
import argparse

import mlflow
import mlflow.sklearn
from mlflow.models import infer_signature
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler

from . import card, data, features, metrics, registry

PARAMS = {
    "logreg": {"C": 0.5},
    "hgb": {"learning_rate": 0.05, "max_leaf_nodes": 15, "max_iter": 300, "l2_regularization": 1.0},
}
REQUIREMENTS = ["scikit-learn==1.9.1", "pandas==3.1.1", "numpy==2.5.5"]
# MLflow 3 は sklearn のモデルを skops の形式で保存する。HistGradientBoosting の中の型は、確かめたものだけを信頼する
TRUSTED = ["sklearn.ensemble._hist_gradient_boosting.predictor.TreePredictor",
           "sklearn.utils.validation.check_array", "functools.partial"]


def build(kind):
    if kind == "logreg":
        pre = ColumnTransformer([("num", StandardScaler(), features.NUMERIC),
                                 ("cat", OneHotEncoder(handle_unknown="ignore"), features.CATEGORICAL)])
        return make_pipeline(pre, LogisticRegression(max_iter=1000, **PARAMS[kind]))
    pre = ColumnTransformer([("num", "passthrough", features.NUMERIC),
                             ("cat", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1),
                              features.CATEGORICAL)])
    cats = [False] * len(features.NUMERIC) + [True] * len(features.CATEGORICAL)
    return make_pipeline(pre, HistGradientBoostingClassifier(categorical_features=cats, random_state=0, **PARAMS[kind]))


def run(kind, until=data.UNTIL, alias=None, reason="manual"):
    train, test = data.split(data.load(), until)
    X, Xt = features.frame(train), features.frame(test)
    model = build(kind).fit(X, train.defaulted)
    p = model.predict_proba(Xt)[:, 1]
    m = metrics.evaluate(test.defaulted, p)
    print(f"学習 {train.applied_at.min():%Y-%m-%d}〜{train.applied_at.max():%Y-%m-%d} {len(train):,} 件"
          f" ／ テスト 〜{test.applied_at.max():%Y-%m-%d} {len(test):,} 件（未払い {m['bad_rate']:.1%}）")
    print(f"{kind}：AUC {m['auc']:.3f}  KS {m['ks']:.3f}  承認率 {m['approval_rate']:.1%}"
          f"  承認した中の未払い {m['bad_rate_approved']:.2%}")

    mlflow.set_experiment("credit-scoring")
    with mlflow.start_run(run_name=f"{kind}-{until[:7]}"):
        mlflow.set_tag("reason", reason)
        mlflow.log_params({"model": kind, **PARAMS[kind], "threshold": metrics.THRESHOLD, "until": until,
                           "n_train": len(train), "n_test": len(test)})
        mlflow.log_metrics(m)
        # ドリフト監視の基準：学習データの値とスコア
        ref = X[features.MONITORED].assign(score=model.predict_proba(X)[:, 1])
        mlflow.log_text(ref.to_csv(index=False), "monitoring/reference.csv")
        mlflow.log_text(card.render(kind, until, train, test, m), "model_card.md")
        info = mlflow.sklearn.log_model(model, name="model", registered_model_name=registry.NAME,
                                        signature=infer_signature(Xt, p), input_example=Xt.head(3),
                                        pip_requirements=REQUIREMENTS, skops_trusted_types=TRUSTED)
    v = info.registered_model_version
    if alias:
        registry.set_alias(alias, v)
    print(f"→ {registry.NAME} version {v}" + (f"（別名 {alias}）" if alias else "（別名なし）"))
    return v, m


def main():
    ap = argparse.ArgumentParser(description="学習して MLflow に記録し、モデルレジストリに登録する")
    ap.add_argument("--model", choices=PARAMS, default="logreg")
    ap.add_argument("--until", default=data.UNTIL, help="この日より前の、結果が確定したデータを使う")
    ap.add_argument("--alias", help="登録したバージョンに付ける別名（champion / challenger）")
    a = ap.parse_args()
    run(a.model, a.until, a.alias)


if __name__ == "__main__":
    main()
