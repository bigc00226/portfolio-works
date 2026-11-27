# hotel-inventory

旅館みほん（架空）の客室在庫・料金の一元管理 API。予約サイト（架空：みほんトラベル・たびサンプル）と連携する。自主開発・データはすべて架空。

- FastAPI（Webhook の受け口・管理画面は Jinja2 ＋ HTMX）・SQLAlchemy 2・Python 3.12
- DB：PostgreSQL（開発・テストは PGlite を pglite-server で DB サーバーとして起動）・psycopg 3

```
npm run db                                   # 開発用の PostgreSQL（PGlite・4714 番）
python scripts/db.py reset                   # テーブルと開発用データ
uvicorn app.main:app --port 4713             # API と管理画面 http://localhost:4713/admin
python -m app.worker                         # outbox のワーカー（在庫を予約サイトへ送る）
python scripts/mock_sites.py                 # 予約サイトの在庫の受け口（開発用のモック・4716 番）
pytest                                       # テスト（メモリ上の PGlite を 4715 番で起動して使う）
```
