# fc-report

「からあげ みほん」（架空のチェーン）の本部と加盟店の売上報告システム。自主開発・データはすべて架空。

- API：NestJS（GraphQL・コードファースト）、DataLoader
- DB：PostgreSQL（開発・テストは PGlite）、行レベルセキュリティでテナントを分ける

```
npm run db          # 開発用の PostgreSQL（PGlite・4751 番）
npm run db:reset    # テーブルと開発用データ
npm run start:dev   # http://localhost:4750 （確認用の画面）、GraphQL は /graphql
npm test            # 単体テスト（ロイヤリティ）
npm run test:e2e    # e2e テスト（Vitest。テスト用の DB はメモリ上の PGlite・4752 番）
```

開発用ユーザーは画面の右上で切り替え（`x-dev-user` ヘッダー。本番は SSO）。
