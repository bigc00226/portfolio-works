# mihon-fm-sync — FileMaker の見積を BigQuery へ（Data API）

みほん生活館（架空の生活雑貨チェーン）の法人営業は、見積を FileMaker（ファイル `mihon_houjin`）で作っている。
その取引先・見積・見積明細を **FileMaker Data API** で取り出し、BigQuery の `filemaker_raw` に毎時読み込む。

- 取引先 → `customers`、見積 → `quotes`、見積明細（見積の画面のポータル「明細」）→ `quote_lines`
- `quote_lines` は `quote_id` で見積につながる子テーブル（外部キー）
- 取り込みは毎回、全件を入れ替える（FileMaker 側で消した見積も消える）
- 取り込みのあとに確認：FileMaker の件数と BigQuery の行数・外部キー・合計金額（`tools/check_load.py`）

## ファイル
- `fmsync/`：取り込み（`config.py` 設定・`fm_client.py` Data API のクライアント・`transform.py` レコード → 行・`sync.py` 本体）
- `sql/ddl/`：BigQuery のテーブル。`sql/report/`：取り込んだデータを使うクエリ
- `tools/fms_local.py`：**開発用の Data API の代わり**（自作。社内の FileMaker Server は開発の PC から使わない）
- `tools/bq_local.py`：BigQuery の SQL をローカルで確かめる道具（自作。DuckDB）
- `devtools/`：開発用のデータ（すべて架空）・Data API の応答を見る道具

## 使い方（ローカル）
```
uv venv; uv pip install -r requirements-dev.txt; Copy-Item .env.example .env
python devtools/make_fm_data.py                 # 開発用のデータ
python tools/fms_local.py                       # 開発用の Data API（別のターミナル）
python tools/bq_local.py apply sql/ddl/*.sql    # テーブル
python -m fmsync.sync                           # 取り込み
python -m tools.check_load                      # 確認
python -m pytest
```
