"""本番の申込のドリフトの監視：API のログ（直近 7 日）と champion の学習データ（基準）を PSI で比べる

    python -m credit.monitor

PSI が 0.25 以上の列があれば再学習のトリガー：champion と同じ種類のモデルを、結果が確定した新しいデータで
学習し、新しいバージョンを登録する。
別名は付けない（シャドーで確かめてから、人が challenger にする）
"""
import json
from pathlib import Path

import mlflow
import pandas as pd

from . import data, drift, features, registry, train

LOG = Path("logs/requests.jsonl")
REPORT = Path("reports/drift.json")
WARN, ALERT = 0.1, 0.25


def reference(alias="champion"):
    """基準：その別名のモデルの学習データ（学習のときに MLflow に記録した値とスコア）と、モデルの種類"""
    v = registry.version(alias)
    path = mlflow.artifacts.download_artifacts(run_id=v.run_id, artifact_path="monitoring/reference.csv")
    return v.version, mlflow.get_run(v.run_id).data.params["model"], pd.read_csv(path)


def production(days=7):
    df = pd.DataFrame([json.loads(s) for s in LOG.read_text(encoding="utf-8").splitlines()])
    df["applied_at"] = pd.to_datetime(df.applied_at)
    df["score"] = [s["champion"] for s in df.scores]  # スコアは champion のもので比べる
    return df[df.applied_at >= df.applied_at.max().normalize() - pd.Timedelta(days=days - 1)]


def main():
    version, kind, ref = reference()
    cur = production()
    print(f"基準：champion（version {version}）の学習データ {len(ref):,} 件")
    print(f"本番：{cur.applied_at.min():%m/%d}〜{cur.applied_at.max():%m/%d} の申込 {len(cur):,} 件")
    report = {}
    for col in [*features.MONITORED, "score"]:
        r = drift.compare(ref[col], cur[col])
        r["level"] = "大きな変化" if r["psi"] >= ALERT else "注意" if r["psi"] >= WARN else "安定"
        report[col] = r
        print(f"  {features.LABELS[col]}  PSI {r['psi']:.3f}  {r['level']}")
        print("    基準 " + " ".join(f"{x:4.0%}" for x in r["ref"]))
        print("    本番 " + " ".join(f"{x:4.0%}" for x in r["cur"]))
    worst = max(report, key=lambda c: report[c]["psi"])
    out = {"champion": version, "from": f"{cur.applied_at.min():%Y-%m-%d}", "to": f"{cur.applied_at.max():%Y-%m-%d}",
           "n": len(cur), "features": report, "trigger": None}
    if report[worst]["psi"] >= ALERT:
        until = data.labelled_until(cur.applied_at.max() + pd.Timedelta(days=1))
        print(f"再学習のトリガー：{features.LABELS[worst]} の PSI {report[worst]['psi']:.2f} ≥ {ALERT}"
              f"（{until} より前の、結果が確定したデータで学習）")
        v, m = train.run(kind, until, reason=f"drift:{worst}={report[worst]['psi']:.2f}")  # champion と同じ種類で
        out["trigger"] = {"feature": worst, "psi": report[worst]["psi"], "version": int(v), "auc": m["auc"], "until": until}
    else:
        print("再学習のトリガー：なし（どの列も PSI < 0.25）")
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
