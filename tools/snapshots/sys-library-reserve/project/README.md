# library-reserve

みほん市立図書館（架空）の予約・貸出システム。自主開発・データはすべて架空。

- Django 6.1（職員の業務画面は Django の管理画面、利用者のマイページ）・Python 3.12
- DB：PostgreSQL（開発・テストは PGlite を pglite-server で DB サーバーとして起動）・psycopg 3

```
npm run db                        # 開発用の PostgreSQL（PGlite・4711 番）
python manage.py migrate          # テーブル
python manage.py seed             # 開発用データ（館・休館日・書誌・資料・利用者・貸出・予約）
python manage.py runserver 4710   # http://localhost:4710/admin/（職員）・/mypage/（利用者）
python manage.py daily            # 日次処理（開館前）：取り置きの期限切れ → 次の予約へ・延滞
python manage.py test             # テスト（メモリ上の PGlite を 4712 番で起動して使う）
```

自動返却機（館の端末）は `POST /api/returns`（端末のトークン）で返却を送る。
