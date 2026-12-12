"""設定：接続先は環境変数（本番の Cloud Run ジョブではパスワードを Secret Manager から）。ローカルは .env"""
import os

from dotenv import load_dotenv

load_dotenv()

FM_HOST = os.environ.get("FM_HOST", "http://127.0.0.1:4794")  # 本番は社内の FileMaker Server（https）
FM_DATABASE = os.environ.get("FM_DATABASE", "mihon_houjin")
FM_USER = os.environ.get("FM_USER", "api_sync")  # Data API だけを許可したアカウント（読み取り専用の権限セット）
FM_PASSWORD = os.environ.get("FM_PASSWORD", "")
PAGE_SIZE = 500  # 1 回に取るレコード数（_limit）

DATASET = "filemaker_raw"

# FileMaker のレイアウト → BigQuery のテーブル（FileMaker のフィールド名 → 列名）
CUSTOMERS = ("取引先_API", "customers", {"取引先ID": "customer_id", "会社名": "company", "業種": "industry", "都道府県": "prefecture"})
QUOTES = ("見積_API", "quotes", {"見積番号": "quote_id", "取引先ID": "customer_id", "見積日": "quote_date", "有効期限": "valid_until",
                                 "担当者": "sales_rep", "状態": "status", "合計金額": "total"})
LINES = ("明細_API", "quote_lines", {"明細ID": "line_id", "見積番号": "quote_id", "行番号": "line_no", "商品コード": "product_code",
                                     "商品名": "product_name", "数量": "qty", "単価": "unit_price", "金額": "amount"})
DATE_COLUMNS = {"quote_date", "valid_until"}
