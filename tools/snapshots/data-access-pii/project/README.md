# mihon-platform

みほん生活館（架空の生活雑貨チェーン）のデータ基盤の **権限と個人情報** の設定。自主開発・データはすべて架空。

- 権限：`iam/bindings.yaml`（誰に・どこで・どのロールを）→ `tools/apply_iam.py` が gcloud / bq のコマンドにする
- 秘密の値：Secret Manager（コードと git に置かない。コミットの前に detect-secrets で確かめる）
- 個人情報：列にポリシータグ（`schemas/`・`policy/`）。分析用の `share` には本人を特定できる値を置かない
- プロジェクト：`mihon-dwh-dev`（開発）・リージョン：`asia-northeast1`（東京）

```
python tools/check_access.py                         # 決まりを確かめる（CI でも）
python tools/iam_sim.py etl-runner bigquery.datasets.delete dataset:raw_ec
python devtools/make_seed.py; python build.py        # ローカルの検証環境（tools/bq_local.py）
pytest
```
