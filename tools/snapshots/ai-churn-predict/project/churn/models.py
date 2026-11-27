"""モデル：ロジスティック回帰（ベースライン）と HistGradientBoosting"""
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


def make(name):
    if name == "logreg":
        return make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    if name == "hgb":
        return HistGradientBoostingClassifier(
            learning_rate=0.05, max_iter=300, max_leaf_nodes=15, min_samples_leaf=100,
            l2_regularization=1.0, class_weight="balanced", early_stopping=False, random_state=0,
        )
    raise ValueError(f"unknown model: {name}")
