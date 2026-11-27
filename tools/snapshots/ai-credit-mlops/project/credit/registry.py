"""MLflow のモデルレジストリ：別名（champion / challenger）で登録・読み込み

    python -m credit.registry                   別名の一覧
    python -m credit.registry champion 2        version 2 に別名 champion を付ける（昇格）
"""
import os
import sys

import mlflow
import mlflow.sklearn
from mlflow import MlflowClient

NAME = "credit-scoring"
mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", "http://127.0.0.1:4830"))


def set_alias(alias, version):
    MlflowClient().set_registered_model_alias(NAME, alias, str(version))


def version(alias):
    return MlflowClient().get_model_version_by_alias(NAME, alias)


def load(alias):
    """別名で読み込む（API はバージョン番号を持たない）→ (バージョン, モデル)"""
    return version(alias).version, mlflow.sklearn.load_model(f"models:/{NAME}@{alias}")


def versions():
    """登録済みのバージョン（新しい順）：別名・モデルの種類・指標・学習のきっかけ"""
    c = MlflowClient()
    aliases = c.get_registered_model(NAME).aliases  # {別名: バージョン}（search_model_versions には入っていない）
    out = []
    for v in sorted(c.search_model_versions(f"name='{NAME}'"), key=lambda v: -int(v.version)):
        run = c.get_run(v.run_id)
        out.append({"version": int(v.version), "aliases": sorted(a for a, n in aliases.items() if str(n) == v.version),
                    "model": run.data.params.get("model"),
                    "until": run.data.params.get("until"), "auc": run.data.metrics.get("auc"),
                    "ks": run.data.metrics.get("ks"), "reason": run.data.tags.get("reason", "manual")})
    return out


if __name__ == "__main__":
    if len(sys.argv) == 3:
        set_alias(sys.argv[1], sys.argv[2])
    for v in versions():
        print(f"{NAME} version {v['version']}  {v['model']:<7} AUC {v['auc']:.3f}  " + " ".join(f"@{a}" for a in v["aliases"]))
