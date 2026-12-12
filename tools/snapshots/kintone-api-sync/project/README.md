# 取引先マスタの同期（基幹 → kintone）

みほん生活館（架空）の基幹システムが毎晩書き出す取引先の CSV を、kintone の「取引先マスタ」アプリ（31）に反映する。
営業は kintone の取引先マスタを見て、案件管理・日報から参照している。

## やりたいこと

- **毎晩 22:00** に、基幹の CSV（全件・約 1 万 2 千社）を読んで、kintone の取引先マスタを基幹に合わせる
- 新しい取引先は **追加**、基幹で変わった取引先は **更新**（取引先コードで突き合わせる。削除はしない：取引停止は取引区分で）
- **担当営業・メモは kintone の項目**：営業が kintone で変える（基幹の担当者は古いことがある）。同期では変えない

## 作り

- TypeScript（Node.js 22）。kintone は @kintone/rest-api-client で、API トークン（レコードの閲覧・追加・編集）を使う
- CSV は UTF-8（BOM 付き）・1 行目が見出し。読み方とレコードへの変換は src/csv.ts・src/record.ts（vitest でテスト）
- 開発中は、手元の kintone の代わり（kintone-local・http://localhost:4796）で動かす

```
npm run seed       # 開発用のアプリとデータ（dev-data/）、今日の基幹の CSV（data/）
npm run kintone    # 開発用の kintone を起動
npm test           # テスト
npm run sync -- data/torihiki_20261110.csv
```
